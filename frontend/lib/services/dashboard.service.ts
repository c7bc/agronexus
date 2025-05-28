import { apiClient } from '../api-client';
import { getElectric, setElectricData, getElectricData, generateId } from '../electric';
import { Electric } from '../electric';

export interface KPIData {
  produtividade: {
    valor: number;
    unidade: string;
    variacao: number;
    meta: number;
    tendencia: 'up' | 'down' | 'stable';
  };
  custoHectare: {
    valor: number;
    unidade: string;
    variacao: number;
    meta: number;
    tendencia: 'up' | 'down' | 'stable';
  };
  lucratividade: {
    valor: number;
    unidade: string;
    variacao: number;
    meta: number;
    tendencia: 'up' | 'down' | 'stable';
  };
  eficienciaIrrigacao: {
    valor: number;
    unidade: string;
    variacao: number;
    meta: number;
    tendencia: 'up' | 'down' | 'stable';
  };
}

export interface DashboardMetrics {
  totalTalhoes: number;
  areaTotal: number;
  tarefasPendentes: number;
  alertasAtivos: number;
  ultimaAtualizacao: string;
}

export interface CustoCategoria {
  categoria: string;
  valor: number;
  porcentagem: number;
  cor: string;
}

export interface RelatorioItem {
  id: string;
  nome: string;
  descricao: string;
  periodo: string;
  tipo: string;
  status: 'Disponível' | 'Gerando' | 'Erro';
  data_geracao: string;
  tamanho: string;
}

export interface WeatherData {
  disponivel: boolean;
  atual: {
    temperatura: number;
    umidade: number;
    precipitacao: number;
    velocidade_vento: number;
    descricao: string;
    data_ultima_leitura: string;
  };
  recomendacoes: string[];
  alertas: Array<{
    tipo: string;
    nivel: string;
    mensagem: string;
  }>;
}

export interface TaskSummary {
  hoje: number;
  atrasadas: number;
  proximas: Array<{
    id: string;
    titulo: string;
    data_inicio: string;
    prioridade: string;
    talhao_nome?: string;
  }>;
  por_prioridade: Array<{
    prioridade: string;
    total: number;
  }>;
}

export interface FinancialSummary {
  receitas_periodo: number;
  despesas_periodo: number;
  lucro_periodo: number;
  margem_lucro_periodo: number;
  contas_receber_futuro: number;
  contas_pagar_futuro: number;
  fluxo_caixa_projetado: number;
  evolucao_mensal: Array<{
    mes: string;
    receitas: number;
    despesas: number;
    lucro: number;
  }>;
  gastos_por_categoria: Array<{
    categoria: string;
    total: number;
  }>;
}

export interface ProductivitySummary {
  producao_total_periodo: number;
  area_colhida_periodo: number;
  produtividade_media_periodo: number;
  detalhe_por_talhao_periodo: Array<{
    talhao_id: string;
    talhao_nome: string;
    cultura: string;
    area: number;
    producao: number;
    produtividade: number;
  }>;
  comparacao_com_anterior: {
    variacao_producao: number;
    variacao_produtividade: number;
  };
  evolucao_producao_mensal: Array<{
    mes: string;
    producao: number;
    produtividade: number;
  }>;
}

export interface InventorySummary {
  total_itens_distintos: number;
  valor_total_estimado: number;
  itens_com_estoque_baixo: number;
  itens_sem_movimentacao_30d: number;
  categorias_populares: Array<{
    categoria: string;
    total: number;
  }>;
}

export interface AlertaAtivo {
  id: string;
  tipo: 'estoque_baixo' | 'tarefa_atrasada' | 'climatico' | 'financeiro';
  titulo: string;
  mensagem: string;
  nivel: 'baixo' | 'medio' | 'alto' | 'critico';
  data_criacao: string;
  item_relacionado?: string;
  acao_sugerida?: string;
}

export interface DashboardData {
  periodo: {
    inicio: string;
    fim: string;
    dias: number;
  };
  estatisticas: {
    talhoes: {
      total: number;
      area_total: number;
    };
    tarefas: {
      pendentes: number;
    };
    estoque: {
      total_itens: number;
      itens_baixo_estoque: number;
    };
    financeiro: {
      receita: number;
      despesa: number;
      lucro: number;
    };
    safra: {
      progresso_geral_perc: number;
      area_total_safra_ha: number;
      area_colhida_safra_ha: number;
      producao_estimada_total_ton: number;
      producao_realizada_total_ton: number;
      detalhe_talhoes_safra: Array<{
        talhao_id: string;
        talhao_nome: string;
        cultura: string;
        area: number;
        producao_estimada: number;
        producao_realizada: number;
        progresso_perc: number;
      }>;
    };
  };
  clima: WeatherData;
  tarefas: TaskSummary;
  alertas: AlertaAtivo[];
  financeiro: FinancialSummary;
  produtividade: ProductivitySummary;
  estoque: InventorySummary;
  ultima_atualizacao: number;
}

export class DashboardService {
  // Obter dados completos do dashboard - Offline First
  static async getDashboardData(dias: number = 30): Promise<DashboardData> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        if (dias) params.append('dias', dias.toString());
        
        const url = `/analytics/dashboard${params.toString() ? `?${params.toString()}` : ''}`;
        const response = await apiClient.get<DashboardData>(url);
        
        // Cache dados completos
        if (electric && response) {
          await setElectricData('dashboard_data', response);
          await setElectricData('dashboard_timestamp', new Date().toISOString());
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando dados locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando dashboard offline:', error);
      
      // Calcular dashboard offline
      if (electric) {
        try {
          const offlineData = await this.calculateDashboardOffline(electric, dias);
          
          // Cache dados calculados offline
          await setElectricData('dashboard_data_offline', offlineData);
          
          return offlineData;
        } catch (electricError) {
          console.error('❌ Erro ao calcular dashboard offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<DashboardData>('dashboard_data');
      if (cachedData) {
        console.log('🗂️ Usando dados do dashboard do cache');
        return cachedData;
      }
      
      // Retornar dados mínimos se não há cache
      return this.getEmptyDashboardData(dias);
    }
  }

  // Obter KPIs específicos - Offline First
  static async getKPIs(): Promise<KPIData> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<KPIData>('/analytics/kpis');
        
        // Cache KPIs
        if (electric && response) {
          await setElectricData('dashboard_kpis', response);
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando KPIs locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando KPIs offline:', error);
      
      // Calcular KPIs offline
      if (electric) {
        try {
          const kpisOffline = await this.calculateKPIsOffline(electric);
          
          // Cache KPIs calculados
          await setElectricData('dashboard_kpis_offline', kpisOffline);
          
          return kpisOffline;
        } catch (electricError) {
          console.error('❌ Erro ao calcular KPIs offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedKPIs = await getElectricData<KPIData>('dashboard_kpis');
      if (cachedKPIs) {
        console.log('🗂️ Usando KPIs do cache');
        return cachedKPIs;
      }
      
      // KPIs padrão se não há dados
      return this.getEmptyKPIs();
    }
  }

  // Obter métricas básicas - Offline First
  static async getMetrics(): Promise<DashboardMetrics> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<DashboardMetrics>('/analytics/metrics');
        
        // Cache métricas
        if (electric && response) {
          await setElectricData('dashboard_metrics', response);
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando métricas locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando métricas offline:', error);
      
      // Calcular métricas offline
      if (electric) {
        try {
          const metricsOffline = await this.calculateMetricsOffline(electric);
          
          // Cache métricas calculadas
          await setElectricData('dashboard_metrics_offline', metricsOffline);
          
          return metricsOffline;
        } catch (electricError) {
          console.error('❌ Erro ao calcular métricas offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedMetrics = await getElectricData<DashboardMetrics>('dashboard_metrics');
      if (cachedMetrics) {
        console.log('🗂️ Usando métricas do cache');
        return cachedMetrics;
      }
      
      // Métricas padrão se não há dados
      return {
        totalTalhoes: 0,
        areaTotal: 0,
        tarefasPendentes: 0,
        alertasAtivos: 0,
        ultimaAtualizacao: new Date().toISOString()
      };
    }
  }

  // Obter distribuição de custos - Offline First
  static async getCustosPorCategoria(): Promise<CustoCategoria[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<CustoCategoria[]>('/analytics/custos-categoria');
        
        // Cache custos
        if (electric && response) {
          await setElectricData('dashboard_custos', response);
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando custos locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando custos offline:', error);
      
      // Calcular custos offline
      if (electric) {
        try {
          const custosOffline = await this.calculateCustosOffline(electric);
          
          // Cache custos calculados
          await setElectricData('dashboard_custos_offline', custosOffline);
          
          return custosOffline;
        } catch (electricError) {
          console.error('❌ Erro ao calcular custos offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedCustos = await getElectricData<CustoCategoria[]>('dashboard_custos');
      if (cachedCustos) {
        console.log('🗂️ Usando custos do cache');
        return cachedCustos;
      }
      
      // Custos padrão se não há dados
      return [];
    }
  }

  // Obter relatórios disponíveis - Offline First
  static async getRelatoriosDisponiveis(): Promise<RelatorioItem[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<{ data: RelatorioItem[] }>('/relatorios?limit=10');
        
        // Cache relatórios
        if (electric && response.data) {
          await setElectricData('dashboard_relatorios', response.data);
        }
        
        return response.data;
      } else {
        throw new Error('Modo offline - usando relatórios locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, usando relatórios offline:', error);
      
      // Buscar relatórios offline
      if (electric) {
        try {
          const relatoriosOffline = await electric.db.relatorios.findMany({
            where: { synced: true },
            orderBy: { created_at: 'desc' },
            take: 10
          });
          
          if (relatoriosOffline && relatoriosOffline.length > 0) {
            const relatoriosFormatados = relatoriosOffline.map(rel => ({
              id: String(rel.id),
              nome: String(rel.nome),
              descricao: String(rel.descricao || ''),
              periodo: String(rel.periodo),
              tipo: String(rel.formato || 'PDF'),
              status: rel.status as 'Disponível' | 'Gerando' | 'Erro',
              data_geracao: rel.created_at instanceof Date ? rel.created_at.toISOString() : new Date(String(rel.created_at)).toISOString(),
              tamanho: '1.2 MB' // Tamanho é fixo, pode precisar de cálculo real
            }));
            
            return relatoriosFormatados;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar relatórios offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedRelatorios = await getElectricData<RelatorioItem[]>('dashboard_relatorios');
      if (cachedRelatorios) {
        console.log('🗂️ Usando relatórios do cache');
        return cachedRelatorios;
      }
      
      // Gerar relatórios de exemplo se não há dados
      return this.generateExampleReports();
    }
  }

  // Gerar novo relatório - Offline First
  static async gerarRelatorio(tipo: string): Promise<RelatorioItem> {
    const electric = getElectric();
    
    try {
      // Tentar geração online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<RelatorioItem>('/relatorios', {
          nome: `Relatório de ${tipo.charAt(0).toUpperCase() + tipo.slice(1)}`,
          tipo: tipo,
          periodo: 'mensal',
          formato: 'PDF'
        });
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.relatorios.create({
              data: {
                id: response.id,
                nome: response.nome,
                descricao: response.descricao,
                tipo: response.tipo, // Assumindo que response.tipo é o 'tipo' do relatório, não o formato
                periodo: response.periodo,
                formato: response.tipo, // Se 'tipo' em response é o formato, usar isso. Senão, ajustar.
                status: response.status,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar relatório no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando relatório localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na geração online, criando relatório offline:', error);
      
      // Geração offline
      if (electric) {
        try {
          const novoRelatorio: RelatorioItem = {
            id: generateId(),
            nome: `Relatório de ${tipo.charAt(0).toUpperCase() + tipo.slice(1)}`,
            descricao: `Relatório gerado localmente - ${new Date().toLocaleDateString('pt-BR')}`,
            periodo: new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
            tipo: 'PDF', // Formato do relatório
            status: 'Gerando',
            data_geracao: new Date().toISOString(),
            tamanho: 'Calculando...'
          };
          
          // Salvar localmente
          await electric.db.relatorios.create({
            data: {
              id: novoRelatorio.id,
              nome: novoRelatorio.nome,
              descricao: novoRelatorio.descricao,
              tipo: tipo, // O tipo do relatório (ex: 'produtividade')
              periodo: novoRelatorio.periodo,
              formato: novoRelatorio.tipo, // O formato (ex: 'PDF')
              status: novoRelatorio.status,
              synced: false,
              created_at: new Date(),
              updated_at: new Date()
            }
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'relatorios',
              operation: 'CREATE',
              data: JSON.stringify({
                nome: novoRelatorio.nome,
                tipo: tipo, // O tipo do relatório
                periodo: 'mensal', // ou novoRelatorio.periodo
                formato: 'PDF' // ou novoRelatorio.tipo
              }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Relatório criado offline - pendente sync');
          
          // Simular conclusão após 3 segundos
          setTimeout(async () => {
            try {
              await electric.db.relatorios.update({
                where: { id: novoRelatorio.id },
                data: {
                  status: 'Disponível',
                  updated_at: new Date()
                }
              });
            } catch (updateError) {
              console.error('❌ Erro ao atualizar status do relatório:', updateError);
            }
          }, 3000);
          
          return novoRelatorio;
        } catch (electricError) {
          console.error('❌ Erro na geração offline:', electricError);
          throw error; // Re-throw error if offline generation fails critically
        }
      }
      
      throw error; // Re-throw error if no electric instance
    }
  }

  // Métodos privados para cálculos offline

  private static async calculateDashboardOffline(electric: Electric, dias: number): Promise<DashboardData> {
    const dataFim = new Date();
    const dataInicio = new Date(dataFim.getTime() - (dias * 24 * 60 * 60 * 1000));
    
    const transacoesPromise = electric.db.financeiro_transacoes
      ? electric.db.financeiro_transacoes.findMany({ where: { synced: true } })
      : Promise.resolve([]);
    const dadosClimaPromise = electric.db.dados_clima
      ? electric.db.dados_clima.findMany({
          where: {
            synced: true,
            data_coleta: { gte: dataInicio, lte: dataFim }
          }
        })
      : Promise.resolve([]);

    const [talhoes, tarefas, itensEstoque, transacoes, dadosClima] = await Promise.all([
      electric.db.talhoes.findMany({ where: { synced: true } }),
      electric.db.tarefas.findMany({ where: { synced: true } }),
      electric.db.estoque_itens.findMany({ where: { synced: true } }),
      transacoesPromise,
      dadosClimaPromise
    ]);
    
    // Calcular estatísticas básicas
    const estatisticas = {
      talhoes: {
        total: talhoes.length,
        area_total: talhoes.reduce((sum, t) => sum + (parseFloat(String(t.area || '0')) || 0), 0)
      },
      tarefas: {
        pendentes: tarefas.filter(t => ['Pendente', 'Em Andamento'].includes(String(t.status || ''))).length
      },
      estoque: {
        total_itens: itensEstoque.length,
        itens_baixo_estoque: itensEstoque.filter(item => 
          (parseFloat(String(item.quantidade || '0')) || 0) <= (parseFloat(String(item.estoque_minimo || '0')) || 0)
        ).length
      },
      financeiro: {
        receita: (transacoes || [])
          .filter((t: Record<string, unknown>) => String(t.tipo) === 'Receita')
          .reduce((sum: number, t: Record<string, unknown>) => sum + (parseFloat(String(t.valor || '0')) || 0), 0),
        despesa: (transacoes || [])
          .filter((t: Record<string, unknown>) => String(t.tipo) === 'Despesa')
          .reduce((sum: number, t: Record<string, unknown>) => sum + (parseFloat(String(t.valor || '0')) || 0), 0),
        lucro: 0
      },
      safra: { // Valores padrão, necessitam de lógica de cálculo específica
        progresso_geral_perc: 0,
        area_total_safra_ha: 0,
        area_colhida_safra_ha: 0,
        producao_estimada_total_ton: 0,
        producao_realizada_total_ton: 0,
        detalhe_talhoes_safra: []
      }
    };
    
    estatisticas.financeiro.lucro = estatisticas.financeiro.receita - estatisticas.financeiro.despesa;
    
    // Calcular dados climáticos
    const clima = this.calculateWeatherSummary(dadosClima || []);
    
    // Calcular resumo de tarefas
    const tarefasSummary = this.calculateTaskSummary(tarefas);
      // Calcular alertas
    const alertas = this.calculateActiveAlerts(talhoes, tarefas, itensEstoque);
    
    // Calcular dados financeiros
    const financeiro = this.calculateFinancialSummary(transacoes || [], dataInicio, dataFim);
      // Calcular produtividade
    const produtividade = this.calculateProductivitySummary(talhoes);
    
    // Calcular estoque
    const estoque = this.calculateInventorySummary(itensEstoque);
    
    return {
      periodo: {
        inicio: dataInicio.toISOString().split('T')[0],
        fim: dataFim.toISOString().split('T')[0],
        dias: dias
      },
      estatisticas,
      clima,
      tarefas: tarefasSummary,
      alertas,
      financeiro,
      produtividade,
      estoque,
      ultima_atualizacao: Date.now()
    };
  }

  private static async calculateKPIsOffline(electric: Electric): Promise<KPIData> {
    const transacoesPromise = electric.db.financeiro_transacoes
      ? electric.db.financeiro_transacoes.findMany({ where: { synced: true } })
      : Promise.resolve([]);
    const sistemasIrrigacaoPromise = electric.db.sistemas_irrigacao
      ? electric.db.sistemas_irrigacao.findMany({ where: { synced: true } })
      : Promise.resolve([]);

    const [talhoes, transacoes, sistemasIrrigacao] = await Promise.all([
      electric.db.talhoes.findMany({ where: { synced: true } }),
      transacoesPromise,
      sistemasIrrigacaoPromise
    ]);
    
    // Calcular produtividade média
    const talhoesComProducao = talhoes.filter(t => (parseFloat(String(t.produtividade_real || '0')) || 0) > 0);
    const produtividadeMedia = talhoesComProducao.length > 0 
      ? talhoesComProducao.reduce((sum, t) => sum + (parseFloat(String(t.produtividade_real || '0')) || 0), 0) / talhoesComProducao.length
      : 0;
    
    // Calcular custo por hectare
    const areaTotal = talhoes.reduce((sum, t) => sum + (parseFloat(String(t.area || '0')) || 0), 0);
    const custoTotal = (transacoes || [])
      .filter((t: Record<string, unknown>) => String(t.tipo) === 'Despesa')
      .reduce((sum: number, t: Record<string, unknown>) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    const custoHectare = areaTotal > 0 ? custoTotal / areaTotal : 0;
    
    // Calcular lucratividade
    const receitas = (transacoes || [])
      .filter((t: Record<string, unknown>) => String(t.tipo) === 'Receita')
      .reduce((sum: number, t: Record<string, unknown>) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    const despesas = custoTotal; // Reutilizar o custoTotal já calculado
    const margemLucro = receitas > 0 ? ((receitas - despesas) / receitas) * 100 : 0;
    
    // Calcular eficiência de irrigação
    const sistemasAtivos = (sistemasIrrigacao || []).filter(s => String(s.status) === 'Ativo').length;
    const eficienciaIrrigacao = sistemasAtivos > 0 ? 85 : 0; // Valor estimado
    
    return {
      produtividade: {
        valor: produtividadeMedia,
        unidade: 'ton/ha',
        variacao: 5.2, // Exemplo
        meta: 5.0,
        tendencia: produtividadeMedia > 4.5 ? 'up' : 'down'
      },
      custoHectare: {
        valor: custoHectare,
        unidade: 'R$/ha',
        variacao: -2.1, // Exemplo
        meta: 3000,
        tendencia: custoHectare < 3000 ? 'up' : 'down'
      },
      lucratividade: {
        valor: margemLucro,
        unidade: '%',
        variacao: 3.5, // Exemplo
        meta: 25,
        tendencia: margemLucro > 20 ? 'up' : 'down'
      },
      eficienciaIrrigacao: {
        valor: eficienciaIrrigacao,
        unidade: '%',
        variacao: 4.2, // Exemplo
        meta: 90,
        tendencia: eficienciaIrrigacao > 80 ? 'up' : 'down'
      }
    };
  }

  private static async calculateMetricsOffline(electric: Electric): Promise<DashboardMetrics> {
    const alertasClimaticosPromise = electric.db.alertas_climaticos
      ? electric.db.alertas_climaticos.findMany({ where: { synced: true } })
      : Promise.resolve([]);

    const [talhoes, tarefas, itensEstoque, alertasClimaticos] = await Promise.all([
      electric.db.talhoes.findMany({ where: { synced: true } }),
      electric.db.tarefas.findMany({ where: { synced: true } }),
      electric.db.estoque_itens.findMany({ where: { synced: true } }),
      alertasClimaticosPromise
    ]);
    
    const areaTotal = talhoes.reduce((sum, t) => sum + (parseFloat(String(t.area || '0')) || 0), 0);
    const tarefasPendentes = tarefas.filter(t => ['Pendente', 'Em Andamento'].includes(String(t.status))).length;
    const itensEstoqueBaixo = itensEstoque.filter(item => 
      (parseFloat(String(item.quantidade || '0')) || 0) <= (parseFloat(String(item.estoque_minimo || '0')) || 0)
    ).length;
    const alertasAtivos = (alertasClimaticos || []).filter(a => !a.resolvido).length + itensEstoqueBaixo;
    
    return {
      totalTalhoes: talhoes.length,
      areaTotal: areaTotal,
      tarefasPendentes: tarefasPendentes,
      alertasAtivos: alertasAtivos,
      ultimaAtualizacao: new Date().toISOString()
    };
  }

  private static async calculateCustosOffline(electric: Electric): Promise<CustoCategoria[]> {
    const transacoes = await (electric.db.financeiro_transacoes
      ? electric.db.financeiro_transacoes.findMany({ 
          where: { synced: true, tipo: 'Despesa' } 
        })
      : Promise.resolve([]));
    
    const custoTotal = (transacoes || []).reduce((sum: number, t: Record<string, unknown>) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    
    if (custoTotal === 0) {
      return [];
    }
    
    // Distribuição estimada por categoria
    const distribuicao = [
      { categoria: 'Sementes', percentual: 25, cor: '#10B981' },
      { categoria: 'Fertilizantes', percentual: 30, cor: '#3B82F6' },
      { categoria: 'Defensivos', percentual: 20, cor: '#F59E0B' },
      { categoria: 'Combustível', percentual: 15, cor: '#EF4444' },
      { categoria: 'Mão de Obra', percentual: 10, cor: '#8B5CF6' }
    ];
    
    return distribuicao.map(item => ({
      categoria: item.categoria,
      valor: (custoTotal * item.percentual) / 100,
      porcentagem: item.percentual,
      cor: item.cor
    }));
  }

  private static calculateWeatherSummary(dadosClima: Record<string, unknown>[]): WeatherData {
    if (!dadosClima || dadosClima.length === 0) {
      return {
        disponivel: false,
        atual: {
          temperatura: 0,
          umidade: 0,
          precipitacao: 0,
          velocidade_vento: 0,
          descricao: 'Dados não disponíveis',
          data_ultima_leitura: ''
        },
        recomendacoes: ['Conecte-se à internet para obter dados climáticos atualizados'],
        alertas: []
      };
    }
    
    const dadoMaisRecente = dadosClima[dadosClima.length - 1];
      return {
      disponivel: true,
      atual: {
        temperatura: parseFloat(String(dadoMaisRecente.temperatura || '0')) || 0,
        umidade: parseFloat(String(dadoMaisRecente.umidade || '0')) || 0,
        precipitacao: parseFloat(String(dadoMaisRecente.precipitacao || '0')) || 0,
        velocidade_vento: parseFloat(String(dadoMaisRecente.velocidade_vento || '0')) || 0,
        descricao: String(dadoMaisRecente.descricao || 'Bom tempo'),
        data_ultima_leitura: String(dadoMaisRecente.data_coleta || '')
      },
      recomendacoes: [ // Exemplos
        'Monitorar umidade do solo',
        'Verificar necessidade de irrigação'
      ],
      alertas: [] // Exemplo, popular se necessário
    };
  }

  private static calculateTaskSummary(tarefas: Record<string, unknown>[]): TaskSummary {
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0];
    
    const tarefasHoje = tarefas.filter(t => 
      String(t.data_inicio || '').split('T')[0] === hojeStr && 
      !['Concluída', 'Cancelada'].includes(String(t.status || ''))
    ).length;
    
    const tarefasAtrasadas = tarefas.filter(t => 
      new Date(String(t.data_fim || '')) < hoje && 
      !['Concluída', 'Cancelada'].includes(String(t.status || ''))
    ).length;
    
    const proximas = tarefas
      .filter(t => new Date(String(t.data_inicio || '')) > hoje)
      .slice(0, 5)
      .map(t => ({
        id: String(t.id || ''),
        titulo: String(t.titulo || ''),
        data_inicio: String(t.data_inicio || ''),
        prioridade: String(t.prioridade || 'Média'),
        talhao_nome: String(t.talhao_nome || '')
      }));
    
    const prioridadeCount = tarefas.reduce((acc: Record<string, number>, t) => {
      const prioridade: string = String(t.prioridade || 'Média');
      acc[prioridade] = (acc[prioridade] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const porPrioridade = Object.entries(prioridadeCount).map(([prioridade, total]) => ({
      prioridade,
      total: total as number // total is already number from Record<string, number>
    }));
    
    return {
      hoje: tarefasHoje,
      atrasadas: tarefasAtrasadas,
      proximas,
      por_prioridade: porPrioridade
    };
  }

  private static calculateActiveAlerts(
    talhoes: Record<string, unknown>[], 
    tarefas: Record<string, unknown>[], 
    itensEstoque: Record<string, unknown>[]
  ): AlertaAtivo[] {
    const alertas: AlertaAtivo[] = [];
    
    // Alertas de estoque baixo
    itensEstoque.forEach(item => {
      const quantidade = parseFloat(String(item.quantidade || '0')) || 0;
      const estoqueMinimo = parseFloat(String(item.estoque_minimo || '0')) || 0;
      
      if (quantidade <= estoqueMinimo) {
        alertas.push({
          id: generateId(),
          tipo: 'estoque_baixo',
          titulo: 'Estoque Baixo',
          mensagem: `${String(item.nome || 'Item desconhecido')}: ${quantidade} ${String(item.unidade || '')}`,
          nivel: quantidade === 0 ? 'critico' : 'alto',
          data_criacao: new Date().toISOString(),
          item_relacionado: String(item.id || ''),
          acao_sugerida: 'Reabastecer estoque'
        });
      }
    });
    
    // Alertas de tarefas atrasadas
    const hoje = new Date();
    tarefas.forEach(tarefa => {
      const dataFim = tarefa.data_fim ? new Date(String(tarefa.data_fim)) : null;
      if (dataFim && dataFim < hoje && !['Concluída', 'Cancelada'].includes(String(tarefa.status || ''))) {
        const diasAtraso = Math.floor((hoje.getTime() - dataFim.getTime()) / (1000 * 60 * 60 * 24));
        
        alertas.push({
          id: generateId(),
          tipo: 'tarefa_atrasada',
          titulo: 'Tarefa Atrasada',
          mensagem: `${String(tarefa.titulo || 'Tarefa sem título')} - ${diasAtraso} dias de atraso`,
          nivel: diasAtraso > 7 ? 'critico' : (diasAtraso > 3 ? 'alto' : 'medio'),
          data_criacao: new Date().toISOString(),
          item_relacionado: String(tarefa.id || ''),
          acao_sugerida: 'Reagendar ou concluir tarefa'
        });
      }
    });
    
    return alertas;
  }

  private static calculateFinancialSummary(
    transacoes: Record<string, unknown>[], 
    dataInicio: Date, 
    dataFim: Date
  ): FinancialSummary {
    const transacoesPeriodo = (transacoes || []).filter(t => {
      const dataTransacao = t.data_transacao ? new Date(String(t.data_transacao)) : null;
      return dataTransacao && dataTransacao >= dataInicio && dataTransacao <= dataFim;
    });
    
    const receitas = transacoesPeriodo
      .filter(t => String(t.tipo) === 'Receita')
      .reduce((sum, t) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    
    const despesas = transacoesPeriodo
      .filter(t => String(t.tipo) === 'Despesa')
      .reduce((sum, t) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    
    const lucro = receitas - despesas;
    const margemLucro = receitas > 0 ? (lucro / receitas) * 100 : 0;
    
    // Contas futuras
    const hoje = new Date();
    const contasReceber = (transacoes || [])
      .filter(t => String(t.tipo) === 'Receita' && String(t.status) === 'Pendente' && (t.data_vencimento ? new Date(String(t.data_vencimento)) >= hoje : false))
      .reduce((sum, t) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    
    const contasPagar = (transacoes || [])
      .filter(t => String(t.tipo) === 'Despesa' && String(t.status) === 'Pendente' && (t.data_vencimento ? new Date(String(t.data_vencimento)) >= hoje : false))
      .reduce((sum, t) => sum + (parseFloat(String(t.valor || '0')) || 0), 0);
    
    // Evolução mensal simplificada (exemplo)
    const evolucaoMensal = [];
    for (let i = 5; i >= 0; i--) {
      const mes = new Date();
      mes.setMonth(mes.getMonth() - i);
      evolucaoMensal.push({
        mes: mes.toLocaleDateString('pt-BR', { month: 'short' }),
        receitas: Math.random() * 10000, // Dados de exemplo
        despesas: Math.random() * 8000,  // Dados de exemplo
        lucro: Math.random() * 2000     // Dados de exemplo
      });
    }
    
    // Gastos por categoria simplificado (exemplo)
    const gastosPorCategoria = despesas > 0 ? [
      { categoria: 'Sementes', total: despesas * 0.25 },
      { categoria: 'Fertilizantes', total: despesas * 0.30 },
      { categoria: 'Defensivos', total: despesas * 0.20 },
      { categoria: 'Combustível', total: despesas * 0.15 },
      { categoria: 'Mão de Obra', total: despesas * 0.10 }
    ] : [];
    
    return {
      receitas_periodo: receitas,
      despesas_periodo: despesas,
      lucro_periodo: lucro,
      margem_lucro_periodo: margemLucro,
      contas_receber_futuro: contasReceber,
      contas_pagar_futuro: contasPagar,
      fluxo_caixa_projetado: contasReceber - contasPagar,
      evolucao_mensal: evolucaoMensal,
      gastos_por_categoria: gastosPorCategoria
    };
  }

  private static calculateProductivitySummary(
    talhoes: Record<string, unknown>[]
  ): ProductivitySummary {
    const talhoesComProducao = talhoes.filter(t => (parseFloat(String(t.produtividade_real || '0')) || 0) > 0);
    
    const producaoTotal = talhoesComProducao.reduce((sum, t) => 
      sum + ((parseFloat(String(t.produtividade_real || '0')) || 0) * (parseFloat(String(t.area || '0')) || 0)), 0);
    
    const areaColhida = talhoesComProducao.reduce((sum, t) => sum + (parseFloat(String(t.area || '0')) || 0), 0);
    
    const produtividadeMedia = areaColhida > 0 ? producaoTotal / areaColhida : 0;
    
    const detalhePorTalhao = talhoesComProducao.map(t => ({
      talhao_id: String(t.id || ''),
      talhao_nome: String(t.nome || ''),
      cultura: String(t.cultura || ''),
      area: parseFloat(String(t.area || '0')) || 0,
      producao: (parseFloat(String(t.produtividade_real || '0')) || 0) * (parseFloat(String(t.area || '0')) || 0),
      produtividade: parseFloat(String(t.produtividade_real || '0')) || 0
    }));
    
    // Evolução mensal simplificada (exemplo)
    const evolucaoMensal = [];
    for (let i = 5; i >= 0; i--) {
      const mes = new Date();
      mes.setMonth(mes.getMonth() - i);
      evolucaoMensal.push({
        mes: mes.toLocaleDateString('pt-BR', { month: 'short' }),
        producao: Math.random() * 1000,    // Dados de exemplo
        produtividade: Math.random() * 5 // Dados de exemplo
      });
    }
    
    return {
      producao_total_periodo: producaoTotal,
      area_colhida_periodo: areaColhida,
      produtividade_media_periodo: produtividadeMedia,
      detalhe_por_talhao_periodo: detalhePorTalhao,
      comparacao_com_anterior: { // Dados de exemplo
        variacao_producao: 5.2,
        variacao_produtividade: 3.1
      },
      evolucao_producao_mensal: evolucaoMensal
    };
  }

  private static calculateInventorySummary(itensEstoque: Record<string, unknown>[]): InventorySummary {
    const valorTotal = itensEstoque.reduce((sum, item) => {
      const quantidade = parseFloat(String(item.quantidade || '0'));
      const preco = parseFloat(String(item.preco_unitario || '0'));
      return sum + (quantidade * preco);
    }, 0);
    
    const itensEstoqueBaixo = itensEstoque.filter(item => 
      (parseFloat(String(item.quantidade || '0')) || 0) <= (parseFloat(String(item.estoque_minimo || '0')) || 0)
    ).length;
    
    // Itens sem movimentação (simplificado, exemplo)
    const itensSemMovimentacao = Math.floor(itensEstoque.length * 0.1);
    
    // Categorias populares
    const categoriasCount = itensEstoque.reduce((acc: Record<string, number>, item) => {
      const categoria: string = String(item.categoria || 'Outros');
      acc[categoria] = (acc[categoria] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const categoriasPopulares = Object.entries(categoriasCount)
      .map(([categoria, total]) => ({ categoria, total })) // total is already number
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    
    return {
      total_itens_distintos: itensEstoque.length,
      valor_total_estimado: valorTotal,
      itens_com_estoque_baixo: itensEstoqueBaixo,
      itens_sem_movimentacao_30d: itensSemMovimentacao,
      categorias_populares: categoriasPopulares
    };
  }

  private static generateExampleReports(): RelatorioItem[] {
    return [
      {
        id: 'rel_prod_001',
        nome: 'Relatório de Produtividade',
        descricao: 'Análise detalhada da produtividade por talhão e cultura',
        periodo: 'Dezembro 2024', // Exemplo
        tipo: 'PDF',
        status: 'Disponível',
        data_geracao: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        tamanho: '2.4 MB'
      },
      {
        id: 'rel_fin_001',
        nome: 'Análise Financeira',
        descricao: 'Custos, receitas e margem de lucro por atividade',
        periodo: 'Dezembro 2024', // Exemplo
        tipo: 'Excel',
        status: 'Disponível',
        data_geracao: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        tamanho: '1.8 MB'
      },
      {
        id: 'rel_est_001',
        nome: 'Relatório de Estoque',
        descricao: 'Movimentação, saldo atual e previsão de necessidades',
        periodo: 'Dezembro 2024', // Exemplo
        tipo: 'PDF',
        status: 'Disponível',
        data_geracao: new Date().toISOString(),
        tamanho: '1.2 MB'
      }
    ];
  }

  private static getEmptyDashboardData(dias: number): DashboardData {
    const hoje = new Date();
    const dataInicio = new Date(hoje.getTime() - (dias * 24 * 60 * 60 * 1000));
    
    return {
      periodo: {
        inicio: dataInicio.toISOString().split('T')[0],
        fim: hoje.toISOString().split('T')[0],
        dias: dias
      },
      estatisticas: {
        talhoes: { total: 0, area_total: 0 },
        tarefas: { pendentes: 0 },
        estoque: { total_itens: 0, itens_baixo_estoque: 0 },
        financeiro: { receita: 0, despesa: 0, lucro: 0 },
        safra: {
          progresso_geral_perc: 0,
          area_total_safra_ha: 0,
          area_colhida_safra_ha: 0,
          producao_estimada_total_ton: 0,
          producao_realizada_total_ton: 0,
          detalhe_talhoes_safra: []
        }
      },
      clima: {
        disponivel: false,
        atual: {
          temperatura: 0,
          umidade: 0,
          precipitacao: 0,
          velocidade_vento: 0,
          descricao: 'Dados não disponíveis',
          data_ultima_leitura: ''
        },
        recomendacoes: ['Conecte-se à internet para obter dados atualizados'],
        alertas: []
      },
      tarefas: {
        hoje: 0,
        atrasadas: 0,
        proximas: [],
        por_prioridade: []
      },
      alertas: [],
      financeiro: {
        receitas_periodo: 0,
        despesas_periodo: 0,
        lucro_periodo: 0,
        margem_lucro_periodo: 0,
        contas_receber_futuro: 0,
        contas_pagar_futuro: 0,
        fluxo_caixa_projetado: 0,
        evolucao_mensal: [],
        gastos_por_categoria: []
      },
      produtividade: {
        producao_total_periodo: 0,
        area_colhida_periodo: 0,
        produtividade_media_periodo: 0,
        detalhe_por_talhao_periodo: [],
        comparacao_com_anterior: {
          variacao_producao: 0,
          variacao_produtividade: 0
        },
        evolucao_producao_mensal: []
      },
      estoque: {
        total_itens_distintos: 0,
        valor_total_estimado: 0,
        itens_com_estoque_baixo: 0,
        itens_sem_movimentacao_30d: 0,
        categorias_populares: []
      },
      ultima_atualizacao: Date.now()
    };
  }

  private static getEmptyKPIs(): KPIData {
    return {
      produtividade: {
        valor: 0,
        unidade: 'ton/ha',
        variacao: 0,
        meta: 5.0,
        tendencia: 'stable'
      },
      custoHectare: {
        valor: 0,
        unidade: 'R$/ha',
        variacao: 0,
        meta: 3000,
        tendencia: 'stable'
      },
      lucratividade: {
        valor: 0,
        unidade: '%',
        variacao: 0,
        meta: 25,
        tendencia: 'stable'
      },
      eficienciaIrrigacao: {
        valor: 0,
        unidade: '%',
        variacao: 0,
        meta: 90,
        tendencia: 'stable'
      }
    };
  }

  // Método utilitário para sincronizar dados pendentes
  static async syncPendingChanges(): Promise<void> {
    const electric = getElectric();
    if (!electric || !navigator.onLine) {
      console.warn('⚠️ Não é possível sincronizar: ElectricSQL não disponível ou offline');
      return;
    }

    try {
      const pendingOps = await electric.db.pending_operations.findMany({
        where: {
          // Considerar sincronizar outras tabelas se necessário
          table_name: 'relatorios', 
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      console.log(`🔄 Sincronizando ${pendingOps.length} operações pendentes do dashboard`);
      for (const op of pendingOps) {
        try {
          // Certifique-se de que op.data é uma string antes de JSON.parse
          const operationData = JSON.parse(String(op.data || '{}')); 
          
          switch (op.operation) {
            case 'CREATE':
              await apiClient.post('/relatorios', operationData);
              break;
            case 'UPDATE':
              // Certifique-se que operationData.id existe e é uma string/número
              if (operationData.id) {
                await apiClient.put(`/relatorios/${String(operationData.id)}`, operationData);
              } else {
                console.warn(`⚠️ Operação UPDATE ignorada: ID ausente em dados pendentes ${op.id}`);
              }
              break;
            case 'DELETE':
              // Certifique-se que operationData.id existe e é uma string/número
              if (operationData.id) {
                await apiClient.delete(`/relatorios/${String(operationData.id)}`);
              } else {
                 console.warn(`⚠️ Operação DELETE ignorada: ID ausente em dados pendentes ${op.id}`);
              }
              break;
            default:
              console.warn(`⚠️ Operação desconhecida encontrada: ${op.operation}`);
              continue; // Pular para a próxima operação
          }

          await electric.db.pending_operations.update({
            where: { id: String(op.id) }, // Certifique-se que op.id é string
            data: { synced: true }
          });

          console.log(`✅ Operação ${op.operation} para ${op.table_name} (ID: ${operationData.id || 'N/A'}) sincronizada`);
        } catch (syncError) {
          console.error(`❌ Erro ao sincronizar operação ${op.id} (${op.operation} para ${op.table_name}):`, syncError);
          // Considerar não marcar como synced ou ter uma estratégia de retry
        }
      }
    } catch (error) {
      console.error('❌ Erro na sincronização do dashboard:', error);
    }
  }
}

export default DashboardService;