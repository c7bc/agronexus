package services

import (
	"log"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

// AnalyticsService handles database-dependent analytics calculations
type AnalyticsService struct{}

// NewAnalyticsService creates a new analytics service instance
func NewAnalyticsService() *AnalyticsService {
	return &AnalyticsService{}
}

// CalculateFinancialAnalytics calculates comprehensive financial analytics
func (s *AnalyticsService) CalculateFinancialAnalytics(userID string, dataInicio, dataFim time.Time) map[string]interface{} {
	db := database.GetDB()
	analytics := make(map[string]interface{})

	// Receitas e despesas do perodo
	var receitas, despesas decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitas)

	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&despesas)

	lucro := receitas.Sub(despesas)

	// Margem de lucro
	margem := utils.CalcularMargemLucro(receitas, despesas)

	// Fluxo de caixa mensal
	fluxoMensal := s.calcularFluxoMensal(userID, dataInicio, dataFim)

	// ROI
	roi := s.calcularROI(userID, dataInicio, dataFim)

	// Ponto de equilbrio
	pontoEquilibrio := s.calcularPontoEquilibrio(userID, dataInicio, dataFim)

	// Tendncia de crescimento
	tendencia := s.calcularTendenciaCrescimento(userID, dataInicio, dataFim)

	analytics["receitas"] = receitas
	analytics["despesas"] = despesas
	analytics["lucro"] = lucro
	analytics["margem_lucro"] = margem
	analytics["fluxo_mensal"] = fluxoMensal
	analytics["roi"] = roi
	analytics["ponto_equilibrio"] = pontoEquilibrio
	analytics["tendencia_crescimento"] = tendencia

	return analytics
}

// calcularFluxoMensal calcula o fluxo de caixa mensal
func (s *AnalyticsService) calcularFluxoMensal(userID string, dataInicio, dataFim time.Time) []map[string]interface{} {
	db := database.GetDB()
	var resultados []map[string]interface{}

	// Agrupa por ms
	rows, err := db.Raw(`
		SELECT 
			DATE_TRUNC('month', data_vencimento) as mes,
			tipo,
			SUM(valor) as total
		FROM financeiro_transacoes 
		WHERE user_id = ? AND data_vencimento BETWEEN ? AND ?
		GROUP BY DATE_TRUNC('month', data_vencimento), tipo
		ORDER BY mes, tipo
	`, userID, dataInicio, dataFim).Rows()

	if err != nil {
		return resultados
	}
	defer rows.Close()

	fluxoPorMes := make(map[string]map[string]decimal.Decimal)

	for rows.Next() {
		var mes time.Time
		var tipo string
		var total decimal.Decimal

		if err := rows.Scan(&mes, &tipo, &total); err != nil {
			continue
		}

		mesStr := mes.Format("2006-01")
		if fluxoPorMes[mesStr] == nil {
			fluxoPorMes[mesStr] = make(map[string]decimal.Decimal)
		}
		fluxoPorMes[mesStr][tipo] = total
	}

	for mes, dados := range fluxoPorMes {
		receita := dados["receita"]
		despesa := dados["despesa"]
		saldo := receita.Sub(despesa)

		resultados = append(resultados, map[string]interface{}{
			"mes":     mes,
			"receita": receita,
			"despesa": despesa,
			"saldo":   saldo,
		})
	}

	return resultados
}

// calcularROI calcula o retorno sobre investimento
func (s *AnalyticsService) calcularROI(userID string, dataInicio, dataFim time.Time) decimal.Decimal {
	db := database.GetDB()

	var investimento, retorno decimal.Decimal

	// Investimentos (despesas de capital/equipamentos)
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND categoria IN (?) AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", []string{"equipamentos", "infraestrutura", "tecnologia"}, dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&investimento)

	// Receitas do perodo
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&retorno)

	if investimento.IsZero() {
		return decimal.Zero
	}

	// ROI = (Retorno - Investimento) / Investimento * 100
	roi := retorno.Sub(investimento).Div(investimento).Mul(decimal.NewFromInt(100))
	return roi
}

// calcularPontoEquilibrio calcula o ponto de equilbrio
func (s *AnalyticsService) calcularPontoEquilibrio(userID string, dataInicio, dataFim time.Time) decimal.Decimal {
	// Simplificado: ponto onde receitas = despesas
	// Em um cenrio real, seria mais complexo considerando custos fixos e variveis
	db := database.GetDB()

	var custoFixo, custoVariavel decimal.Decimal

	// Estimar custos fixos (categorias que no variam com produo)
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND categoria IN (?) AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", []string{"administrativo", "manutencao", "financeiro"}, dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&custoFixo)

	// Estimar custos variveis
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND categoria IN (?) AND data_vencimento BETWEEN ? AND ?",
			userID, "despesa", []string{"insumos", "combustivel", "mao_de_obra"}, dataInicio, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&custoVariavel)

	var receitaMedia decimal.Decimal
	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, dataFim).
		Select("COALESCE(AVG(valor), 0)").
		Scan(&receitaMedia)

	if receitaMedia.IsZero() {
		return decimal.Zero
	}

	// Frmula simplificada do ponto de equilbrio
	margemContribuicao := receitaMedia.Sub(custoVariavel)
	if margemContribuicao.IsZero() {
		return decimal.Zero
	}

	pontoEquilibrio := custoFixo.Div(margemContribuicao)
	return pontoEquilibrio
}

// calcularTendenciaCrescimento calcula a tendncia de crescimento
func (s *AnalyticsService) calcularTendenciaCrescimento(userID string, dataInicio, dataFim time.Time) string {
	db := database.GetDB()

	// Comparar receitas dos ltimos 6 meses vs 6 meses anteriores
	meioPeriodo := dataInicio.AddDate(0, 0, int(dataFim.Sub(dataInicio).Hours()/24/2))

	var receitaPrimeiroPeriodo, receitaSegundoPeriodo decimal.Decimal

	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", dataInicio, meioPeriodo).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitaPrimeiroPeriodo)

	db.Model(&models.FinanceiroTransacao{}).
		Where("user_id = ? AND tipo = ? AND data_vencimento BETWEEN ? AND ?",
			userID, "receita", meioPeriodo, dataFim).
		Select("COALESCE(SUM(valor), 0)").
		Scan(&receitaSegundoPeriodo)

	if receitaPrimeiroPeriodo.IsZero() {
		return "indefinido"
	}

	crescimento := receitaSegundoPeriodo.Sub(receitaPrimeiroPeriodo).Div(receitaPrimeiroPeriodo).Mul(decimal.NewFromInt(100))

	if crescimento.GreaterThan(decimal.NewFromFloat(5.0)) {
		return "crescente"
	} else if crescimento.LessThan(decimal.NewFromFloat(-5.0)) {
		return "decrescente"
	}
	return "estavel"
}

// CalculateProductionAnalytics calculates production-related analytics
func (s *AnalyticsService) CalculateProductionAnalytics(userID string) map[string]interface{} {
	db := database.GetDB()
	analytics := make(map[string]interface{})

	// Buscar talhes do usurio
	var talhoes []models.Talhao
	db.Where("user_id = ?", userID).Find(&talhoes)

	// Calcular mtricas usando funes utils
	produtividadeMedia := utils.CalcularProdutividadeMedia(talhoes)
	custoMedio := utils.CalcularCustoMedioPorHectare(talhoes)

	analytics["produtividade_media"] = produtividadeMedia
	analytics["custo_medio_hectare"] = custoMedio
	analytics["total_talhoes"] = len(talhoes)

	// Calcular rea total
	var areaTotal decimal.Decimal
	for _, talhao := range talhoes {
		areaTotal = areaTotal.Add(talhao.Area)
	}
	analytics["area_total"] = areaTotal

	return analytics
}

// CalculateInventoryAnalytics calculates inventory-related analytics
func (s *AnalyticsService) CalculateInventoryAnalytics(userID string) map[string]interface{} {
	db := database.GetDB()
	analytics := make(map[string]interface{})

	// Parse UserID to UUID
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		log.Printf("Invalid user ID: %v", err)
		return analytics
	}

	// Get all inventory items for user
	var items []models.EstoqueItem
	if err := db.Where("user_id = ?", userUUID).Find(&items).Error; err != nil {
		log.Printf("Error fetching inventory items: %v", err)
		return analytics
	}

	// Calculate inventory analytics
	var totalItems int
	var totalValue decimal.Decimal
	var lowStockItems int
	var expiredItems int
	categoryCounts := make(map[string]int)
	categoryValues := make(map[string]decimal.Decimal)

	now := time.Now()

	for _, item := range items {
		totalItems++
		totalValue = totalValue.Add(item.PrecoTotal)

		// Count by category
		categoryCounts[item.Categoria]++
		if val, exists := categoryValues[item.Categoria]; exists {
			categoryValues[item.Categoria] = val.Add(item.PrecoTotal)
		} else {
			categoryValues[item.Categoria] = item.PrecoTotal
		}

		// Check low stock
		if item.Quantidade.LessThan(item.QuantidadeMin) {
			lowStockItems++
		}

		// Check expired items
		if item.DataValidade != nil && item.DataValidade.Before(now) {
			expiredItems++
		}
	}

	analytics["total_items"] = totalItems
	analytics["total_value"] = totalValue
	analytics["low_stock_items"] = lowStockItems
	analytics["expired_items"] = expiredItems
	analytics["category_counts"] = categoryCounts
	analytics["category_values"] = categoryValues

	return analytics
}
