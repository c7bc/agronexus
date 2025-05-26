package services

import (
	"encoding/json"
	"fmt"
	"log"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// NotificationService manages notifications and alerts
type NotificationService struct {
	db *gorm.DB
}

// NewNotificationService creates a new notification service
func NewNotificationService() *NotificationService {
	return &NotificationService{
		db: database.GetDB(),
	}
}

// NotificationRequest represents a notification request
type NotificationRequest struct {
	UserID   string                 `json:"user_id"`
	Type     string                 `json:"type"`
	Title    string                 `json:"title"`
	Message  string                 `json:"message"`
	Priority string                 `json:"priority"`
	Category string                 `json:"category"`
	Data     map[string]interface{} `json:"data,omitempty"`
}

// CreateNotification creates a new notification
func (ns *NotificationService) CreateNotification(req NotificationRequest) error {
	// Validar dados da notificação
	if req.UserID == "" || req.Type == "" || req.Message == "" {
		return fmt.Errorf("campos obrigatórios não preenchidos")
	}

	// Parse UserID to UUID
	userID, err := uuid.Parse(req.UserID)
	if err != nil {
		return fmt.Errorf("invalid user ID: %v", err)
	}

	// Criar notificação no banco
	notification := models.Notificacao{
		UserID:     userID,
		Tipo:       req.Type,
		Titulo:     req.Title,
		Mensagem:   req.Message,
		Prioridade: req.Priority,
		Categoria:  req.Category,
		Lida:       false,
	}

	// Salvar dados adicionais como JSON
	if req.Data != nil {
		dataJSON, err := json.Marshal(req.Data)
		if err == nil {
			notification.Metadados = string(dataJSON)
		}
	}

	if err := ns.db.Create(&notification).Error; err != nil {
		log.Printf("Erro ao salvar notificação: %v", err)
		return err
	}

	log.Printf("Notificação criada: %s para usuário %s", req.Type, req.UserID)
	return nil
}

// GetUserNotifications returns user notifications
func (ns *NotificationService) GetUserNotifications(userID string, limit int, onlyUnread bool) ([]models.Notificacao, error) {
	uid, err := uuid.Parse(userID)
	if err != nil {
		return nil, fmt.Errorf("invalid user ID: %v", err)
	}

	var notifications []models.Notificacao
	query := ns.db.Where("user_id = ?", uid)

	if onlyUnread {
		query = query.Where("lida = ?", false)
	}

	if limit > 0 {
		query = query.Limit(limit)
	}

	err = query.Order("created_at DESC").Find(&notifications).Error
	return notifications, err
}

// MarkAsRead marks a notification as read
func (ns *NotificationService) MarkAsRead(notificationID string, userID string) error {
	uid, err := uuid.Parse(userID)
	if err != nil {
		return fmt.Errorf("invalid user ID: %v", err)
	}

	nid, err := uuid.Parse(notificationID)
	if err != nil {
		return fmt.Errorf("invalid notification ID: %v", err)
	}

	now := time.Now()
	return ns.db.Model(&models.Notificacao{}).
		Where("id = ? AND user_id = ?", nid, uid).
		Updates(map[string]interface{}{
			"lida":      true,
			"data_lida": &now,
		}).Error
}

// MarkAllAsRead marks all notifications as read for a user
func (ns *NotificationService) MarkAllAsRead(userID string) error {
	uid, err := uuid.Parse(userID)
	if err != nil {
		return fmt.Errorf("invalid user ID: %v", err)
	}

	now := time.Now()
	return ns.db.Model(&models.Notificacao{}).
		Where("user_id = ? AND lida = ?", uid, false).
		Updates(map[string]interface{}{
			"lida":      true,
			"data_lida": &now,
		}).Error
}

// GetUnreadCount returns count of unread notifications
func (ns *NotificationService) GetUnreadCount(userID string) (int64, error) {
	uid, err := uuid.Parse(userID)
	if err != nil {
		return 0, fmt.Errorf("invalid user ID: %v", err)
	}

	var count int64
	err = ns.db.Model(&models.Notificacao{}).
		Where("user_id = ? AND lida = ?", uid, false).
		Count(&count).Error
	return count, err
}

// CheckStockAlerts checks for low stock items and creates alerts
func (ns *NotificationService) CheckStockAlerts() error {
	var items []models.EstoqueItem
	err := ns.db.Where("quantidade < quantidade_minima").Find(&items).Error
	if err != nil {
		return err
	}

	for _, item := range items {
		// Check if alert already exists for this item
		var existingAlert models.Notificacao
		err := ns.db.Where("user_id = ? AND categoria = ? AND metadados LIKE ?",
			item.UserID, "estoque", fmt.Sprintf("%%\"item_id\":\"%s\"%%", item.ID.String())).
			Where("created_at > ?", time.Now().AddDate(0, 0, -1)).
			First(&existingAlert).Error

		if err == gorm.ErrRecordNotFound {
			// Create new alert
			err = ns.CreateNotification(NotificationRequest{
				UserID: item.UserID.String(),
				Type:   "estoque_baixo",
				Title:  fmt.Sprintf("Estoque baixo: %s", item.Nome),
				Message: fmt.Sprintf("O item %s está com estoque baixo (%.2f %s). Quantidade mínima: %.2f %s",
					item.Nome, item.Quantidade.InexactFloat64(), item.Unidade, item.QuantidadeMin.InexactFloat64(), item.Unidade),
				Category: "estoque",
				Priority: "alta",
				Data: map[string]interface{}{
					"item_id":          item.ID,
					"item_nome":        item.Nome,
					"quantidade_atual": item.Quantidade,
					"estoque_minimo":   item.QuantidadeMin,
					"unidade":          item.Unidade,
				},
			})
			if err != nil {
				log.Printf("Erro ao criar alerta de estoque: %v", err)
			}
		}
	}

	return nil
}

// CheckTaskAlerts checks for overdue and upcoming tasks
func (ns *NotificationService) CheckTaskAlerts() error {
	// Check overdue tasks
	var overdueTasks []models.Tarefa
	err := ns.db.Where("data_inicio < ? AND status != ?", time.Now(), "Concluído").Find(&overdueTasks).Error
	if err != nil {
		return err
	}

	for _, task := range overdueTasks {
		// Check if alert already exists
		var existingAlert models.Notificacao
		err := ns.db.Where("user_id = ? AND categoria = ? AND metadados LIKE ?",
			task.UserID, "tarefa", fmt.Sprintf("%%\"tarefa_id\":\"%s\"%%", task.ID.String())).
			Where("created_at > ?", time.Now().AddDate(0, 0, -1)).
			First(&existingAlert).Error

		if err == gorm.ErrRecordNotFound {
			// Calculate days since start date (DataInicio is time.Time, not *time.Time)
			daysSince := int(time.Since(task.DataInicio).Hours() / 24)

			err = ns.CreateNotification(NotificationRequest{
				UserID:   task.UserID.String(),
				Type:     "tarefa_atrasada",
				Title:    fmt.Sprintf("Tarefa atrasada: %s", task.Titulo),
				Message:  fmt.Sprintf("A tarefa %s está atrasada há %d dias", task.Titulo, daysSince),
				Category: "tarefa",
				Priority: "media",
				Data: map[string]interface{}{
					"tarefa_id":   task.ID,
					"tarefa_nome": task.Titulo,
					"dias_atraso": daysSince,
				},
			})
			if err != nil {
				log.Printf("Erro ao criar alerta de tarefa: %v", err)
			}
		}
	}

	// Check upcoming tasks (next 3 days)
	var upcomingTasks []models.Tarefa
	threeDaysFromNow := time.Now().AddDate(0, 0, 3)
	err = ns.db.Where("data_inicio BETWEEN ? AND ? AND status != ?",
		time.Now(), threeDaysFromNow, "Concluído").Find(&upcomingTasks).Error
	if err != nil {
		return err
	}

	for _, task := range upcomingTasks {
		var existingAlert models.Notificacao
		err := ns.db.Where("user_id = ? AND categoria = ? AND metadados LIKE ?",
			task.UserID, "tarefa", fmt.Sprintf("%%\"tarefa_id\":\"%s\"%%", task.ID.String())).
			Where("created_at > ?", time.Now().AddDate(0, 0, -1)).
			First(&existingAlert).Error

		if err == gorm.ErrRecordNotFound {
			// Calculate days until start date (DataInicio is time.Time, not *time.Time)
			daysUntil := int(time.Until(task.DataInicio).Hours() / 24)

			err = ns.CreateNotification(NotificationRequest{
				UserID:   task.UserID.String(),
				Type:     "tarefa_vencendo",
				Title:    fmt.Sprintf("Tarefa programada: %s", task.Titulo),
				Message:  fmt.Sprintf("A tarefa %s está programada para %d dias", task.Titulo, daysUntil),
				Category: "tarefa",
				Priority: "media",
				Data: map[string]interface{}{
					"tarefa_id":      task.ID,
					"tarefa_nome":    task.Titulo,
					"dias_restantes": daysUntil,
				},
			})
			if err != nil {
				log.Printf("Erro ao criar alerta de tarefa: %v", err)
			}
		}
	}

	return nil
}

// CheckFinancialAlerts checks for overdue and upcoming financial transactions
func (ns *NotificationService) CheckFinancialAlerts() error {
	// Check overdue bills
	var overdueBills []models.FinanceiroTransacao
	err := ns.db.Where("data_vencimento < ? AND status = ?", time.Now(), "Pendente").Find(&overdueBills).Error
	if err != nil {
		return err
	}

	for _, transaction := range overdueBills {
		var existingAlert models.Notificacao
		err := ns.db.Where("user_id = ? AND categoria = ? AND metadados LIKE ?",
			transaction.UserID, "financeiro", fmt.Sprintf("%%\"transacao_id\":\"%s\"%%", transaction.ID.String())).
			Where("created_at > ?", time.Now().AddDate(0, 0, -1)).
			First(&existingAlert).Error

		if err == gorm.ErrRecordNotFound {
			err = ns.CreateNotification(NotificationRequest{
				UserID:   transaction.UserID.String(),
				Type:     "conta_vencida",
				Title:    fmt.Sprintf("Conta vencida: %s", transaction.Descricao),
				Message:  fmt.Sprintf("A conta %s no valor de R$ %.2f está vencida", transaction.Descricao, transaction.Valor.InexactFloat64()),
				Category: "financeiro",
				Priority: "alta",
				Data: map[string]interface{}{
					"transacao_id": transaction.ID,
					"valor":        transaction.Valor,
					"tipo":         transaction.Tipo,
				},
			})
			if err != nil {
				log.Printf("Erro ao criar alerta financeiro: %v", err)
			}
		}
	}

	// Check bills due in 7 days
	var upcomingBills []models.FinanceiroTransacao
	sevenDaysFromNow := time.Now().AddDate(0, 0, 7)
	err = ns.db.Where("data_vencimento BETWEEN ? AND ? AND status = ?",
		time.Now(), sevenDaysFromNow, "Pendente").Find(&upcomingBills).Error
	if err != nil {
		return err
	}

	for _, transaction := range upcomingBills {
		var existingAlert models.Notificacao
		err := ns.db.Where("user_id = ? AND categoria = ? AND metadados LIKE ?",
			transaction.UserID, "financeiro", fmt.Sprintf("%%\"transacao_id\":\"%s\"%%", transaction.ID.String())).
			Where("created_at > ?", time.Now().AddDate(0, 0, -1)).
			First(&existingAlert).Error

		if err == gorm.ErrRecordNotFound {
			var daysUntil int
			if transaction.DataVencimento != nil {
				daysUntil = int(time.Until(*transaction.DataVencimento).Hours() / 24)
			}

			err = ns.CreateNotification(NotificationRequest{
				UserID:   transaction.UserID.String(),
				Type:     "conta_vencendo",
				Title:    fmt.Sprintf("Conta vencendo: %s", transaction.Descricao),
				Message:  fmt.Sprintf("A conta %s no valor de R$ %.2f vence em %d dias", transaction.Descricao, transaction.Valor.InexactFloat64(), daysUntil),
				Category: "financeiro",
				Priority: "media",
				Data: map[string]interface{}{
					"transacao_id":   transaction.ID,
					"valor":          transaction.Valor,
					"tipo":           transaction.Tipo,
					"dias_restantes": daysUntil,
				},
			})
			if err != nil {
				log.Printf("Erro ao criar alerta financeiro: %v", err)
			}
		}
	}

	return nil
}

// CheckWeatherAlerts checks weather conditions and creates alerts
func (ns *NotificationService) CheckWeatherAlerts() error {
	// This would typically integrate with the weather service
	// For now, just placeholder logic

	log.Println("Verificando alertas climáticos...")
	// TODO: Implement weather alert logic based on weather data
	return nil
}

// SendWeatherAlert sends weather-based notifications
func (ns *NotificationService) SendWeatherAlert(userID uuid.UUID, alert map[string]interface{}) error {
	alertType, ok := alert["type"].(string)
	if !ok {
		return fmt.Errorf("invalid alert type")
	}

	title, ok := alert["title"].(string)
	if !ok {
		return fmt.Errorf("invalid alert title")
	}

	message, ok := alert["message"].(string)
	if !ok {
		return fmt.Errorf("invalid alert message")
	}

	priority, ok := alert["priority"].(string)
	if !ok {
		priority = "media"
	}

	// Check if alert already exists
	var existingAlert models.Notificacao
	err := ns.db.Where("user_id = ? AND categoria = ? AND tipo = ?", userID, "clima", alertType).
		Where("created_at > ?", time.Now().AddDate(0, 0, -1)).
		First(&existingAlert).Error

	if err == gorm.ErrRecordNotFound {
		err = ns.CreateNotification(NotificationRequest{
			UserID:   userID.String(),
			Type:     alertType,
			Title:    title,
			Message:  message,
			Category: "clima",
			Priority: priority,
			Data:     alert,
		})
		if err != nil {
			log.Printf("Erro ao criar alerta climático: %v", err)
		}
	}

	return nil
}

// RunPeriodicChecks runs all periodic notification checks
func (ns *NotificationService) RunPeriodicChecks() error {
	log.Println("Executando verificações periódicas de notificações...")

	if err := ns.CheckStockAlerts(); err != nil {
		log.Printf("Erro ao verificar alertas de estoque: %v", err)
	}

	if err := ns.CheckTaskAlerts(); err != nil {
		log.Printf("Erro ao verificar alertas de tarefas: %v", err)
	}

	if err := ns.CheckFinancialAlerts(); err != nil {
		log.Printf("Erro ao verificar alertas financeiros: %v", err)
	}

	if err := ns.CheckWeatherAlerts(); err != nil {
		log.Printf("Erro ao verificar alertas climáticos: %v", err)
	}

	log.Println("Verificações periódicas concluídas")
	return nil
}

// CleanupExpiredNotifications removes old notifications
func (ns *NotificationService) CleanupExpiredNotifications() error {
	// Remove notifications older than 30 days
	thirtyDaysAgo := time.Now().AddDate(0, 0, -30)

	result := ns.db.Where("created_at < ?", thirtyDaysAgo).Delete(&models.Notificacao{})
	if result.Error != nil {
		return result.Error
	}

	log.Printf("Removidas %d notificações expiradas", result.RowsAffected)
	return nil
}
