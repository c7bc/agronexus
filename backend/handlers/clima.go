package handlers

import (
	"net/http"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

// GetClimaAtual returns current weather conditions
func GetClimaAtual(c *gin.Context) {
	_ = c.GetString("user_id") // We'll use this later for actual API integration

	// Mock current weather data (in production, this would come from a weather API)
	climaAtual := gin.H{
		"temperatura":         24,
		"umidade":             65,
		"precipitacao":        0,
		"velocidade_vento":    12,
		"direcao_vento":       "NE",
		"pressao_atmosferica": 1013,
		"indice_uv":           7,
		"visibilidade":        10,
		"condicao":            "Ensolarado",
		"ultima_atualizacao":  time.Now(),
		"localizacao":         "Fazenda Central",
	}

	// Save to database for historical purposes
	// TODO: Fix decimal conversions
	// dadosClimaticos := models.DadosClimaticos{
	//	UserID:             uuid.MustParse(userID),
	//	DataColeta:         time.Now(),
	//	Temperatura:        decimal.NewFromInt(24),
	//	Umidade:            decimal.NewFromInt(65),
	//	Precipitacao:       decimal.NewFromInt(0),
	//	VelocidadeVento:    decimal.NewFromInt(12),
	//	DirecaoVento:       "NE",
	//	PressaoAtmosferica: decimal.NewFromInt(1013),
	//	IndiceUV:           decimal.NewFromInt(7),
	//	Visibilidade:       decimal.NewFromInt(10),
	//	Fonte:              "API",
	// }
	// database.DB.Create(&dadosClimaticos)

	c.JSON(http.StatusOK, climaAtual)
}

// GetPrevisaoTempo returns weather forecast for the next 7 days
func GetPrevisaoTempo(c *gin.Context) {
	// Mock weather forecast data
	previsao := []gin.H{
		{"dia": "Dom", "temp": "20°/28°", "condicao": "☀️", "precipitacao": 10},
		{"dia": "Seg", "temp": "18°/25°", "condicao": "🌧️", "precipitacao": 80},
		{"dia": "Ter", "temp": "19°/26°", "condicao": "⛅", "precipitacao": 20},
		{"dia": "Qua", "temp": "21°/29°", "condicao": "☀️", "precipitacao": 5},
		{"dia": "Qui", "temp": "23°/31°", "condicao": "☀️", "precipitacao": 0},
		{"dia": "Sex", "temp": "24°/32°", "condicao": "☀️", "precipitacao": 5},
		{"dia": "Sáb", "temp": "22°/30°", "condicao": "⛅", "precipitacao": 15},
	}

	c.JSON(http.StatusOK, previsao)
}

// GetSistemasIrrigacao returns irrigation systems for the current user
func GetSistemasIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var sistemas []models.SistemaIrrigacao
	result := database.DB.Where("user_id = ?", userID).
		Preload("Talhao").
		Find(&sistemas)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch irrigation systems"})
		return
	}

	c.JSON(http.StatusOK, sistemas)
}

// CreateSistemaIrrigacao creates a new irrigation system
func CreateSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var req struct {
		TalhaoID string `json:"talhao_id" binding:"required"`
		Nome     string `json:"nome" binding:"required"`
		Tipo     string `json:"tipo" binding:"required"`
		Status   string `json:"status"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	talhaoUUID, err := uuid.Parse(req.TalhaoID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid talhao ID"})
		return
	}

	sistema := models.SistemaIrrigacao{
		UserID:   userUUID,
		TalhaoID: talhaoUUID,
		Nome:     req.Nome,
		Tipo:     req.Tipo,
		Status:   req.Status,
	}

	if sistema.Status == "" {
		sistema.Status = "Inativo"
	}

	result := database.DB.Create(&sistema)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create irrigation system"})
		return
	}

	// Load talhao relationship
	database.DB.Preload("Talhao").First(&sistema, sistema.ID)

	c.JSON(http.StatusCreated, sistema)
}

// UpdateSistemaIrrigacao updates an irrigation system
func UpdateSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	var sistema models.SistemaIrrigacao
	result := database.DB.Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Irrigation system not found"})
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
	delete(updateData, "talhao_id")

	result = database.DB.Model(&sistema).Updates(updateData)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update irrigation system"})
		return
	}

	c.JSON(http.StatusOK, sistema)
}

// GetAlertasClimaticos returns weather alerts for the current user
func GetAlertasClimaticos(c *gin.Context) {
	userID := c.GetString("user_id")

	var alertas []models.AlertaClimatico
	result := database.DB.Where("user_id = ? AND ativo = ?", userID, true).
		Order("data_inicio DESC").
		Find(&alertas)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch weather alerts"})
		return
	}

	c.JSON(http.StatusOK, alertas)
}

// CreateAlertaClimatico creates a new weather alert
func CreateAlertaClimatico(c *gin.Context) {
	userID := c.GetString("user_id")

	var req struct {
		Tipo         string     `json:"tipo" binding:"required"`
		Severidade   string     `json:"severidade" binding:"required"`
		Titulo       string     `json:"titulo" binding:"required"`
		Descricao    string     `json:"descricao" binding:"required"`
		Recomendacao string     `json:"recomendacao"`
		DataInicio   time.Time  `json:"data_inicio" binding:"required"`
		DataFim      *time.Time `json:"data_fim"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	alerta := models.AlertaClimatico{
		UserID:       userUUID,
		Tipo:         req.Tipo,
		Severidade:   req.Severidade,
		Titulo:       req.Titulo,
		Descricao:    req.Descricao,
		Recomendacao: req.Recomendacao,
		DataInicio:   req.DataInicio,
		DataFim:      req.DataFim,
		Ativo:        true,
		Visualizado:  false,
	}

	result := database.DB.Create(&alerta)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create weather alert"})
		return
	}

	c.JSON(http.StatusCreated, alerta)
}

// GetIrrigacaoStats returns irrigation statistics
func GetIrrigacaoStats(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats struct {
		SistemasAtivos   int64   `json:"sistemas_ativos"`
		SistemasPausados int64   `json:"sistemas_pausados"`
		VolumeHoje       float64 `json:"volume_hoje"`
		UmidadeMedia     float64 `json:"umidade_media"`
	}

	// Active systems
	database.DB.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "Ativo").
		Count(&stats.SistemasAtivos)

	// Paused systems
	database.DB.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "Pausado").
		Count(&stats.SistemasPausados)

	// Volume today (mock value)
	stats.VolumeHoje = 75.0

	// Average humidity from current umidade_atual field
	var avgHumidity decimal.Decimal
	err := database.DB.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ?", userID).
		Select("COALESCE(AVG(umidade_atual), 0)").
		Scan(&avgHumidity).Error

	if err != nil {
		stats.UmidadeMedia = 0
	} else {
		stats.UmidadeMedia, _ = avgHumidity.Float64()
	}

	c.JSON(http.StatusOK, stats)
}

// ControlarIrrigacao controls irrigation system (start/stop/pause)
func ControlarIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	var req struct {
		Acao string `json:"acao" binding:"required"` // start, stop, pause
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var sistema models.SistemaIrrigacao
	result := database.DB.Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Irrigation system not found"})
		return
	}

	// Update status based on action
	switch req.Acao {
	case "start":
		sistema.Status = "Ativo"
		now := time.Now()
		sistema.UltimaIrrigacao = &now
		proxima := now.Add(24 * time.Hour)
		sistema.ProximaIrrigacao = &proxima
	case "stop":
		sistema.Status = "Inativo"
	case "pause":
		sistema.Status = "Pausado"
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid action"})
		return
	}

	result = database.DB.Save(&sistema)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to control irrigation system"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Irrigation system controlled successfully",
		"status":  sistema.Status,
	})
}

// GetDadosClimaticos retorna dados climáticos
func GetDadosClimaticos(c *gin.Context) {
	userID := c.GetString("user_id")

	var dados []models.DadosClimaticos
	if err := database.DB.Where("user_id = ?", userID).Order("data DESC").Find(&dados).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar dados climáticos"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"dados": dados})
}

// CreateDadosClimaticos cria novos dados climáticos
func CreateDadosClimaticos(c *gin.Context) {
	userID := c.GetString("user_id")

	var req struct {
		Data            time.Time `json:"data" binding:"required"`
		Temperatura     float64   `json:"temperatura" binding:"required"`
		Umidade         float64   `json:"umidade" binding:"required"`
		Precipitacao    float64   `json:"precipitacao"`
		VelocidadeVento float64   `json:"velocidade_vento"`
		DirecaoVento    string    `json:"direcao_vento"`
		Pressao         float64   `json:"pressao"`
		Visibilidade    float64   `json:"visibilidade"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	dados := models.DadosClimaticos{
		UserID:             uuid.MustParse(userID),
		DataColeta:         req.Data,
		Temperatura:        decimal.NewFromFloat(req.Temperatura),
		Umidade:            decimal.NewFromFloat(req.Umidade),
		Precipitacao:       decimal.NewFromFloat(req.Precipitacao),
		VelocidadeVento:    decimal.NewFromFloat(req.VelocidadeVento),
		DirecaoVento:       req.DirecaoVento,
		PressaoAtmosferica: decimal.NewFromFloat(req.Pressao),
		Visibilidade:       decimal.NewFromFloat(req.Visibilidade),
		Fonte:              "Manual",
	}

	if err := database.DB.Create(&dados).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar dados climáticos"})
		return
	}

	c.JSON(http.StatusCreated, dados)
}

// GetDadosClimatico busca dados climáticos específicos
func GetDadosClimatico(c *gin.Context) {
	userID := c.GetString("user_id")
	dadosID := c.Param("id")

	var dados models.DadosClimaticos
	if err := database.DB.Where("id = ? AND user_id = ?", dadosID, userID).First(&dados).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dados climáticos não encontrados"})
		return
	}

	c.JSON(http.StatusOK, dados)
}

// UpdateDadosClimaticos atualiza dados climáticos
func UpdateDadosClimaticos(c *gin.Context) {
	userID := c.GetString("user_id")
	dadosID := c.Param("id")

	var dados models.DadosClimaticos
	if err := database.DB.Where("id = ? AND user_id = ?", dadosID, userID).First(&dados).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dados climáticos não encontrados"})
		return
	}

	var req struct {
		Temperatura     *float64 `json:"temperatura"`
		Umidade         *float64 `json:"umidade"`
		Precipitacao    *float64 `json:"precipitacao"`
		VelocidadeVento *float64 `json:"velocidade_vento"`
		DirecaoVento    *string  `json:"direcao_vento"`
		Pressao         *float64 `json:"pressao"`
		Visibilidade    *float64 `json:"visibilidade"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Temperatura != nil {
		dados.Temperatura = decimal.NewFromFloat(*req.Temperatura)
	}
	if req.Umidade != nil {
		dados.Umidade = decimal.NewFromFloat(*req.Umidade)
	}
	if req.Precipitacao != nil {
		dados.Precipitacao = decimal.NewFromFloat(*req.Precipitacao)
	}
	if req.VelocidadeVento != nil {
		dados.VelocidadeVento = decimal.NewFromFloat(*req.VelocidadeVento)
	}
	if req.DirecaoVento != nil {
		dados.DirecaoVento = *req.DirecaoVento
	}
	if req.Pressao != nil {
		dados.PressaoAtmosferica = decimal.NewFromFloat(*req.Pressao)
	}
	if req.Visibilidade != nil {
		dados.Visibilidade = decimal.NewFromFloat(*req.Visibilidade)
	}

	dados.UpdatedAt = time.Now()

	if err := database.DB.Save(&dados).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar dados climáticos"})
		return
	}

	c.JSON(http.StatusOK, dados)
}

// DeleteDadosClimaticos exclui dados climáticos
func DeleteDadosClimaticos(c *gin.Context) {
	userID := c.GetString("user_id")
	dadosID := c.Param("id")

	result := database.DB.Where("id = ? AND user_id = ?", dadosID, userID).Delete(&models.DadosClimaticos{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir dados climáticos"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dados climáticos não encontrados"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Dados climáticos excluídos com sucesso"})
}

// GetSistemaIrrigacao busca sistema de irrigação específico
func GetSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	var sistema models.SistemaIrrigacao
	if err := database.DB.Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	c.JSON(http.StatusOK, sistema)
}

// DeleteSistemaIrrigacao exclui sistema de irrigação
func DeleteSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	result := database.DB.Where("id = ? AND user_id = ?", sistemaID, userID).Delete(&models.SistemaIrrigacao{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir sistema de irrigação"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Sistema de irrigação excluído com sucesso"})
}

// AtivarSistemaIrrigacao ativa sistema de irrigação
func AtivarSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	var sistema models.SistemaIrrigacao
	if err := database.DB.Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	sistema.Status = "Ativo"
	agora := time.Now()
	sistema.UltimaIrrigacao = &agora
	proxima := agora.Add(24 * time.Hour)
	sistema.ProximaIrrigacao = &proxima
	sistema.UpdatedAt = time.Now()

	if err := database.DB.Save(&sistema).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao ativar sistema"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Sistema de irrigação ativado com sucesso",
		"sistema": sistema,
	})
}

// DesativarSistemaIrrigacao desativa sistema de irrigação
func DesativarSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	var sistema models.SistemaIrrigacao
	if err := database.DB.Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	sistema.Status = "Inativo"
	sistema.UpdatedAt = time.Now()

	if err := database.DB.Save(&sistema).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao desativar sistema"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Sistema de irrigação desativado com sucesso",
		"sistema": sistema,
	})
}

// GetAlertaClimatico busca alerta climático específico
func GetAlertaClimatico(c *gin.Context) {
	userID := c.GetString("user_id")
	alertaID := c.Param("id")

	var alerta models.AlertaClimatico
	if err := database.DB.Where("id = ? AND user_id = ?", alertaID, userID).First(&alerta).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Alerta climático não encontrado"})
		return
	}

	c.JSON(http.StatusOK, alerta)
}

// UpdateAlertaClimatico atualiza alerta climático
func UpdateAlertaClimatico(c *gin.Context) {
	userID := c.GetString("user_id")
	alertaID := c.Param("id")

	var alerta models.AlertaClimatico
	if err := database.DB.Where("id = ? AND user_id = ?", alertaID, userID).First(&alerta).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Alerta climático não encontrado"})
		return
	}

	var req struct {
		Tipo       *string `json:"tipo"`
		Severidade *string `json:"severidade"`
		Mensagem   *string `json:"mensagem"`
		Ativo      *bool   `json:"ativo"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Tipo != nil {
		alerta.Tipo = *req.Tipo
	}
	if req.Severidade != nil {
		alerta.Severidade = *req.Severidade
	}
	if req.Mensagem != nil {
		alerta.Descricao = *req.Mensagem
	}
	if req.Ativo != nil {
		alerta.Ativo = *req.Ativo
	}

	alerta.UpdatedAt = time.Now()

	if err := database.DB.Save(&alerta).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar alerta"})
		return
	}

	c.JSON(http.StatusOK, alerta)
}

// DeleteAlertaClimatico exclui alerta climático
func DeleteAlertaClimatico(c *gin.Context) {
	userID := c.GetString("user_id")
	alertaID := c.Param("id")

	result := database.DB.Where("id = ? AND user_id = ?", alertaID, userID).Delete(&models.AlertaClimatico{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir alerta"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Alerta climático não encontrado"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Alerta climático excluído com sucesso"})
}

// GetClimaEstatisticas retorna estatísticas climáticas
func GetClimaEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	// Dados climáticos dos últimos 30 dias
	var dados []models.DadosClimaticos
	if err := database.DB.Where("user_id = ? AND data >= ?", userID, time.Now().AddDate(0, 0, -30)).Find(&dados).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar dados climáticos"})
		return
	}

	// Sistemas de irrigação
	var sistemas []models.SistemaIrrigacao
	if err := database.DB.Where("user_id = ?", userID).Find(&sistemas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar sistemas"})
		return
	}

	// Alertas ativos
	var alertas []models.AlertaClimatico
	if err := database.DB.Where("user_id = ? AND ativo = ?", userID, true).Find(&alertas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar alertas"})
		return
	}

	// Calcular estatísticas
	var tempMedia, umidadeMedia, precipitacaoTotal float64
	sistemaAtivos := 0

	if len(dados) > 0 {
		var somaTemp, somaUmidade, somaPrecipitacao decimal.Decimal
		for _, dado := range dados {
			somaTemp = somaTemp.Add(dado.Temperatura)
			somaUmidade = somaUmidade.Add(dado.Umidade)
			somaPrecipitacao = somaPrecipitacao.Add(dado.Precipitacao)
		}

		// Convert to float for the response
		tempMedia, _ = somaTemp.Div(decimal.NewFromInt(int64(len(dados)))).Float64()
		umidadeMedia, _ = somaUmidade.Div(decimal.NewFromInt(int64(len(dados)))).Float64()
		precipitacaoTotal, _ = somaPrecipitacao.Float64()
	}

	for _, sistema := range sistemas {
		if sistema.Status == "Ativo" {
			sistemaAtivos++
		}
	}

	estatisticas := gin.H{
		"temperatura_media":    tempMedia,
		"umidade_media":        umidadeMedia,
		"precipitacao_total":   precipitacaoTotal,
		"sistemas_irrigacao":   len(sistemas),
		"sistemas_ativos":      sistemaAtivos,
		"alertas_ativos":       len(alertas),
		"registros_climaticos": len(dados),
	}

	c.JSON(http.StatusOK, gin.H{"estatisticas": estatisticas})
}
