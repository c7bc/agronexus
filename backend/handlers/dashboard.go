package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
)

// GetDashboardData retorna dados completos do dashboard
func GetDashboardData(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User ID não encontrado"})
		return
	}

	// Período para análise (últimos 30 dias por padrão)
	dias := 30
	if d := c.Query("dias"); d != "" {
		if parsed, err := strconv.Atoi(d); err == nil && parsed > 0 {
			dias = parsed
		}
	}

	dataInicio := time.Now().AddDate(0, 0, -dias)
	dataFim := time.Now()

	// Buscar estatísticas gerais
	stats := getDashboardStats(userID, dataInicio, dataFim)

	// Buscar dados do clima atual
	weatherData := getCurrentWeatherSummary(userID)

	// Buscar tarefas pendentes e próximas
	tarefas := getTasksSummary(userID)

	// Buscar alertas ativos
	alertas := getActiveAlerts(userID)

	// Buscar indicadores financeiros
	financeiro := getFinancialSummary(userID, dataInicio, dataFim)

	// Buscar produtividade recente
	produtividade := getProductivitySummary(userID, dataInicio, dataFim)

	// Buscar status do estoque
	estoque := getInventorySummary(userID)

	c.JSON(http.StatusOK, gin.H{
		"periodo": gin.H{
			"inicio": dataInicio.Format("2006-01-02"),
			"fim":    dataFim.Format("2006-01-02"),
			"dias":   dias,
		},
		"estatisticas":       stats,
		"clima":              weatherData,
		"tarefas":            tarefas,
		"alertas":            alertas,
		"financeiro":         financeiro,
		"produtividade":      produtividade,
		"estoque":            estoque,
		"ultima_atualizacao": time.Now().Unix(),
	})
}

// getDashboardStats retorna estatísticas gerais do dashboard
func getDashboardStats(userID string, dataInicio, dataFim time.Time) gin.H {
	db := database.GetDB()

	// Contar talhões ativos
	var totalTalhoes int64
	db.Model(&models.Talhao{}).Where("user_id = ? AND ativo = ?", userID, true).Count(&totalTalhoes)

	// Área total cultivada
	var areaTotal decimal.Decimal
	db.Model(&models.Talhao{}).
		Where("user_id = ? AND ativo = ?", userID, true).
		Select("COALESCE(SUM(area), 0)").
		Scan(&areaTotal)

	// Tarefas pendentes
	var tarefasPendentes int64
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND status IN (?, ?)", userID, "pendente", "em_andamento").
		Count(&tarefasPendentes)

	// Itens de estoque com baixo estoque
	var itensEstoqueBaixo int64
	db.Raw(`
		SELECT COUNT(*) FROM estoque_itens ei
		WHERE ei.user_id = ? AND ei.quantidade_atual <= ei.estoque_minimo
	`, userID).Scan(&itensEstoqueBaixo)

	// Receita do período
	var receitaPeriodo decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitaPeriodo)

	// Despesa do período
	var despesaPeriodo decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&despesaPeriodo)

	lucro := receitaPeriodo.Sub(despesaPeriodo)

	// Progresso da safra atual
	progressoSafra := getHarvestProgress(userID)

	return gin.H{
		"talhoes": gin.H{
			"total":      totalTalhoes,
			"area_total": areaTotal,
		},
		"tarefas": gin.H{
			"pendentes": tarefasPendentes,
		},
		"estoque": gin.H{
			"itens_baixo_estoque": itensEstoqueBaixo,
		},
		"financeiro": gin.H{
			"receita": receitaPeriodo,
			"despesa": despesaPeriodo,
			"lucro":   lucro,
		},
		"safra": progressoSafra,
	}
}

// getCurrentWeatherSummary retorna resumo do clima atual
func getCurrentWeatherSummary(userID string) gin.H {
	db := database.GetDB()

	// Buscar dados climáticos mais recentes
	var dadosClima models.DadosClimaticos
	result := db.Where("user_id = ?", userID).
		Order("data_coleta DESC").
		First(&dadosClima)

	if result.Error != nil {
		return gin.H{
			"disponivel": false,
			"erro":       "Dados climáticos não encontrados",
		}
	}

	// Calculate irrigation recommendations using actual method name
	// For now, use a simplified approach until we have the full integration
	recomendacoes := []string{"Irrigar talhões com umidade abaixo de 40%", "Monitorar previsão de chuva"}

	return gin.H{
		"disponivel": true,
		"atual": gin.H{
			"temperatura":         dadosClima.Temperatura,
			"umidade":             dadosClima.Umidade,
			"precipitacao":        dadosClima.Precipitacao,
			"velocidade_vento":    dadosClima.VelocidadeVento,
			"data_ultima_leitura": dadosClima.DataColeta.Format("2006-01-02 15:04:05"),
		},
		"recomendacoes": recomendacoes,
		"alertas":       getWeatherAlerts(dadosClima),
	}
}

// getTasksSummary retorna resumo das tarefas
func getTasksSummary(userID string) gin.H {
	db := database.GetDB()

	// Tarefas de hoje
	hoje := time.Now().Format("2006-01-02")
	var tarefasHoje int64
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND DATE(data_inicio) = ? AND status != ?",
			userID, hoje, "concluida").
		Count(&tarefasHoje)

	// Tarefas atrasadas
	var tarefasAtrasadas int64
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND data_fim < ? AND status != ?",
			userID, time.Now(), "concluida").
		Count(&tarefasAtrasadas)

	// Próximas tarefas (próximos 7 dias)
	proximaSemana := time.Now().AddDate(0, 0, 7)
	var proximasTarefas []models.Tarefa
	db.Where("user_id = ? AND data_inicio BETWEEN ? AND ? AND status = ?",
		userID, time.Now(), proximaSemana, "pendente").
		Order("data_inicio ASC").
		Limit(5).
		Find(&proximasTarefas)

	// Tarefas por prioridade
	var tarefasPrioridade map[string]int64 = make(map[string]int64)
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND status != ?", userID, "concluida").
		Group("prioridade").
		Select("prioridade, count(*) as total").
		Scan(&tarefasPrioridade)

	return gin.H{
		"hoje":           tarefasHoje,
		"atrasadas":      tarefasAtrasadas,
		"proximas":       proximasTarefas,
		"por_prioridade": tarefasPrioridade,
	}
}

// getActiveAlerts retorna alertas ativos
func getActiveAlerts(userID string) []gin.H {
	db := database.GetDB()
	var alertas []gin.H

	// Alertas de estoque baixo
	var itensEstoqueBaixo []models.EstoqueItem
	db.Where("user_id = ? AND quantidade_atual <= estoque_minimo", userID).
		Find(&itensEstoqueBaixo)

	for _, item := range itensEstoqueBaixo {
		alertas = append(alertas, gin.H{
			"tipo":       "estoque",
			"prioridade": "alta",
			"titulo":     "Estoque Baixo",
			"mensagem":   fmt.Sprintf("Item '%s' está com estoque baixo (%s unidades)", item.Nome, item.Quantidade.String()),
			"data":       time.Now(),
			"item_id":    item.ID,
		})
	}

	// Alertas de tarefas atrasadas
	var tarefasAtrasadas []models.Tarefa
	db.Where("user_id = ? AND data_fim < ? AND status != ?",
		userID, time.Now(), "concluida").
		Find(&tarefasAtrasadas)

	for _, tarefa := range tarefasAtrasadas {
		alertas = append(alertas, gin.H{
			"tipo":       "tarefa",
			"prioridade": "media",
			"titulo":     "Tarefa Atrasada",
			"mensagem":   fmt.Sprintf("Tarefa '%s' está atrasada", tarefa.Titulo),
			"data":       tarefa.DataFim,
			"tarefa_id":  tarefa.ID,
		})
	}

	// Alertas climáticos
	weatherAlerts := getWeatherAlertsFromDatabase(userID)
	alertas = append(alertas, weatherAlerts...)

	// Alertas financeiros
	financialAlerts := getFinancialAlerts(userID)
	alertas = append(alertas, financialAlerts...)

	return alertas
}

// getFinancialSummary retorna resumo financeiro
func getFinancialSummary(userID string, dataInicio, dataFim time.Time) gin.H {
	db := database.GetDB()

	// Receitas do período
	var receitas decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitas)

	// Despesas do período
	var despesas decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&despesas)

	// Contas a receber
	var contasReceber decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND status = ? AND data_vencimento >= ?",
			userID, "receita", "pendente", time.Now()).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&contasReceber)

	// Contas a pagar
	var contasPagar decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND status = ? AND data_vencimento >= ?",
			userID, "despesa", "pendente", time.Now()).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&contasPagar)

	// Fluxo de caixa projetado
	fluxoCaixa := contasReceber.Sub(contasPagar)
	lucro := receitas.Sub(despesas)

	// Margem de lucro
	var margemLucro decimal.Decimal
	if !receitas.IsZero() {
		margemLucro = lucro.Div(receitas).Mul(decimal.NewFromInt(100))
	}

	// Evolução mensal
	evolucaoMensal := getMonthlyFinancialEvolution(userID, 6)

	return gin.H{
		"receitas":        receitas,
		"despesas":        despesas,
		"lucro":           lucro,
		"margem_lucro":    margemLucro,
		"contas_receber":  contasReceber,
		"contas_pagar":    contasPagar,
		"fluxo_caixa":     fluxoCaixa,
		"evolucao_mensal": evolucaoMensal,
	}
}

// getProductivitySummary retorna resumo de produtividade
func getProductivitySummary(userID string, dataInicio, dataFim time.Time) gin.H {
	db := database.GetDB()

	// Calcular produtividade média por talhão
	var produtividades []struct {
		TalhaoID      uint            `json:"talhao_id"`
		TalhaoNome    string          `json:"talhao_nome"`
		Cultura       string          `json:"cultura"`
		Area          decimal.Decimal `json:"area"`
		Producao      decimal.Decimal `json:"producao"`
		Produtividade decimal.Decimal `json:"produtividade"`
	}

	db.Raw(`
		SELECT 
			t.id as talhao_id,
			t.nome as talhao_nome,
			t.cultura,
			t.area,
			COALESCE(SUM(mh.quantidade_colhida), 0) as producao,
			CASE WHEN t.area > 0 THEN COALESCE(SUM(mh.quantidade_colhida), 0) / t.area ELSE 0 END as produtividade
		FROM talhaos t
		LEFT JOIN movimentacao_historicos mh ON t.id = mh.talhao_id 
			AND mh.tipo_movimentacao = 'colheita'
			AND mh.data_movimentacao BETWEEN ? AND ?
		WHERE t.user_id = ? AND t.ativo = true
		GROUP BY t.id, t.nome, t.cultura, t.area
		ORDER BY produtividade DESC
	`, dataInicio, dataFim, userID).Scan(&produtividades)

	// Calcular médias gerais
	var producaoTotal, areaTotal, produtividadeMedia decimal.Decimal
	for _, p := range produtividades {
		producaoTotal = producaoTotal.Add(p.Producao)
		areaTotal = areaTotal.Add(p.Area)
	}

	if !areaTotal.IsZero() {
		produtividadeMedia = producaoTotal.Div(areaTotal)
	}

	// Comparar com período anterior
	comparacao := getProductivityComparison(userID, dataInicio, dataFim)

	return gin.H{
		"producao_total":      producaoTotal,
		"area_total":          areaTotal,
		"produtividade_media": produtividadeMedia,
		"por_talhao":          produtividades,
		"comparacao":          comparacao,
	}
}

// getInventorySummary retorna resumo do estoque
func getInventorySummary(userID string) gin.H {
	db := database.GetDB()

	// Total de itens
	var totalItens int64
	db.Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&totalItens)

	// Valor total do estoque
	var valorTotal decimal.Decimal
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(quantidade_atual * preco_unitario), 0)").
		Scan(&valorTotal)

	// Itens com estoque baixo
	var itensBaixoEstoque int64
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade_atual <= estoque_minimo", userID).
		Count(&itensBaixoEstoque)

	// Itens sem movimentação (últimos 30 dias)
	var itensSemMovimentacao int64
	db.Raw(`
		SELECT COUNT(*)
		FROM estoque_itens ei
		WHERE ei.user_id = ? 
		AND ei.id NOT IN (
			SELECT DISTINCT item_id 
			FROM movimentacao_estoques 
			WHERE data_movimentacao >= ?
		)
	`, userID, time.Now().AddDate(0, 0, -30)).Scan(&itensSemMovimentacao)

	// Categorias mais utilizadas
	var categorias []struct {
		Categoria string `json:"categoria"`
		Total     int64  `json:"total"`
	}
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Group("categoria").
		Select("categoria, count(*) as total").
		Order("total DESC").
		Limit(5).
		Find(&categorias)

	return gin.H{
		"total_itens":            totalItens,
		"valor_total":            valorTotal,
		"itens_baixo_estoque":    itensBaixoEstoque,
		"itens_sem_movimentacao": itensSemMovimentacao,
		"categorias_principais":  categorias,
	}
}

// Helper functions

func getHarvestProgress(userID string) gin.H {
	db := database.GetDB()

	// Buscar talhões com cultura em fase de colheita
	var talhoesColheita []struct {
		ID          uint            `json:"id"`
		Nome        string          `json:"nome"`
		Cultura     string          `json:"cultura"`
		Area        decimal.Decimal `json:"area"`
		AreaColhida decimal.Decimal `json:"area_colhida"`
		Progresso   decimal.Decimal `json:"progresso"`
	}

	db.Raw(`
		SELECT 
			t.id,
			t.nome,
			t.cultura,
			t.area,
			COALESCE(SUM(mh.area_trabalhada), 0) as area_colhida,
			CASE WHEN t.area > 0 THEN (COALESCE(SUM(mh.area_trabalhada), 0) / t.area) * 100 ELSE 0 END as progresso
		FROM talhaos t
		LEFT JOIN movimentacao_historicos mh ON t.id = mh.talhao_id 
			AND mh.tipo_movimentacao = 'colheita'
			AND mh.data_movimentacao >= ?
		WHERE t.user_id = ? AND t.ativo = true AND t.status IN ('plantado', 'colheita')
		GROUP BY t.id, t.nome, t.cultura, t.area
		ORDER BY progresso DESC
	`, time.Now().AddDate(0, -6, 0), userID).Scan(&talhoesColheita)

	// Calcular progresso geral
	var areaTotal, areaColhidaTotal decimal.Decimal
	for _, t := range talhoesColheita {
		areaTotal = areaTotal.Add(t.Area)
		areaColhidaTotal = areaColhidaTotal.Add(t.AreaColhida)
	}

	var progressoGeral decimal.Decimal
	if !areaTotal.IsZero() {
		progressoGeral = areaColhidaTotal.Div(areaTotal).Mul(decimal.NewFromInt(100))
	}

	return gin.H{
		"progresso_geral": progressoGeral,
		"area_total":      areaTotal,
		"area_colhida":    areaColhidaTotal,
		"talhoes":         talhoesColheita,
	}
}

func getWeatherAlerts(dadosClima models.DadosClimaticos) []gin.H {
	var alertas []gin.H

	// Alerta de temperatura extrema
	if dadosClima.Temperatura.GreaterThan(decimal.NewFromInt(35)) {
		alertas = append(alertas, gin.H{
			"tipo":     "temperatura_alta",
			"mensagem": "Temperatura muito alta pode afetar as culturas",
			"valor":    dadosClima.Temperatura,
		})
	}

	if dadosClima.Temperatura.LessThan(decimal.NewFromInt(5)) {
		alertas = append(alertas, gin.H{
			"tipo":     "temperatura_baixa",
			"mensagem": "Risco de geada nas culturas",
			"valor":    dadosClima.Temperatura,
		})
	}

	// Alerta de umidade baixa
	if dadosClima.Umidade.LessThan(decimal.NewFromInt(30)) {
		alertas = append(alertas, gin.H{
			"tipo":     "umidade_baixa",
			"mensagem": "Umidade baixa - considere irrigação",
			"valor":    dadosClima.Umidade,
		})
	}

	// Alerta de vento forte
	if dadosClima.VelocidadeVento.GreaterThan(decimal.NewFromInt(50)) {
		alertas = append(alertas, gin.H{
			"tipo":     "vento_forte",
			"mensagem": "Ventos fortes podem danificar as culturas",
			"valor":    dadosClima.VelocidadeVento,
		})
	}

	return alertas
}

func getWeatherAlertsFromDatabase(_ string) []gin.H {
	// Esta função buscaria alertas climáticos armazenados no banco
	// Por enquanto retorna vazio, mas pode ser implementada
	return []gin.H{}
}

func getFinancialAlerts(userID string) []gin.H {
	db := database.GetDB()
	var alertas []gin.H

	// Contas vencidas
	var contasVencidas []models.FinanceiroTransacao
	db.Where("user_id = ? AND status = ? AND data_vencimento < ?",
		userID, "pendente", time.Now()).
		Find(&contasVencidas)

	for _, conta := range contasVencidas {
		alertas = append(alertas, gin.H{
			"tipo":         "financeiro",
			"prioridade":   "alta",
			"titulo":       "Conta Vencida",
			"mensagem":     fmt.Sprintf("Conta '%s' venceu em %s", conta.Descricao, conta.DataVencimento.Format("02/01/2006")),
			"data":         conta.DataVencimento,
			"transacao_id": conta.ID,
		})
	}

	return alertas
}

func getMonthlyFinancialEvolution(userID string, meses int) []gin.H {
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

		evolucao = append(evolucao, gin.H{
			"mes":      fmt.Sprintf("%04d-%02d", mes.Year(), mes.Month()),
			"receitas": receitas,
			"despesas": despesas,
			"lucro":    lucro,
		})
	}

	return evolucao
}

func getProductivityComparison(userID string, dataInicio, dataFim time.Time) gin.H {
	// Período anterior (mesmo número de dias)
	dias := int(dataFim.Sub(dataInicio).Hours() / 24)
	dataInicioAnterior := dataInicio.AddDate(0, 0, -dias)
	dataFimAnterior := dataInicio

	db := database.GetDB()

	// Produção período atual
	var producaoAtual decimal.Decimal
	db.Raw(`
		SELECT COALESCE(SUM(mh.quantidade_colhida), 0)
		FROM movimentacao_historicos mh
		JOIN talhaos t ON mh.talhao_id = t.id
		WHERE t.user_id = ? AND mh.tipo_movimentacao = 'colheita'
		AND mh.data_movimentacao BETWEEN ? AND ?
	`, userID, dataInicio, dataFim).Scan(&producaoAtual)

	// Produção período anterior
	var producaoAnterior decimal.Decimal
	db.Raw(`
		SELECT COALESCE(SUM(mh.quantidade_colhida), 0)
		FROM movimentacao_historicos mh
		JOIN talhaos t ON mh.talhao_id = t.id
		WHERE t.user_id = ? AND mh.tipo_movimentacao = 'colheita'
		AND mh.data_movimentacao BETWEEN ? AND ?
	`, userID, dataInicioAnterior, dataFimAnterior).Scan(&producaoAnterior)

	// Calcular variação
	var variacao decimal.Decimal
	if !producaoAnterior.IsZero() {
		variacao = producaoAtual.Sub(producaoAnterior).Div(producaoAnterior).Mul(decimal.NewFromInt(100))
	}

	return gin.H{
		"periodo_atual":    producaoAtual,
		"periodo_anterior": producaoAnterior,
		"variacao_percent": variacao,
		"tendencia":        utils.CalculateTrend(producaoAnterior, producaoAtual),
	}
}
