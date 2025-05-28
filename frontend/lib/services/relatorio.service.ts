import { getElectric, setElectricData, getElectricData, generateId, Electric } from '@/lib/electric';
import apiClient from '@/lib/api-client';
import { PaginatedResponse, Talhao, ItemEstoque, Tarefa, SistemaIrrigacao } from '@/lib/types';

// Additional interfaces for financial and irrigation data (not defined in types.ts)
export interface TransacaoFinanceira {
  id: string;
  user_id: string;
  tipo: 'Receita' | 'Despesa';
  categoria: string;
  valor: number;
  data: string;
  descricao?: string;
  talhao_id?: string;
  created_at: string;
  updated_at: string;
}

// Define interfaces for report data structures
export interface TalhaoProducao {
  id: string;
  nome: string;
  cultura: string;
  area: number;
  producao: number;
  produtividade: number;
  status: string;
}

export interface ItemEstoqueAlerta {
  id: string;
  nome: string;
  categoria: string;
  quantidade: number;
  estoque_minimo: number;
  tipo_alerta: string;
}

export interface DistribuicaoCusto {
  categoria: string;
  valor: number;
  percentual: number;
}

export interface FluxoCaixaMensal {
  mes: string;
  receitas: number;
  despesas: number;
  saldo: number;
}

export interface DadosClimaticos {
  temperatura: number;
  precipitacao: number;
  umidade: number;
  data: string;
}

// Define Relatorio interface
export interface Relatorio {
  id: string;
  user_id: string;
  nome: string;
  tipo: 'geral' | 'producao' | 'estoque' | 'financeiro' | 'tarefas' | 'clima' | 'sustentabilidade';
  descricao?: string;
  periodo: 'diario' | 'semanal' | 'mensal' | 'trimestral' | 'anual' | 'personalizado';
  formato: 'JSON' | 'PDF' | 'Excel' | 'CSV';
  status: 'Agendado' | 'Processando' | 'Disponível' | 'Erro' | 'Gerando';
  data_inicio?: string;
  data_fim?: string;
  parametros?: Record<string, unknown>;
  automatico?: boolean;
  frequencia?: 'diaria' | 'semanal' | 'mensal';
  conteudo_gerado?: RelatorioContent;
  created_at: string;
  updated_at: string;
}

export interface CreateRelatorioRequest {
  nome: string;
  tipo: 'geral' | 'producao' | 'estoque' | 'financeiro' | 'tarefas' | 'clima' | 'sustentabilidade';
  descricao?: string;
  periodo: 'diario' | 'semanal' | 'mensal' | 'trimestral' | 'anual' | 'personalizado';
  formato?: 'JSON' | 'PDF' | 'Excel' | 'CSV';
  data_inicio?: string;
  data_fim?: string;
  parametros?: Record<string, unknown>;
  automatico?: boolean;
  frequencia?: 'diaria' | 'semanal' | 'mensal';
}

export interface UpdateRelatorioRequest extends Partial<CreateRelatorioRequest> {
  id: string; // Required field to identify which report to update
}

export interface RelatorioFilters {
  page?: number;
  limit?: number;
  tipo?: string;
  status?: string;
  periodo?: string;
  automatico?: boolean;
  search?: string;
}

export interface KPI {
  id: string;
  nome: string;
  categoria: string;
  valor: string;
  unidade: string;
  meta?: string;
  variacao?: string;
  periodo: string;
  data_inicio: string;
  data_fim: string;
  tendencia?: 'crescente' | 'decrescente' | 'estavel';
  descricao?: string;
}

export interface RelatorioContent {
  nome_relatorio: string;
  tipo_relatorio: string;
  periodo_inicio_real: string;
  periodo_fim_real: string;
  data_geracao_conteudo: string;
  resumo_executivo?: {
    total_talhoes: number;
    area_total: string;
    producao_total: string;
    receita_total: string;
    custo_total: string;
    margem_lucro: string;
  };
  detalhes_producao?: {
    producao_mensal: Array<{ mes: string; producao_total: string; }>;
    talhoes_produtivos: Array<TalhaoProducao>;
    media_produtividade: string;
  };
  detalhes_estoque?: {
    valor_total_estoque: string;
    itens_por_categoria: Array<{ categoria: string; quantidade: number; valor: number; }>;
    alertas_estoque: Array<ItemEstoqueAlerta>;
  };
  detalhes_financeiro?: {
    receitas_totais: string;
    despesas_totais: string;
    distribuicao_custos: Array<DistribuicaoCusto>;
    fluxo_caixa_mensal: Array<FluxoCaixaMensal>;
  };
  detalhes_tarefas?: {
    total_tarefas: number;
    taxa_conclusao: string;
    tarefas_por_status: Record<string, number>;
    eficiencia_operacional: string;
  };
  detalhes_clima?: {
    dados_climaticos: DadosClimaticos;
    consumo_agua: string;
    eficiencia_irrigacao: string;
  };
  kpis_principais?: KPI[];
  recomendacoes?: string[];
}

export class RelatorioService {
  // Listar relatórios - Offline First
  static async list(filters: RelatorioFilters = {}): Promise<PaginatedResponse<Relatorio>> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        
        if (filters.page) params.append('page', filters.page.toString());
        if (filters.limit) params.append('limit', filters.limit.toString());
        if (filters.tipo) params.append('tipo', filters.tipo);
        if (filters.status) params.append('status', filters.status);
        if (filters.periodo) params.append('periodo', filters.periodo);
        if (filters.automatico !== undefined) params.append('automatico', filters.automatico.toString());
        if (filters.search) params.append('search', filters.search);

        const url = `/relatorios${params.toString() ? `?${params.toString()}` : ''}`;
        const response = await apiClient.get<PaginatedResponse<Relatorio>>(url);
        
        // Salvar no ElectricSQL
        if (electric && response.data && Array.isArray(response.data)) {
          for (const relatorio of response.data) {
            await electric.db.relatorios.upsert({
              where: { id: relatorio.id },
              update: { ...relatorio, synced: true, updated_at: new Date() },
              create: { ...relatorio, synced: true, created_at: new Date(), updated_at: new Date() }
            });
          }
        }
        
        // Cache resposta
        await setElectricData(`relatorios_list_${JSON.stringify(filters)}`, response);
        
        return response;
      } else {
        throw new Error('Modo offline - usando dados locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, tentando ElectricSQL:', error);
      
      // Fallback para ElectricSQL
      if (electric) {
        try {
          const whereClause: Record<string, unknown> = { synced: true };
          
          if (filters.tipo) whereClause.tipo = filters.tipo;
          if (filters.status) whereClause.status = filters.status;
          if (filters.periodo) whereClause.periodo = filters.periodo;
          if (filters.automatico !== undefined) whereClause.automatico = filters.automatico;
          
          const offlineData = await electric.db.relatorios.findMany({
            where: whereClause,
            orderBy: { updated_at: 'desc' },
            take: filters.limit || 50,
            skip: filters.page ? (filters.page - 1) * (filters.limit || 50) : 0
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando relatórios do ElectricSQL');
            
            return {
              data: offlineData as unknown as Relatorio[],
              pagination: {
                page: filters.page || 1,
                limit: filters.limit || 50,
                total: offlineData.length,
                total_pages: Math.ceil(offlineData.length / (filters.limit || 50))
              }
            };
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar relatórios offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<PaginatedResponse<Relatorio>>(`relatorios_list_${JSON.stringify(filters)}`);
      if (cachedData) {
        console.log('🗂️ Usando relatórios do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Obter relatório por ID - Offline First
  static async getById(id: string): Promise<Relatorio> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<Relatorio>(`/relatorios/${id}`);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          await electric.db.relatorios.upsert({
            where: { id: response.id },
            update: { ...response, synced: true, updated_at: new Date() },
            create: { ...response, synced: true, created_at: new Date(), updated_at: new Date() }
          });
          
          await setElectricData(`relatorio_${id}`, response);
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando dados locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, tentando ElectricSQL:', error);
      
      // Fallback para ElectricSQL
      if (electric) {
        try {
          const offlineData = await electric.db.relatorios.findFirst({
            where: { id: id }
          });
          
          if (offlineData) {
            console.log('🔌 Usando relatório do ElectricSQL');
            return offlineData as unknown as Relatorio;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar relatório offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<Relatorio>(`relatorio_${id}`);
      if (cachedData) {
        console.log('🗂️ Usando relatório do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Criar relatório - Offline First com geração local
  static async create(data: CreateRelatorioRequest): Promise<Relatorio> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Relatorio>('/relatorios', data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          await electric.db.relatorios.upsert({
            where: { id: response.id },
            update: { ...response, synced: true, updated_at: new Date() },
            create: { ...response, synced: true, created_at: new Date(), updated_at: new Date() }
          });
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando relatório localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, gerando relatório offline:', error);
      
      // Operação offline - gerar relatório localmente
      if (electric) {
        try {
          const relatorioId = generateId();
          const agora = new Date();
          
          // Calcular período
          const { dataInicio, dataFim } = RelatorioService.calculatePeriodDates(
            data.periodo, 
            data.data_inicio, 
            data.data_fim
          );
          
          // Criar relatório inicial
          const relatorioLocal: Relatorio = {
            id: relatorioId,
            user_id: 'current-user', // TODO: Get from auth context
            nome: data.nome,
            tipo: data.tipo,
            descricao: data.descricao || '',
            periodo: data.periodo,
            formato: data.formato || 'JSON',
            data_inicio: dataInicio.toISOString(),
            data_fim: dataFim.toISOString(),
            status: 'Processando',
            parametros: data.parametros || {},
            automatico: data.automatico || false,
            frequencia: data.frequencia,
            conteudo_gerado: {
              nome_relatorio: data.nome,
              tipo_relatorio: data.tipo,
              periodo_inicio_real: dataInicio.toISOString().split('T')[0],
              periodo_fim_real: dataFim.toISOString().split('T')[0],
              data_geracao_conteudo: agora.toISOString()
            },
            created_at: agora.toISOString(),
            updated_at: agora.toISOString()
          };
          
          // Salvar no ElectricSQL
          await electric.db.relatorios.create({
            data: relatorioLocal as unknown as Record<string, unknown>
          });
          
          // Gerar conteúdo do relatório offline
          setTimeout(async () => {
            try {
              const conteudoGerado = await RelatorioService.generateReportContentOffline(
                relatorioLocal, 
                dataInicio, 
                dataFim,
                electric
              );
              
              // Atualizar com conteúdo gerado
              await electric.db.relatorios.update({
                where: { id: relatorioId },
                data: {
                  status: 'Disponível',
                  conteudo_gerado: conteudoGerado,
                  updated_at: new Date()
                }
              });
              
              console.log('✅ Relatório gerado offline com sucesso');
            } catch (generateError) {
              console.error('❌ Erro na geração offline:', generateError);
              
              await electric.db.relatorios.update({
                where: { id: relatorioId },
                data: {
                  status: 'Erro',
                  updated_at: new Date()
                }
              });
            }
          }, 1000);
          
          // Salvar operação pendente para sync posterior
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'relatorios',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: agora
            }
          });
          
          console.log('🔌 Relatório criado offline - processando conteúdo');
          
          return {
            ...relatorioLocal,
            status: 'Agendado'
          } as Relatorio;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Gerar conteúdo do relatório offline
  static async generateReportContentOffline(
    relatorio: Relatorio,
    dataInicio: Date,
    dataFim: Date,
    electric: Electric
  ): Promise<RelatorioContent> {
    try {
      console.log(`🔄 Gerando relatório offline: ${relatorio.tipo}`);
      
      // Buscar dados locais
      const [talhoes, itensEstoque, tarefas, transacoes, sistemasIrrigacao] = await Promise.all([
        electric.db.talhoes.findMany({ where: { synced: true } }),
        electric.db.estoque_itens.findMany({ where: { synced: true } }),
        electric.db.tarefas.findMany({
          where: {
            synced: true,
            data_inicio: { lte: dataFim },
            OR: [
              { data_fim: { gte: dataInicio } },
              { data_fim: null }
            ]
          }
        }),
        electric.db.transacao_financeira?.findMany({
          where: {
            synced: true,
            data: { gte: dataInicio.toISOString(), lte: dataFim.toISOString() }
          }
        }) || [],
        electric.db.sistema_irrigacao?.findMany({ where: { synced: true } }) || []
      ]);
      
      // Dados base do relatório
      const conteudo: RelatorioContent = {
        nome_relatorio: relatorio.nome,
        tipo_relatorio: relatorio.tipo,
        periodo_inicio_real: dataInicio.toISOString().split('T')[0],
        periodo_fim_real: dataFim.toISOString().split('T')[0],
        data_geracao_conteudo: new Date().toISOString(),
        kpis_principais: [],
        recomendacoes: []
      };
      
      // Gerar KPIs automaticamente
      conteudo.kpis_principais = await RelatorioService.generateKPIsOffline(
        talhoes as unknown as Talhao[], 
        itensEstoque as unknown as ItemEstoque[], 
        tarefas as unknown as Tarefa[], 
        transacoes as unknown as TransacaoFinanceira[], 
        sistemasIrrigacao as unknown as SistemaIrrigacao[]
      );
      
      // Gerar conteúdo específico por tipo
      switch (relatorio.tipo) {
        case 'geral':
          conteudo.resumo_executivo = RelatorioService.generateResumoExecutivo(
            talhoes as unknown as Talhao[], 
            itensEstoque as unknown as ItemEstoque[], 
            tarefas as unknown as Tarefa[], 
            transacoes as unknown as TransacaoFinanceira[]
          );
          break;
          
        case 'producao':
          conteudo.detalhes_producao = RelatorioService.generateDetalhesProducao(
            talhoes as unknown as Talhao[], 
            dataInicio, 
            dataFim
          );
          break;
          
        case 'estoque':
          conteudo.detalhes_estoque = RelatorioService.generateDetalhesEstoque(
            itensEstoque as unknown as ItemEstoque[]
          );
          break;
          
        case 'financeiro':
          conteudo.detalhes_financeiro = RelatorioService.generateDetalhesFinanceiro(
            transacoes as unknown as TransacaoFinanceira[], 
            dataInicio, 
            dataFim
          );
          break;
          
        case 'tarefas':
          conteudo.detalhes_tarefas = RelatorioService.generateDetalhesTarefas(
            tarefas as unknown as Tarefa[]
          );
          break;
          
        case 'clima':
          conteudo.detalhes_clima = await RelatorioService.generateDetalhesClima(
            sistemasIrrigacao as unknown as SistemaIrrigacao[], 
            electric, 
            dataInicio, 
            dataFim
          );
          break;
      }
      
      // Gerar recomendações baseadas nos dados
      conteudo.recomendacoes = RelatorioService.generateRecomendacoes(conteudo);
      
      console.log('✅ Conteúdo do relatório gerado offline');
      return conteudo;
    } catch (error) {
      console.error('❌ Erro na geração de conteúdo offline:', error);
      throw error;
    }
  }  // Gerar KPIs offline
  static async generateKPIsOffline(
    talhoes: Talhao[], 
    itensEstoque: ItemEstoque[], 
    tarefas: Tarefa[], 
    transacoes: TransacaoFinanceira[], 
    sistemasIrrigacao: SistemaIrrigacao[]
  ): Promise<KPI[]> {
    const kpis: KPI[] = [];
    const agora = new Date();
    
    // Acknowledgment of unused parameters for future implementation
    void sistemasIrrigacao; // Will be used for irrigation efficiency KPIs in the future
    
    // KPI: Produtividade Média
    const talhoesComProducao = talhoes.filter(t => (t.produtividade_real || 0) > 0);
    if (talhoesComProducao.length > 0) {
      const produtividadeMedia = talhoesComProducao.reduce((sum, t) => 
        sum + (t.produtividade_real || 0), 0) / talhoesComProducao.length;
      
      kpis.push({
        id: generateId(),
        nome: 'Produtividade Média',
        categoria: 'Produção',
        valor: produtividadeMedia.toFixed(2),
        unidade: 'ton/ha',
        meta: '5.0',
        periodo: 'atual',
        data_inicio: agora.toISOString(),
        data_fim: agora.toISOString(),
        tendencia: produtividadeMedia > 4 ? 'crescente' : 'estavel'
      });
    }
    
    // KPI: Eficiência de Estoque
    const itensEstoqueBaixo = itensEstoque.filter(item => 
      (item.quantidade || 0) <= (item.estoque_minimo || 0)
    ).length;
    const eficienciaEstoque = itensEstoque.length > 0 
      ? ((itensEstoque.length - itensEstoqueBaixo) / itensEstoque.length) * 100 
      : 0;
    
    kpis.push({
      id: generateId(),
      nome: 'Eficiência de Estoque',
      categoria: 'Estoque',
      valor: eficienciaEstoque.toFixed(1),
      unidade: '%',
      meta: '90.0',
      periodo: 'atual',
      data_inicio: agora.toISOString(),
      data_fim: agora.toISOString(),
      tendencia: eficienciaEstoque > 85 ? 'crescente' : 'decrescente'
    });
    
    // KPI: Taxa de Conclusão de Tarefas
    const tarefasConcluidas = tarefas.filter(t => t.status === 'Concluída').length;
    const taxaConclusao = tarefas.length > 0 ? (tarefasConcluidas / tarefas.length) * 100 : 0;
    
    kpis.push({
      id: generateId(),
      nome: 'Taxa de Conclusão de Tarefas',
      categoria: 'Operacional',
      valor: taxaConclusao.toFixed(1),
      unidade: '%',
      meta: '85.0',
      periodo: 'atual',
      data_inicio: agora.toISOString(),
      data_fim: agora.toISOString(),
      tendencia: taxaConclusao > 80 ? 'crescente' : 'decrescente'
    });
    
    // KPI: Margem de Lucro (se há transações)
    if (transacoes.length > 0) {
      const receitas = transacoes.filter(t => t.tipo === 'Receita').reduce((sum, t) => 
        sum + t.valor, 0);
      const despesas = transacoes.filter(t => t.tipo === 'Despesa').reduce((sum, t) => 
        sum + t.valor, 0);
      const margemLucro = receitas > 0 ? ((receitas - despesas) / receitas) * 100 : 0;
      
      kpis.push({
        id: generateId(),
        nome: 'Margem de Lucro',
        categoria: 'Financeiro',
        valor: margemLucro.toFixed(1),
        unidade: '%',
        meta: '20.0',
        periodo: 'atual',
        data_inicio: agora.toISOString(),
        data_fim: agora.toISOString(),
        tendencia: margemLucro > 15 ? 'crescente' : 'decrescente'
      });
    }
    
    return kpis;
  }

  // Métodos auxiliares para geração de detalhes
  static generateResumoExecutivo(
    talhoes: Talhao[], 
    itensEstoque: ItemEstoque[], 
    tarefas: Tarefa[], 
    transacoes: TransacaoFinanceira[]
  ) {
    const areaTotal = talhoes.reduce((sum, t) => sum + (t.area || 0), 0);
    const producaoTotal = talhoes.reduce((sum, t) => sum + ((t.produtividade_real || 0) * (t.area || 0)), 0);
    
    const receitas = transacoes.filter(t => t.tipo === 'Receita').reduce((sum, t) => sum + t.valor, 0);
    const despesas = transacoes.filter(t => t.tipo === 'Despesa').reduce((sum, t) => sum + t.valor, 0);
    const margemLucro = receitas > 0 ? ((receitas - despesas) / receitas) * 100 : 0;
    
    return {
      total_talhoes: talhoes.length,
      area_total: areaTotal.toFixed(2),
      producao_total: producaoTotal.toFixed(2),
      receita_total: receitas.toFixed(2),
      custo_total: despesas.toFixed(2),
      margem_lucro: margemLucro.toFixed(2)
    };
  }
  static generateDetalhesProducao(talhoes: Talhao[], dataInicio: Date, dataFim: Date) {
    // Acknowledgment of unused parameters for future implementation
    void dataInicio; // Will be used for time-based production filtering
    void dataFim; // Will be used for time-based production filtering
    
    const talhoesComProducao = talhoes.filter(t => (t.produtividade_real || 0) > 0);
    const mediaProducao = talhoesComProducao.length > 0 
      ? talhoesComProducao.reduce((sum, t) => sum + (t.produtividade_real || 0), 0) / talhoesComProducao.length 
      : 0;
    
    // Simular produção mensal (seria mais preciso com dados reais de colheita)
    const producaoMensal = [];
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    
    for (let i = 0; i < 12; i++) {
      const producao = Math.random() * 100; // Simulação - substituir por dados reais
      producaoMensal.push({
        mes: meses[i],
        producao_total: producao.toFixed(2)
      });
    }
    
    return {
      producao_mensal: producaoMensal,
      talhoes_produtivos: talhoesComProducao.slice(0, 10).map(t => ({
        id: t.id,
        nome: t.nome,
        cultura: t.cultura,
        area: t.area,
        producao: (t.produtividade_real || 0) * t.area,
        produtividade: t.produtividade_real || 0,
        status: t.status
      })),
      media_produtividade: mediaProducao.toFixed(2)
    };
  }

  static generateDetalhesEstoque(itensEstoque: ItemEstoque[]) {
    const valorTotal = itensEstoque.reduce((sum, item) => {
      const quantidade = item.quantidade || 0;
      const preco = item.preco_unitario || 0;
      return sum + (quantidade * preco);
    }, 0);
    
    // Agrupar por categoria
    const categorias = new Map();
    itensEstoque.forEach(item => {
      const cat = item.categoria || 'Sem categoria';
      if (!categorias.has(cat)) {
        categorias.set(cat, { categoria: cat, quantidade: 0, valor: 0, itens: 0 });
      }
      const catData = categorias.get(cat);
      catData.quantidade += item.quantidade || 0;
      catData.valor += (item.quantidade || 0) * (item.preco_unitario || 0);
      catData.itens += 1;
    });
    
    // Alertas de estoque
    const alertas = itensEstoque.filter(item => 
      (item.quantidade || 0) <= (item.estoque_minimo || 0)
    ).map(item => ({
      id: item.id,
      nome: item.nome,
      quantidade: item.quantidade || 0,
      estoque_minimo: item.estoque_minimo || 0,
      categoria: item.categoria,
      tipo_alerta: (item.quantidade || 0) === 0 ? 'estoque_zerado' : 'estoque_baixo'
    }));

    return {
      valor_total_estoque: valorTotal.toFixed(2),
      itens_por_categoria: Array.from(categorias.values()),
      alertas_estoque: alertas
    };
  }
  static generateDetalhesFinanceiro(transacoes: TransacaoFinanceira[], dataInicio: Date, dataFim: Date) {
    // Acknowledgment of unused parameters for future implementation
    void dataInicio; // Will be used for time-based financial filtering
    void dataFim; // Will be used for time-based financial filtering
    
    const receitas = transacoes.filter(t => t.tipo === 'Receita');
    const despesas = transacoes.filter(t => t.tipo === 'Despesa');
    
    const receitasTotal = receitas.reduce((sum, t) => sum + t.valor, 0);
    const despesasTotal = despesas.reduce((sum, t) => sum + t.valor, 0);
    
    // Distribuição de custos por categoria
    const distribuicaoCustos = new Map();
    despesas.forEach(despesa => {
      const cat = despesa.categoria || 'Outros';
      distribuicaoCustos.set(cat, (distribuicaoCustos.get(cat) || 0) + despesa.valor);
    });
    
    const totalDespesas = despesasTotal || 1; // Evitar divisão por zero
    
    // Simular fluxo de caixa mensal
    const fluxoCaixaMensal = [];
    for (let i = 0; i < 12; i++) {
      const receitas_mes = Math.random() * 10000;
      const despesas_mes = Math.random() * 8000;
      fluxoCaixaMensal.push({
        mes: new Date(2024, i).toLocaleDateString('pt-BR', { month: 'short' }),
        receitas: receitas_mes,
        despesas: despesas_mes,
        saldo: receitas_mes - despesas_mes
      });
    }
    
    return {
      receitas_totais: receitasTotal.toFixed(2),
      despesas_totais: despesasTotal.toFixed(2),
      distribuicao_custos: Array.from(distribuicaoCustos.entries()).map(([categoria, valor]) => ({
        categoria,
        valor: Number(valor),
        percentual: (Number(valor) / totalDespesas) * 100
      })),
      fluxo_caixa_mensal: fluxoCaixaMensal
    };
  }

  static generateDetalhesTarefas(tarefas: Tarefa[]) {
    const statusCount = new Map();
    tarefas.forEach(tarefa => {
      const status = tarefa.status || 'Indefinido';
      statusCount.set(status, (statusCount.get(status) || 0) + 1);
    });
    
    const tarefasConcluidas = tarefas.filter(t => t.status === 'Concluída').length;
    const taxaConclusao = tarefas.length > 0 ? (tarefasConcluidas / tarefas.length) * 100 : 0;
    
    // Calcular eficiência operacional (tarefas concluídas dentro do período)
    const tarefasNoPrazo = tarefas.filter(t => 
      t.status === 'Concluída' && 
      t.data_fim && 
      new Date(t.updated_at) <= new Date(t.data_fim)
    ).length;
    
    const eficienciaOperacional = tarefasConcluidas > 0 ? (tarefasNoPrazo / tarefasConcluidas) * 100 : 0;
    
    return {
      total_tarefas: tarefas.length,
      taxa_conclusao: taxaConclusao.toFixed(1),
      tarefas_por_status: Object.fromEntries(statusCount),
      eficiencia_operacional: eficienciaOperacional.toFixed(1)
    };
  }

  static async generateDetalhesClima(
    sistemasIrrigacao: SistemaIrrigacao[], 
    electric: Electric, 
    dataInicio: Date, 
    dataFim: Date
  ) {
    try {
      // Buscar dados climáticos se disponíveis
      const dadosClimaticos = await electric.db.dados_clima?.findMany({
        where: {
          data: { gte: dataInicio.toISOString(), lte: dataFim.toISOString() }
        }
      }) || [];
      
      let temperaturaMedia = 0;
      let precipitacaoTotal = 0;
      let umidadeMedia = 0;
        if (dadosClimaticos.length > 0) {
        temperaturaMedia = dadosClimaticos.reduce((sum: number, d: Record<string, unknown>) => sum + (Number(d.temperatura) || 0), 0) / dadosClimaticos.length;
        precipitacaoTotal = dadosClimaticos.reduce((sum: number, d: Record<string, unknown>) => sum + (Number(d.precipitacao) || 0), 0);
        umidadeMedia = dadosClimaticos.reduce((sum: number, d: Record<string, unknown>) => sum + (Number(d.umidade) || 0), 0) / dadosClimaticos.length;
      }
      
      const sistemasAtivos = sistemasIrrigacao.filter(s => s.status === 'Ativo').length;
      const consumoAgua = sistemasIrrigacao.reduce((sum, s) => sum + (s.volume_aplicado || 0), 0);
      const eficienciaIrrigacao = sistemasAtivos > 0 ? (consumoAgua / sistemasAtivos) : 0;
      
      // Return DadosClimaticos format
      const dadosClimaticosCompletos: DadosClimaticos = {
        temperatura: temperaturaMedia,
        precipitacao: precipitacaoTotal,
        umidade: umidadeMedia,
        data: new Date().toISOString()
      };
      
      return {
        dados_climaticos: dadosClimaticosCompletos,
        consumo_agua: consumoAgua.toFixed(2),
        eficiencia_irrigacao: eficienciaIrrigacao.toFixed(2)
      };
    } catch (error) {
      console.error('❌ Erro ao gerar detalhes de clima:', error);
      return {
        dados_climaticos: { 
          temperatura: 0, 
          precipitacao: 0, 
          umidade: 0, 
          data: new Date().toISOString() 
        },
        consumo_agua: "0",
        eficiencia_irrigacao: "0"
      };
    }
  }

  static generateRecomendacoes(conteudo: RelatorioContent): string[] {
    const recomendacoes: string[] = [];
    
    // Recomendações baseadas em KPIs
    if (conteudo.kpis_principais) {
      conteudo.kpis_principais.forEach(kpi => {
        const valor = parseFloat(kpi.valor);
        const meta = parseFloat(kpi.meta || '0');
        
        if (kpi.categoria === 'Produção' && meta > 0 && valor < meta) {
          recomendacoes.push(`🌱 Produtividade abaixo da meta (${valor} vs ${meta} ${kpi.unidade}). Considere revisar práticas de cultivo.`);
        }
        
        if (kpi.categoria === 'Estoque' && valor < 85) {
          recomendacoes.push(`📦 Eficiência de estoque baixa (${valor}%). Revisar níveis de estoque mínimo.`);
        }
        
        if (kpi.categoria === 'Operacional' && valor < 80) {
          recomendacoes.push(`⚡ Taxa de conclusão de tarefas baixa (${valor}%). Revisar planejamento e recursos.`);
        }
      });
    }
    
    // Recomendações baseadas em detalhes de estoque
    if (conteudo.detalhes_estoque?.alertas_estoque && conteudo.detalhes_estoque.alertas_estoque.length > 0) {
      recomendacoes.push(`🚨 ${conteudo.detalhes_estoque.alertas_estoque.length} itens com estoque baixo. Reabastecer urgentemente.`);
    }
    
    // Recomendações padrão se nenhuma específica
    if (recomendacoes.length === 0) {
      recomendacoes.push(
        "✅ Operações dentro dos parâmetros normais.",
        "📊 Continue monitorando os KPIs regularmente.",
        "🔄 Considere automatizar relatórios para acompanhamento contínuo."
      );
    }
    
    return recomendacoes;
  }

  // Calcular datas do período
  static calculatePeriodDates(
    periodo: string, 
    customDataInicio?: string, 
    customDataFim?: string
  ): { dataInicio: Date; dataFim: Date } {
    const agora = new Date();
    let dataInicio: Date;
    let dataFim: Date;
    
    switch (periodo) {
      case 'diario':
        dataInicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
        dataFim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59);
        break;
        
      case 'semanal':
        const diaAtual = agora.getDay();
        dataInicio = new Date(agora.getTime() - (diaAtual * 24 * 60 * 60 * 1000));
        dataFim = new Date(dataInicio.getTime() + (6 * 24 * 60 * 60 * 1000));
        break;
        
      case 'mensal':
        dataInicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
        dataFim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0, 23, 59, 59);
        break;
        
      case 'trimestral':
        const trimestre = Math.floor(agora.getMonth() / 3);
        dataInicio = new Date(agora.getFullYear(), trimestre * 3, 1);
        dataFim = new Date(agora.getFullYear(), (trimestre + 1) * 3, 0, 23, 59, 59);
        break;
        
      case 'anual':
        dataInicio = new Date(agora.getFullYear(), 0, 1);
        dataFim = new Date(agora.getFullYear(), 11, 31, 23, 59, 59);
        break;
        
      case 'personalizado':
        if (customDataInicio && customDataFim) {
          dataInicio = new Date(customDataInicio);
          dataFim = new Date(customDataFim);
        } else {
          // Fallback para último mês
          dataInicio = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
          dataFim = new Date(agora.getFullYear(), agora.getMonth(), 0, 23, 59, 59);
        }
        break;
        
      default:
        // Fallback para último mês
        dataInicio = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
        dataFim = new Date(agora.getFullYear(), agora.getMonth(), 0, 23, 59, 59);
    }
    
    return { dataInicio, dataFim };
  }

  // Métodos de sincronização e utilitários
  static async syncPendingChanges(): Promise<void> {
    const electric = getElectric();
    if (!electric || !navigator.onLine) {
      console.warn('⚠️ Não é possível sincronizar: ElectricSQL não disponível ou offline');
      return;
    }

    try {
      const pendingOps = await electric.db.pending_operations.findMany({
        where: {
          table_name: 'relatorios',
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      console.log(`🔄 Sincronizando ${pendingOps.length} operações pendentes de relatórios`);

      for (const op of pendingOps) {
        try {
          let operationData;
          if (typeof op.data === 'string') {
            operationData = JSON.parse(op.data);
          } else {
            operationData = op.data;
          }
          
          switch (op.operation) {
            case 'CREATE':
              await apiClient.post('/relatorios', operationData);
              break;
            case 'UPDATE':
              await apiClient.put(`/relatorios/${operationData.id}`, operationData);
              break;
            case 'DELETE':
              await apiClient.delete(`/relatorios/${operationData.id}`);
              break;
          }          // Marcar como sincronizado
          await electric.db.pending_operations.update({
            where: { id: String(op.id) },
            data: { synced: true }
          });

          console.log(`✅ Operação ${op.operation} sincronizada`);
        } catch (syncError) {
          console.error(`❌ Erro ao sincronizar operação ${op.id}:`, syncError);
        }
      }
    } catch (error) {
      console.error('❌ Erro na sincronização de relatórios:', error);
    }
  }
}

export default RelatorioService;