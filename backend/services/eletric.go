package services

import (
	"bytes"
	"context"
	"crypto/md5"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"gorm.io/gorm"
)

// ElectricService gerencia a sincronização com ElectricSQL
type ElectricService struct {
	db                *gorm.DB
	syncEnabled       bool
	syncInterval      time.Duration
	lastSyncTime      time.Time
	conflictHandler   ConflictHandler
	electricURL       string
	electricToken     string
	client            *http.Client
	mutex             sync.RWMutex
	syncQueue         chan SyncChange
	maxRetries        int
	syncLog           []SyncLogEntry
	maxLogEntries     int
	deviceID          string
	replicationStream *ReplicationStream
}

// ConflictHandler define como resolver conflitos de sincronização
type ConflictHandler interface {
	ResolveConflict(localData, remoteData interface{}, conflictType string) (interface{}, error)
}

// DefaultConflictHandler implementação padrão para resolução de conflitos
type DefaultConflictHandler struct{}

// ResolveConflict resolve conflitos priorizando dados mais recentes
func (h *DefaultConflictHandler) ResolveConflict(localData, remoteData interface{}, conflictType string) (interface{}, error) {
	switch conflictType {
	case "timestamp":
		// Priorizar por timestamp mais recente
		if local, ok := localData.(TimestampedModel); ok {
			if remote, ok := remoteData.(TimestampedModel); ok {
				if local.GetUpdatedAt().After(remote.GetUpdatedAt()) {
					return localData, nil
				}
				return remoteData, nil
			}
		}
	case "version":
		// Priorizar por versão mais alta
		if local, ok := localData.(VersionedModel); ok {
			if remote, ok := remoteData.(VersionedModel); ok {
				if local.GetVersion() > remote.GetVersion() {
					return localData, nil
				}
				return remoteData, nil
			}
		}
	case "manual":
		// Retornar erro para resolução manual
		return nil, fmt.Errorf("conflito requer resolução manual")
	}

	// Por padrão, manter dados locais
	return localData, nil
}

// TimestampedModel interface para modelos com timestamp
type TimestampedModel interface {
	GetUpdatedAt() time.Time
}

// VersionedModel interface para modelos versionados
type VersionedModel interface {
	GetVersion() int64
}

// SyncChange representa uma mudança a ser sincronizada
type SyncChange struct {
	ID           uuid.UUID   `json:"id"`
	TableName    string      `json:"table_name"`
	RecordID     uuid.UUID   `json:"record_id"`
	Operation    string      `json:"operation"` // INSERT, UPDATE, DELETE
	Data         interface{} `json:"data"`
	PreviousData interface{} `json:"previous_data,omitempty"`
	Timestamp    time.Time   `json:"timestamp"`
	UserID       string      `json:"user_id"`
	DeviceID     string      `json:"device_id"`
	Checksum     string      `json:"checksum"`
	Version      int64       `json:"version"`
	Dependencies []uuid.UUID `json:"dependencies,omitempty"`
	Priority     int         `json:"priority"`
	Retries      int         `json:"retries"`
}

// SyncStatus representa o status da sincronização
type SyncStatus struct {
	LastSync    time.Time `json:"last_sync"`
	PendingOps  int       `json:"pending_ops"`
	Conflicts   int       `json:"conflicts"`
	Status      string    `json:"status"` // SYNCED, PENDING, ERROR, SYNCING, OFFLINE
	ErrorMsg    string    `json:"error_msg,omitempty"`
	ConnectedTo string    `json:"connected_to,omitempty"`
	Bandwidth   string    `json:"bandwidth,omitempty"`
	QueueSize   int       `json:"queue_size"`
	SyncSpeed   float64   `json:"sync_speed"` // records per second
	LastError   time.Time `json:"last_error,omitempty"`
}

// SyncLogEntry representa entrada no log de sincronização
type SyncLogEntry struct {
	Timestamp time.Time `json:"timestamp"`
	Level     string    `json:"level"` // INFO, WARN, ERROR
	Message   string    `json:"message"`
	Data      string    `json:"data,omitempty"`
}

// ReplicationStream gerencia stream de replicação em tempo real
type ReplicationStream struct {
	conn     *websocket.Conn
	active   bool
	mutex    sync.RWMutex
	handlers map[string]func(SyncChange)
}

// ElectricConfig configuração do ElectricSQL
type ElectricConfig struct {
	Enabled          bool          `json:"enabled"`
	URL              string        `json:"url"`
	Token            string        `json:"token"`
	SyncInterval     time.Duration `json:"sync_interval"`
	MaxRetries       int           `json:"max_retries"`
	BatchSize        int           `json:"batch_size"`
	Timeout          time.Duration `json:"timeout"`
	RealtimeSync     bool          `json:"realtime_sync"`
	CompressionLevel int           `json:"compression_level"`
}

// NewElectricService cria uma nova instância do serviço ElectricSQL
func NewElectricService() *ElectricService {
	config := loadElectricConfig()

	service := &ElectricService{
		db:              database.GetDB(),
		syncEnabled:     config.Enabled,
		syncInterval:    config.SyncInterval,
		lastSyncTime:    time.Now().Add(-24 * time.Hour), // Sincronizar últimas 24h na primeira vez
		conflictHandler: &DefaultConflictHandler{},
		electricURL:     config.URL,
		electricToken:   config.Token,
		client: &http.Client{
			Timeout: config.Timeout,
			Transport: &http.Transport{
				MaxIdleConns:       10,
				IdleConnTimeout:    30 * time.Second,
				DisableCompression: false,
			},
		},
		syncQueue:     make(chan SyncChange, 1000),
		maxRetries:    config.MaxRetries,
		maxLogEntries: 1000,
		deviceID:      generateDeviceID(),
		syncLog:       make([]SyncLogEntry, 0),
		replicationStream: &ReplicationStream{
			handlers: make(map[string]func(SyncChange)),
		},
	}

	if config.Enabled {
		// Inicializar conexão com ElectricSQL
		if err := service.initializeConnection(); err != nil {
			service.logEntry("ERROR", fmt.Sprintf("Falha ao conectar com ElectricSQL: %v", err), "")
		} else {
			service.logEntry("INFO", "ElectricSQL conectado com sucesso", "")
		}

		// Iniciar workers
		go service.startSyncWorker()
		go service.startSyncRoutine()

		if config.RealtimeSync {
			go service.startRealtimeSync()
		}

		service.logEntry("INFO", "ElectricSQL sync service iniciado", "")
	} else {
		service.logEntry("INFO", "ElectricSQL sync service desabilitado", "")
	}

	return service
}

// loadElectricConfig carrega configuração do ElectricSQL
func loadElectricConfig() ElectricConfig {
	config := ElectricConfig{
		Enabled:          os.Getenv("ELECTRIC_ENABLED") == "true",
		URL:              os.Getenv("ELECTRIC_URL"),
		Token:            os.Getenv("ELECTRIC_TOKEN"),
		SyncInterval:     30 * time.Second,
		MaxRetries:       3,
		BatchSize:        100,
		Timeout:          30 * time.Second,
		RealtimeSync:     os.Getenv("ELECTRIC_REALTIME") == "true",
		CompressionLevel: 6,
	}

	if interval := os.Getenv("ELECTRIC_SYNC_INTERVAL"); interval != "" {
		if duration, err := time.ParseDuration(interval); err == nil {
			config.SyncInterval = duration
		}
	}

	if timeout := os.Getenv("ELECTRIC_TIMEOUT"); timeout != "" {
		if duration, err := time.ParseDuration(timeout); err == nil {
			config.Timeout = duration
		}
	}

	return config
}

// generateDeviceID gera ID único do dispositivo
func generateDeviceID() string {
	if deviceID := os.Getenv("ELECTRIC_DEVICE_ID"); deviceID != "" {
		return deviceID
	}

	hostname, _ := os.Hostname()
	return fmt.Sprintf("agronexus-%s-%d", hostname, time.Now().Unix())
}

// initializeConnection inicializa conexão com ElectricSQL
func (e *ElectricService) initializeConnection() error {
	if e.electricURL == "" {
		return fmt.Errorf("ELECTRIC_URL não configurada")
	}

	// Testar conectividade
	req, err := http.NewRequest("GET", e.electricURL+"/health", nil)
	if err != nil {
		return err
	}

	if e.electricToken != "" {
		req.Header.Set("Authorization", "Bearer "+e.electricToken)
	}

	resp, err := e.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("ElectricSQL não está disponível: status %d", resp.StatusCode)
	}

	return nil
}

// startSyncWorker inicia worker para processar fila de sincronização
func (e *ElectricService) startSyncWorker() {
	for change := range e.syncQueue {
		if err := e.processSync(change); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro ao processar sync: %v", err), change.ID.String())

			// Retry logic
			if change.Retries < e.maxRetries {
				change.Retries++
				time.Sleep(time.Duration(change.Retries) * time.Second)
				e.syncQueue <- change
			}
		}
	}
}

// startSyncRoutine inicia rotina de sincronização automática
func (e *ElectricService) startSyncRoutine() {
	ticker := time.NewTicker(e.syncInterval)
	defer ticker.Stop()

	for range ticker.C {
		if err := e.PerformSync(); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro na sincronização automática: %v", err), "")
		}
	}
}

// startRealtimeSync inicia sincronização em tempo real via WebSocket
func (e *ElectricService) startRealtimeSync() {
	for {
		if err := e.connectWebSocket(); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro na conexão WebSocket: %v", err), "")
			time.Sleep(5 * time.Second)
			continue
		}

		e.logEntry("INFO", "WebSocket conectado para sync em tempo real", "")
		e.handleWebSocketMessages()

		// Reconectar após desconexão
		time.Sleep(2 * time.Second)
	}
}

// connectWebSocket conecta ao WebSocket do ElectricSQL
func (e *ElectricService) connectWebSocket() error {
	wsURL := fmt.Sprintf("ws%s/ws/sync", e.electricURL[4:]) // Substituir http por ws

	headers := http.Header{}
	if e.electricToken != "" {
		headers.Set("Authorization", "Bearer "+e.electricToken)
	}

	conn, _, err := websocket.DefaultDialer.Dial(wsURL, headers)
	if err != nil {
		return err
	}

	e.replicationStream.mutex.Lock()
	e.replicationStream.conn = conn
	e.replicationStream.active = true
	e.replicationStream.mutex.Unlock()

	return nil
}

// handleWebSocketMessages processa mensagens do WebSocket
func (e *ElectricService) handleWebSocketMessages() {
	defer func() {
		e.replicationStream.mutex.Lock()
		if e.replicationStream.conn != nil {
			e.replicationStream.conn.Close()
		}
		e.replicationStream.active = false
		e.replicationStream.mutex.Unlock()
	}()

	for {
		e.replicationStream.mutex.RLock()
		conn := e.replicationStream.conn
		active := e.replicationStream.active
		e.replicationStream.mutex.RUnlock()

		if !active || conn == nil {
			break
		}

		var change SyncChange
		if err := conn.ReadJSON(&change); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro ao ler WebSocket: %v", err), "")
			break
		}

		// Processar mudança em tempo real
		go func(c SyncChange) {
			if err := e.applyRemoteChange(c); err != nil {
				e.logEntry("ERROR", fmt.Sprintf("Erro ao aplicar mudança em tempo real: %v", err), c.ID.String())
			}
		}(change)
	}
}

// PerformSync executa sincronização bidirecional
func (e *ElectricService) PerformSync() error {
	if !e.syncEnabled {
		return nil
	}

	e.mutex.Lock()
	defer e.mutex.Unlock()

	startTime := time.Now()
	e.logEntry("INFO", "Iniciando sincronização ElectricSQL", "")

	// 1. Verificar conectividade
	if err := e.checkConnection(); err != nil {
		return fmt.Errorf("erro de conectividade: %v", err)
	}

	// 2. Enviar mudanças locais
	localChanges, err := e.getLocalChanges()
	if err != nil {
		return fmt.Errorf("erro ao obter mudanças locais: %v", err)
	}

	if len(localChanges) > 0 {
		if err := e.pushLocalChanges(localChanges); err != nil {
			return fmt.Errorf("erro ao enviar mudanças locais: %v", err)
		}
	}

	// 3. Receber mudanças remotas
	remoteChanges, err := e.pullRemoteChanges()
	if err != nil {
		return fmt.Errorf("erro ao receber mudanças remotas: %v", err)
	}

	if len(remoteChanges) > 0 {
		if err := e.applyRemoteChanges(remoteChanges); err != nil {
			return fmt.Errorf("erro ao aplicar mudanças remotas: %v", err)
		}
	}

	// 4. Resolver conflitos
	conflicts, err := e.detectConflicts()
	if err != nil {
		e.logEntry("WARN", fmt.Sprintf("Erro ao detectar conflitos: %v", err), "")
	} else if len(conflicts) > 0 {
		resolved, err := e.resolveConflicts(conflicts)
		if err != nil {
			e.logEntry("WARN", fmt.Sprintf("Alguns conflitos não puderam ser resolvidos: %v", err), "")
		} else {
			e.logEntry("INFO", fmt.Sprintf("Resolvidos %d conflitos", resolved), "")
		}
	}

	// 5. Atualizar timestamp da última sincronização
	e.lastSyncTime = time.Now()

	duration := time.Since(startTime)
	totalChanges := len(localChanges) + len(remoteChanges)
	speed := float64(totalChanges) / duration.Seconds()

	e.logEntry("INFO", fmt.Sprintf("Sincronização concluída em %v: %d mudanças (%.2f/s)",
		duration, totalChanges, speed), "")

	return nil
}

// checkConnection verifica conectividade com ElectricSQL
func (e *ElectricService) checkConnection() error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, "GET", e.electricURL+"/health", nil)
	if err != nil {
		return err
	}

	if e.electricToken != "" {
		req.Header.Set("Authorization", "Bearer "+e.electricToken)
	}

	resp, err := e.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("status %d", resp.StatusCode)
	}

	return nil
}

// getLocalChanges obtém mudanças locais pendentes
func (e *ElectricService) getLocalChanges() ([]SyncChange, error) {
	var changes []SyncChange

	tables := []string{
		"talhoes", "estoque_itens", "tarefas",
		"dados_climaticos", "sistemas_irrigacao",
		"alertas_climaticos", "producoes", "aplicacoes",
	}

	for _, table := range tables {
		tableChanges, err := e.getTableChanges(table)
		if err != nil {
			e.logEntry("WARN", fmt.Sprintf("Erro ao obter mudanças da tabela %s: %v", table, err), "")
			continue
		}
		changes = append(changes, tableChanges...)
	}

	return changes, nil
}

// getTableChanges obtém mudanças de uma tabela específica
func (e *ElectricService) getTableChanges(tableName string) ([]SyncChange, error) {
	var changes []SyncChange

	// Query otimizada com índices
	query := fmt.Sprintf(`
        SELECT id, created_at, updated_at, deleted_at 
        FROM %s 
        WHERE (updated_at > ? OR created_at > ?) AND synced_at IS NULL
        ORDER BY updated_at ASC
        LIMIT 1000
    `, tableName)

	rows, err := e.db.Raw(query, e.lastSyncTime, e.lastSyncTime).Rows()
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var id uuid.UUID
		var createdAt, updatedAt time.Time
		var deletedAt sql.NullTime

		if err := rows.Scan(&id, &createdAt, &updatedAt, &deletedAt); err != nil {
			continue
		}

		operation := "UPDATE"
		if createdAt.After(e.lastSyncTime) {
			operation = "INSERT"
		}
		if deletedAt.Valid && deletedAt.Time.After(e.lastSyncTime) {
			operation = "DELETE"
		}

		data, err := e.getRecordData(tableName, id)
		if err != nil {
			continue
		}

		change := SyncChange{
			ID:        uuid.New(),
			TableName: tableName,
			RecordID:  id,
			Operation: operation,
			Data:      data,
			Timestamp: updatedAt,
			DeviceID:  e.deviceID,
			Checksum:  e.calculateChecksum(data),
			Version:   e.getRecordVersion(tableName, id),
			Priority:  e.getChangePriority(tableName, operation),
		}

		changes = append(changes, change)
	}

	return changes, nil
}

// getRecordData obtém dados completos de um registro
func (e *ElectricService) getRecordData(tableName string, recordID uuid.UUID) (interface{}, error) {
	switch tableName {
	case "talhoes":
		var record models.Talhao
		if err := e.db.First(&record, recordID).Error; err != nil {
			return nil, err
		}
		return record, nil

	case "estoque_itens":
		var record models.EstoqueItem
		if err := e.db.First(&record, recordID).Error; err != nil {
			return nil, err
		}
		return record, nil

	case "tarefas":
		var record models.Tarefa
		if err := e.db.Preload("Talhao").First(&record, recordID).Error; err != nil {
			return nil, err
		}
		return record, nil

	case "dados_climaticos":
		var record models.DadosClimaticos
		if err := e.db.First(&record, recordID).Error; err != nil {
			return nil, err
		}
		return record, nil

	case "sistemas_irrigacao":
		var record models.SistemaIrrigacao
		if err := e.db.Preload("Talhao").First(&record, recordID).Error; err != nil {
			return nil, err
		}
		return record, nil

	case "alertas_climaticos":
		var record models.AlertaClimatico
		if err := e.db.First(&record, recordID).Error; err != nil {
			return nil, err
		}
		return record, nil

	default:
		return nil, fmt.Errorf("tabela não suportada: %s", tableName)
	}
}

// pushLocalChanges envia mudanças locais para ElectricSQL
func (e *ElectricService) pushLocalChanges(changes []SyncChange) error {
	if len(changes) == 0 {
		return nil
	}

	e.logEntry("INFO", fmt.Sprintf("Enviando %d mudanças locais", len(changes)), "")

	// Processar em lotes
	batchSize := 50
	for i := 0; i < len(changes); i += batchSize {
		end := i + batchSize
		if end > len(changes) {
			end = len(changes)
		}

		batch := changes[i:end]
		if err := e.sendBatch(batch); err != nil {
			return fmt.Errorf("erro ao enviar lote %d-%d: %v", i, end, err)
		}

		// Marcar como sincronizados
		for _, change := range batch {
			e.markChangeSynced(change.RecordID, change.TableName)
		}
	}

	return nil
}

// sendBatch envia lote de mudanças
func (e *ElectricService) sendBatch(batch []SyncChange) error {
	jsonData, err := json.Marshal(map[string]interface{}{
		"changes":   batch,
		"device_id": e.deviceID,
		"timestamp": time.Now(),
	})
	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", e.electricURL+"/sync/push", bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}

	req.Header.Set("Content-Type", "application/json")
	if e.electricToken != "" {
		req.Header.Set("Authorization", "Bearer "+e.electricToken)
	}

	resp, err := e.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("erro HTTP %d: %s", resp.StatusCode, string(body))
	}

	return nil
}

// pullRemoteChanges obtém mudanças remotas
func (e *ElectricService) pullRemoteChanges() ([]SyncChange, error) {
	url := fmt.Sprintf("%s/sync/pull?since=%s&device_id=%s",
		e.electricURL, e.lastSyncTime.Format(time.RFC3339), e.deviceID)

	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	if e.electricToken != "" {
		req.Header.Set("Authorization", "Bearer "+e.electricToken)
	}

	resp, err := e.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("erro HTTP %d: %s", resp.StatusCode, string(body))
	}

	var response struct {
		Changes []SyncChange `json:"changes"`
		HasMore bool         `json:"has_more"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, err
	}

	return response.Changes, nil
}

// applyRemoteChanges aplica mudanças remotas
func (e *ElectricService) applyRemoteChanges(changes []SyncChange) error {
	e.logEntry("INFO", fmt.Sprintf("Aplicando %d mudanças remotas", len(changes)), "")

	successCount := 0
	errorCount := 0

	for _, change := range changes {
		if err := e.applyRemoteChange(change); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro ao aplicar mudança %s: %v", change.ID, err), change.RecordID.String())
			errorCount++
		} else {
			successCount++
		}
	}

	e.logEntry("INFO", fmt.Sprintf("Mudanças aplicadas: %d sucesso, %d erros", successCount, errorCount), "")
	return nil
}

// applyRemoteChange aplica uma mudança remota
func (e *ElectricService) applyRemoteChange(change SyncChange) error {
	// Verificar se já foi aplicada
	if e.isChangeApplied(change) {
		return nil
	}

	switch change.Operation {
	case "INSERT":
		return e.insertRecord(change)
	case "UPDATE":
		return e.updateRecord(change)
	case "DELETE":
		return e.deleteRecord(change)
	default:
		return fmt.Errorf("operação não suportada: %s", change.Operation)
	}
}

// insertRecord insere registro remoto
func (e *ElectricService) insertRecord(change SyncChange) error {
	return e.db.Transaction(func(tx *gorm.DB) error {
		switch change.TableName {
		case "talhoes":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var talhao models.Talhao
				if err := mapToStruct(data, &talhao); err != nil {
					return err
				}
				return tx.Create(&talhao).Error
			}

		case "estoque_itens":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var item models.EstoqueItem
				if err := mapToStruct(data, &item); err != nil {
					return err
				}
				return tx.Create(&item).Error
			}

		case "tarefas":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var tarefa models.Tarefa
				if err := mapToStruct(data, &tarefa); err != nil {
					return err
				}
				return tx.Create(&tarefa).Error
			}

		case "dados_climaticos":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var dados models.DadosClimaticos
				if err := mapToStruct(data, &dados); err != nil {
					return err
				}
				return tx.Create(&dados).Error
			}

		case "sistemas_irrigacao":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var sistema models.SistemaIrrigacao
				if err := mapToStruct(data, &sistema); err != nil {
					return err
				}
				return tx.Create(&sistema).Error
			}

		default:
			return fmt.Errorf("tabela não suportada: %s", change.TableName)
		}

		return nil
	})
}

// updateRecord atualiza registro remoto
func (e *ElectricService) updateRecord(change SyncChange) error {
	return e.db.Transaction(func(tx *gorm.DB) error {
		switch change.TableName {
		case "talhoes":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var talhao models.Talhao
				if err := mapToStruct(data, &talhao); err != nil {
					return err
				}
				return tx.Save(&talhao).Error
			}

		case "estoque_itens":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var item models.EstoqueItem
				if err := mapToStruct(data, &item); err != nil {
					return err
				}
				return tx.Save(&item).Error
			}

		case "tarefas":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var tarefa models.Tarefa
				if err := mapToStruct(data, &tarefa); err != nil {
					return err
				}
				return tx.Save(&tarefa).Error
			}

		case "dados_climaticos":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var dados models.DadosClimaticos
				if err := mapToStruct(data, &dados); err != nil {
					return err
				}
				return tx.Save(&dados).Error
			}

		case "sistemas_irrigacao":
			if data, ok := change.Data.(map[string]interface{}); ok {
				var sistema models.SistemaIrrigacao
				if err := mapToStruct(data, &sistema); err != nil {
					return err
				}
				return tx.Save(&sistema).Error
			}

		default:
			return fmt.Errorf("tabela não suportada: %s", change.TableName)
		}

		return nil
	})
}

// deleteRecord marca registro como deletado
func (e *ElectricService) deleteRecord(change SyncChange) error {
	return e.db.Transaction(func(tx *gorm.DB) error {
		switch change.TableName {
		case "talhoes":
			return tx.Delete(&models.Talhao{}, change.RecordID).Error
		case "estoque_itens":
			return tx.Delete(&models.EstoqueItem{}, change.RecordID).Error
		case "tarefas":
			return tx.Delete(&models.Tarefa{}, change.RecordID).Error
		case "dados_climaticos":
			return tx.Delete(&models.DadosClimaticos{}, change.RecordID).Error
		case "sistemas_irrigacao":
			return tx.Delete(&models.SistemaIrrigacao{}, change.RecordID).Error
		default:
			return fmt.Errorf("tabela não suportada: %s", change.TableName)
		}
	})
}

// detectConflicts detecta conflitos de sincronização
func (e *ElectricService) detectConflicts() ([]SyncChange, error) {
	var conflicts []SyncChange

	// Query para detectar registros com mesmo ID mas checksums diferentes
	query := `
        SELECT table_name, record_id, COUNT(*) as count
        FROM sync_changes 
        WHERE timestamp > ? AND resolved = false
        GROUP BY table_name, record_id
        HAVING count > 1
    `

	rows, err := e.db.Raw(query, e.lastSyncTime.Add(-1*time.Hour)).Rows()
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var tableName string
		var recordID uuid.UUID
		var count int

		if err := rows.Scan(&tableName, &recordID, &count); err != nil {
			continue
		}

		// Buscar mudanças conflitantes
		var changes []SyncChange
		if err := e.db.Where("table_name = ? AND record_id = ? AND resolved = false",
			tableName, recordID).Find(&changes).Error; err != nil {
			continue
		}

		conflicts = append(conflicts, changes...)
	}

	return conflicts, nil
}

// resolveConflicts resolve conflitos detectados
func (e *ElectricService) resolveConflicts(conflicts []SyncChange) (int, error) {
	resolved := 0

	conflictGroups := make(map[string][]SyncChange)
	for _, conflict := range conflicts {
		key := fmt.Sprintf("%s_%s", conflict.TableName, conflict.RecordID)
		conflictGroups[key] = append(conflictGroups[key], conflict)
	}

	for _, group := range conflictGroups {
		if len(group) < 2 {
			continue
		}

		// Usar conflict handler para resolver
		winner, err := e.conflictHandler.ResolveConflict(group[0].Data, group[1].Data, "timestamp")
		if err != nil {
			e.logEntry("WARN", fmt.Sprintf("Conflito não resolvido: %v", err), group[0].RecordID.String())
			continue
		}

		// Aplicar resolução
		winnerChange := group[0]
		winnerChange.Data = winner

		if err := e.applyRemoteChange(winnerChange); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro ao aplicar resolução de conflito: %v", err), winnerChange.RecordID.String())
			continue
		}

		// Marcar conflitos como resolvidos
		for _, change := range group {
			e.markConflictResolved(change.ID)
		}

		resolved++
	}

	return resolved, nil
}

// Utility functions

// calculateChecksum calcula checksum dos dados
func (e *ElectricService) calculateChecksum(data interface{}) string {
	jsonData, _ := json.Marshal(data)
	hash := md5.Sum(jsonData)
	return fmt.Sprintf("%x", hash)
}

// getRecordVersion obtém versão do registro
func (e *ElectricService) getRecordVersion(tableName string, recordID uuid.UUID) int64 {
	var version int64
	e.db.Raw("SELECT COALESCE(version, 1) FROM "+tableName+" WHERE id = ?", recordID).Scan(&version)
	return version
}

// getChangePriority retorna prioridade da mudança
func (e *ElectricService) getChangePriority(tableName, operation string) int {
	priorities := map[string]map[string]int{
		"DELETE": {"talhoes": 1, "tarefas": 2, "dados_climaticos": 3},
		"INSERT": {"talhoes": 2, "tarefas": 3, "dados_climaticos": 4},
		"UPDATE": {"talhoes": 3, "tarefas": 4, "dados_climaticos": 5},
	}

	if tablePriorities, exists := priorities[operation]; exists {
		if priority, exists := tablePriorities[tableName]; exists {
			return priority
		}
	}

	return 5 // Prioridade padrão
}

// markChangeSynced marca mudança como sincronizada
func (e *ElectricService) markChangeSynced(recordID uuid.UUID, tableName string) {
	e.db.Exec("UPDATE "+tableName+" SET synced_at = ? WHERE id = ?", time.Now(), recordID)
}

// markConflictResolved marca conflito como resolvido
func (e *ElectricService) markConflictResolved(changeID uuid.UUID) {
	e.db.Exec("UPDATE sync_changes SET resolved = true WHERE id = ?", changeID)
}

// isChangeApplied verifica se mudança já foi aplicada
func (e *ElectricService) isChangeApplied(change SyncChange) bool {
	var count int64
	e.db.Model(&SyncChange{}).Where("checksum = ? AND applied = true", change.Checksum).Count(&count)
	return count > 0
}

// processSync processa mudança na fila
func (e *ElectricService) processSync(change SyncChange) error {
	return e.applyRemoteChange(change)
}

// logEntry adiciona entrada no log
func (e *ElectricService) logEntry(level, message, data string) {
	entry := SyncLogEntry{
		Timestamp: time.Now(),
		Level:     level,
		Message:   message,
		Data:      data,
	}

	e.mutex.Lock()
	e.syncLog = append(e.syncLog, entry)

	// Manter apenas as últimas entradas
	if len(e.syncLog) > e.maxLogEntries {
		e.syncLog = e.syncLog[len(e.syncLog)-e.maxLogEntries:]
	}
	e.mutex.Unlock()

	// Log para console também
	log.Printf("[%s] %s %s", level, message, data)
}

// mapToStruct converte map para struct
func mapToStruct(data map[string]interface{}, result interface{}) error {
	jsonData, err := json.Marshal(data)
	if err != nil {
		return err
	}
	return json.Unmarshal(jsonData, result)
}

// Public API methods

// GetSyncStatus retorna status da sincronização
func (e *ElectricService) GetSyncStatus() SyncStatus {
	e.mutex.RLock()
	defer e.mutex.RUnlock()

	status := "SYNCED"
	if !e.syncEnabled {
		status = "DISABLED"
	}

	pendingOps := len(e.syncQueue)
	if pendingOps > 0 {
		status = "PENDING"
	}

	conflicts, _ := e.detectConflicts()

	return SyncStatus{
		LastSync:   e.lastSyncTime,
		PendingOps: pendingOps,
		Conflicts:  len(conflicts),
		Status:     status,
		QueueSize:  len(e.syncQueue),
	}
}

// ForceSync força sincronização imediata
func (e *ElectricService) ForceSync() error {
	if !e.syncEnabled {
		return fmt.Errorf("sincronização está desabilitada")
	}

	e.logEntry("INFO", "Forçando sincronização", "")
	return e.PerformSync()
}

// EnableOfflineMode habilita modo offline
func (e *ElectricService) EnableOfflineMode() {
	e.syncEnabled = false
	e.logEntry("INFO", "Modo offline habilitado", "")
}

// EnableOnlineMode habilita modo online
func (e *ElectricService) EnableOnlineMode() {
	e.syncEnabled = true
	e.logEntry("INFO", "Modo online habilitado", "")

	go func() {
		if err := e.PerformSync(); err != nil {
			e.logEntry("ERROR", fmt.Sprintf("Erro na sincronização após habilitar modo online: %v", err), "")
		}
	}()
}

// GetSyncLog retorna log de sincronização
func (e *ElectricService) GetSyncLog(limit int) []SyncLogEntry {
	e.mutex.RLock()
	defer e.mutex.RUnlock()

	if limit <= 0 || limit > len(e.syncLog) {
		limit = len(e.syncLog)
	}

	start := len(e.syncLog) - limit
	return e.syncLog[start:]
}

// GetConnectionStatus verifica status da conexão
func (e *ElectricService) GetConnectionStatus() (bool, string, error) {
	if !e.syncEnabled {
		return false, "Sincronização desabilitada", nil
	}

	if err := e.checkConnection(); err != nil {
		return false, fmt.Sprintf("Erro de conexão: %v", err), err
	}

	return true, "Conectado", nil
}

// ValidateDataIntegrity valida integridade dos dados
func (e *ElectricService) ValidateDataIntegrity() (bool, []string, error) {
	issues := []string{}

	// Verificar integridade referencial
	checks := []struct {
		query string
		desc  string
	}{
		{
			"SELECT COUNT(*) FROM tarefas WHERE talhao_id IS NOT NULL AND talhao_id NOT IN (SELECT id FROM talhoes)",
			"tarefas órfãs",
		},
		{
			"SELECT COUNT(*) FROM sistemas_irrigacao WHERE talhao_id IS NOT NULL AND talhao_id NOT IN (SELECT id FROM talhoes)",
			"sistemas de irrigação órfãos",
		},
		{
			"SELECT COUNT(*) FROM estoque_itens WHERE quantidade < 0",
			"itens com estoque negativo",
		},
	}

	for _, check := range checks {
		var count int64
		if err := e.db.Raw(check.query).Scan(&count).Error; err != nil {
			return false, nil, err
		}

		if count > 0 {
			issues = append(issues, fmt.Sprintf("%d %s", count, check.desc))
		}
	}

	return len(issues) == 0, issues, nil
}

// CleanupOldData limpa dados antigos
func (e *ElectricService) CleanupOldData(olderThan time.Duration) error {
	cutoff := time.Now().Add(-olderThan)

	// Limpar dados climáticos antigos
	result := e.db.Where("data_hora < ?", cutoff).Delete(&models.DadosClimaticos{})
	if result.Error != nil {
		return result.Error
	}

	e.logEntry("INFO", fmt.Sprintf("Limpeza concluída: %d registros removidos", result.RowsAffected), "")
	return nil
}
