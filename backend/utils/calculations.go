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

	var totalProdutividadePonderada decimal.Decimal
	var totalAreaComProducao decimal.Decimal

	for _, talhao := range talhoes {
		if talhao.ProdutividadeReal.GreaterThan(decimal.Zero) && talhao.Area.GreaterThan(decimal.Zero) {
			produtividadePonderada := talhao.ProdutividadeReal.Mul(talhao.Area)
			totalProdutividadePonderada = totalProdutividadePonderada.Add(produtividadePonderada)
			totalAreaComProducao = totalAreaComProducao.Add(talhao.Area)
		}
	}

	if totalAreaComProducao.IsZero() {
		return decimal.Zero
	}

	return totalProdutividadePonderada.Div(totalAreaComProducao)
}

// CalcularAreaTotalCultivada calcula a área total dos talhões fornecidos.
func CalcularAreaTotalCultivada(talhoes []models.Talhao) decimal.Decimal {
	var totalArea decimal.Decimal
	for _, talhao := range talhoes {
		totalArea = totalArea.Add(talhao.Area)
	}
	return totalArea
}

// CalcularCustoMedioPorHectare calcula o custo médio por hectare
func CalcularCustoMedioPorHectare(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalCusto decimal.Decimal
	var totalAreaComCusto decimal.Decimal

	for _, talhao := range talhoes {
		// Considerar apenas talhões com custo e área definidos
		if talhao.CustoHectare.GreaterThan(decimal.Zero) && talhao.Area.GreaterThan(decimal.Zero) {
			custoPonderado := talhao.CustoHectare.Mul(talhao.Area)
			totalCusto = totalCusto.Add(custoPonderado)
			totalAreaComCusto = totalAreaComCusto.Add(talhao.Area)
		}
	}

	if totalAreaComCusto.IsZero() {
		return decimal.Zero
	}

	return totalCusto.Div(totalAreaComCusto)
}

// CalcularMargemLucro calcula a margem de lucro baseada em receita e custos
func CalcularMargemLucro(receita, custo decimal.Decimal) decimal.Decimal {
	if receita.IsZero() {
		// Se não há receita, a margem de lucro não pode ser calculada (divisão por zero)
		// ou pode ser considerada -100% se houver custos.
		// Para evitar divisão por zero, retornamos zero ou um valor específico.
		return decimal.Zero
	}

	lucro := receita.Sub(custo)
	margem := lucro.Div(receita).Mul(decimal.NewFromInt(100))

	return margem.RoundBank(2) // Arredonda para 2 casas decimais
}

// CalcularEficienciaEstoque calcula a eficiência do estoque
func CalcularEficienciaEstoque(itens []models.EstoqueItem) decimal.Decimal {
	if len(itens) == 0 {
		return decimal.NewFromInt(100) // 100% eficiente se não há itens
	}

	itensAcimaMinimoCount := 0
	totalItensConsiderados := 0 // Itens que têm uma quantidade mínima definida > 0

	for _, item := range itens {
		if item.QuantidadeMin.GreaterThan(decimal.Zero) {
			totalItensConsiderados++
			if item.Quantidade.GreaterThanOrEqual(item.QuantidadeMin) {
				itensAcimaMinimoCount++
			}
		}
	}

	if totalItensConsiderados == 0 {
		return decimal.NewFromInt(100) // Se nenhum item tem mínimo, considera 100% eficiente nesse critério
	}

	eficiencia := decimal.NewFromInt(int64(itensAcimaMinimoCount)).
		Div(decimal.NewFromInt(int64(totalItensConsiderados))).
		Mul(decimal.NewFromInt(100))

	return eficiencia.RoundBank(2)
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
		if tarefa.Status == "Concluído" || tarefa.Status == "Concluída" {
			tarefasConcluidasCount++
		}
	}

	porcentagem := decimal.NewFromInt(int64(tarefasConcluidasCount)).
		Div(decimal.NewFromInt(int64(totalTarefas))).
		Mul(decimal.NewFromInt(100))

	return porcentagem.RoundBank(2)
}

// CalcularIndiceSustentabilidade calcula um índice de sustentabilidade
func CalcularIndiceSustentabilidade(talhoes []models.Talhao, sistemasIrrigacao []models.SistemaIrrigacao) decimal.Decimal {
	pontuacaoTotal := decimal.Zero
	maxPontuacaoPossivel := decimal.Zero

	// Fator 1: Diversificação de culturas (Peso: 25)
	culturas := make(map[string]bool)
	if len(talhoes) > 0 {
		for _, talhao := range talhoes {
			culturas[talhao.Cultura] = true
		}
		numCulturas := len(culturas)
		if numCulturas == 1 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(10))
		} else if numCulturas == 2 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(20))
		} else if numCulturas >= 3 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(25))
		}
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
	}

	// Fator 2: Eficiência da irrigação (Peso: 25)
	if len(sistemasIrrigacao) > 0 {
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
			pontuacaoTotal = pontuacaoTotal.Add(eficienciaIrrigacao)
		}
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
	}

	// Fator 3: Manejo do pH do solo (Peso: 25)
	if len(talhoes) > 0 {
		talhoesComPHOtimo := 0
		for _, talhao := range talhoes {
			if talhao.PHSolo.GreaterThanOrEqual(decimal.NewFromFloat(6.0)) &&
				talhao.PHSolo.LessThanOrEqual(decimal.NewFromFloat(7.5)) {
				talhoesComPHOtimo++
			}
		}
		if len(talhoes) > 0 {
			phOtimo := decimal.NewFromInt(int64(talhoesComPHOtimo)).
				Div(decimal.NewFromInt(int64(len(talhoes)))).
				Mul(decimal.NewFromInt(25))
			pontuacaoTotal = pontuacaoTotal.Add(phOtimo)
		}
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
	}

	// Fator 4: Rotação de culturas (Peso: 25) - Simplificado: variedade de culturas ao longo do tempo (requer histórico)
	// Para uma implementação simples, podemos verificar se há mais de uma cultura principal nos talhões ativos.
	// Uma implementação mais robusta exigiria dados históricos de plantio por talhão.
	// Aqui, vamos reusar a contagem de `culturas` do Fator 1 como proxy.
	if len(talhoes) > 0 && !maxPontuacaoPossivel.Equal(decimal.NewFromInt(75)) { // Se já não foi adicionado ao maxPontuacaoPossivel
		numCulturas := len(culturas)
		if numCulturas >= 3 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(25))
		} else if numCulturas == 2 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(15))
		} else {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(5))
		}
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
	}

	if maxPontuacaoPossivel.IsZero() {
		return decimal.Zero
	}

	return pontuacaoTotal.Div(maxPontuacaoPossivel).Mul(decimal.NewFromInt(100)).RoundBank(2)
}

// CalcularROI calcula o retorno sobre investimento
func CalcularROI(receitaTotal, custoTotalInvestimento decimal.Decimal) decimal.Decimal {
	if custoTotalInvestimento.IsZero() {
		return decimal.Zero
	}

	ganho := receitaTotal.Sub(custoTotalInvestimento)
	roi := ganho.Div(custoTotalInvestimento).Mul(decimal.NewFromInt(100))

	return roi.RoundBank(2)
}

// CalcularTempoMedioColheita calcula o tempo médio até a colheita em dias
func CalcularTempoMedioColheita(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalDias decimal.Decimal
	var talhoesComDatas int
	now := time.Now()

	for _, talhao := range talhoes {
		if talhao.DataColheitaPrev != nil && talhao.DataColheitaPrev.After(now) {
			dias := decimal.NewFromFloat(talhao.DataColheitaPrev.Sub(now).Hours() / 24)
			totalDias = totalDias.Add(dias)
			talhoesComDatas++
		}
	}

	if talhoesComDatas == 0 {
		return decimal.Zero
	}

	return totalDias.Div(decimal.NewFromInt(int64(talhoesComDatas))).RoundBank(0)
}

// CalcularConsumoMedioAgua calcula o consumo médio de água por hectare (em m³ ou mm, dependendo da unidade de VolumeAplicado)
func CalcularConsumoMedioAgua(sistemas []models.SistemaIrrigacao, talhoes []models.Talhao) decimal.Decimal {
	if len(sistemas) == 0 || len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalVolume decimal.Decimal
	var totalArea decimal.Decimal

	// Mapear sistemas por talhão para calcular consumo por área
	for _, sistema := range sistemas {
		for _, talhao := range talhoes {
			if talhao.ID == sistema.TalhaoID && sistema.VolumeAplicado.GreaterThan(decimal.Zero) {
				totalVolume = totalVolume.Add(sistema.VolumeAplicado)
				totalArea = totalArea.Add(talhao.Area)
				break
			}
		}
	}

	if totalArea.IsZero() {
		return decimal.Zero
	}

	return totalVolume.Div(totalArea).RoundBank(2)
}

// CalcularIndiceProducaoAnual calcula índice de produção anual (produtividade média no ano)
func CalcularIndiceProducaoAnual(talhoes []models.Talhao, ano int) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalProducao decimal.Decimal
	var totalArea decimal.Decimal

	for _, talhao := range talhoes {
		// Verificar se a colheita foi no ano especificado
		if talhao.DataColheita != nil && talhao.DataColheita.Year() == ano {
			if talhao.ProdutividadeReal.GreaterThan(decimal.Zero) {
				producao := talhao.ProdutividadeReal.Mul(talhao.Area)
				totalProducao = totalProducao.Add(producao)
				totalArea = totalArea.Add(talhao.Area)
			}
		}
	}

	if totalArea.IsZero() {
		return decimal.Zero
	}

	return totalProducao.Div(totalArea).RoundBank(2)
}

// CalcularEficienciaOperacional calcula a eficiência operacional com base em tarefas
func CalcularEficienciaOperacional(tarefas []models.Tarefa, periodoConsiderado time.Duration) decimal.Decimal {
	if len(tarefas) == 0 {
		return decimal.NewFromInt(100)
	}

	tarefasRelevantes := 0
	tarefasConcluidasNoPrazo := 0
	agora := time.Now()
	dataLimite := agora.Add(-periodoConsiderado)

	for _, tarefa := range tarefas {
		// Considerar apenas tarefas dentro do período
		if tarefa.DataInicio.After(dataLimite) {
			tarefasRelevantes++

			// Verificar se foi concluída no prazo
			if tarefa.Status == "Concluído" || tarefa.Status == "Concluída" {
				if tarefa.DataPrevista != nil && tarefa.DataFim != nil {
					if tarefa.DataFim.Before(*tarefa.DataPrevista) || tarefa.DataFim.Equal(*tarefa.DataPrevista) {
						tarefasConcluidasNoPrazo++
					}
				} else {
					// Se não há data prevista, considerar como no prazo se concluída
					tarefasConcluidasNoPrazo++
				}
			}
		}
	}

	if tarefasRelevantes == 0 {
		return decimal.NewFromInt(100)
	}

	// Fórmula simples: (Concluídas no Prazo / Total de Tarefas Relevantes no Período) * 100
	eficiencia := decimal.NewFromInt(int64(tarefasConcluidasNoPrazo)).
		Div(decimal.NewFromInt(int64(tarefasRelevantes))).
		Mul(decimal.NewFromInt(100))

	return eficiencia.RoundBank(2)
}

// CalcularIndiceQualidadeSolo calcula um índice de qualidade do solo
func CalcularIndiceQualidadeSolo(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var pontuacaoTotal decimal.Decimal
	talhoesComDados := 0

	for _, talhao := range talhoes {
		if talhao.PHSolo.GreaterThan(decimal.Zero) {
			var pontuacao decimal.Decimal

			// pH ideal entre 6.0 e 7.5
			if talhao.PHSolo.GreaterThanOrEqual(decimal.NewFromFloat(6.0)) &&
				talhao.PHSolo.LessThanOrEqual(decimal.NewFromFloat(7.5)) {
				pontuacao = decimal.NewFromInt(100)
			} else if talhao.PHSolo.GreaterThanOrEqual(decimal.NewFromFloat(5.5)) &&
				talhao.PHSolo.LessThanOrEqual(decimal.NewFromFloat(8.0)) {
				pontuacao = decimal.NewFromInt(75)
			} else if talhao.PHSolo.GreaterThanOrEqual(decimal.NewFromFloat(5.0)) &&
				talhao.PHSolo.LessThanOrEqual(decimal.NewFromFloat(8.5)) {
				pontuacao = decimal.NewFromInt(50)
			} else {
				pontuacao = decimal.NewFromInt(25)
			}

			pontuacaoTotal = pontuacaoTotal.Add(pontuacao)
			talhoesComDados++
		}
	}

	if talhoesComDados == 0 {
		return decimal.Zero
	}

	// Média das pontuações dos talhões
	return pontuacaoTotal.Div(decimal.NewFromInt(int64(talhoesComDados))).RoundBank(2)
}

// CalcularTendenciaProducao calcula a tendência de produção (crescimento/declínio) em %
// historicoProducao: uma série de valores de produtividade (ex: por safra, por ano)
func CalcularTendenciaProducao(historicoProducao []decimal.Decimal) decimal.Decimal {
	if len(historicoProducao) < 2 {
		return decimal.Zero
	}

	// Usar regressão linear simples: y = a + bx
	// b (slope) indica a tendência.
	n := len(historicoProducao)
	sumX := decimal.Zero
	sumY := decimal.Zero
	sumXY := decimal.Zero
	sumX2 := decimal.Zero

	for i, y := range historicoProducao {
		x := decimal.NewFromInt(int64(i + 1))
		sumX = sumX.Add(x)
		sumY = sumY.Add(y)
		sumXY = sumXY.Add(x.Mul(y))
		sumX2 = sumX2.Add(x.Mul(x))
	}

	nDecimal := decimal.NewFromInt(int64(n))
	numerador := nDecimal.Mul(sumXY).Sub(sumX.Mul(sumY))
	denominador := nDecimal.Mul(sumX2).Sub(sumX.Mul(sumX))

	if denominador.IsZero() {
		return decimal.Zero
	}

	slope := numerador.Div(denominador)

	// Para expressar como % de mudança por período, em relação à média da produção
	mediaProducao := sumY.Div(nDecimal)
	if mediaProducao.IsZero() {
		return decimal.Zero
	}

	tendenciaPercent := slope.Div(mediaProducao).Mul(decimal.NewFromInt(100))
	return tendenciaPercent.RoundBank(2)
}

// CalcularRiscoOperacional calcula o risco operacional baseado em vários fatores (escala 0-100)
func CalcularRiscoOperacional(
	talhoes []models.Talhao,
	estoque []models.EstoqueItem,
	alertasClimaAtivos []models.AlertaClimatico, // Apenas alertas ativos e relevantes
	tarefasAtrasadas []models.Tarefa, // Apenas tarefas críticas/altas atrasadas
) decimal.Decimal {
	risco := decimal.Zero

	// Risco por estoque baixo (Peso: 30)
	if len(estoque) > 0 {
		itensAbaixoMinimo := 0
		for _, item := range estoque {
			if item.QuantidadeMin.GreaterThan(decimal.Zero) && item.Quantidade.LessThan(item.QuantidadeMin) {
				itensAbaixoMinimo++
			}
		}
		riscoEstoque := decimal.NewFromInt(int64(itensAbaixoMinimo)).
			Div(decimal.NewFromInt(int64(len(estoque)))).
			Mul(decimal.NewFromInt(30))
		risco = risco.Add(riscoEstoque)
	}

	// Risco por alertas climáticos (Peso: 40)
	// Assumindo que `alertasClimaAtivos` já são filtrados por relevância.
	// O risco pode ser a contagem de alertas ou uma soma ponderada pela severidade.
	numAlertas := len(alertasClimaAtivos)
	if numAlertas > 0 {
		// Risco máximo se mais de 3 alertas ativos
		if numAlertas >= 3 {
			risco = risco.Add(decimal.NewFromInt(40))
		} else {
			riscoClima := decimal.NewFromInt(int64(numAlertas)).
				Div(decimal.NewFromInt(3)).
				Mul(decimal.NewFromInt(40))
			risco = risco.Add(riscoClima)
		}
	}

	// Risco por tarefas críticas atrasadas (Peso: 30)
	if len(tarefasAtrasadas) > 0 {
		// Considerar máximo 5 tarefas para risco total
		numTarefasAtrasadas := len(tarefasAtrasadas)
		if numTarefasAtrasadas >= 5 {
			risco = risco.Add(decimal.NewFromInt(30))
		} else {
			riscoTarefas := decimal.NewFromInt(int64(numTarefasAtrasadas)).
				Div(decimal.NewFromInt(5)).
				Mul(decimal.NewFromInt(30))
			risco = risco.Add(riscoTarefas)
		}
	}

	// Normalizar o risco para a escala 0-100, caso os pesos não somem 100 ou nem todos os fatores contribuam.
	// No exemplo, se todos os pesos (30+40+30=100) forem usados, riscoTotal já está na escala.
	// Se um fator não contribui (ex: sem estoque), seu peso não é adicionado.
	// A normalização seria (riscoTotal / pesoTotalEfetivo) * 100, mas aqui o riscoTotal já é a soma dos riscos ponderados.
	// Garantir que não exceda 100.
	if risco.GreaterThan(decimal.NewFromInt(100)) {
		risco = decimal.NewFromInt(100)
	}

	return risco.RoundBank(2)
}

// CalcularProdutividadeEsperadaSafra calcula a produtividade esperada para a próxima safra
func CalcularProdutividadeEsperadaSafra(
	talhoesPlanejados []models.Talhao, // Talhões com cultura e produtividade esperada definida para a próxima safra
	historicoProdutividadeMediaAnual []decimal.Decimal, // Histórico de produtividade média da fazenda
) decimal.Decimal {
	if len(talhoesPlanejados) == 0 {
		return decimal.Zero
	}

	var produtividadeEsperadaTotal decimal.Decimal
	var areaTotal decimal.Decimal

	for _, talhao := range talhoesPlanejados {
		if talhao.ProdutividadeEsp.GreaterThan(decimal.Zero) && talhao.Area.GreaterThan(decimal.Zero) {
			produtividadeEsperadaPonderada := talhao.ProdutividadeEsp.Mul(talhao.Area)
			produtividadeEsperadaTotal = produtividadeEsperadaTotal.Add(produtividadeEsperadaPonderada)
			areaTotal = areaTotal.Add(talhao.Area)
		}
	}

	if areaTotal.IsZero() {
		return decimal.Zero
	}

	produtividadeEsperadaMedia := produtividadeEsperadaTotal.Div(areaTotal)

	// Ajustar baseado na tendência histórica, se disponível
	if len(historicoProdutividadeMediaAnual) > 1 {
		tendencia := CalcularTendenciaProducao(historicoProdutividadeMediaAnual)
		// Aplicar ajuste da tendência (limitado a ±20%)
		if tendencia.GreaterThan(decimal.NewFromInt(20)) {
			tendencia = decimal.NewFromInt(20)
		} else if tendencia.LessThan(decimal.NewFromInt(-20)) {
			tendencia = decimal.NewFromInt(-20)
		}

		ajuste := produtividadeEsperadaMedia.Mul(tendencia.Div(decimal.NewFromInt(100)))
		produtividadeEsperadaMedia = produtividadeEsperadaMedia.Add(ajuste)
	}

	return produtividadeEsperadaMedia.RoundBank(2)
}

// CalcularIndicadorSaude calcula um indicador geral de saúde da fazenda (escala 0-100)
func CalcularIndicadorSaude(
	produtividadeMediaSafraAtual decimal.Decimal, // Ex: utils.CalcularProdutividadeMedia(talhoesDaSafra)
	metaProdutividade decimal.Decimal, // Meta de produtividade para a fazenda
	eficienciaEstoque decimal.Decimal, // Ex: utils.CalcularEficienciaEstoque(estoque)
	eficienciaOperacional decimal.Decimal, // Ex: utils.CalcularEficienciaOperacional(tarefasRecentes, 30*24*time.Hour)
	margemLucroAtual decimal.Decimal, // Ex: utils.CalcularMargemLucro(receitasPeriodo, despesasPeriodo)
	metaMargemLucro decimal.Decimal,
) decimal.Decimal {
	saudeTotal := decimal.Zero
	pesoTotal := decimal.Zero

	// Saúde da Produção (Peso: 30)
	if metaProdutividade.GreaterThan(decimal.Zero) {
		saudeProducao := produtividadeMediaSafraAtual.Div(metaProdutividade).Mul(decimal.NewFromInt(100))
		if saudeProducao.GreaterThan(decimal.NewFromInt(100)) {
			saudeProducao = decimal.NewFromInt(100)
		}
		saudeTotal = saudeTotal.Add(saudeProducao.Mul(decimal.NewFromFloat(0.3)))
		pesoTotal = pesoTotal.Add(decimal.NewFromFloat(0.3))
	}

	// Saúde do Estoque (Peso: 20)
	// Eficiência de estoque já é um percentual (0-100)
	saudeTotal = saudeTotal.Add(eficienciaEstoque.Mul(decimal.NewFromFloat(0.2)))
	pesoTotal = pesoTotal.Add(decimal.NewFromFloat(0.2))

	// Saúde Operacional (Peso: 25)
	// Eficiência operacional já é um percentual (0-100)
	saudeTotal = saudeTotal.Add(eficienciaOperacional.Mul(decimal.NewFromFloat(0.25)))
	pesoTotal = pesoTotal.Add(decimal.NewFromFloat(0.25))

	// Saúde Financeira (Peso: 25)
	saudeFinanceira := calcularSaudeFinanceira(margemLucroAtual, metaMargemLucro)
	saudeTotal = saudeTotal.Add(saudeFinanceira.Mul(decimal.NewFromFloat(0.25)))
	pesoTotal = pesoTotal.Add(decimal.NewFromFloat(0.25))

	// Normalizar para 0-100
	if pesoTotal.IsZero() {
		return decimal.Zero
	}

	indicadorSaude := saudeTotal.Div(pesoTotal)
	if indicadorSaude.GreaterThan(decimal.NewFromInt(100)) {
		indicadorSaude = decimal.NewFromInt(100)
	}

	return indicadorSaude.RoundBank(2)
}

// calcularSaudeFinanceira é uma função auxiliar para calcular saúde financeira (0-100)
// Esta função pode ser usada por CalcularIndicadorSaude ou diretamente.
func calcularSaudeFinanceira(margemLucro, metaMargemLucro decimal.Decimal) decimal.Decimal {
	// Converter margem em score de saúde (0-100)
	// Se metaMargemLucro é 20%:
	// margem >= 20% -> 100
	// margem = 10% (metade da meta) -> 50
	// margem = 0% -> 25 (se meta > 0)
	// margem < 0% -> < 25
	if metaMargemLucro.IsZero() { // Se não há meta, uma margem positiva é boa.
		if margemLucro.GreaterThanOrEqual(decimal.Zero) {
			return decimal.NewFromInt(75) // Margem positiva sem meta específica
		} else {
			return decimal.NewFromInt(25) // Prejuízo
		}
	}

	// Com meta definida
	if margemLucro.GreaterThanOrEqual(metaMargemLucro) {
		return decimal.NewFromInt(100)
	}
	// Se a margem está entre 0 e a meta
	if margemLucro.GreaterThanOrEqual(decimal.Zero) {
		// Interpolação linear: score = 50 + 50 * (margem / meta)
		// Ex: meta=20. margem=10 -> 50 + 50 * 0.5 = 75. margem=0 -> 50.
		score := decimal.NewFromInt(50).Add(decimal.NewFromInt(50).Mul(margemLucro.Div(metaMargemLucro)))
		return score.RoundBank(0) // Garante que se lucro >=0, score >=50
	}

	// Margem negativa (prejuízo)
	// Score < 50. Ex: se margem = -meta, score = 0.
	// score = 50 * (1 + margem/meta) (se margem for negativa, margem/meta será negativo)
	// Ex: meta=20, margem=-10 -> 50 * (1 - 0.5) = 25. margem=-20 -> 50 * (1-1) = 0.
	score := decimal.NewFromInt(50).Mul(decimal.NewFromInt(1).Add(margemLucro.Div(metaMargemLucro)))
	if score.LessThan(decimal.Zero) {
		score = decimal.Zero
	}
	return score.RoundBank(0)
}

// CalcularPotencialMelhoria identifica áreas com maior potencial de melhoria (retorna gaps ou %)
func CalcularPotencialMelhoria(
	talhoes []models.Talhao, // Com ProdutividadeReal e ProdutividadeEsp
	estoque []models.EstoqueItem, // Com Quantidade e QuantidadeMin
	tarefas []models.Tarefa, // Com Status, DataPrevista
) map[string]interface{} {
	melhorias := make(map[string]interface{})

	// Potencial de melhoria na produtividade (gap médio em ton/ha)
	var gapProdutividadeTotal decimal.Decimal
	var areaConsideradaProd decimal.Decimal
	for _, talhao := range talhoes {
		if talhao.ProdutividadeEsp.GreaterThan(decimal.Zero) && talhao.ProdutividadeReal.GreaterThan(decimal.Zero) {
			gap := talhao.ProdutividadeEsp.Sub(talhao.ProdutividadeReal)
			if gap.GreaterThan(decimal.Zero) {
				gapPonderado := gap.Mul(talhao.Area)
				gapProdutividadeTotal = gapProdutividadeTotal.Add(gapPonderado)
				areaConsideradaProd = areaConsideradaProd.Add(talhao.Area)
			}
		}
	}
	if !areaConsideradaProd.IsZero() {
		melhorias["produtividade_gap_medio"] = gapProdutividadeTotal.Div(areaConsideradaProd).RoundBank(2)
	} else {
		melhorias["produtividade_gap_medio"] = decimal.Zero
	}

	// Potencial de melhoria no estoque (% de itens abaixo do mínimo)
	itensAbaixoMinimo := 0
	itensComMinimoDefinido := 0
	for _, item := range estoque {
		if item.QuantidadeMin.GreaterThan(decimal.Zero) {
			itensComMinimoDefinido++
			if item.Quantidade.LessThan(item.QuantidadeMin) {
				itensAbaixoMinimo++
			}
		}
	}
	if itensComMinimoDefinido > 0 {
		melhorias["estoque_perc_abaixo_minimo"] = decimal.NewFromInt(int64(itensAbaixoMinimo)).
			Div(decimal.NewFromInt(int64(itensComMinimoDefinido))).
			Mul(decimal.NewFromInt(100)).RoundBank(2)
	} else {
		melhorias["estoque_perc_abaixo_minimo"] = decimal.Zero
	}

	// Potencial de melhoria operacional (% de tarefas atrasadas)
	tarefasAtrasadasCount := 0
	tarefasRelevantesOperacional := 0
	agora := time.Now()
	for _, tarefa := range tarefas {
		// Considerar tarefas que não estão concluídas e cuja data prevista de conclusão já passou
		if tarefa.Status != "Concluído" && tarefa.Status != "Concluída" && tarefa.Status != "Cancelado" && tarefa.Status != "Cancelada" {
			if tarefa.DataPrevista != nil && tarefa.DataPrevista.Before(agora) {
				tarefasAtrasadasCount++
			}
			tarefasRelevantesOperacional++
		}
	}
	if tarefasRelevantesOperacional > 0 {
		melhorias["operacional_perc_tarefas_atrasadas"] = decimal.NewFromInt(int64(tarefasAtrasadasCount)).
			Div(decimal.NewFromInt(int64(tarefasRelevantesOperacional))).
			Mul(decimal.NewFromInt(100)).RoundBank(2)
	} else {
		melhorias["operacional_perc_tarefas_atrasadas"] = decimal.Zero
	}

	return melhorias
}

// CalculateTrend calcula a tendência entre dois valores decimais.
// Retorna "crescente", "decrescente", ou "estavel".
// thresholdPercent: a mudança percentual mínima para ser considerada uma tendência.
func CalculateTrend(previous, current, thresholdPercent decimal.Decimal) string {
	if previous.Equal(current) {
		return "estavel"
	}
	if previous.IsZero() {
		if current.GreaterThan(decimal.Zero) {
			return "crescente"
		}
		if current.LessThan(decimal.Zero) {
			return "decrescente" // Se current for negativo e previous zero
		}
		return "estavel" // Ambos zero, já tratado
	}

	difference := current.Sub(previous)
	// Evitar divisão por zero se previous for muito pequeno e causar overflow em percentChange
	// Usar valor absoluto de previous para cálculo de percentual de mudança
	absPrevious := previous
	if previous.LessThan(decimal.Zero) {
		absPrevious = previous.Neg()
	}
	if absPrevious.IsZero() { // Segurança adicional, embora coberto acima
		return "estavel"
	}

	percentChange := difference.Div(absPrevious).Mul(decimal.NewFromInt(100))

	if percentChange.GreaterThan(thresholdPercent) {
		return "crescente"
	} else if percentChange.LessThan(thresholdPercent.Neg()) {
		return "decrescente"
	}
	return "estavel"
}

// CalculateFinancialAnalytics calcula análises financeiras abrangentes.
// transacoesPeriodoAtual: transações do período de análise.
// transacoesPeriodoAnterior: transações do período imediatamente anterior (opcional, para cálculo de tendências).
func CalculateFinancialAnalytics(
	transacoesPeriodoAtual []models.FinanceiroTransacao,
	transacoesPeriodoAnterior []models.FinanceiroTransacao, // Pode ser nil ou vazio
	dataInicio time.Time,
	dataFim time.Time,
) map[string]interface{} {
	analytics := make(map[string]interface{})

	var totalReceitasAtual, totalDespesasAtual decimal.Decimal
	categoriasContasAtual := make(map[string]decimal.Decimal) // Usar nome da conta para agrupar

	for _, t := range transacoesPeriodoAtual {
		chaveCategoria := "Outras"
		if t.Categoria != "" { // Usar o campo Categoria diretamente
			chaveCategoria = t.Categoria
		}

		if t.Tipo == "Receita" {
			totalReceitasAtual = totalReceitasAtual.Add(t.Valor)
		} else if t.Tipo == "Despesa" {
			totalDespesasAtual = totalDespesasAtual.Add(t.Valor)
			// Para despesas, podemos armazenar como positivo e identificar pelo tipo da conta,
			// ou armazenar como negativo para somar diretamente no saldo.
			// Vamos manter positivo e o frontend/relatório lida com a exibição.
		}

		// Agregar por categoria
		if _, exists := categoriasContasAtual[chaveCategoria]; !exists {
			categoriasContasAtual[chaveCategoria] = decimal.Zero
		}
		categoriasContasAtual[chaveCategoria] = categoriasContasAtual[chaveCategoria].Add(t.Valor)
	}

	analytics["periodo"] = map[string]interface{}{
		"inicio": dataInicio.Format("2006-01-02"),
		"fim":    dataFim.Format("2006-01-02"),
	}

	saldoLiquidoAtual := totalReceitasAtual.Sub(totalDespesasAtual)
	margemLucroAtual := CalcularMargemLucro(totalReceitasAtual, totalDespesasAtual)

	analytics["resumo"] = map[string]interface{}{
		"total_receitas": totalReceitasAtual,
		"total_despesas": totalDespesasAtual,
		"saldo_liquido":  saldoLiquidoAtual,
		"margem_lucro":   margemLucroAtual,
	}

	// Estrutura para categorias com tipo (Receita/Despesa)
	categoriasResultado := make(map[string]map[string]decimal.Decimal) // Ex: {"Venda de Soja": {"Receita": D("1000")}}
	for _, t := range transacoesPeriodoAtual {
		chaveCategoria := "Outras"
		if t.Categoria != "" {
			chaveCategoria = t.Categoria
		}

		if _, ok := categoriasResultado[chaveCategoria]; !ok {
			categoriasResultado[chaveCategoria] = make(map[string]decimal.Decimal)
			categoriasResultado[chaveCategoria]["Receita"] = decimal.Zero
			categoriasResultado[chaveCategoria]["Despesa"] = decimal.Zero
		}
		categoriasResultado[chaveCategoria][t.Tipo] = categoriasResultado[chaveCategoria][t.Tipo].Add(t.Valor)
	}
	analytics["categorias_detalhadas"] = categoriasResultado
	analytics["categorias_somadas"] = categoriasContasAtual // Mantém a versão anterior para compatibilidade ou uso direto

	// Cálculo de Tendências
	var totalReceitasAnterior, totalDespesasAnterior decimal.Decimal
	if len(transacoesPeriodoAnterior) > 0 {
		for _, t := range transacoesPeriodoAnterior {
			if t.Tipo == "Receita" {
				totalReceitasAnterior = totalReceitasAnterior.Add(t.Valor)
			} else if t.Tipo == "Despesa" {
				totalDespesasAnterior = totalDespesasAnterior.Add(t.Valor)
			}
		}
	}

	// saldoLiquidoAnterior := totalReceitasAnterior.Sub(totalDespesasAnterior)
	margemLucroAnterior := CalcularMargemLucro(totalReceitasAnterior, totalDespesasAnterior)
	thresholdTendencia := decimal.NewFromInt(5) // Tendência se > 5% de variação

	analytics["tendencias"] = map[string]interface{}{
		"receitas": CalculateTrend(totalReceitasAnterior, totalReceitasAtual, thresholdTendencia),
		"despesas": CalculateTrend(totalDespesasAnterior, totalDespesasAtual, thresholdTendencia),
		"margem":   CalculateTrend(margemLucroAnterior, margemLucroAtual, thresholdTendencia),
		// "saldo_liquido": CalculateTrend(saldoLiquidoAnterior, saldoLiquidoAtual, thresholdTendencia),
	}

	return analytics
}
