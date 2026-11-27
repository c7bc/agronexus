import { apiClient } from '../api-client';
import { Talhao, PaginatedResponse } from '../types';
import { decodeTalhao, decodeTalhaoPage, type TalhaoPayload } from '../talhao-data';
import { getElectric, setElectricData, getElectricData, generateId } from '../electric';

export interface CreateTalhaoRequest {
  nome: string;
  cultura: string;
  variedade?: string;
  area: number;
  data_plantio?: string;
  data_colheita_prevista?: string;
  status?: string;
  produtividade_esperada?: number;
  custo_hectare?: number;
  receita_esperada?: number;
  coordenadas?: string;
  observacoes?: string;
  tipo_solo?: string;
  ph_solo?: number;
}

export interface UpdateTalhaoRequest extends Partial<CreateTalhaoRequest> {
  produtividade_real?: number;
}

export interface TalhaoFilters {
  page?: number;
  limit?: number;
  cultura?: string;
  status?: string;
  search?: string;
}

export interface TalhaoStats {
  total_talhoes: number;
  area_total: number;
  area_media: number;
  em_desenvolvimento: number;
  pronto_colheita: number;
  produtividade_media: number;
  custo_medio_hectare: number;
  receita_esperada_total: number;
  status_distribuicao: Record<string, number>;
  cultura_distribuicao: Record<string, { count: number; area: number }>;
}

export class TalhaoService {
  // Listar talhões com filtros e paginação - Offline First
  static async list(filters: TalhaoFilters = {}): Promise<PaginatedResponse<Talhao>> {
    const electric = getElectric();
    const owner = apiClient.readSession()?.id;
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        
        if (filters.page) params.append('page', filters.page.toString());
        if (filters.limit) params.append('limit', filters.limit.toString());
        if (filters.cultura) params.append('cultura', filters.cultura);
        if (filters.status) params.append('status', filters.status);
        if (filters.search) params.append('search', filters.search);

        const url = `/talhoes${params.toString() ? `?${params.toString()}` : ''}`;
        const response = decodeTalhaoPage(await apiClient.get<PaginatedResponse<TalhaoPayload>>(url));
        
        // Salvar no ElectricSQL se disponível
        if (electric && response.data && Array.isArray(response.data)) {
          try {
            for (const talhao of response.data) {
              await electric.db.talhoes.upsert({
                where: { id: talhao.id },
                update: {
                  ...talhao,
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...talhao,
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }
            
            // Cache da resposta completa
            await setElectricData(`talhoes_list_${JSON.stringify(filters)}`, response);
            console.log('✅ Lista de talhões salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar talhões no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando dados locais');
      }
    } catch (error) {
      if (navigator.onLine || !owner) throw error;
      
      // Fallback para ElectricSQL
      if (electric) {
        try {
          // Construir query baseada nos filtros
          let whereClause: Record<string, unknown> = { synced: true, user_id: owner };
          
          if (filters.cultura) {
            whereClause.cultura = filters.cultura;
          }
          
          if (filters.status) {
            whereClause.status = filters.status;
          }
          
          if (filters.search) {
            // Para busca, usar OR condition (limitação: não podemos fazer ILIKE no cliente)
            whereClause = {
              ...whereClause,
              OR: [
                { nome: { contains: filters.search } },
                { cultura: { contains: filters.search } },
                { variedade: { contains: filters.search } }
              ]
            };
          }
          
          const offlineData = await electric.db.talhoes.findMany({
            where: whereClause,
            orderBy: { updated_at: 'desc' },
            take: filters.limit || 50,
            skip: filters.page ? (filters.page - 1) * (filters.limit || 50) : 0
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando dados offline do ElectricSQL');
            
            // Contar total para paginação
            const total = await electric.db.talhoes.count({
              where: whereClause
            });
            
            const limit = filters.limit || 50;
            const totalPages = Math.ceil(total / limit);
            
            return {
              data: (offlineData as unknown as TalhaoPayload[]).map(decodeTalhao),
              pagination: {
                page: filters.page || 1,
                limit: limit,
                total: total,
                total_pages: totalPages
              }
            };
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar dados offline:', electricError);
        }
      }
      
      // Fallback final para cache
      const cachedData = await getElectricData<PaginatedResponse<TalhaoPayload>>(`talhoes_list_${JSON.stringify(filters)}`);
      if (cachedData?.data.length && cachedData.data.every((plot) => plot.user_id === owner)) {
        return decodeTalhaoPage(cachedData);
      }
      
      throw error;
    }
  }

  // Obter talhão por ID - Offline First
  static async getById(id: string): Promise<Talhao> {
    const electric = getElectric();
    const owner = apiClient.readSession()?.id;
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = decodeTalhao(await apiClient.get<TalhaoPayload>(`/talhoes/${id}`));
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.talhoes.upsert({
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
            
            // Cache individual
            await setElectricData(`talhao_${id}`, response);
            console.log('✅ Talhão individual salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar talhão no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando dados locais');
      }
    } catch (error) {
      if (navigator.onLine || !owner) throw error;
      
      // Fallback para ElectricSQL
      if (electric) {
        try {
          const offlineData = await electric.db.talhoes.findFirst({
            where: { id, user_id: owner }
          });
          
          if (offlineData) {
            console.log('🔌 Usando talhão offline do ElectricSQL');
            return decodeTalhao(offlineData as unknown as TalhaoPayload);
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar talhão offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<TalhaoPayload>(`talhao_${id}`);
      if (cachedData?.user_id === owner) {
        return decodeTalhao(cachedData);
      }
      
      throw error;
    }
  }

  // Criar novo talhão - Offline First
  static async create(data: CreateTalhaoRequest): Promise<Talhao> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = decodeTalhao(await apiClient.post<TalhaoPayload>('/talhoes', data));
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.talhoes.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Talhão criado e salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar talhão criado no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando localmente');
      }
    } catch (error) {
      if (navigator.onLine) throw error;
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localTalhao = {
            id: localId,
            ...data,
            status: data.status || 'Preparação',
            user_id: '', // Add missing user_id property
            ativo: true, // Add missing ativo property
            synced: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          
          // Criar localmente
          await electric.db.talhoes.create({
            data: {
              ...localTalhao,
              created_at: new Date(),
              updated_at: new Date()
            }
          });
          
          // Salvar operação pendente para sincronização posterior
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'talhoes',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Talhão criado offline - pendente sync');
          
          return localTalhao as Talhao;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Atualizar talhão - Offline First
  static async update(id: string, data: UpdateTalhaoRequest): Promise<Talhao> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online primeiro
      if (navigator.onLine) {
        const response = decodeTalhao(await apiClient.put<TalhaoPayload>(`/talhoes/${id}`, data));
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.talhoes.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            // Atualizar cache
            await setElectricData(`talhao_${id}`, response);
            console.log('✅ Talhão atualizado no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar talhão no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - atualizando localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na atualização online, atualizando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          // Buscar talhão atual
          const currentTalhao = await electric.db.talhoes.findFirst({
            where: { id: id }
          });
          
          if (!currentTalhao) {
            throw new Error('Talhão não encontrado offline');
          }
          
          const updatedTalhao = {
            ...currentTalhao,
            ...data,
            id: String(currentTalhao.id || id),
            user_id: String(currentTalhao.user_id || ''),
            ativo: Boolean(currentTalhao.ativo !== undefined ? currentTalhao.ativo : true),
            created_at: String(currentTalhao.created_at || new Date().toISOString()),
            synced: false,
            updated_at: new Date().toISOString()
          };
          
          // Atualizar localmente
          await electric.db.talhoes.update({
            where: { id: id },
            data: updatedTalhao
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'talhoes',
              operation: 'UPDATE',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          // Atualizar cache
          await setElectricData(`talhao_${id}`, updatedTalhao);
          
          console.log('🔌 Talhão atualizado offline - pendente sync');
          
          return updatedTalhao as Talhao;
        } catch (electricError) {
          console.error('❌ Erro na atualização offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Deletar talhão - Offline First
  static async delete(id: string): Promise<{ message: string }> {
    const electric = getElectric();
    
    try {
      // Tentar deleção online primeiro
      if (navigator.onLine) {
        const response = await apiClient.delete<{ message: string }>(`/talhoes/${id}`);
        
        // Remover do ElectricSQL
        if (electric) {
          try {
            await electric.db.talhoes.delete({
              where: { id: id }
            });
            
            console.log('✅ Talhão removido do ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao remover talhão do ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - marcando para deleção');
      }
    } catch (error) {
      console.warn('⚠️ Falha na deleção online, marcando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          // Marcar como deletado localmente (soft delete)
          await electric.db.talhoes.update({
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
              table_name: 'talhoes',
              operation: 'DELETE',
              data: JSON.stringify({ id }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Talhão marcado para deleção offline');
          
          return { message: 'Talhão excluído (pendente sincronização)' };
        } catch (electricError) {
          console.error('❌ Erro na deleção offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Guarda o último agregado completo da conta para quando a conexão cair.
  static async getStats(): Promise<TalhaoStats> {
    const owner = apiClient.readSession()?.id;
    const cacheKey = owner ? `talhoes_stats_${owner}` : null;
    if (navigator.onLine) {
      const stats = await apiClient.get<TalhaoStats>('/talhoes/stats');
      if (cacheKey) await setElectricData(cacheKey, stats);
      return stats;
    }
    const cached = cacheKey ? await getElectricData<TalhaoStats>(cacheKey) : null;
    if (cached) return cached;
    throw new Error('Indicadores da lavoura indisponíveis sem conexão.');
  }

  // Atualizar status do talhão - Offline First
  static async updateStatus(id: string, status: string): Promise<Talhao> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online primeiro
      if (navigator.onLine) {
        const response = decodeTalhao(await apiClient.patch<TalhaoPayload>(`/talhoes/${id}/status`, { status }));
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.talhoes.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Status do talhão atualizado no ElectricSQL');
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
          const currentTalhao = await electric.db.talhoes.findFirst({
            where: { id: id }
          });
          
          if (!currentTalhao) {
            throw new Error('Talhão não encontrado offline');
          }
          
          const updatedTalhao = {
            ...currentTalhao,
            id: String(currentTalhao.id || id),
            user_id: String(currentTalhao.user_id || ''),
            nome: String(currentTalhao.nome || ''),
            cultura: String(currentTalhao.cultura || ''),
            area: Number(currentTalhao.area || 0),
            ativo: Boolean(currentTalhao.ativo !== undefined ? currentTalhao.ativo : true),
            created_at: String(currentTalhao.created_at || new Date().toISOString()),
            status: status,
            synced: false,
            updated_at: new Date().toISOString()
          };
          
          await electric.db.talhoes.update({
            where: { id: id },
            data: {
              ...updatedTalhao,
              updated_at: new Date()
            }
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'talhoes',
              operation: 'UPDATE_STATUS',
              data: JSON.stringify({ id, status }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Status atualizado offline - pendente sync');
          
          return updatedTalhao as Talhao;
        } catch (electricError) {
          console.error('❌ Erro na atualização de status offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Registrar colheita - Offline First
  static async registrarColheita(
    id: string, 
    data: {
      data_colheita: string;
      produtividade_real: number;
      observacoes?: string;
    }
  ): Promise<Talhao> {
    const electric = getElectric();
    
    try {
      // Tentar registro online primeiro
      if (navigator.onLine) {
        const response = decodeTalhao(await apiClient.post<TalhaoPayload>(`/talhoes/${id}/colheita`, data));
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.talhoes.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Colheita registrada no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao registrar colheita no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - registrando colheita localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha no registro online, registrando colheita offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentTalhao = await electric.db.talhoes.findFirst({
            where: { id: id }
          });
          
          if (!currentTalhao) {
            throw new Error('Talhão não encontrado offline');
          }
          
          const updatedTalhao = {
            ...currentTalhao,
            id: String(currentTalhao.id || id),
            user_id: String(currentTalhao.user_id || ''),
            nome: String(currentTalhao.nome || ''),
            cultura: String(currentTalhao.cultura || ''),
            area: Number(currentTalhao.area || 0),
            ativo: Boolean(currentTalhao.ativo !== undefined ? currentTalhao.ativo : true),
            created_at: String(currentTalhao.created_at || new Date().toISOString()),
            data_colheita: data.data_colheita,
            produtividade_real: data.produtividade_real,
            observacoes: data.observacoes || currentTalhao.observacoes,
            status: 'Colheita',
            synced: false,
            updated_at: new Date().toISOString()
          };
          
          await electric.db.talhoes.update({
            where: { id: id },
            data: updatedTalhao
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'talhoes',
              operation: 'REGISTER_HARVEST',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Colheita registrada offline - pendente sync');
          
          return updatedTalhao as Talhao;
        } catch (electricError) {
          console.error('❌ Erro no registro de colheita offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter histórico de produtividade - Offline First
  static async getHistoricoProducao(id: string): Promise<Record<string, unknown>[]> {
    // const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<Record<string, unknown>[]>(`/talhoes/${id}/historico-producao`);
        
        // Cache histórico
        if (response) {
          await setElectricData(`historico_producao_${id}`, response);
          console.log('✅ Histórico de produção cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando histórico local');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao buscar histórico online, usando dados locais:', error);
      
      // Fallback para dados locais
      const cachedHistorico = await getElectricData<Record<string, unknown>[]>(`historico_producao_${id}`);
      if (cachedHistorico) {
        console.log('🗂️ Usando histórico do cache');
        return cachedHistorico;
      }
      
      // Se não há cache, retornar array vazio
      return [];
    }
  }

  // Calcular estimativas - Offline First
  static async calcularEstimativas(
    id: string,
    data: {
      cultura: string;
      area: number;
      produtividade_esperada?: number;
    }
  ): Promise<{
    receita_estimada: number;
    custo_estimado: number;
    lucro_estimado: number;
    margem_lucro: number;
  }> {
    try {
      // Tentar cálculo online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<{
          receita_estimada: number;
          custo_estimado: number;
          lucro_estimado: number;
          margem_lucro: number;
        }>(`/talhoes/${id}/calcular-estimativas`, data);
        
        // Cache estimativas
        if (response) {
          await setElectricData(`estimativas_${id}`, response);
          console.log('✅ Estimativas cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando estimativas localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha no cálculo online, usando estimativas locais:', error);
      
      // Cálculo offline simplificado
      const produtividade = data.produtividade_esperada || 0;
      const area = data.area;
      
      // Valores padrão por cultura (podem ser melhorados com dados locais)
      const precosPorCultura: Record<string, number> = {
        'Soja': 120,
        'Milho': 80,
        'Algodão': 600,
        'Feijão': 200,
        'Café': 15,
        'Cana': 45,
        'Trigo': 90,
        'Arroz': 140
      };
      
      const custosPorHectare: Record<string, number> = {
        'Soja': 2800,
        'Milho': 3200,
        'Algodão': 8500,
        'Feijão': 3500,
        'Café': 12000,
        'Cana': 4500,
        'Trigo': 2500,
        'Arroz': 4000
      };
      
      const precoUnitario = precosPorCultura[data.cultura] || 100;
      const custoHectare = custosPorHectare[data.cultura] || 3000;
      
      const receitaEstimada = area * produtividade * precoUnitario;
      const custoEstimado = area * custoHectare;
      const lucroEstimado = receitaEstimada - custoEstimado;
      const margemLucro = receitaEstimada > 0 ? (lucroEstimado / receitaEstimada) * 100 : 0;
      
      const estimativas = {
        receita_estimada: receitaEstimada,
        custo_estimado: custoEstimado,
        lucro_estimado: lucroEstimado,
        margem_lucro: margemLucro
      };
      
      // Cache estimativas calculadas
      await setElectricData(`estimativas_${id}_offline`, estimativas);
      
      console.log('🔌 Estimativas calculadas offline');
      return estimativas;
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
          table_name: 'talhoes',
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      console.log(`🔄 Sincronizando ${pendingOps.length} operações pendentes de talhões`);

      for (const op of pendingOps) {
        try {
          const operationData = JSON.parse(String(op.data));
          
          switch (String(op.operation)) {
            case 'CREATE':
              await apiClient.post('/talhoes', operationData);
              break;
            case 'UPDATE':
              const { id: updateId, ...updateData } = operationData;
              await apiClient.put(`/talhoes/${String(updateId)}`, updateData);
              break;
            case 'DELETE':
              await apiClient.delete(`/talhoes/${String(operationData.id)}`);
              break;
            case 'UPDATE_STATUS':
              await apiClient.patch(`/talhoes/${String(operationData.id)}/status`, { status: operationData.status });
              break;
            case 'REGISTER_HARVEST':
              const { id: harvestId, ...harvestData } = operationData;
              await apiClient.post(`/talhoes/${String(harvestId)}/colheita`, harvestData);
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
      console.error('❌ Erro na sincronização de talhões:', error);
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
          table_name: 'talhoes',
          synced: false
        }
      });

      // Verificar última sincronização
      const lastSyncOp = await electric.db.pending_operations.findFirst({
        where: {
          table_name: 'talhoes',
          synced: true
        },
        orderBy: { updated_at: 'desc' }
      });

      // Para este exemplo, não implementamos detecção de conflitos
      const hasConflicts = false;

      return {
        pendingOperations: pendingCount,
        lastSync: lastSyncOp?.updated_at ? new Date(String(lastSyncOp.updated_at)) : null,
        hasConflicts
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

export default TalhaoService;