import { apiClient } from '../api-client';
import { Tarefa, PaginatedResponse } from '../types';
import { getElectric, setElectricData, getElectricData, generateId } from '../electric';

export interface CreateTarefaRequest {
  talhao_id?: string;
  titulo: string;
  descricao?: string;
  tipo: string;
  status?: string;
  prioridade: string;
  data_inicio: string;
  data_fim?: string;
  hora_inicio?: string;
  hora_fim?: string;
  responsavel?: string;
  custo_estimado?: number;
  observacoes?: string;
}

export type UpdateTarefaRequest = Partial<CreateTarefaRequest>

export interface TarefaFilters {
  page?: number;
  limit?: number;
  talhao_id?: string;
  tipo?: string;
  status?: string;
  prioridade?: string;
  responsavel?: string;
  data_inicio?: string;
  data_fim?: string;
  search?: string;
  atrasadas?: boolean;
  hoje?: boolean;
  proximas?: boolean;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface TarefaStats {
  total_tarefas: number;
  pendentes: number;
  em_andamento: number;
  concluidas: number;
  canceladas: number;
  vencidas: number;
  custo_total_estimado: string;
  custo_total_real: string;
  taxa_conclusao: number;
  tempo_medio_conclusao: number;
  tarefas_por_tipo: Record<string, number>;
  tarefas_por_prioridade: Record<string, number>;
  tarefas_por_responsavel: Record<string, number>;
  produtividade_semanal: Array<{
    semana: string;
    concluidas: number;
    criadas: number;
  }>;
}

export interface AlertaTarefa {
  id: string;
  tarefa_id: string;
  titulo: string;
  tipo: 'vencimento_proximo' | 'vencida' | 'alta_prioridade' | 'sem_responsavel' | 'custo_excedido';
  data_vencimento?: string;
  horas_restantes?: number;
  dias_atraso?: number;
  severidade: 'baixa' | 'media' | 'alta' | 'critica';
  talhao_nome?: string;
  responsavel?: string;
  custo_estimado?: number;
  custo_real?: number;
}

export interface TarefaTemplate {
  id: string;
  nome: string;
  tipo: string;
  descricao: string;
  duracao_estimada: number;
  custo_estimado?: number;
  checklist?: string[];
  recursos_necessarios?: string[];
}

export interface RelatorioProducao {
  total_tarefas: number;
  tarefas_concluidas: number;
  taxa_conclusao: number;
  tempo_medio_conclusao: number;
  custo_total: number;
  economia_gerada: number;
  detalhes_por_tipo: Array<{
    tipo: string;
    total: number;
    concluidas: number;
    taxa_conclusao: number;
    tempo_medio: number;
    custo_medio: number;
  }>;
  detalhes_por_responsavel: Array<{
    responsavel: string;
    total: number;
    concluidas: number;
    taxa_conclusao: number;
    tempo_medio: number;
  }>;
}

export class TarefaService {
  // Listar tarefas - Offline First
  static async list(filters: TarefaFilters = {}): Promise<PaginatedResponse<Tarefa>> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        
        if (filters.page) params.append('page', filters.page.toString());
        if (filters.limit) params.append('limit', filters.limit.toString());
        if (filters.talhao_id) params.append('talhao_id', filters.talhao_id);
        if (filters.tipo) params.append('tipo', filters.tipo);
        if (filters.status) params.append('status', filters.status);
        if (filters.prioridade) params.append('prioridade', filters.prioridade);
        if (filters.responsavel) params.append('responsavel', filters.responsavel);
        if (filters.data_inicio) params.append('data_inicio', filters.data_inicio);
        if (filters.data_fim) params.append('data_fim', filters.data_fim);
        if (filters.search) params.append('search', filters.search);
        if (filters.atrasadas) params.append('atrasadas', 'true');
        if (filters.hoje) params.append('hoje', 'true');
        if (filters.proximas) params.append('proximas', 'true');
        if (filters.sort_by) params.append('sort_by', filters.sort_by);
        if (filters.sort_order) params.append('sort_order', filters.sort_order);

        const url = `/tarefas${params.toString() ? `?${params.toString()}` : ''}`;
        const response = await apiClient.get<PaginatedResponse<Tarefa>>(url);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response.data && Array.isArray(response.data)) {
          try {
            for (const tarefa of response.data) {
              await electric.db.tarefas.upsert({
                where: { id: tarefa.id },
                update: {
                  ...tarefa,
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...tarefa,
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }
            
            // Cache da resposta completa
            await setElectricData(`tarefas_list_${JSON.stringify(filters)}`, response);
            console.log('✅ Lista de tarefas salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar tarefas no ElectricSQL:', electricError);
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
          // Construir query baseada nos filtros
          let whereClause: Record<string, unknown> = { synced: true, deleted: { not: true } };
          
          if (filters.talhao_id) {
            whereClause.talhao_id = filters.talhao_id;
          }
          
          if (filters.tipo) {
            whereClause.tipo = filters.tipo;
          }
          
          if (filters.status) {
            whereClause.status = filters.status;
          }
          
          if (filters.prioridade) {
            whereClause.prioridade = filters.prioridade;
          }
          
          if (filters.responsavel) {
            whereClause.responsavel = filters.responsavel;
          }
          
          if (filters.data_inicio || filters.data_fim) {
            const dateFilter: { gte?: Date; lte?: Date } = {};
            if (filters.data_inicio) dateFilter.gte = new Date(filters.data_inicio);
            if (filters.data_fim) dateFilter.lte = new Date(filters.data_fim);
            whereClause.data_inicio = dateFilter;
          }
          
          if (filters.search) {
            whereClause = {
              ...whereClause,
              OR: [
                { titulo: { contains: filters.search } },
                { descricao: { contains: filters.search } },
                { responsavel: { contains: filters.search } },
                { tipo: { contains: filters.search } }
              ]
            };
          }
          
          // Filtros especiais
          if (filters.atrasadas) {
            whereClause = {
              ...whereClause,
              data_fim: { lt: new Date() },
              status: { in: ['Pendente', 'Em Andamento'] }
            };
          }
          
          if (filters.hoje) {
            const hoje = new Date();
            const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
            const fimHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59);
            
            whereClause = {
              ...whereClause,
              OR: [
                {
                  data_inicio: {
                    gte: inicioHoje,
                    lte: fimHoje
                  }
                },
                {
                  data_fim: {
                    gte: inicioHoje,
                    lte: fimHoje
                  }
                }
              ]
            };
          }
          
          if (filters.proximas) {
            const hoje = new Date();
            const proximaSetemana = new Date(hoje.getTime() + (7 * 24 * 60 * 60 * 1000));
            
            whereClause = {
              ...whereClause,
              data_inicio: {
                gte: hoje,
                lte: proximaSetemana
              },
              status: { in: ['Pendente', 'Em Andamento'] }
            };
          }
          
          // Determinar ordenação
          let orderBy: Record<string, 'asc' | 'desc'> = { data_inicio: 'asc' };
          if (filters.sort_by) {
            orderBy = { [filters.sort_by]: filters.sort_order || 'asc' };
          }
          
          const offlineData = await electric.db.tarefas.findMany({
            where: whereClause,
            orderBy: orderBy,
            take: filters.limit || 50,
            skip: filters.page ? (filters.page - 1) * (filters.limit || 50) : 0
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando tarefas offline do ElectricSQL');
            
            // Contar total para paginação
            const total = await electric.db.tarefas.count({
              where: whereClause
            });
            
            const limit = filters.limit || 50;
            const totalPages = Math.ceil(total / limit);
            
            return {
              data: offlineData as unknown as Tarefa[],
              pagination: {
                page: filters.page || 1,
                limit: limit,
                total: total,
                total_pages: totalPages
              }
            };
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar tarefas offline:', electricError);
        }
      }
      
      // Fallback final para cache
      const cachedData = await getElectricData<PaginatedResponse<Tarefa>>(`tarefas_list_${JSON.stringify(filters)}`);
      if (cachedData) {
        console.log('🗂️ Usando tarefas do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Obter tarefa por ID - Offline First
  static async getById(id: string): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<Tarefa>(`/tarefas/${id}`);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.upsert({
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
            await setElectricData(`tarefa_${id}`, response);
            console.log('✅ Tarefa individual salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar tarefa no ElectricSQL:', electricError);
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
          const offlineData = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (offlineData) {
            console.log('🔌 Usando tarefa offline do ElectricSQL');
            return offlineData as unknown as Tarefa;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar tarefa offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<Tarefa>(`tarefa_${id}`);
      if (cachedData) {
        console.log('🗂️ Usando tarefa do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Criar nova tarefa - Offline First
  static async create(data: CreateTarefaRequest): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Tarefa>('/tarefas', data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Tarefa criada e salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar tarefa criada no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando tarefa offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localTarefa = {
            id: localId,
            ...data,
            status: data.status || 'Pendente',
            custo_real: 0,
            tempo_gasto: 0,
            progresso: 0,
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar localmente
          await electric.db.tarefas.create({
            data: localTarefa
          });
          
          // Salvar operação pendente para sincronização posterior
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa criada offline - pendente sync');
          
          return localTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Atualizar tarefa - Offline First
  static async update(id: string, data: UpdateTarefaRequest): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online primeiro
      if (navigator.onLine) {
        const response = await apiClient.put<Tarefa>(`/tarefas/${id}`, data);
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            // Atualizar cache
            await setElectricData(`tarefa_${id}`, response);
            console.log('✅ Tarefa atualizada no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar tarefa no ElectricSQL:', electricError);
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
          // Buscar tarefa atual
          const currentTarefa = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (!currentTarefa) {
            throw new Error('Tarefa não encontrada offline');
          }
          
          const updatedTarefa = {
            ...currentTarefa,
            ...data,
            synced: false,
            updated_at: new Date()
          };
          
          // Atualizar localmente
          await electric.db.tarefas.update({
            where: { id: id },
            data: updatedTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'UPDATE',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          // Atualizar cache
          await setElectricData(`tarefa_${id}`, updatedTarefa);
          
          console.log('🔌 Tarefa atualizada offline - pendente sync');
          
          return updatedTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro na atualização offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Deletar tarefa - Offline First
  static async delete(id: string): Promise<{ message: string }> {
    const electric = getElectric();
    
    try {
      // Tentar deleção online primeiro
      if (navigator.onLine) {
        const response = await apiClient.delete<{ message: string }>(`/tarefas/${id}`);
        
        // Remover do ElectricSQL
        if (electric) {
          try {
            await electric.db.tarefas.delete({
              where: { id: id }
            });
            
            console.log('✅ Tarefa removida do ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao remover tarefa do ElectricSQL:', electricError);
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
          await electric.db.tarefas.update({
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
              table_name: 'tarefas',
              operation: 'DELETE',
              data: JSON.stringify({ id }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa marcada para deleção offline');
          
          return { message: 'Tarefa excluída (pendente sincronização)' };
        } catch (electricError) {
          console.error('❌ Erro na deleção offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter estatísticas das tarefas - Offline First
  static async getStats(): Promise<TarefaStats> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<TarefaStats>('/tarefas/stats');
        
        // Cache estatísticas
        if (response) {
          await setElectricData('tarefas_stats', response);
          console.log('✅ Estatísticas de tarefas cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando estatísticas locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao buscar stats online, calculando offline:', error);
      
      // Calcular estatísticas offline
      if (electric) {
        try {
          const tarefas = await electric.db.tarefas.findMany({
            where: { 
              synced: true,
              deleted: { not: true }
            }
          });
          
          if (tarefas.length > 0) {
            const stats = this.calculateStatsFromData(tarefas as unknown as Tarefa[]);
            
            // Cache stats calculadas
            await setElectricData('tarefas_stats_offline', stats);
            
            console.log('🔌 Estatísticas calculadas offline');
            return stats;
          }
        } catch (electricError) {
          console.error('❌ Erro ao calcular stats offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedStats = await getElectricData<TarefaStats>('tarefas_stats');
      if (cachedStats) {
        console.log('🗂️ Usando estatísticas do cache');
        return cachedStats;
      }
      
      // Retornar stats vazias se não há dados
      return {
        total_tarefas: 0,
        pendentes: 0,
        em_andamento: 0,
        concluidas: 0,
        canceladas: 0,
        vencidas: 0,
        custo_total_estimado: "0",
        custo_total_real: "0",
        taxa_conclusao: 0,
        tempo_medio_conclusao: 0,
        tarefas_por_tipo: {},
        tarefas_por_prioridade: {},
        tarefas_por_responsavel: {},
        produtividade_semanal: []
      };
    }
  }

  // Atualizar status da tarefa - Offline First
  static async updateStatus(
    id: string, 
    status: string,
    observacao?: string
  ): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online primeiro
      if (navigator.onLine) {
        const response = await apiClient.patch<Tarefa>(`/tarefas/${id}/status`, { 
          status, 
          observacao 
        });
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Status da tarefa atualizado no ElectricSQL');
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
          const currentTarefa = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (!currentTarefa) {
            throw new Error('Tarefa não encontrada offline');
          }
          
          const updatedTarefa = {
            ...currentTarefa,
            status: status,
            observacoes: observacao || currentTarefa.observacoes,
            synced: false,
            updated_at: new Date(),
            ...(status === 'Concluída' && { data_conclusao: new Date().toISOString() })
          };
          
          await electric.db.tarefas.update({
            where: { id: id },
            data: updatedTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'UPDATE_STATUS',
              data: JSON.stringify({ id, status, observacao }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Status atualizado offline - pendente sync');
          
          return updatedTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro na atualização de status offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Iniciar tarefa - Offline First
  static async iniciar(id: string, observacao?: string): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Tarefa>(`/tarefas/${id}/iniciar`, { observacao });
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Tarefa iniciada e atualizada no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar tarefa iniciada no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - iniciando tarefa localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao iniciar online, iniciando tarefa offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentTarefa = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (!currentTarefa) {
            throw new Error('Tarefa não encontrada offline');
          }
          
          const updatedTarefa = {
            ...currentTarefa,
            status: 'Em Andamento',
            data_inicio_real: new Date().toISOString(),
            observacoes: observacao || currentTarefa.observacoes,
            synced: false,
            updated_at: new Date()
          };
          
          await electric.db.tarefas.update({
            where: { id: id },
            data: updatedTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'INICIAR',
              data: JSON.stringify({ id, observacao }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa iniciada offline - pendente sync');
          
          return updatedTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro ao iniciar tarefa offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Concluir tarefa - Offline First
  static async concluir(
    id: string,
    data: {
      custo_real?: number;
      observacoes?: string;
      data_conclusao?: string;
    }
  ): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Tarefa>(`/tarefas/${id}/concluir`, data);
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Tarefa concluída e atualizada no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar tarefa concluída no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - concluindo tarefa localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao concluir online, concluindo tarefa offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentTarefa = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (!currentTarefa) {
            throw new Error('Tarefa não encontrada offline');
          }
          
          const updatedTarefa = {
            ...currentTarefa,
            status: 'Concluída',
            custo_real: data.custo_real || currentTarefa.custo_real,
            observacoes: data.observacoes || currentTarefa.observacoes,
            data_conclusao: data.data_conclusao || new Date().toISOString(),
            progresso: 100,
            synced: false,
            updated_at: new Date()
          };
          
          await electric.db.tarefas.update({
            where: { id: id },
            data: updatedTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'CONCLUIR',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa concluída offline - pendente sync');
          
          return updatedTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro ao concluir tarefa offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Cancelar tarefa - Offline First
  static async cancelar(id: string, motivo: string): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Tarefa>(`/tarefas/${id}/cancelar`, { motivo });
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Tarefa cancelada e atualizada no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar tarefa cancelada no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - cancelando tarefa localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao cancelar online, cancelando tarefa offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentTarefa = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (!currentTarefa) {
            throw new Error('Tarefa não encontrada offline');
          }
          
          const updatedTarefa = {
            ...currentTarefa,
            status: 'Cancelada',
            motivo_cancelamento: motivo,
            data_cancelamento: new Date().toISOString(),
            synced: false,
            updated_at: new Date()
          };
          
          await electric.db.tarefas.update({
            where: { id: id },
            data: updatedTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'CANCELAR',
              data: JSON.stringify({ id, motivo }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa cancelada offline - pendente sync');
          
          return updatedTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro ao cancelar tarefa offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter alertas de tarefas - Offline First
  static async getAlertas(): Promise<AlertaTarefa[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<AlertaTarefa[]>('/tarefas/alertas');
        
        // Cache alertas
        if (response) {
          await setElectricData('tarefas_alertas', response);
          console.log('✅ Alertas de tarefas cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando alertas locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao buscar alertas online, calculando offline:', error);
      
      // Calcular alertas offline
      if (electric) {
        try {
          const tarefas = await electric.db.tarefas.findMany({
            where: { 
              synced: true,
              deleted: { not: true },
              status: { in: ['Pendente', 'Em Andamento'] }
            }
          });
          
          const alertas = this.calculateAlertasFromData(tarefas as unknown as (Tarefa & { talhao?: { nome?: string } })[]);
          
          // Cache alertas calculados
          await setElectricData('tarefas_alertas_offline', alertas);
          
          console.log('🔌 Alertas calculados offline');
          return alertas;
        } catch (electricError) {
          console.error('❌ Erro ao calcular alertas offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedAlertas = await getElectricData<AlertaTarefa[]>('tarefas_alertas');
      if (cachedAlertas) {
        console.log('🗂️ Usando alertas do cache');
        return cachedAlertas;
      }
      
      // Retornar array vazio se não há dados
      return [];
    }
  }

  // Obter tarefas por data (para calendar) - Offline First
  static async getTarefasPorData(
    data_inicio: string, 
    data_fim: string
  ): Promise<Tarefa[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        params.append('data_inicio', data_inicio);
        params.append('data_fim', data_fim);
        
        const response = await apiClient.get<Tarefa[]>(`/tarefas/calendario?${params.toString()}`);
        
        // Cache tarefas do calendário
        if (response) {
          await setElectricData(`tarefas_calendario_${data_inicio}_${data_fim}`, response);
          console.log('✅ Tarefas do calendário cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando dados locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha na busca online, tentando dados locais:', error);
      
      // Buscar dados offline
      if (electric) {
        try {
          const tarefas = await electric.db.tarefas.findMany({
            where: {
              synced: true,
              deleted: { not: true },
              OR: [
                {
                  data_inicio: {
                    gte: new Date(data_inicio),
                    lte: new Date(data_fim)
                  }
                },
                {
                  data_fim: {
                    gte: new Date(data_inicio),
                    lte: new Date(data_fim)
                  }
                }
              ]
            },
            orderBy: { data_inicio: 'asc' }
          });
          
          if (tarefas && tarefas.length > 0) {
            console.log('🔌 Usando tarefas do calendário offline');
            return tarefas as unknown as Tarefa[];
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar tarefas do calendário offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<Tarefa[]>(`tarefas_calendario_${data_inicio}_${data_fim}`);
      if (cachedData) {
        console.log('🗂️ Usando tarefas do calendário do cache');
        return cachedData;
      }
      
      return [];
    }
  }

  // Duplicar tarefa - Offline First
  static async duplicar(
    id: string,
    data: {
      nova_data_inicio: string;
      nova_data_fim?: string;
      talhao_id?: string;
    }
  ): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Tarefa>(`/tarefas/${id}/duplicar`, data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Tarefa duplicada e salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar tarefa duplicada no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - duplicando tarefa localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na duplicação online, duplicando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const originalTarefa = await electric.db.tarefas.findFirst({
            where: { id: id }
          });
          
          if (!originalTarefa) {
            throw new Error('Tarefa original não encontrada offline');
          }
          
          const duplicatedTarefa = {
            id: generateId(),
            titulo: `${originalTarefa.titulo} (Cópia)`,
            descricao: originalTarefa.descricao,
            tipo: originalTarefa.tipo,
            status: 'Pendente',
            prioridade: originalTarefa.prioridade,
            data_inicio: data.nova_data_inicio,
            data_fim: data.nova_data_fim || originalTarefa.data_fim,
            talhao_id: data.talhao_id || originalTarefa.talhao_id,
            responsavel: originalTarefa.responsavel,
            custo_estimado: originalTarefa.custo_estimado,
            observacoes: originalTarefa.observacoes,
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          await electric.db.tarefas.create({
            data: duplicatedTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'DUPLICATE',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa duplicada offline - pendente sync');
          
          return duplicatedTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro na duplicação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter templates de tarefas - Offline First
  static async getTemplates(): Promise<TarefaTemplate[]> {
    // const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<TarefaTemplate[]>('/tarefas/templates');
        
        // Cache templates
        if (response) {
          await setElectricData('tarefas_templates', response);
          console.log('✅ Templates de tarefas cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando templates locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao buscar templates online, usando dados locais:', error);
      
      // Fallback para cache
      const cachedTemplates = await getElectricData<TarefaTemplate[]>('tarefas_templates');
      if (cachedTemplates) {
        console.log('🗂️ Usando templates do cache');
        return cachedTemplates;
      }
      
      // Templates padrão se não há cache
      return [
        {
          id: 'template_1',
          nome: 'Plantio',
          tipo: 'Plantio',
          descricao: 'Atividade de plantio das sementes',
          duracao_estimada: 480, // 8 horas
          custo_estimado: 500,
          checklist: ['Preparar sementes', 'Verificar condições do solo', 'Plantar', 'Irrigar'],
          recursos_necessarios: ['Sementes', 'Máquina plantadeira', 'Água']
        },
        {
          id: 'template_2',
          nome: 'Irrigação',
          tipo: 'Irrigação',
          descricao: 'Atividade de irrigação das culturas',
          duracao_estimada: 120, // 2 horas
          custo_estimado: 100,
          checklist: ['Verificar sistema', 'Ligar irrigação', 'Monitorar'],
          recursos_necessarios: ['Sistema de irrigação', 'Água', 'Energia']
        },
        {
          id: 'template_3',
          nome: 'Aplicação de Defensivos',
          tipo: 'Tratamento',
          descricao: 'Aplicação de defensivos nas culturas',
          duracao_estimada: 240, // 4 horas
          custo_estimado: 300,
          checklist: ['Preparar calda', 'Verificar equipamentos', 'Aplicar', 'Limpeza'],
          recursos_necessarios: ['Defensivos', 'Pulverizador', 'EPI']
        }
      ];
    }
  }

  // Criar tarefa a partir de template - Offline First
  static async criarDeTemplate(
    template_id: string,
    data: {
      talhao_id?: string;
      data_inicio: string;
      responsavel?: string;
    }
  ): Promise<Tarefa> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<Tarefa>(`/tarefas/templates/${template_id}/criar`, data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.tarefas.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Tarefa criada de template e salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar tarefa de template no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando de template localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando de template offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          // Buscar template nos dados cached
          const templates = await this.getTemplates();
          const template = templates.find(t => t.id === template_id);
          
          if (!template) {
            throw new Error('Template não encontrado');
          }
          
          const novaTarefa = {
            id: generateId(),
            titulo: template.nome,
            descricao: template.descricao,
            tipo: template.tipo,
            status: 'Pendente',
            prioridade: 'Media',
            data_inicio: data.data_inicio,
            talhao_id: data.talhao_id,
            responsavel: data.responsavel,
            custo_estimado: template.custo_estimado || 0,
            observacoes: `Criada a partir do template: ${template.nome}`,
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          await electric.db.tarefas.create({
            data: novaTarefa
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'tarefas',
              operation: 'CREATE_FROM_TEMPLATE',
              data: JSON.stringify({ template_id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Tarefa criada de template offline - pendente sync');
          
          return novaTarefa as unknown as Tarefa;
        } catch (electricError) {
          console.error('❌ Erro na criação de template offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Gerar relatório de produtividade - Offline First
  static async getRelatorioProducao(
    filtros: {
      data_inicio: string;
      data_fim: string;
      responsavel?: string;
      tipo?: string;
    }
  ): Promise<RelatorioProducao> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        params.append('data_inicio', filtros.data_inicio);
        params.append('data_fim', filtros.data_fim);
        if (filtros.responsavel) params.append('responsavel', filtros.responsavel);
        if (filtros.tipo) params.append('tipo', filtros.tipo);

        const response = await apiClient.get<RelatorioProducao>(`/tarefas/relatorio-producao?${params.toString()}`);
        
        // Cache relatório
        if (response) {
          const cacheKey = `relatorio_producao_${JSON.stringify(filtros)}`;
          await setElectricData(cacheKey, response);
          console.log('✅ Relatório de produção cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - calculando relatório localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao buscar relatório online, calculando offline:', error);
      
      // Calcular relatório offline
      if (electric) {
        try {
          const whereClause: Record<string, unknown> = {
            synced: true,
            deleted: { not: true },
            data_inicio: {
              gte: new Date(filtros.data_inicio),
              lte: new Date(filtros.data_fim)
            }
          };
          
          if (filtros.responsavel) {
            whereClause.responsavel = filtros.responsavel;
          }
          
          if (filtros.tipo) {
            whereClause.tipo = filtros.tipo;
          }
          
          const tarefas = await electric.db.tarefas.findMany({
            where: whereClause
          });
          
          const relatorio = this.calculateRelatorioFromData(tarefas as unknown as Tarefa[]);
          
          // Cache relatório calculado
          const cacheKey = `relatorio_producao_${JSON.stringify(filtros)}_offline`;
          await setElectricData(cacheKey, relatorio);
          
          console.log('🔌 Relatório calculado offline');
          return relatorio;
        } catch (electricError) {
          console.error('❌ Erro ao calcular relatório offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cacheKey = `relatorio_producao_${JSON.stringify(filtros)}`;
      const cachedRelatorio = await getElectricData<RelatorioProducao>(cacheKey);
      if (cachedRelatorio) {
        console.log('🗂️ Usando relatório do cache');
        return cachedRelatorio;
      }
      
      // Relatório vazio se não há dados
      return {
        total_tarefas: 0,
        tarefas_concluidas: 0,
        taxa_conclusao: 0,
        tempo_medio_conclusao: 0,
        custo_total: 0,
        economia_gerada: 0,
        detalhes_por_tipo: [],
        detalhes_por_responsavel: []
      };
    }
  }

  // Métodos privados auxiliares

  // Calcular estatísticas a partir dos dados
  private static calculateStatsFromData(tarefas: Tarefa[]): TarefaStats {
    const totalTarefas = tarefas.length;
    
    const pendentes = tarefas.filter(t => t.status === 'Pendente').length;
    const emAndamento = tarefas.filter(t => t.status === 'Em Andamento').length;
    const concluidas = tarefas.filter(t => t.status === 'Concluída').length;
    const canceladas = tarefas.filter(t => t.status === 'Cancelada').length;
    
    const hoje = new Date();
    const vencidas = tarefas.filter(t => 
      ['Pendente', 'Em Andamento'].includes(t.status) && 
      t.data_fim && new Date(t.data_fim) < hoje
    ).length;
    
    const custoTotalEstimado = tarefas.reduce((sum, t) => sum + (parseFloat(String(t.custo_estimado || 0)) || 0), 0);
    const custoTotalReal = tarefas.reduce((sum, t) => sum + (parseFloat(String(t.custo_real || 0)) || 0), 0);
    
    const taxaConclusao = totalTarefas > 0 ? (concluidas / totalTarefas) * 100 : 0;
    
    const tarefasConcluidas = tarefas.filter(t => t.status === 'Concluída' && t.data_conclusao);
    const tempoMedioConclusao = tarefasConcluidas.length > 0 
      ? tarefasConcluidas.reduce((sum, t) => {
          const inicio = new Date(t.data_inicio);
          const fim = new Date(t.data_conclusao as unknown as string);
          return sum + (fim.getTime() - inicio.getTime()) / (1000 * 60 * 60); // horas
        }, 0) / tarefasConcluidas.length
      : 0;
    
    // Distribuição por tipo
    const tarefasPorTipo: Record<string, number> = {};
    tarefas.forEach(t => {
      if (t.tipo) {
        tarefasPorTipo[t.tipo] = (tarefasPorTipo[t.tipo] || 0) + 1;
      }
    });
    
    // Distribuição por prioridade
    const tarefasPorPrioridade: Record<string, number> = {};
    tarefas.forEach(t => {
      if (t.prioridade) {
        tarefasPorPrioridade[t.prioridade] = (tarefasPorPrioridade[t.prioridade] || 0) + 1;
      }
    });
    
    // Distribuição por responsável
    const tarefasPorResponsavel: Record<string, number> = {};
    tarefas.forEach(t => {
      if (t.responsavel) {
        tarefasPorResponsavel[t.responsavel] = (tarefasPorResponsavel[t.responsavel] || 0) + 1;
      }
    });
    
    // Produtividade semanal (últimas 8 semanas)
    const produtividadeSemanal = [];
    for (let i = 7; i >= 0; i--) {
      const inicioSemana = new Date(hoje.getTime() - (i * 7 * 24 * 60 * 60 * 1000));
      const fimSemana = new Date(inicioSemana.getTime() + (7 * 24 * 60 * 60 * 1000));
      
      const tarefasCriadas = tarefas.filter(t => {
        const dataCriacao = new Date(t.created_at);
        return dataCriacao >= inicioSemana && dataCriacao < fimSemana;
      }).length;
      
      const tarefasConcluidas = tarefas.filter(t => {
        if (!t.data_conclusao) return false;
        const dataConclusao = new Date(t.data_conclusao as unknown as string);
        return dataConclusao >= inicioSemana && dataConclusao < fimSemana;
      }).length;
      
      produtividadeSemanal.push({
        semana: `${inicioSemana.getDate()}/${inicioSemana.getMonth() + 1}`,
        concluidas: tarefasConcluidas,
        criadas: tarefasCriadas
      });
    }
    
    return {
      total_tarefas: totalTarefas,
      pendentes,
      em_andamento: emAndamento,
      concluidas,
      canceladas,
      vencidas,
      custo_total_estimado: custoTotalEstimado.toString(),
      custo_total_real: custoTotalReal.toString(),
      taxa_conclusao: taxaConclusao,
      tempo_medio_conclusao: tempoMedioConclusao,
      tarefas_por_tipo: tarefasPorTipo,
      tarefas_por_prioridade: tarefasPorPrioridade,
      tarefas_por_responsavel: tarefasPorResponsavel,
      produtividade_semanal: produtividadeSemanal
    };
  }

  // Calcular alertas a partir dos dados
  private static calculateAlertasFromData(tarefas: (Tarefa & { talhao?: { nome?: string } })[]): AlertaTarefa[] {
    const alertas: AlertaTarefa[] = [];
    const hoje = new Date();
    const proximaSemana = new Date(hoje.getTime() + (7 * 24 * 60 * 60 * 1000));
    
    tarefas.forEach(tarefa => {
      // Tarefas vencidas
      if (tarefa.data_fim && new Date(tarefa.data_fim) < hoje) {
        const diasAtraso = Math.ceil((hoje.getTime() - new Date(tarefa.data_fim).getTime()) / (24 * 60 * 60 * 1000));
        
        alertas.push({
          id: generateId(),
          tarefa_id: tarefa.id,
          titulo: tarefa.titulo,
          tipo: 'vencida',
          data_vencimento: tarefa.data_fim,
          dias_atraso: diasAtraso,
          severidade: diasAtraso > 7 ? 'critica' : 'alta',
          talhao_nome: tarefa.talhao?.nome,
          responsavel: tarefa.responsavel
        });
      }
      
      // Tarefas com vencimento próximo
      else if (tarefa.data_fim && new Date(tarefa.data_fim) <= proximaSemana) {
        const horasRestantes = Math.ceil((new Date(tarefa.data_fim).getTime() - hoje.getTime()) / (60 * 60 * 1000));
        
        let severidade: 'baixa' | 'media' | 'alta' = 'baixa';
        if (horasRestantes <= 24) severidade = 'alta';
        else if (horasRestantes <= 72) severidade = 'media';
        
        alertas.push({
          id: generateId(),
          tarefa_id: tarefa.id,
          titulo: tarefa.titulo,
          tipo: 'vencimento_proximo',
          data_vencimento: tarefa.data_fim,
          horas_restantes: horasRestantes,
          severidade: severidade,
          talhao_nome: tarefa.talhao?.nome,
          responsavel: tarefa.responsavel
        });
      }
      
      // Tarefas de alta prioridade sem responsável
      if (tarefa.prioridade === 'Alta' && !tarefa.responsavel) {
        alertas.push({
          id: generateId(),
          tarefa_id: tarefa.id,
          titulo: tarefa.titulo,
          tipo: 'sem_responsavel',
          severidade: 'media',
          talhao_nome: tarefa.talhao?.nome
        });
      }
      
      // Tarefas com custo excedido
      if (tarefa.custo_real && tarefa.custo_estimado && 
          parseFloat(String(tarefa.custo_real)) > parseFloat(String(tarefa.custo_estimado)) * 1.2) {
        alertas.push({
          id: generateId(),
          tarefa_id: tarefa.id,
          titulo: tarefa.titulo,
                   tipo: 'custo_excedido',
          custo_estimado: parseFloat(String(tarefa.custo_estimado)),
          custo_real: parseFloat(String(tarefa.custo_real)),
          severidade: 'media',
          talhao_nome: tarefa.talhao?.nome,
          responsavel: tarefa.responsavel
        });
      }
    });
    
    return alertas;
  }

  // Calcular relatório de produção a partir dos dados
  private static calculateRelatorioFromData(tarefas: Tarefa[]): RelatorioProducao {
    const totalTarefas = tarefas.length;
    const tarefasConcluidas = tarefas.filter(t => t.status === 'Concluída').length;
    const taxaConclusao = totalTarefas > 0 ? (tarefasConcluidas / totalTarefas) * 100 : 0;
    
    // Tempo médio de conclusão
    const tarefasComTempo = tarefas.filter(t => t.status === 'Concluída' && t.data_conclusao && t.data_inicio);
    const tempoMedioConclusao = tarefasComTempo.length > 0 
      ? tarefasComTempo.reduce((sum, t) => {
          const inicio = new Date(t.data_inicio);
          const fim = new Date(t.data_conclusao!);
          return sum + (fim.getTime() - inicio.getTime()) / (1000 * 60 * 60); // horas
        }, 0) / tarefasComTempo.length
      : 0;
    
    // Custo total
    const custoTotal = tarefas.reduce((sum, t) => sum + (parseFloat(String(t.custo_real)) || 0), 0);
    
    // Economia gerada (diferença entre estimado e real quando real < estimado)
    const economiaGerada = tarefas.reduce((sum, t) => {
      const estimado = parseFloat(String(t.custo_estimado)) || 0;
      const real = parseFloat(String(t.custo_real)) || 0;
      return sum + (estimado > real ? estimado - real : 0);
    }, 0);
    
    // Detalhes por tipo
    interface TipoDetail {
      tipo: string;
      total: number;
      concluidas: number;
      tempoTotal: number;
      custoTotal: number;
    }
    const tiposMap = new Map<string, TipoDetail>();
    tarefas.forEach(t => {
      if (!t.tipo) return;
      
      if (!tiposMap.has(t.tipo)) {
        tiposMap.set(t.tipo, {
          tipo: t.tipo,
          total: 0,
          concluidas: 0,
          tempoTotal: 0,
          custoTotal: 0
        });
      }
      
      const tipo = tiposMap.get(t.tipo)!;
      tipo.total += 1;
      
      if (t.status === 'Concluída') {
        tipo.concluidas += 1;
        
        if (t.data_conclusao && t.data_inicio) {
          const inicio = new Date(t.data_inicio);
          const fim = new Date(t.data_conclusao);
          tipo.tempoTotal += (fim.getTime() - inicio.getTime()) / (1000 * 60 * 60);
        }
      }
      
      tipo.custoTotal += parseFloat(String(t.custo_real)) || 0;
    });
    
    const detalhesPorTipo = Array.from(tiposMap.values()).map(tipo => ({
      tipo: tipo.tipo,
      total: tipo.total,
      concluidas: tipo.concluidas,
      taxa_conclusao: tipo.total > 0 ? (tipo.concluidas / tipo.total) * 100 : 0,
      tempo_medio: tipo.concluidas > 0 ? tipo.tempoTotal / tipo.concluidas : 0,
      custo_medio: tipo.total > 0 ? tipo.custoTotal / tipo.total : 0
    }));
    
    // Detalhes por responsável
    interface ResponsavelDetail {
      responsavel: string;
      total: number;
      concluidas: number;
      tempoTotal: number;
    }
    const responsaveisMap = new Map<string, ResponsavelDetail>();
    tarefas.forEach(t => {
      if (!t.responsavel) return;
      
      if (!responsaveisMap.has(t.responsavel)) {
        responsaveisMap.set(t.responsavel, {
          responsavel: t.responsavel,
          total: 0,
          concluidas: 0,
          tempoTotal: 0
        });
      }
      
      const responsavel = responsaveisMap.get(t.responsavel)!;
      responsavel.total += 1;
      
      if (t.status === 'Concluída') {
        responsavel.concluidas += 1;
        
        if (t.data_conclusao && t.data_inicio) {
          const inicio = new Date(t.data_inicio);
          const fim = new Date(t.data_conclusao);
          responsavel.tempoTotal += (fim.getTime() - inicio.getTime()) / (1000 * 60 * 60);
        }
      }
    });
    
    const detalhesPorResponsavel = Array.from(responsaveisMap.values()).map(resp => ({
      responsavel: resp.responsavel,
      total: resp.total,
      concluidas: resp.concluidas,
      taxa_conclusao: resp.total > 0 ? (resp.concluidas / resp.total) * 100 : 0,
      tempo_medio: resp.concluidas > 0 ? resp.tempoTotal / resp.concluidas : 0
    }));
    
    return {
      total_tarefas: totalTarefas,
      tarefas_concluidas: tarefasConcluidas,
      taxa_conclusao: taxaConclusao,
      tempo_medio_conclusao: tempoMedioConclusao,
      custo_total: custoTotal,
      economia_gerada: economiaGerada,
      detalhes_por_tipo: detalhesPorTipo,
      detalhes_por_responsavel: detalhesPorResponsavel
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
          table_name: 'tarefas',
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      console.log(`🔄 Sincronizando ${pendingOps.length} operações pendentes de tarefas`);

      for (const op of pendingOps) {
        try {
          const operationData = JSON.parse(String(op.data));
          
          switch (op.operation) {
            case 'CREATE':
              await apiClient.post('/tarefas', operationData);
              break;
            case 'UPDATE':
              const { id: updateId, ...updateData } = operationData;
              await apiClient.put(`/tarefas/${updateId}`, updateData);
              break;
            case 'DELETE':
              await apiClient.delete(`/tarefas/${operationData.id}`);
              break;
            case 'UPDATE_STATUS':
              await apiClient.patch(`/tarefas/${operationData.id}/status`, { 
                status: operationData.status, 
                observacao: operationData.observacao 
              });
              break;
            case 'INICIAR':
              await apiClient.post(`/tarefas/${operationData.id}/iniciar`, { 
                observacao: operationData.observacao 
              });
              break;
            case 'CONCLUIR':
              const { id: concluirId, ...concluirData } = operationData;
              await apiClient.post(`/tarefas/${concluirId}/concluir`, concluirData);
              break;
            case 'CANCELAR':
              await apiClient.post(`/tarefas/${operationData.id}/cancelar`, { 
                motivo: operationData.motivo 
              });
              break;
            case 'DUPLICATE':
              const { id: dupId, ...dupData } = operationData;
              await apiClient.post(`/tarefas/${dupId}/duplicar`, dupData);
              break;
            case 'CREATE_FROM_TEMPLATE':
              const { template_id, ...templateData } = operationData;
              await apiClient.post(`/tarefas/templates/${template_id}/criar`, templateData);
              break;
          }

          // Marcar como sincronizado
          await electric.db.pending_operations.update({
            where: { id: op.id as string },
            data: { synced: true }
          });

          console.log(`✅ Operação ${op.operation} sincronizada`);
        } catch (syncError) {
          console.error(`❌ Erro ao sincronizar operação ${op.id}:`, syncError);
        }
      }
    } catch (error) {
      console.error('❌ Erro na sincronização de tarefas:', error);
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
          table_name: 'tarefas',
          synced: false
        }
      });

      // Verificar última sincronização
      const lastSyncOp = await electric.db.pending_operations.findFirst({
        where: {
          table_name: 'tarefas',
          synced: true
        },
        orderBy: { updated_at: 'desc' }
      });

      // Para este exemplo, não implementamos detecção de conflitos
      const hasConflicts = false;

      return {
        pendingOperations: pendingCount,
        lastSync: lastSyncOp?.updated_at ? new Date(lastSyncOp.updated_at as string) : null,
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

  // Método utilitário para limpar dados antigos
  static async cleanupOldData(): Promise<void> {
    const electric = getElectric();
    if (!electric) return;

    try {
      // Remover tarefas deletadas há mais de 30 dias
      const trintaDiasAtras = new Date(Date.now() - (30 * 24 * 60 * 60 * 1000));
      
      await electric.db.tarefas.deleteMany({
        where: {
          deleted: true,
          updated_at: { lt: trintaDiasAtras }
        }
      });

      // Remover operações pendentes antigas (mais de 7 dias)
      const seteDiasAtras = new Date(Date.now() - (7 * 24 * 60 * 60 * 1000));
      
      await electric.db.pending_operations.deleteMany({
        where: {
          table_name: 'tarefas',
          synced: true,
          created_at: { lt: seteDiasAtras }
        }
      });

      console.log('🧹 Limpeza de dados antigos concluída');
    } catch (error) {
      console.error('❌ Erro na limpeza de dados:', error);
    }
  }

  // Método utilitário para exportar dados
  static async exportData(
    filtros: TarefaFilters = {},
    formato: 'json' | 'csv' = 'json'
  ): Promise<string> {
    try {
      const response = await this.list(filtros);
      const tarefas = response.data;

      if (formato === 'csv') {
        // Converter para CSV
        const headers = [
          'ID', 'Título', 'Descrição', 'Tipo', 'Status', 'Prioridade',
          'Data Início', 'Data Fim', 'Responsável', 'Custo Estimado',
          'Custo Real', 'Progresso', 'Observações'
        ];

        const csvRows = [
          headers.join(','),
          ...tarefas.map(tarefa => [
            tarefa.id,
            `"${tarefa.titulo}"`,
            `"${tarefa.descricao || ''}"`,
            tarefa.tipo,
            tarefa.status,
            tarefa.prioridade,
            tarefa.data_inicio,
            tarefa.data_fim || '',
            tarefa.responsavel || '',
            tarefa.custo_estimado || 0,
            tarefa.custo_real || 0,
            tarefa.progresso || 0,
            `"${tarefa.observacoes || ''}"`
          ].join(','))
        ];

        return csvRows.join('\n');
      } else {
        // Retornar JSON
        return JSON.stringify(tarefas, null, 2);
      }
    } catch (error) {
      console.error('❌ Erro ao exportar dados:', error);
      throw error;
    }
  }

  // Método utilitário para importar dados
  static async importData(data: CreateTarefaRequest[]): Promise<{
    success: number;
    failed: number;
    errors: string[];
  }> {
    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const tarefaData of data) {
      try {
        await this.create(tarefaData);
        success++;
      } catch (error) {
        failed++;
        errors.push(`Erro ao importar "${tarefaData.titulo}": ${error}`);
      }
    }

    return { success, failed, errors };
  }
}

export default TarefaService;