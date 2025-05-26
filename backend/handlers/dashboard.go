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
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade <= quantidade_min", userID). // Corrigido para usar os nomes de coluna corretos
		Count(&itensEstoqueBaixo)

	// Total de itens em estoque
	var totalItensEstoque int64
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Count(&totalItensEstoque)

	// Receita do período
	var receitaPeriodo decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?", // Usando data_transacao
			userID, "Receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitaPeriodo)

	// Despesa do período
	var despesaPeriodo decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?", // Usando data_transacao
			userID, "Despesa", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&despesaPeriodo)

	lucro := receitaPeriodo.Sub(despesaPeriodo)

	// Progresso da safra atual
	progressoSafra := getHarvestProgress(userID) // Assumindo que esta função busca dados da safra atual

	return gin.H{
		"talhoes": gin.H{
			"total":      totalTalhoes,
			"area_total": areaTotal,
		},
		"tarefas": gin.H{
			"pendentes": tarefasPendentes,
		},
		"estoque": gin.H{
			"total_itens":         totalItensEstoque, // Adicionado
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
		// Tentar buscar do serviço de clima como fallback ou se não houver dados locais
		// weatherService := services.NewWeatherService(os.Getenv("OPENWEATHERMAP_API_KEY"), db)
		// weatherInfo, errService := weatherService.GetCurrentWeather(userID, -12.5464, -55.7153) // Coordenadas de exemplo
		// if errService == nil && weatherInfo != nil {
		// 	return gin.H{
		// 		"disponivel": true,
		// 		"atual": gin.H{
		// 			"temperatura":         weatherInfo.Temperatura,
		// 			"umidade":             weatherInfo.Umidade,
		// 			"precipitacao":        weatherInfo.Precipitacao, // Pode não estar disponível diretamente
		// 			"velocidade_vento":    weatherInfo.VelocidadeVento,
		// 			"descricao":           weatherInfo.Descricao,
		// 			"data_ultima_leitura": time.Now().Format("2006-01-02 15:04:05"),
		// 		},
		// 		"recomendacoes": []string{"Verificar necessidade de irrigação com base na umidade do solo."},
		// 		"alertas":       getWeatherAlerts(models.DadosClimaticos{Temperatura: weatherInfo.Temperatura, Umidade: weatherInfo.Umidade, VelocidadeVento: weatherInfo.VelocidadeVento}),
		// 	}
		// }
		return gin.H{
			"disponivel": false,
			"erro":       "Dados climáticos não encontrados localmente",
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
	hojeInicio := time.Now().Truncate(24 * time.Hour)
	hojeFim := hojeInicio.Add(24*time.Hour - time.Nanosecond)
	var tarefasHoje int64
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND data_inicio BETWEEN ? AND ? AND status NOT IN (?, ?)",
			userID, hojeInicio, hojeFim, "Concluído", "Concluída", "Cancelado", "Cancelada").
		Count(&tarefasHoje)

	// Tarefas atrasadas
	var tarefasAtrasadas int64
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND data_conclusao_prev < ? AND status NOT IN (?, ?, ?, ?)",
			userID, time.Now(), "Concluído", "Concluída", "Cancelado", "Cancelada").
		Count(&tarefasAtrasadas)

	// Próximas tarefas (próximos 7 dias)
	amanha := time.Now().AddDate(0, 0, 1).Truncate(24 * time.Hour)
	proximaSemana := amanha.AddDate(0, 0, 7)
	var proximasTarefas []models.Tarefa
	db.Where("user_id = ? AND data_inicio BETWEEN ? AND ? AND status IN (?, ?)",
		userID, amanha, proximaSemana, "Pendente", "Em Andamento").
		Order("data_inicio ASC").
		Limit(5).
		Find(&proximasTarefas)

	// Tarefas por prioridade (ativas)
	type PrioridadeCount struct {
		Prioridade string `json:"prioridade"`
		Total      int64  `json:"total"`
	}
	var tarefasPrioridade []PrioridadeCount
	db.Model(&models.Tarefa{}).
		Where("user_id = ? AND status NOT IN (?, ?, ?, ?)", userID, "Concluído", "Concluída", "Cancelado", "Cancelada").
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
	db.Where("user_id = ? AND quantidade <= quantidade_min", userID). // Corrigido
										Find(&itensEstoqueBaixo)

	for _, item := range itensEstoqueBaixo {
		alertas = append(alertas, gin.H{
			"tipo":       "estoque",
			"prioridade": "alta",
			"titulo":     "Estoque Baixo",
			"mensagem":   fmt.Sprintf("Item '%s' está com estoque baixo (%s unidades de %s)", item.Nome, item.Quantidade.String(), item.QuantidadeMin.String()),
			"data":       time.Now(),
			"item_id":    item.ID,
		})
	}

	// Alertas de tarefas atrasadas
	var tarefasAtrasadas []models.Tarefa
	db.Where("user_id = ? AND data_conclusao_prev < ? AND status NOT IN (?, ?, ?, ?)",
		userID, time.Now(), "Concluído", "Concluída", "Cancelado", "Cancelada").
		Find(&tarefasAtrasadas)

	for _, tarefa := range tarefasAtrasadas {
		alertas = append(alertas, gin.H{
			"tipo":       "tarefa",
			"prioridade": tarefa.Prioridade, // Usar prioridade da tarefa
			"titulo":     "Tarefa Atrasada",
			"mensagem":   fmt.Sprintf("Tarefa '%s' está atrasada", tarefa.Titulo),
			"data":       tarefa.DataConclusaoPrev,
			"tarefa_id":  tarefa.ID,
		})
	}

	// Alertas climáticos (do banco de dados de alertas)
	weatherAlertsDB := getWeatherAlertsFromDatabase(userID)
	alertas = append(alertas, weatherAlertsDB...)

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
		Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?",
			userID, "Receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitas)

	// Despesas do período
	var despesas decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?",
			userID, "Despesa", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&despesas)

	// Contas a receber (vencendo no futuro)
	var contasReceber decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND status = ? AND data_vencimento >= ?",
			userID, "Receita", "Pendente", time.Now().Truncate(24*time.Hour)).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&contasReceber)

	// Contas a pagar (vencendo no futuro)
	var contasPagar decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND status = ? AND data_vencimento >= ?",
			userID, "Despesa", "Pendente", time.Now().Truncate(24*time.Hour)).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&contasPagar)

	fluxoCaixaProjetado := contasReceber.Sub(contasPagar)
	lucroPeriodo := receitas.Sub(despesas)

	// Margem de lucro
	var margemLucro decimal.Decimal
	if !receitas.IsZero() {
		margemLucro = lucroPeriodo.Div(receitas).Mul(decimal.NewFromInt(100)).RoundBank(2)
	}

	// Evolução mensal (últimos 6 meses)
	evolucaoMensal := getMonthlyFinancialEvolution(userID, 6)

	// Gastos por categoria no período
	type GastoCategoria struct {
		Categoria string          `json:"categoria"`
		Total     decimal.Decimal `json:"total"`
	}
	var gastosPorCategoria []GastoCategoria
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?", userID, "Despesa", dataInicio, dataFim).
		Group("categoria"). // Supondo que FinanceiroTransacao tem um campo 'Categoria'
		Select("categoria, SUM(valor) as total").
		Order("total DESC").
		Scan(&gastosPorCategoria)
	if gastosPorCategoria == nil { // Evitar nulo no JSON
		gastosPorCategoria = []GastoCategoria{}
	}

	return gin.H{
		"receitas_periodo":      receitas,
		"despesas_periodo":      despesas,
		"lucro_periodo":         lucroPeriodo,
		"margem_lucro_periodo":  margemLucro,
		"contas_receber_futuro": contasReceber,
		"contas_pagar_futuro":   contasPagar,
		"fluxo_caixa_projetado": fluxoCaixaProjetado,
		"evolucao_mensal":       evolucaoMensal,
		"gastos_por_categoria":  gastosPorCategoria, // Adicionado
	}
}

// getProductivitySummary retorna resumo de produtividade
func getProductivitySummary(userID string, dataInicio, dataFim time.Time) gin.H {
	db := database.GetDB()

	// Calcular produtividade média por talhão no período
	var produtividadesPeriodo []struct {
		TalhaoID      string          `json:"talhao_id"` // Alterado para string se for UUID
		TalhaoNome    string          `json:"talhao_nome"`
		Cultura       string          `json:"cultura"`
		Area          decimal.Decimal `json:"area"`
		Producao      decimal.Decimal `json:"producao"`      // Produção total do talhão no período
		Produtividade decimal.Decimal `json:"produtividade"` // ton/ha ou similar
	}

	// Esta query assume que 'models.Colheita' ou similar existe e está ligada a 'models.Talhao'
	// e tem 'quantidade_colhida' e 'data_colheita'.
	// Se a produção é registrada de outra forma (ex: em MovimentacaoHistorico), ajuste a query.
	// Exemplo com MovimentacaoHistorico (como no código original):
	db.Raw(`
        SELECT 
            t.id as talhao_id,
            t.nome as talhao_nome,
            t.cultura,
            t.area,
            COALESCE(SUM(mh.quantidade_colhida), 0) as producao,
            CASE WHEN t.area > 0 THEN COALESCE(SUM(mh.quantidade_colhida), 0) / t.area ELSE 0 END as produtividade
        FROM talhoes t
        LEFT JOIN movimentacao_historicos mh ON t.id = mh.talhao_id 
            AND mh.tipo_movimentacao = 'colheita'
            AND mh.data_movimentacao BETWEEN ? AND ?
        WHERE t.user_id = ? AND t.ativo = true
        GROUP BY t.id, t.nome, t.cultura, t.area
        ORDER BY produtividade DESC
    `, dataInicio, dataFim, userID).Scan(&produtividadesPeriodo)
	if produtividadesPeriodo == nil {
		produtividadesPeriodo = []struct {
			TalhaoID      string          `json:"talhao_id"`
			TalhaoNome    string          `json:"talhao_nome"`
			Cultura       string          `json:"cultura"`
			Area          decimal.Decimal `json:"area"`
			Producao      decimal.Decimal `json:"producao"`
			Produtividade decimal.Decimal `json:"produtividade"`
		}{}
	}

	// Calcular médias gerais do período
	var producaoTotalPeriodo, areaColhidaPeriodo, produtividadeMediaPeriodo decimal.Decimal
	for _, p := range produtividadesPeriodo {
		producaoTotalPeriodo = producaoTotalPeriodo.Add(p.Producao)
		if p.Producao.GreaterThan(decimal.Zero) { // Considerar área apenas se houve produção nela
			areaColhidaPeriodo = areaColhidaPeriodo.Add(p.Area)
		}
	}

	if !areaColhidaPeriodo.IsZero() {
		produtividadeMediaPeriodo = producaoTotalPeriodo.Div(areaColhidaPeriodo).RoundBank(2)
	}

	// Comparar com período anterior
	comparacao := getProductivityComparison(userID, dataInicio, dataFim)

	// Evolução da produção mensal (últimos 6 meses)
	evolucaoProducaoMensal := getMonthlyProductionEvolution(userID, 6)

	return gin.H{
		"producao_total_periodo":      producaoTotalPeriodo,
		"area_colhida_periodo":        areaColhidaPeriodo, // Área que efetivamente produziu no período
		"produtividade_media_periodo": produtividadeMediaPeriodo,
		"detalhe_por_talhao_periodo":  produtividadesPeriodo,
		"comparacao_com_anterior":     comparacao,
		"evolucao_producao_mensal":    evolucaoProducaoMensal, // Adicionado
	}
}

// getInventorySummary retorna resumo do estoque
func getInventorySummary(userID string) gin.H {
	db := database.GetDB()

	// Total de itens distintos
	var totalItensDistintos int64
	db.Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&totalItensDistintos)

	// Valor total do estoque
	var valorTotalEstoque decimal.Decimal
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(quantidade * preco_unitario), 0)"). // Usando 'quantidade' e 'preco_unitario'
		Scan(&valorTotalEstoque)

	// Itens com estoque baixo
	var itensBaixoEstoqueCount int64
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade <= quantidade_min", userID). // Corrigido
		Count(&itensBaixoEstoqueCount)

	// Itens sem movimentação (últimos 30 dias)
	var itensSemMovimentacaoCount int64
	// Esta query assume que 'models.MovimentacaoEstoque' existe e tem 'item_id' e 'data_movimentacao'
	// Se a tabela de movimentação for diferente, ajuste.
	// Exemplo com 'movimentacao_estoques' (como no código original, mas precisa de item_id):
	// Se 'movimentacao_estoques' não tem item_id direto, a query precisa ser mais complexa
	// ou a modelagem de movimentação precisa ser revisada.
	// Por ora, vamos assumir que a query original está conceitualmente correta,
	// mas pode precisar de ajustes dependendo da estrutura real de 'movimentacao_estoques'.
	db.Raw(`
        SELECT COUNT(DISTINCT ei.id)
        FROM estoque_itens ei
        LEFT JOIN movimentacao_estoques me ON ei.id = me.item_id AND me.data_movimentacao >= ?
        WHERE ei.user_id = ? AND me.id IS NULL 
    `, time.Now().AddDate(0, 0, -30), userID).Scan(&itensSemMovimentacaoCount)

	// Categorias mais utilizadas (baseado na quantidade de itens por categoria)
	type CategoriaCount struct {
		Categoria string `json:"categoria"`
		Total     int64  `json:"total"`
	}
	var categoriasPopulares []CategoriaCount
	db.Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Group("categoria").
		Select("categoria, count(*) as total").
		Order("total DESC").
		Limit(5).
		Find(&categoriasPopulares)
	if categoriasPopulares == nil {
		categoriasPopulares = []CategoriaCount{}
	}

	return gin.H{
		"total_itens_distintos":      totalItensDistintos,
		"valor_total_estimado":       valorTotalEstoque,
		"itens_com_estoque_baixo":    itensBaixoEstoqueCount,
		"itens_sem_movimentacao_30d": itensSemMovimentacaoCount,
		"categorias_populares":       categoriasPopulares,
	}
}

// Helper functions

func getHarvestProgress(userID string) gin.H {
	db := database.GetDB()

	// Buscar talhões com cultura em fase de colheita ou plantados recentemente
	// Considerar um período de safra, ex: últimos 12 meses para data de plantio
	inicioSafraEstimado := time.Now().AddDate(-1, 0, 0) // Último ano

	var talhoesSafra []struct {
		ID                string          `json:"id"` // UUID
		Nome              string          `json:"nome"`
		Cultura           string          `json:"cultura"`
		Area              decimal.Decimal `json:"area"`
		AreaColhida       decimal.Decimal `json:"area_colhida"`            // Área colhida nesta safra
		ProducaoEstimada  decimal.Decimal `json:"producao_estimada"`       // Prod. Esperada * Area
		ProducaoRealizada decimal.Decimal `json:"producao_realizada"`      // Quantidade colhida
		ProgressoColheita decimal.Decimal `json:"progresso_colheita_perc"` // (AreaColhida / Area) * 100
	}

	// Esta query é complexa e depende de como 'data_plantio', 'produtividade_esperada'
	// e 'colheitas' são armazenados.
	// O exemplo abaixo é uma simplificação e pode precisar de muitos ajustes.
	// Assumindo que 'movimentacao_historicos' com tipo 'colheita' guarda 'area_trabalhada' e 'quantidade_colhida'.
	// E 'talhoes' tem 'data_plantio' e 'produtividade_esperada'.
	db.Raw(`
        SELECT 
            t.id,
            t.nome,
            t.cultura,
            t.area,
            COALESCE(SUM(CASE WHEN mh.tipo_movimentacao = 'colheita' THEN mh.area_trabalhada ELSE 0 END), 0) as area_colhida,
            (t.produtividade_esperada * t.area) as producao_estimada,
            COALESCE(SUM(CASE WHEN mh.tipo_movimentacao = 'colheita' THEN mh.quantidade_colhida ELSE 0 END), 0) as producao_realizada,
            CASE 
                WHEN t.area > 0 THEN (COALESCE(SUM(CASE WHEN mh.tipo_movimentacao = 'colheita' THEN mh.area_trabalhada ELSE 0 END), 0) / t.area) * 100 
                ELSE 0 
            END as progresso_colheita_perc
        FROM talhoes t
        LEFT JOIN movimentacao_historicos mh ON t.id = mh.talhao_id 
            AND mh.data_movimentacao >= t.data_plantio -- Considera colheitas após o plantio da safra
        WHERE t.user_id = ? AND t.ativo = true AND t.data_plantio >= ? 
        GROUP BY t.id, t.nome, t.cultura, t.area, t.produtividade_esperada, t.data_plantio
        ORDER BY progresso_colheita_perc DESC
    `, userID, inicioSafraEstimado).Scan(&talhoesSafra)
	if talhoesSafra == nil {
		talhoesSafra = []struct {
			ID                string          `json:"id"`
			Nome              string          `json:"nome"`
			Cultura           string          `json:"cultura"`
			Area              decimal.Decimal `json:"area"`
			AreaColhida       decimal.Decimal `json:"area_colhida"`
			ProducaoEstimada  decimal.Decimal `json:"producao_estimada"`
			ProducaoRealizada decimal.Decimal `json:"producao_realizada"`
			ProgressoColheita decimal.Decimal `json:"progresso_colheita_perc"`
		}{}
	}

	// Calcular progresso geral da safra
	var areaTotalSafra, areaColhidaTotalSafra, producaoEstimadaTotal, producaoRealizadaTotal decimal.Decimal
	for _, ts := range talhoesSafra {
		areaTotalSafra = areaTotalSafra.Add(ts.Area)
		areaColhidaTotalSafra = areaColhidaTotalSafra.Add(ts.AreaColhida)
		producaoEstimadaTotal = producaoEstimadaTotal.Add(ts.ProducaoEstimada)
		producaoRealizadaTotal = producaoRealizadaTotal.Add(ts.ProducaoRealizada)
	}

	var progressoGeralSafra decimal.Decimal
	if !areaTotalSafra.IsZero() {
		progressoGeralSafra = areaColhidaTotalSafra.Div(areaTotalSafra).Mul(decimal.NewFromInt(100)).RoundBank(2)
	}

	return gin.H{
		"progresso_geral_perc":         progressoGeralSafra,
		"area_total_safra_ha":          areaTotalSafra,
		"area_colhida_safra_ha":        areaColhidaTotalSafra,
		"producao_estimada_total_ton":  producaoEstimadaTotal,  // Unidade depende do modelo
		"producao_realizada_total_ton": producaoRealizadaTotal, // Unidade depende do modelo
		"detalhe_talhoes_safra":        talhoesSafra,
	}
}

func getWeatherAlerts(dadosClima models.DadosClimaticos) []gin.H {
	var alertas []gin.H

	// Alerta de temperatura extrema
	if !dadosClima.Temperatura.IsZero() { // Verificar se há dados
		if dadosClima.Temperatura.GreaterThanOrEqual(decimal.NewFromInt(35)) {
			alertas = append(alertas, gin.H{
				"tipo":     "temperatura_alta",
				"mensagem": "Temperatura muito alta pode afetar as culturas.",
				"valor":    dadosClima.Temperatura.String() + "°C",
			})
		} else if dadosClima.Temperatura.LessThanOrEqual(decimal.NewFromInt(5)) {
			alertas = append(alertas, gin.H{
				"tipo":     "temperatura_baixa",
				"mensagem": "Risco de geada. Verificar culturas sensíveis.",
				"valor":    dadosClima.Temperatura.String() + "°C",
			})
		}
	}

	// Alerta de umidade baixa
	if !dadosClima.Umidade.IsZero() {
		if dadosClima.Umidade.LessThan(decimal.NewFromInt(30)) {
			alertas = append(alertas, gin.H{
				"tipo":     "umidade_baixa",
				"mensagem": "Umidade relativa do ar baixa. Considerar irrigação e risco de incêndio.",
				"valor":    dadosClima.Umidade.String() + "%",
			})
		}
	}

	// Alerta de vento forte
	if !dadosClima.VelocidadeVento.IsZero() {
		if dadosClima.VelocidadeVento.GreaterThanOrEqual(decimal.NewFromFloat(30)) { // km/h, ajustar conforme unidade
			alertas = append(alertas, gin.H{
				"tipo":     "vento_forte",
				"mensagem": "Ventos fortes podem causar danos. Verificar estruturas e culturas.",
				"valor":    dadosClima.VelocidadeVento.String() + " km/h", // Assumindo km/h
			})
		}
	}
	if len(alertas) == 0 {
		alertas = []gin.H{} // Evitar nulo no JSON
	}
	return alertas
}

func getWeatherAlertsFromDatabase(userID string) []gin.H {
	db := database.GetDB()
	var alertasGerados []models.AlertaClimatico // Usando o modelo AlertaClimatico
	var resultadoAlertas []gin.H

	// Buscar alertas ativos (não resolvidos ou recentes)
	db.Where("user_id = ? AND resolvido = ? AND created_at >= ?",
		userID, false, time.Now().AddDate(0, 0, -7)). // Ex: últimos 7 dias não resolvidos
		Order("created_at DESC").
		Limit(5). // Limitar o número de alertas
		Find(&alertasGerados)

	for _, alerta := range alertasGerados {
		resultadoAlertas = append(resultadoAlertas, gin.H{
			"tipo":       "climatico_registrado",
			"prioridade": alerta.Severidade, // Assumindo que AlertaClimatico tem Severidade
			"titulo":     alerta.TipoAlerta, // Assumindo que AlertaClimatico tem TipoAlerta
			"mensagem":   alerta.Descricao,
			"data":       alerta.CreatedAt,
			"alerta_id":  alerta.ID,
		})
	}
	if resultadoAlertas == nil {
		resultadoAlertas = []gin.H{}
	}
	return resultadoAlertas
}

func getFinancialAlerts(userID string) []gin.H {
	db := database.GetDB()
	var alertas []gin.H

	// Contas vencidas e não pagas/recebidas
	var contasVencidas []models.FinanceiroTransacao
	db.Where("user_id = ? AND status = ? AND data_vencimento < ?",
		userID, "Pendente", time.Now().Truncate(24*time.Hour)).
		Order("data_vencimento ASC").
		Limit(5). // Limitar
		Find(&contasVencidas)

	for _, conta := range contasVencidas {
		tipoConta := "a Pagar"
		if conta.Tipo == "Receita" {
			tipoConta = "a Receber"
		}
		alertas = append(alertas, gin.H{
			"tipo":         "financeiro_vencido",
			"prioridade":   "alta",
			"titulo":       fmt.Sprintf("Conta %s Vencida", tipoConta),
			"mensagem":     fmt.Sprintf("Conta '%s' (%s) venceu em %s.", conta.Descricao, conta.Valor.String(), conta.DataVencimento.Format("02/01/2006")),
			"data":         conta.DataVencimento,
			"transacao_id": conta.ID,
		})
	}
	if alertas == nil {
		alertas = []gin.H{}
	}
	return alertas
}

func getMonthlyFinancialEvolution(userID string, meses int) []gin.H {
	db := database.GetDB()
	var evolucao []gin.H

	for i := meses - 1; i >= 0; i-- {
		mesReferencia := time.Now().AddDate(0, -i, 0)
		inicioMes := time.Date(mesReferencia.Year(), mesReferencia.Month(), 1, 0, 0, 0, 0, mesReferencia.Location())
		fimMes := inicioMes.AddDate(0, 1, 0).Add(-time.Nanosecond)

		var receitas, despesas decimal.Decimal

		db.Model(&models.FinanceiroTransacao{}).
			Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?",
				userID, "Receita", inicioMes, fimMes).
			Select("COALESCE(SUM(valor), 0)").
			Scan(&receitas)

		db.Model(&models.FinanceiroTransacao{}).
			Where("user_id = ? AND tipo = ? AND data_transacao BETWEEN ? AND ?",
				userID, "Despesa", inicioMes, fimMes).
			Select("COALESCE(SUM(valor), 0)").
			Scan(&despesas)

		lucro := receitas.Sub(despesas)

		evolucao = append(evolucao, gin.H{
			"mes_ano":  inicioMes.Format("2006-01"), // Formato YYYY-MM
			"receitas": receitas,
			"despesas": despesas,
			"lucro":    lucro,
		})
	}
	if evolucao == nil {
		evolucao = []gin.H{}
	}
	return evolucao
}

func getMonthlyProductionEvolution(userID string, meses int) []gin.H {
	db := database.GetDB()
	var evolucao []gin.H

	for i := meses - 1; i >= 0; i-- {
		mesReferencia := time.Now().AddDate(0, -i, 0)
		inicioMes := time.Date(mesReferencia.Year(), mesReferencia.Month(), 1, 0, 0, 0, 0, mesReferencia.Location())
		fimMes := inicioMes.AddDate(0, 1, 0).Add(-time.Nanosecond)

		var producaoMes decimal.Decimal
		// Assumindo que 'movimentacao_historicos' com tipo 'colheita' registra a produção
		db.Model(&models.MovimentacaoHistorico{}).
			Joins("JOIN talhoes t ON t.id = movimentacao_historicos.talhao_id"). // Precisa do JOIN para filtrar por user_id do talhão
			Where("t.user_id = ? AND movimentacao_historicos.tipo_movimentacao = ? AND movimentacao_historicos.data_movimentacao BETWEEN ? AND ?",
				userID, "colheita", inicioMes, fimMes).
			Select("COALESCE(SUM(movimentacao_historicos.quantidade_colhida), 0)").
			Scan(&producaoMes)

		evolucao = append(evolucao, gin.H{
			"mes_ano":      inicioMes.Format("2006-01"), // Formato YYYY-MM
			"producao_ton": producaoMes,                 // Unidade depende do modelo
		})
	}
	if evolucao == nil {
		evolucao = []gin.H{}
	}
	return evolucao
}

func getProductivityComparison(userID string, dataInicioAtual, dataFimAtual time.Time) gin.H {
	db := database.GetDB()

	// Período anterior (mesma duração)
	duracaoPeriodo := dataFimAtual.Sub(dataInicioAtual)
	dataFimAnterior := dataInicioAtual.Add(-time.Nanosecond)
	dataInicioAnterior := dataFimAnterior.Add(-duracaoPeriodo).Add(time.Nanosecond)

	// Produção período atual
	var producaoAtual, areaColhidaAtual decimal.Decimal
	db.Raw(`
        SELECT 
            COALESCE(SUM(mh.quantidade_colhida), 0) as producao,
            COALESCE(SUM(mh.area_trabalhada), 0) as area
        FROM movimentacao_historicos mh
        JOIN talhoes t ON mh.talhao_id = t.id
        WHERE t.user_id = ? AND mh.tipo_movimentacao = 'colheita'
        AND mh.data_movimentacao BETWEEN ? AND ?
    `, userID, dataInicioAtual, dataFimAtual).Row().Scan(&producaoAtual, &areaColhidaAtual)

	var produtividadeAtual decimal.Decimal
	if !areaColhidaAtual.IsZero() {
		produtividadeAtual = producaoAtual.Div(areaColhidaAtual).RoundBank(2)
	}

	// Produção período anterior
	var producaoAnterior, areaColhidaAnterior decimal.Decimal
	db.Raw(`
        SELECT 
            COALESCE(SUM(mh.quantidade_colhida), 0) as producao,
            COALESCE(SUM(mh.area_trabalhada), 0) as area
        FROM movimentacao_historicos mh
        JOIN talhoes t ON mh.talhao_id = t.id
        WHERE t.user_id = ? AND mh.tipo_movimentacao = 'colheita'
        AND mh.data_movimentacao BETWEEN ? AND ?
    `, userID, dataInicioAnterior, dataFimAnterior).Row().Scan(&producaoAnterior, &areaColhidaAnterior)

	var produtividadeAnterior decimal.Decimal
	if !areaColhidaAnterior.IsZero() {
		produtividadeAnterior = producaoAnterior.Div(areaColhidaAnterior).RoundBank(2)
	}

	// Calcular variação da produtividade
	var variacaoProdutividade decimal.Decimal
	if !produtividadeAnterior.IsZero() {
		variacaoProdutividade = produtividadeAtual.Sub(produtividadeAnterior).Div(produtividadeAnterior).Mul(decimal.NewFromInt(100)).RoundBank(2)
	}

	return gin.H{
		"produtividade_atual_periodo":    produtividadeAtual,    // ton/ha
		"produtividade_anterior_periodo": produtividadeAnterior, // ton/ha
		"variacao_percentual":            variacaoProdutividade,
		"tendencia_produtividade":        utils.CalculateTrend(produtividadeAnterior, produtividadeAtual, decimal.NewFromFloat(5.0)), // Threshold de 5%
	}
}
