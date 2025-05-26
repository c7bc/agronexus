package handlers

import (
	"net/http"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type TarefaRequest struct {
	TalhaoID    *string   `json:"talhao_id"`
	Titulo      string    `json:"titulo" binding:"required"`
	Descricao   string    `json:"descricao"`
	DataTarefa  time.Time `json:"data_tarefa" binding:"required"`
	Hora        string    `json:"hora"`
	Status      string    `json:"status"`
	Prioridade  string    `json:"prioridade"`
	Responsavel string    `json:"responsavel" binding:"required"`
	Tipo        string    `json:"tipo"`
}

// GetTarefas returns all tasks for the current user
func GetTarefas(c *gin.Context) {
	userID := c.GetString("user_id")
	status := c.Query("status")
	prioridade := c.Query("prioridade")

	query := database.DB.Where("user_id = ?", userID)
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if prioridade != "" {
		query = query.Where("prioridade = ?", prioridade)
	}

	var tarefas []models.Tarefa
	result := query.Preload("Talhao").Order("data_tarefa ASC").Find(&tarefas)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch tarefas"})
		return
	}

	c.JSON(http.StatusOK, tarefas)
}

// GetTarefa returns a specific task
func GetTarefa(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.DB.Where("id = ? AND user_id = ?", tarefaID, userID).
		Preload("Talhao").
		First(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tarefa not found"})
		return
	}

	c.JSON(http.StatusOK, tarefa)
}

// CreateTarefa creates a new task
func CreateTarefa(c *gin.Context) {
	userID := c.GetString("user_id")

	var req TarefaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	tarefa := models.Tarefa{
		UserID:      userUUID,
		Titulo:      req.Titulo,
		Descricao:   req.Descricao,
		DataTarefa:  req.DataTarefa,
		Hora:        req.Hora,
		Status:      req.Status,
		Prioridade:  req.Prioridade,
		Responsavel: req.Responsavel,
		Tipo:        req.Tipo,
	}

	// Set defaults
	if tarefa.Status == "" {
		tarefa.Status = "Pendente"
	}
	if tarefa.Prioridade == "" {
		tarefa.Prioridade = "Média"
	}

	// Parse talhao ID if provided
	if req.TalhaoID != nil && *req.TalhaoID != "" {
		talhaoUUID, err := uuid.Parse(*req.TalhaoID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid talhao ID"})
			return
		}
		tarefa.TalhaoID = &talhaoUUID
	}

	result := database.DB.Create(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create tarefa"})
		return
	}

	// Load talhao relationship
	database.DB.Preload("Talhao").First(&tarefa, tarefa.ID)

	c.JSON(http.StatusCreated, tarefa)
}

// UpdateTarefa updates an existing task
func UpdateTarefa(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.DB.Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tarefa not found"})
		return
	}

	var updateData map[string]interface{}
	if err := c.ShouldBindJSON(&updateData); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Remove protected fields
	delete(updateData, "id")
	delete(updateData, "user_id")

	result = database.DB.Model(&tarefa).Updates(updateData)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update tarefa"})
		return
	}

	// Load talhao relationship
	database.DB.Preload("Talhao").First(&tarefa, tarefa.ID)

	c.JSON(http.StatusOK, tarefa)
}

// DeleteTarefa deletes a task
func DeleteTarefa(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.DB.Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tarefa not found"})
		return
	}

	result = database.DB.Delete(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete tarefa"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Tarefa deleted successfully"})
}

// GetTarefasHoje returns today's tasks
func GetTarefasHoje(c *gin.Context) {
	userID := c.GetString("user_id")
	hoje := time.Now().Format("2006-01-02")

	var tarefas []models.Tarefa
	result := database.DB.Where("user_id = ? AND DATE(data_tarefa) = ?", userID, hoje).
		Preload("Talhao").
		Order("hora ASC").
		Find(&tarefas)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch today's tasks"})
		return
	}

	c.JSON(http.StatusOK, tarefas)
}

// GetTarefasProximas returns upcoming tasks (next 7 days)
func GetTarefasProximas(c *gin.Context) {
	userID := c.GetString("user_id")
	hoje := time.Now()
	proximaSemana := hoje.AddDate(0, 0, 7)

	var tarefas []models.Tarefa
	result := database.DB.Where("user_id = ? AND data_tarefa BETWEEN ? AND ?",
		userID, hoje.Format("2006-01-02"), proximaSemana.Format("2006-01-02")).
		Preload("Talhao").
		Order("data_tarefa ASC, hora ASC").
		Find(&tarefas)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch upcoming tasks"})
		return
	}

	c.JSON(http.StatusOK, tarefas)
}

// GetTarefaStats returns task statistics
func GetTarefaStats(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats struct {
		TotalTarefas     int64 `json:"total_tarefas"`
		Pendentes        int64 `json:"pendentes"`
		EmAndamento      int64 `json:"em_andamento"`
		Concluidas       int64 `json:"concluidas"`
		TarefasHoje      int64 `json:"tarefas_hoje"`
		TarefasAtrasadas int64 `json:"tarefas_atrasadas"`
	}

	// Total tasks
	database.DB.Model(&models.Tarefa{}).Where("user_id = ?", userID).Count(&stats.TotalTarefas)

	// By status
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Pendente").Count(&stats.Pendentes)
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Em Andamento").Count(&stats.EmAndamento)
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Concluído").Count(&stats.Concluidas)

	// Today's tasks
	hoje := time.Now().Format("2006-01-02")
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND DATE(data_tarefa) = ?", userID, hoje).Count(&stats.TarefasHoje)

	// Overdue tasks
	ontem := time.Now().AddDate(0, 0, -1).Format("2006-01-02")
	database.DB.Model(&models.Tarefa{}).
		Where("user_id = ? AND DATE(data_tarefa) < ? AND status != ?", userID, ontem, "Concluído").
		Count(&stats.TarefasAtrasadas)

	c.JSON(http.StatusOK, stats)
}

// CompleteTask marks a task as completed
func CompleteTask(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var tarefa models.Tarefa
	result := database.DB.Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tarefa not found"})
		return
	}

	tarefa.Status = "Concluído"
	result = database.DB.Save(&tarefa)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to complete task"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Task completed successfully"})
}

// UpdateTarefaStatus atualiza apenas o status de uma tarefa
func UpdateTarefaStatus(c *gin.Context) {
	userID := c.GetString("user_id")
	tarefaID := c.Param("id")

	var req struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var tarefa models.Tarefa
	if err := database.DB.Where("id = ? AND user_id = ?", tarefaID, userID).First(&tarefa).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tarefa não encontrada"})
		return
	}

	tarefa.Status = req.Status
	tarefa.UpdatedAt = time.Now()

	if err := database.DB.Save(&tarefa).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar status"})
		return
	}

	c.JSON(http.StatusOK, tarefa)
}

// GetTarefasEstatisticas retorna estatísticas das tarefas
func GetTarefasEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	var tarefas []models.Tarefa
	if err := database.DB.Where("user_id = ?", userID).Find(&tarefas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar tarefas"})
		return
	}

	statusCount := make(map[string]int)
	tipoCount := make(map[string]int)
	var tarefasVencidas int
	hoje := time.Now()

	for _, tarefa := range tarefas {
		statusCount[tarefa.Status]++
		tipoCount[tarefa.Tipo]++
		if tarefa.DataTarefa.Before(hoje) && tarefa.Status != "Concluído" {
			tarefasVencidas++
		}
	}

	estatisticas := gin.H{
		"total_tarefas":    len(tarefas),
		"tarefas_vencidas": tarefasVencidas,
		"status_breakdown": statusCount,
		"tipo_breakdown":   tipoCount,
		"concluidas":       statusCount["Concluído"],
		"pendentes":        statusCount["Pendente"],
		"em_andamento":     statusCount["Em Andamento"],
	}

	c.JSON(http.StatusOK, gin.H{"estatisticas": estatisticas})
}

// GetTarefasCalendario retorna tarefas formatadas para calendário
func GetTarefasCalendario(c *gin.Context) {
	userID := c.GetString("user_id")
	dataInicio := c.Query("data_inicio")
	dataFim := c.Query("data_fim")

	query := database.DB.Where("user_id = ?", userID)

	if dataInicio != "" && dataFim != "" {
		query = query.Where("data_tarefa BETWEEN ? AND ?", dataInicio, dataFim)
	}

	var tarefas []models.Tarefa
	if err := query.Find(&tarefas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar tarefas"})
		return
	}

	// Formatar para o calendário
	var eventos []gin.H
	for _, tarefa := range tarefas {
		cor := "#3498db" // azul padrão
		switch tarefa.Status {
		case "Concluído":
			cor = "#2ecc71" // verde
		case "Em Andamento":
			cor = "#f39c12" // laranja
		case "Pendente":
			cor = "#e74c3c" // vermelho
		}

		eventos = append(eventos, gin.H{
			"id":        tarefa.ID,
			"title":     tarefa.Titulo,
			"date":      tarefa.DataTarefa.Format("2006-01-02"),
			"color":     cor,
			"tipo":      tarefa.Tipo,
			"status":    tarefa.Status,
			"descricao": tarefa.Descricao,
		})
	}

	c.JSON(http.StatusOK, gin.H{"eventos": eventos})
}
