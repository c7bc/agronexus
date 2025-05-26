package handlers

import (
	"fmt"
	"net/http"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

// GetClimaAtual returns current weather conditions
func GetClimaAtual(c *gin.Context) {
	userID := c.GetString("user_id")

	// Initialize weather service
	weatherService := services.NewWeatherService()

	// Try to get user's farm coordinates if available
	var usuario models.User
	lat := -15.7801 // Central Brazil latitude (default)
	lon := -47.9292 // Central Brazil longitude (default)

	if err := database.GetDB().Where("id = ?", userID).First(&usuario).Error; err == nil {
		// Parse coordinates if available in user's farm
		if usuario.FarmCoordinates != "" {
			// You might need to implement coordinate parsing here
			// For now, using default coordinates
		}
	}

	// Get current weather from service
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	dadosClimaticos, err := weatherService.GetCurrentWeather(userUUID, lat, lon)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar dados climáticos",
			"details": err.Error(),
		})
		return
	}

	// Save to database for historical purposes
	if err := database.GetDB().Create(dadosClimaticos).Error; err != nil {
		// Log error but don't fail the request
		// log.Printf("Erro ao salvar dados climáticos: %v", err)
	}

	// Convert to response format
	temp, _ := dadosClimaticos.Temperatura.Float64()
	umidade, _ := dadosClimaticos.Umidade.Float64()
	precipitacao, _ := dadosClimaticos.Precipitacao.Float64()
	vento, _ := dadosClimaticos.VelocidadeVento.Float64()
	pressao, _ := dadosClimaticos.PressaoAtmosferica.Float64()
	visibilidade, _ := dadosClimaticos.Visibilidade.Float64()
	indiceUV, _ := dadosClimaticos.IndiceUV.Float64()

	climaAtual := gin.H{
		"temperatura":         temp,
		"umidade":             umidade,
		"precipitacao":        precipitacao,
		"velocidade_vento":    vento,
		"direcao_vento":       dadosClimaticos.DirecaoVento,
		"pressao_atmosferica": pressao,
		"indice_uv":           indiceUV,
		"visibilidade":        visibilidade,
		"nebulosidade":        dadosClimaticos.Nebulosidade,
		"localizacao":         dadosClimaticos.Localizacao,
		"fonte":               dadosClimaticos.Fonte,
		"ultima_atualizacao":  dadosClimaticos.DataColeta,
	}

	c.JSON(http.StatusOK, climaAtual)
}

// GetPrevisaoTempo returns weather forecast for the next 7 days
func GetPrevisaoTempo(c *gin.Context) {
	userID := c.GetString("user_id")

	// Initialize weather service
	weatherService := services.NewWeatherService()

	// Try to get user's farm coordinates if available
	var usuario models.User
	lat := -15.7801 // Central Brazil latitude (default)
	lon := -47.9292 // Central Brazil longitude (default)

	if err := database.GetDB().Where("id = ?", userID).First(&usuario).Error; err == nil {
		// Parse coordinates if available in user's farm
		if usuario.FarmCoordinates != "" {
			// You might need to implement coordinate parsing here
			// For now, using default coordinates
		}
	}

	// Get weather forecast from service
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	previsoes, err := weatherService.GetWeatherForecast(userUUID, lat, lon)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar previsão do tempo",
			"details": err.Error(),
		})
		return
	}

	// Convert to response format
	var previsaoFormatada []gin.H
	for _, previsao := range previsoes {
		temp, _ := previsao.Temperatura.Float64()
		tempMin, _ := previsao.TemperaturaMin.Float64()
		tempMax, _ := previsao.TemperaturaMax.Float64()
		precipitacao, _ := previsao.Precipitacao.Float64()
		umidade, _ := previsao.Umidade.Float64()
		vento, _ := previsao.VelocidadeVento.Float64()

		// Format day
		dia := previsao.DataColeta.Format("Mon")
		if previsao.DataColeta.Format("2006-01-02") == time.Now().Format("2006-01-02") {
			dia = "Hoje"
		}

		// Determine weather condition icon based on temperature and precipitation
		condicao := "☀️" // sunny
		if precipitacao > 10 {
			condicao = "🌧️" // rainy
		} else if precipitacao > 0 {
			condicao = "⛅" // cloudy
		}

		previsaoItem := gin.H{
			"dia":              dia,
			"data":             previsao.DataColeta.Format("2006-01-02"),
			"temp":             temp,
			"temp_min":         tempMin,
			"temp_max":         tempMax,
			"temp_formatada":   formatTemperature(tempMin, tempMax),
			"condicao":         condicao,
			"precipitacao":     precipitacao,
			"umidade":          umidade,
			"velocidade_vento": vento,
			"direcao_vento":    previsao.DirecaoVento,
		}

		previsaoFormatada = append(previsaoFormatada, previsaoItem)
	}

	c.JSON(http.StatusOK, previsaoFormatada)
}

// GetSistemasIrrigacao returns irrigation systems for the current user
func GetSistemasIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var sistemas []models.SistemaIrrigacao
	result := database.GetDB().Where("user_id = ?", userID).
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

	result := database.GetDB().Create(&sistema)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create irrigation system"})
		return
	}

	// Load talhao relationship
	database.GetDB().Preload("Talhao").First(&sistema, sistema.ID)

	c.JSON(http.StatusCreated, sistema)
}

// UpdateSistemaIrrigacao updates an irrigation system
func UpdateSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	var sistema models.SistemaIrrigacao
	result := database.GetDB().Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema)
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

	result = database.GetDB().Model(&sistema).Updates(updateData)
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
	result := database.GetDB().Where("user_id = ? AND ativo = ?", userID, true).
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

	result := database.GetDB().Create(&alerta)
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
		SistemasAtivos   int64           `json:"sistemas_ativos"`
		SistemasPausados int64           `json:"sistemas_pausados"`
		SistemasInativos int64           `json:"sistemas_inativos"`
		TotalSistemas    int64           `json:"total_sistemas"`
		VolumeHoje       decimal.Decimal `json:"volume_hoje"`
		VolumeOntem      decimal.Decimal `json:"volume_ontem"`
		VolumeSemana     decimal.Decimal `json:"volume_semana"`
		VolumeMes        decimal.Decimal `json:"volume_mes"`
		UmidadeMedia     decimal.Decimal `json:"umidade_media"`
		UmidadeMinima    decimal.Decimal `json:"umidade_minima"`
		UmidadeMaxima    decimal.Decimal `json:"umidade_maxima"`
		AreaTotal        decimal.Decimal `json:"area_total"`
		AreaIrrigada     decimal.Decimal `json:"area_irrigada"`
		EficienciaMedia  decimal.Decimal `json:"eficiencia_media"`
		ConsumoEnergia   decimal.Decimal `json:"consumo_energia"`
		CustoOperacional decimal.Decimal `json:"custo_operacional"`
		ProximaIrrigacao *time.Time      `json:"proxima_irrigacao"`
		AlertasAtivos    int64           `json:"alertas_ativos"`
	}

	db := database.GetDB()

	// Count systems by status
	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "Ativo").
		Count(&stats.SistemasAtivos)

	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "Pausado").
		Count(&stats.SistemasPausados)

	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "Inativo").
		Count(&stats.SistemasInativos)

	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ?", userID).
		Count(&stats.TotalSistemas)

	// Calculate volume statistics
	hoje := time.Now().Truncate(24 * time.Hour)
	ontem := hoje.Add(-24 * time.Hour)
	inicioSemana := hoje.AddDate(0, 0, -int(hoje.Weekday()))
	inicioMes := time.Date(hoje.Year(), hoje.Month(), 1, 0, 0, 0, 0, hoje.Location())

	// Volume hoje
	var volumeHoje decimal.Decimal
	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND ultima_irrigacao >= ? AND ultima_irrigacao < ?", userID, hoje, hoje.Add(24*time.Hour)).
		Select("COALESCE(SUM(volume_aplicado), 0)").
		Scan(&volumeHoje)
	stats.VolumeHoje = volumeHoje

	// Volume ontem
	var volumeOntem decimal.Decimal
	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND ultima_irrigacao >= ? AND ultima_irrigacao < ?", userID, ontem, hoje).
		Select("COALESCE(SUM(volume_aplicado), 0)").
		Scan(&volumeOntem)
	stats.VolumeOntem = volumeOntem

	// Volume da semana
	var volumeSemana decimal.Decimal
	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND ultima_irrigacao >= ?", userID, inicioSemana).
		Select("COALESCE(SUM(volume_aplicado), 0)").
		Scan(&volumeSemana)
	stats.VolumeSemana = volumeSemana

	// Volume do mês
	var volumeMes decimal.Decimal
	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND ultima_irrigacao >= ?", userID, inicioMes).
		Select("COALESCE(SUM(volume_aplicado), 0)").
		Scan(&volumeMes)
	stats.VolumeMes = volumeMes

	// Humidity statistics
	var umidadeMedia, umidadeMin, umidadeMax decimal.Decimal
	err := db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND umidade_atual > 0", userID).
		Select("COALESCE(AVG(umidade_atual), 0)").
		Scan(&umidadeMedia).Error

	if err == nil {
		stats.UmidadeMedia = umidadeMedia

		db.Model(&models.SistemaIrrigacao{}).
			Where("user_id = ? AND umidade_atual > 0", userID).
			Select("COALESCE(MIN(umidade_atual), 0)").
			Scan(&umidadeMin)
		stats.UmidadeMinima = umidadeMin

		db.Model(&models.SistemaIrrigacao{}).
			Where("user_id = ? AND umidade_atual > 0", userID).
			Select("COALESCE(MAX(umidade_atual), 0)").
			Scan(&umidadeMax)
		stats.UmidadeMaxima = umidadeMax
	}

	// Area statistics
	var areaTotal, areaIrrigada decimal.Decimal
	db.Table("talhoes").
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(area), 0)").
		Scan(&areaTotal)
	stats.AreaTotal = areaTotal

	// Area irrigada (talhões com sistemas ativos)
	db.Table("talhoes").
		Joins("JOIN sistema_irrigacaos ON talhoes.id = sistema_irrigacaos.talhao_id").
		Where("talhoes.user_id = ? AND sistema_irrigacaos.status = ?", userID, "Ativo").
		Select("COALESCE(SUM(DISTINCT talhoes.area), 0)").
		Scan(&areaIrrigada)
	stats.AreaIrrigada = areaIrrigada

	// Calculate efficiency (simplified - percentage of area irrigated)
	if !areaTotal.IsZero() {
		eficiencia := areaIrrigada.Div(areaTotal).Mul(decimal.NewFromInt(100))
		stats.EficienciaMedia = eficiencia
	} else {
		stats.EficienciaMedia = decimal.Zero
	}

	// Energy consumption
	var consumoEnergia decimal.Decimal
	db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "Ativo").
		Select("COALESCE(SUM(consumo_energia), 0)").
		Scan(&consumoEnergia)
	stats.ConsumoEnergia = consumoEnergia

	// Operational cost estimation (simplified - based on energy consumption)
	// Assuming R$ 0.50 per kWh
	custoKwh := decimal.NewFromFloat(0.50)
	stats.CustoOperacional = consumoEnergia.Mul(custoKwh)

	// Next irrigation time
	var proximaIrrigacao time.Time
	err = db.Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND proxima_irrigacao IS NOT NULL AND status IN (?)", userID, []string{"Ativo", "Programado"}).
		Select("MIN(proxima_irrigacao)").
		Scan(&proximaIrrigacao).Error

	if err == nil && !proximaIrrigacao.IsZero() {
		stats.ProximaIrrigacao = &proximaIrrigacao
	}

	// Active alerts count
	db.Model(&models.AlertaClimatico{}).
		Where("user_id = ? AND ativo = ?", userID, true).
		Count(&stats.AlertasAtivos)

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
	result := database.GetDB().Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema)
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

	result = database.GetDB().Save(&sistema)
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
	if err := database.GetDB().Where("user_id = ?", userID).Order("data_coleta DESC").Find(&dados).Error; err != nil {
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

	if err := database.GetDB().Create(&dados).Error; err != nil {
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", dadosID, userID).First(&dados).Error; err != nil {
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", dadosID, userID).First(&dados).Error; err != nil {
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

	if err := database.GetDB().Save(&dados).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar dados climáticos"})
		return
	}

	c.JSON(http.StatusOK, dados)
}

// DeleteDadosClimaticos exclui dados climáticos
func DeleteDadosClimaticos(c *gin.Context) {
	userID := c.GetString("user_id")
	dadosID := c.Param("id")

	result := database.GetDB().Where("id = ? AND user_id = ?", dadosID, userID).Delete(&models.DadosClimaticos{})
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", sistemaID, userID).Preload("Talhao").First(&sistema).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	c.JSON(http.StatusOK, sistema)
}

// DeleteSistemaIrrigacao exclui sistema de irrigação
func DeleteSistemaIrrigacao(c *gin.Context) {
	userID := c.GetString("user_id")
	sistemaID := c.Param("id")

	result := database.GetDB().Where("id = ? AND user_id = ?", sistemaID, userID).Delete(&models.SistemaIrrigacao{})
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	sistema.Status = "Ativo"
	now := time.Now()
	sistema.UltimaIrrigacao = &now
	proxima := now.Add(24 * time.Hour)
	sistema.ProximaIrrigacao = &proxima

	if err := database.GetDB().Save(&sistema).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao ativar sistema de irrigação"})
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", sistemaID, userID).First(&sistema).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sistema de irrigação não encontrado"})
		return
	}

	sistema.Status = "Inativo"

	if err := database.GetDB().Save(&sistema).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao desativar sistema de irrigação"})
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", alertaID, userID).First(&alerta).Error; err != nil {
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
	if err := database.GetDB().Where("id = ? AND user_id = ?", alertaID, userID).First(&alerta).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Alerta climático não encontrado"})
		return
	}

	var req struct {
		Tipo         *string    `json:"tipo"`
		Severidade   *string    `json:"severidade"`
		Titulo       *string    `json:"titulo"`
		Descricao    *string    `json:"descricao"`
		Recomendacao *string    `json:"recomendacao"`
		DataFim      *time.Time `json:"data_fim"`
		Ativo        *bool      `json:"ativo"`
		Visualizado  *bool      `json:"visualizado"`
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
	if req.Titulo != nil {
		alerta.Titulo = *req.Titulo
	}
	if req.Descricao != nil {
		alerta.Descricao = *req.Descricao
	}
	if req.Recomendacao != nil {
		alerta.Recomendacao = *req.Recomendacao
	}
	if req.DataFim != nil {
		alerta.DataFim = req.DataFim
	}
	if req.Ativo != nil {
		alerta.Ativo = *req.Ativo
	}
	if req.Visualizado != nil {
		alerta.Visualizado = *req.Visualizado
	}

	if err := database.GetDB().Save(&alerta).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar alerta climático"})
		return
	}

	c.JSON(http.StatusOK, alerta)
}

// DeleteAlertaClimatico exclui alerta climático
func DeleteAlertaClimatico(c *gin.Context) {
	userID := c.GetString("user_id")
	alertaID := c.Param("id")

	result := database.GetDB().Where("id = ? AND user_id = ?", alertaID, userID).Delete(&models.AlertaClimatico{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir alerta climático"})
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
	dataInicio := time.Now().AddDate(0, 0, -30)
	var dadosClima []models.DadosClimaticos
	database.GetDB().Where("user_id = ? AND data_coleta >= ?", userID, dataInicio).
		Order("data_coleta DESC").
		Find(&dadosClima)

	// Sistemas de irrigação
	var totalSistemas, sistemasAtivos int64
	database.GetDB().Model(&models.SistemaIrrigacao{}).Where("user_id = ?", userID).Count(&totalSistemas)
	database.GetDB().Model(&models.SistemaIrrigacao{}).Where("user_id = ? AND status = ?", userID, "Ativo").Count(&sistemasAtivos)

	// Alertas ativos
	var alertasAtivos int64
	database.GetDB().Model(&models.AlertaClimatico{}).Where("user_id = ? AND ativo = ?", userID, true).Count(&alertasAtivos)

	// Calcular estatísticas
	var temperaturaMedia, umidadeMedia, precipitacaoTotal decimal.Decimal
	if len(dadosClima) > 0 {
		var tempSum, umidadeSum, precipSum decimal.Decimal
		for _, dado := range dadosClima {
			tempSum = tempSum.Add(dado.Temperatura)
			umidadeSum = umidadeSum.Add(dado.Umidade)
			precipSum = precipSum.Add(dado.Precipitacao)
		}
		count := decimal.NewFromInt(int64(len(dadosClima)))
		temperaturaMedia = tempSum.Div(count)
		umidadeMedia = umidadeSum.Div(count)
		precipitacaoTotal = precipSum
	}

	estatisticas := gin.H{
		"periodo": gin.H{
			"inicio": dataInicio.Format("2006-01-02"),
			"fim":    time.Now().Format("2006-01-02"),
			"dias":   30,
		},
		"clima": gin.H{
			"temperatura_media":  temperaturaMedia,
			"umidade_media":      umidadeMedia,
			"precipitacao_total": precipitacaoTotal,
			"total_registros":    len(dadosClima),
		},
		"irrigacao": gin.H{
			"total_sistemas":    totalSistemas,
			"sistemas_ativos":   sistemasAtivos,
			"sistemas_inativos": totalSistemas - sistemasAtivos,
		},
		"alertas": gin.H{
			"alertas_ativos": alertasAtivos,
		},
	}

	c.JSON(http.StatusOK, estatisticas)
}

// Helper functions

// formatTemperature formats temperature range
func formatTemperature(min, max float64) string {
	return fmt.Sprintf("%.0f°/%.0f°", min, max)
}
