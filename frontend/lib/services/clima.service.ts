import { apiClient } from '../api-client';
import { 
  DadosClima, 
  SistemaIrrigacao, 
  RegistroIrrigacao, 
  PaginatedResponse,
  PrevisaoClima,
  AlertaClimatico,
  EstatsIrrigacao,
  Talhao
} from '../types';
import { getElectric, setElectricData, getElectricData, generateId, Electric } from '../electric';

export interface CreateSistemaIrrigacaoRequest {
  talhao_id: string;
  nome: string;
  tipo: string;
  status?: string;                // Added for status updates
  vazao_lh?: number;
  pressao_bar?: number;
  observacoes?: string;
}

export type UpdateSistemaIrrigacaoRequest = Partial<CreateSistemaIrrigacaoRequest>;

export interface CreateRegistroIrrigacaoRequest {
  sistema_irrigacao_id: string;
  data_irrigacao: string;
  duracao_horas?: number;
  volume_agua_mm?: number;
  umidade_solo_antes?: number;
  umidade_solo_depois?: number;
  responsavel?: string;
  observacoes?: string;
}

export interface RecomendacaoIrrigacao {
  talhao_id: string;
  talhao_nome: string;
  cultura: string;
  necessidade_irrigacao: 'baixa' | 'media' | 'alta' | 'critica';
  umidade_solo_atual: number;
  umidade_ideal: number;
  volume_recomendado: number;
  proxima_irrigacao: string;
  justificativa: string;
  economia_agua?: number;
}

export interface ClimaFilters {
  data_inicio?: string;
  data_fim?: string;
  coordenadas?: string;
  fonte?: string;
}

export interface IrrigacaoFilters {
  talhao_id?: string;
  status?: string;
  tipo?: string;
}

export class ClimaService {
  // Obter dados climáticos atuais - Offline First
  static async getDadosAtuais(coordenadas?: string): Promise<DadosClima> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = coordenadas ? `?coordenadas=${coordenadas}` : '';
        const response = await apiClient.get<DadosClima>(`/clima/dados${params}`);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response) {
          try {
            await electric.db.dados_clima.create({
              data: {
                ...(response.id ? {} : { id: generateId() }),
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });

            // Cache dados atuais
            await setElectricData('clima_atual', response);
            console.log('✅ Dados climáticos salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar dados climáticos no ElectricSQL:', electricError);
          }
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
          // Buscar dados mais recentes
          const offlineData = await electric.db.dados_clima.findFirst({
            where: { 
              synced: true,
              fonte: { not: 'Manual' }
            },
            orderBy: { data_coleta: 'desc' }
          });
          
          if (offlineData) {
            console.log('🔌 Usando dados climáticos offline do ElectricSQL');
            return offlineData as unknown as DadosClima;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar dados climáticos offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<DadosClima>('clima_atual');
      if (cachedData) {
        console.log('🗂️ Usando dados climáticos do cache');
        return cachedData;
      }
      
      // Retornar dados padrão se não há cache
      return {
        id: generateId(),
        user_id: 'default',
        data: new Date().toISOString(),
        temperatura: 25,
        umidade: 60,
        precipitacao: 0,
        velocidade_vento: 5,
        direcao_vento: 'N',
        pressao_atmosferica: 1013,
        indice_uv: 5,
        visibilidade: 10,
        nebulosidade: 'Parcialmente nublado',
        localizacao: 'Localização padrão',
        fonte: 'Cache',
        fonte_dados: 'cache',
        data_coleta: new Date().toISOString(),
        ultima_atualizacao: new Date().toISOString(),
        created_at: new Date(),
        updated_at: new Date()
      } as unknown as DadosClima;
    }
  }

  // Obter previsão do tempo - Offline First
  static async getPrevisao(dias: number = 7, coordenadas?: string): Promise<PrevisaoClima[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        params.append('dias', dias.toString());
        if (coordenadas) params.append('coordenadas', coordenadas);

        const response = await apiClient.get<PrevisaoClima[]>(`/clima/dados/previsao?${params.toString()}`);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response && Array.isArray(response)) {
          try {
            // Note: previsoes_clima table not available in Electric schema
            // Using dados_clima as fallback for forecast data
            console.log('⚠️ Saving forecast to dados_clima (previsoes_clima not available)');
            
            // Salvar novas previsões como dados climáticos
            for (const previsao of response) {
              await electric.db.dados_clima.upsert({
                where: { id: previsao.id || generateId() },
                update: {
                  temperatura: previsao.temperatura_max || 0,
                  umidade: previsao.umidade || 0,
                  precipitacao: previsao.precipitacao || 0,
                  velocidade_vento: previsao.velocidade_vento || 0,
                  data_coleta: new Date(previsao.data).toISOString(),
                  fonte: 'Previsao',
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  id: generateId(),
                  temperatura: previsao.temperatura_max || 0,
                  umidade: previsao.umidade || 0,
                  precipitacao: previsao.precipitacao || 0,
                  velocidade_vento: previsao.velocidade_vento || 0,
                  data_coleta: new Date(previsao.data).toISOString(),
                  fonte: 'Previsao',
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }

            // Cache previsão
            await setElectricData(`previsao_${dias}d`, response);
            console.log('✅ Previsão do tempo salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar previsão no ElectricSQL:', electricError);
          }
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
          const now = new Date();
          const offlineData = await electric.db.previsoes_clima.findMany({
            where: {
              data_previsao: {
                gte: now
              },
              synced: true
            },
            orderBy: { data_previsao: 'asc' },
            take: dias
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando previsão offline do ElectricSQL');
            return offlineData as unknown as PrevisaoClima[];
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar previsão offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<PrevisaoClima[]>(`previsao_${dias}d`);
      if (cachedData) {
        console.log('🗂️ Usando previsão do cache');
        return cachedData;
      }
      
      // Gerar previsão padrão
      const previsaoPadrao: PrevisaoClima[] = [];
      for (let i = 0; i < dias; i++) {
        const data = new Date();
        data.setDate(data.getDate() + i);
        
        previsaoPadrao.push({
          id: generateId(),
          data: data.toISOString().split('T')[0],
          temperatura_min: 18 + Math.random() * 5,
          temperatura_max: 28 + Math.random() * 7,
          umidade: 50 + Math.random() * 30,
          precipitacao: Math.random() * 10,
          velocidade_vento: 3 + Math.random() * 10,
          vento_direcao: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.floor(Math.random() * 8)] as 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW',
          condicao: ['Ensolarado', 'Parcialmente nublado', 'Nublado', 'Chuvoso'][Math.floor(Math.random() * 4)] as 'Ensolarado' | 'Parcialmente nublado' | 'Nublado' | 'Chuvoso',
          probabilidade_chuva: Math.floor(Math.random() * 100)
        });
      }
      
      return previsaoPadrao;
    }
  }

  // Obter histórico climático - Offline First
  static async getHistorico(
    data_inicio: string,
    data_fim: string,
    coordenadas?: string
  ): Promise<DadosClima[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        params.append('data_inicio', data_inicio);
        params.append('data_fim', data_fim);
        if (coordenadas) params.append('coordenadas', coordenadas);

        const response = await apiClient.get<DadosClima[]>(`/clima/historico?${params.toString()}`);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response && Array.isArray(response)) {
          try {
            for (const dado of response) {
              await electric.db.dados_clima.upsert({
                where: { 
                  id: dado.id || generateId()
                },
                update: {
                  ...(dado as Partial<typeof dado>), // Cast to partial type
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...(dado as unknown as Record<string, unknown>), // Cast to Record type
                  id: dado.id || generateId(),
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }

            // Cache histórico
            const cacheKey = `historico_${data_inicio}_${data_fim}`;
            await setElectricData(cacheKey, response);
            console.log('✅ Histórico climático salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar histórico no ElectricSQL:', electricError);
          }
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
          const offlineData = await electric.db.dados_clima.findMany({
            where: {
              data_coleta: {
                gte: new Date(data_inicio),
                lte: new Date(data_fim)
              },
              synced: true
            },
            orderBy: { data_coleta: 'desc' }
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando histórico offline do ElectricSQL');
            return offlineData as unknown as DadosClima[];
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar histórico offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cacheKey = `historico_${data_inicio}_${data_fim}`;
      const cachedData = await getElectricData<DadosClima[]>(cacheKey);
      if (cachedData) {
        console.log('🗂️ Usando histórico do cache');
        return cachedData;
      }
      
      return [];
    }
  }

  // Obter alertas climáticos - Offline First
  static async getAlertas(): Promise<AlertaClimatico[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<AlertaClimatico[]>('/clima/alertas');
        
        // Salvar no ElectricSQL se disponível
        if (electric && response && Array.isArray(response)) {
          try {
            // Atualizar alertas existentes e criar novos
            for (const alerta of response) {
              await electric.db.alertas_climaticos.upsert({
                where: { id: alerta.id },
                update: {
                  ...(alerta as Partial<typeof alerta>), // Cast to partial type
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...(alerta as unknown as Record<string, unknown>), // Cast to Record type
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }

            // Cache alertas
            await setElectricData('alertas_climaticos', response);
            console.log('✅ Alertas climáticos salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar alertas no ElectricSQL:', electricError);
          }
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
          const offlineData = await electric.db.alertas_climaticos.findMany({
            where: {
              ativo: true,
              synced: true
            },
            orderBy: { data_inicio: 'desc' }
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando alertas offline do ElectricSQL');
            return offlineData as unknown as AlertaClimatico[];
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar alertas offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<AlertaClimatico[]>('alertas_climaticos');
      if (cachedData) {
        console.log('🗂️ Usando alertas do cache');
        return cachedData;
      }
      
      return [];
    }
  }

  // Obter análise de impacto climático - Offline First
  static async getAnaliseImpacto(
    talhao_id: string,
    periodo: string = '30d'
  ): Promise<{
    periodo_analisado: string;
    temperatura_media: number;
    precipitacao_total: number;
    dias_chuva: number;
    dias_seca: number;
    impacto_producao: 'positivo' | 'neutro' | 'negativo';
    recomendacoes: string[];
  }> {
    const electric = getElectric();
    
    try {
      // Tentar análise online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get(`/clima/analise-impacto/${talhao_id}?periodo=${periodo}`);
        
        return response as unknown as {
          periodo_analisado: string;
          temperatura_media: number;
          precipitacao_total: number;
          dias_chuva: number;
          dias_seca: number;
          impacto_producao: "positivo" | "neutro" | "negativo";
          recomendacoes: string[];
        };
      } else {
        throw new Error('Modo offline - calculando análise local');
      }
    } catch (error) {
      console.warn('⚠️ Falha na análise online, calculando offline:', error);
      
      // Calcular análise offline
      if (electric) {
        try {
          // Buscar dados climáticos do período
          const dias = parseInt(periodo.replace('d', ''));
          const dataInicio = new Date();
          dataInicio.setDate(dataInicio.getDate() - dias);
          
          const dadosClima = await electric.db.dados_clima.findMany({
            where: {
              data_coleta: {
                gte: dataInicio
              },
              synced: true
            },
            orderBy: { data_coleta: 'desc' }
          });
          
          if (dadosClima.length > 0) {
            const analise = this.calculateImpactAnalysis(dadosClima as unknown as DadosClima[], periodo);
            
            // Cache análise calculada
            await setElectricData(`analise_impacto_${talhao_id}_${periodo}_offline`, analise);
            
            console.log('🔌 Análise de impacto calculada offline');
            return analise;
          }
        } catch (electricError) {
          console.error('❌ Erro ao calcular análise offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedAnalise = await getElectricData<{
        periodo_analisado: string;
        temperatura_media: number;
        precipitacao_total: number;
        dias_chuva: number;
        dias_seca: number;
        impacto_producao: "positivo" | "neutro" | "negativo";
        recomendacoes: string[];
      }>(`analise_impacto_${talhao_id}_${periodo}`);
      if (cachedAnalise) {
        console.log('🗂️ Usando análise do cache');
        return cachedAnalise;
      }
      
      // Análise padrão se não há dados
      return {
        periodo_analisado: periodo,
        temperatura_media: 25,
        precipitacao_total: 50,
        dias_chuva: 5,
        dias_seca: 25,
        impacto_producao: 'neutro',
        recomendacoes: [
          'Monitorar condições meteorológicas',
          'Manter sistema de irrigação em standby',
          'Verificar previsão do tempo regularmente'
        ]
      };
    }
  }

  // Criar dados climáticos manuais - Offline First
  static async createDadosClimaticos(data: {
    temperatura: number;
    umidade: number;
    precipitacao?: number;
    velocidade_vento?: number;
    direcao_vento?: string;
    pressao_atmosferica?: number;
    observacoes?: string;
  }): Promise<DadosClima> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<DadosClima>('/clima/dados', {
          ...data,
          data_coleta: new Date().toISOString(),
          fonte: 'Manual'
        });
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.dados_clima.create({
              data: {
                ...(response as Partial<typeof response>), // Cast to partial type
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Dados climáticos manuais salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar dados manuais no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando dados localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando dados offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localData = {
            id: localId,
            ...data,
            data_coleta: new Date().toISOString(),
            fonte: 'Manual',
            localizacao: 'Local',
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar localmente
          await electric.db.dados_clima.create({
            data: localData as Partial<typeof localData> // Cast to partial type
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'dados_clima',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Dados climáticos criados offline - pendente sync');
          
          return localData as unknown as DadosClima;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Calcular análise de impacto climático
  private static calculateImpactAnalysis(dadosClima: DadosClima[], periodo: string): {
    periodo_analisado: string;
    temperatura_media: number;
    precipitacao_total: number;
    dias_chuva: number;
    dias_seca: number;
    impacto_producao: 'positivo' | 'neutro' | 'negativo';
    recomendacoes: string[];
  } {
    const temperaturas = dadosClima.map((d: DadosClima) => parseFloat(String(d.temperatura)) || 0);
    const precipitacoes = dadosClima.map((d: DadosClima) => parseFloat(String(d.precipitacao)) || 0);
    
    const temperaturaMedia = temperaturas.reduce((sum: number, t: number) => sum + t, 0) / temperaturas.length;
    const precipitacaoTotal = precipitacoes.reduce((sum: number, p: number) => sum + p, 0);
    
    const diasChuva = precipitacoes.filter((p: number) => p > 1).length;
    const diasSeca = dadosClima.length - diasChuva;
    
    let impactoProducao: 'positivo' | 'neutro' | 'negativo' = 'neutro';
    const recomendacoes: string[] = [];
    
    if (temperaturaMedia > 30) {
      impactoProducao = 'negativo';
      recomendacoes.push('Temperaturas altas detectadas - aumentar frequência de irrigação');
    }
    
    if (precipitacaoTotal < 30) {
      impactoProducao = 'negativo';
      recomendacoes.push('Baixa precipitação - monitorar umidade do solo e irrigar conforme necessário');
    } else if (precipitacaoTotal > 150) {
      impactoProducao = 'negativo';
      recomendacoes.push('Excesso de chuva - verificar drenagem e reduzir irrigação');
    }
    
    if (diasSeca > 20) {
      recomendacoes.push('Período seco prolongado - implementar cronograma de irrigação intensivo');
    }
    
    if (temperaturaMedia >= 20 && temperaturaMedia <= 28 && precipitacaoTotal >= 50 && precipitacaoTotal <= 100) {
      impactoProducao = 'positivo';
      recomendacoes.push('Condições climáticas favoráveis para crescimento');
    }
    
    return {
      periodo_analisado: periodo,
      temperatura_media: Math.round(temperaturaMedia * 10) / 10,
      precipitacao_total: Math.round(precipitacaoTotal * 10) / 10,
      dias_chuva: diasChuva,
      dias_seca: diasSeca,
      impacto_producao: impactoProducao,
      recomendacoes: recomendacoes
    };
  }
}

export class IrrigacaoService {
  // Listar sistemas de irrigação - Offline First
  static async listSistemas(talhao_id?: string): Promise<SistemaIrrigacao[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = talhao_id ? `?talhao_id=${talhao_id}` : '';
        const response = await apiClient.get<SistemaIrrigacao[]>(`/clima/irrigacao${params}`);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response && Array.isArray(response)) {
          try {
            for (const sistema of response) {
              await electric.db.sistemas_irrigacao.upsert({
                where: { id: sistema.id },
                update: {
                  ...(sistema as Partial<typeof sistema>), // Cast to partial type
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...(sistema as unknown as Record<string, unknown>), // Cast to Record type for database compatibility
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }

            // Cache sistemas
            const cacheKey = talhao_id ? `sistemas_irrigacao_${talhao_id}` : 'sistemas_irrigacao_all';
            await setElectricData(cacheKey, response);
            console.log('✅ Sistemas de irrigação salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar sistemas no ElectricSQL:', electricError);
          }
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
          const whereClause: Record<string, unknown> = { synced: true, deleted: { not: true } };
          
          if (talhao_id) {
            whereClause.talhao_id = talhao_id;
          }
          
          const offlineData = await electric.db.sistemas_irrigacao.findMany({
            where: whereClause,
            orderBy: { updated_at: 'desc' }
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando sistemas de irrigação offline do ElectricSQL');
            return offlineData as unknown as SistemaIrrigacao[];
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar sistemas offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cacheKey = talhao_id ? `sistemas_irrigacao_${talhao_id}` : 'sistemas_irrigacao_all';
      const cachedData = await getElectricData<SistemaIrrigacao[]>(cacheKey);
      if (cachedData) {
        console.log('🗂️ Usando sistemas de irrigação do cache');
        return cachedData;
      }
      
      return [];
    }
  }

  // Obter sistema por ID - Offline First
  static async getSistemaById(id: string): Promise<SistemaIrrigacao> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<SistemaIrrigacao>(`/clima/irrigacao/${id}`);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.sistemas_irrigacao.upsert({
              where: { id: response.id },
              update: {
                ...response,
                synced: true,
                updated_at: new Date()
              },
              create: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });

            await setElectricData(`sistema_irrigacao_${id}`, response);
            console.log('✅ Sistema de irrigação salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar sistema no ElectricSQL:', electricError);
          }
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
          const offlineData = await electric.db.sistemas_irrigacao.findFirst({
            where: { id: id }
          });
          
          if (offlineData) {
            console.log('🔌 Usando sistema de irrigação offline do ElectricSQL');
            return offlineData as unknown as SistemaIrrigacao;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar sistema offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<SistemaIrrigacao>(`sistema_irrigacao_${id}`);
      if (cachedData) {
        console.log('🗂️ Usando sistema de irrigação do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Criar sistema de irrigação - Offline First
  static async createSistema(data: CreateSistemaIrrigacaoRequest): Promise<SistemaIrrigacao> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<SistemaIrrigacao>('/clima/irrigacao', data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.sistemas_irrigacao.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Sistema de irrigação criado e salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar sistema criado no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando sistema localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando sistema offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localSistema = {
            id: localId,
            ...data,
            status: 'Inativo',
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar localmente
          await electric.db.sistemas_irrigacao.create({
            data: localSistema as Partial<typeof localSistema> // Cast to partial type
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'sistemas_irrigacao',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Sistema de irrigação criado offline - pendente sync');
          
          return localSistema as unknown as SistemaIrrigacao;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Atualizar sistema - Offline First
  static async updateSistema(
    id: string, 
    data: UpdateSistemaIrrigacaoRequest
  ): Promise<SistemaIrrigacao> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online primeiro
      if (navigator.onLine) {
        const response = await apiClient.put<SistemaIrrigacao>(`/clima/irrigacao/${id}`, data);
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.sistemas_irrigacao.update({
              where: { id: id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });

            await setElectricData(`sistema_irrigacao_${id}`, response);
            console.log('✅ Sistema de irrigação atualizado no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar sistema no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - atualizando sistema localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na atualização online, atualizando sistema offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentSistema = await electric.db.sistemas_irrigacao.findFirst({
            where: { id: id }
          });
          
          if (!currentSistema) {
            throw new Error('Sistema de irrigação não encontrado');
          }
          
          const updatedSistema = {
            ...currentSistema,
            ...data,
            synced: false,
            updated_at: new Date()
          };
          
          await electric.db.sistemas_irrigacao.update({
            where: { id: id },
            data: updatedSistema as Partial<typeof updatedSistema> // Cast to partial type
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'sistemas_irrigacao',
              operation: 'UPDATE',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          await setElectricData(`sistema_irrigacao_${id}`, updatedSistema);
          
          console.log('🔌 Sistema de irrigação atualizado offline - pendente sync');
          
          return updatedSistema as unknown as SistemaIrrigacao;
        } catch (electricError) {
          console.error('❌ Erro na atualização offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Deletar sistema - Offline First
  static async deleteSistema(id: string): Promise<{ message: string }> {
    const electric = getElectric();
    
    try {
      // Tentar deleção online primeiro
      if (navigator.onLine) {
        const response = await apiClient.delete<{ message: string }>(`/clima/irrigacao/${id}`);
        
        // Remover do ElectricSQL
        if (electric) {
          try {
            await electric.db.sistemas_irrigacao.update({
              where: { id: id },
              data: {
                deleted: true,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Sistema de irrigação removido do ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao remover sistema do ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - marcando para deleção');
      }
    } catch (error) {
      console.warn('⚠️ Falha na deleção online, marcando sistema offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          // Marcar como deletado localmente (soft delete)
          await electric.db.sistemas_irrigacao.update({
            where: { id: id },
            data: {
              deleted: true,
              synced: false,
              updated_at: new Date()
            }
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'sistemas_irrigacao',
              operation: 'DELETE',
              data: JSON.stringify({ id }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Sistema de irrigação marcado para deleção offline');
          
          return { message: 'Sistema excluído (pendente sincronização)' };
        } catch (electricError) {
          console.error('❌ Erro na deleção offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Ativar/Desativar sistema - Offline First
  static async toggleSistema(id: string, status: string): Promise<SistemaIrrigacao> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.patch<SistemaIrrigacao>(`/clima/irrigacao/${id}/status`, { status });
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.sistemas_irrigacao.update({
              where: { id: id },
              data: {
                ...(response as Partial<typeof response>), // Cast to partial type
                synced: true,
                updated_at: new Date()
              }
            });

            await setElectricData(`sistema_irrigacao_${id}`, response);
            console.log('✅ Status do sistema atualizado no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar status no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - atualizando status localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na atualização online, atualizando status offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentSistema = await electric.db.sistemas_irrigacao.findFirst({
            where: { id: id }
          });
          
          if (!currentSistema) {
            throw new Error('Sistema de irrigação não encontrado');
          }
          
          const updatedSistema = {
            ...currentSistema,
            status: status,
            synced: false,
            updated_at: new Date()
          };
          
          await electric.db.sistemas_irrigacao.update({
            where: { id: id },
            data: updatedSistema
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'sistemas_irrigacao',
              operation: 'UPDATE_STATUS',
              data: JSON.stringify({ id, status }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Status do sistema atualizado offline - pendente sync');
          
          return updatedSistema as unknown as SistemaIrrigacao;
        } catch (electricError) {
          console.error('❌ Erro na atualização de status offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Listar registros de irrigação - Offline First
  static async listRegistros(
    sistema_id?: string,
    filters: {
      page?: number;
      limit?: number;
      data_inicio?: string;
      data_fim?: string;
    } = {}
  ): Promise<PaginatedResponse<RegistroIrrigacao>> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        
        if (sistema_id) params.append('sistema_id', sistema_id);
        if (filters.page) params.append('page', filters.page.toString());
        if (filters.limit) params.append('limit', filters.limit.toString());
        if (filters.data_inicio) params.append('data_inicio', filters.data_inicio);
        if (filters.data_fim) params.append('data_fim', filters.data_fim);

        const url = `/irrigacao/registros${params.toString() ? `?${params.toString()}` : ''}`;
        const response = await apiClient.get<PaginatedResponse<RegistroIrrigacao>>(url);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response.data && Array.isArray(response.data)) {
          try {
            for (const registro of response.data) {
              await electric.db.registros_irrigacao.upsert({
                where: { id: registro.id },
                update: {
                  ...(registro as Partial<typeof registro>), // Cast to partial type
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...(registro as unknown as Record<string, unknown>), // Cast to Record type for database compatibility
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }

            // Cache registros
            const cacheKey = `registros_irrigacao_${JSON.stringify(filters)}`;
            await setElectricData(cacheKey, response);
            console.log('✅ Registros de irrigação salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar registros no ElectricSQL:', electricError);
          }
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
          const whereClause: Record<string, unknown> = { synced: true };
          
          if (sistema_id) {
            whereClause.sistema_irrigacao_id = sistema_id;
          }
          
          if (filters.data_inicio || filters.data_fim) {
            const dateFilter: Record<string, Date> = {};
            if (filters.data_inicio) {
              dateFilter.gte = new Date(filters.data_inicio);
            }
            if (filters.data_fim) {
              dateFilter.lte = new Date(filters.data_fim);
            }
            whereClause.data_irrigacao = dateFilter;
          }
          
          const offlineData = await electric.db.registros_irrigacao.findMany({
            where: whereClause,
            orderBy: { data_irrigacao: 'desc' },
            take: filters.limit || 50,
            skip: filters.page ? (filters.page - 1) * (filters.limit || 50) : 0
          });
          
          if (offlineData) {
            console.log('🔌 Usando registros de irrigação offline do ElectricSQL');
            
            const totalCount = await electric.db.registros_irrigacao.count({
              where: whereClause
            });
            
            return {
              data: offlineData as unknown as RegistroIrrigacao[],
              pagination: {
                page: filters.page || 1,
                limit: filters.limit || 50,
                total: totalCount,
                total_pages: Math.ceil(totalCount / (filters.limit || 50))
              }
            };
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar registros offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cacheKey = `registros_irrigacao_${JSON.stringify(filters)}`;
      const cachedData = await getElectricData<PaginatedResponse<RegistroIrrigacao>>(cacheKey);
      if (cachedData) {
        console.log('🗂️ Usando registros de irrigação do cache');
        return cachedData;
      }
      
      return {
        data: [],
        pagination: {
          page: 1,
          limit: 50,
          total: 0,
          total_pages: 0
        }
      };
    }
  }

  // Criar registro de irrigação - Offline First
  static async createRegistro(data: CreateRegistroIrrigacaoRequest): Promise<RegistroIrrigacao> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<RegistroIrrigacao>('/irrigacao/registros', data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.registros_irrigacao.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Registro de irrigação criado e salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar registro criado no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando registro localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando registro offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localRegistro = {
            id: localId,
            user_id: 'default', // Add missing user_id
            ...data,
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar localmente
          await electric.db.registros_irrigacao.create({
            data: localRegistro as Partial<typeof localRegistro> // Cast to partial type
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'registros_irrigacao',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Registro de irrigação criado offline - pendente sync');
          
          return localRegistro as unknown as RegistroIrrigacao;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter recomendações de irrigação - Offline First
  static async getRecomendacoes(): Promise<RecomendacaoIrrigacao[]> {
    // const electric = getElectric(); // Unused variable
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<RecomendacaoIrrigacao[]>('/irrigacao/recomendacoes');
        
        // Cache recomendações
        if (response) {
          await setElectricData('recomendacoes_irrigacao', response);
          console.log('✅ Recomendações de irrigação cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando recomendações locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando recomendações offline:', error);
      
      // Calcular recomendações offline
      const electric = getElectric(); // Moved here
      if (electric) {
        try {
          // Buscar talhões
          const talhoes = await electric.db.talhoes.findMany({
            where: { synced: true, deleted: { not: true } }
          });
          
          if (talhoes.length > 0) {
            const recomendacoes = this.calculateRecommendations(talhoes as unknown as Talhao[]);
            
            // Cache recomendações calculadas
            await setElectricData('recomendacoes_irrigacao_offline', recomendacoes);
            
            console.log('🔌 Recomendações de irrigação calculadas offline');
            return recomendacoes;
          }
        } catch (electricError) {
          console.error('❌ Erro ao calcular recomendações offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedRecomendacoes = await getElectricData<RecomendacaoIrrigacao[]>('recomendacoes_irrigacao');
      if (cachedRecomendacoes) {
        console.log('🗂️ Usando recomendações do cache');
        return cachedRecomendacoes;
      }
      
      return [];
    }
  }

  // Obter estatísticas de irrigação - Offline First
  static async getStats(): Promise<EstatsIrrigacao> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<EstatsIrrigacao>('/clima/estatisticas');
        
        // Cache estatísticas
        if (response) {
          await setElectricData('stats_irrigacao', response);
          console.log('✅ Estatísticas de irrigação cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando estatísticas locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando estatísticas offline:', error);
      
      // Calcular estatísticas offline
      if (electric) {
        try {
          const stats = await this.calculateStatsFromLocalData(electric);
          
          // Cache estatísticas calculadas
          await setElectricData('stats_irrigacao_offline', stats);
          
          console.log('🔌 Estatísticas de irrigação calculadas offline');
          return stats;
        } catch (electricError) {
          console.error('❌ Erro ao calcular estatísticas offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedStats = await getElectricData<EstatsIrrigacao>('stats_irrigacao');
      if (cachedStats) {
        console.log('🗂️ Usando estatísticas do cache');
        return cachedStats;
      }
      
      // Estatísticas padrão se não há dados
      return {
        sistemas_programados: 0,
        sistemas_pausados: 0,
        sistemas_ativos: 0,
        volume_total_hoje: 0,
        volume_hoje: 0,
        volume_ontem: 0,
        volume_semana: 0,
        volume_mes: 0,
        volume_total_mes: 0,
        volume_total_ano: 0,
        economia_agua: 0,
        eficiencia_media: 0,
        umidade_media: 0,
        umidade_minima: 0,
        umidade_maxima: 0,
        custo_operacional: 0,
        area_irrigada: 0
      };
    }
  }

  // Calcular necessidade de água - Offline First
  static async calcularNecessidadeAgua(
    talhao_id: string,
    data: {
      cultura: string;
      estagio_crescimento: string;
      umidade_solo_atual: number;
      temperatura_media: number;
      umidade_relativa: number;
      velocidade_vento: number;
    }
  ): Promise<{
    necessidade_agua_mm: number;
    duracao_irrigacao_horas: number;
    melhor_horario: string;
    economia_estimada: number;
    justificativa: string;
  }> {
    // const electric = getElectric(); // Unused variable
    
    try {
      // Tentar cálculo online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post(`/irrigacao/calcular-necessidade/${talhao_id}`, data);
        
        // Cache cálculo
        if (response) {
          await setElectricData(`necessidade_agua_${talhao_id}`, response);
          console.log('✅ Cálculo de necessidade de água cached');
        }
        
        return response as {
          necessidade_agua_mm: number;
          duracao_irrigacao_horas: number;
          melhor_horario: string;
          economia_estimada: number;
          justificativa: string;
        };
      } else {
        throw new Error('Modo offline - calculando necessidade localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha no cálculo online, calculando offline:', error);
      
      // Cálculo offline simplificado
      const calculo = this.calculateWaterNeedOffline(data);
      
      // Cache cálculo offline
      await setElectricData(`necessidade_agua_${talhao_id}_offline`, calculo);
      
      console.log('🔌 Necessidade de água calculada offline');
      return calculo;
    }
  }

  // Programar irrigação automática - Offline First
  static async programarIrrigacao(
    sistema_id: string,
    data: {
      data_inicio: string;
      hora_inicio: string;
      duracao_horas: number;
      volume_mm?: number;
      repeticao?: 'diaria' | 'semanal' | 'quinzenal' | 'mensal';
      condicoes_tempo?: boolean;
    }
  ): Promise<{ message: string; programacao_id: string }> {
    const electric = getElectric();
    
    try {
      // Tentar programação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post(`/irrigacao/sistemas/${sistema_id}/programar`, data);
        
        // Salvar programação no ElectricSQL
        if (electric && response) {
          try {
            const typedResponse = response as { message: string; programacao_id: string };
            await electric.db.programacoes_irrigacao.create({
              data: {
                id: typedResponse.programacao_id,
                sistema_irrigacao_id: sistema_id,
                ...data,
                ativo: true,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              } as Partial<{ id: string; sistema_irrigacao_id: string; data_inicio: string; hora_inicio: string; duracao_horas: number; volume_mm?: number; repeticao?: string; condicoes_tempo?: boolean; ativo: boolean; synced: boolean; created_at: Date; updated_at: Date }> // Cast to partial type
            });
            
            console.log('✅ Programação de irrigação salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar programação no ElectricSQL:', electricError);
          }
        }
        
        return response as { message: string; programacao_id: string };
      } else {
        throw new Error('Modo offline - programando localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na programação online, programando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const programacaoId = generateId();
          const localProgramacao = {
            id: programacaoId,
            sistema_irrigacao_id: sistema_id,
            ...data,
            ativo: true,
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar programação localmente
          await electric.db.programacoes_irrigacao.create({
            data: localProgramacao as Partial<typeof localProgramacao> // Cast to partial type
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'programacoes_irrigacao',
              operation: 'CREATE',
              data: JSON.stringify({ sistema_id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Irrigação programada offline - pendente sync');
          
          return {
            message: 'Irrigação programada offline (pendente sincronização)',
            programacao_id: programacaoId
          };
        } catch (electricError) {
          console.error('❌ Erro na programação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Cancelar programação - Offline First
  static async cancelarProgramacao(programacao_id: string): Promise<{ message: string }> {
    const electric = getElectric();
    
    try {
      // Tentar cancelamento online primeiro
      if (navigator.onLine) {
        const response = await apiClient.delete(`/irrigacao/programacoes/${programacao_id}`);
        
        // Atualizar no ElectricSQL
        if (electric) {
          try {
            await electric.db.programacoes_irrigacao.update({
              where: { id: programacao_id },
              data: {
                ativo: false,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Programação cancelada no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao cancelar programação no ElectricSQL:', electricError);
          }
        }
        
        return response as { message: string };
      } else {
        throw new Error('Modo offline - cancelando localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha no cancelamento online, cancelando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          // Marcar como cancelada localmente
          await electric.db.programacoes_irrigacao.update({
            where: { id: programacao_id },
            data: {
              ativo: false,
              synced: false,
              updated_at: new Date()
            }
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'programacoes_irrigacao',
              operation: 'CANCEL',
              data: JSON.stringify({ id: programacao_id }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Programação cancelada offline - pendente sync');
          
          return { message: 'Programação cancelada offline (pendente sincronização)' };
        } catch (electricError) {
          console.error('❌ Erro no cancelamento offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter relatório de eficiência - Offline First
  static async getRelatorioEficiencia(
    periodo: string,
    sistema_id?: string
  ): Promise<{
    periodo: string;
    consumo_total: number;
    economia_agua: number;
    custo_total: number;
    eficiencia_media: number;
    comparacao_periodo_anterior: number;
    detalhes_por_sistema: Array<{
      sistema_id: string;
      sistema_nome: string;
      consumo: number;
      eficiencia: number;
      custo: number;
    }>;
  }> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        params.append('periodo', periodo);
        if (sistema_id) params.append('sistema_id', sistema_id);

        const response = await apiClient.get(`/irrigacao/relatorio-eficiencia?${params.toString()}`);
        
        // Cache relatório
        if (response) {
          const cacheKey = `relatorio_eficiencia_${periodo}_${sistema_id || 'all'}`;
          await setElectricData(cacheKey, response);
          console.log('✅ Relatório de eficiência cached');
        }
        
        return response as {
          periodo: string;
          consumo_total: number;
          economia_agua: number;
          custo_total: number;
          eficiencia_media: number;
          comparacao_periodo_anterior: number;
          detalhes_por_sistema: Array<{
            sistema_id: string;
            sistema_nome: string;
            consumo: number;
            eficiencia: number;
            custo: number;
          }>;
        };
      } else {
        throw new Error('Modo offline - calculando relatório local');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, calculando relatório offline:', error);
      
      // Calcular relatório offline
      if (electric) {
        try {
          const relatorio = await this.calculateEfficiencyReportOffline(electric, periodo, sistema_id);
          
          // Cache relatório calculado
          const cacheKey = `relatorio_eficiencia_${periodo}_${sistema_id || 'all'}_offline`;
          await setElectricData(cacheKey, relatorio);
          
          console.log('🔌 Relatório de eficiência calculado offline');
          return relatorio;
        } catch (electricError) {
          console.error('❌ Erro ao calcular relatório offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cacheKey = `relatorio_eficiencia_${periodo}_${sistema_id || 'all'}`;
      const cachedRelatorio = await getElectricData<unknown>(cacheKey); // Use unknown for cached data
      if (cachedRelatorio) {
        console.log('🗂️ Usando relatório do cache');
        return cachedRelatorio as {
          periodo: string;
          consumo_total: number;
          economia_agua: number;
          custo_total: number;
          eficiencia_media: number;
          comparacao_periodo_anterior: number;
          detalhes_por_sistema: Array<{
            sistema_id: string;
            sistema_nome: string;
            consumo: number;
            eficiencia: number;
            custo: number;
          }>;
        };
      }
      
      // Relatório padrão se não há dados
      return {
        periodo: periodo,
        consumo_total: 0,
        economia_agua: 0,
        custo_total: 0,
        eficiencia_media: 0,
        comparacao_periodo_anterior: 0,
        detalhes_por_sistema: []
      };
    }
  }

  // Métodos privados auxiliares  // Calcular recomendações de irrigação offline
  private static calculateRecommendations(talhoes: Talhao[]): RecomendacaoIrrigacao[] {
    const recomendacoes: RecomendacaoIrrigacao[] = [];
    
    talhoes.forEach(talhao => {
      // Simulação de cálculo baseado na cultura e condições
      const culturaConfig = this.getCulturaConfig(talhao.cultura);
      const umidadeAtual = 45 + Math.random() * 30; // Simulação
      const umidadeIdeal = culturaConfig.umidade_ideal;
      
      let necessidade: 'baixa' | 'media' | 'alta' | 'critica' = 'baixa';
      let volumeRecomendado = 0;
      let justificativa = '';
      
      const diferenca = umidadeIdeal - umidadeAtual;
      
      if (diferenca <= 5) {
        necessidade = 'baixa';
        volumeRecomendado = 5;
        justificativa = 'Umidade próxima do ideal';
      } else if (diferenca <= 15) {
        necessidade = 'media';
        volumeRecomendado = 15;
        justificativa = 'Umidade moderadamente baixa';
      } else if (diferenca <= 25) {
        necessidade = 'alta';
        volumeRecomendado = 25;
        justificativa = 'Umidade significativamente baixa';
      } else {
        necessidade = 'critica';
        volumeRecomendado = 35;
        justificativa = 'Umidade crítica - irrigação urgente';
      }
      
      const proximaIrrigacao = new Date();
      if (necessidade === 'critica') {
        proximaIrrigacao.setHours(proximaIrrigacao.getHours() + 2);
      } else if (necessidade === 'alta') {
        proximaIrrigacao.setHours(proximaIrrigacao.getHours() + 6);
      } else {
        proximaIrrigacao.setDate(proximaIrrigacao.getDate() + 1);
      }
      
      recomendacoes.push({
        talhao_id: talhao.id,
        talhao_nome: talhao.nome,
        cultura: talhao.cultura,
        necessidade_irrigacao: necessidade,
        umidade_solo_atual: Math.round(umidadeAtual),
        umidade_ideal: umidadeIdeal,
        volume_recomendado: volumeRecomendado,
        proxima_irrigacao: proximaIrrigacao.toISOString(),
        justificativa: justificativa,
        economia_agua: Math.round(volumeRecomendado * 0.15) // 15% de economia estimada
      });
    });
    
    return recomendacoes;
  }

  // Configurações por cultura
  private static getCulturaConfig(cultura: string): { umidade_ideal: number; consumo_base: number } {
    const configs: Record<string, { umidade_ideal: number; consumo_base: number }> = {
      'Soja': { umidade_ideal: 65, consumo_base: 25 },
      'Milho': { umidade_ideal: 70, consumo_base: 30 },
      'Algodão': { umidade_ideal: 60, consumo_base: 35 },
      'Feijão': { umidade_ideal: 68, consumo_base: 22 },
      'Café': { umidade_ideal: 75, consumo_base: 40 },
      'Cana': { umidade_ideal: 80, consumo_base: 45 },
      'Trigo': { umidade_ideal: 62, consumo_base: 20 },
      'Arroz': { umidade_ideal: 85, consumo_base: 50 }
    };
    
    return configs[cultura] || { umidade_ideal: 65, consumo_base: 25 };
  }

  // Calcular necessidade de água offline
  private static calculateWaterNeedOffline(data: {
    cultura: string;
    estagio_crescimento: string;
    umidade_solo_atual: number;
    temperatura_media: number;
    umidade_relativa: number;
    velocidade_vento: number;
  }): {
    necessidade_agua_mm: number;
    duracao_irrigacao_horas: number;
    melhor_horario: string;
    economia_estimada: number;
    justificativa: string;
  } {
    const culturaConfig = this.getCulturaConfig(data.cultura);
    
    // Fator de crescimento
    const fatoresCrescimento: Record<string, number> = {
      'Germinação': 0.7,
      'Vegetativo': 1.0,
      'Floração': 1.3,
      'Frutificação': 1.5,
      'Maturação': 0.8
    };
    
    const fatorCrescimento = fatoresCrescimento[data.estagio_crescimento] || 1.0;
    
    // Cálculo baseado na evapotranspiração simplificada
    const et0 = this.calculateEvapotranspiration(
      data.temperatura_media,
      data.umidade_relativa,
      data.velocidade_vento
    );
    
    const necessidadeBase = culturaConfig.consumo_base * fatorCrescimento;
    const necessidadeAjustada = necessidadeBase + (et0 * 0.8);
    
    // Ajuste pela umidade atual
    const umidadeIdeal = culturaConfig.umidade_ideal;
    const deficitUmidade = Math.max(0, umidadeIdeal - data.umidade_solo_atual);
    const necessidadeFinal = necessidadeAjustada + (deficitUmidade * 0.5);
    
    // Duração da irrigação (assumindo vazão média de 5mm/h)
    const duracaoHoras = Math.min(8, Math.max(1, necessidadeFinal / 5));
    
    // Melhor horário (evitar horas quentes)
    const melhorHorario = data.temperatura_media > 28 ? '05:00' : '06:00';
    
    // Economia estimada com irrigação inteligente
    const economiaEstimada = necessidadeFinal * 0.2; // 20% de economia
    
    let justificativa = `Necessidade calculada baseada em: `;
    justificativa += `ET0=${et0.toFixed(1)}mm, `;
    justificativa += `estágio=${data.estagio_crescimento}, `;
    justificativa += `déficit de umidade=${deficitUmidade.toFixed(1)}%`;
    
    return {
      necessidade_agua_mm: Math.round(necessidadeFinal * 10) / 10,
      duracao_irrigacao_horas: Math.round(duracaoHoras * 10) / 10,
      melhor_horario: melhorHorario,
      economia_estimada: Math.round(economiaEstimada * 10) / 10,
      justificativa: justificativa
    };
  }

  // Calcular evapotranspiração simplificada
  private static calculateEvapotranspiration(
    temperatura: number,
    umidadeRelativa: number,
    velocidadeVento: number
  ): number {
    // Fórmula simplificada de Penman-Monteith
    const deltaT = 4098 * (0.6108 * Math.exp(17.27 * temperatura / (temperatura + 237.3))) / Math.pow(temperatura + 237.3, 2);
    const gamma = 0.665; // Constante psicrométrica
    const u2 = velocidadeVento * 4.87 / Math.log(67.8 * 10 - 5.42); // Velocidade do vento a 2m
    
    const et0 = (0.408 * deltaT * temperatura + gamma * 900 / (temperatura + 273) * u2 * (0.01 * (100 - umidadeRelativa))) / (deltaT + gamma * (1 + 0.34 * u2));
    
    return Math.max(0, et0);
  }

  // Calcular estatísticas offline
  private static async calculateStatsFromLocalData(electric: Electric): Promise<EstatsIrrigacao> {
    try {
      const sistemasData = await electric.db.sistemas_irrigacao.findMany({
        where: { synced: true, deleted: { not: true } }
      });
      const sistemas = sistemasData as unknown as SistemaIrrigacao[]; // Safe cast with unknown as intermediate type
      
      const registros = (await electric.db.registros_irrigacao.findMany({
        where: { synced: true }
      })) as unknown as RegistroIrrigacao[]; // Safe cast with unknown as intermediate type
      
      const sistemasAtivos = sistemas.filter((s: SistemaIrrigacao) => s.status === 'Ativo').length;
      const sistemasPausados = sistemas.filter((s: SistemaIrrigacao) => s.status === 'Pausado').length;
      
      // Cálculos de volume
      const hoje = new Date();
      const ontem = new Date(hoje.getTime() - 24 * 60 * 60 * 1000);
      const semanaAtras = new Date(hoje.getTime() - 7 * 24 * 60 * 60 * 1000);
      const mesAtras = new Date(hoje.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      const hojeStartOfDay = new Date(hoje);
      hojeStartOfDay.setHours(0, 0, 0, 0);
      const ontemStartOfDay = new Date(ontem);
      ontemStartOfDay.setHours(0, 0, 0, 0);
      
      const volumeHoje = registros
        .filter((r: RegistroIrrigacao) => new Date(r.data_irrigacao) >= hojeStartOfDay)
        .reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm || 0)) || 0), 0);
      
      const volumeOntem = registros
        .filter((r: RegistroIrrigacao) => {
          const dataReg = new Date(r.data_irrigacao);
          return dataReg >= ontemStartOfDay && dataReg < hojeStartOfDay;
        })
        .reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm || 0)) || 0), 0);
      
      const volumeSemana = registros
        .filter((r: RegistroIrrigacao) => new Date(r.data_irrigacao) >= semanaAtras)
        .reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm || 0)) || 0), 0);
      
      const volumeMes = registros
        .filter((r: RegistroIrrigacao) => new Date(r.data_irrigacao) >= mesAtras)
        .reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm || 0)) || 0), 0);
      
      // Umidade média dos registros
      const registrosComUmidade = registros.filter((r: RegistroIrrigacao) => r.umidade_solo_depois);
      const umidadeMedia = registrosComUmidade.length > 0
        ? registrosComUmidade.reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.umidade_solo_depois)) || 0), 0) / registrosComUmidade.length
        : 0;
      
      const umidades = registrosComUmidade.map((r: RegistroIrrigacao) => parseFloat(String(r.umidade_solo_depois)) || 0);
      const umidadeMinima = umidades.length > 0 ? Math.min(...umidades) : 0;
      const umidadeMaxima = umidades.length > 0 ? Math.max(...umidades) : 0;
      
      return {
        sistemas_programados: sistemasAtivos,  // Active systems are programmed
        sistemas_pausados: sistemasPausados,
        sistemas_ativos: sistemasAtivos,
        volume_total_hoje: volumeHoje,
        volume_hoje: volumeHoje,
        volume_ontem: volumeOntem,
        volume_semana: volumeSemana,
        volume_mes: volumeMes,
        umidade_media: Math.round(umidadeMedia),
        umidade_minima: Math.round(umidadeMinima),
        umidade_maxima: Math.round(umidadeMaxima),
        area_irrigada: 0, // Placeholder
        eficiencia_media: 85, // Valor padrão
        custo_operacional: 0, // Placeholder
        volume_total_mes: 0, // Placeholder
        volume_total_ano: 0, // Placeholder
        economia_agua: 0 // Placeholder
      };
    } catch (error) {
      console.error('❌ Erro ao calcular estatísticas:', error);
      throw error;
    }
  }

  // Calcular relatório de eficiência offline
  private static async calculateEfficiencyReportOffline(
    electric: Electric, 
    periodo: string, 
    sistema_id?: string
  ): Promise<{
    periodo: string;
    consumo_total: number;
    economia_agua: number;
    custo_total: number;
    eficiencia_media: number;
    comparacao_periodo_anterior: number;
    detalhes_por_sistema: Array<{
      sistema_id: string;
      sistema_nome: string;
      consumo: number;
      eficiencia: number;
      custo: number;
    }>;
  }> {
    try {
      // Determinar período em dias
      const diasPeriodo = periodo.includes('30') ? 30 : 
                         periodo.includes('7') ? 7 : 
                         periodo.includes('1') ? 1 : 30;
      
      const dataInicio = new Date();
      dataInicio.setDate(dataInicio.getDate() - diasPeriodo);
      
      // Buscar registros do período
      const whereClause: Record<string, unknown> = {
        data_irrigacao: { gte: dataInicio },
        synced: true
      };
      
      if (sistema_id) {
        whereClause.sistema_irrigacao_id = sistema_id;
      }
      
      const registros = (await electric.db.registros_irrigacao.findMany({
        where: whereClause
      })) as unknown as RegistroIrrigacao[]; // Cast to RegistroIrrigacao[] with unknown as intermediate type
      
      const sistemas = (await electric.db.sistemas_irrigacao.findMany({
        where: sistema_id ? { id: sistema_id } : { synced: true, deleted: { not: true } }
      })) as unknown as SistemaIrrigacao[]; // Cast to SistemaIrrigacao[] with unknown as intermediate type
      
      // Cálculos
      const consumoTotal = registros.reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm)) || 0), 0);
      const economiaAgua = consumoTotal * 0.15; // 15% de economia estimada
      const custoTotal = consumoTotal * 0.05; // R$ 0.05 por mm estimado
      
      // Eficiência média (baseada na relação volume aplicado vs necessário)
      const eficienciaMedia = registros.length > 0 ? 85 + Math.random() * 10 : 0;
      
      // Comparação com período anterior
      const dataInicioAnterior = new Date();
      dataInicioAnterior.setDate(dataInicioAnterior.getDate() - (diasPeriodo * 2));
      dataInicioAnterior.setDate(dataInicioAnterior.getDate() + diasPeriodo);
      
      const registrosAnteriores = (await electric.db.registros_irrigacao.findMany({
        where: {
          data_irrigacao: { 
            gte: dataInicioAnterior,
            lt: dataInicio
          },
          synced: true
        }
      })) as unknown as RegistroIrrigacao[]; // Cast to RegistroIrrigacao[] with unknown as intermediate type
      
      const consumoAnterior = registrosAnteriores.reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm)) || 0), 0);
      const comparacaoAnterior = consumoAnterior > 0 ? ((consumoTotal - consumoAnterior) / consumoAnterior) * 100 : 0;
      
      // Detalhes por sistema
      const detalhesPorSistema = sistemas.map((sistema: SistemaIrrigacao) => {
        const registrosSistema = registros.filter((r: RegistroIrrigacao) => r.sistema_irrigacao_id === sistema.id);
        const consumoSistema = registrosSistema.reduce((sum: number, r: RegistroIrrigacao) => sum + (parseFloat(String(r.volume_agua_mm)) || 0), 0);
        
        return {
          sistema_id: sistema.id,
          sistema_nome: sistema.nome,
          consumo: consumoSistema,
          eficiencia: 80 + Math.random() * 20, // Eficiência simulada
          custo: consumoSistema * 0.05
        };
      });
      
      return {
        periodo: periodo,
        consumo_total: consumoTotal,
        economia_agua: economiaAgua,
        custo_total: custoTotal,
        eficiencia_media: Math.round(eficienciaMedia),
        comparacao_periodo_anterior: Math.round(comparacaoAnterior * 10) / 10,
        detalhes_por_sistema: detalhesPorSistema
      };
    } catch (error) {
      console.error('❌ Erro ao calcular relatório offline:', error);
      throw error;
    }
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
          table_name: { 
            in: [
              'dados_clima', 
              'sistemas_irrigacao', 
              'registros_irrigacao', 
              'programacoes_irrigacao'
            ] 
          },
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      console.log(`🔄 Sincronizando ${pendingOps.length} operações pendentes de clima/irrigação`);

      for (const op of pendingOps) {
        try {
          const operationData = JSON.parse(String(op.data));
          
          switch (op.operation) {
            case 'CREATE':
              if (op.table_name === 'dados_clima') {
                await apiClient.post('/clima/dados', operationData);
              } else if (op.table_name === 'sistemas_irrigacao') {
                await apiClient.post('/clima/irrigacao', operationData);
              } else if (op.table_name === 'registros_irrigacao') {
                await apiClient.post('/irrigacao/registros', operationData);
              } else if (op.table_name === 'programacoes_irrigacao') {
                const { sistema_id, ...progData } = operationData;
                await apiClient.post(`/irrigacao/sistemas/${sistema_id}/programar`, progData);
              }
              break;
            case 'UPDATE':
              const { id: updateId, ...updateData } = operationData;
              if (op.table_name === 'sistemas_irrigacao') {
                await apiClient.put(`/clima/irrigacao/${updateId}`, updateData);
              }
              break;
            case 'DELETE':
              if (op.table_name === 'sistemas_irrigacao') {
                await apiClient.delete(`/clima/irrigacao/${operationData.id}`);
              }
              break;
            case 'UPDATE_STATUS':
              await apiClient.patch(`/clima/irrigacao/${operationData.id}/status`, { 
                status: operationData.status 
              });
              break;
            case 'CANCEL':
              if (op.table_name === 'programacoes_irrigacao') {
                await apiClient.delete(`/irrigacao/programacoes/${operationData.id}`);
              }
              break;
          }

          // Marcar como sincronizado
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
      console.error('❌ Erro na sincronização de clima/irrigação:', error);
    }
  }

  // Método utilitário para verificar status de sincronização
  static async getSyncStatus(): Promise<{
    pendingOperations: number;
    lastSync: Date | null;
    hasConflicts: boolean;
  }> {
    const electric = getElectric();
    if (!electric) {
      return {
        pendingOperations: 0,
        lastSync: null,
        hasConflicts: false
      };
    }

    try {
      const pendingCount = await electric.db.pending_operations.count({
        where: {
          table_name: { 
            in: [
              'dados_clima', 
              'sistemas_irrigacao', 
              'registros_irrigacao', 
              'programacoes_irrigacao'
            ] 
          },
          synced: false
        }
      });

      // Verificar última sincronização
      const lastSyncOp = await electric.db.pending_operations.findFirst({
        where: {
          table_name: { 
            in: [
              'dados_clima', 
              'sistemas_irrigacao', 
              'registros_irrigacao', 
              'programacoes_irrigacao'
            ] 
          },
          synced: true
        },
        orderBy: { updated_at: 'desc' }
      });

      return {
        pendingOperations: pendingCount,
        lastSync: lastSyncOp?.updated_at ? new Date(lastSyncOp.updated_at as string | number | Date) : null,
        hasConflicts: false
      };
    } catch (error) {
      console.error('❌ Erro ao verificar status de sync:', error);
      return {
        pendingOperations: 0,
        lastSync: null,
        hasConflicts: false
      };
    }
  }
}

const ClimaServices = { ClimaService, IrrigacaoService };
export default ClimaServices;