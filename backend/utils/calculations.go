package utils

import (
	"time"

	"agronexus-backend/models"

	"github.com/google/uuid"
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
			custoTotalTalhao := talhao.CustoHectare.Mul(talhao.Area)
			totalCusto = totalCusto.Add(custoTotalTalhao)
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
		if custo.GreaterThan(decimal.Zero) {
			return decimal.NewFromInt(-100) // Perda total se houver custo e nenhuma receita
		}
		return decimal.Zero
	}

	lucro := receita.Sub(custo)
	margem := lucro.Div(receita).Mul(decimal.NewFromInt(100))

	return margem.RoundBank(2) // Arredonda para 2 casas decimais
}

// CalcularEficienciaEstoque calcula a eficiência do estoque
func CalcularEficienciaEstoque(itens []models.EstoqueItem) decimal.Decimal {
	if len(itens) == 0 {
		return decimal.Zero
	}

	itensAcimaMinimoCount := 0
	totalItensConsiderados := 0 // Itens que têm uma quantidade mínima definida > 0

	for _, item := range itens {
		if item.QuantidadeMin.GreaterThan(decimal.Zero) { // Só considera itens com estoque mínimo definido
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
		if item.PrecoUnitario.GreaterThan(decimal.Zero) {
			valorItem := item.Quantidade.Mul(item.PrecoUnitario)
			total = total.Add(valorItem)
		}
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
		if tarefa.Status == "Concluído" || tarefa.Status == "Concluída" { // Considerar variações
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
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
		for _, talhao := range talhoes {
			if talhao.Cultura != "" {
				culturas[talhao.Cultura] = true
			}
		}
		numCulturas := len(culturas)
		if numCulturas >= 3 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(25))
		} else if numCulturas == 2 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(15))
		} else if numCulturas == 1 {
			pontuacaoTotal = pontuacaoTotal.Add(decimal.NewFromInt(5))
		}
	}

	// Fator 2: Eficiência da irrigação (Peso: 25)
	if len(sistemasIrrigacao) > 0 {
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
		sistemasEficientesCount := 0
		for _, sistema := range sistemasIrrigacao {
			// Considerar tipos eficientes
			if sistema.Tipo == "Gotejamento" || sistema.Tipo == "Microaspersão" || sistema.Tipo == "Pivô Central Inteligente" {
				sistemasEficientesCount++
			}
		}
		if len(sistemasIrrigacao) > 0 {
			propEficientes := decimal.NewFromInt(int64(sistemasEficientesCount)).Div(decimal.NewFromInt(int64(len(sistemasIrrigacao))))
			pontuacaoTotal = pontuacaoTotal.Add(propEficientes.Mul(decimal.NewFromInt(25)))
		}
	}

	// Fator 3: Manejo do pH do solo (Peso: 25)
	if len(talhoes) > 0 {
		maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
		solosEquilibradosCount := 0
		talhoesComPH := 0
		for _, talhao := range talhoes {
			if !talhao.PHSolo.IsZero() {
				talhoesComPH++
				// Faixa ideal de pH 6.0 a 7.0
				if talhao.PHSolo.GreaterThanOrEqual(decimal.NewFromFloat(6.0)) && talhao.PHSolo.LessThanOrEqual(decimal.NewFromFloat(7.0)) {
					solosEquilibradosCount++
				}
			}
		}
		if talhoesComPH > 0 {
			propEquilibrados := decimal.NewFromInt(int64(solosEquilibradosCount)).Div(decimal.NewFromInt(int64(talhoesComPH)))
			pontuacaoTotal = pontuacaoTotal.Add(propEquilibrados.Mul(decimal.NewFromInt(25)))
		}
	}

	// Fator 4: Rotação de culturas (Peso: 25) - Simplificado: variedade de culturas ao longo do tempo (requer histórico)
	// Para uma implementação simples, podemos verificar se há mais de uma cultura principal nos talhões ativos.
	// Uma implementação mais robusta exigiria dados históricos de plantio por talhão.
	// Aqui, vamos reusar a contagem de `culturas` do Fator 1 como proxy.
	if len(talhoes) > 0 { // Se já não foi adicionado ao maxPontuacaoPossivel
		if !Contains(maxPontuacaoPossivel.String(), "100") { // Evitar adicionar peso duplicado se Fator 1 já contou
			// Este fator é mais complexo sem histórico.
			// Poderia ser baseado na proporção da cultura dominante. Se < 50%, bom.
			// Por ora, vamos simplificar ou omitir se a lógica for muito complexa sem histórico.
			// Exemplo: se a cultura mais frequente ocupa menos de 70% da área total.
			// maxPontuacaoPossivel = maxPontuacaoPossivel.Add(decimal.NewFromInt(25))
			// ... lógica de rotação ...
		}
	}

	if maxPontuacaoPossivel.IsZero() {
		return decimal.Zero
	}

	return pontuacaoTotal.Div(maxPontuacaoPossivel).Mul(decimal.NewFromInt(100)).RoundBank(2)
}

// CalcularROI calcula o retorno sobre investimento
func CalcularROI(receitaTotal, custoTotalInvestimento decimal.Decimal) decimal.Decimal {
	if custoTotalInvestimento.IsZero() {
		// Se não houve investimento, ROI não é aplicável ou é infinito se houver lucro.
		// Retornar 0 para evitar divisão por zero.
		return decimal.Zero
	}

	lucro := receitaTotal.Sub(custoTotalInvestimento)
	roi := lucro.Div(custoTotalInvestimento).Mul(decimal.NewFromInt(100))

	return roi.RoundBank(2)
}

// CalcularTempoMedioColheita calcula o tempo médio até a colheita em dias
func CalcularTempoMedioColheita(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var totalDias decimal.Decimal
	count := 0
	now := time.Now()

	for _, talhao := range talhoes {
		if talhao.DataColheitaPrev != nil && talhao.DataColheitaPrev.After(now) {
			// Calcular diferença em dias
			dias := decimal.NewFromFloat(talhao.DataColheitaPrev.Sub(now).Hours() / 24)
			totalDias = totalDias.Add(dias)
			count++
		}
	}

	if count == 0 {
		return decimal.Zero
	}

	return totalDias.Div(decimal.NewFromInt(int64(count))).RoundBank(1)
}

// CalcularConsumoMedioAgua calcula o consumo médio de água por hectare (em m³ ou mm, dependendo da unidade de VolumeAplicado)
func CalcularConsumoMedioAgua(sistemas []models.SistemaIrrigacao, talhoes []models.Talhao) decimal.Decimal {
	if len(sistemas) == 0 || len(talhoes) == 0 {
		return decimal.Zero
	}

	var consumoTotalAgua decimal.Decimal
	var areaTotalIrrigada decimal.Decimal

	talhoesMap := make(map[string]models.Talhao)
	for _, t := range talhoes {
		talhoesMap[t.ID.String()] = t
	}

	for _, sistema := range sistemas {
		if sistema.TalhaoID != uuid.Nil {
			talhao, exists := talhoesMap[sistema.TalhaoID.String()]
			if exists && sistema.VolumeAplicadoTotal.GreaterThan(decimal.Zero) && talhao.Area.GreaterThan(decimal.Zero) {
				consumoTotalAgua = consumoTotalAgua.Add(sistema.VolumeAplicadoTotal) // Assumindo VolumeAplicadoTotal no modelo SistemaIrrigacao
				areaTotalIrrigada = areaTotalIrrigada.Add(talhao.Area)
			}
		}
	}

	if areaTotalIrrigada.IsZero() {
		return decimal.Zero
	}

	return consumoTotalAgua.Div(areaTotalIrrigada).RoundBank(2)
}

// CalcularIndiceProducaoAnual calcula índice de produção anual (produtividade média no ano)
func CalcularIndiceProducaoAnual(talhoes []models.Talhao, ano int) decimal.Decimal {
	var producaoTotalNoAno decimal.Decimal
	var areaColhidaNoAno decimal.Decimal

	for _, talhao := range talhoes {
		if talhao.DataColheita != nil && talhao.DataColheita.Year() == ano {
			if talhao.ProdutividadeReal.GreaterThan(decimal.Zero) && talhao.Area.GreaterThan(decimal.Zero) {
				producaoDoTalhao := talhao.ProdutividadeReal.Mul(talhao.Area)
				producaoTotalNoAno = producaoTotalNoAno.Add(producaoDoTalhao)
				areaColhidaNoAno = areaColhidaNoAno.Add(talhao.Area)
			}
		}
	}

	if areaColhidaNoAno.IsZero() {
		return decimal.Zero
	}

	return producaoTotalNoAno.Div(areaColhidaNoAno).RoundBank(2)
}

// CalcularEficienciaOperacional calcula a eficiência operacional com base em tarefas
func CalcularEficienciaOperacional(tarefas []models.Tarefa, periodoConsiderado time.Duration) decimal.Decimal {
	if len(tarefas) == 0 {
		return decimal.Zero // Ou 100 se não há tarefas a serem feitas? Depende da definição.
	}

	agora := time.Now()
	dataLimiteParaConsiderar := agora.Add(-periodoConsiderado)

	tarefasNoPeriodo := 0
	tarefasConcluidasNoPrazo := 0
	// tarefasConcluidasComAtraso := 0
	// tarefasAtrasadasNaoConcluidas := 0

	for _, tarefa := range tarefas {
		// Considerar tarefas que deveriam ter sido iniciadas ou concluídas no período
		dataRelevante := tarefa.DataInicio
		if tarefa.DataConclusaoPrev != nil {
			dataRelevante = *tarefa.DataConclusaoPrev
		}

		if dataRelevante.After(dataLimiteParaConsiderar) || dataRelevante.Equal(dataLimiteParaConsiderar) {
			tarefasNoPeriodo++
			if (tarefa.Status == "Concluído" || tarefa.Status == "Concluída") && tarefa.DataConclusao != nil {
				if tarefa.DataConclusaoPrev != nil && !tarefa.DataConclusao.After(*tarefa.DataConclusaoPrev) {
					tarefasConcluidasNoPrazo++
				}
				// else {
				// 	tarefasConcluidasComAtraso++
				// }
			}
			// else if tarefa.DataConclusaoPrev != nil && agora.After(*tarefa.DataConclusaoPrev) {
			// 	tarefasAtrasadasNaoConcluidas++
			// }
		}
	}

	if tarefasNoPeriodo == 0 {
		return decimal.NewFromInt(100) // Se não há tarefas relevantes no período, eficiência é máxima.
	}

	// Fórmula simples: (Concluídas no Prazo / Total de Tarefas Relevantes no Período) * 100
	eficiencia := decimal.NewFromInt(int64(tarefasConcluidasNoPrazo)).
		Div(decimal.NewFromInt(int64(tarefasNoPeriodo))).
		Mul(decimal.NewFromInt(100))

	return eficiencia.RoundBank(2)
}

// CalcularIndiceQualidadeSolo calcula um índice de qualidade do solo
func CalcularIndiceQualidadeSolo(talhoes []models.Talhao) decimal.Decimal {
	if len(talhoes) == 0 {
		return decimal.Zero
	}

	var pontuacaoTotalAgregada decimal.Decimal
	talhoesComDadosSuficientes := 0

	for _, talhao := range talhoes {
		pontuacaoTalhao := decimal.Zero
		fatoresConsiderados := 0

		// Fator pH (Peso: 40)
		if !talhao.PHSolo.IsZero() {
			fatoresConsiderados++
			ph := talhao.PHSolo
			if ph.GreaterThanOrEqual(decimal.NewFromFloat(6.0)) && ph.LessThanOrEqual(decimal.NewFromFloat(7.0)) { // Ideal
				pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(40))
			} else if (ph.GreaterThanOrEqual(decimal.NewFromFloat(5.5)) && ph.LessThan(decimal.NewFromFloat(6.0))) || (ph.GreaterThan(decimal.NewFromFloat(7.0)) && ph.LessThanOrEqual(decimal.NewFromFloat(7.5))) { // Aceitável
				pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(20))
			} else { // Ruim
				pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(5))
			}
		}

		// Fator Matéria Orgânica (Peso: 30) - Supondo que exista talhao.MateriaOrganica (decimal.Decimal em %)
		// if talhao.MateriaOrganica != nil && talhao.MateriaOrganica.GreaterThanOrEqual(decimal.Zero) {
		// 	fatoresConsiderados++
		// 	mo := *talhao.MateriaOrganica
		// 	if mo.GreaterThanOrEqual(decimal.NewFromFloat(3.0)) { // Bom
		// 		pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(30))
		// 	} else if mo.GreaterThanOrEqual(decimal.NewFromFloat(1.5)) { // Médio
		// 		pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(15))
		// 	} else { // Baixo
		// 		pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(5))
		// 	}
		// }

		// Fator Textura do Solo (Peso: 30) - Simplificado
		// if talhao.TipoSolo != "" { // Supondo que TipoSolo seja informativo
		// 	fatoresConsiderados++
		// 	// Lógica para pontuar baseado no tipo de solo (ex: Franco-argiloso > Arenoso)
		// 	// Esta parte é muito dependente dos dados disponíveis e da classificação.
		// 	// Exemplo:
		// 	if Contains([]string{"Franco-argiloso", "Latossolo Vermelho", "Terra Roxa"}, talhao.TipoSolo) {
		// 		pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(30))
		// 	} else if Contains([]string{"Argiloso", "Franco"}, talhao.TipoSolo) {
		// 		pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(20))
		// 	} else {
		// 		pontuacaoTalhao = pontuacaoTalhao.Add(decimal.NewFromInt(10))
		// 	}
		// }

		if fatoresConsiderados > 0 {
			// Normalizar a pontuação do talhão para uma base de 100, se os pesos não somarem 100.
			// No exemplo acima, os pesos (40) somam 40. Se usarmos mais, ajustar.
			// Se o peso total for 40, e o talhão obteve X, a pontuação normalizada é (X/40)*100.
			// Para este exemplo, vamos assumir que a pontuação já está numa escala de 0-100 para o fator pH.
			// Se mais fatores fossem adicionados, a média ponderada seria melhor.
			// Por ora, se só temos pH, a pontuação do talhão é a pontuação do pH.
			pontuacaoTotalAgregada = pontuacaoTotalAgregada.Add(pontuacaoTalhao) // Aqui seria a média ponderada dos fatores do talhão
			talhoesComDadosSuficientes++
		}
	}

	if talhoesComDadosSuficientes == 0 {
		return decimal.Zero
	}

	// Média das pontuações dos talhões
	return pontuacaoTotalAgregada.Div(decimal.NewFromInt(int64(talhoesComDadosSuficientes))).RoundBank(2)
}

// CalcularTendenciaProducao calcula a tendência de produção (crescimento/declínio) em %
// historicoProducao: uma série de valores de produtividade (ex: por safra, por ano)
func CalcularTendenciaProducao(historicoProducao []decimal.Decimal) decimal.Decimal {
	n := len(historicoProducao)
	if n < 2 {
		// Não é possível calcular tendência com menos de 2 pontos
		return decimal.Zero
	}

	// Usar regressão linear simples: y = a + bx
	// b (slope) indica a tendência.
	var sumX, sumY, sumXY, sumX2 decimal.Decimal
	for i, yVal := range historicoProducao {
		xVal := decimal.NewFromInt(int64(i)) // x = 0, 1, 2, ... n-1
		sumX = sumX.Add(xVal)
		sumY = sumY.Add(yVal)
		sumXY = sumXY.Add(xVal.Mul(yVal))
		sumX2 = sumX2.Add(xVal.Mul(xVal))
	}

	nDec := decimal.NewFromInt(int64(n))
	denominador := nDec.Mul(sumX2).Sub(sumX.Pow(decimal.NewFromInt(2)))

	if denominador.IsZero() {
		// Evita divisão por zero, pode acontecer se todos os X forem iguais (não é o caso aqui)
		// ou se n for muito pequeno.
		// Se n=1, já foi tratado. Se n=2, denominador não será zero.
		// Pode indicar que os dados não permitem calcular uma tendência linear clara.
		// Alternativamente, pode ser a média da variação percentual.
		// Variação percentual entre o último e o primeiro ponto:
		if !historicoProducao[0].IsZero() {
			return historicoProducao[n-1].Sub(historicoProducao[0]).Div(historicoProducao[0]).Mul(decimal.NewFromInt(100)).RoundBank(2)
		}
		return decimal.Zero
	}

	slope := nDec.Mul(sumXY).Sub(sumX.Mul(sumY)).Div(denominador)

	// Para expressar como % de mudança por período, em relação à média da produção
	mediaY := sumY.Div(nDec)
	if mediaY.IsZero() {
		// Se a produção média é zero, a tendência em % não faz sentido ou é infinita se slope != 0
		if slope.IsZero() {
			return decimal.Zero
		}
		// Retornar um valor grande ou um indicador especial. Por simplicidade, 0.
		return decimal.Zero
	}

	tendenciaPercentual := slope.Div(mediaY).Mul(decimal.NewFromInt(100))
	return tendenciaPercentual.RoundBank(2)
}

// CalcularRiscoOperacional calcula o risco operacional baseado em vários fatores (escala 0-100)
func CalcularRiscoOperacional(
	talhoes []models.Talhao,
	estoque []models.EstoqueItem,
	alertasClimaAtivos []models.AlertaClimatico, // Apenas alertas ativos e relevantes
	tarefasAtrasadas []models.Tarefa, // Apenas tarefas críticas/altas atrasadas
) decimal.Decimal {
	riscoTotal := decimal.Zero
	pesoTotal := decimal.Zero

	// Risco por estoque baixo (Peso: 30)
	if len(estoque) > 0 {
		pesoTotal = pesoTotal.Add(decimal.NewFromInt(30))
		itensComEstoqueBaixo := 0
		itensComMinimoDefinido := 0
		for _, item := range estoque {
			if item.QuantidadeMin.GreaterThan(decimal.Zero) {
				itensComMinimoDefinido++
				if item.Quantidade.LessThan(item.QuantidadeMin) {
					itensComEstoqueBaixo++
				}
			}
		}
		if itensComMinimoDefinido > 0 {
			riscoEstoque := decimal.NewFromInt(int64(itensComEstoqueBaixo)).
				Div(decimal.NewFromInt(int64(itensComMinimoDefinido))).
				Mul(decimal.NewFromInt(30)) // Multiplica pela proporção do peso
			riscoTotal = riscoTotal.Add(riscoEstoque)
		}
	}

	// Risco por alertas climáticos (Peso: 40)
	// Assumindo que `alertasClimaAtivos` já são filtrados por relevância.
	// O risco pode ser a contagem de alertas ou uma soma ponderada pela severidade.
	if len(alertasClimaAtivos) > 0 {
		pesoTotal = pesoTotal.Add(decimal.NewFromInt(40))
		// Exemplo simples: cada alerta ativo contribui com uma fração do risco.
		// Se houver 1 alerta, risco = 1/N_max_alertas_toleraveis * 40.
		// Ou, se qualquer alerta crítico existir, risco = 40.
		// Simplificado: se houver qualquer alerta, adiciona uma porção do risco.
		// Poderia ser mais granular.
		riscoClima := decimal.NewFromInt(20) // Valor base se houver alertas
		for _, alerta := range alertasClimaAtivos {
			if alerta.Severidade == "Crítica" || alerta.Severidade == "Alta" {
				riscoClima = decimal.NewFromInt(40) // Risco máximo se houver alerta crítico/alto
				break
			}
		}
		riscoTotal = riscoTotal.Add(riscoClima)
	}

	// Risco por tarefas críticas atrasadas (Peso: 30)
	if len(tarefasAtrasadas) > 0 { // Assumindo que `tarefasAtrasadas` já são filtradas
		pesoTotal = pesoTotal.Add(decimal.NewFromInt(30))
		// Similar ao clima, a presença de tarefas críticas atrasadas aumenta o risco.
		// Exemplo:
		riscoTarefas := decimal.NewFromInt(15) // Risco base
		if len(tarefasAtrasadas) > 2 {         // Mais de 2 tarefas críticas atrasadas
			riscoTarefas = decimal.NewFromInt(30)
		}
		riscoTotal = riscoTotal.Add(riscoTarefas)
	}

	if pesoTotal.IsZero() {
		return decimal.Zero // Nenhum fator de risco aplicável
	}

	// Normalizar o risco para a escala 0-100, caso os pesos não somem 100 ou nem todos os fatores contribuam.
	// No exemplo, se todos os pesos (30+40+30=100) forem usados, riscoTotal já está na escala.
	// Se um fator não contribui (ex: sem estoque), seu peso não é adicionado.
	// A normalização seria (riscoTotal / pesoTotalEfetivo) * 100, mas aqui o riscoTotal já é a soma dos riscos ponderados.
	// Garantir que não exceda 100.
	if riscoTotal.GreaterThan(decimal.NewFromInt(100)) {
		return decimal.NewFromInt(100)
	}
	return riscoTotal.RoundBank(0)
}

// CalcularProdutividadeEsperadaSafra calcula a produtividade esperada para a próxima safra
func CalcularProdutividadeEsperadaSafra(
	talhoesPlanejados []models.Talhao, // Talhões com cultura e produtividade esperada definida para a próxima safra
	historicoProdutividadeMediaAnual []decimal.Decimal, // Histórico de produtividade média da fazenda
) decimal.Decimal {
	if len(talhoesPlanejados) == 0 {
		return decimal.Zero
	}

	var somaProdEsperadaPonderada decimal.Decimal
	var areaTotalPlanejada decimal.Decimal

	for _, talhao := range talhoesPlanejados {
		if talhao.ProdutividadeEsp.GreaterThan(decimal.Zero) && talhao.Area.GreaterThan(decimal.Zero) {
			somaProdEsperadaPonderada = somaProdEsperadaPonderada.Add(talhao.ProdutividadeEsp.Mul(talhao.Area))
			areaTotalPlanejada = areaTotalPlanejada.Add(talhao.Area)
		}
	}

	if areaTotalPlanejada.IsZero() {
		return decimal.Zero
	}
	produtividadeBase := somaProdEsperadaPonderada.Div(areaTotalPlanejada)

	// Ajustar baseado na tendência histórica, se disponível
	if len(historicoProdutividadeMediaAnual) >= 2 {
		tendencia := CalcularTendenciaProducao(historicoProdutividadeMediaAnual) // %
		// Aplicar um fator de ajuste baseado na tendência (ex: 50% da tendência)
		// Evitar ajustes muito agressivos. Limitar o impacto da tendência.
		fatorAjusteTendencia := decimal.NewFromInt(1).Add(tendencia.Div(decimal.NewFromInt(200))) // Ex: 1 + (tendencia / 2) / 100

		// Limitar o fator de ajuste para evitar distorções grandes (ex: entre 0.9 e 1.1)
		if fatorAjusteTendencia.GreaterThan(decimal.NewFromFloat(1.1)) {
			fatorAjusteTendencia = decimal.NewFromFloat(1.1)
		} else if fatorAjusteTendencia.LessThan(decimal.NewFromFloat(0.9)) {
			fatorAjusteTendencia = decimal.NewFromFloat(0.9)
		}
		produtividadeBase = produtividadeBase.Mul(fatorAjusteTendencia)
	}

	return produtividadeBase.RoundBank(2)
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
	pontuacaoTotal := decimal.Zero
	pesosTotais := decimal.Zero

	// Saúde da Produção (Peso: 30)
	if !metaProdutividade.IsZero() {
		pesosTotais = pesosTotais.Add(decimal.NewFromInt(30))
		// Pontuação baseada em quão perto/acima da meta está a produtividade
		// Ex: Se produtividade >= meta, pontuação = 30. Se 80% da meta, pontuação = 0.8 * 30.
		// Limitar pontuação a no máximo o peso.
		pontuacaoProd := produtividadeMediaSafraAtual.Div(metaProdutividade).Mul(decimal.NewFromInt(30))
		if pontuacaoProd.GreaterThan(decimal.NewFromInt(30)) {
			pontuacaoProd = decimal.NewFromInt(30)
		}
		if pontuacaoProd.LessThan(decimal.Zero) { // Caso produtividade seja negativa (improvável)
			pontuacaoProd = decimal.Zero
		}
		pontuacaoTotal = pontuacaoTotal.Add(pontuacaoProd)
	}

	// Saúde do Estoque (Peso: 20)
	// Eficiência de estoque já é um percentual (0-100)
	pesosTotais = pesosTotais.Add(decimal.NewFromInt(20))
	pontuacaoEstoque := eficienciaEstoque.Mul(decimal.NewFromInt(20)).Div(decimal.NewFromInt(100))
	pontuacaoTotal = pontuacaoTotal.Add(pontuacaoEstoque)

	// Saúde Operacional (Peso: 25)
	// Eficiência operacional já é um percentual (0-100)
	pesosTotais = pesosTotais.Add(decimal.NewFromInt(25))
	pontuacaoOperacional := eficienciaOperacional.Mul(decimal.NewFromInt(25)).Div(decimal.NewFromInt(100))
	pontuacaoTotal = pontuacaoTotal.Add(pontuacaoOperacional)

	// Saúde Financeira (Peso: 25)
	if !metaMargemLucro.IsZero() { // Considerar se a meta de margem é positiva
		pesosTotais = pesosTotais.Add(decimal.NewFromInt(25))
		// Pontuação baseada na margem de lucro em relação à meta.
		// Se margem >= meta, pontuação = 25. Se margem = 0 e meta > 0, pontuação pode ser menor.
		// Se margem < 0, pontuação negativa ou zero.
		pontuacaoFin := decimal.Zero
		if margemLucroAtual.GreaterThanOrEqual(metaMargemLucro) {
			pontuacaoFin = decimal.NewFromInt(25)
		} else if margemLucroAtual.GreaterThan(decimal.Zero) { // Lucro positivo mas abaixo da meta
			// Proporcional à meta, mas não menos que um valor (ex: 5)
			prop := margemLucroAtual.Div(metaMargemLucro)
			pontuacaoFin = prop.Mul(decimal.NewFromInt(25))
			if pontuacaoFin.LessThan(decimal.NewFromInt(5)) && margemLucroAtual.GreaterThan(decimal.Zero) { // Garante um mínimo se lucro > 0
				// pontuacaoFin = decimal.NewFromInt(5)
			}
		} else { // Margem zero ou negativa
			// pontuacaoFin = decimal.Zero // Ou até negativa se a escala permitir
		}
		if pontuacaoFin.GreaterThan(decimal.NewFromInt(25)) {
			pontuacaoFin = decimal.NewFromInt(25)
		}
		if pontuacaoFin.LessThan(decimal.Zero) {
			pontuacaoFin = decimal.Zero
		}
		pontuacaoTotal = pontuacaoTotal.Add(pontuacaoFin)
	}

	if pesosTotais.IsZero() {
		return decimal.Zero
	}

	// Normalizar para 0-100
	indicadorSaude := pontuacaoTotal.Div(pesosTotais).Mul(decimal.NewFromInt(100))
	if indicadorSaude.GreaterThan(decimal.NewFromInt(100)) {
		return decimal.NewFromInt(100)
	}
	if indicadorSaude.LessThan(decimal.Zero) {
		return decimal.Zero
	}

	return indicadorSaude.RoundBank(0)
}

// calcularSaudeFinanceira é uma função auxiliar para calcular saúde financeira (0-100)
// Esta função pode ser usada por CalcularIndicadorSaude ou diretamente.
func calcularSaudeFinanceira(transacoes []models.FinanceiroTransacao, metaMargemLucro decimal.Decimal) decimal.Decimal {
	if len(transacoes) == 0 {
		return decimal.NewFromInt(50) // Neutro se não há transações
	}

	var receitas, custos decimal.Decimal
	for _, transacao := range transacoes {
		if transacao.Tipo == "Receita" {
			receitas = receitas.Add(transacao.Valor)
		} else if transacao.Tipo == "Despesa" {
			custos = custos.Add(transacao.Valor)
		}
	}

	margemLucro := CalcularMargemLucro(receitas, custos)

	// Converter margem em score de saúde (0-100)
	// Se metaMargemLucro é 20%:
	// margem >= 20% -> 100
	// margem = 10% (metade da meta) -> 50
	// margem = 0% -> 25 (se meta > 0)
	// margem < 0% -> < 25
	if metaMargemLucro.IsZero() { // Se não há meta, uma margem positiva é boa.
		if margemLucro.GreaterThan(decimal.NewFromInt(10)) {
			return decimal.NewFromInt(100)
		} else if margemLucro.GreaterThan(decimal.Zero) {
			return decimal.NewFromInt(75)
		} else if margemLucro.IsZero() {
			return decimal.NewFromInt(50)
		}
		return decimal.NewFromInt(25) // Prejuízo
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
		if score.LessThan(decimal.NewFromInt(50)) {
			score = decimal.NewFromInt(50)
		} // Garante que se lucro >=0, score >=50
		return score.RoundBank(0)
	}

	// Margem negativa (prejuízo)
	// Score < 50. Ex: se margem = -meta, score = 0.
	// score = 50 * (1 + margem/meta) (se margem for negativa, margem/meta será negativo)
	// Ex: meta=20, margem=-10 -> 50 * (1 - 0.5) = 25. margem=-20 -> 50 * (1-1) = 0.
	score := decimal.NewFromInt(50).Mul(decimal.NewFromInt(1).Add(margemLucro.Div(metaMargemLucro)))
	if score.LessThan(decimal.Zero) {
		return decimal.Zero
	}
	return score.RoundBank(0)
}

// CalcularPotencialMelhoria identifica áreas com maior potencial de melhoria (retorna gaps ou %)
func CalcularPotencialMelhoria(
	talhoes []models.Talhao, // Com ProdutividadeReal e ProdutividadeEsp
	estoque []models.EstoqueItem, // Com Quantidade e QuantidadeMin
	tarefas []models.Tarefa, // Com Status, DataConclusaoPrev
) map[string]interface{} {
	melhorias := make(map[string]interface{})

	// Potencial de melhoria na produtividade (gap médio em ton/ha)
	var gapProdutividadeTotal decimal.Decimal
	var areaConsideradaProd decimal.Decimal
	for _, talhao := range talhoes {
		if talhao.ProdutividadeEsp.GreaterThan(talhao.ProdutividadeReal) && talhao.Area.GreaterThan(decimal.Zero) {
			gap := talhao.ProdutividadeEsp.Sub(talhao.ProdutividadeReal)
			gapProdutividadeTotal = gapProdutividadeTotal.Add(gap.Mul(talhao.Area))
			areaConsideradaProd = areaConsideradaProd.Add(talhao.Area)
		}
	}
	if !areaConsideradaProd.IsZero() {
		melhorias["produtividade_gap_medio_tha"] = gapProdutividadeTotal.Div(areaConsideradaProd).RoundBank(2)
	} else {
		melhorias["produtividade_gap_medio_tha"] = decimal.Zero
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
		melhorias["estoque_perc_itens_abaixo_min"] = decimal.NewFromInt(int64(itensAbaixoMinimo)).
			Div(decimal.NewFromInt(int64(itensComMinimoDefinido))).
			Mul(decimal.NewFromInt(100)).RoundBank(2)
	} else {
		melhorias["estoque_perc_itens_abaixo_min"] = decimal.Zero
	}

	// Potencial de melhoria operacional (% de tarefas atrasadas)
	tarefasAtrasadasCount := 0
	tarefasRelevantesOperacional := 0
	agora := time.Now()
	for _, tarefa := range tarefas {
		// Considerar tarefas que não estão concluídas e cuja data prevista de conclusão já passou
		if tarefa.Status != "Concluído" && tarefa.Status != "Concluída" && tarefa.Status != "Cancelado" && tarefa.Status != "Cancelada" {
			tarefasRelevantesOperacional++ // Todas as não concluídas/canceladas são relevantes
			if tarefa.DataConclusaoPrev != nil && agora.After(*tarefa.DataConclusaoPrev) {
				tarefasAtrasadasCount++
			}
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
		if t.Conta != nil && t.Conta.Nome != "" { // Assumindo que FinanceiroTransacao tem *models.Conta e Conta tem Nome
			chaveCategoria = t.Conta.Nome
		} else if t.Categoria != "" { // Fallback para o campo Categoria se Conta não estiver disponível
			chaveCategoria = t.Categoria
		}

		if t.Tipo == "Receita" {
			totalReceitasAtual = totalReceitasAtual.Add(t.Valor)
			categoriasContasAtual[chaveCategoria] = categoriasContasAtual[chaveCategoria].Add(t.Valor)
		} else if t.Tipo == "Despesa" {
			totalDespesasAtual = totalDespesasAtual.Add(t.Valor)
			// Para despesas, podemos armazenar como positivo e identificar pelo tipo da conta,
			// ou armazenar como negativo para somar diretamente no saldo.
			// Vamos manter positivo e o frontend/relatório lida com a exibição.
			categoriasContasAtual[chaveCategoria] = categoriasContasAtual[chaveCategoria].Add(t.Valor)
		}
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
		if t.Conta != nil && t.Conta.Nome != "" {
			chaveCategoria = t.Conta.Nome
		} else if t.Categoria != "" {
			chaveCategoria = t.Categoria
		}

		if _, ok := categoriasResultado[chaveCategoria]; !ok {
			categoriasResultado[chaveCategoria] = make(map[string]decimal.Decimal)
		}
		categoriasResultado[chaveCategoria][t.Tipo] = categoriasResultado[chaveCategoria][t.Tipo].Add(t.Valor)
	}
	analytics["categorias_detalhadas"] = categoriasResultado
	analytics["categorias_somadas"] = categoriasContasAtual // Mantém a versão anterior para compatibilidade ou uso direto

	// Cálculo de Tendências
	var totalReceitasAnterior, totalDespesasAnterior decimal.Decimal
	if transacoesPeriodoAnterior != nil && len(transacoesPeriodoAnterior) > 0 {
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
