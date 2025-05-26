package handlers

import (
	"database/sql"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// TarefaRequest represents the request structure for creating/updating tasks
type TarefaRequest struct {
	TalhaoID      *string    `json:"talhao_id"`
	EstoqueItemID *string    `json:"estoque_item_id"`
	Titulo        string     `json:"titulo" binding:"required,min=3,max=200"`
	Descricao     string     `json:"descricao" binding:"max=1000"`
	DataInicio    time.Time  `json:"data_inicio" binding:"required"`
	DataFim       *time.Time `json:"data_fim"`
	DataPrevista  *time.Time `json:"data_prevista"`
	Hora          string     `json:"hora" binding:"max=5"`
	Status        string     `json:"status" binding:"oneof=Pendente Agendado 'Em Andamento' Concluído Cancelado"`
	Prioridade    string     `json:"prioridade" binding:"oneof=Baixa Média Alta Crítica"`
	Categoria     string     `json:"categoria" binding:"required,oneof=Plantio Irrigação Aplicação Colheita Monitoramento Manutenção Fertilização Pulverização"`
	Tipo          string     `json:"tipo" binding:"max=100"`
	Responsavel   string     `json:"responsavel" binding:"required,min=2,max=100"`
	Equipamento   string     `json:"equipamento" binding:"max=100"`
	QuantidadeApl float64    `json:"quantidade_aplicada" binding:"gte=0"`
	UnidadeApl    string     `json:"unidade_aplicada" binding:"max=20"`
	AreaAplicada  float64    `json:"area_aplicada" binding:"gte=0"`
	CustoEstimado float64    `json:"custo_estimado" binding:"gte=0"`
	TempoEstimado int        `json:"tempo_estimado" binding:"gte=0"` // em minutos
	Observacoes   string     `json:"observacoes" binding:"max=1000"`
}

// UpdateTarefaRequest represents the request for updating tasks
type UpdateTarefaRequest struct {
	TalhaoID      *string    `json:"talhao_id"`
	EstoqueItemID *string    `json:"estoque_item_id"`
	Titulo        string     `json:"titulo" binding:"omitempty,min=3,max=200"`
	Descricao     string     `json:"descricao" binding:"omitempty,max=1000"`
	DataInicio    *time.Time `json:"data_inicio"`
	DataFim       *time.Time `json:"data_fim"`
	DataPrevista  *time.Time `json:"data_prevista"`
	Hora          string     `json:"hora" binding:"omitempty,max=5"`
	Status        string     `json:"status" binding:"omitempty,oneof=Pendente Agendado 'Em Andamento' Concluído Cancelado"`
	Prioridade    string     `json:"prioridade" binding:"omitempty,oneof=Baixa Média Alta Crítica"`
	Categoria     string     `json:"categoria" binding:"omitempty,oneof=Plantio Irrigação Aplicação Colheita Monitoramento Manutenção Fertilização Pulverização"`
	Tipo          string     `json:"tipo" binding:"omitempty,max=100"`
	Responsavel   string     `json:"responsavel" binding:"omitempty,min=2,max=100"`
	Equipamento   string     `json:"equipamento" binding:"omitempty,max=100"`
	QuantidadeApl *float64   `json:"quantidade_aplicada" binding:"omitempty,gte=0"`
	UnidadeApl    string     `json:"unidade_aplicada" binding:"omitempty,max=20"`
	AreaAplicada  *float64   `json:"area_aplicada" binding:"omitempty,gte=0"`
	CustoEstimado *float64   `json:"custo_estimado" binding:"omitempty,gte=0"`
	CustoReal     *float64   `json:"custo_real" binding:"omitempty,gte=0"`
	TempoEstimado *int       `json:"tempo_estimado" binding:"omitempty,gte=0"`
	TempoReal     *int       `json:"tempo_real" binding:"omitempty,gte=0"`
	Resultado     string     `json:"resultado" binding:"omitempty,max=500"`
	Observacoes   string     `json:"observacoes" binding:"omitempty,max=1000"`
}

// TarefaResponse represents the response structure for tasks
type TarefaResponse struct {
	models.Tarefa
	StatusAlerta       string  `json:"status_alerta"`
	DiasAtraso         *int    `json:"dias_atraso"`
	ProgressoExecucao  float64 `json:"progresso_execucao"`
	EficienciaEstimada float64 `json:"eficiencia_estimada"`
}

// TarefaStatsResponse represents task statistics
type TarefaStatsResponse struct {
	TotalTarefas      int64                    `json:"total_tarefas"`
	TarefasPendentes  int64                    `json:"tarefas_pendentes"`
	TarefasAndamento  int64                    `json:"tarefas_andamento"`
	TarefasConcluidas int64                    `json:"tarefas_concluidas"`
	TarefasAtrasadas  int64                    `json:"tarefas_atrasadas"`
	TarefasHoje       int64                    `json:"tarefas_hoje"`
	TarefasSemana     int64                    `json:"tarefas_semana"`
	EficienciaGeral   float64                  `json:"eficiencia_geral"`
	TempoMedioExec    float64                  `json:"tempo_medio_execucao"`
	CustoMedioReal    decimal.Decimal          `json:"custo_medio_real"`
	PorCategoria      map[string]int64         `json:"por_categoria"`
	PorStatus         map[string]int64         `json:"por_status"`
	PorPrioridade     map[string]int64         `json:"por_prioridade"`
	TendenciaExecucao []TendenciaExecucaoPoint `json:"tendencia_execucao"`
}

// TendenciaExecucaoPoint represents a point in execution trend
type TendenciaExecucaoPoint struct {
	Data       string  `json:"data"`
	Concluidas int64   `json:"concluidas"`
	Eficiencia float64 `json:"eficiencia"`
}

// GetTarefas returns all tasks for the current user with comprehensive filtering and pagination
func GetTarefas(c *gin.Context) {
	userID := c.GetString("user_id")

	// Parse query parameters
	status := c.Query("status")
	prioridade := c.Query("prioridade")
	categoria := c.Query("categoria")
	talhaoID := c.Query("talhao_id")
	responsavel := c.Query("responsavel")
	dataInicio := c.Query("data_inicio")
	dataFim := c.Query("data_fim")
	search := c.Query("search")
	atrasadas := c.Query("atrasadas") == "true"
	hoje := c.Query("hoje") == "true"
	proximas := c.Query("proximas") == "true"

	// Pagination
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 50
	}
	offset := (page - 1) * limit

	// Sorting
	sortBy := c.DefaultQuery("sort_by", "data_inicio")
	sortOrder := c.DefaultQuery("sort_order", "desc")

	// Validate sort parameters
	validSortFields := []string{"titulo", "data_inicio", "data_fim", "status", "prioridade", "categoria", "responsavel", "custo_estimado", "created_at"}
	if !utils.Contains(validSortFields, sortBy) {
		sortBy = "data_inicio"
	}
	if sortOrder != "asc" && sortOrder != "desc" {
		sortOrder = "desc"
	}

	// Build query
	query := database.GetDB().Where("user_id = ?", userID)

	// Apply filters
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if prioridade != "" {
		query = query.Where("prioridade = ?", prioridade)
	}
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}
	if talhaoID != "" {
		query = query.Where("talhao_id = ?", talhaoID)
	}
	if responsavel != "" {
		query = query.Where("LOWER(responsavel) LIKE LOWER(?)", "%"+responsavel+"%")
	}
	if search != "" {
		searchTerm := "%" + strings.ToLower(search) + "%"
		query = query.Where("(LOWER(titulo) LIKE ? OR LOWER(descricao) LIKE ? OR LOWER(observacoes) LIKE ?)",
			searchTerm, searchTerm, searchTerm)
	}
	if dataInicio != "" {
		if startDate, err := time.Parse("2006-01-02", dataInicio); err == nil {
			query = query.Where("data_inicio >= ?", startDate)
		}
	}
	if dataFim != "" {
		if endDate, err := time.Parse("2006-01-02", dataFim); err == nil {
			endDate = endDate.Add(23*time.Hour + 59*time.Minute + 59*time.Second)
			query = query.Where("data_inicio <= ?", endDate)
		}
	}
	if atrasadas {
		now := time.Now()
		query = query.Where("(data_prevista IS NOT NULL AND data_prevista < ? AND status NOT IN (?, ?)) OR (data_fim IS NULL AND data_inicio < ? AND status NOT IN (?, ?))",
			now, "Concluído", "Cancelado", now.AddDate(0, 0, -1), "Concluído", "Cancelado")
	}
	if hoje {
		today := time.Now().Format("2006-01-02")
		query = query.Where("DATE(data_inicio) = ?", today)
	}
	if proximas {
		now := time.Now()
		nextWeek := now.AddDate(0, 0, 7)
		query = query.Where("data_inicio BETWEEN ? AND ?", now, nextWeek)
	}

	// Count total records for pagination
	var total int64
	countQuery := query
	countQuery.Model(&models.Tarefa{}).Count(&total)

	// Get tasks with relationships
	var tarefas []models.Tarefa
	result := query.
		Preload("Talhao").
		Preload("EstoqueItem").
		Order(fmt.Sprintf("%s %s", sortBy, sortOrder)).
		Limit(limit).
		Offset(offset).
		Find(&tarefas)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar tarefas",
			"details": result.Error.Error(),
		})
		return
	}

	// Build response with additional fields
	var response []TarefaResponse
	now := time.Now()

	for _, tarefa := range tarefas {
		tarefaResp := TarefaResponse{
			Tarefa:             tarefa,
			StatusAlerta:       calculateStatusAlerta(tarefa, now),
			ProgressoExecucao:  calculateProgressoExecucao(tarefa),
			EficienciaEstimada: calculateEficienciaEstimada(tarefa),
		}

		// Calculate days late
		if tarefa.Status != "Concluído" && tarefa.Status != "Cancelado" {
			if tarefa.DataPrevista != nil && tarefa.DataPrevista.Before(now) {
				dias := int(now.Sub(*tarefa.DataPrevista).Hours() / 24)
				tarefaResp.DiasAtraso = &dias
			} else if tarefa.DataFim == nil && tarefa.DataInicio.Before(now.AddDate(0, 0, -1)) {
				dias := int(now.Sub(tarefa.DataInicio).Hours() / 24)
				tarefaResp.DiasAtraso = &dias
			}
		}

		response = append(response, tarefaResp)
	}

	// Calculate pagination metadata
	totalPages := int((total + int64(limit) - 1) / int64(limit))

	c.JSON(http.StatusOK, gin.H{
		"data": response,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total":        total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
		},
		"filters_applied": gin.H{
			"status":      status,
			"prioridade":  prioridade,
			"categoria":   categoria,
			"talhao_id":   talhaoID,
			"responsavel": responsavel,
			"data_inicio": dataInicio,
			"data_fim":    dataFim,
			"search":      search,
			"atrasadas":   atrasadas,
			"hoje":        hoje,
			"proximas":    proximas,
		},
	})
}

// GetTarefa returns a specific task with detailed information
func GetTarefa(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.GetDB().
		Where("id = ? AND user_id = ?", tarefaID, userID).
		Preload("Talhao").
		Preload("EstoqueItem").
		First(&tarefa)

	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Tarefa não encontrada",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error":   "Erro ao buscar tarefa",
				"details": result.Error.Error(),
			})
		}
		return
	}

	// Build detailed response
	now := time.Now()
	response := TarefaResponse{
		Tarefa:             tarefa,
		StatusAlerta:       calculateStatusAlerta(tarefa, now),
		ProgressoExecucao:  calculateProgressoExecucao(tarefa),
		EficienciaEstimada: calculateEficienciaEstimada(tarefa),
	}

	// Calculate days late
	if tarefa.Status != "Concluído" && tarefa.Status != "Cancelado" {
		if tarefa.DataPrevista != nil && tarefa.DataPrevista.Before(now) {
			dias := int(now.Sub(*tarefa.DataPrevista).Hours() / 24)
			response.DiasAtraso = &dias
		} else if tarefa.DataFim == nil && tarefa.DataInicio.Before(now.AddDate(0, 0, -1)) {
			dias := int(now.Sub(tarefa.DataInicio).Hours() / 24)
			response.DiasAtraso = &dias
		}
	}

	// Get related tasks in the same talhao
	var tarefasRelacionadas []models.Tarefa
	if tarefa.TalhaoID != nil {
		database.GetDB().
			Where("talhao_id = ? AND id != ? AND user_id = ?", tarefa.TalhaoID, tarefa.ID, userID).
			Order("data_inicio DESC").
			Limit(5).
			Find(&tarefasRelacionadas)
	}

	c.JSON(http.StatusOK, gin.H{
		"tarefa":               response,
		"tarefas_relacionadas": tarefasRelacionadas,
	})
}

// CreateTarefa creates a new task with comprehensive validation
func CreateTarefa(c *gin.Context) {
	userID := c.GetString("user_id")

	var req TarefaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados inválidos",
			"details": err.Error(),
		})
		return
	}

	// Additional validations
	if err := validateTarefaRequest(req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}

	// Parse user ID
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "ID de usuário inválido",
		})
		return
	}

	// Start database transaction
	tx := database.GetDB().Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao iniciar transação",
		})
		return
	}

	// Create new task
	tarefa := models.Tarefa{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:        userUUID,
		Titulo:        strings.TrimSpace(req.Titulo),
		Descricao:     req.Descricao,
		DataInicio:    req.DataInicio,
		DataFim:       req.DataFim,
		DataPrevista:  req.DataPrevista,
		Hora:          req.Hora,
		Status:        getDefaultTarefaStatus(req.Status),
		Prioridade:    getDefaultPrioridade(req.Prioridade),
		Categoria:     req.Categoria,
		Tipo:          req.Tipo,
		Responsavel:   strings.TrimSpace(req.Responsavel),
		Equipamento:   req.Equipamento,
		QuantidadeApl: decimal.NewFromFloat(req.QuantidadeApl),
		UnidadeApl:    req.UnidadeApl,
		AreaAplicada:  decimal.NewFromFloat(req.AreaAplicada),
		CustoEstimado: decimal.NewFromFloat(req.CustoEstimado),
		TempoEstimado: req.TempoEstimado,
		Observacoes:   req.Observacoes,
	}

	// Validate and set talhao ID if provided
	if req.TalhaoID != nil && *req.TalhaoID != "" {
		talhaoUUID, err := uuid.Parse(*req.TalhaoID)
		if err != nil {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "ID de talhão inválido",
			})
			return
		}

		// Verify talhao exists and belongs to user
		var talhao models.Talhao
		if err := tx.Where("id = ? AND user_id = ?", talhaoUUID, userUUID).First(&talhao).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "Talhão não encontrado ou não pertence ao usuário",
			})
			return
		}
		tarefa.TalhaoID = &talhaoUUID
	}

	// Validate and set estoque item ID if provided
	if req.EstoqueItemID != nil && *req.EstoqueItemID != "" {
		estoqueUUID, err := uuid.Parse(*req.EstoqueItemID)
		if err != nil {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "ID de item de estoque inválido",
			})
			return
		}

		// Verify estoque item exists and belongs to user
		var estoqueItem models.EstoqueItem
		if err := tx.Where("id = ? AND user_id = ?", estoqueUUID, userUUID).First(&estoqueItem).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "Item de estoque não encontrado ou não pertence ao usuário",
			})
			return
		}
		tarefa.EstoqueItemID = &estoqueUUID
	}

	// Create task
	if err := tx.Create(&tarefa).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao criar tarefa",
			"details": err.Error(),
		})
		return
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao finalizar criação da tarefa",
		})
		return
	}

	// Load relationships for response
	database.GetDB().
		Preload("Talhao").
		Preload("EstoqueItem").
		Where("id = ?", tarefa.ID).
		First(&tarefa)

	// Log activity
	database.LogActivity(
		userUUID,
		"CREATE",
		"tarefa",
		&tarefa.ID,
		fmt.Sprintf("Tarefa criada: %s", tarefa.Titulo),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Tarefa criada com sucesso",
		"tarefa":  tarefa,
	})
}

// UpdateTarefa updates an existing task with comprehensive validation
func UpdateTarefa(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.GetDB().Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Tarefa não encontrada",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar tarefa",
			})
		}
		return
	}

	var req UpdateTarefaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados inválidos",
			"details": err.Error(),
		})
		return
	}

	// Store original values for change tracking
	originalStatus := tarefa.Status

	// Start transaction
	tx := database.GetDB().Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao iniciar transação",
		})
		return
	}

	// Update only provided fields
	updates := make(map[string]interface{})

	if req.Titulo != "" {
		updates["titulo"] = strings.TrimSpace(req.Titulo)
	}
	if req.Descricao != "" {
		updates["descricao"] = req.Descricao
	}
	if req.DataInicio != nil {
		updates["data_inicio"] = *req.DataInicio
	}
	if req.DataFim != nil {
		updates["data_fim"] = *req.DataFim
	}
	if req.DataPrevista != nil {
		updates["data_prevista"] = *req.DataPrevista
	}
	if req.Hora != "" {
		updates["hora"] = req.Hora
	}
	if req.Status != "" {
		updates["status"] = req.Status
		// Auto-set data_fim when task is completed
		if req.Status == "Concluído" && tarefa.DataFim == nil {
			now := time.Now()
			updates["data_fim"] = now
		}
	}
	if req.Prioridade != "" {
		updates["prioridade"] = req.Prioridade
	}
	if req.Categoria != "" {
		updates["categoria"] = req.Categoria
	}
	if req.Tipo != "" {
		updates["tipo"] = req.Tipo
	}
	if req.Responsavel != "" {
		updates["responsavel"] = strings.TrimSpace(req.Responsavel)
	}
	if req.Equipamento != "" {
		updates["equipamento"] = req.Equipamento
	}
	if req.QuantidadeApl != nil {
		updates["quantidade_apl"] = decimal.NewFromFloat(*req.QuantidadeApl)
	}
	if req.UnidadeApl != "" {
		updates["unidade_apl"] = req.UnidadeApl
	}
	if req.AreaAplicada != nil {
		updates["area_aplicada"] = decimal.NewFromFloat(*req.AreaAplicada)
	}
	if req.CustoEstimado != nil {
		updates["custo_estimado"] = decimal.NewFromFloat(*req.CustoEstimado)
	}
	if req.CustoReal != nil {
		updates["custo_real"] = decimal.NewFromFloat(*req.CustoReal)
	}
	if req.TempoEstimado != nil {
		updates["tempo_estimado"] = *req.TempoEstimado
	}
	if req.TempoReal != nil {
		updates["tempo_real"] = *req.TempoReal
	}
	if req.Resultado != "" {
		updates["resultado"] = req.Resultado
	}
	if req.Observacoes != "" {
		updates["observacoes"] = req.Observacoes
	}

	// Handle talhao ID update
	if req.TalhaoID != nil {
		if *req.TalhaoID == "" {
			updates["talhao_id"] = nil
		} else {
			talhaoUUID, err := uuid.Parse(*req.TalhaoID)
			if err != nil {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{
					"error": "ID de talhão inválido",
				})
				return
			}

			// Verify talhao exists and belongs to user
			var talhao models.Talhao
			if err := tx.Where("id = ? AND user_id = ?", talhaoUUID, userID).First(&talhao).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{
					"error": "Talhão não encontrado ou não pertence ao usuário",
				})
				return
			}
			updates["talhao_id"] = talhaoUUID
		}
	}

	// Handle estoque item ID update
	if req.EstoqueItemID != nil {
		if *req.EstoqueItemID == "" {
			updates["estoque_item_id"] = nil
		} else {
			estoqueUUID, err := uuid.Parse(*req.EstoqueItemID)
			if err != nil {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{
					"error": "ID de item de estoque inválido",
				})
				return
			}

			// Verify estoque item exists and belongs to user
			var estoqueItem models.EstoqueItem
			if err := tx.Where("id = ? AND user_id = ?", estoqueUUID, userID).First(&estoqueItem).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{
					"error": "Item de estoque não encontrado ou não pertence ao usuário",
				})
				return
			}
			updates["estoque_item_id"] = estoqueUUID
		}
	}

	updates["updated_at"] = time.Now()

	// Update task
	result = tx.Model(&tarefa).Updates(updates)
	if result.Error != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao atualizar tarefa",
			"details": result.Error.Error(),
		})
		return
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao finalizar atualização da tarefa",
		})
		return
	}

	// Fetch updated task with relationships
	database.GetDB().
		Preload("Talhao").
		Preload("EstoqueItem").
		Where("id = ?", tarefaID).
		First(&tarefa)

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"tarefa",
		&tarefa.ID,
		fmt.Sprintf("Tarefa atualizada: %s (status: %s -> %s)", tarefa.Titulo, originalStatus, tarefa.Status),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Tarefa atualizada com sucesso",
		"tarefa":  tarefa,
	})
}

// DeleteTarefa deletes a task with validation
func DeleteTarefa(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.GetDB().Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Tarefa não encontrada",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar tarefa",
			})
		}
		return
	}

	// Prevent deletion of completed tasks (business rule)
	if tarefa.Status == "Concluído" {
		c.JSON(http.StatusConflict, gin.H{
			"error": "Não é possível excluir tarefas concluídas",
		})
		return
	}

	// Soft delete the task
	result = database.GetDB().Delete(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao excluir tarefa",
			"details": result.Error.Error(),
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"DELETE",
		"tarefa",
		&tarefa.ID,
		fmt.Sprintf("Tarefa excluída: %s", tarefa.Titulo),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Tarefa excluída com sucesso",
	})
}

// GetTarefasHoje returns today's tasks
func GetTarefasHoje(c *gin.Context) {
	userID := c.GetString("user_id")
	hoje := time.Now().Format("2006-01-02")

	var tarefas []models.Tarefa
	result := database.GetDB().
		Where("user_id = ? AND DATE(data_inicio) = ?", userID, hoje).
		Preload("Talhao").
		Preload("EstoqueItem").
		Order("hora ASC, prioridade DESC").
		Find(&tarefas)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar tarefas de hoje",
			"details": result.Error.Error(),
		})
		return
	}

	// Build enhanced response
	var response []TarefaResponse
	now := time.Now()

	for _, tarefa := range tarefas {
		tarefaResp := TarefaResponse{
			Tarefa:             tarefa,
			StatusAlerta:       calculateStatusAlerta(tarefa, now),
			ProgressoExecucao:  calculateProgressoExecucao(tarefa),
			EficienciaEstimada: calculateEficienciaEstimada(tarefa),
		}
		response = append(response, tarefaResp)
	}

	c.JSON(http.StatusOK, gin.H{
		"tarefas": response,
		"total":   len(response),
		"data":    hoje,
	})
}

// GetTarefasProximas returns upcoming tasks (next 7 days)
func GetTarefasProximas(c *gin.Context) {
	userID := c.GetString("user_id")
	hoje := time.Now()
	proximaSemana := hoje.AddDate(0, 0, 7)

	var tarefas []models.Tarefa
	result := database.GetDB().
		Where("user_id = ? AND data_inicio BETWEEN ? AND ? AND status NOT IN (?, ?)",
			userID, hoje.Format("2006-01-02"), proximaSemana.Format("2006-01-02"), "Concluído", "Cancelado").
		Preload("Talhao").
		Preload("EstoqueItem").
		Order("data_inicio ASC, hora ASC, prioridade DESC").
		Find(&tarefas)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar tarefas próximas",
			"details": result.Error.Error(),
		})
		return
	}

	// Group by date
	tarefasPorDia := make(map[string][]TarefaResponse)
	now := time.Now()

	for _, tarefa := range tarefas {
		dataKey := tarefa.DataInicio.Format("2006-01-02")
		tarefaResp := TarefaResponse{
			Tarefa:             tarefa,
			StatusAlerta:       calculateStatusAlerta(tarefa, now),
			ProgressoExecucao:  calculateProgressoExecucao(tarefa),
			EficienciaEstimada: calculateEficienciaEstimada(tarefa),
		}
		tarefasPorDia[dataKey] = append(tarefasPorDia[dataKey], tarefaResp)
	}

	c.JSON(http.StatusOK, gin.H{
		"tarefas_por_dia": tarefasPorDia,
		"total":           len(tarefas),
		"periodo": gin.H{
			"inicio": hoje.Format("2006-01-02"),
			"fim":    proximaSemana.Format("2006-01-02"),
		},
	})
}

// GetTarefaStats returns comprehensive task statistics
func GetTarefaStats(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats TarefaStatsResponse

	// Basic counts
	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ?", userID).Count(&stats.TotalTarefas)
	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Pendente").Count(&stats.TarefasPendentes)
	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Em Andamento").Count(&stats.TarefasAndamento)
	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Concluído").Count(&stats.TarefasConcluidas)

	// Today's tasks
	hoje := time.Now().Format("2006-01-02")
	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ? AND DATE(data_inicio) = ?", userID, hoje).Count(&stats.TarefasHoje)

	// This week's tasks
	inicioSemana := time.Now().AddDate(0, 0, -int(time.Now().Weekday()))
	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ? AND data_inicio >= ?", userID, inicioSemana).Count(&stats.TarefasSemana)

	// Overdue tasks
	ontem := time.Now().AddDate(0, 0, -1).Format("2006-01-02")
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND ((data_prevista IS NOT NULL AND DATE(data_prevista) < ?) OR (data_prevista IS NULL AND DATE(data_inicio) < ?)) AND status NOT IN (?, ?)",
			userID, ontem, ontem, "Concluído", "Cancelado").
		Count(&stats.TarefasAtrasadas)

	// Group by category
	type CategoryCount struct {
		Categoria string `json:"categoria"`
		Count     int64  `json:"count"`
	}
	var categoryCounts []CategoryCount
	database.GetDB().Model(&models.Tarefa{}).
		Select("categoria, COUNT(*) as count").
		Where("user_id = ?", userID).
		Group("categoria").
		Scan(&categoryCounts)

	stats.PorCategoria = make(map[string]int64)
	for _, cc := range categoryCounts {
		stats.PorCategoria[cc.Categoria] = cc.Count
	}

	// Group by status
	type StatusCount struct {
		Status string `json:"status"`
		Count  int64  `json:"count"`
	}
	var statusCounts []StatusCount
	database.GetDB().Model(&models.Tarefa{}).
		Select("status, COUNT(*) as count").
		Where("user_id = ?", userID).
		Group("status").
		Scan(&statusCounts)

	stats.PorStatus = make(map[string]int64)
	for _, sc := range statusCounts {
		stats.PorStatus[sc.Status] = sc.Count
	}

	// Group by priority
	type PriorityCount struct {
		Prioridade string `json:"prioridade"`
		Count      int64  `json:"count"`
	}
	var priorityCounts []PriorityCount
	database.GetDB().Model(&models.Tarefa{}).
		Select("prioridade, COUNT(*) as count").
		Where("user_id = ?", userID).
		Group("prioridade").
		Scan(&priorityCounts)

	stats.PorPrioridade = make(map[string]int64)
	for _, pc := range priorityCounts {
		stats.PorPrioridade[pc.Prioridade] = pc.Count
	}

	// Calculate efficiency
	if stats.TotalTarefas > 0 {
		stats.EficienciaGeral = float64(stats.TarefasConcluidas) / float64(stats.TotalTarefas) * 100
	}

	// Calculate average execution time
	var avgTime sql.NullFloat64
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND tempo_real > 0", userID).
		Select("AVG(tempo_real)").
		Scan(&avgTime)
	if avgTime.Valid {
		stats.TempoMedioExec = avgTime.Float64
	}

	// Calculate average real cost
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND custo_real > 0", userID).
		Select("AVG(custo_real)").
		Scan(&stats.CustoMedioReal)

	// Get execution trend for last 30 days
	stats.TendenciaExecucao = getTendenciaExecucao(userID)

	c.JSON(http.StatusOK, stats)
}

// CompleteTask marks a task as completed
func CompleteTask(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.GetDB().Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Tarefa não encontrada",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar tarefa",
			})
		}
		return
	}

	if tarefa.Status == "Concluído" {
		c.JSON(http.StatusConflict, gin.H{
			"error": "Tarefa já está concluída",
		})
		return
	}

	// Update task status and completion date
	now := time.Now()
	updates := map[string]interface{}{
		"status":     "Concluído",
		"data_fim":   now,
		"updated_at": now,
	}

	result = database.GetDB().Model(&tarefa).Updates(updates)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao completar tarefa",
			"details": result.Error.Error(),
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"tarefa",
		&tarefa.ID,
		fmt.Sprintf("Tarefa concluída: %s", tarefa.Titulo),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Tarefa concluída com sucesso",
		"tarefa": gin.H{
			"id":       tarefa.ID,
			"status":   "Concluído",
			"data_fim": now,
		},
	})
}

// UpdateTarefaStatus updates only the status of a task
func UpdateTarefaStatus(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var req struct {
		Status string `json:"status" binding:"required,oneof=Pendente Agendado 'Em Andamento' Concluído Cancelado"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados inválidos",
			"details": err.Error(),
		})
		return
	}

	var tarefa models.Tarefa
	if err := database.GetDB().Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Tarefa não encontrada",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar tarefa",
			})
		}
		return
	}

	originalStatus := tarefa.Status
	updates := map[string]interface{}{
		"status":     req.Status,
		"updated_at": time.Now(),
	}

	// Auto-set data_fim when task is completed
	if req.Status == "Concluído" && tarefa.DataFim == nil {
		updates["data_fim"] = time.Now()
	}

	if err := database.GetDB().Model(&tarefa).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao atualizar status",
			"details": err.Error(),
		})
		return
	}

	// Reload updated task
	database.GetDB().Where("id = ?", tarefaID).First(&tarefa)

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"tarefa",
		&tarefa.ID,
		fmt.Sprintf("Status da tarefa alterado: %s (%s -> %s)", tarefa.Titulo, originalStatus, req.Status),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Status atualizado com sucesso",
		"tarefa":  tarefa,
	})
}

// GetTarefasEstatisticas returns detailed task statistics
func GetTarefasEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	var tarefas []models.Tarefa
	if err := database.GetDB().Where("user_id = ?", userID).Find(&tarefas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar tarefas",
			"details": err.Error(),
		})
		return
	}

	statusCount := make(map[string]int)
	tipoCount := make(map[string]int)
	categoriaCount := make(map[string]int)
	prioridadeCount := make(map[string]int)
	var tarefasVencidas int
	var custoTotalEstimado, custoTotalReal decimal.Decimal
	var tempoTotalEstimado, tempoTotalReal int
	hoje := time.Now()

	for _, tarefa := range tarefas {
		statusCount[tarefa.Status]++
		tipoCount[tarefa.Tipo]++
		categoriaCount[tarefa.Categoria]++
		prioridadeCount[tarefa.Prioridade]++

		// Check if overdue
		if tarefa.Status != "Concluído" && tarefa.Status != "Cancelado" {
			if (tarefa.DataPrevista != nil && tarefa.DataPrevista.Before(hoje)) ||
				(tarefa.DataPrevista == nil && tarefa.DataInicio.Before(hoje.AddDate(0, 0, -1))) {
				tarefasVencidas++
			}
		}

		custoTotalEstimado = custoTotalEstimado.Add(tarefa.CustoEstimado)
		custoTotalReal = custoTotalReal.Add(tarefa.CustoReal)
		tempoTotalEstimado += tarefa.TempoEstimado
		tempoTotalReal += tarefa.TempoReal
	}

	// Calculate efficiency metrics
	var eficienciaExecucao, eficienciaCusto, eficienciaTempo float64
	totalTarefas := len(tarefas)

	if totalTarefas > 0 {
		eficienciaExecucao = float64(statusCount["Concluído"]) / float64(totalTarefas) * 100
	}

	if !custoTotalEstimado.IsZero() && !custoTotalReal.IsZero() {
		custoEstFloat, _ := custoTotalEstimado.Float64()
		custoRealFloat, _ := custoTotalReal.Float64()
		if custoEstFloat > 0 && custoRealFloat > 0 {
			eficienciaCusto = (custoEstFloat - custoRealFloat) / custoEstFloat * 100
		}
	}

	if tempoTotalEstimado > 0 && tempoTotalReal > 0 {
		eficienciaTempo = float64(tempoTotalEstimado-tempoTotalReal) / float64(tempoTotalEstimado) * 100
	}

	estatisticas := gin.H{
		"resumo": gin.H{
			"total_tarefas":       totalTarefas,
			"tarefas_vencidas":    tarefasVencidas,
			"concluidas":          statusCount["Concluído"],
			"pendentes":           statusCount["Pendente"],
			"em_andamento":        statusCount["Em Andamento"],
			"canceladas":          statusCount["Cancelado"],
			"eficiencia_execucao": eficienciaExecucao,
			"eficiencia_custo":    eficienciaCusto,
			"eficiencia_tempo":    eficienciaTempo,
		},
		"breakdown": gin.H{
			"por_status":     statusCount,
			"por_tipo":       tipoCount,
			"por_categoria":  categoriaCount,
			"por_prioridade": prioridadeCount,
		},
		"financeiro": gin.H{
			"custo_total_estimado": custoTotalEstimado,
			"custo_total_real":     custoTotalReal,
			"economia_realizada":   custoTotalEstimado.Sub(custoTotalReal),
		},
		"tempo": gin.H{
			"tempo_total_estimado": tempoTotalEstimado,
			"tempo_total_real":     tempoTotalReal,
			"tempo_economizado":    tempoTotalEstimado - tempoTotalReal,
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"estatisticas": estatisticas,
	})
}

// GetTarefasCalendario returns tasks formatted for calendar view
func GetTarefasCalendario(c *gin.Context) {
	userID := c.GetString("user_id")
	dataInicio := c.Query("data_inicio")
	dataFim := c.Query("data_fim")

	query := database.GetDB().Where("user_id = ?", userID).Preload("Talhao")

	if dataInicio != "" && dataFim != "" {
		query = query.Where("data_inicio BETWEEN ? AND ?", dataInicio, dataFim)
	}

	var tarefas []models.Tarefa
	if err := query.Find(&tarefas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar tarefas",
			"details": err.Error(),
		})
		return
	}

	// Format for calendar
	var eventos []gin.H
	for _, tarefa := range tarefas {
		cor := getStatusColor(tarefa.Status)

		evento := gin.H{
			"id":          tarefa.ID,
			"title":       tarefa.Titulo,
			"date":        tarefa.DataInicio.Format("2006-01-02"),
			"time":        tarefa.Hora,
			"color":       cor,
			"categoria":   tarefa.Categoria,
			"status":      tarefa.Status,
			"prioridade":  tarefa.Prioridade,
			"responsavel": tarefa.Responsavel,
			"descricao":   tarefa.Descricao,
		}

		if tarefa.Talhao != nil {
			evento["talhao"] = gin.H{
				"id":   tarefa.Talhao.ID,
				"nome": tarefa.Talhao.Nome,
			}
		}

		eventos = append(eventos, evento)
	}

	c.JSON(http.StatusOK, gin.H{
		"eventos": eventos,
		"total":   len(eventos),
		"periodo": gin.H{
			"inicio": dataInicio,
			"fim":    dataFim,
		},
	})
}

// Helper functions

// validateTarefaRequest validates the task request
func validateTarefaRequest(req TarefaRequest) error {
	// Validate date logic
	if req.DataFim != nil && req.DataFim.Before(req.DataInicio) {
		return fmt.Errorf("data de fim não pode ser anterior à data de início")
	}

	if req.DataPrevista != nil && req.DataPrevista.Before(req.DataInicio) {
		return fmt.Errorf("data prevista não pode ser anterior à data de início")
	}

	// Validate time format
	if req.Hora != "" {
		if _, err := time.Parse("15:04", req.Hora); err != nil {
			return fmt.Errorf("formato de hora inválido (use HH:MM)")
		}
	}

	// Validate area and quantity consistency
	if req.AreaAplicada > 0 && req.QuantidadeApl == 0 {
		return fmt.Errorf("quantidade aplicada deve ser informada quando área aplicada for especificada")
	}

	return nil
}

// getDefaultTarefaStatus returns the default status for a task
func getDefaultTarefaStatus(status string) string {
	if status == "" {
		return "Pendente"
	}
	return status
}

// getDefaultPrioridade returns the default priority for a task
func getDefaultPrioridade(prioridade string) string {
	if prioridade == "" {
		return "Média"
	}
	return prioridade
}

// calculateStatusAlerta calculates alert status for a task (wrapper for calculateTarefaStatusAlerta)
func calculateStatusAlerta(tarefa models.Tarefa, now time.Time) string {
	if tarefa.Status == "Concluído" || tarefa.Status == "Cancelado" {
		return "normal"
	}

	// Check if overdue
	if tarefa.DataPrevista != nil && tarefa.DataPrevista.Before(now) {
		return "critico"
	}

	if tarefa.DataPrevista == nil && tarefa.DataInicio.Before(now.AddDate(0, 0, -1)) {
		return "critico"
	}

	// Check if due soon (within 24 hours)
	if tarefa.DataPrevista != nil {
		diff := tarefa.DataPrevista.Sub(now)
		if diff <= 24*time.Hour && diff > 0 {
			return "alerta"
		}
	}

	// Check priority
	if tarefa.Prioridade == "Crítica" || tarefa.Prioridade == "Alta" {
		return "atencao"
	}

	return "normal"
}

// calculateProgressoExecucao calculates execution progress
func calculateProgressoExecucao(tarefa models.Tarefa) float64 {
	switch tarefa.Status {
	case "Concluído":
		return 100.0
	case "Cancelado":
		return 0.0
	case "Em Andamento":
		// Calculate based on time elapsed
		if tarefa.TempoEstimado > 0 && tarefa.TempoReal > 0 {
			return float64(tarefa.TempoReal) / float64(tarefa.TempoEstimado) * 100
		}
		return 50.0 // Default for in progress
	case "Agendado":
		return 10.0
	default: // Pendente
		return 0.0
	}
}

// calculateEficienciaEstimada calculates estimated efficiency
func calculateEficienciaEstimada(tarefa models.Tarefa) float64 {
	if tarefa.Status != "Concluído" {
		return 0.0
	}

	efficiency := 100.0

	// Time efficiency
	if tarefa.TempoEstimado > 0 && tarefa.TempoReal > 0 {
		timeEfficiency := float64(tarefa.TempoEstimado) / float64(tarefa.TempoReal) * 100
		if timeEfficiency > 100 {
			timeEfficiency = 100
		}
		efficiency = (efficiency + timeEfficiency) / 2
	}

	// Cost efficiency
	if !tarefa.CustoEstimado.IsZero() && !tarefa.CustoReal.IsZero() {
		custoEst, _ := tarefa.CustoEstimado.Float64()
		custoReal, _ := tarefa.CustoReal.Float64()
		if custoEst > 0 && custoReal > 0 {
			costEfficiency := custoEst / custoReal * 100
			if costEfficiency > 100 {
				costEfficiency = 100
			}
			efficiency = (efficiency + costEfficiency) / 2
		}
	}

	return efficiency
}

// getStatusColor returns color for task status
func getStatusColor(status string) string {
	switch status {
	case "Concluído":
		return "#28a745" // green
	case "Em Andamento":
		return "#ffc107" // yellow
	case "Agendado":
		return "#17a2b8" // teal
	case "Cancelado":
		return "#6c757d" // gray
	default: // Pendente
		return "#dc3545" // red
	}
}

// getTendenciaExecucao gets execution trend for last 30 days
func getTendenciaExecucao(userID string) []TendenciaExecucaoPoint {
	var pontos []TendenciaExecucaoPoint

	// Generate points for last 30 days
	for i := 29; i >= 0; i-- {
		date := time.Now().AddDate(0, 0, -i)
		dateStr := date.Format("2006-01-02")

		var concluidas int64
		var total int64

		database.GetDB().Model(&models.Tarefa{}).
			Where("user_id = ? AND DATE(data_fim) = ? AND status = ?", userID, dateStr, "Concluído").
			Count(&concluidas)

		database.GetDB().Model(&models.Tarefa{}).
			Where("user_id = ? AND DATE(data_inicio) = ?", userID, dateStr).
			Count(&total)

		eficiencia := 0.0
		if total > 0 {
			eficiencia = float64(concluidas) / float64(total) * 100
		}

		pontos = append(pontos, TendenciaExecucaoPoint{
			Data:       dateStr,
			Concluidas: concluidas,
			Eficiencia: eficiencia,
		})
	}

	return pontos
}
