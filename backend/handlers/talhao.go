package handlers

import (
	"net/http"
	"strconv"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

type TalhaoRequest struct {
	Nome             string    `json:"nome" binding:"required,min=2,max=100"`
	Cultura          string    `json:"cultura" binding:"required,min=2,max=50"`
	Variedade        string    `json:"variedade" binding:"omitempty,max=50"`
	Area             float64   `json:"area" binding:"required,min=0.01"`
	DataPlantio      time.Time `json:"data_plantio"`
	DataColheita     time.Time `json:"data_colheita"`
	DataColheitaPrev time.Time `json:"data_colheita_prevista"`
	Status           string    `json:"status" binding:"omitempty,oneof=Preparação Plantio Desenvolvimento Floração Frutificação Maturação Colheita Pousio"`
	ProdutividadeEsp float64   `json:"produtividade_esperada" binding:"min=0"`
	CustoHectare     float64   `json:"custo_hectare" binding:"min=0"`
	ReceitaEsperada  float64   `json:"receita_esperada" binding:"min=0"`
	Coordenadas      string    `json:"coordenadas" binding:"omitempty,max=100"`
	Observacoes      string    `json:"observacoes" binding:"omitempty,max=1000"`
	TipoSolo         string    `json:"tipo_solo" binding:"omitempty,max=50"`
	PHSolo           float64   `json:"ph_solo" binding:"omitempty,min=0,max=14"`
}

type TalhaoUpdateRequest struct {
	Nome              string    `json:"nome" binding:"omitempty,min=2,max=100"`
	Cultura           string    `json:"cultura" binding:"omitempty,min=2,max=50"`
	Variedade         string    `json:"variedade" binding:"omitempty,max=50"`
	Area              float64   `json:"area" binding:"omitempty,min=0.01"`
	DataPlantio       time.Time `json:"data_plantio"`
	DataColheita      time.Time `json:"data_colheita"`
	DataColheitaPrev  time.Time `json:"data_colheita_prevista"`
	Status            string    `json:"status" binding:"omitempty,oneof=Preparação Plantio Desenvolvimento Floração Frutificação Maturação Colheita Pousio"`
	ProdutividadeEsp  float64   `json:"produtividade_esperada" binding:"omitempty,min=0"`
	ProdutividadeReal float64   `json:"produtividade_real" binding:"omitempty,min=0"`
	CustoHectare      float64   `json:"custo_hectare" binding:"omitempty,min=0"`
	ReceitaEsperada   float64   `json:"receita_esperada" binding:"omitempty,min=0"`
	Coordenadas       string    `json:"coordenadas" binding:"omitempty,max=100"`
	Observacoes       string    `json:"observacoes" binding:"omitempty,max=1000"`
	TipoSolo          string    `json:"tipo_solo" binding:"omitempty,max=50"`
	PHSolo            float64   `json:"ph_solo" binding:"omitempty,min=0,max=14"`
}

type TalhaoStatusRequest struct {
	Status string `json:"status" binding:"required,oneof=Preparação Plantio Desenvolvimento Floração Frutificação Maturação Colheita Pousio"`
}

type TalhaoCustoRequest struct {
	Descricao string    `json:"descricao" binding:"required,min=2,max=200"`
	Valor     float64   `json:"valor" binding:"required,min=0"`
	Categoria string    `json:"categoria" binding:"required,min=2,max=50"`
	Data      time.Time `json:"data"`
}

// GetTalhoes returns all farm plots for the current user with filters and pagination
func GetTalhoes(c *gin.Context) {
	userID := c.GetString("user_id")

	// Parâmetros de consulta
	page := 1
	limit := 50
	if pageStr := c.Query("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	if limitStr := c.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	offset := (page - 1) * limit

	// Filtros
	cultura := c.Query("cultura")
	status := c.Query("status")
	search := c.Query("search")

	// Query base
	query := database.GetDB().Where("user_id = ?", userID)

	// Aplicar filtros
	if cultura != "" {
		query = query.Where("cultura = ?", cultura)
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if search != "" {
		query = query.Where("nome ILIKE ? OR cultura ILIKE ? OR variedade ILIKE ?",
			"%"+search+"%", "%"+search+"%", "%"+search+"%")
	}

	// Contar total de registros
	var total int64
	query.Model(&models.Talhao{}).Count(&total)

	// Buscar registros com paginação
	var talhoes []models.Talhao
	result := query.Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&talhoes)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao buscar talhões",
			"details": result.Error.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": talhoes,
		"pagination": gin.H{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": (total + int64(limit) - 1) / int64(limit),
		},
	})
}

// GetTalhao returns a specific farm plot with related data
func GetTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	result := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).
		Preload("SistemasIrrigacao").
		Preload("Tarefas", "status != ?", "Concluído").
		First(&talhao)

	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	// Log da atividade
	userUUID, _ := uuid.Parse(userID)
	talhaoUUID := talhao.ID
	database.LogActivity(userUUID, "VIEW", "talhao", &talhaoUUID,
		"Visualização do talhão "+talhao.Nome, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, talhao)
}

// CreateTalhao creates a new farm plot with validation
func CreateTalhao(c *gin.Context) {
	userID := c.GetString("user_id")

	var req TalhaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados inválidos",
			"details": err.Error(),
		})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "ID de usuário inválido",
		})
		return
	}

	// Validações específicas
	if !req.DataColheita.IsZero() && !req.DataPlantio.IsZero() && req.DataColheita.Before(req.DataPlantio) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Data de colheita não pode ser anterior à data de plantio",
		})
		return
	}

	// Verificar limite de talhões por plano
	var count int64
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&count)

	var user models.User
	database.GetDB().Where("id = ?", userID).First(&user)

	maxTalhoes := getMaxTalhoesByPlan(user.Plan)
	if count >= int64(maxTalhoes) {
		c.JSON(http.StatusForbidden, gin.H{
			"error":   "Limite de talhões atingido para seu plano",
			"current": count,
			"max":     maxTalhoes,
		})
		return
	}

	// Criar talhão
	talhao := models.Talhao{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:           userUUID,
		Nome:             req.Nome,
		Cultura:          req.Cultura,
		Variedade:        req.Variedade,
		Area:             decimal.NewFromFloat(req.Area),
		DataPlantio:      &req.DataPlantio,
		DataColheita:     &req.DataColheita,
		DataColheitaPrev: &req.DataColheitaPrev,
		Status:           req.Status,
		ProdutividadeEsp: decimal.NewFromFloat(req.ProdutividadeEsp),
		CustoHectare:     decimal.NewFromFloat(req.CustoHectare),
		ReceitaEsperada:  decimal.NewFromFloat(req.ReceitaEsperada),
		Coordenadas:      req.Coordenadas,
		Observacoes:      req.Observacoes,
		TipoSolo:         req.TipoSolo,
		PHSolo:           decimal.NewFromFloat(req.PHSolo),
	}

	if talhao.Status == "" {
		talhao.Status = "Preparação"
	}

	// Calcular data de colheita prevista se não fornecida
	if talhao.DataColheitaPrev == nil && talhao.DataPlantio != nil {
		cicloSafra := getCicloSafraPorCultura(req.Cultura)
		dataColheitaPrev := talhao.DataPlantio.AddDate(0, 0, cicloSafra)
		talhao.DataColheitaPrev = &dataColheitaPrev
	}

	result := database.GetDB().Create(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao criar talhão",
			"details": result.Error.Error(),
		})
		return
	}

	// Log da atividade
	database.LogActivity(userUUID, "CREATE", "talhao", &talhao.ID,
		"Criação do talhão "+talhao.Nome, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusCreated, talhao)
}

// UpdateTalhao updates an existing farm plot
func UpdateTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	result := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	var req TalhaoUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados inválidos",
			"details": err.Error(),
		})
		return
	}

	// Preparar dados para atualização
	updates := make(map[string]interface{})

	if req.Nome != "" {
		updates["nome"] = req.Nome
	}
	if req.Cultura != "" {
		updates["cultura"] = req.Cultura
	}
	if req.Variedade != "" {
		updates["variedade"] = req.Variedade
	}
	if req.Area > 0 {
		updates["area"] = decimal.NewFromFloat(req.Area)
	}
	if !req.DataPlantio.IsZero() {
		updates["data_plantio"] = req.DataPlantio
	}
	if !req.DataColheita.IsZero() {
		updates["data_colheita"] = req.DataColheita
	}
	if !req.DataColheitaPrev.IsZero() {
		updates["data_colheita_prev"] = req.DataColheitaPrev
	}
	if req.Status != "" {
		updates["status"] = req.Status
	}
	if req.ProdutividadeEsp > 0 {
		updates["produtividade_esp"] = decimal.NewFromFloat(req.ProdutividadeEsp)
	}
	if req.ProdutividadeReal > 0 {
		updates["produtividade_real"] = decimal.NewFromFloat(req.ProdutividadeReal)
	}
	if req.CustoHectare > 0 {
		updates["custo_hectare"] = decimal.NewFromFloat(req.CustoHectare)
	}
	if req.ReceitaEsperada > 0 {
		updates["receita_esperada"] = decimal.NewFromFloat(req.ReceitaEsperada)
	}
	if req.Coordenadas != "" {
		updates["coordenadas"] = req.Coordenadas
	}
	if req.Observacoes != "" {
		updates["observacoes"] = req.Observacoes
	}
	if req.TipoSolo != "" {
		updates["tipo_solo"] = req.TipoSolo
	}
	if req.PHSolo > 0 {
		updates["ph_solo"] = decimal.NewFromFloat(req.PHSolo)
	}

	updates["updated_at"] = time.Now()

	result = database.GetDB().Model(&talhao).Updates(updates)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao atualizar talhão",
			"details": result.Error.Error(),
		})
		return
	}

	// Buscar talhão atualizado
	database.GetDB().Where("id = ?", talhaoID).First(&talhao)

	// Log da atividade
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(userUUID, "UPDATE", "talhao", &talhao.ID,
		"Atualização do talhão "+talhao.Nome, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, talhao)
}

// DeleteTalhao deletes a farm plot with validation
func DeleteTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	result := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	// Verificar se há tarefas pendentes
	var tarefasPendentes int64
	database.GetDB().Model(&models.Tarefa{}).Where("talhao_id = ? AND status IN (?)",
		talhaoID, []string{"Pendente", "Em Andamento"}).Count(&tarefasPendentes)

	if tarefasPendentes > 0 {
		c.JSON(http.StatusConflict, gin.H{
			"error":             "Não é possível excluir talhão com tarefas pendentes",
			"tarefas_pendentes": tarefasPendentes,
		})
		return
	}

	// Verificar se há sistemas de irrigação ativos
	var irrigacaoAtiva int64
	database.GetDB().Model(&models.SistemaIrrigacao{}).Where("talhao_id = ? AND status = ?",
		talhaoID, "Ativo").Count(&irrigacaoAtiva)

	if irrigacaoAtiva > 0 {
		c.JSON(http.StatusConflict, gin.H{
			"error":           "Desative os sistemas de irrigação antes de excluir o talhão",
			"sistemas_ativos": irrigacaoAtiva,
		})
		return
	}

	result = database.GetDB().Delete(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Erro ao excluir talhão",
			"details": result.Error.Error(),
		})
		return
	}

	// Log da atividade
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(userUUID, "DELETE", "talhao", &talhao.ID,
		"Exclusão do talhão "+talhao.Nome, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, gin.H{
		"message": "Talhão excluído com sucesso",
	})
}

// GetTalhaoStats returns detailed statistics for farm plots
func GetTalhaoStats(c *gin.Context) {
	userID := c.GetString("user_id")

	type TalhaoStats struct {
		TotalTalhoes        int64                  `json:"total_talhoes"`
		AreaTotal           float64                `json:"area_total"`
		AreaMedia           float64                `json:"area_media"`
		EmDesenvolvimento   int64                  `json:"em_desenvolvimento"`
		ProntoColheita      int64                  `json:"pronto_colheita"`
		ProdutividadeMedia  float64                `json:"produtividade_media"`
		CustoMedioHectare   float64                `json:"custo_medio_hectare"`
		ReceitaEsperada     float64                `json:"receita_esperada_total"`
		StatusDistribuicao  map[string]int64       `json:"status_distribuicao"`
		CulturaDistribuicao map[string]interface{} `json:"cultura_distribuicao"`
	}

	var stats TalhaoStats

	// Total de talhões
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&stats.TotalTalhoes)

	if stats.TotalTalhoes == 0 {
		c.JSON(http.StatusOK, stats)
		return
	}

	// Área total e média
	var areaTotal decimal.Decimal
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).
		Select("COALESCE(SUM(area), 0)").Scan(&areaTotal)
	stats.AreaTotal, _ = areaTotal.Float64()
	stats.AreaMedia = stats.AreaTotal / float64(stats.TotalTalhoes)

	// Contadores por status
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ? AND status IN (?)",
		userID, []string{"Desenvolvimento", "Floração", "Frutificação"}).Count(&stats.EmDesenvolvimento)

	database.GetDB().Model(&models.Talhao{}).Where("user_id = ? AND status = ?",
		userID, "Maturação").Count(&stats.ProntoColheita)

	// Produtividade média
	var produtividadeMedia decimal.Decimal
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ? AND produtividade_real > 0", userID).
		Select("COALESCE(AVG(produtividade_real), 0)").Scan(&produtividadeMedia)
	stats.ProdutividadeMedia, _ = produtividadeMedia.Float64()

	// Custo médio por hectare
	var custoMedio decimal.Decimal
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ? AND custo_hectare > 0", userID).
		Select("COALESCE(AVG(custo_hectare), 0)").Scan(&custoMedio)
	stats.CustoMedioHectare, _ = custoMedio.Float64()

	// Receita esperada total
	var receitaTotal decimal.Decimal
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).
		Select("COALESCE(SUM(receita_esperada), 0)").Scan(&receitaTotal)
	stats.ReceitaEsperada, _ = receitaTotal.Float64()

	// Distribuição por status
	rows, _ := database.GetDB().Raw(`
        SELECT status, COUNT(*) as count 
        FROM talhoes 
        WHERE user_id = ? AND deleted_at IS NULL 
        GROUP BY status
    `, userID).Rows()
	defer rows.Close()

	stats.StatusDistribuicao = make(map[string]int64)
	for rows.Next() {
		var status string
		var count int64
		rows.Scan(&status, &count)
		stats.StatusDistribuicao[status] = count
	}

	// Distribuição por cultura
	culturaRows, _ := database.GetDB().Raw(`
        SELECT cultura, COUNT(*) as count, COALESCE(SUM(area), 0) as area_total 
        FROM talhoes 
        WHERE user_id = ? AND deleted_at IS NULL 
        GROUP BY cultura
    `, userID).Rows()
	defer culturaRows.Close()

	stats.CulturaDistribuicao = make(map[string]interface{})
	for culturaRows.Next() {
		var cultura string
		var count int64
		var areaDecimal decimal.Decimal
		culturaRows.Scan(&cultura, &count, &areaDecimal)
		area, _ := areaDecimal.Float64()

		stats.CulturaDistribuicao[cultura] = gin.H{
			"count": count,
			"area":  area,
		}
	}

	c.JSON(http.StatusOK, stats)
}

// GetTalhoesEstatisticas retorna estatísticas detalhadas dos talhões
func GetTalhoesEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	var talhoes []models.Talhao
	if err := database.GetDB().Where("user_id = ?", userID).Find(&talhoes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao buscar talhões",
		})
		return
	}

	// Calcular estatísticas
	var areaTotal float64
	culturaCount := make(map[string]int)
	statusCount := make(map[string]int)
	var custoTotal, receitaTotal float64
	culturasArea := make(map[string]float64)

	for _, talhao := range talhoes {
		area, _ := talhao.Area.Float64()
		areaTotal += area

		if talhao.Cultura != "" {
			culturaCount[talhao.Cultura]++
			culturasArea[talhao.Cultura] += area
		}
		if talhao.Status != "" {
			statusCount[talhao.Status]++
		}

		custo, _ := talhao.CustoHectare.Float64()
		custoTotal += custo * area

		receita, _ := talhao.ReceitaEsperada.Float64()
		receitaTotal += receita
	}

	// Calcular área média
	areaMedia := 0.0
	if len(talhoes) > 0 {
		areaMedia = areaTotal / float64(len(talhoes))
	}

	// Cultura com maior área
	culturaMaiorArea := ""
	maiorArea := 0.0
	for cultura, area := range culturasArea {
		if area > maiorArea {
			maiorArea = area
			culturaMaiorArea = cultura
		}
	}

	// Margem de lucro estimada
	margemLucro := 0.0
	if custoTotal > 0 {
		margemLucro = ((receitaTotal - custoTotal) / receitaTotal) * 100
	}

	estatisticas := gin.H{
		"total_talhoes":      len(talhoes),
		"area_total":         areaTotal,
		"area_media":         areaMedia,
		"culturas_ativas":    len(culturaCount),
		"cultura_breakdown":  culturaCount,
		"status_breakdown":   statusCount,
		"culturas_por_area":  culturasArea,
		"cultura_maior_area": culturaMaiorArea,
		"custo_total":        custoTotal,
		"receita_esperada":   receitaTotal,
		"margem_lucro_pct":   margemLucro,
		"producao_estimada": gin.H{
			"total_estimada": calculateProducaoEstimada(talhoes),
			"por_cultura":    calculateProducaoPorCultura(talhoes),
		},
	}

	c.JSON(http.StatusOK, gin.H{"estatisticas": estatisticas})
}

// GetTalhaoHistorico returns historical data for a farm plot
func GetTalhaoHistorico(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	// Verificar se o talhão pertence ao usuário
	var talhao models.Talhao
	if err := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	// Buscar histórico de tarefas
	var tarefas []models.Tarefa
	database.GetDB().Where("talhao_id = ?", talhaoID).
		Order("data_inicio DESC").
		Limit(50).
		Find(&tarefas)

	// Buscar dados climáticos recentes
	var dadosClimaticos []models.DadosClimaticos
	database.GetDB().Where("user_id = ?", userID).
		Order("data_coleta DESC").
		Limit(30).
		Find(&dadosClimaticos)

	// Buscar movimentações relacionadas
	var movimentacoes []models.Movimentacao
	database.GetDB().Where("talhao_id = ?", talhaoID).
		Order("data_movimento DESC").
		Limit(20).
		Find(&movimentacoes)

	historico := gin.H{
		"talhao":           talhao,
		"tarefas":          tarefas,
		"dados_climaticos": dadosClimaticos,
		"movimentacoes":    movimentacoes,
	}

	c.JSON(http.StatusOK, historico)
}

// CloneTalhao creates a copy of an existing farm plot
func CloneTalhao(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhaoOriginal models.Talhao
	result := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhaoOriginal)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	// Verificar limite de talhões
	var count int64
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&count)

	var user models.User
	database.GetDB().Where("id = ?", userID).First(&user)

	maxTalhoes := getMaxTalhoesByPlan(user.Plan)
	if count >= int64(maxTalhoes) {
		c.JSON(http.StatusForbidden, gin.H{
			"error": "Limite de talhões atingido para seu plano",
		})
		return
	}

	// Criar clone
	novoTalhao := models.Talhao{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:           talhaoOriginal.UserID,
		Nome:             talhaoOriginal.Nome + " - Cópia",
		Cultura:          talhaoOriginal.Cultura,
		Variedade:        talhaoOriginal.Variedade,
		Area:             talhaoOriginal.Area,
		Status:           "Preparação",
		ProdutividadeEsp: talhaoOriginal.ProdutividadeEsp,
		CustoHectare:     talhaoOriginal.CustoHectare,
		ReceitaEsperada:  talhaoOriginal.ReceitaEsperada,
		TipoSolo:         talhaoOriginal.TipoSolo,
		PHSolo:           talhaoOriginal.PHSolo,
		Observacoes:      "Clonado de: " + talhaoOriginal.Nome,
	}

	if err := database.GetDB().Create(&novoTalhao).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao clonar talhão",
		})
		return
	}

	// Log da atividade
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(userUUID, "CLONE", "talhao", &novoTalhao.ID,
		"Clonagem do talhão "+talhaoOriginal.Nome, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusCreated, novoTalhao)
}

// GetPrevisaoSafra returns harvest prediction for a farm plot
func GetPrevisaoSafra(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var talhao models.Talhao
	if err := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	// Calcular previsão baseada em dados históricos e atuais
	area, _ := talhao.Area.Float64()
	produtividadeEsp, _ := talhao.ProdutividadeEsp.Float64()

	previsao := gin.H{
		"talhao_id":              talhao.ID,
		"cultura":                talhao.Cultura,
		"area_hectares":          area,
		"produtividade_esperada": produtividadeEsp,
		"producao_estimada":      area * produtividadeEsp,
		"data_plantio":           talhao.DataPlantio,
		"data_colheita_prevista": talhao.DataColheitaPrev,
	}

	// Adicionar fatores que afetam a previsão
	if talhao.DataPlantio != nil {
		diasPlantio := int(time.Since(*talhao.DataPlantio).Hours() / 24)
		previsao["dias_desde_plantio"] = diasPlantio

		cicloSafra := getCicloSafraPorCultura(talhao.Cultura)
		progressoPct := float64(diasPlantio) / float64(cicloSafra) * 100
		if progressoPct > 100 {
			progressoPct = 100
		}
		previsao["progresso_safra_pct"] = progressoPct
	}

	// Adicionar riscos climáticos
	var alertasAtivos int64
	database.GetDB().Model(&models.AlertaClimatico{}).
		Where("user_id = ? AND ativo = true", userID).
		Count(&alertasAtivos)

	previsao["alertas_climaticos_ativos"] = alertasAtivos

	// Calcular índice de risco
	risco := "Baixo"
	if alertasAtivos > 2 {
		risco = "Alto"
	} else if alertasAtivos > 0 {
		risco = "Médio"
	}
	previsao["indice_risco"] = risco

	c.JSON(http.StatusOK, previsao)
}

// UpdateTalhaoStatus updates only the status of a farm plot
func UpdateTalhaoStatus(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	var req TalhaoStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Status inválido",
			"details": err.Error(),
		})
		return
	}

	var talhao models.Talhao
	result := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	statusAnterior := talhao.Status

	result = database.GetDB().Model(&talhao).Updates(map[string]interface{}{
		"status":     req.Status,
		"updated_at": time.Now(),
	})

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao atualizar status",
		})
		return
	}

	// Log da atividade
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(userUUID, "UPDATE_STATUS", "talhao", &talhao.ID,
		"Status alterado de "+statusAnterior+" para "+req.Status, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, gin.H{
		"message":         "Status atualizado com sucesso",
		"status_anterior": statusAnterior,
		"status_atual":    req.Status,
	})
}

// GetTalhaoCustos returns costs associated with a farm plot
func GetTalhaoCustos(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	// Verificar se o talhão existe e pertence ao usuário
	var talhao models.Talhao
	if err := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	// Buscar transações financeiras relacionadas ao usuário que mencionem o talhão
	var transacoes []models.FinanceiroTransacao
	database.GetDB().Where("user_id = ? AND tipo = ? AND descricao LIKE ?", userID, "Despesa", "%"+talhao.Nome+"%").
		Order("data_transacao DESC").
		Find(&transacoes)

	// Calcular totais por categoria
	categorias := make(map[string]decimal.Decimal)
	var custoTotal decimal.Decimal

	for _, transacao := range transacoes {
		categorias[transacao.Categoria] = categorias[transacao.Categoria].Add(transacao.Valor)
		custoTotal = custoTotal.Add(transacao.Valor)
	}

	area, _ := talhao.Area.Float64()
	custoTotalFloat, _ := custoTotal.Float64()
	custoPorHectare := 0.0
	if area > 0 {
		custoPorHectare = custoTotalFloat / area
	}

	custos := gin.H{
		"talhao":               talhao.Nome,
		"area_hectares":        area,
		"custo_total":          custoTotalFloat,
		"custo_por_hectare":    custoPorHectare,
		"custos_por_categoria": categorias,
		"transacoes":           transacoes,
		"total_transacoes":     len(transacoes),
	}

	c.JSON(http.StatusOK, custos)
}

// AddTalhaoCusto adds a cost entry for a farm plot
func AddTalhaoCusto(c *gin.Context) {
	userID := c.GetString("user_id")
	talhaoID := c.Param("id")

	// Verificar se o talhão existe e pertence ao usuário
	var talhao models.Talhao
	if err := database.GetDB().Where("id = ? AND user_id = ?", talhaoID, userID).First(&talhao).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Talhão não encontrado",
		})
		return
	}

	var req TalhaoCustoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados inválidos",
			"details": err.Error(),
		})
		return
	}

	userUUID, _ := uuid.Parse(userID)

	// Criar transação financeira com referência ao talhão na descrição
	transacao := models.FinanceiroTransacao{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:         userUUID,
		Tipo:           "Despesa",
		Categoria:      req.Categoria,
		Descricao:      req.Descricao + " - Talhão: " + talhao.Nome,
		Valor:          decimal.NewFromFloat(req.Valor),
		DataTransacao:  req.Data,
		DataVencimento: req.Data,
		Status:         "Pago",
	}

	if err := database.GetDB().Create(&transacao).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao adicionar custo",
		})
		return
	}

	// Log da atividade
	database.LogActivity(userUUID, "ADD_COST", "talhao", &talhao.ID,
		"Adicionado custo: "+req.Descricao, c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusCreated, transacao)
}

// Helper functions

func getMaxTalhoesByPlan(plan string) int {
	switch plan {
	case "Enterprise":
		return 1000
	case "Premium":
		return 50
	default: // Gratuito
		return 5
	}
}

func getCicloSafraPorCultura(cultura string) int {
	ciclos := map[string]int{
		"Soja":    120, // dias
		"Milho":   150,
		"Algodão": 180,
		"Feijão":  90,
		"Café":    365,
		"Cana":    365,
		"Trigo":   120,
		"Arroz":   130,
	}

	if ciclo, exists := ciclos[cultura]; exists {
		return ciclo
	}
	return 120 // padrão
}

func calculateProducaoEstimada(talhoes []models.Talhao) float64 {
	var total float64
	for _, talhao := range talhoes {
		area, _ := talhao.Area.Float64()
		produtividade, _ := talhao.ProdutividadeEsp.Float64()
		total += area * produtividade
	}
	return total
}

func calculateProducaoPorCultura(talhoes []models.Talhao) map[string]float64 {
	producao := make(map[string]float64)
	for _, talhao := range talhoes {
		area, _ := talhao.Area.Float64()
		produtividade, _ := talhao.ProdutividadeEsp.Float64()
		producao[talhao.Cultura] += area * produtividade
	}
	return producao
}
