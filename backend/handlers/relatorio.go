package handlers

import (
	"agronexus-backend/database"
	"agronexus-backend/models"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// GetRelatorios lista todos os relatórios do usuário
func GetRelatorios(c *gin.Context) {
	userID := c.GetString("user_id")

	var relatorios []models.Relatorio
	if err := database.DB.Where("user_id = ?", userID).Find(&relatorios).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar relatórios"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"relatorios": relatorios})
}

// GetRelatorio busca um relatório específico
func GetRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")

	var relatorio models.Relatorio
	if err := database.DB.Where("id = ? AND user_id = ?", relatorioID, userID).First(&relatorio).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Relatório não encontrado"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar relatório"})
		}
		return
	}

	c.JSON(http.StatusOK, relatorio)
}

// CreateRelatorio cria um novo relatório
func CreateRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")

	var req struct {
		Nome      string `json:"nome" binding:"required"`
		Tipo      string `json:"tipo" binding:"required"`
		Descricao string `json:"descricao"`
		Periodo   string `json:"periodo" binding:"required"`
		Formato   string `json:"formato"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Default format
	if req.Formato == "" {
		req.Formato = "PDF"
	}

	relatorio := models.Relatorio{
		UserID:      uuid.MustParse(userID),
		Nome:        req.Nome,
		Tipo:        req.Tipo,
		Descricao:   req.Descricao,
		Periodo:     req.Periodo,
		Formato:     req.Formato,
		Status:      "Gerando",
		DataGeracao: time.Now(),
	}

	if err := database.DB.Create(&relatorio).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar relatório"})
		return
	}

	// Atualizar status para disponível após "processamento"
	go func() {
		time.Sleep(2 * time.Second) // Simular processamento
		database.DB.Model(&relatorio).Updates(models.Relatorio{
			Status:         "Disponível",
			CaminhoArquivo: "/relatorios/" + relatorio.ID.String() + "." + req.Formato,
		})
	}()

	c.JSON(http.StatusCreated, relatorio)
}

// UpdateRelatorio atualiza um relatório
func UpdateRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")

	var relatorio models.Relatorio
	if err := database.DB.Where("id = ? AND user_id = ?", relatorioID, userID).First(&relatorio).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Relatório não encontrado"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar relatório"})
		}
		return
	}

	var req struct {
		Nome      *string `json:"nome"`
		Descricao *string `json:"descricao"`
		Periodo   *string `json:"periodo"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Nome != nil {
		relatorio.Nome = *req.Nome
	}
	if req.Descricao != nil {
		relatorio.Descricao = *req.Descricao
	}
	if req.Periodo != nil {
		relatorio.Periodo = *req.Periodo
	}

	if err := database.DB.Save(&relatorio).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar relatório"})
		return
	}

	c.JSON(http.StatusOK, relatorio)
}

// DeleteRelatorio exclui um relatório
func DeleteRelatorio(c *gin.Context) {
	userID := c.GetString("user_id")
	relatorioID := c.Param("id")

	result := database.DB.Where("id = ? AND user_id = ?", relatorioID, userID).Delete(&models.Relatorio{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir relatório"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Relatório não encontrado"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Relatório excluído com sucesso"})
}

// GetKPIs busca os principais indicadores
func GetKPIs(c *gin.Context) {
	userID := c.GetString("user_id")

	var kpis []models.KPI
	if err := database.DB.Where("user_id = ?", userID).Order("data_calculo DESC").Find(&kpis).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar KPIs"})
		return
	}

	// Se não há KPIs, gerar automaticamente
	if len(kpis) == 0 {
		kpis, _ = gerarKPIsAutomaticos(userID)
	}

	c.JSON(http.StatusOK, gin.H{"kpis": kpis})
}

// CreateKPI cria um novo KPI
func CreateKPI(c *gin.Context) {
	userID := c.GetString("user_id")

	var req struct {
		Nome     string  `json:"nome" binding:"required"`
		Valor    float64 `json:"valor" binding:"required"`
		Unidade  string  `json:"unidade"`
		Meta     float64 `json:"meta"`
		Variacao float64 `json:"variacao"`
		Periodo  string  `json:"periodo"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	kpi := models.KPI{
		UserID:      uuid.MustParse(userID),
		Nome:        req.Nome,
		Valor:       req.Valor,
		Unidade:     req.Unidade,
		Meta:        req.Meta,
		Variacao:    req.Variacao,
		Periodo:     req.Periodo,
		DataCalculo: time.Now(),
	}

	if err := database.DB.Create(&kpi).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar KPI"})
		return
	}

	c.JSON(http.StatusCreated, kpi)
}

// GetDashboardStats retorna estatísticas para o dashboard
func GetDashboardStats(c *gin.Context) {
	userID := c.GetString("user_id")

	// Buscar estatísticas de diferentes módulos
	stats := gin.H{
		"talhoes":    getTalhoesStats(userID),
		"estoque":    getEstoqueStats(userID),
		"tarefas":    getTarefasStats(userID),
		"clima":      getClimaStats(userID),
		"financeiro": getFinanceiroStats(userID),
	}

	c.JSON(http.StatusOK, stats)
}

// gerarKPIsAutomaticos gera KPIs automaticamente baseado nos dados atuais
func gerarKPIsAutomaticos(userID string) ([]models.KPI, error) {
	var kpis []models.KPI
	hoje := time.Now()

	// KPI de Produtividade
	kpiProdutividade := models.KPI{
		UserID:      uuid.MustParse(userID),
		Nome:        "Produtividade Geral",
		Valor:       calcularProdutividadeGeral(userID),
		Unidade:     "ton/ha",
		Meta:        100.0,
		Variacao:    5.2,
		Periodo:     "mensal",
		DataCalculo: hoje,
	}

	// KPI de Eficiência de Estoque
	kpiEstoque := models.KPI{
		UserID:      uuid.MustParse(userID),
		Nome:        "Eficiência de Estoque",
		Valor:       calcularEficienciaEstoque(userID),
		Unidade:     "%",
		Meta:        95.0,
		Variacao:    -2.1,
		Periodo:     "mensal",
		DataCalculo: hoje,
	}

	// KPI de Sustentabilidade
	kpiSustentabilidade := models.KPI{
		UserID:      uuid.MustParse(userID),
		Nome:        "Índice de Sustentabilidade",
		Valor:       calcularIndiceSustentabilidade(userID),
		Unidade:     "pontos",
		Meta:        80.0,
		Variacao:    1.5,
		Periodo:     "mensal",
		DataCalculo: hoje,
	}

	kpis = append(kpis, kpiProdutividade, kpiEstoque, kpiSustentabilidade)

	// Salvar no banco
	for _, kpi := range kpis {
		database.DB.Create(&kpi)
	}

	return kpis, nil
}

// Funções auxiliares para estatísticas
func getTalhoesStats(userID string) gin.H {
	var count int64
	var area float64

	database.DB.Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&count)
	database.DB.Model(&models.Talhao{}).Where("user_id = ?", userID).Select("COALESCE(SUM(area), 0)").Scan(&area)

	return gin.H{
		"total":      count,
		"area_total": area,
	}
}

func getEstoqueStats(userID string) gin.H {
	var totalItens int64
	var itensBaixos int64

	database.DB.Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&totalItens)
	database.DB.Model(&models.EstoqueItem{}).Where("user_id = ? AND quantidade_atual <= estoque_minimo", userID).Count(&itensBaixos)

	return gin.H{
		"total_itens":         totalItens,
		"itens_baixo_estoque": itensBaixos,
	}
}

func getTarefasStats(userID string) gin.H {
	var totalTarefas int64
	var tarefasPendentes int64
	var tarefasConcluidas int64

	database.DB.Model(&models.Tarefa{}).Where("user_id = ?", userID).Count(&totalTarefas)
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "pendente").Count(&tarefasPendentes)
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND status = ?", userID, "concluida").Count(&tarefasConcluidas)

	return gin.H{
		"total":      totalTarefas,
		"pendentes":  tarefasPendentes,
		"concluidas": tarefasConcluidas,
	}
}

func getClimaStats(userID string) gin.H {
	var alertasAtivos int64
	hoje := time.Now()

	database.DB.Model(&models.AlertaClimatico{}).Where("user_id = ? AND ativo = ? AND (data_fim IS NULL OR data_fim > ?)", userID, true, hoje).Count(&alertasAtivos)

	return gin.H{
		"alertas_ativos": alertasAtivos,
	}
}

func getFinanceiroStats(userID string) gin.H {
	inicioMes := time.Now().AddDate(0, 0, -time.Now().Day()+1)
	var custosMes float64
	var receitasMes float64

	// Custos do mês (saídas)
	database.DB.Model(&models.Movimentacao{}).Where("user_id = ? AND tipo = ? AND data >= ?", userID, "saida", inicioMes).Select("COALESCE(SUM(valor_total), 0)").Scan(&custosMes)

	// Receitas do mês (entradas de venda)
	database.DB.Model(&models.Movimentacao{}).Where("user_id = ? AND tipo = ? AND observacao LIKE ? AND data >= ?", userID, "entrada", "%venda%", inicioMes).Select("COALESCE(SUM(valor_total), 0)").Scan(&receitasMes)

	return gin.H{
		"custos_mes":   custosMes,
		"receitas_mes": receitasMes,
		"lucro_mes":    receitasMes - custosMes,
	}
}

// Funções auxiliares para cálculos de KPI
func calcularProdutividadeGeral(userID string) float64 {
	var totalArea float64

	// Calcular área total dos talhões
	database.DB.Model(&models.Talhao{}).Where("user_id = ?", userID).Select("COALESCE(SUM(area), 0)").Scan(&totalArea)

	// Estimar produção baseada em tarefas concluídas e área
	var tarefasConcluidas int64
	database.DB.Model(&models.Tarefa{}).Where("user_id = ? AND status = ? AND categoria IN ?", userID, "concluida", []string{"plantio", "colheita", "irrigacao"}).Count(&tarefasConcluidas)

	if totalArea > 0 {
		// Produtividade baseada em tarefas concluídas por hectare
		produtividade := float64(tarefasConcluidas) * 2.5 // Fator de conversão estimado
		return produtividade / totalArea * 100
	}

	return 0.0
}

func calcularEficienciaEstoque(userID string) float64 {
	var totalItens int64
	var itensComEstoqueAdequado int64

	// Total de itens de estoque
	database.DB.Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&totalItens)

	// Itens com estoque acima do mínimo
	database.DB.Model(&models.EstoqueItem{}).Where("user_id = ? AND quantidade_atual > estoque_minimo", userID).Count(&itensComEstoqueAdequado)

	if totalItens > 0 {
		return float64(itensComEstoqueAdequado) / float64(totalItens) * 100
	}

	return 0.0
}

func calcularIndiceSustentabilidade(userID string) float64 {
	pontosSustentabilidade := 0.0

	// Verificar uso de irrigação eficiente
	var sistemasAtivos int64
	database.DB.Model(&models.SistemaIrrigacao{}).Where("user_id = ? AND status = ?", userID, "ativo").Count(&sistemasAtivos)
	if sistemasAtivos > 0 {
		pontosSustentabilidade += 30.0
	}

	// Verificar diversificação de culturas
	var culturas []string
	database.DB.Model(&models.Talhao{}).Where("user_id = ?", userID).Distinct("cultura").Pluck("cultura", &culturas)
	if len(culturas) > 1 {
		pontosSustentabilidade += 25.0
	}

	// Verificar gestão de estoque (menos desperdício)
	var movimentacoesSaida int64
	database.DB.Model(&models.Movimentacao{}).Where("user_id = ? AND tipo = ?", userID, "saida").Count(&movimentacoesSaida)
	var movimentacoesEntrada int64
	database.DB.Model(&models.Movimentacao{}).Where("user_id = ? AND tipo = ?", userID, "entrada").Count(&movimentacoesEntrada)

	if movimentacoesEntrada > 0 {
		eficiencia := float64(movimentacoesSaida) / float64(movimentacoesEntrada)
		if eficiencia < 0.9 { // Menos de 90% de uso indica boa gestão
			pontosSustentabilidade += 25.0
		}
	}

	// Verificar monitoramento climático
	var dadosClimaticos int64
	database.DB.Model(&models.DadosClimaticos{}).Where("user_id = ? AND data_coleta >= ?", userID, time.Now().AddDate(0, 0, -30)).Count(&dadosClimaticos)
	if dadosClimaticos > 10 { // Mais de 10 registros no último mês
		pontosSustentabilidade += 20.0
	}

	return pontosSustentabilidade
}
