package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// RelatorioRequest represents the request structure for creating/updating reports
type RelatorioRequest struct {
	Nome       string                 `json:"nome" binding:"required,min=2,max=100"`
	Tipo       string                 `json:"tipo" binding:"required,oneof=geral producao estoque financeiro tarefas clima"`
	Descricao  string                 `json:"descricao" binding:"max=500"`
	Periodo    string                 `json:"periodo" binding:"required,oneof=diario semanal mensal trimestral anual personalizado"`
	Formato    string                 `json:"formato" binding:"oneof=PDF Excel JSON CSV"`
	DataInicio *time.Time             `json:"data_inicio"`
	DataFim    *time.Time             `json:"data_fim"`
	Parametros map[string]interface{} `json:"parametros"`
	Automatico bool                   `json:"automatico"`
	Frequencia string                 `json:"frequencia" binding:"omitempty,oneof=diaria semanal mensal"`
}

// UpdateRelatorioRequest represents the request for updating reports
type UpdateRelatorioRequest struct {
	Nome       string `json:"nome" binding:"omitempty,min=2,max=100"`
	Descricao  string `json:"descricao" binding:"omitempty,max=500"`
	Periodo    string `json:"periodo" binding:"omitempty,oneof=diario semanal mensal trimestral anual personalizado"`
	Automatico *bool  `json:"automatico"`
	Frequencia string `json:"frequencia" binding:"omitempty,oneof=diaria semanal mensal"`
}

// KPIRequest represents the request structure for creating KPIs
type KPIRequest struct {
	Nome       string    `json:"nome" binding:"required,min=2,max=100"`
	Categoria  string    `json:"categoria" binding:"required"`
	Valor      float64   `json:"valor" binding:"required"`
	Unidade    string    `json:"unidade" binding:"required"`
	Meta       float64   `json:"meta" binding:"gte=0"`
	Variacao   float64   `json:"variacao"`
	Periodo    string    `json:"periodo" binding:"required,oneof=diario semanal mensal trimestral anual"`
	DataInicio time.Time `json:"data_inicio" binding:"required"`
	DataFim    time.Time `json:"data_fim" binding:"required"`
	Descricao  string    `json:"descricao" binding:"max=500"`
}

// GetRelatorios lista todos os relatórios do usuário com filtros e paginação
func GetRelatorios(c *gin.Context) {
	userID := c.GetString("user_id")

	// Parse query parameters
	tipo := c.Query("tipo")
	status := c.Query("status")
	periodo := c.Query("periodo")
	automatico := c.Query("automatico")
	search := c.Query("search")

	// Pagination
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	// Build query
	query := database.GetDB().Where("user_id = ?", userID)

	// Apply filters
	if tipo != "" {
		query = query.Where("tipo = ?", tipo)
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if periodo != "" {
		query = query.Where("periodo = ?", periodo)
	}
	if automatico != "" {
		isAutomatico := automatico == "true"
		query = query.Where("automatico = ?", isAutomatico)
	}
	if search != "" {
		searchPattern := "%" + search + "%"
		query = query.Where("nome ILIKE ? OR descricao ILIKE ?", searchPattern, searchPattern)
	}

	// Count total records
	var total int64
	query.Model(&models.Relatorio{}).Count(&total)

	// Get reports with pagination
	var relatorios []models.Relatorio
	result := query.
		Order("data_geracao DESC").
		Limit(limit).
		Offset(offset).
		Find(&relatorios)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao buscar relatórios",
		})
		return
	}

	// Calculate pagination metadata
	totalPages := int((total + int64(limit) - 1) / int64(limit))

	c.JSON(http.StatusOK, gin.H{
		"data": relatorios,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total":        total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
		},
		"filters_applied": gin.H{
			"tipo":       tipo,
			"status":     status,
			"periodo":    periodo,
			"automatico": automatico,
			"search":     search,
		},
	})
}

// GetRelatorio busca um relatório específico
func GetRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")

	var relatorio models.Relatorio
	result := database.GetDB().
		Where("id = ? AND user_id = ?", relatorioID, userID).
		First(&relatorio)

	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Relatório não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar relatório",
			})
		}
		return
	}

	c.JSON(http.StatusOK, relatorio)
}

// CreateRelatorio cria um novo relatório
func CreateRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")

	var req RelatorioRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Validate period dates for custom period
	if req.Periodo == "personalizado" {
		if req.DataInicio == nil || req.DataFim == nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "Data de início e fim são obrigatórias para período personalizado",
			})
			return
		}

		if req.DataFim.Before(*req.DataInicio) {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "Data de fim deve ser posterior à data de início",
			})
			return
		}
	}

	// Parse user ID
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "ID de usuário inválido",
		})
		return
	}

	// Set default format
	if req.Formato == "" {
		req.Formato = "PDF"
	}

	// Calculate period dates if not custom
	dataInicio, dataFim := calculatePeriodDates(req.Periodo, req.DataInicio, req.DataFim)

	// Create report
	relatorio := models.Relatorio{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:        userUUID,
		Nome:          strings.TrimSpace(req.Nome),
		Tipo:          req.Tipo,
		Descricao:     req.Descricao,
		Categoria:     req.Periodo,
		Formato:       req.Formato,
		PeriodoInicio: dataInicio,
		PeriodoFim:    dataFim,
		Status:        "Gerando",
		DataGeracao:   time.Now(),
	}

	// Convert parametros to JSON string
	if parametrosJSON, err := json.Marshal(req.Parametros); err == nil {
		relatorio.Parametros = string(parametrosJSON)
	}

	if err := database.GetDB().Create(&relatorio).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao criar relatório",
		})
		return
	}

	// Generate report content asynchronously
	go func() {
		generateReportContent(&relatorio)
	}()

	// Log activity
	database.LogActivity(
		userUUID,
		"CREATE",
		"relatorio",
		&relatorio.ID,
		fmt.Sprintf("Relatório criado: %s", relatorio.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusCreated, gin.H{
		"message":   "Relatório criado com sucesso",
		"relatorio": relatorio,
	})
}

// UpdateRelatorio atualiza um relatório
func UpdateRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")

	var relatorio models.Relatorio
	result := database.GetDB().Where("id = ? AND user_id = ?", relatorioID, userID).First(&relatorio)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Relatório não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar relatório",
			})
		}
		return
	}

	var req UpdateRelatorioRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Update only provided fields
	updates := make(map[string]interface{})
	if req.Nome != "" {
		updates["nome"] = strings.TrimSpace(req.Nome)
	}
	if req.Descricao != "" {
		updates["descricao"] = req.Descricao
	}
	if req.Periodo != "" {
		updates["periodo"] = req.Periodo
	}
	if req.Automatico != nil {
		updates["automatico"] = *req.Automatico
	}
	if req.Frequencia != "" {
		updates["frequencia"] = req.Frequencia
	}
	updates["updated_at"] = time.Now()

	result = database.GetDB().Model(&relatorio).Updates(updates)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao atualizar relatório",
		})
		return
	}

	// Fetch updated report
	database.GetDB().Where("id = ?", relatorioID).First(&relatorio)

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"relatorio",
		&relatorio.ID,
		fmt.Sprintf("Relatório atualizado: %s", relatorio.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message":   "Relatório atualizado com sucesso",
		"relatorio": relatorio,
	})
}

// DeleteRelatorio exclui um relatório
func DeleteRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")

	var relatorio models.Relatorio
	result := database.GetDB().Where("id = ? AND user_id = ?", relatorioID, userID).First(&relatorio)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Relatório não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar relatório",
			})
		}
		return
	}

	// Delete report
	result = database.GetDB().Delete(&relatorio)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao excluir relatório",
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"DELETE",
		"relatorio",
		&relatorio.ID,
		fmt.Sprintf("Relatório excluído: %s", relatorio.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Relatório excluído com sucesso",
	})
}

// GetKPIs busca os principais indicadores
func GetKPIs(c *gin.Context) {
	userID := c.GetString("user_id")

	// Parse query parameters
	categoria := c.Query("categoria")
	periodo := c.Query("periodo")
	dataInicio := c.Query("data_inicio")
	dataFim := c.Query("data_fim")

	// Pagination
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	// Build query
	query := database.GetDB().Where("user_id = ?", userID)

	// Apply filters
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}
	if periodo != "" {
		query = query.Where("periodo = ?", periodo)
	}
	if dataInicio != "" {
		if startDate, err := time.Parse("2006-01-02", dataInicio); err == nil {
			query = query.Where("data_inicio >= ?", startDate)
		}
	}
	if dataFim != "" {
		if endDate, err := time.Parse("2006-01-02", dataFim); err == nil {
			query = query.Where("data_fim <= ?", endDate)
		}
	}

	// Count total records
	var total int64
	query.Model(&models.KPI{}).Count(&total)

	// Get KPIs
	var kpis []models.KPI
	result := query.
		Order("data_calculo DESC").
		Limit(limit).
		Offset(offset).
		Find(&kpis)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao buscar KPIs",
		})
		return
	}

	// Se não há KPIs, gerar automaticamente
	if len(kpis) == 0 && categoria == "" {
		kpis, _ = gerarKPIsAutomaticos(userID)
		total = int64(len(kpis))
	}

	// Calculate pagination metadata
	totalPages := int((total + int64(limit) - 1) / int64(limit))

	c.JSON(http.StatusOK, gin.H{
		"data": kpis,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total":        total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
		},
	})
}

// CreateKPI cria um novo KPI
func CreateKPI(c *gin.Context) {
	userID := c.GetString("user_id")

	var req KPIRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Validate dates
	if req.DataFim.Before(req.DataInicio) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Data de fim deve ser posterior à data de início",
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

	// Create KPI
	kpi := models.KPI{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:      userUUID,
		Nome:        strings.TrimSpace(req.Nome),
		Categoria:   req.Categoria,
		Valor:       decimal.NewFromFloat(req.Valor),
		Unidade:     req.Unidade,
		Meta:        decimal.NewFromFloat(req.Meta),
		Variacao:    decimal.NewFromFloat(req.Variacao),
		Periodo:     req.Periodo,
		DataInicio:  req.DataInicio,
		DataFim:     req.DataFim,
		DataCalculo: time.Now(),
	}

	if err := database.GetDB().Create(&kpi).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao criar KPI",
		})
		return
	}

	// Log activity
	database.LogActivity(
		userUUID,
		"CREATE",
		"kpi",
		&kpi.ID,
		fmt.Sprintf("KPI criado: %s", kpi.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusCreated, gin.H{
		"message": "KPI criado com sucesso",
		"kpi":     kpi,
	})
}

// UpdateKPI atualiza um KPI existente
func UpdateKPI(c *gin.Context) {
	userID := c.GetString("user_id")
	kpiID := c.Param("id")

	var kpi models.KPI
	result := database.GetDB().Where("id = ? AND user_id = ?", kpiID, userID).First(&kpi)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "KPI não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar KPI",
			})
		}
		return
	}

	var req KPIRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Update KPI
	updates := map[string]interface{}{
		"nome":        strings.TrimSpace(req.Nome),
		"categoria":   req.Categoria,
		"valor":       decimal.NewFromFloat(req.Valor),
		"unidade":     req.Unidade,
		"meta":        decimal.NewFromFloat(req.Meta),
		"variacao":    decimal.NewFromFloat(req.Variacao),
		"periodo":     req.Periodo,
		"data_inicio": req.DataInicio,
		"data_fim":    req.DataFim,
		"descricao":   req.Descricao,
		"updated_at":  time.Now(),
	}

	result = database.GetDB().Model(&kpi).Updates(updates)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao atualizar KPI",
		})
		return
	}

	// Fetch updated KPI
	database.GetDB().Where("id = ?", kpiID).First(&kpi)

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"kpi",
		&kpi.ID,
		fmt.Sprintf("KPI atualizado: %s", kpi.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "KPI atualizado com sucesso",
		"kpi":     kpi,
	})
}

// DeleteKPI exclui um KPI
func DeleteKPI(c *gin.Context) {
	userID := c.GetString("user_id")
	kpiID := c.Param("id")

	var kpi models.KPI
	result := database.GetDB().Where("id = ? AND user_id = ?", kpiID, userID).First(&kpi)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "KPI não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar KPI",
			})
		}
		return
	}

	// Delete KPI
	result = database.GetDB().Delete(&kpi)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao excluir KPI",
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"DELETE",
		"kpi",
		&kpi.ID,
		fmt.Sprintf("KPI excluído: %s", kpi.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "KPI excluído com sucesso",
	})
}

// GetDashboardStats retorna estatísticas para o dashboard
func GetDashboardStats(c *gin.Context) {
	userID := c.GetString("user_id")

	// Buscar estatísticas de diferentes módulos
	stats := gin.H{
		"resumo":     getResumoGeral(userID),
		"talhoes":    getTalhoesStats(userID),
		"estoque":    getEstoqueStats(userID),
		"tarefas":    getTarefasStats(userID),
		"clima":      getClimaStats(userID),
		"financeiro": getFinanceiroStats(userID),
		"kpis":       getKPIsRecentes(userID),
		"alertas":    getAlertasAtivos(userID),
	}

	c.JSON(http.StatusOK, stats)
}

// GetRelatorioEstatisticas retorna estatísticas detalhadas de relatórios
func GetRelatorioEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats struct {
		TotalRelatorios     int64              `json:"total_relatorios"`
		RelatoriosPorTipo   map[string]int64   `json:"relatorios_por_tipo"`
		RelatoriosPorStatus map[string]int64   `json:"relatorios_por_status"`
		RelatoriosRecentes  []models.Relatorio `json:"relatorios_recentes"`
		MediaTempoGeracao   float64            `json:"media_tempo_geracao"`
	}

	// Total de relatórios
	database.GetDB().Model(&models.Relatorio{}).
		Where("user_id = ?", userID).
		Count(&stats.TotalRelatorios)

	// Relatórios por tipo
	var tipoStats []struct {
		Tipo  string `json:"tipo"`
		Count int64  `json:"count"`
	}
	database.GetDB().Model(&models.Relatorio{}).
		Select("tipo, COUNT(*) as count").
		Where("user_id = ?", userID).
		Group("tipo").
		Scan(&tipoStats)

	stats.RelatoriosPorTipo = make(map[string]int64)
	for _, stat := range tipoStats {
		stats.RelatoriosPorTipo[stat.Tipo] = stat.Count
	}

	// Relatórios por status
	var statusStats []struct {
		Status string `json:"status"`
		Count  int64  `json:"count"`
	}
	database.GetDB().Model(&models.Relatorio{}).
		Select("status, COUNT(*) as count").
		Where("user_id = ?", userID).
		Group("status").
		Scan(&statusStats)

	stats.RelatoriosPorStatus = make(map[string]int64)
	for _, stat := range statusStats {
		stats.RelatoriosPorStatus[stat.Status] = stat.Count
	}

	// Relatórios recentes
	database.GetDB().
		Where("user_id = ?", userID).
		Order("data_geracao DESC").
		Limit(10).
		Find(&stats.RelatoriosRecentes)

	c.JSON(http.StatusOK, stats)
}

// gerarKPIsAutomaticos gera KPIs automaticamente baseado nos dados atuais
func gerarKPIsAutomaticos(userID string) ([]models.KPI, error) {
	var kpis []models.KPI
	userUUID := uuid.MustParse(userID)
	hoje := time.Now()
	inicioMes := time.Date(hoje.Year(), hoje.Month(), 1, 0, 0, 0, 0, hoje.Location())

	// KPI de Produtividade
	produtividade := calcularProdutividadeGeral(userID)
	kpiProdutividade := models.KPI{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:      userUUID,
		Nome:        "Produtividade Geral",
		Categoria:   "Produção",
		Valor:       decimal.NewFromFloat(produtividade),
		Unidade:     "ton/ha",
		Meta:        decimal.NewFromFloat(100.0),
		Variacao:    decimal.NewFromFloat(5.2),
		Periodo:     "mensal",
		DataInicio:  inicioMes,
		DataFim:     hoje,
		DataCalculo: hoje,
	}

	// KPI de Eficiência de Estoque
	eficienciaEstoque := calcularEficienciaEstoque(userID)
	kpiEstoque := models.KPI{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:      userUUID,
		Nome:        "Eficiência de Estoque",
		Categoria:   "Estoque",
		Valor:       decimal.NewFromFloat(eficienciaEstoque),
		Unidade:     "%",
		Meta:        decimal.NewFromFloat(95.0),
		Variacao:    decimal.NewFromFloat(-2.1),
		Periodo:     "mensal",
		DataInicio:  inicioMes,
		DataFim:     hoje,
		DataCalculo: hoje,
	}

	// KPI de Sustentabilidade
	sustentabilidade := calcularIndiceSustentabilidade(userID)
	kpiSustentabilidade := models.KPI{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:      userUUID,
		Nome:        "Índice de Sustentabilidade",
		Categoria:   "Sustentabilidade",
		Valor:       decimal.NewFromFloat(sustentabilidade),
		Unidade:     "pontos",
		Meta:        decimal.NewFromFloat(80.0),
		Variacao:    decimal.NewFromFloat(1.5),
		Periodo:     "mensal",
		DataInicio:  inicioMes,
		DataFim:     hoje,
		DataCalculo: hoje,
	}

	// KPI de Eficiência de Tarefas
	eficienciaTarefas := calcularEficienciaTarefas(userID)
	kpiTarefas := models.KPI{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:      userUUID,
		Nome:        "Eficiência de Tarefas",
		Categoria:   "Operacional",
		Valor:       decimal.NewFromFloat(eficienciaTarefas),
		Unidade:     "%",
		Meta:        decimal.NewFromFloat(90.0),
		Variacao:    decimal.NewFromFloat(3.0),
		Periodo:     "mensal",
		DataInicio:  inicioMes,
		DataFim:     hoje,
		DataCalculo: hoje,
	}

	kpis = append(kpis, kpiProdutividade, kpiEstoque, kpiSustentabilidade, kpiTarefas)

	// Salvar no banco
	for _, kpi := range kpis {
		if err := database.GetDB().Create(&kpi).Error; err != nil {
			continue // Continue com os outros KPIs em caso de erro
		}
	}

	return kpis, nil
}

// Helper functions

// calculatePeriodDates calculates start and end dates based on period
func calculatePeriodDates(periodo string, dataInicio, dataFim *time.Time) (time.Time, time.Time) {
	now := time.Now()

	if periodo == "personalizado" && dataInicio != nil && dataFim != nil {
		return *dataInicio, *dataFim
	}

	switch periodo {
	case "diario":
		start := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
		end := start.AddDate(0, 0, 1).Add(-time.Nanosecond)
		return start, end
	case "semanal":
		start := now.AddDate(0, 0, -int(now.Weekday()))
		start = time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, start.Location())
		end := start.AddDate(0, 0, 7).Add(-time.Nanosecond)
		return start, end
	case "mensal":
		start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
		end := start.AddDate(0, 1, 0).Add(-time.Nanosecond)
		return start, end
	case "trimestral":
		month := now.Month()
		var startMonth time.Month
		switch {
		case month <= 3:
			startMonth = 1
		case month <= 6:
			startMonth = 4
		case month <= 9:
			startMonth = 7
		default:
			startMonth = 10
		}
		start := time.Date(now.Year(), startMonth, 1, 0, 0, 0, 0, now.Location())
		end := start.AddDate(0, 3, 0).Add(-time.Nanosecond)
		return start, end
	case "anual":
		start := time.Date(now.Year(), 1, 1, 0, 0, 0, 0, now.Location())
		end := start.AddDate(1, 0, 0).Add(-time.Nanosecond)
		return start, end
	default:
		// Default to current month
		start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
		end := start.AddDate(0, 1, 0).Add(-time.Nanosecond)
		return start, end
	}
}

// generateReportContent generates the actual report content
func generateReportContent(relatorio *models.Relatorio) {
	// Simulate report generation
	time.Sleep(2 * time.Second)

	// Generate file path
	fileName := fmt.Sprintf("%s_%s.%s",
		relatorio.ID.String(),
		time.Now().Format("20060102"),
		strings.ToLower(relatorio.Formato))

	updates := map[string]interface{}{
		"status":          "Disponível",
		"caminho_arquivo": "/relatorios/" + fileName,
		"data_conclusao":  time.Now(),
		"updated_at":      time.Now(),
	}

	database.GetDB().Model(relatorio).Updates(updates)
}

// Statistics helper functions

func getResumoGeral(userID string) gin.H {
	hoje := time.Now()

	var totalTalhoes, totalTarefas, tarefasHoje int64
	var areaTotal decimal.Decimal

	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&totalTalhoes)
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).
		Select("COALESCE(SUM(area), 0)").Scan(&areaTotal)

	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ?", userID).Count(&totalTarefas)
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND DATE(data_inicio) = DATE(?)", userID, hoje).Count(&tarefasHoje)

	return gin.H{
		"total_talhoes": totalTalhoes,
		"area_total":    areaTotal,
		"total_tarefas": totalTarefas,
		"tarefas_hoje":  tarefasHoje,
		"ultimo_acesso": hoje,
	}
}

func getTalhoesStats(userID string) gin.H {
	var totalTalhoes int64
	var areaTotal decimal.Decimal
	var talhoesAtivos int64

	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&totalTalhoes)
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).
		Select("COALESCE(SUM(area), 0)").Scan(&areaTotal)
	database.GetDB().Model(&models.Talhao{}).
		Where("user_id = ? AND status IN ?", userID, []string{"plantado", "crescimento"}).Count(&talhoesAtivos)

	// Culturas mais plantadas
	type CulturaStats struct {
		Cultura string `json:"cultura"`
		Count   int64  `json:"count"`
	}
	var culturas []CulturaStats
	database.GetDB().Model(&models.Talhao{}).
		Select("cultura, COUNT(*) as count").
		Where("user_id = ?", userID).
		Group("cultura").
		Order("count DESC").
		Limit(5).
		Scan(&culturas)

	return gin.H{
		"total":               totalTalhoes,
		"area_total":          areaTotal,
		"ativos":              talhoesAtivos,
		"culturas_principais": culturas,
	}
}

func getEstoqueStats(userID string) gin.H {
	var totalItens, itensBaixos, itensVencidos int64
	var valorTotal decimal.Decimal

	database.GetDB().Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&totalItens)
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade <= quantidade_minima AND quantidade_minima > 0", userID).
		Count(&itensBaixos)
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND data_validade IS NOT NULL AND data_validade < ?", userID, time.Now()).
		Count(&itensVencidos)
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(quantidade * preco_unitario), 0)").Scan(&valorTotal)

	return gin.H{
		"total_itens":         totalItens,
		"itens_baixo_estoque": itensBaixos,
		"itens_vencidos":      itensVencidos,
		"valor_total":         valorTotal,
	}
}

func getTarefasStats(userID string) gin.H {
	var totalTarefas, tarefasPendentes, tarefasConcluidas, tarefasAtrasadas int64
	hoje := time.Now()

	database.GetDB().Model(&models.Tarefa{}).Where("user_id = ?", userID).Count(&totalTarefas)
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND status = ?", userID, "pendente").Count(&tarefasPendentes)
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND status = ?", userID, "concluida").Count(&tarefasConcluidas)
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND status != ? AND data_conclusao_prev < ?", userID, "concluida", hoje).
		Count(&tarefasAtrasadas)

	return gin.H{
		"total":      totalTarefas,
		"pendentes":  tarefasPendentes,
		"concluidas": tarefasConcluidas,
		"atrasadas":  tarefasAtrasadas,
	}
}

func getClimaStats(userID string) gin.H {
	var alertasAtivos, sistemasAtivos int64
	hoje := time.Now()

	database.GetDB().Model(&models.AlertaClimatico{}).
		Where("user_id = ? AND ativo = ? AND (data_fim IS NULL OR data_fim > ?)", userID, true, hoje).
		Count(&alertasAtivos)
	database.GetDB().Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "ativo").Count(&sistemasAtivos)

	return gin.H{
		"alertas_ativos":  alertasAtivos,
		"sistemas_ativos": sistemasAtivos,
	}
}

func getFinanceiroStats(userID string) gin.H {
	inicioMes := time.Date(time.Now().Year(), time.Now().Month(), 1, 0, 0, 0, 0, time.Now().Location())
	var entradas, saidas decimal.Decimal

	database.GetDB().Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_transacao >= ?", userID, "entrada", inicioMes).
		Select("COALESCE(SUM(valor), 0)").Scan(&entradas)
	database.GetDB().Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_transacao >= ?", userID, "saida", inicioMes).
		Select("COALESCE(SUM(valor), 0)").Scan(&saidas)

	return gin.H{
		"entradas_mes": entradas,
		"saidas_mes":   saidas,
		"saldo_mes":    entradas.Sub(saidas),
	}
}

func getKPIsRecentes(userID string) []models.KPI {
	var kpis []models.KPI
	database.GetDB().
		Where("user_id = ?", userID).
		Order("data_calculo DESC").
		Limit(5).
		Find(&kpis)
	return kpis
}

func getAlertasAtivos(userID string) gin.H {
	var alertasClimaticos, alertasEstoque int64
	hoje := time.Now()

	database.GetDB().Model(&models.AlertaClimatico{}).
		Where("user_id = ? AND ativo = ? AND (data_fim IS NULL OR data_fim > ?)", userID, true, hoje).
		Count(&alertasClimaticos)
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND (quantidade <= quantidade_minima OR (data_validade IS NOT NULL AND data_validade < ?))",
			userID, hoje.AddDate(0, 0, 30)).
		Count(&alertasEstoque)

	return gin.H{
		"climaticos": alertasClimaticos,
		"estoque":    alertasEstoque,
		"total":      alertasClimaticos + alertasEstoque,
	}
}

// KPI calculation functions

func calcularProdutividadeGeral(userID string) float64 {
	var areaTotal decimal.Decimal
	var tarefasConcluidas int64

	database.GetDB().Model(&models.Talhao{}).
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(area), 0)").Scan(&areaTotal)

	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND status = ? AND categoria IN ?",
			userID, "concluida", []string{"plantio", "colheita", "irrigacao"}).
		Count(&tarefasConcluidas)

	if areaTotal.GreaterThan(decimal.Zero) {
		produtividade := decimal.NewFromInt(tarefasConcluidas).Mul(decimal.NewFromFloat(2.5))
		result, _ := produtividade.Div(areaTotal).Mul(decimal.NewFromInt(100)).Float64()
		return result
	}

	return 0.0
}

func calcularEficienciaEstoque(userID string) float64 {
	var totalItens, itensAdequados int64

	database.GetDB().Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&totalItens)
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade > quantidade_minima", userID).Count(&itensAdequados)

	if totalItens > 0 {
		return float64(itensAdequados) / float64(totalItens) * 100
	}

	return 0.0
}

func calcularIndiceSustentabilidade(userID string) float64 {
	pontosSustentabilidade := 0.0

	// Uso de irrigação eficiente
	var sistemasAtivos int64
	database.GetDB().Model(&models.SistemaIrrigacao{}).
		Where("user_id = ? AND status = ?", userID, "ativo").Count(&sistemasAtivos)
	if sistemasAtivos > 0 {
		pontosSustentabilidade += 30.0
	}

	// Diversificação de culturas
	var culturas []string
	database.GetDB().Model(&models.Talhao{}).
		Where("user_id = ?", userID).Distinct("cultura").Pluck("cultura", &culturas)
	if len(culturas) > 1 {
		pontosSustentabilidade += 25.0
	}

	// Gestão de estoque
	var movimentacoesSaida, movimentacoesEntrada int64
	database.GetDB().Model(&models.Movimentacao{}).
		Where("user_id = ? AND tipo = ?", userID, "Saída").Count(&movimentacoesSaida)
	database.GetDB().Model(&models.Movimentacao{}).
		Where("user_id = ? AND tipo = ?", userID, "Entrada").Count(&movimentacoesEntrada)

	if movimentacoesEntrada > 0 {
		eficiencia := float64(movimentacoesSaida) / float64(movimentacoesEntrada)
		if eficiencia < 0.9 {
			pontosSustentabilidade += 25.0
		}
	}

	// Monitoramento climático
	var dadosClimaticos int64
	database.GetDB().Model(&models.DadosClimaticos{}).
		Where("user_id = ? AND data_coleta >= ?", userID, time.Now().AddDate(0, 0, -30)).
		Count(&dadosClimaticos)
	if dadosClimaticos > 10 {
		pontosSustentabilidade += 20.0
	}

	return pontosSustentabilidade
}

func calcularEficienciaTarefas(userID string) float64 {
	var totalTarefas, tarefasNoPrazo int64

	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND status = ?", userID, "concluida").Count(&totalTarefas)
	database.GetDB().Model(&models.Tarefa{}).
		Where("user_id = ? AND status = ? AND data_conclusao <= data_conclusao_prev", userID, "concluida").
		Count(&tarefasNoPrazo)

	if totalTarefas > 0 {
		return float64(tarefasNoPrazo) / float64(totalTarefas) * 100
	}

	return 0.0
}
