package utils

import (
	"time"

	"agronexus-backend/models"

	"github.com/shopspring/decimal"
)

// Contains checks if a string slice contains a specific item
func Contains(slice []string, item string) bool {
	for _, v := range slice {
		if v == item {
			return true
		}
	}
	return false
}

// CalcularProdutividadeMedia calcula a produtividade média dos talhões
func CalcularProdutividadeMedia(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalProdutividade decimal.Decimal
	var totalArea decimal.Decimal
	count := 0

	for _, talhao := range talhoes {
		if talhao.ProdutividadeReal.GreaterThan(decimal.Zero) {
			produtividadePonderada := talhao.ProdutividadeReal.Mul(talhao.Area)
			totalProdutividade = totalProdutividade.Add(produtividadePonderada)
			totalArea = totalArea.Add(talhao.Area)
			count++
		}
	}

	if count == 0 || totalArea.IsZero() {
		return decimal.Zero
	}

	return totalProdutividade.Div(totalArea)
}

// CalcularCustoMedioPorHectare calcula o custo médio por hectare
func CalcularCustoMedioPorHectare(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalCusto decimal.Decimal
	var totalArea decimal.Decimal

	for _, talhao := range talhoes {
		if talhao.CustoHectare.GreaterThan(decimal.Zero) {
			custoTotal := talhao.CustoHectare.Mul(talhao.Area)
			totalCusto = totalCusto.Add(custoTotal)
			totalArea = totalArea.Add(talhao.Area)
		}
	}

	if totalArea.IsZero() {
		return decimal.Zero
	}

	return totalCusto.Div(totalArea)
}

// CalcularMargemLucro calcula a margem de lucro baseada em receita e custos
func CalcularMargemLucro(receita, custo decimal.Decimal) decimal.Decimal {
	if receita.IsZero() {
		return decimal.Zero
	}

	lucro := receita.Sub(custo)
	margem := lucro.Div(receita).Mul(decimal.NewFromInt(100))

	return margem
}

// CalcularEficienciaEstoque calcula a eficiência do estoque
func CalcularEficienciaEstoque(itens []models.EstoqueItem) decimal.Decimal {
	if len(itens) == 0 {
		return decimal.Zero
	}

	itensAcimaMinimoCount := 0
	totalItens := len(itens)

	for _, item := range itens {
		if item.Quantidade.GreaterThanOrEqual(item.QuantidadeMin) {
			itensAcimaMinimoCount++
		}
	}

	eficiencia := decimal.NewFromInt(int64(itensAcimaMinimoCount)).
		Div(decimal.NewFromInt(int64(totalItens))).
		Mul(decimal.NewFromInt(100))

	return eficiencia
}

// CalcularValorTotalEstoque calcula o valor total do estoque
func CalcularValorTotalEstoque(itens []models.EstoqueItem) decimal.Decimal {
	var total decimal.Decimal

	for _, item := range itens {
		valorItem := item.Quantidade.Mul(item.PrecoUnitario)
		total = total.Add(valorItem)
	}

	return total
}

// CalcularTarefasConcluidas calcula a porcentagem de tarefas concluídas
func CalcularTarefasConcluidas(tarefas []models.Tarefa) decimal.Decimal {
	if len(tarefas) == 0 {
		return decimal.Zero
	}

	tarefasConcluidasCount := 0
	totalTarefas := len(tarefas)

	for _, tarefa := range tarefas {
		if tarefa.Status == "Concluído" {
			tarefasConcluidasCount++
		}
	}

	porcentagem := decimal.NewFromInt(int64(tarefasConcluidasCount)).
		Div(decimal.NewFromInt(int64(totalTarefas))).
		Mul(decimal.NewFromInt(100))

	return porcentagem
}

// CalcularIndiceSustentabilidade calcula um índice de sustentabilidade
func CalcularIndiceSustentabilidade(talhoes []models.Talhao, sistemasIrrigacao []models.SistemaIrrigacao) decimal.Decimal {
	pontuacao := decimal.Zero
	fatores := 0

	// Fator 1: Diversificação de culturas
	culturas := make(map[string]bool)
	for _, talhao := range talhoes {
		culturas[talhao.Cultura] = true
	}

	if len(culturas) >= 3 {
		pontuacao = pontuacao.Add(decimal.NewFromInt(25))
	} else if len(culturas) >= 2 {
		pontuacao = pontuacao.Add(decimal.NewFromInt(15))
	} else {
		pontuacao = pontuacao.Add(decimal.NewFromInt(5))
	}
	fatores++

	// Fator 2: Eficiência da irrigação
	sistemasEficientes := 0
	for _, sistema := range sistemasIrrigacao {
		if sistema.Tipo == "Gotejamento" || sistema.Tipo == "Microaspersão" {
			sistemasEficientes++
		}
	}

	if len(sistemasIrrigacao) > 0 {
		eficienciaIrrigacao := decimal.NewFromInt(int64(sistemasEficientes)).
			Div(decimal.NewFromInt(int64(len(sistemasIrrigacao)))).
			Mul(decimal.NewFromInt(25))
		pontuacao = pontuacao.Add(eficienciaIrrigacao)
	}
	fatores++

	// Fator 3: Manejo do pH do solo
	solosEquilibrados := 0
	for _, talhao := range talhoes {
		if talhao.PHSolo.GreaterThanOrEqual(decimal.NewFromFloat(6.0)) &&
			talhao.PHSolo.LessThanOrEqual(decimal.NewFromFloat(7.0)) {
			solosEquilibrados++
		}
	}

	if len(talhoes) > 0 {
		manejoSolo := decimal.NewFromInt(int64(solosEquilibrados)).
			Div(decimal.NewFromInt(int64(len(talhoes)))).
			Mul(decimal.NewFromInt(25))
		pontuacao = pontuacao.Add(manejoSolo)
	}
	fatores++

	// Fator 4: Rotação de culturas (baseado em variedades)
	variedades := make(map[string]bool)
	for _, talhao := range talhoes {
		if talhao.Variedade != "" {
			variedades[talhao.Variedade] = true
		}
	}

	if len(variedades) >= len(talhoes) {
		pontuacao = pontuacao.Add(decimal.NewFromInt(25))
	} else if len(variedades) >= len(talhoes)/2 {
		pontuacao = pontuacao.Add(decimal.NewFromInt(15))
	} else {
		pontuacao = pontuacao.Add(decimal.NewFromInt(5))
	}
	fatores++

	if fatores == 0 {
		return decimal.Zero
	}

	return pontuacao.Div(decimal.NewFromInt(int64(fatores)))
}

// CalcularROI calcula o retorno sobre investimento
func CalcularROI(receitaTotal, custoTotal decimal.Decimal) decimal.Decimal {
	if custoTotal.IsZero() {
		return decimal.Zero
	}

	lucro := receitaTotal.Sub(custoTotal)
	roi := lucro.Div(custoTotal).Mul(decimal.NewFromInt(100))

	return roi
}

// CalcularTempoMedioColheita calcula o tempo médio até a colheita
func CalcularTempoMedioColheita(talhoes []models.Talhao) float64 {
	if len(talhoes) == 0 {
		return 0
	}

	var totalDias float64
	count := 0

	now := time.Now()
	for _, talhao := range talhoes {
		if talhao.DataColheitaPrev != nil && talhao.DataColheitaPrev.After(now) {
			dias := talhao.DataColheitaPrev.Sub(now).Hours() / 24
			totalDias += dias
			count++
		}
	}

	if count == 0 {
		return 0
	}

	return totalDias / float64(count)
}

// CalcularConsumoMedioAgua calcula o consumo médio de água por hectare
func CalcularConsumoMedioAgua(sistemas []models.SistemaIrrigacao, talhoes []models.Talhao) decimal.Decimal {
	if len(sistemas) == 0 || len(talhoes) == 0 {
		return decimal.Zero
	}

	var consumoTotal decimal.Decimal
	var areaTotal decimal.Decimal

	// Mapear sistemas por talhão
	sistemasPorTalhao := make(map[string][]models.SistemaIrrigacao)
	for _, sistema := range sistemas {
		if sistema.TalhaoID.String() != "" {
			talhaoID := sistema.TalhaoID.String()
			sistemasPorTalhao[talhaoID] = append(sistemasPorTalhao[talhaoID], sistema)
		}
	}

	for _, talhao := range talhoes {
		talhaoID := talhao.ID.String()
		if sistemasDoTalhao, exists := sistemasPorTalhao[talhaoID]; exists {
			for _, sistema := range sistemasDoTalhao {
				if sistema.VolumeAplicado.GreaterThan(decimal.Zero) {
					consumoTotal = consumoTotal.Add(sistema.VolumeAplicado)
				}
			}
			areaTotal = areaTotal.Add(talhao.Area)
		}
	}

	if areaTotal.IsZero() {
		return decimal.Zero
	}

	return consumoTotal.Div(areaTotal)
}

// CalcularIndiceProducaoAnual calcula índice de produção anual
func CalcularIndiceProducaoAnual(talhoes []models.Talhao, ano int) decimal.Decimal {
	var producaoTotal decimal.Decimal
	var areaTotal decimal.Decimal

	for _, talhao := range talhoes {
		// Verificar se a colheita foi no ano especificado
		if talhao.DataColheita != nil && talhao.DataColheita.Year() == ano {
			if talhao.ProdutividadeReal.GreaterThan(decimal.Zero) {
				producao := talhao.ProdutividadeReal.Mul(talhao.Area)
				producaoTotal = producaoTotal.Add(producao)
				areaTotal = areaTotal.Add(talhao.Area)
			}
		}
	}

	if areaTotal.IsZero() {
		return decimal.Zero
	}

	return producaoTotal.Div(areaTotal)
}

// CalcularEficienciaOperacional calcula a eficiência operacional
func CalcularEficienciaOperacional(tarefas []models.Tarefa, periodo time.Duration) decimal.Decimal {
	if len(tarefas) == 0 {
		return decimal.Zero
	}

	agora := time.Now()
	inicioPeriodo := agora.Add(-periodo)

	tarefasDoPeriodo := 0
	tarefasConcluidas := 0
	tarefasAtrasadas := 0

	for _, tarefa := range tarefas {
		if tarefa.DataInicio.After(inicioPeriodo) {
			tarefasDoPeriodo++

			if tarefa.Status == "Concluído" {
				tarefasConcluidas++
			}

			if tarefa.DataInicio.Before(agora) && tarefa.Status != "Concluído" {
				tarefasAtrasadas++
			}
		}
	}

	if tarefasDoPeriodo == 0 {
		return decimal.Zero
	}

	// Calcular eficiência: (concluídas / total) * peso_conclusao - (atrasadas / total) * peso_atraso
	pesoConclusao := decimal.NewFromFloat(0.7)
	pesoAtraso := decimal.NewFromFloat(0.3)

	taxaConclusao := decimal.NewFromInt(int64(tarefasConcluidas)).
		Div(decimal.NewFromInt(int64(tarefasDoPeriodo))).
		Mul(pesoConclusao)

	taxaAtraso := decimal.NewFromInt(int64(tarefasAtrasadas)).
		Div(decimal.NewFromInt(int64(tarefasDoPeriodo))).
		Mul(pesoAtraso)

	eficiencia := taxaConclusao.Sub(taxaAtraso).Mul(decimal.NewFromInt(100))

	// Garantir que não seja negativo
	if eficiencia.LessThan(decimal.Zero) {
		return decimal.Zero
	}

	// Limitar a 100%
	cem := decimal.NewFromInt(100)
	if eficiencia.GreaterThan(cem) {
		return cem
	}

	return eficiencia
}

// CalcularIndiceQualidadeSolo calcula um índice de qualidade do solo
func CalcularIndiceQualidadeSolo(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var pontuacaoTotal decimal.Decimal
	talhoesComDados := 0

	for _, talhao := range talhoes {
		if !talhao.PHSolo.IsZero() {
			pontuacao := decimal.Zero

			// Avaliar pH (peso 40%)
			ph := talhao.PHSolo
			if ph.GreaterThanOrEqual(decimal.NewFromFloat(6.0)) &&
				ph.LessThanOrEqual(decimal.NewFromFloat(7.0)) {
				pontuacao = pontuacao.Add(decimal.NewFromInt(40))
			} else if ph.GreaterThanOrEqual(decimal.NewFromFloat(5.5)) &&
				ph.LessThanOrEqual(decimal.NewFromFloat(7.5)) {
				pontuacao = pontuacao.Add(decimal.NewFromInt(25))
			} else {
				pontuacao = pontuacao.Add(decimal.NewFromInt(10))
			}

			// Avaliar tipo de solo (peso 30%)
			tipoSolo := talhao.TipoSolo
			solosExcelentes := []string{"Latossolo Vermelho", "Terra Roxa", "Nitossolo"}
			solosBons := []string{"Latossolo Amarelo", "Argissolo", "Cambissolo"}

			pontuacaoSolo := decimal.NewFromInt(10) // valor padrão
			for _, excelente := range solosExcelentes {
				if tipoSolo == excelente {
					pontuacaoSolo = decimal.NewFromInt(30)
					break
				}
			}
			if pontuacaoSolo.Equal(decimal.NewFromInt(10)) {
				for _, bom := range solosBons {
					if tipoSolo == bom {
						pontuacaoSolo = decimal.NewFromInt(20)
						break
					}
				}
			}
			pontuacao = pontuacao.Add(pontuacaoSolo)

			// Avaliar produtividade relativa (peso 30%)
			if talhao.ProdutividadeReal.GreaterThan(talhao.ProdutividadeEsp) {
				pontuacao = pontuacao.Add(decimal.NewFromInt(30))
			} else if talhao.ProdutividadeReal.GreaterThanOrEqual(
				talhao.ProdutividadeEsp.Mul(decimal.NewFromFloat(0.8))) {
				pontuacao = pontuacao.Add(decimal.NewFromInt(20))
			} else {
				pontuacao = pontuacao.Add(decimal.NewFromInt(10))
			}

			pontuacaoTotal = pontuacaoTotal.Add(pontuacao)
			talhoesComDados++
		}
	}

	if talhoesComDados == 0 {
		return decimal.Zero
	}

	return pontuacaoTotal.Div(decimal.NewFromInt(int64(talhoesComDados)))
}

// CalcularTendenciaProducao calcula a tendência de produção (crescimento/declínio)
func CalcularTendenciaProducao(producaoHistorica []decimal.Decimal) decimal.Decimal {
	n := len(producaoHistorica)
	if n < 2 {
		return decimal.Zero
	}

	// Calcular regressão linear simples para determinar tendência
	var somaX, somaY, somaXY, somaX2 decimal.Decimal

	for i, y := range producaoHistorica {
		x := decimal.NewFromInt(int64(i + 1))
		somaX = somaX.Add(x)
		somaY = somaY.Add(y)
		somaXY = somaXY.Add(x.Mul(y))
		somaX2 = somaX2.Add(x.Mul(x))
	}

	nDecimal := decimal.NewFromInt(int64(n))

	// Coeficiente angular (slope)
	numerador := nDecimal.Mul(somaXY).Sub(somaX.Mul(somaY))
	denominador := nDecimal.Mul(somaX2).Sub(somaX.Mul(somaX))

	if denominador.IsZero() {
		return decimal.Zero
	}

	slope := numerador.Div(denominador)

	// Converter para porcentagem de tendência
	if !somaY.IsZero() {
		tendencia := slope.Div(somaY.Div(nDecimal)).Mul(decimal.NewFromInt(100))
		return tendencia
	}

	return decimal.Zero
}

// CalcularRiscoOperacional calcula o risco operacional baseado em vários fatores
func CalcularRiscoOperacional(
	talhoes []models.Talhao,
	estoque []models.EstoqueItem,
	alertasClima []models.AlertaClimatico,
) decimal.Decimal {
	riscoTotal := decimal.Zero

	// Risco por estoque baixo (peso 30%)
	itensComEstoqueBaixo := 0
	for _, item := range estoque {
		if item.Quantidade.LessThan(item.QuantidadeMin) {
			itensComEstoqueBaixo++
		}
	}

	if len(estoque) > 0 {
		riscoEstoque := decimal.NewFromInt(int64(itensComEstoqueBaixo)).
			Div(decimal.NewFromInt(int64(len(estoque)))).
			Mul(decimal.NewFromInt(30))
		riscoTotal = riscoTotal.Add(riscoEstoque)
	}

	// Risco por alertas climáticos (peso 40%)
	alertasAltos := 0
	for _, alerta := range alertasClima {
		if alerta.Severidade == "Alta" || alerta.Severidade == "Crítica" {
			alertasAltos++
		}
	}

	if len(alertasClima) > 0 {
		riscoClima := decimal.NewFromInt(int64(alertasAltos)).
			Div(decimal.NewFromInt(int64(len(alertasClima)))).
			Mul(decimal.NewFromInt(40))
		riscoTotal = riscoTotal.Add(riscoClima)
	}

	// Risco por concentração de culturas (peso 30%)
	culturas := make(map[string]int)
	for _, talhao := range talhoes {
		culturas[talhao.Cultura]++
	}

	if len(talhoes) > 0 {
		maxConcentracao := 0
		for _, count := range culturas {
			if count > maxConcentracao {
				maxConcentracao = count
			}
		}

		concentracao := decimal.NewFromInt(int64(maxConcentracao)).
			Div(decimal.NewFromInt(int64(len(talhoes))))

		if concentracao.GreaterThan(decimal.NewFromFloat(0.7)) {
			riscoTotal = riscoTotal.Add(decimal.NewFromInt(30))
		} else if concentracao.GreaterThan(decimal.NewFromFloat(0.5)) {
			riscoTotal = riscoTotal.Add(decimal.NewFromInt(20))
		} else {
			riscoTotal = riscoTotal.Add(decimal.NewFromInt(10))
		}
	}

	return riscoTotal
}

// CalcularProdutividadeEsperadaSafra calcula a produtividade esperada para a próxima safra
func CalcularProdutividadeEsperadaSafra(
	talhoes []models.Talhao,
	historicoProducao []decimal.Decimal,
) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	// Base: média da produtividade esperada dos talhões
	var somaProducaoEsperada decimal.Decimal
	var areaTotal decimal.Decimal

	for _, talhao := range talhoes {
		producao := talhao.ProdutividadeEsp.Mul(talhao.Area)
		somaProducaoEsperada = somaProducaoEsperada.Add(producao)
		areaTotal = areaTotal.Add(talhao.Area)
	}

	produtividadeBase := decimal.Zero
	if !areaTotal.IsZero() {
		produtividadeBase = somaProducaoEsperada.Div(areaTotal)
	}

	// Ajustar baseado na tendência histórica
	if len(historicoProducao) >= 3 {
		tendencia := CalcularTendenciaProducao(historicoProducao)
		fatorTendencia := decimal.NewFromInt(1).Add(tendencia.Div(decimal.NewFromInt(100)))

		// Limitar o fator de tendência para evitar projeções irrealistas
		if fatorTendencia.GreaterThan(decimal.NewFromFloat(1.2)) {
			fatorTendencia = decimal.NewFromFloat(1.2)
		} else if fatorTendencia.LessThan(decimal.NewFromFloat(0.8)) {
			fatorTendencia = decimal.NewFromFloat(0.8)
		}

		produtividadeBase = produtividadeBase.Mul(fatorTendencia)
	}

	return produtividadeBase
}

// CalcularIndicadorSaude calcula um indicador geral de saúde da fazenda
func CalcularIndicadorSaude(
	talhoes []models.Talhao,
	estoque []models.EstoqueItem,
	tarefas []models.Tarefa,
	transacoes []models.FinanceiroTransacao,
) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	pontuacaoTotal := decimal.Zero

	// Saúde dos talhões (25%)
	talhoesAtivos := 0
	for _, talhao := range talhoes {
		if talhao.Status != "Pousio" {
			talhoesAtivos++
		}
	}
	saudeTalhoes := decimal.NewFromInt(int64(talhoesAtivos)).
		Div(decimal.NewFromInt(int64(len(talhoes)))).
		Mul(decimal.NewFromInt(25))
	pontuacaoTotal = pontuacaoTotal.Add(saudeTalhoes)

	// Saúde do estoque (25%)
	saudeEstoque := CalcularEficienciaEstoque(estoque).
		Mul(decimal.NewFromFloat(0.25))
	pontuacaoTotal = pontuacaoTotal.Add(saudeEstoque)

	// Eficiência operacional (25%)
	eficienciaOp := CalcularEficienciaOperacional(tarefas, 30*24*time.Hour).
		Mul(decimal.NewFromFloat(0.25))
	pontuacaoTotal = pontuacaoTotal.Add(eficienciaOp)

	// Saúde financeira (25%)
	saudeFinanceira := calcularSaudeFinanceira(transacoes).
		Mul(decimal.NewFromFloat(0.25))
	pontuacaoTotal = pontuacaoTotal.Add(saudeFinanceira)

	return pontuacaoTotal
}

// calcularSaudeFinanceira é uma função auxiliar para calcular saúde financeira
func calcularSaudeFinanceira(transacoes []models.FinanceiroTransacao) decimal.Decimal {
	if len(transacoes) == 0 {
		return decimal.NewFromInt(50) // Neutro
	}

	agora := time.Now()
	inicioMes := time.Date(agora.Year(), agora.Month(), 1, 0, 0, 0, 0, agora.Location())

	var receitas, custos decimal.Decimal

	for _, transacao := range transacoes {
		if transacao.CreatedAt.After(inicioMes) {
			if transacao.Tipo == "Receita" {
				receitas = receitas.Add(transacao.Valor)
			} else if transacao.Tipo == "Despesa" {
				custos = custos.Add(transacao.Valor)
			}
		}
	}

	if custos.IsZero() {
		if receitas.GreaterThan(decimal.Zero) {
			return decimal.NewFromInt(100)
		}
		return decimal.NewFromInt(50)
	}

	margemLucro := CalcularMargemLucro(receitas, custos)

	// Converter margem em score de saúde
	if margemLucro.GreaterThan(decimal.NewFromInt(30)) {
		return decimal.NewFromInt(100)
	} else if margemLucro.GreaterThan(decimal.NewFromInt(15)) {
		return decimal.NewFromInt(80)
	} else if margemLucro.GreaterThan(decimal.NewFromInt(5)) {
		return decimal.NewFromInt(60)
	} else if margemLucro.GreaterThan(decimal.Zero) {
		return decimal.NewFromInt(40)
	} else {
		return decimal.NewFromInt(20)
	}
}

// CalcularPotencialMelhoria identifica áreas com maior potencial de melhoria
func CalcularPotencialMelhoria(
	talhoes []models.Talhao,
	estoque []models.EstoqueItem,
	tarefas []models.Tarefa,
) map[string]decimal.Decimal {
	melhorias := make(map[string]decimal.Decimal)

	// Potencial de melhoria na produtividade
	var gapProdutividade decimal.Decimal
	var areaTotal decimal.Decimal

	for _, talhao := range talhoes {
		if talhao.ProdutividadeReal.GreaterThan(decimal.Zero) &&
			talhao.ProdutividadeEsp.GreaterThan(talhao.ProdutividadeReal) {
			gap := talhao.ProdutividadeEsp.Sub(talhao.ProdutividadeReal)
			gapPonderado := gap.Mul(talhao.Area)
			gapProdutividade = gapProdutividade.Add(gapPonderado)
			areaTotal = areaTotal.Add(talhao.Area)
		}
	}

	if !areaTotal.IsZero() {
		melhorias["produtividade"] = gapProdutividade.Div(areaTotal)
	}

	// Potencial de melhoria no estoque
	itensAbaixoMinimo := 0
	for _, item := range estoque {
		if item.Quantidade.LessThan(item.QuantidadeMin) {
			itensAbaixoMinimo++
		}
	}

	if len(estoque) > 0 {
		melhorias["estoque"] = decimal.NewFromInt(int64(itensAbaixoMinimo)).
			Div(decimal.NewFromInt(int64(len(estoque)))).
			Mul(decimal.NewFromInt(100))
	}

	// Potencial de melhoria operacional
	tarefasAtrasadas := 0
	agora := time.Now()

	for _, tarefa := range tarefas {
		if tarefa.DataInicio.Before(agora) && tarefa.Status != "Concluído" {
			tarefasAtrasadas++
		}
	}

	if len(tarefas) > 0 {
		melhorias["operacional"] = decimal.NewFromInt(int64(tarefasAtrasadas)).
			Div(decimal.NewFromInt(int64(len(tarefas)))).
			Mul(decimal.NewFromInt(100))
	}

	return melhorias
}

// CalculateTrend calculates trend between two values
func CalculateTrend(previous, current decimal.Decimal) string {
	if previous.IsZero() {
		if current.GreaterThan(decimal.Zero) {
			return "crescente"
		}
		return "estavel"
	}

	difference := current.Sub(previous)
	percentChange := difference.Div(previous).Mul(decimal.NewFromInt(100))

	if percentChange.GreaterThan(decimal.NewFromFloat(5)) {
		return "crescente"
	} else if percentChange.LessThan(decimal.NewFromFloat(-5)) {
		return "decrescente"
	}
	return "estavel"
}

// CalculateFinancialAnalytics calculates comprehensive financial analytics for a user
func CalculateFinancialAnalytics(userID string, dataInicio, dataFim time.Time) map[string]interface{} {
	analytics := make(map[string]interface{})

	// Calculate total revenue and expenses
	var totalReceitas, totalDespesas decimal.Decimal

	// This would need database access, but for now return placeholder structure
	// In real implementation, you would query FinanceiroTransacao table

	analytics["periodo"] = map[string]interface{}{
		"inicio": dataInicio.Format("2006-01-02"),
		"fim":    dataFim.Format("2006-01-02"),
	}

	analytics["resumo"] = map[string]interface{}{
		"total_receitas": totalReceitas,
		"total_despesas": totalDespesas,
		"saldo_liquido":  totalReceitas.Sub(totalDespesas),
		"margem_lucro":   CalcularMargemLucro(totalReceitas, totalDespesas),
	}

	analytics["categorias"] = map[string]interface{}{
		"insumos":      decimal.Zero,
		"mao_de_obra":  decimal.Zero,
		"combustivel":  decimal.Zero,
		"equipamentos": decimal.Zero,
		"vendas":       decimal.Zero,
		"outros":       decimal.Zero,
	}

	analytics["tendencias"] = map[string]interface{}{
		"receitas": "estavel",
		"despesas": "estavel",
		"margem":   "estavel",
	}

	return analytics
}
