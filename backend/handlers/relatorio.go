package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sort" // Adicionado para ordenação
	"strconv"
	"strings"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils" // Certifique-se que este import existe

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// RelatorioRequest represents the request structure for creating/updating reports
type RelatorioRequest struct {
	Nome       string                 `json:"nome" binding:"required,min=2,max=100"`
	Tipo       string                 `json:"tipo" binding:"required,oneof=geral producao estoque financeiro tarefas clima sustentabilidade"`
	Descricao  string                 `json:"descricao" binding:"max=500"`
	Periodo    string                 `json:"periodo" binding:"required,oneof=diario semanal mensal trimestral anual personalizado"`
	Formato    string                 `json:"formato" binding:"omitempty,oneof=JSON PDF Excel CSV"` // JSON como padrão se não especificado
	DataInicio *time.Time             `json:"data_inicio"`
	DataFim    *time.Time             `json:"data_fim"`
	Parametros map[string]interface{} `json:"parametros"` // Para filtros específicos do relatório
	Automatico bool                   `json:"automatico"`
	Frequencia string                 `json:"frequencia" binding:"omitempty,oneof=diaria semanal mensal"` // Se automatico = true
}

// UpdateRelatorioRequest represents the request for updating reports
type UpdateRelatorioRequest struct {
	Nome       *string                 `json:"nome" binding:"omitempty,min=2,max=100"`
	Descricao  *string                 `json:"descricao" binding:"omitempty,max=500"`
	Periodo    *string                 `json:"periodo" binding:"omitempty,oneof=diario semanal mensal trimestral anual personalizado"`
	Automatico *bool                   `json:"automatico"`
	Frequencia *string                 `json:"frequencia" binding:"omitempty,oneof=diaria semanal mensal"`
	Parametros *map[string]interface{} `json:"parametros"`
}

// KPIRequest represents the request structure for creating/updating KPIs
type KPIRequest struct {
	Nome       string    `json:"nome" binding:"required,min=2,max=100"`
	Categoria  string    `json:"categoria" binding:"required,min=2,max=50"`
	Valor      string    `json:"valor" binding:"required"` // Usar string para decimal
	Unidade    string    `json:"unidade" binding:"required,max=20"`
	Meta       *string   `json:"meta"`     // Usar string para decimal, opcional
	Variacao   *string   `json:"variacao"` // Usar string para decimal, opcional
	Periodo    string    `json:"periodo" binding:"required,oneof=diario semanal mensal trimestral anual safra atual ultimo_mes ultimos_30_dias"`
	DataInicio time.Time `json:"data_inicio" binding:"required"`
	DataFim    time.Time `json:"data_fim" binding:"required"`
	Descricao  string    `json:"descricao" binding:"max=500"`
	Tendencia  string    `json:"tendencia" binding:"omitempty,oneof=crescente decrescente estavel"`
}

// GetRelatorios lista todos os relatórios do usuário com filtros e paginação
func GetRelatorios(c *gin.Context) {
	userID := c.GetString("user_id")
	db := database.GetDB()

	tipo := c.Query("tipo")
	status := c.Query("status")
	periodoQuery := c.Query("periodo") // Renomeado para evitar conflito com var local
	automatico := c.Query("automatico")
	search := c.Query("search")

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	} else if limit > 100 {
		limit = 100
	}
	offset := (page - 1) * limit

	query := db.Where("user_id = ?", userID)

	if tipo != "" {
		query = query.Where("tipo = ?", tipo)
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if periodoQuery != "" {
		query = query.Where("periodo = ?", periodoQuery) // Usando periodoQuery
	}
	if automatico != "" {
		autoBool, err := strconv.ParseBool(automatico)
		if err == nil {
			query = query.Where("automatico = ?", autoBool)
		}
	}
	if search != "" {
		searchTerm := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(nome) LIKE ? OR LOWER(descricao) LIKE ?", searchTerm, searchTerm)
	}

	var total int64
	if err := query.Model(&models.Relatorio{}).Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao contar relatórios"})
		return
	}

	var relatorios []models.Relatorio
	if err := query.Order("created_at DESC").Offset(offset).Limit(limit).Find(&relatorios).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar relatórios"})
		return
	}

	totalPages := 0
	if limit > 0 {
		totalPages = int((total + int64(limit) - 1) / int64(limit))
	}

	c.JSON(http.StatusOK, gin.H{
		"data": relatorios,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total_items":  total,
			"total_pages":  totalPages,
		},
	})
}

// GetRelatorio busca um relatório específico, incluindo seu conteúdo gerado
func GetRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")
	db := database.GetDB()

	var relatorio models.Relatorio
	result := db.
		Where("id = ? AND user_id = ?", relatorioID, userID).
		First(&relatorio)

	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Relatório não encontrado"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar relatório"})
		}
		return
	}

	// O campo ConteudoGerado já deve ser carregado se for json.RawMessage
	c.JSON(http.StatusOK, relatorio)
}

// CreateRelatorio cria um novo relatório e inicia sua geração
func CreateRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID de usuário inválido"})
		return
	}
	db := database.GetDB()

	var req RelatorioRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	if req.Periodo == "personalizado" {
		if req.DataInicio == nil || req.DataFim == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Para período personalizado, data_inicio e data_fim são obrigatórias"})
			return
		}
		if req.DataFim.Before(*req.DataInicio) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data de fim deve ser posterior à data de início"})
			return
		}
	}
	if req.Automatico && req.Frequencia == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Frequência é obrigatória para relatórios automáticos"})
		return
	}

	dataInicio, dataFim := calculatePeriodDates(req.Periodo, req.DataInicio, req.DataFim)
	formatoRelatorio := "JSON" // Padrão
	if req.Formato != "" {
		formatoRelatorio = req.Formato
	}

	parametrosJSON, _ := json.Marshal(req.Parametros)

	relatorio := models.Relatorio{
		BaseModel:      models.BaseModel{ID: uuid.New()},
		UserID:         userUUID,
		Nome:           strings.TrimSpace(req.Nome),
		Tipo:           req.Tipo,
		Descricao:      req.Descricao,
		Periodo:        req.Periodo, // Armazena o tipo de período (mensal, anual, etc.)
		Formato:        formatoRelatorio,
		PeriodoInicio:  dataInicio,
		PeriodoFim:     dataFim,
		Status:         "Agendado", // Inicia como agendado
		DataGeracao:    time.Now(), // Data de criação do registro
		Parametros:     string(parametrosJSON),
		Automatico:     req.Automatico,
		Frequencia:     req.Frequencia,
		ConteudoGerado: json.RawMessage("{}"), // Inicializa com JSON vazio
	}

	if err := db.Create(&relatorio).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar relatório", "details": err.Error()})
		return
	}

	// Iniciar geração do relatório em uma goroutine
	go generateReportContent(&relatorio) // Passa o ponteiro para que as atualizações reflitam

	database.LogActivity(userUUID, "CREATE", "relatorio", &relatorio.ID, fmt.Sprintf("Relatório '%s' agendado para geração.", relatorio.Nome), c.ClientIP(), c.GetHeader("User-Agent"))
	c.JSON(http.StatusAccepted, gin.H{"message": "Relatório agendado para geração", "relatorio": relatorio})
}

// UpdateRelatorio atualiza um relatório existente
func UpdateRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID, _ := uuid.Parse(userID)
	relatorioID := c.Param("id")
	db := database.GetDB()

	var relatorio models.Relatorio
	if err := db.Where("id = ? AND user_id = ?", relatorioID, userID).First(&relatorio).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Relatório não encontrado"})
		return
	}

	var req UpdateRelatorioRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	updateMap := make(map[string]interface{})
	changedFields := []string{}
	reGenerateContent := false

	if req.Nome != nil && *req.Nome != relatorio.Nome {
		updateMap["nome"] = strings.TrimSpace(*req.Nome)
		changedFields = append(changedFields, "Nome")
	}
	if req.Descricao != nil && *req.Descricao != relatorio.Descricao {
		updateMap["descricao"] = *req.Descricao
		changedFields = append(changedFields, "Descrição")
	}
	if req.Periodo != nil && *req.Periodo != relatorio.Periodo {
		updateMap["periodo"] = *req.Periodo
		// Recalcular datas se o período mudar e não for personalizado
		if *req.Periodo != "personalizado" {
			// Assume que DataInicio e DataFim não são fornecidos na atualização se o período não for personalizado
			// Se fossem, a lógica de calculatePeriodDates precisaria ser mais complexa aqui
			newInicio, newFim := calculatePeriodDates(*req.Periodo, nil, nil)
			updateMap["periodo_inicio"] = newInicio
			updateMap["periodo_fim"] = newFim
		}
		changedFields = append(changedFields, "Período")
		reGenerateContent = true
	}
	if req.Automatico != nil && *req.Automatico != relatorio.Automatico {
		updateMap["automatico"] = *req.Automatico
		changedFields = append(changedFields, "Automático")
	}
	if req.Frequencia != nil && *req.Frequencia != relatorio.Frequencia {
		updateMap["frequencia"] = *req.Frequencia
		changedFields = append(changedFields, "Frequência")
	}
	if req.Parametros != nil {
		newParamsJSON, _ := json.Marshal(*req.Parametros)
		if string(newParamsJSON) != relatorio.Parametros {
			updateMap["parametros"] = string(newParamsJSON)
			changedFields = append(changedFields, "Parâmetros")
			reGenerateContent = true
		}
	}

	if len(updateMap) > 0 {
		updateMap["updated_at"] = time.Now()
		if err := db.Model(&relatorio).Updates(updateMap).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar relatório", "details": err.Error()})
			return
		}
		logMsg := fmt.Sprintf("Relatório '%s' atualizado. Campos alterados: %s.", relatorio.Nome, strings.Join(changedFields, ", "))
		database.LogActivity(userUUID, "UPDATE", "relatorio", &relatorio.ID, logMsg, c.ClientIP(), c.GetHeader("User-Agent"))

		if reGenerateContent {
			updateMapStatus := map[string]interface{}{"status": "Agendado", "conteudo_gerado": json.RawMessage("{}")}
			db.Model(&relatorio).Updates(updateMapStatus)
			go generateReportContent(&relatorio) // Re-gerar conteúdo
		}
	}

	// Re-fetch para retornar o objeto atualizado
	db.First(&relatorio, "id = ?", relatorioID)
	c.JSON(http.StatusOK, gin.H{"message": "Relatório atualizado com sucesso", "relatorio": relatorio})
}

// DeleteRelatorio exclui um relatório
func DeleteRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID, _ := uuid.Parse(userID)
	relatorioID := c.Param("id")
	db := database.GetDB()

	var relatorio models.Relatorio
	if err := db.Where("id = ? AND user_id = ?", relatorioID, userID).First(&relatorio).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Relatório não encontrado"})
		return
	}

	if err := db.Delete(&relatorio).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir relatório", "details": err.Error()})
		return
	}
	database.LogActivity(userUUID, "DELETE", "relatorio", &relatorio.ID, fmt.Sprintf("Relatório '%s' excluído.", relatorio.Nome), c.ClientIP(), c.GetHeader("User-Agent"))
	c.JSON(http.StatusOK, gin.H{"message": "Relatório excluído com sucesso"})
}

// GetKPIs busca os principais indicadores (KPIs)
func GetKPIs(c *gin.Context) {
	userID := c.GetString("user_id")
	db := database.GetDB()
	categoria := c.Query("categoria")
	periodo := c.Query("periodo")
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))

	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	} else if limit > 50 {
		limit = 50
	}
	offset := (page - 1) * limit

	query := db.Where("user_id = ?", userID)
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}
	if periodo != "" {
		query = query.Where("periodo = ?", periodo)
	}

	var total int64
	if err := query.Model(&models.KPI{}).Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao contar KPIs"})
		return
	}

	var kpis []models.KPI
	// Se não houver KPIs e nenhum filtro específico for aplicado, tentar gerar automaticamente.
	if total == 0 && categoria == "" && periodo == "" {
		generatedKPIs, err := gerarKPIsAutomaticos(userID)
		if err != nil {
			fmt.Printf("Erro ao gerar KPIs automáticos: %v\n", err)
			// Não retorna erro para o cliente, apenas loga e continua com lista vazia se falhar
		} else {
			// Tentar salvar os KPIs gerados (opcional, ou apenas retornar)
			for i := range generatedKPIs {
				// Evitar erro de constraint se já existir (improvável aqui, mas boa prática)
				db.FirstOrCreate(&generatedKPIs[i], models.KPI{UserID: generatedKPIs[i].UserID, Nome: generatedKPIs[i].Nome, Periodo: generatedKPIs[i].Periodo})
			}
			// Re-contar e re-buscar após geração e salvamento
			if err := query.Model(&models.KPI{}).Count(&total).Error; err != nil { /* ... */
			}
			if err := query.Order("data_calculo DESC").Offset(offset).Limit(limit).Find(&kpis).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar KPIs após geração"})
				return
			}
		}
	} else { // Se já existem KPIs ou filtros são aplicados, busca do banco com paginação
		if err := query.Order("data_calculo DESC").Offset(offset).Limit(limit).Find(&kpis).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar KPIs"})
			return
		}
	}

	totalPages := 0
	if limit > 0 {
		totalPages = int((total + int64(limit) - 1) / int64(limit))
	}

	c.JSON(http.StatusOK, gin.H{
		"data": kpis,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total_items":  total,
			"total_pages":  totalPages,
		},
	})
}

// CreateKPI cria um novo KPI manualmente
func CreateKPI(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID, _ := uuid.Parse(userID)
	db := database.GetDB()

	var req KPIRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	if req.DataFim.Before(req.DataInicio) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data de fim deve ser posterior à data de início"})
		return
	}

	valorDec, err := decimal.NewFromString(req.Valor)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valor do KPI inválido"})
		return
	}
	var metaDec decimal.NullDecimal
	if req.Meta != nil && *req.Meta != "" {
		m, err := decimal.NewFromString(*req.Meta)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Valor da Meta inválido"})
			return
		}
		metaDec = decimal.NewNullDecimal(m)
	}
	var variacaoDec decimal.NullDecimal
	if req.Variacao != nil && *req.Variacao != "" {
		v, err := decimal.NewFromString(*req.Variacao)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Valor da Variação inválido"})
			return
		}
		variacaoDec = decimal.NewNullDecimal(v)
	}

	kpi := models.KPI{
		BaseModel:   models.BaseModel{ID: uuid.New()},
		UserID:      userUUID,
		Nome:        req.Nome,
		Categoria:   req.Categoria,
		Valor:       valorDec,
		Unidade:     req.Unidade,
		Meta:        metaDec,
		Variacao:    variacaoDec,
		Periodo:     req.Periodo,
		DataInicio:  req.DataInicio,
		DataFim:     req.DataFim,
		DataCalculo: time.Now(),
		Descricao:   req.Descricao,
		Tendencia:   req.Tendencia,
		FonteDados:  "Manual",
	}

	if err := db.Create(&kpi).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar KPI", "details": err.Error()})
		return
	}
	database.LogActivity(userUUID, "CREATE", "kpi", &kpi.ID, fmt.Sprintf("KPI '%s' criado.", kpi.Nome), c.ClientIP(), c.GetHeader("User-Agent"))
	c.JSON(http.StatusCreated, gin.H{"message": "KPI criado com sucesso", "kpi": kpi})
}

// ... (UpdateKPI e DeleteKPI podem ser implementados de forma similar, convertendo strings para decimal)

// --- Funções Auxiliares e de Geração ---

// calculatePeriodDates calcula datas de início e fim com base no período string
func calculatePeriodDates(periodo string, customDataInicio, customDataFim *time.Time) (time.Time, time.Time) {
	now := time.Now().In(time.Local) // Usar o local da hora atual
	var inicio, fim time.Time

	switch periodo {
	case "diario":
		inicio = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
		fim = inicio.AddDate(0, 0, 1).Add(-time.Nanosecond)
	case "semanal":
		weekday := now.Weekday()
		// Domingo é 0, Sábado é 6. Queremos que a semana comece na Segunda (1)
		offset := int(time.Monday - weekday)
		if offset > 0 {
			offset -= 7
		}
		inicio = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location()).AddDate(0, 0, offset)
		fim = inicio.AddDate(0, 0, 7).Add(-time.Nanosecond)
	case "mensal":
		inicio = time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
		fim = inicio.AddDate(0, 1, 0).Add(-time.Nanosecond)
	case "trimestral":
		currentQuarter := (int(now.Month())-1)/3 + 1
		inicio = time.Date(now.Year(), time.Month((currentQuarter-1)*3+1), 1, 0, 0, 0, 0, now.Location())
		fim = inicio.AddDate(0, 3, 0).Add(-time.Nanosecond)
	case "anual":
		inicio = time.Date(now.Year(), 1, 1, 0, 0, 0, 0, now.Location())
		fim = inicio.AddDate(1, 0, 0).Add(-time.Nanosecond)
	case "personalizado":
		if customDataInicio != nil && customDataFim != nil {
			inicio = *customDataInicio
			fim = *customDataFim
		} else {
			// Fallback para mensal se datas personalizadas não forem fornecidas
			inicio = time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
			fim = inicio.AddDate(0, 1, 0).Add(-time.Nanosecond)
		}
	default: // Padrão para mensal
		inicio = time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
		fim = inicio.AddDate(0, 1, 0).Add(-time.Nanosecond)
	}
	return inicio, fim
}

// gerarKPIsAutomaticos gera KPIs automaticamente baseado nos dados atuais do usuário
func gerarKPIsAutomaticos(userID string) ([]models.KPI, error) {
	db := database.GetDB()
	userUUID, _ := uuid.Parse(userID)
	kpis := []models.KPI{}
	now := time.Now()

	// Períodos comuns para KPIs
	ultimoMesInicio := time.Date(now.Year(), now.Month()-1, 1, 0, 0, 0, 0, now.Location())
	ultimoMesFim := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location()).Add(-time.Nanosecond)

	// Buscar dados necessários
	var todosTalhoes []models.Talhao
	db.Where("user_id = ?", userID).Find(&todosTalhoes) // Sem filtro de data específico, cálculos internos decidem
	var todosItensEstoque []models.EstoqueItem
	db.Where("user_id = ?", userID).Find(&todosItensEstoque)
	var tarefasRecentes []models.Tarefa // Para eficiência operacional, pegar tarefas recentes
	db.Where("user_id = ? AND data_inicio >= ?", userID, now.AddDate(0, -3, 0)).Find(&tarefasRecentes)
	var transacoesUltimoMes []models.FinanceiroTransacao // Para margem de lucro mensal
	db.Where("user_id = ? AND data_transacao BETWEEN ? AND ?", userID, ultimoMesInicio, ultimoMesFim).Find(&transacoesUltimoMes)
	var todosSistemasIrrigacao []models.SistemaIrrigacao
	db.Where("user_id = ?", userID).Find(&todosSistemasIrrigacao)

	// Metas (exemplos, idealmente configuráveis)
	metaProdutividade := decimal.NewFromFloat(5.0) // ton/ha
	metaMargemLucro := decimal.NewFromFloat(20.0)  // %

	// --- KPI de Produtividade Média ---
	prodMedia := utils.CalcularProdutividadeMedia(todosTalhoes)
	if !prodMedia.IsZero() {
		kpis = append(kpis, models.KPI{
			UserID: userUUID, Nome: "Produtividade Média da Fazenda", Categoria: "Produção",
			Valor: prodMedia, Unidade: "ton/ha", Periodo: "safra_atual",
			DataInicio: now.AddDate(-1, 0, 0), DataFim: now, DataCalculo: now, FonteDados: "Automático",
			Meta: decimal.NewNullDecimal(metaProdutividade),
		})
	}

	// --- KPI de Eficiência de Estoque ---
	eficienciaEstoque := utils.CalcularEficienciaEstoque(todosItensEstoque)
	kpis = append(kpis, models.KPI{
		UserID: userUUID, Nome: "Eficiência de Estoque", Categoria: "Estoque",
		Valor: eficienciaEstoque, Unidade: "%", Periodo: "atual",
		DataInicio: now, DataFim: now, DataCalculo: now, FonteDados: "Automático",
	})

	// --- KPI de Índice de Sustentabilidade ---
	indiceSust := utils.CalcularIndiceSustentabilidade(todosTalhoes, todosSistemasIrrigacao)
	kpis = append(kpis, models.KPI{
		UserID: userUUID, Nome: "Índice de Sustentabilidade", Categoria: "Sustentabilidade",
		Valor: indiceSust, Unidade: "%", Periodo: "atual",
		DataInicio: now, DataFim: now, DataCalculo: now, FonteDados: "Automático",
	})

	// --- KPI de Eficiência Operacional (Tarefas) ---
	eficienciaOp := utils.CalcularEficienciaOperacional(tarefasRecentes, 90*24*time.Hour) // Últimos 90 dias
	kpis = append(kpis, models.KPI{
		UserID: userUUID, Nome: "Eficiência Operacional (Tarefas)", Categoria: "Operacional",
		Valor: eficienciaOp, Unidade: "%", Periodo: "ultimos_90_dias",
		DataInicio: now.AddDate(0, -3, 0), DataFim: now, DataCalculo: now, FonteDados: "Automático",
	})

	// --- KPI de Margem de Lucro Mensal ---
	var receitaUltimoMes, despesaUltimoMes decimal.Decimal
	for _, t := range transacoesUltimoMes {
		if strings.ToLower(t.Tipo) == "receita" {
			receitaUltimoMes = receitaUltimoMes.Add(t.Valor)
		} else if strings.ToLower(t.Tipo) == "despesa" {
			despesaUltimoMes = despesaUltimoMes.Add(t.Valor)
		}
	}
	margemLucroMensal := utils.CalcularMargemLucro(receitaUltimoMes, despesaUltimoMes)
	kpis = append(kpis, models.KPI{
		UserID: userUUID, Nome: "Margem de Lucro (Último Mês)", Categoria: "Financeiro",
		Valor: margemLucroMensal, Unidade: "%", Periodo: "ultimo_mes",
		DataInicio: ultimoMesInicio, DataFim: ultimoMesFim, DataCalculo: now, FonteDados: "Automático",
		Meta: decimal.NewNullDecimal(metaMargemLucro),
	})

	// --- KPI de Saúde Geral da Fazenda ---
	// Este KPI depende de outros KPIs e metas
	saudeGeral := utils.CalcularIndicadorSaude(
		prodMedia, metaProdutividade,
		eficienciaEstoque,
		eficienciaOp,
		margemLucroMensal, metaMargemLucro,
	)
	kpis = append(kpis, models.KPI{
		UserID: userUUID, Nome: "Saúde Geral da Fazenda", Categoria: "Geral",
		Valor: saudeGeral, Unidade: "%", Periodo: "atual",
		DataInicio: now, DataFim: now, DataCalculo: now, FonteDados: "Automático",
	})

	// Adicionar ID e CreatedAt/UpdatedAt para cada KPI
	for i := range kpis {
		kpis[i].ID = uuid.New()
		kpis[i].CreatedAt = now
		kpis[i].UpdatedAt = now
	}

	return kpis, nil
}

// --- Funções Auxiliares para Geração de Conteúdo de Relatório ---

// calcularProducaoMensal agrega a produção mensal com base nos dados dos talhões.
// Utiliza Talhao.ProdutividadeReal e Talhao.DataColheita.
func calcularProducaoMensal(userID string, inicio, fim time.Time) ([]map[string]interface{}, error) {
	db := database.GetDB()
	var talhoesComColheita []models.Talhao

	// Busca talhões cuja data de colheita está dentro do período do relatório
	// e que tenham uma produtividade real registrada.
	err := db.Where("user_id = ? AND data_colheita IS NOT NULL AND data_colheita BETWEEN ? AND ? AND produtividade_real IS NOT NULL AND produtividade_real > 0", userID, inicio, fim).
		Order("data_colheita ASC").
		Find(&talhoesComColheita).Error

	if err != nil {
		return nil, fmt.Errorf("erro ao buscar talhões com colheita para produção mensal: %v", err)
	}

	producaoMensalMap := make(map[string]decimal.Decimal)
	for _, talhao := range talhoesComColheita {
		// Checagem dupla, embora a query já filtre por data_colheita IS NOT NULL
		if talhao.DataColheita != nil && !talhao.ProdutividadeReal.IsZero() {
			mesAno := talhao.DataColheita.Format("2006-01") // Formato YYYY-MM para fácil ordenação
			// Produção do talhão = ProdutividadeReal (por hectare) * Area (hectares)
			producaoDoTalhao := talhao.ProdutividadeReal.Mul(talhao.Area)

			if val, ok := producaoMensalMap[mesAno]; ok {
				producaoMensalMap[mesAno] = val.Add(producaoDoTalhao)
			} else {
				producaoMensalMap[mesAno] = producaoDoTalhao
			}
		}
	}

	// Converte o mapa para uma lista de mapas, ordenada por mês, para o JSON
	var resultadoFinal []map[string]interface{}
	meses := make([]string, 0, len(producaoMensalMap))
	for k := range producaoMensalMap {
		meses = append(meses, k)
	}
	sort.Strings(meses) // Ordena os meses cronologicamente

	for _, mes := range meses {
		resultadoFinal = append(resultadoFinal, map[string]interface{}{
			"mes":      mes,
			"producao": producaoMensalMap[mes],
		})
	}
	return resultadoFinal, nil
}

// calcularDistribuicaoCustos agrega os custos por categoria a partir de uma lista de transações.
func calcularDistribuicaoCustos(transacoes []models.FinanceiroTransacao) []map[string]interface{} {
	distribuicaoCustosMap := make(map[string]decimal.Decimal)
	for _, transacao := range transacoes { // transacoes já devem estar filtradas pelo período do relatório
		if strings.ToLower(transacao.Tipo) == "despesa" { // Considera apenas despesas
			categoria := transacao.Categoria
			if strings.TrimSpace(categoria) == "" {
				categoria = "Sem Categoria" // Agrupa despesas sem categoria definida
			}
			if val, ok := distribuicaoCustosMap[categoria]; ok {
				distribuicaoCustosMap[categoria] = val.Add(transacao.Valor)
			} else {
				distribuicaoCustosMap[categoria] = transacao.Valor
			}
		}
	}

	// Converte o mapa para uma lista de mapas, ordenada por categoria, para o JSON
	var resultadoFinal []map[string]interface{}
	categorias := make([]string, 0, len(distribuicaoCustosMap))
	for k := range distribuicaoCustosMap {
		categorias = append(categorias, k)
	}
	sort.Strings(categorias) // Ordena por nome da categoria

	for _, cat := range categorias {
		resultadoFinal = append(resultadoFinal, map[string]interface{}{
			"categoria": cat,
			"total":     distribuicaoCustosMap[cat],
		})
	}
	return resultadoFinal
}

// generateReportContent gera o conteúdo do relatório e o armazena no campo ConteudoGerado.
func generateReportContent(relatorio *models.Relatorio) {
	userID := relatorio.UserID.String()
	db := database.GetDB()
	reportData := make(map[string]interface{})
	var processingError error

	// Atualizar status para "Processando"
	db.Model(relatorio).Update("status", "Processando")

	reportData["nome_relatorio"] = relatorio.Nome
	reportData["tipo_relatorio"] = relatorio.Tipo
	reportData["periodo_solicitado"] = relatorio.Periodo
	reportData["periodo_inicio_real"] = relatorio.PeriodoInicio.Format("2006-01-02")
	reportData["periodo_fim_real"] = relatorio.PeriodoFim.Format("2006-01-02")
	reportData["data_geracao_conteudo"] = time.Now().Format("2006-01-02 15:04:05")
	reportData["parametros_usados"] = relatorio.Parametros // Já é string JSON

	// Buscar dados comuns a muitos relatórios
	var todosTalhoes []models.Talhao
	db.Where("user_id = ?", userID).Find(&todosTalhoes)
	var todosItensEstoque []models.EstoqueItem
	db.Where("user_id = ?", userID).Find(&todosItensEstoque)
	var todasTarefas []models.Tarefa
	db.Where("user_id = ? AND data_inicio <= ? AND (data_prevista >= ? OR data_prevista IS NULL)", userID, relatorio.PeriodoFim, relatorio.PeriodoInicio).Find(&todasTarefas) // Ajustado para data_prevista
	var todasTransacoes []models.FinanceiroTransacao
	db.Where("user_id = ? AND data_transacao BETWEEN ? AND ?", userID, relatorio.PeriodoInicio, relatorio.PeriodoFim).Find(&todasTransacoes)
	var todosSistemasIrrigacao []models.SistemaIrrigacao
	db.Where("user_id = ?", userID).Find(&todosSistemasIrrigacao)
	var dadosClimaticosPeriodo []models.DadosClimaticos // Definido aqui para uso no case "clima"
	db.Where("user_id = ? AND data_coleta BETWEEN ? AND ?", userID, relatorio.PeriodoInicio, relatorio.PeriodoFim).Find(&dadosClimaticosPeriodo)

	switch relatorio.Tipo {
	case "geral": // Para o Dashboard Executivo
		// Produção Mensal
		producaoMensalData, err := calcularProducaoMensal(userID, relatorio.PeriodoInicio, relatorio.PeriodoFim)
		if err != nil {
			reportData["erro_calculo_producao_mensal"] = fmt.Sprintf("Falha ao calcular produção mensal: %v", err)
			if processingError == nil {
				processingError = err
			}
		} else {
			reportData["producao_mensal_dashboard"] = producaoMensalData
		}

		// Distribuição de Custos
		// todasTransacoes já está disponível e filtrada pelo período do relatório
		reportData["distribuicao_custos_dashboard"] = calcularDistribuicaoCustos(todasTransacoes)

		// Outros dados gerais podem ser adicionados aqui, como KPIs principais, etc.
		kpisRecentes, _ := gerarKPIsAutomaticos(userID) // Pega alguns KPIs chave
		reportData["kpis_principais_dashboard"] = kpisRecentes

	case "producao":
		// Produção Mensal para o relatório de produção
		producaoMensalData, err := calcularProducaoMensal(userID, relatorio.PeriodoInicio, relatorio.PeriodoFim)
		if err != nil {
			reportData["erro_calculo_producao_mensal"] = fmt.Sprintf("Falha ao calcular produção mensal: %v", err)
			if processingError == nil {
				processingError = err
			}
		} else {
			reportData["producao_mensal_detalhada"] = producaoMensalData
		}

		// Adicionar histórico de produtividade se disponível/relevante
		// Exemplo: Produtividade média dos talhões no período
		var talhoesNoPeriodo []models.Talhao
		db.Where("user_id = ? AND data_colheita BETWEEN ? AND ?", userID, relatorio.PeriodoInicio, relatorio.PeriodoFim).Find(&talhoesNoPeriodo)
		reportData["produtividade_media_talhoes_periodo"] = utils.CalcularProdutividadeMedia(talhoesNoPeriodo)
		reportData["detalhes_talhoes_producao_periodo"] = talhoesNoPeriodo

	case "estoque":
		// Alertas de estoque (itens abaixo do mínimo, perto do vencimento)
		var itensAbaixoMinimo []models.EstoqueItem
		db.Where("user_id = ? AND quantidade < quantidade_minima", userID).Find(&itensAbaixoMinimo)
		reportData["itens_estoque_abaixo_minimo"] = itensAbaixoMinimo

		var itensProximoVencimento []models.EstoqueItem
		dataLimiteVencimento := time.Now().AddDate(0, 0, 30) // Próximos 30 dias
		db.Where("user_id = ? AND data_validade IS NOT NULL AND data_validade BETWEEN ? AND ?", userID, time.Now(), dataLimiteVencimento).Find(&itensProximoVencimento)
		reportData["itens_estoque_proximo_vencimento"] = itensProximoVencimento
		reportData["valor_total_estoque"] = utils.CalcularValorTotalEstoque(todosItensEstoque)
		reportData["sumario_estoque_por_categoria"] = utils.SumarizarEstoquePorCategoria(todosItensEstoque)

	case "financeiro":
		// Distribuição de Custos
		reportData["distribuicao_custos_por_categoria"] = calcularDistribuicaoCustos(todasTransacoes)

		// Buscar transações do período anterior para cálculo de tendências
		periodoAnteriorInicio := relatorio.PeriodoInicio.AddDate(0, -int(relatorio.PeriodoFim.Sub(relatorio.PeriodoInicio).Hours()/(24*30)), 0) // Aproximação de meses
		if relatorio.Periodo == "anual" {
			periodoAnteriorInicio = relatorio.PeriodoInicio.AddDate(-1, 0, 0)
		}

		var transacoesPeriodoAnterior []models.FinanceiroTransacao
		db.Where("user_id = ? AND data_transacao BETWEEN ? AND ?", userID, periodoAnteriorInicio, relatorio.PeriodoInicio.Add(-time.Nanosecond)).Find(&transacoesPeriodoAnterior)

		analyticsFinanceiro := utils.CalculateFinancialAnalytics(todasTransacoes, transacoesPeriodoAnterior, relatorio.PeriodoInicio, relatorio.PeriodoFim)
		reportData["analise_financeira_completa"] = analyticsFinanceiro
		reportData["transacoes_periodo_atual"] = todasTransacoes // Pode ser grande, considerar resumo

	case "tarefas":
		// Tarefas atrasadas
		var tarefasAtrasadas []models.Tarefa
		db.Where("user_id = ? AND status NOT IN (?) AND data_prevista < ?", userID, []string{"Concluído", "Cancelado"}, time.Now()).Find(&tarefasAtrasadas)
		reportData["tarefas_atrasadas"] = tarefasAtrasadas
		reportData["sumario_tarefas_status"] = utils.SumarizarTarefasPorStatus(todasTarefas)
		reportData["sumario_tarefas_categoria"] = utils.SumarizarTarefasPorCategoria(todasTarefas)
		reportData["percentual_conclusao_tarefas"] = utils.CalcularTarefasConcluidas(todasTarefas)

	case "clima":
		// Sumário: temp media, min, max; precipitação total, etc.
		if len(dadosClimaticosPeriodo) > 0 {
			reportData["sumario_climatico_periodo"] = utils.SumarizarDadosClimaticos(dadosClimaticosPeriodo)
		}
		var alertasClimaticosPeriodo []models.AlertaClimatico
		db.Where("user_id = ? AND created_at BETWEEN ? AND ?", userID, relatorio.PeriodoInicio, relatorio.PeriodoFim).Find(&alertasClimaticosPeriodo)
		reportData["alertas_climaticos_emitidos_periodo"] = alertasClimaticosPeriodo

	case "sustentabilidade":
		reportData["indice_sustentabilidade_geral"] = utils.CalcularIndiceSustentabilidade(todosTalhoes, todosSistemasIrrigacao)
		reportData["consumo_medio_agua_ha"] = utils.CalcularConsumoMedioAgua(todosSistemasIrrigacao, todosTalhoes)
		// Detalhes dos fatores do índice de sustentabilidade
		// ... (poderia detalhar cada componente do cálculo de utils.CalcularIndiceSustentabilidade)

	default:
		err := fmt.Errorf("tipo de relatório desconhecido: %s", relatorio.Tipo)
		reportData["erro_processamento"] = err.Error()
		if processingError == nil {
			processingError = err
		}
	}

	conteudoJSON, jsonErr := json.MarshalIndent(reportData, "", "  ")
	if jsonErr != nil {
		fmt.Printf("Erro ao converter dados do relatório para JSON: %v\n", jsonErr)
		conteudoJSON = []byte(fmt.Sprintf(`{"erro_serializacao": "Falha ao gerar conteúdo JSON do relatório: %s"}`, jsonErr.Error()))
		if processingError == nil { // Se o erro foi só na serialização
			processingError = jsonErr
		}
	}

	finalStatus := "Disponível"
	if processingError != nil {
		finalStatus = "Erro"
	}

	updates := map[string]interface{}{
		"status":          finalStatus,
		"conteudo_gerado": json.RawMessage(conteudoJSON),
		"data_conclusao":  time.Now(), // Data de conclusão da geração do conteúdo
		"updated_at":      time.Now(),
	}
	// Não definir caminho_arquivo se o formato for JSON e o conteúdo estiver embutido
	if relatorio.Formato != "JSON" && finalStatus == "Disponível" {
		// Lógica para gerar e salvar arquivo (PDF, Excel) e então definir caminho_arquivo
		// Por ora, como estamos focando em conteúdo JSON:
		// updates["caminho_arquivo"] = "/caminho/para/arquivo_gerado." + strings.ToLower(relatorio.Formato)
	}

	if dbUpdateErr := db.Model(relatorio).Updates(updates).Error; dbUpdateErr != nil {
		fmt.Printf("Erro ao atualizar relatório no banco de dados após geração de conteúdo: %v\n", dbUpdateErr)
	}
}

// GetDashboardStats (simplificado, apenas para mostrar a estrutura, pode ser mais elaborado)
func GetDashboardStats(c *gin.Context) {
	userID := c.GetString("user_id")
	db := database.GetDB()
	// Para o dashboard, você pode querer buscar KPIs recentes ou calcular alguns na hora.
	// Exemplo: buscar os 5 KPIs mais recentes.
	var kpis []models.KPI
	db.Where("user_id = ?", userID).Order("data_calculo DESC").Limit(5).Find(&kpis)

	// Ou calcular alguns dados rápidos:
	var totalTalhoes int64
	db.Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&totalTalhoes)

	var tarefasPendentes int64
	db.Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "Pendente").Count(&tarefasPendentes)

	c.JSON(http.StatusOK, gin.H{
		"kpis_recentes":     kpis,
		"total_talhoes":     totalTalhoes,
		"tarefas_pendentes": tarefasPendentes,
		// ... outros dados rápidos para o dashboard
	})
}

// GetRelatorioEstatisticas (simplificado)
func GetRelatorioEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")
	db := database.GetDB()
	var countPorTipo []struct {
		Tipo  string
		Count int64
	}
	db.Model(&models.Relatorio{}).Select("tipo, count(*) as count").Where("user_id = ?", userID).Group("tipo").Scan(&countPorTipo)

	c.JSON(http.StatusOK, gin.H{"contagem_por_tipo": countPorTipo})
}

// UpdateKPI atualiza um KPI existente
func UpdateKPI(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID, _ := uuid.Parse(userID)
	kpiID := c.Param("id")
	db := database.GetDB()

	var kpi models.KPI
	if err := db.Where("id = ? AND user_id = ?", kpiID, userID).First(&kpi).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "KPI não encontrado"})
		return
	}

	var req KPIRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	if req.DataFim.Before(req.DataInicio) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data de fim deve ser posterior à data de início"})
		return
	}

	valorDec, err := decimal.NewFromString(req.Valor)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valor do KPI inválido"})
		return
	}

	updateMap := map[string]interface{}{
		"nome":        req.Nome,
		"categoria":   req.Categoria,
		"valor":       valorDec,
		"unidade":     req.Unidade,
		"periodo":     req.Periodo,
		"data_inicio": req.DataInicio,
		"data_fim":    req.DataFim,
		"descricao":   req.Descricao,
		"tendencia":   req.Tendencia,
		"updated_at":  time.Now(),
	}

	if req.Meta != nil && *req.Meta != "" {
		m, err := decimal.NewFromString(*req.Meta)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Valor da Meta inválido"})
			return
		}
		updateMap["meta"] = decimal.NewNullDecimal(m)
	} else {
		updateMap["meta"] = decimal.NullDecimal{Valid: false}
	}

	if req.Variacao != nil && *req.Variacao != "" {
		v, err := decimal.NewFromString(*req.Variacao)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Valor da Variação inválido"})
			return
		}
		updateMap["variacao"] = decimal.NewNullDecimal(v)
	} else {
		updateMap["variacao"] = decimal.NullDecimal{Valid: false}
	}

	if err := db.Model(&kpi).Updates(updateMap).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar KPI", "details": err.Error()})
		return
	}
	database.LogActivity(userUUID, "UPDATE", "kpi", &kpi.ID, fmt.Sprintf("KPI '%s' atualizado.", kpi.Nome), c.ClientIP(), c.GetHeader("User-Agent"))

	db.First(&kpi, "id = ?", kpiID) // Re-fetch
	c.JSON(http.StatusOK, gin.H{"message": "KPI atualizado com sucesso", "kpi": kpi})
}

// DeleteKPI exclui um KPI
func DeleteKPI(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID, _ := uuid.Parse(userID)
	kpiID := c.Param("id")
	db := database.GetDB()

	var kpi models.KPI
	if err := db.Where("id = ? AND user_id = ?", kpiID, userID).First(&kpi).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "KPI não encontrado"})
		return
	}

	if err := db.Delete(&kpi).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir KPI", "details": err.Error()})
		return
	}
	database.LogActivity(userUUID, "DELETE", "kpi", &kpi.ID, fmt.Sprintf("KPI '%s' excluído.", kpi.Nome), c.ClientIP(), c.GetHeader("User-Agent"))
	c.JSON(http.StatusOK, gin.H{"message": "KPI excluído com sucesso"})
}
