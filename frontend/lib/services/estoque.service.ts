import { apiClient } from '../api-client';
import { ItemEstoque, MovimentacaoEstoque, PaginatedResponse } from '../types';
import { getElectric, setElectricData, getElectricData, generateId } from '../electric';

export interface CreateItemEstoqueRequest {
  nome: string;
  categoria: string;
  subcategoria?: string;
  quantidade: number;
  unidade: string;
  estoque_minimo: number;
  preco_unitario?: number;
  fornecedor?: string;
  lote?: string;
  data_validade?: string;
  localizacao?: string;
  observacoes?: string;
  status?: string;
}

export interface UpdateItemEstoqueRequest extends Partial<CreateItemEstoqueRequest> {
  id?: string; // Add id property to make it non-empty
}

export interface EstoqueFilters {
  page?: number;
  limit?: number;
  categoria?: string;
  subcategoria?: string;
  fornecedor?: string;
  status?: 'todos' | 'estoque_baixo' | 'vencendo' | 'vencidos';
  search?: string;
  localizacao?: string;
  vencimento_proximo?: boolean;
  estoque_minimo?: boolean;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface CreateMovimentacaoRequest {
  item_estoque_id: string;
  tipo: 'Entrada' | 'Saída';
  quantidade: number;
  preco_unitario?: number;
  data_movimentacao: string;
  responsavel?: string;
  talhao_id?: string;
  numero_documento?: string;
  observacao?: string;
  fornecedor?: string;
}

export interface EstoqueStats {
  total_itens: number;
  valor_total_estoque: string;
  itens_estoque_baixo: number;
  itens_vencendo: number;
  movimentacoes_mes: number;
  valor_entradas_mes: string;
  valor_saidas_mes: string;
  itens_por_categoria: Record<string, number>;
  giro_estoque: number;
  cobertura_media: number;
}

export interface AlertaEstoque {
  id: string;
  tipo: 'estoque_baixo' | 'vencimento_proximo' | 'vencido' | 'sem_movimentacao';
  item_nome: string;
  item_id: string;
  quantidade_atual: number;
  estoque_minimo?: number;
  data_validade?: string;
  dias_vencimento?: number;
  severidade: 'baixa' | 'media' | 'alta' | 'critica';
  categoria: string;
  localizacao?: string;
}

export interface MovimentacaoFilters {
  page?: number;
  limit?: number;
  item_id?: string;
  talhao_id?: string;
  tipo?: 'Entrada' | 'Saída';
  data_inicio?: string;
  data_fim?: string;
  responsavel?: string;
  fornecedor?: string;
  numero_documento?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export class EstoqueService {
  // Listar itens do estoque - Offline First
  static async list(filters: EstoqueFilters = {}): Promise<PaginatedResponse<ItemEstoque>> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        
        if (filters.page) params.append('page', filters.page.toString());
        if (filters.limit) params.append('limit', filters.limit.toString());
        if (filters.categoria) params.append('categoria', filters.categoria);
        if (filters.subcategoria) params.append('subcategoria', filters.subcategoria);
        if (filters.fornecedor) params.append('fornecedor', filters.fornecedor);
        if (filters.status) params.append('status', filters.status);
        if (filters.search) params.append('search', filters.search);
        if (filters.localizacao) params.append('localizacao', filters.localizacao);
        if (filters.vencimento_proximo) params.append('vencimento_proximo', 'true');
        if (filters.estoque_minimo) params.append('estoque_minimo', 'true');
        if (filters.sort_by) params.append('sort_by', filters.sort_by);
        if (filters.sort_order) params.append('sort_order', filters.sort_order);

        const url = `/estoque/itens${params.toString() ? `?${params.toString()}` : ''}`;
        const response = await apiClient.get<PaginatedResponse<ItemEstoque>>(url);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response.data && Array.isArray(response.data)) {
          try {
            for (const item of response.data) {
              await electric.db.estoque_itens.upsert({
                where: { id: item.id },
                update: {
                  ...item,
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...item,
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }
            
            // Cache da resposta completa
            await setElectricData(`estoque_list_${JSON.stringify(filters)}`, response);
            console.log('✅ Lista de estoque salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar itens no ElectricSQL:', electricError);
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
          
          if (filters.categoria) {
            whereClause.categoria = filters.categoria;
          }
          
          if (filters.subcategoria) {
            whereClause.subcategoria = filters.subcategoria;
          }
          
          if (filters.fornecedor) {
            whereClause.fornecedor = filters.fornecedor;
          }
          
          if (filters.localizacao) {
            whereClause.localizacao = filters.localizacao;
          }
          
          if (filters.status) {
            switch (filters.status) {
              case 'estoque_baixo':
                whereClause = {
                  ...whereClause,
                  quantidade: { lte: { _ref: 'estoque_minimo' } }
                };
                break;
              case 'vencendo':
                const proximaVencimento = new Date();
                proximaVencimento.setDate(proximaVencimento.getDate() + 30);
                whereClause = {
                  ...whereClause,
                  data_validade: { lte: proximaVencimento }
                };
                break;
              case 'vencidos':
                whereClause = {
                  ...whereClause,
                  data_validade: { lt: new Date() }
                };
                break;
            }
          }
          
          if (filters.search) {
            whereClause = {
              ...whereClause,
              OR: [
                { nome: { contains: filters.search } },
                { categoria: { contains: filters.search } },
                { fornecedor: { contains: filters.search } },
                { lote: { contains: filters.search } }
              ]
            };
          }
          
          // Determinar ordenação
          let orderBy: Record<string, string> = { updated_at: 'desc' };
          if (filters.sort_by) {
            orderBy = { [filters.sort_by]: filters.sort_order || 'asc' };
          }
          
          const offlineData = await electric.db.estoque_itens.findMany({
            where: whereClause,
            orderBy: orderBy,
            take: filters.limit || 50,
            skip: filters.page ? (filters.page - 1) * (filters.limit || 50) : 0
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando dados offline do ElectricSQL');
            
            // Contar total para paginação
            const total = await electric.db.estoque_itens.count({
              where: whereClause
            });
            
            const limit = filters.limit || 50;
            const totalPages = Math.ceil(total / limit);
            
            return {
              data: (offlineData as unknown) as ItemEstoque[],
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
      const cachedData = await getElectricData<PaginatedResponse<ItemEstoque>>(`estoque_list_${JSON.stringify(filters)}`);
      if (cachedData) {
        console.log('🗂️ Usando dados do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Obter item por ID - Offline First
  static async getById(id: string): Promise<ItemEstoque> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<ItemEstoque>(`/estoque/itens/${id}`);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.estoque_itens.upsert({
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
            await setElectricData(`estoque_item_${id}`, response);
            console.log('✅ Item individual salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar item no ElectricSQL:', electricError);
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
          const offlineData = await electric.db.estoque_itens.findFirst({
            where: { id: id }
          });
          
          if (offlineData) {
            console.log('🔌 Usando item offline do ElectricSQL');
            return (offlineData as unknown) as ItemEstoque;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar item offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<ItemEstoque>(`estoque_item_${id}`);
      if (cachedData) {
        console.log('🗂️ Usando item do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Criar novo item - Offline First
  static async create(data: CreateItemEstoqueRequest): Promise<ItemEstoque> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<ItemEstoque>('/estoque/itens', data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.estoque_itens.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            console.log('✅ Item criado e salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar item criado no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localItem = {
            id: localId,
            ...data,
            status: data.status || 'Disponível',
            valor_total: (data.quantidade || 0) * (data.preco_unitario || 0),
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar localmente
          await electric.db.estoque_itens.create({
            data: localItem
          });
          
          // Salvar operação pendente para sincronização posterior
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'estoque_itens',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Item criado offline - pendente sync');
          
          return (localItem as unknown) as ItemEstoque;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Atualizar item - Offline First
  static async update(id: string, data: UpdateItemEstoqueRequest): Promise<ItemEstoque> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online primeiro
      if (navigator.onLine) {
        const response = await apiClient.put<ItemEstoque>(`/estoque/itens/${id}`, data);
        
        // Atualizar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.estoque_itens.update({
              where: { id: response.id },
              data: {
                ...response,
                synced: true,
                updated_at: new Date()
              }
            });
            
            // Atualizar cache
            await setElectricData(`estoque_item_${id}`, response);
            console.log('✅ Item atualizado no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar item no ElectricSQL:', electricError);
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
          // Buscar item atual
          const currentItem = await electric.db.estoque_itens.findFirst({
            where: { id: id }
          });
          
          if (!currentItem) {
            throw new Error('Item não encontrado offline');
          }
          
          const updatedItem = {
            ...currentItem,
            ...data,
            valor_total: (Number(data.quantidade) || Number(currentItem.quantidade) || 0) * (Number(data.preco_unitario) || Number(currentItem.preco_unitario) || 0),
            synced: false,
            updated_at: new Date()
          };
          
          // Atualizar localmente
          await electric.db.estoque_itens.update({
            where: { id: id },
            data: updatedItem
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'estoque_itens',
              operation: 'UPDATE',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          // Atualizar cache
          await setElectricData(`estoque_item_${id}`, updatedItem);
          
          console.log('🔌 Item atualizado offline - pendente sync');
          
          return (updatedItem as unknown) as ItemEstoque;
        } catch (electricError) {
          console.error('❌ Erro na atualização offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Deletar item - Offline First
  static async delete(id: string): Promise<{ message: string }> {
    const electric = getElectric();
    
    try {
      // Tentar deleção online primeiro
      if (navigator.onLine) {
        const response = await apiClient.delete<{ message: string }>(`/estoque/itens/${id}`);
        
        // Remover do ElectricSQL
        if (electric) {
          try {
            await electric.db.estoque_itens.delete({
              where: { id: id }
            });
            
            console.log('✅ Item removido do ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao remover item do ElectricSQL:', electricError);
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
          await electric.db.estoque_itens.update({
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
              table_name: 'estoque_itens',
              operation: 'DELETE',
              data: JSON.stringify({ id }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Item marcado para deleção offline');
          
          return { message: 'Item excluído (pendente sincronização)' };
        } catch (electricError) {
          console.error('❌ Erro na deleção offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter estatísticas do estoque - Offline First
  static async getStats(): Promise<EstoqueStats> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<EstoqueStats>('/estoque/stats');
        
        // Cache estatísticas
        if (response) {
          await setElectricData('estoque_stats', response);
          console.log('✅ Estatísticas de estoque cached');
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
          const itens = await electric.db.estoque_itens.findMany({
            where: { 
              synced: true,
              deleted: { not: true }
            }
          });
          
          if (itens.length > 0) {
            const stats = this.calculateStatsFromData(itens);
            
            // Cache stats calculadas
            await setElectricData('estoque_stats_offline', stats);
            
            console.log('🔌 Estatísticas calculadas offline');
            return stats;
          }
        } catch (electricError) {
          console.error('❌ Erro ao calcular stats offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedStats = await getElectricData<EstoqueStats>('estoque_stats');
      if (cachedStats) {
        console.log('🗂️ Usando estatísticas do cache');
        return cachedStats;
      }
      
      // Retornar stats vazias se não há dados
      return {
        total_itens: 0,
        valor_total_estoque: "0",
        itens_estoque_baixo: 0,
        itens_vencendo: 0,
        movimentacoes_mes: 0,
        valor_entradas_mes: "0",
        valor_saidas_mes: "0",
        itens_por_categoria: {},
        giro_estoque: 0,
        cobertura_media: 0
      };
    }
  }

  // Listar movimentações - Offline First
  static async listMovimentacoes(filters: MovimentacaoFilters = {}): Promise<PaginatedResponse<MovimentacaoEstoque>> {
    const electric = getElectric();
    
    try {
      // Tentar operação online primeiro
      if (navigator.onLine) {
        const params = new URLSearchParams();
        
        if (filters.page) params.append('page', filters.page.toString());
        if (filters.limit) params.append('limit', filters.limit.toString());
        if (filters.item_id) params.append('item_id', filters.item_id);
        if (filters.talhao_id) params.append('talhao_id', filters.talhao_id);
        if (filters.tipo) params.append('tipo', filters.tipo);
        if (filters.data_inicio) params.append('data_inicio', filters.data_inicio);
        if (filters.data_fim) params.append('data_fim', filters.data_fim);
        if (filters.responsavel) params.append('responsavel', filters.responsavel);
        if (filters.fornecedor) params.append('fornecedor', filters.fornecedor);
        if (filters.numero_documento) params.append('numero_documento', filters.numero_documento);
        if (filters.sort_by) params.append('sort_by', filters.sort_by);
        if (filters.sort_order) params.append('sort_order', filters.sort_order);

        const url = `/estoque/movimentacoes${params.toString() ? `?${params.toString()}` : ''}`;
        const response = await apiClient.get<PaginatedResponse<MovimentacaoEstoque>>(url);
        
        // Salvar no ElectricSQL se disponível
        if (electric && response.data && Array.isArray(response.data)) {
          try {
            for (const movimentacao of response.data) {
              await electric.db.movimentacao_estoque.upsert({
                where: { id: movimentacao.id },
                update: {
                  ...movimentacao,
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...movimentacao,
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }
            
            // Cache da resposta completa
            await setElectricData(`movimentacoes_list_${JSON.stringify(filters)}`, response);
            console.log('✅ Lista de movimentações salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar movimentações no ElectricSQL:', electricError);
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
          let whereClause: Record<string, unknown> = { synced: true };
          
          if (filters.item_id) {
            whereClause = { ...whereClause, item_estoque_id: filters.item_id };
          }
          
          if (filters.talhao_id) {
            whereClause = { ...whereClause, talhao_id: filters.talhao_id };
          }
          
          if (filters.tipo) {
            whereClause = { ...whereClause, tipo: filters.tipo };
          }
          
          if (filters.responsavel) {
            whereClause = { ...whereClause, responsavel: filters.responsavel };
          }
          
          if (filters.fornecedor) {
            whereClause = { ...whereClause, fornecedor: filters.fornecedor };
          }
          
          if (filters.numero_documento) {
            whereClause = { ...whereClause, numero_documento: filters.numero_documento };
          }
          
          if (filters.data_inicio || filters.data_fim) {
            const dateFilter: Record<string, Date> = {};
            if (filters.data_inicio) dateFilter.gte = new Date(filters.data_inicio);
            if (filters.data_fim) dateFilter.lte = new Date(filters.data_fim);
            whereClause.data_movimentacao = dateFilter;
          }
          
          // Determinar ordenação
          let orderBy: Record<string, string> = { data_movimentacao: 'desc' };
          if (filters.sort_by) {
            orderBy = { [filters.sort_by]: filters.sort_order || 'asc' };
          }
          
          const offlineData = await electric.db.movimentacao_estoque.findMany({
            where: whereClause,
            orderBy: orderBy,
            take: filters.limit || 50,
            skip: filters.page ? (filters.page - 1) * (filters.limit || 50) : 0
          });
          
          if (offlineData && offlineData.length > 0) {
            console.log('🔌 Usando movimentações offline do ElectricSQL');
            
            // Contar total para paginação
            const total = await electric.db.movimentacao_estoque.count({
              where: whereClause
            });
            
            const limit = filters.limit || 50;
            const totalPages = Math.ceil(total / limit);
            
            return {
              data: (offlineData as unknown) as MovimentacaoEstoque[],
              pagination: {
                page: filters.page || 1,
                limit: limit,
                total: total,
                total_pages: totalPages
              }
            };
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar movimentações offline:', electricError);
        }
      }
      
      // Fallback final para cache
      const cachedData = await getElectricData<PaginatedResponse<MovimentacaoEstoque>>(`movimentacoes_list_${JSON.stringify(filters)}`);
      if (cachedData) {
        console.log('🗂️ Usando movimentações do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Criar movimentação - Offline First
  static async createMovimentacao(data: CreateMovimentacaoRequest): Promise<MovimentacaoEstoque> {
    const electric = getElectric();
    
    try {
      // Tentar criação online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<MovimentacaoEstoque>('/estoque/movimentacoes', data);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.movimentacao_estoque.create({
              data: {
                ...response,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
            
            // Atualizar estoque do item
            await this.updateItemQuantityLocal(data.item_estoque_id, data.tipo, data.quantidade, electric);
            
            console.log('✅ Movimentação criada e salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar movimentação no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - criando movimentação localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha na criação online, criando movimentação offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const localId = generateId();
          const localMovimentacao = {
            id: localId,
            ...data,
            valor_total: (data.quantidade || 0) * (data.preco_unitario || 0),
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          // Criar movimentação localmente
          await electric.db.movimentacao_estoque.create({
            data: localMovimentacao
          });
          
          // Atualizar estoque do item localmente
          await this.updateItemQuantityLocal(data.item_estoque_id, data.tipo, data.quantidade, electric);
          
          // Salvar operação pendente para sincronização posterior
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'movimentacao_estoque',
              operation: 'CREATE',
              data: JSON.stringify(data),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Movimentação criada offline - pendente sync');
          
          return (localMovimentacao as unknown) as MovimentacaoEstoque;
        } catch (electricError) {
          console.error('❌ Erro na criação offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter movimentação por ID - Offline First
  static async getMovimentacaoById(id: string): Promise<MovimentacaoEstoque> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<MovimentacaoEstoque>(`/estoque/movimentacoes/${id}`);
        
        // Salvar no ElectricSQL
        if (electric && response) {
          try {
            await electric.db.movimentacao_estoque.upsert({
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
            await setElectricData(`movimentacao_${id}`, response);
            console.log('✅ Movimentação individual salva no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar movimentação no ElectricSQL:', electricError);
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
          const offlineData = await electric.db.movimentacao_estoque.findFirst({
            where: { id: id }
          });
          
          if (offlineData) {
            console.log('🔌 Usando movimentação offline do ElectricSQL');
            return (offlineData as unknown) as MovimentacaoEstoque;
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar movimentação offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedData = await getElectricData<MovimentacaoEstoque>(`movimentacao_${id}`);
      if (cachedData) {
        console.log('🗂️ Usando movimentação do cache');
        return cachedData;
      }
      
      throw error;
    }
  }

  // Obter alertas de estoque - Offline First
  static async getAlertas(): Promise<AlertaEstoque[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<AlertaEstoque[]>('/estoque/alertas');
        
        // Cache alertas
        if (response) {
          await setElectricData('estoque_alertas', response);
          console.log('✅ Alertas de estoque cached');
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
          const itens = await electric.db.estoque_itens.findMany({
            where: { 
              synced: true,
              deleted: { not: true }
            }
          });
          
          const alertas = this.calculateAlertasFromData(itens);
          
          // Cache alertas calculados
          await setElectricData('estoque_alertas_offline', alertas);
          
          console.log('🔌 Alertas calculados offline');
          return alertas;
        } catch (electricError) {
          console.error('❌ Erro ao calcular alertas offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedAlertas = await getElectricData<AlertaEstoque[]>('estoque_alertas');
      if (cachedAlertas) {
        console.log('🗂️ Usando alertas do cache');
        return cachedAlertas;
      }
      
      // Retornar array vazio se não há dados
      return [];
    }
  }

  // Ajustar estoque - Offline First
  static async ajustarEstoque(
    id: string,
    data: {
      quantidade_ajuste: number;
      motivo: string;
      observacao?: string;
    }
  ): Promise<{ message: string; item: ItemEstoque }> {
    const electric = getElectric();
    
    try {
      // Tentar ajuste online primeiro
      if (navigator.onLine) {
        const response = await apiClient.post<{ message: string; item: ItemEstoque }>(`/estoque/itens/${id}/ajustar`, data);
        
        // Atualizar no ElectricSQL
        if (electric && response.item) {
          try {
            await electric.db.estoque_itens.update({
              where: { id: response.item.id },
              data: {
                ...response.item,
                synced: true,
                updated_at: new Date()
              }
            });
            
            console.log('✅ Ajuste de estoque salvo no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar ajuste no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline - ajustando localmente');
      }
    } catch (error) {
      console.warn('⚠️ Falha no ajuste online, ajustando offline:', error);
      
      // Operação offline
      if (electric) {
        try {
          const currentItem = await electric.db.estoque_itens.findFirst({
            where: { id: id }
          });
          
          if (!currentItem) {
            throw new Error('Item não encontrado offline');
          }
          
          const novaQuantidade = (Number(currentItem.quantidade) || 0) + data.quantidade_ajuste;
          
          const updatedItem = {
            ...currentItem,
            quantidade: novaQuantidade,
            synced: false,
            updated_at: new Date()
          };
          
          await electric.db.estoque_itens.update({
            where: { id: id },
            data: updatedItem
          });
          
          // Criar movimentação de ajuste
          const movimentacaoAjuste = {
            id: generateId(),
            item_estoque_id: id,
            tipo: data.quantidade_ajuste > 0 ? 'Entrada' : 'Saída',
            quantidade: Math.abs(data.quantidade_ajuste),
            data_movimentacao: new Date(),
            responsavel: 'Sistema',
            observacao: `Ajuste: ${data.motivo} - ${data.observacao || ''}`,
            synced: false,
            created_at: new Date(),
            updated_at: new Date()
          };
          
          await electric.db.movimentacao_estoque.create({
            data: movimentacaoAjuste
          });
          
          // Salvar operação pendente
          await electric.db.pending_operations.create({
            data: {
              id: generateId(),
              table_name: 'estoque_itens',
              operation: 'ADJUST',
              data: JSON.stringify({ id, ...data }),
              synced: false,
              created_at: new Date()
            }
          });
          
          console.log('🔌 Ajuste de estoque offline - pendente sync');
          
          return {
            message: 'Ajuste de estoque realizado offline (pendente sincronização)',
            item: (updatedItem as unknown) as ItemEstoque
          };
        } catch (electricError) {
          console.error('❌ Erro no ajuste offline:', electricError);
          throw error;
        }
      }
      
      throw error;
    }
  }

  // Obter categorias disponíveis - Offline First
  static async getCategorias(): Promise<string[]> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<string[]>('/estoque/categorias');
        
        // Cache categorias
        if (response) {
          await setElectricData('estoque_categorias', response);
          console.log('✅ Categorias cached');
        }
        
        return response;
      } else {
        throw new Error('Modo offline - usando categorias locais');
      }
    } catch (error) {
      console.warn('⚠️ Falha ao buscar categorias online, usando dados locais:', error);
      
      // Calcular categorias offline
      if (electric) {
        try {
          const itens = await electric.db.estoque_itens.findMany({
            where: { 
              synced: true,
              deleted: { not: true },
              categoria: { not: null }
            }
          });
          
          const categorias = itens.map(item => String(item.categoria)).filter(Boolean);
          
          // Cache categorias calculadas
          await setElectricData('estoque_categorias_offline', categorias);
          
          console.log('🔌 Categorias calculadas offline');
          return categorias;
        } catch (electricError) {
          console.error('❌ Erro ao calcular categorias offline:', electricError);
        }
      }
      
      // Fallback para cache
      const cachedCategorias = await getElectricData<string[]>('estoque_categorias');
      if (cachedCategorias) {
        console.log('🗂️ Usando categorias do cache');
        return cachedCategorias;
      }
      
      // Retornar categorias padrão
      return ['Sementes', 'Fertilizantes', 'Defensivos', 'Combustíveis', 'Ferramentas', 'Equipamentos'];
    }
  }

  // Métodos privados auxiliares

  // Atualizar quantidade do item localmente
  private static async updateItemQuantityLocal(
    itemId: string,
    tipo: string,
    quantidade: number,
    electric: ReturnType<typeof getElectric>
  ): Promise<void> {
    try {
      if (!electric || !electric.db) {
        throw new Error('ElectricSQL não está disponível');
      }
      
      const currentItem = await electric.db.estoque_itens.findFirst({
        where: { id: itemId }
      });
      
      if (currentItem) {
        const quantidadeAtual = Number(currentItem.quantidade) || 0;
        const novaQuantidade = tipo === 'Entrada' 
          ? quantidadeAtual + quantidade 
          : quantidadeAtual - quantidade;
        
        await electric.db.estoque_itens.update({
          where: { id: itemId },
          data: {
            quantidade: Math.max(0, novaQuantidade), // Não permitir estoque negativo
            synced: false,
            updated_at: new Date()
          }
        });
      }
    } catch (error) {
      console.error('❌ Erro ao atualizar quantidade local:', error);
    }
  }

  // Calcular estatísticas a partir dos dados
  private static calculateStatsFromData(itens: Record<string, unknown>[]): EstoqueStats {
    const totalItens = itens.length;
    
    const valorTotalEstoque = itens.reduce((sum, item) => {
      const quantidade = parseFloat(String(item.quantidade)) || 0;
      const preco = parseFloat(String(item.preco_unitario)) || 0;
      return sum + (quantidade * preco);
    }, 0);
    
    const itensEstoqueBaixo = itens.filter(item => 
      (parseFloat(String(item.quantidade)) || 0) <= (parseFloat(String(item.estoque_minimo)) || 0)
    ).length;
    
    const hoje = new Date();
    const trintaDias = new Date(hoje.getTime() + (30 * 24 * 60 * 60 * 1000));
    
    const itensVencendo = itens.filter(item => {
      if (!item.data_validade) return false;
      const dataValidade = new Date(String(item.data_validade));
      return dataValidade <= trintaDias && dataValidade > hoje;
    }).length;
    
    // Distribuição por categoria
    const itensPorCategoria: Record<string, number> = {};
    itens.forEach(item => {
      if (item.categoria) {
        const categoria = String(item.categoria);
        itensPorCategoria[categoria] = (itensPorCategoria[categoria] || 0) + 1;
      }
    });
    
    return {
      total_itens: totalItens,
      valor_total_estoque: valorTotalEstoque.toString(),
      itens_estoque_baixo: itensEstoqueBaixo,
      itens_vencendo: itensVencendo,
      movimentacoes_mes: 0, // Seria necessário calcular com dados de movimentações
      valor_entradas_mes: "0",
      valor_saidas_mes: "0",
      itens_por_categoria: itensPorCategoria,
      giro_estoque: 0,
      cobertura_media: 0
    };
  }

  // Calcular alertas a partir dos dados
  private static calculateAlertasFromData(itens: Record<string, unknown>[]): AlertaEstoque[] {
    const alertas: AlertaEstoque[] = [];
    const hoje = new Date();
    const trintaDias = new Date(hoje.getTime() + (30 * 24 * 60 * 60 * 1000));
    
    itens.forEach(item => {
      const quantidade = parseFloat(String(item.quantidade)) || 0;
      const estoqueMinimo = parseFloat(String(item.estoque_minimo)) || 0;
      
      // Alerta de estoque baixo
      if (quantidade <= estoqueMinimo) {
        alertas.push({
          id: generateId(),
          tipo: 'estoque_baixo',
          item_nome: String(item.nome),
          item_id: String(item.id),
          quantidade_atual: quantidade,
          estoque_minimo: estoqueMinimo,
          severidade: quantidade === 0 ? 'critica' : 'alta',
          categoria: String(item.categoria) || 'Sem categoria',
          localizacao: item.localizacao ? String(item.localizacao) : undefined
        });
      }
      
      // Alerta de vencimento
      if (item.data_validade) {
        const dataValidade = new Date(String(item.data_validade));
        const diasVencimento = Math.ceil((dataValidade.getTime() - hoje.getTime()) / (24 * 60 * 60 * 1000));
        
        if (dataValidade < hoje) {
          // Vencido
          alertas.push({
            id: generateId(),
            tipo: 'vencido',
            item_nome: String(item.nome),
            item_id: String(item.id),
            quantidade_atual: quantidade,
            data_validade: String(item.data_validade),
            dias_vencimento: diasVencimento,
            severidade: 'critica',
            categoria: String(item.categoria) || 'Sem categoria',
            localizacao: item.localizacao ? String(item.localizacao) : undefined
          });
        } else if (dataValidade <= trintaDias) {
          // Vencendo
          let severidade: 'baixa' | 'media' | 'alta' = 'baixa';
          if (diasVencimento <= 7) severidade = 'alta';
          else if (diasVencimento <= 15) severidade = 'media';
          
          alertas.push({
            id: generateId(),
            tipo: 'vencimento_proximo',
            item_nome: String(item.nome),
            item_id: String(item.id),
            quantidade_atual: quantidade,
            data_validade: String(item.data_validade),
            dias_vencimento: diasVencimento,
            severidade: severidade,
            categoria: String(item.categoria) || 'Sem categoria',
            localizacao: item.localizacao ? String(item.localizacao) : undefined
          });
        }
      }
    });
    
    return alertas;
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
          table_name: { in: ['estoque_itens', 'movimentacao_estoque'] },
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      console.log(`🔄 Sincronizando ${pendingOps.length} operações pendentes de estoque`);

      for (const op of pendingOps) {
        try {
          const operationData = JSON.parse(String(op.data));
          
          switch (String(op.operation)) {
            case 'CREATE':
              if (op.table_name === 'estoque_itens') {
                await apiClient.post('/estoque/itens', operationData);
              } else if (op.table_name === 'movimentacao_estoque') {
                await apiClient.post('/estoque/movimentacoes', operationData);
              }
              break;
            case 'UPDATE':
              const { id: updateId, ...updateData } = operationData;
              await apiClient.put(`/estoque/itens/${updateId}`, updateData);
              break;
            case 'DELETE':
              await apiClient.delete(`/estoque/itens/${operationData.id}`);
              break;
            case 'ADJUST':
              const { id: adjustId, ...adjustData } = operationData;
              await apiClient.post(`/estoque/itens/${adjustId}/ajustar`, adjustData);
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
      console.error('❌ Erro na sincronização de estoque:', error);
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
          table_name: { in: ['estoque_itens', 'movimentacao_estoque'] },
          synced: false
        }
      });

      // Verificar última sincronização
      const lastSyncOp = await electric.db.pending_operations.findFirst({
        where: {
          table_name: { in: ['estoque_itens', 'movimentacao_estoque'] },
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

export default EstoqueService;