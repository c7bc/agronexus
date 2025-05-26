package handlers

import (
	"net/http"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type TalhaoRequest struct {
	Nome         string    `json:"nome" binding:"required"`
	Cultura      string    `json:"cultura" binding:"required"`
	Area         float64   `json:"area" binding:"required"`
	DataPlantio  time.Time `json:"data_plantio"`
	DataColheita time.Time `json:"data_colheita"`
	Status       string    `json:"status"`
	Coordenadas  string    `json:"coordenadas"`
	Observacoes  string    `json:"observacoes"`
}

// GetTalhoes returns all farm plots for the current user
func GetTalhoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var talhoes []models.Talhao
	result := database.DB.Where("user_id = ?", userID).Find(&talhoes)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch talhões"})
		return
	}

	c.JSON(http.StatusOK, talhoes)
}

// GetTalhao returns a specific farm plot
func GetTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	result := database.DB.Where("id = ? AND user_id = ?", talhaoID, userID).
		Preload("SistemasIrrigacao").
		Preload("Movimentacoes").
		First(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Talhão not found"})
		return
	}

	c.JSON(http.StatusOK, talhao)
}

// CreateTalhao creates a new farm plot
func CreateTalhao(c *gin.Context) {
	userID := c.GetString("user_id")

	var req TalhaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	talhao := models.Talhao{
		UserID:       userUUID,
		Nome:         req.Nome,
		Cultura:      req.Cultura,
		Area:         req.Area,
		DataPlantio:  req.DataPlantio,
		DataColheita: req.DataColheita,
		Status:       req.Status,
		Coordenadas:  req.Coordenadas,
		Observacoes:  req.Observacoes,
	}

	if talhao.Status == "" {
		talhao.Status = "Desenvolvimento"
	}

	result := database.DB.Create(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create talhão"})
		return
	}

	c.JSON(http.StatusCreated, talhao)
}

// UpdateTalhao updates an existing farm plot
func UpdateTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	result := database.DB.Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Talhão not found"})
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

	result = database.DB.Model(&talhao).Updates(updateData)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update talhão"})
		return
	}

	c.JSON(http.StatusOK, talhao)
}

// DeleteTalhao deletes a farm plot
func DeleteTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	result := database.DB.Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Talhão not found"})
		return
	}

	result = database.DB.Delete(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete talhão"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Talhão deleted successfully"})
}

// GetTalhaoStats returns statistics for farm plots
func GetTalhaoStats(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats struct {
		TotalTalhoes       int64   `json:"total_talhoes"`
		AreaTotal          float64 `json:"area_total"`
		EmDesenvolvimento  int64   `json:"em_desenvolvimento"`
		ProdutividadeMedia float64 `json:"produtividade_media"`
	}

	// Total talhões
	database.DB.Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&stats.TotalTalhoes)

	// Área total
	database.DB.Model(&models.Talhao{}).Where("user_id = ?", userID).Select("COALESCE(SUM(area), 0)").Scan(&stats.AreaTotal)

	// Em desenvolvimento
	database.DB.Model(&models.Talhao{}).Where("user_id = ? AND status = ?", userID, "Desenvolvimento").Count(&stats.EmDesenvolvimento)

	// Produtividade média (calculada)
	stats.ProdutividadeMedia = 4.6 // Mock value

	c.JSON(http.StatusOK, stats)
}

// GetTalhoesEstatisticas retorna estatísticas dos talhões
func GetTalhoesEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	var talhoes []models.Talhao
	if err := database.DB.Where("user_id = ?", userID).Find(&talhoes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar talhões"})
		return
	}

	// Calcular estatísticas
	var areaTotal float64
	culturaCount := make(map[string]int)
	statusCount := make(map[string]int)

	for _, talhao := range talhoes {
		areaTotal += talhao.Area
		if talhao.Cultura != "" {
			culturaCount[talhao.Cultura]++
		}
		if talhao.Status != "" {
			statusCount[talhao.Status]++
		}
	}

	estatisticas := gin.H{
		"total_talhoes":     len(talhoes),
		"area_total":        areaTotal,
		"culturas_ativas":   len(culturaCount),
		"cultura_breakdown": culturaCount,
		"status_breakdown":  statusCount,
		"area_media":        areaTotal / float64(len(talhoes)),
	}

	c.JSON(http.StatusOK, gin.H{"estatisticas": estatisticas})
}
