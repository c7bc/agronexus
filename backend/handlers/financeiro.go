package handlers

import (
	"net/http"
	"strconv"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// GetTransacoesFinanceiras retorna lista de transações financeiras
func GetTransacoesFinanceiras(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	db := database.GetDB()

	// Parâmetros de paginação e filtros
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset := (page - 1) * limit

	tipo := c.Query("tipo")           // receita, despesa
	status := c.Query("status")       // pendente, pago, cancelado
	categoria := c.Query("categoria") // categoria da transação
	dataInicio := c.Query("data_inicio")
	dataFim := c.Query("data_fim")

	// Construir query
	query := db.Model(&models.FinanceiroTransacao{}).Where("user_id = ?", userID)

	if tipo != "" {
		query = query.Where("tipo = ?", tipo)
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}
	if dataInicio != "" {
		query = query.Where("data_vencimento >= ?", dataInicio)
	}
	if dataFim != "" {
		query = query.Where("data_vencimento <= ?", dataFim)
	}

	// Contar total
	var total int64
	query.Count(&total)

	// Buscar transações
	var transacoes []models.FinanceiroTransacao
	result := query.Order("data_vencimento DESC").
		Offset(offset).
		Limit(limit).
		Find(&transacoes)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar transações"})
		return
	}

	// Calcular totais
	totais := calculateTotals(userID, tipo, status, categoria, dataInicio, dataFim)

	c.JSON(http.StatusOK, gin.H{
		"transacoes": transacoes,
		"pagination": gin.H{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": (total + int64(limit) - 1) / int64(limit),
		},
		"totais": totais,
	})
}

// CreateTransacaoFinanceira cria nova transação financeira
func CreateTransacaoFinanceira(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	var transacao models.FinanceiroTransacao
	if err := c.ShouldBindJSON(&transacao); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Validações
	if transacao.Tipo != "receita" && transacao.Tipo != "despesa" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipo deve ser 'receita' ou 'despesa'"})
		return
	}

	if transacao.Valor.LessThanOrEqual(decimal.Zero) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valor deve ser maior que zero"})
		return
	}

	if transacao.Status == "" {
		transacao.Status = "pendente"
	}

	// Definir dados da transação
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID de usuário inválido"})
		return
	}
	transacao.UserID = userUUID

	// Salvar no banco
	db := database.GetDB()
	if err := db.Create(&transacao).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar transação"})
		return
	}

	c.JSON(http.StatusCreated, transacao)
}

// GetTransacaoFinanceira retorna transação específica
func GetTransacaoFinanceira(c *gin.Context) {
	userID := c.GetString("user_id")
	transacaoID := c.Param("id")

	var transacao models.FinanceiroTransacao
	db := database.GetDB()

	result := db.Where("id = ? AND user_id = ?", transacaoID, userID).First(&transacao)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transação não encontrada"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar transação"})
		}
		return
	}

	c.JSON(http.StatusOK, transacao)
}

// UpdateTransacaoFinanceira atualiza transação financeira
func UpdateTransacaoFinanceira(c *gin.Context) {
	userID := c.GetString("user_id")
	transacaoID := c.Param("id")

	var transacao models.FinanceiroTransacao
	db := database.GetDB()

	result := db.Where("id = ? AND user_id = ?", transacaoID, userID).First(&transacao)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transação não encontrada"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar transação"})
		}
		return
	}

	var updates models.FinanceiroTransacao
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Validações
	if updates.Tipo != "" && updates.Tipo != "receita" && updates.Tipo != "despesa" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipo deve ser 'receita' ou 'despesa'"})
		return
	}

	if updates.Valor.LessThanOrEqual(decimal.Zero) && !updates.Valor.IsZero() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valor deve ser maior que zero"})
		return
	}

	// Atualizar campos
	if err := db.Model(&transacao).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar transação"})
		return
	}

	c.JSON(http.StatusOK, transacao)
}

// DeleteTransacaoFinanceira remove transação financeira
func DeleteTransacaoFinanceira(c *gin.Context) {
	userID := c.GetString("user_id")
	transacaoID := c.Param("id")

	db := database.GetDB()
	result := db.Where("id = ? AND user_id = ?", transacaoID, userID).Delete(&models.FinanceiroTransacao{})

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao deletar transação"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Transação não encontrada"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Transação deletada com sucesso"})
}

// GetReceitas retorna todas as receitas
func GetReceitas(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	// Adicionar filtro de tipo receita
	c.Set("tipo_filter", "receita")
	GetTransacoesFinanceiras(c)
}

// GetDespesas retorna todas as despesas
func GetDespesas(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	// Adicionar filtro de tipo despesa
	c.Set("tipo_filter", "despesa")
	GetTransacoesFinanceiras(c)
}

// GetFluxoCaixa retorna fluxo de caixa
func GetFluxoCaixa(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	// Parâmetros de período
	dataInicio := c.DefaultQuery("data_inicio", time.Now().AddDate(0, -3, 0).Format("2006-01-02"))
	dataFim := c.DefaultQuery("data_fim", time.Now().AddDate(0, 3, 0).Format("2006-01-02"))
	agrupamento := c.DefaultQuery("agrupamento", "mensal") // diario, semanal, mensal

	db := database.GetDB()
	var fluxo []gin.H

	switch agrupamento {
	case "diario":
		fluxo = getFluxoCaixaDiario(db, userID, dataInicio, dataFim)
	case "semanal":
		fluxo = getFluxoCaixaSemanal(db, userID, dataInicio, dataFim)
	default:
		fluxo = getFluxoCaixaMensal(db, userID, dataInicio, dataFim)
	}

	// Calcular saldo acumulado
	var saldoAcumulado decimal.Decimal
	for i := range fluxo {
		receitas := fluxo[i]["receitas"].(decimal.Decimal)
		despesas := fluxo[i]["despesas"].(decimal.Decimal)
		saldoPeriodo := receitas.Sub(despesas)
		saldoAcumulado = saldoAcumulado.Add(saldoPeriodo)
		fluxo[i]["saldo_periodo"] = saldoPeriodo
		fluxo[i]["saldo_acumulado"] = saldoAcumulado
	}

	c.JSON(http.StatusOK, gin.H{
		"fluxo_caixa": fluxo,
		"periodo": gin.H{
			"inicio":      dataInicio,
			"fim":         dataFim,
			"agrupamento": agrupamento,
		},
		"saldo_final": saldoAcumulado,
	})
}

// GetBalanco retorna balanço financeiro
func GetBalanco(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	dataInicio := c.DefaultQuery("data_inicio", time.Now().AddDate(-1, 0, 0).Format("2006-01-02"))
	dataFim := c.DefaultQuery("data_fim", time.Now().Format("2006-01-02"))

	db := database.GetDB()

	// Receitas por categoria
	var receitasPorCategoria []struct {
		Categoria string          `json:"categoria"`
		Total     decimal.Decimal `json:"total"`
	}
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Group("categoria").
		Select("categoria, SUM(valor) as total").
		Find(&receitasPorCategoria)

	// Despesas por categoria
	var despesasPorCategoria []struct {
		Categoria string          `json:"categoria"`
		Total     decimal.Decimal `json:"total"`
	}
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", dataInicio, dataFim).
		Group("categoria").
		Select("categoria, SUM(valor) as total").
		Find(&despesasPorCategoria)

	// Totais gerais
	var totalReceitas, totalDespesas decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&totalReceitas)

	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&totalDespesas)

	lucro := totalReceitas.Sub(totalDespesas)

	c.JSON(http.StatusOK, gin.H{
		"periodo": gin.H{
			"inicio": dataInicio,
			"fim":    dataFim,
		},
		"receitas": gin.H{
			"total":         totalReceitas,
			"por_categoria": receitasPorCategoria,
		},
		"despesas": gin.H{
			"total":         totalDespesas,
			"por_categoria": despesasPorCategoria,
		},
		"lucro": lucro,
		"margem_lucro": func() decimal.Decimal {
			if totalReceitas.IsZero() {
				return decimal.Zero
			}
			return lucro.Div(totalReceitas).Mul(decimal.NewFromInt(100))
		}(),
	})
}

// GetMargemLucro retorna análise de margem de lucro
func GetMargemLucro(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	periodo := c.DefaultQuery("periodo", "12") // meses
	meses, _ := strconv.Atoi(periodo)

	db := database.GetDB()
	var evolucao []gin.H

	for i := meses - 1; i >= 0; i-- {
		mes := time.Now().AddDate(0, -i, 0)
		inicioMes := time.Date(mes.Year(), mes.Month(), 1, 0, 0, 0, 0, mes.Location())
		fimMes := inicioMes.AddDate(0, 1, -1)

		var receitas, despesas decimal.Decimal

		db.Model(&models.FinanceiroTransacao{}).
			Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
				userID, "receita", inicioMes, fimMes).
			Select("COALESCE(SUM(valor), 0)").
			Scan(&receitas)

		db.Model(&models.FinanceiroTransacao{}).
			Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
				userID, "despesa", inicioMes, fimMes).
			Select("COALESCE(SUM(valor), 0)").
			Scan(&despesas)

		lucro := receitas.Sub(despesas)
		var margemLucro decimal.Decimal
		if !receitas.IsZero() {
			margemLucro = lucro.Div(receitas).Mul(decimal.NewFromInt(100))
		}

		evolucao = append(evolucao, gin.H{
			"periodo":      inicioMes.Format("2006-01"),
			"receitas":     receitas,
			"despesas":     despesas,
			"lucro":        lucro,
			"margem_lucro": margemLucro,
		})
	}

	// Calcular tendência
	var margemMedia decimal.Decimal
	count := 0
	for _, e := range evolucao {
		if margem := e["margem_lucro"].(decimal.Decimal); !margem.IsZero() {
			margemMedia = margemMedia.Add(margem)
			count++
		}
	}
	if count > 0 {
		margemMedia = margemMedia.Div(decimal.NewFromInt(int64(count)))
	}

	c.JSON(http.StatusOK, gin.H{
		"evolucao":      evolucao,
		"margem_media":  margemMedia,
		"periodo_meses": meses,
	})
}

// CreateOrcamento cria novo orçamento
func CreateOrcamento(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	var orcamento models.Orcamento
	if err := c.ShouldBindJSON(&orcamento); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Validações
	if orcamento.Nome == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nome do orçamento é obrigatório"})
		return
	}

	if orcamento.ValorLimite.LessThanOrEqual(decimal.Zero) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valor limite deve ser maior que zero"})
		return
	}

	// Definir dados do orçamento
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID de usuário inválido"})
		return
	}
	orcamento.UserID = userUUID
	orcamento.Status = "ativo"

	// Salvar no banco
	db := database.GetDB()
	if err := db.Create(&orcamento).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar orçamento"})
		return
	}

	c.JSON(http.StatusCreated, orcamento)
}

// GetOrcamentos retorna lista de orçamentos
func GetOrcamentos(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	db := database.GetDB()
	var orcamentos []models.Orcamento

	result := db.Where("user_id = ?", userID).Order("data_criacao DESC").Find(&orcamentos)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar orçamentos"})
		return
	}

	// Estrutura para retornar orçamentos com dados calculados
	type OrcamentoResponse struct {
		models.Orcamento
		ValorGasto         decimal.Decimal `json:"valor_gasto"`
		PercentualExecucao decimal.Decimal `json:"percentual_execucao"`
	}

	var orcamentosResponse []OrcamentoResponse

	// Calcular execução para cada orçamento
	for _, orcamento := range orcamentos {
		// Buscar gastos no período do orçamento
		var gastosPeriodo decimal.Decimal
		db.Model(&models.FinanceiroTransacao{}).
			Where("user_id = ? AND tipo = ? AND categoria = ? AND data_vencimento BETWEEN ? AND ?",
				userID, "despesa", orcamento.Categoria, orcamento.DataInicio, orcamento.DataFim).
			Select("COALESCE(SUM(valor), 0)").
			Scan(&gastosPeriodo)

		// Calcular percentual de execução
		var percentualExecucao decimal.Decimal
		if !orcamento.ValorLimite.IsZero() {
			percentualExecucao = gastosPeriodo.Div(orcamento.ValorLimite).Mul(decimal.NewFromInt(100))
		}

		// Determinar status baseado na execução
		if percentualExecucao.GreaterThan(decimal.NewFromInt(100)) {
			orcamento.Status = "estourado"
		} else if percentualExecucao.GreaterThan(decimal.NewFromInt(80)) {
			orcamento.Status = "atencao"
		} else {
			orcamento.Status = "normal"
		}

		// Atualizar status no banco
		db.Model(&orcamento).Update("status", orcamento.Status)

		// Criar resposta com informações calculadas
		orcamentoResponse := OrcamentoResponse{
			Orcamento:          orcamento,
			ValorGasto:         gastosPeriodo,
			PercentualExecucao: percentualExecucao,
		}

		orcamentosResponse = append(orcamentosResponse, orcamentoResponse)
	}

	c.JSON(http.StatusOK, orcamentosResponse)
}

// GetAnalyticsFinanceiro retorna análise financeira para dashboard
func GetAnalyticsFinanceiro(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	periodo := c.DefaultQuery("periodo", "30") // dias
	dias, _ := strconv.Atoi(periodo)

	dataInicio := time.Now().AddDate(0, 0, -dias)
	dataFim := time.Now()

	// Buscar receitas do período
	db := database.GetDB()
	var receitas []models.FinanceiroTransacao
	db.Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?",
		userID, "receita", dataInicio, dataFim).Find(&receitas)

	// Buscar despesas do período
	var despesas []models.FinanceiroTransacao
	db.Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?",
		userID, "despesa", dataInicio, dataFim).Find(&despesas)

	// Calcular analytics com os dados corretos
	analytics := utils.CalculateFinancialAnalytics(receitas, despesas, dataInicio, dataFim)

	c.JSON(http.StatusOK, analytics)
}

// Helper functions

func calculateTotals(userID, tipo, status, categoria, dataInicio, dataFim string) gin.H {
	db := database.GetDB()

	query := db.Model(&models.FinanceiroTransacao{}).Where("user_id = ?", userID)

	if tipo != "" {
		query = query.Where("tipo = ?", tipo)
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}
	if dataInicio != "" {
		query = query.Where("data_vencimento >= ?", dataInicio)
	}
	if dataFim != "" {
		query = query.Where("data_vencimento <= ?", dataFim)
	}

	var total decimal.Decimal
	query.Select("COALESCE(SUM(valor), 0)").Scan(&total)

	// Totais por tipo
	var totalReceitas, totalDespesas decimal.Decimal
	baseQuery := db.Model(&models.FinanceiroTransacao{}).Where("user_id = ?", userID)

	if status != "" {
		baseQuery = baseQuery.Where("status = ?", status)
	}
	if categoria != "" {
		baseQuery = baseQuery.Where("categoria = ?", categoria)
	}
	if dataInicio != "" {
		baseQuery = baseQuery.Where("data_vencimento >= ?", dataInicio)
	}
	if dataFim != "" {
		baseQuery = baseQuery.Where("data_vencimento <= ?", dataFim)
	}

	baseQuery.Where("tipo = ?", "receita").Select("COALESCE(SUM(valor), 0)").Scan(&totalReceitas)
	baseQuery.Where("tipo = ?", "despesa").Select("COALESCE(SUM(valor), 0)").Scan(&totalDespesas)

	saldo := totalReceitas.Sub(totalDespesas)

	return gin.H{
		"total":          total,
		"total_receitas": totalReceitas,
		"total_despesas": totalDespesas,
		"saldo":          saldo,
	}
}

func getFluxoCaixaDiario(db *gorm.DB, userID, dataInicio, dataFim string) []gin.H {
	var resultado []gin.H

	rows, err := db.Raw(`
        SELECT 
            DATE(data_vencimento) as data,
            COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END), 0) as receitas,
            COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END), 0) as despesas
        FROM financeiro_transacoes 
        WHERE user_id = ? AND data_vencimento BETWEEN ? AND ?
        GROUP BY DATE(data_vencimento)
        ORDER BY data
    `, userID, dataInicio, dataFim).Rows()

	if err != nil {
		return resultado
	}
	defer rows.Close()

	for rows.Next() {
		var data string
		var receitas, despesas decimal.Decimal
		rows.Scan(&data, &receitas, &despesas)

		resultado = append(resultado, gin.H{
			"periodo":  data,
			"receitas": receitas,
			"despesas": despesas,
		})
	}

	return resultado
}

func getFluxoCaixaSemanal(db *gorm.DB, userID, dataInicio, dataFim string) []gin.H {
	var resultado []gin.H

	rows, err := db.Raw(`
        SELECT 
            CONCAT(YEAR(data_vencimento), '-W', LPAD(WEEK(data_vencimento), 2, '0')) as semana,
            COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END), 0) as receitas,
            COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END), 0) as despesas
        FROM financeiro_transacoes 
        WHERE user_id = ? AND data_vencimento BETWEEN ? AND ?
        GROUP BY YEAR(data_vencimento), WEEK(data_vencimento)
        ORDER BY semana
    `, userID, dataInicio, dataFim).Rows()

	if err != nil {
		return resultado
	}
	defer rows.Close()

	for rows.Next() {
		var semana string
		var receitas, despesas decimal.Decimal
		rows.Scan(&semana, &receitas, &despesas)

		resultado = append(resultado, gin.H{
			"periodo":  semana,
			"receitas": receitas,
			"despesas": despesas,
		})
	}

	return resultado
}

func getFluxoCaixaMensal(db *gorm.DB, userID, dataInicio, dataFim string) []gin.H {
	var resultado []gin.H

	rows, err := db.Raw(`
        SELECT 
            CONCAT(YEAR(data_vencimento), '-', LPAD(MONTH(data_vencimento), 2, '0')) as mes,
            COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END), 0) as receitas,
            COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END), 0) as despesas
        FROM financeiro_transacoes 
        WHERE user_id = ? AND data_vencimento BETWEEN ? AND ?
        GROUP BY YEAR(data_vencimento), MONTH(data_vencimento)
        ORDER BY mes
    `, userID, dataInicio, dataFim).Rows()

	if err != nil {
		return resultado
	}
	defer rows.Close()

	for rows.Next() {
		var mes string
		var receitas, despesas decimal.Decimal
		rows.Scan(&mes, &receitas, &despesas)

		resultado = append(resultado, gin.H{
			"periodo":  mes,
			"receitas": receitas,
			"despesas": despesas,
		})
	}

	return resultado
}
