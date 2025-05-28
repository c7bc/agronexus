import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAppStore } from './store';
import TalhaoService, { TalhaoFilters, CreateTalhaoRequest, UpdateTalhaoRequest } from './services/talhao.service';
import EstoqueService, { EstoqueFilters, CreateItemEstoqueRequest, UpdateItemEstoqueRequest, CreateMovimentacaoRequest } from './services/estoque.service';
import TarefaService, { TarefaFilters, CreateTarefaRequest, UpdateTarefaRequest } from './services/tarefa.service';
import { ClimaService, IrrigacaoService, CreateSistemaIrrigacaoRequest, UpdateSistemaIrrigacaoRequest, CreateRegistroIrrigacaoRequest } from './services/clima.service';
import AuthService, { UpdateProfileRequest, ChangePasswordRequest } from './services/auth.service';
import DashboardService from './services/dashboard.service';
import RelatorioService, { RelatorioFilters, CreateRelatorioRequest, Relatorio } from './services/relatorio.service';
import { initElectric, getElectric, syncData, setElectricData, getElectricData, generateId, Electric } from './electric';
import apiClient from './api-client';
import {
  Talhao,
  ItemEstoque,
  MovimentacaoEstoque,
  Tarefa,
  DadosClima,
  PrevisaoClima,
  SistemaIrrigacao,
  RegistroIrrigacao,
  User
} from './types';

// Hook para verificar conectividade e ElectricSQL
export const useOnlineStatus = () => {
  const [isElectricConnected, setIsElectricConnected] = useState(false);
  const { isOnline } = useAppStore();

  useEffect(() => {
    const checkElectricConnection = async () => {
      try {
        const electric = getElectric();
        if (electric) {
          setIsElectricConnected(electric.isConnected ?? false);
        } else {
          // Tentar inicializar ElectricSQL
          await initElectric();
          const newElectric = getElectric();
          setIsElectricConnected(newElectric?.isConnected ?? false);
        }
      } catch (error) {
        console.warn('ElectricSQL não disponível:', error);
        setIsElectricConnected(false);
      }
    };

    checkElectricConnection();
    
    const interval = setInterval(checkElectricConnection, 30000);
    
    return () => clearInterval(interval);
  }, []);

  return isOnline && isElectricConnected;
};

// Define types for Electric's db and table keys
type AppElectricDatabase = NonNullable<Electric>['db'];
type AppTableKey = keyof AppElectricDatabase;

// Interface para tabelas do ElectricSQL
interface ElectricTable {
  createMany?: (params: { data: Record<string, unknown>[]; skipDuplicates?: boolean }) => Promise<{ count: number }>;
  upsert?: (params: { where: { id: string }; update: Record<string, unknown>; create: Record<string, unknown> }) => Promise<Record<string, unknown>>;
  findMany?: (params?: { where?: Record<string, unknown>; orderBy?: Record<string, string> }) => Promise<Record<string, unknown>[]>;
  findFirst?: (params?: { where?: Record<string, unknown>; orderBy?: Record<string, string> }) => Promise<Record<string, unknown> | null>;
  create?: (params: { data: Record<string, unknown> }) => Promise<Record<string, unknown>>;
  update?: (params: { where: Record<string, unknown>; data: Record<string, unknown> }) => Promise<Record<string, unknown>>;
  delete?: (params: { where: Record<string, unknown> }) => Promise<Record<string, unknown>>;
  count?: (params?: { where?: Record<string, unknown> }) => Promise<number>;
}

// Utility hook para operações offline-first com ElectricSQL
const useOfflineFirst = <T>(
  queryKey: string[],
  onlineOperation: () => Promise<T>,
  tableName?: string,
  cacheKey?: string
) => {
  return useQuery({
    queryKey,
    queryFn: async (): Promise<T> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await onlineOperation();
          
          if (electric && tableName && result) {
            const table = electric.db[tableName as AppTableKey] as unknown as ElectricTable; 
            if (!table) {
              console.warn(`Table ${tableName} not found in ElectricSQL db object.`);
            } else {
              try {
                if (Array.isArray(result)) {
                  const dataArray = (result as { data?: unknown[] })?.data || result;
                  if (Array.isArray(dataArray) && dataArray.length > 0) {
                    if (typeof table.createMany === 'function') {
                      await table.createMany({
                        data: dataArray.map((item: unknown) => ({
                          ...(item as Record<string, unknown>),
                          synced: true,
                          updated_at: new Date()
                        })),
                        skipDuplicates: true
                      });
                    } else {
                       console.warn(`createMany method not found on table ${tableName}`);
                    }
                  }
                } else {
                  const item = result as Record<string, unknown> & { id?: string | number };
                  if (item.id) {
                    if (typeof table.upsert === 'function') {
                      await table.upsert({
                        where: { id: String(item.id) }, 
                        update: { ...item, synced: true, updated_at: new Date() },
                        create: { ...item, id: String(item.id), synced: true, created_at: new Date(), updated_at: new Date() }
                      });
                    } else {
                      console.warn(`upsert method not found on table ${tableName}`);
                    }
                  }
                }
              } catch (electricError) {
                console.warn('Erro ao salvar no ElectricSQL:', electricError);
              }
            }
          }
          
          if (cacheKey) {
            await setElectricData(cacheKey, result);
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && tableName) {
          const table = electric.db[tableName as AppTableKey] as unknown as ElectricTable; 
          if (!table) {
            console.warn(`Table ${tableName} not found for offline fallback.`);
          } else {
            try {
              if (typeof table.findMany === 'function') {
                const offlineData = await table.findMany({
                  orderBy: { updated_at: 'desc' }
                });
                
                if (offlineData && (offlineData as unknown[]).length > 0) {
                  return {
                    data: offlineData,
                    pagination: {
                      page: 1,
                      limit: (offlineData as unknown[]).length,
                      total: (offlineData as unknown[]).length,
                      total_pages: 1
                    }
                  } as T;
                }
              } else {
                 console.warn(`findMany method not found on table ${tableName}`);
              }
            } catch (electricError) {
              console.warn('Erro ao buscar dados offline:', electricError);
            }
          }
        }
        
        if (cacheKey) {
          const cachedData = await getElectricData<T>(cacheKey);
          if (cachedData) {
            return cachedData;
          }
        }
        
        throw error;
      }
    },
    staleTime: 2 * 60 * 1000,
    retry: (failureCount, error: unknown) => {
      if ((error as { status?: number })?.status === 401 || (error as { status?: number })?.status === 403) return false;
      return failureCount < 3;
    },
  });
};

// Utility hook para mutações offline-first
const useOfflineFirstMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  tableName?: string,
  invalidateKeys?: string[][]
) => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (variables: TVariables): Promise<TData> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await mutationFn(variables);
          
          if (electric && tableName && result) {
            const table = electric.db[tableName as AppTableKey] as unknown as ElectricTable; 
            if (!table) {
              console.warn(`Table ${tableName} not found.`);
            } else {
              try {
                const item = result as Record<string, unknown> & { id?: string | number };
                if (item.id) {
                  if (typeof table.upsert === 'function') {
                    await table.upsert({
                      where: { id: String(item.id) },
                      update: { ...item, synced: true, updated_at: new Date() },
                      create: { ...item, id: String(item.id), synced: true, created_at: new Date(), updated_at: new Date() }
                    });
                  } else {
                    console.warn(`upsert method not found on table ${tableName}`);
                  }
                }
              } catch (electricError) {
                console.warn('Erro ao salvar mutação no ElectricSQL:', electricError);
              }
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && tableName) {
          const table = electric.db[tableName as AppTableKey] as unknown as ElectricTable; 
          if (!table) {
            console.warn(`Table ${tableName} not found for offline mutation.`);
            throw error;
          }
          try {
            const localId = generateId();
            const variablesObject = typeof variables === 'object' && variables !== null ? variables : {};
            const localData = {
              ...(variablesObject as Record<string, unknown>),
              id: localId,
              synced: false,
              created_at: new Date(),
              updated_at: new Date()
            };
            
            if (typeof table.create === 'function') {
              await table.create({
                data: localData
              });
            } else {
              console.warn(`create method not found on table ${tableName}`);
              throw new Error(`Create method not available for table ${tableName}`);
            }
            
            const pendingOpsTable = electric.db.pending_operations as unknown as ElectricTable | undefined;
            if (pendingOpsTable && typeof pendingOpsTable.create === 'function') {
              await pendingOpsTable.create({
                data: {
                  id: generateId(),
                  table_name: tableName,
                  operation: 'CREATE',
                  data: JSON.stringify(variables),
                  synced: false,
                  created_at: new Date()
                }
              });
            } else {
               console.warn('pending_operations table or create method not found.');
            }
            
            return localData as TData;
          } catch (electricError) {
            console.error('Erro na operação offline:', electricError);
            throw error;
          }
        }
        
        throw error;
      }
    },
    onSuccess: () => {
      if (invalidateKeys) {
        invalidateKeys.forEach(key => {
          queryClient.invalidateQueries({ queryKey: key });
        });
      }
      
      if (navigator.onLine) {
        setTimeout(() => {
          syncData().catch(syncError => 
            console.warn('Sync automático falhou:', syncError)
          );
        }, 1000);
      }
    },
  });
};

// Hooks de Autenticação
export const useProfile = () => {
  return useOfflineFirst(
    ['profile'],
    () => AuthService.getProfile(),
    'usuarios',
    'profile'
  );
};

export const useUpdateProfile = () => {
  return useOfflineFirstMutation<
    { message: string; user: User },
    UpdateProfileRequest
  >(
    (data) => AuthService.updateProfile(data),
    'usuarios',
    [['profile']]
  );
};

export const useChangePassword = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: ChangePasswordRequest) => AuthService.changePassword(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
};

// Hooks de Talhões
export const useTalhoes = (filters: TalhaoFilters = {}) => {
  return useOfflineFirst(
    ['talhoes', JSON.stringify(filters)],
    () => TalhaoService.list(filters),
    'talhoes',
    `talhoes_${JSON.stringify(filters)}`
  );
};

export const useTalhao = (id: string) => {
  return useQuery({
    queryKey: ['talhao', id],
    queryFn: async (): Promise<Talhao> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await TalhaoService.getById(id);
          
          if (electric && result && electric.db.talhoes) {
            const table = electric.db.talhoes as unknown as ElectricTable;
            if (table.upsert) {
              await table.upsert({
                where: { id: result.id },
                update: { ...result, synced: true, updated_at: new Date() },
                create: { ...result, synced: true, created_at: new Date(), updated_at: new Date() }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.talhoes) {
          const table = electric.db.talhoes as unknown as ElectricTable;
          if (table.findFirst) {
            const offlineData = await table.findFirst({
              where: { id }
            });
            
            if (offlineData) {
              return offlineData as unknown as Talhao;
            }
          }
        }
        
        throw error;
      }
    },
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateTalhao = () => {
  return useOfflineFirstMutation<Talhao, CreateTalhaoRequest>(
    (data) => TalhaoService.create(data),
    'talhoes',
    [['talhoes'], ['talhao-stats']]
  );
};

export const useUpdateTalhao = () => {
  return useOfflineFirstMutation<Talhao, { id: string; data: UpdateTalhaoRequest }>(
    ({ id, data }) => TalhaoService.update(id, data),
    'talhoes',
    [['talhoes'], ['talhao-stats']]
  );
};

export const useDeleteTalhao = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await TalhaoService.delete(id);
          
          if (electric && electric.db.talhoes) {
            const table = electric.db.talhoes as unknown as ElectricTable;
            if (table.delete) {
              await table.delete({
                where: { id }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.talhoes && electric.db.pending_operations) {
          const talhoesTable = electric.db.talhoes as unknown as ElectricTable;
          const pendingOpsTable = electric.db.pending_operations as unknown as ElectricTable;
          
          if (talhoesTable.update) {
            await talhoesTable.update({
              where: { id },
              data: { deleted: true, synced: false, updated_at: new Date() }
            });
          }
          
          if (pendingOpsTable.create) {
            await pendingOpsTable.create({
              data: {
                id: generateId(),
                table_name: 'talhoes',
                operation: 'DELETE',
                data: JSON.stringify({ id }),
                synced: false,
                created_at: new Date()
              }
            });
          }
          
          return { message: 'Talhão excluído (pendente sync)' };
        }
        
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talhoes'] });
      queryClient.invalidateQueries({ queryKey: ['talhao-stats'] });
    },
  });
};

export const useTalhaoStats = () => {
  return useOfflineFirst(
    ['talhao-stats'],
    () => TalhaoService.getStats(),
    undefined, // No specific table for stats, handled by service
    'talhao-stats'
  );
};

// Hooks de Estoque
export const useEstoque = (filters: EstoqueFilters = {}) => {
  return useOfflineFirst(
    ['estoque', JSON.stringify(filters)],
    () => EstoqueService.list(filters),
    'estoque_itens',
    `estoque_${JSON.stringify(filters)}`
  );
};

export const useItemEstoque = (id: string) => {
  return useQuery({
    queryKey: ['item-estoque', id],
    queryFn: async (): Promise<ItemEstoque> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await EstoqueService.getById(id);
          
          if (electric && result && electric.db.estoque_itens) {
            const table = electric.db.estoque_itens as unknown as ElectricTable;
            if (table.upsert) {
              await table.upsert({
                where: { id: result.id },
                update: { ...result, synced: true, updated_at: new Date() },
                create: { ...result, synced: true, created_at: new Date(), updated_at: new Date() }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.estoque_itens) {
          const table = electric.db.estoque_itens as unknown as ElectricTable;
          if (table.findFirst) {
            const offlineData = await table.findFirst({
              where: { id }
            });
            
            if (offlineData) {
              return offlineData as unknown as ItemEstoque;
            }
          }
        }
        
        throw error;
      }
    },
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateItemEstoque = () => {
  return useOfflineFirstMutation<ItemEstoque, CreateItemEstoqueRequest>(
    (data) => EstoqueService.create(data),
    'estoque_itens',
    [['estoque'], ['estoque-stats']]
  );
};

export const useUpdateItemEstoque = () => {
  return useOfflineFirstMutation<ItemEstoque, { id: string; data: UpdateItemEstoqueRequest }>(
    ({ id, data }) => EstoqueService.update(id, data),
    'estoque_itens',
    [['estoque'], ['estoque-stats']]
  );
};

export const useDeleteItemEstoque = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await EstoqueService.delete(id);
          
          if (electric && electric.db.estoque_itens) {
            const table = electric.db.estoque_itens as unknown as ElectricTable;
            if (table.delete) {
              await table.delete({
                where: { id }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.estoque_itens && electric.db.pending_operations) {
          const estoqueTable = electric.db.estoque_itens as unknown as ElectricTable;
          const pendingOpsTable = electric.db.pending_operations as unknown as ElectricTable;
          
          if (estoqueTable.update) {
            await estoqueTable.update({
              where: { id },
              data: { deleted: true, synced: false, updated_at: new Date() }
            });
          }
          
          if (pendingOpsTable.create) {
            await pendingOpsTable.create({
              data: {
                id: generateId(),
                table_name: 'estoque_itens',
                operation: 'DELETE',
                data: JSON.stringify({ id }),
                synced: false,
                created_at: new Date()
              }
            });
          }
          
          return { message: 'Item excluído (pendente sync)' };
        }
        
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estoque'] });
      queryClient.invalidateQueries({ queryKey: ['estoque-stats'] });
    },
  });
};

export const useCreateMovimentacaoEstoque = () => {
  return useOfflineFirstMutation<MovimentacaoEstoque, CreateMovimentacaoRequest>(
    (data) => EstoqueService.createMovimentacao(data),
    'movimentacoes_estoque',
    [['estoque'], ['movimentacoes-estoque'], ['estoque-stats']]
  );
};

export const useMovimentacoesEstoque = (filters: Record<string, unknown> = {}) => {
  return useOfflineFirst(
    ['movimentacoes-estoque', JSON.stringify(filters)],
    () => EstoqueService.listMovimentacoes(filters),
    'movimentacoes_estoque',
    `movimentacoes_${JSON.stringify(filters)}`
  );
};

export const useEstoqueStats = () => {
  return useOfflineFirst(
    ['estoque-stats'],
    () => EstoqueService.getStats(),
    undefined,
    'estoque-stats'
  );
};

export const useEstoqueAlertas = () => {
  return useOfflineFirst(
    ['estoque-alertas'],
    () => EstoqueService.getAlertas(),
    undefined, // Alertas might be computed or from a specific alerts table
    'estoque-alertas'
  );
};

// Hooks de Tarefas
export const useTarefas = (filters: TarefaFilters = {}) => {
  return useOfflineFirst(
    ['tarefas', JSON.stringify(filters)],
    () => TarefaService.list(filters),
    'tarefas',
    `tarefas_${JSON.stringify(filters)}`
  );
};

export const useTarefa = (id: string) => {
  return useQuery({
    queryKey: ['tarefa', id],
    queryFn: async (): Promise<Tarefa> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await TarefaService.getById(id);
          
          if (electric && result && electric.db.tarefas) {
            const table = electric.db.tarefas as unknown as ElectricTable;
            if (table.upsert) {
              await table.upsert({
                where: { id: result.id },
                update: { ...result, synced: true, updated_at: new Date() },
                create: { ...result, synced: true, created_at: new Date(), updated_at: new Date() }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.tarefas) {
          const table = electric.db.tarefas as unknown as ElectricTable;
          if (table.findFirst) {
            const offlineData = await table.findFirst({
              where: { id }
            });
            
            if (offlineData) {
              return offlineData as unknown as Tarefa;
            }
          }
        }
        
        throw error;
      }
    },
    enabled: !!id,
    staleTime: 1 * 60 * 1000,
  });
};

export const useCreateTarefa = () => {
  return useOfflineFirstMutation<Tarefa, CreateTarefaRequest>(
    (data) => TarefaService.create(data),
    'tarefas',
    [['tarefas'], ['tarefa-stats']]
  );
};

export const useUpdateTarefa = () => {
  return useOfflineFirstMutation<Tarefa, { id: string; data: UpdateTarefaRequest }>(
    ({ id, data }) => TarefaService.update(id, data),
    'tarefas',
    [['tarefas'], ['tarefa-stats']]
  );
};

export const useUpdateTarefaStatus = () => {
  return useOfflineFirstMutation<Tarefa, { id: string; status: string; observacao?: string }>(
    ({ id, status, observacao }) => TarefaService.updateStatus(id, status, observacao),
    'tarefas',
    [['tarefas'], ['tarefa-stats']]
  );
};

export const useDeleteTarefa = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await TarefaService.delete(id);
          
          if (electric && electric.db.tarefas) {
            const table = electric.db.tarefas as unknown as ElectricTable;
            if (table.delete) {
              await table.delete({
                where: { id }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.tarefas && electric.db.pending_operations) {
          const tarefasTable = electric.db.tarefas as unknown as ElectricTable;
          const pendingOpsTable = electric.db.pending_operations as unknown as ElectricTable;
          
          if (tarefasTable.update) {
            await tarefasTable.update({
              where: { id },
              data: { deleted: true, synced: false, updated_at: new Date() }
            });
          }
          
          if (pendingOpsTable.create) {
            await pendingOpsTable.create({
              data: {
                id: generateId(),
                table_name: 'tarefas',
                operation: 'DELETE',
                data: JSON.stringify({ id }),
                synced: false,
                created_at: new Date()
              }
            });
          }
          
          return { message: 'Tarefa excluída (pendente sync)' };
        }
        
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa-stats'] });
    },
  });
};

// Hooks de Dashboard
export const useDashboardData = (dias: number = 30) => {
  return useOfflineFirst(
    ['dashboard-data', String(dias)],
    () => DashboardService.getDashboardData(dias),
    undefined, // Dashboard data is complex, not a single table
    `dashboard_data_${dias}`
  );
};

export const useDashboardKPIs = () => {
  return useOfflineFirst(
    ['dashboard-kpis'],
    () => DashboardService.getKPIs(),
    undefined,
    'dashboard_kpis'
  );
};

export const useDashboardMetrics = () => {
  return useOfflineFirst(
    ['dashboard-metrics'],
    () => DashboardService.getMetrics(),
    undefined,
    'dashboard_metrics'
  );
};

export const useDashboardCustos = () => {
  return useOfflineFirst(
    ['dashboard-custos'],
    () => DashboardService.getCustosPorCategoria(),
    undefined,
    'dashboard_custos'
  );
};

export const useDashboardRelatorios = () => {
  return useOfflineFirst(
    ['dashboard-relatorios'],
    () => DashboardService.getRelatoriosDisponiveis(),
    'relatorios', // Assumes relatorios table is used for caching
    'dashboard_relatorios'
  );
};

export const useGerarRelatorio = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (tipo: string) => DashboardService.gerarRelatorio(tipo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-relatorios'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
    },
  });
};

export const useDashboardSync = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      await DashboardService.syncPendingChanges();
      return { message: 'Dashboard sincronizado' };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-data'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-custos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-relatorios'] });
    },
  });
};

export const useTarefaStats = () => {
  return useOfflineFirst(
    ['tarefa-stats'],
    () => TarefaService.getStats(),
    undefined,
    'tarefa-stats'
  );
};

export const useTarefaAlertas = () => {
  return useOfflineFirst(
    ['tarefa-alertas'],
    () => TarefaService.getAlertas(),
    undefined,
    'tarefa-alertas'
  );
};

// Hooks de Clima
export const useClimaAtual = (coordenadas?: string) => {
  return useQuery({
    queryKey: ['clima-atual', coordenadas],
    queryFn: async (): Promise<DadosClima> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await ClimaService.getDadosAtuais(coordenadas);
          
          if (electric && result && electric.db.dados_clima) {
            const table = electric.db.dados_clima as unknown as ElectricTable;
            if (table.create) {
              await table.create({
                data: {
                  ...result,
                  id: result.id || generateId(), // Ensure ID
                  coordenadas: coordenadas || '',
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric && electric.db.dados_clima) {
          const table = electric.db.dados_clima as unknown as ElectricTable;
          if (table.findFirst) {
            const offlineData = await table.findFirst({
              where: { coordenadas: coordenadas || '' },
              orderBy: { created_at: 'desc' }
            });
            
            if (offlineData) {
              return offlineData as unknown as DadosClima;
            }
          }
        }
        
        throw error;
      }
    },
    staleTime: 15 * 60 * 1000, 
    refetchInterval: 30 * 60 * 1000, 
  });
};

export const usePrevisaoClima = (dias: number = 7, coordenadas?: string) => {
  return useQuery({
    queryKey: ['previsao-clima', dias, coordenadas],
    queryFn: async (): Promise<PrevisaoClima[]> => {
      try {
        if (navigator.onLine) {
          const result = await ClimaService.getPrevisao(dias, coordenadas);
          
          // Salvar previsão no cache (localStorage via setElectricData)
          await setElectricData(`previsao_${dias}_${coordenadas || 'default'}`, result);
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        // Fallback to localStorage cache
        const cachedData = await getElectricData<PrevisaoClima[]>(`previsao_${dias}_${coordenadas || 'default'}`);
        if (cachedData) {
          return cachedData;
        }
        
        throw error;
      }
    },
    staleTime: 30 * 60 * 1000, 
    refetchInterval: 60 * 60 * 1000, 
  });
};

export const useRelatorios = (filters: RelatorioFilters = {}) => {
  return useOfflineFirst(
    ['relatorios', JSON.stringify(filters)],
    () => RelatorioService.list(filters),
    'relatorios',
    `relatorios_${JSON.stringify(filters)}`
  );
};

export const useRelatorio = (id: string) => {
  return useQuery({
    queryKey: ['relatorio', id],
    queryFn: async (): Promise<Relatorio> => {
      // RelatorioService.getById might need offline handling similar to useTalhao
      return RelatorioService.getById(id);
    },
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateRelatorio = () => {
  return useOfflineFirstMutation<Relatorio, CreateRelatorioRequest>(
    (data) => RelatorioService.create(data),
    'relatorios',
    [['relatorios'], ['dashboard-relatorios']] // Corrected from dashboard-stats
  );
};

export const useKPIs = (filters: Record<string, unknown> = {}) => {
  return useOfflineFirst(
    ['kpis', JSON.stringify(filters)],
    () => apiClient.get('/relatorios/kpis', { params: filters }), // This returns Promise<AxiosResponse<any>>
    'kpis', // Assuming a 'kpis' table or cache key structure
    `kpis_${JSON.stringify(filters)}`
  );
};

export const useAlertasClimaticos = () => {
  return useOfflineFirst(
    ['alertas-climaticos'],
    () => ClimaService.getAlertas(),
    'alertas_climaticos',
    'alertas-climaticos'
  );
};

export const useAlertas = useAlertasClimaticos;

// Hooks de Irrigação
export const useSistemasIrrigacao = (talhao_id?: string) => {
  return useOfflineFirst(
    ['sistemas-irrigacao', talhao_id || 'all'],
    () => IrrigacaoService.listSistemas(talhao_id),
    'sistemas_irrigacao',
    `sistemas_irrigacao_${talhao_id || 'all'}`
  );
};

export const useCreateSistemaIrrigacao = () => {
  return useOfflineFirstMutation<SistemaIrrigacao, CreateSistemaIrrigacaoRequest>(
    (data) => IrrigacaoService.createSistema(data),
    'sistemas_irrigacao',
    [['sistemas-irrigacao']]
  );
};

export const useUpdateSistemaIrrigacao = () => {
  return useOfflineFirstMutation<SistemaIrrigacao, { id: string; data: UpdateSistemaIrrigacaoRequest }>(
    ({ id, data }) => IrrigacaoService.updateSistema(id, data),
    'sistemas_irrigacao',
    [['sistemas-irrigacao']]
  );
};

export const useCreateRegistroIrrigacao = () => {
  return useOfflineFirstMutation<RegistroIrrigacao, CreateRegistroIrrigacaoRequest>(
    (data) => IrrigacaoService.createRegistro(data),
    'registros_irrigacao',
    [['sistemas-irrigacao'], ['irrigacao-stats']] // Assuming these keys need invalidation
  );
};

export const useRecomendacoesIrrigacao = () => {
  return useOfflineFirst(
    ['recomendacoes-irrigacao'],
    () => IrrigacaoService.getRecomendacoes(),
    undefined, // Recomendations are likely computed
    'recomendacoes-irrigacao'
  );
};

export const useIrrigacaoStats = () => {
  return useOfflineFirst(
    ['irrigacao-stats'],
    () => IrrigacaoService.getStats(),
    undefined,
    'irrigacao-stats'
  );
};

// Hook para sincronização manual
export const useSyncData = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      await syncData();
      return { message: 'Sincronização concluída' };
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });
};

// Hook para status de sincronização
export const useSyncStatus = () => {
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingOperations, setPendingOperations] = useState(0);

  useEffect(() => {
    const checkSyncStatus = async () => {
      const electric = getElectric();
      if (electric && electric.db.pending_operations) {
        try {
          const pendingOpsTable = electric.db.pending_operations as unknown as ElectricTable;
          if (pendingOpsTable.count) {
            const pending = await pendingOpsTable.count({
              where: { synced: false }
            });
            setPendingOperations(pending);
          }
        } catch (error) {
          console.warn('Erro ao verificar operações pendentes:', error);
        }
      }
    };

    checkSyncStatus();
    const interval = setInterval(checkSyncStatus, 10000);

    return () => clearInterval(interval);
  }, []);

  const syncNow = async () => {
    setIsSyncing(true);
    try {
      await syncData();
      setLastSync(new Date());
    } catch (error) {
      console.error('Erro na sincronização:', error);
      throw error;
    } finally {
      setIsSyncing(false);
    }
  };

  return {
    lastSync,
    isSyncing,
    pendingOperations,
    syncNow
  };
};