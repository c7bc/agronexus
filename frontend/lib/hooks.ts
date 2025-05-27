import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAppStore } from './store';
import TalhaoService, { TalhaoFilters, CreateTalhaoRequest, UpdateTalhaoRequest } from './services/talhao.service';
import EstoqueService, { EstoqueFilters, CreateItemEstoqueRequest, UpdateItemEstoqueRequest, CreateMovimentacaoRequest } from './services/estoque.service';
import TarefaService, { TarefaFilters, CreateTarefaRequest, UpdateTarefaRequest } from './services/tarefa.service';
import { ClimaService, IrrigacaoService, CreateSistemaIrrigacaoRequest, UpdateSistemaIrrigacaoRequest, CreateRegistroIrrigacaoRequest } from './services/clima.service';
import AuthService, { UpdateProfileRequest, ChangePasswordRequest } from './services/auth.service';
import DashboardService from './services/dashboard.service';
import { initElectric, getElectric, syncData, setElectricData, getElectricData, generateId } from './electric';
import {
  Talhao,
  ItemEstoque,
  MovimentacaoEstoque,
  Tarefa,
  DadosClima,
  PrevisaoClima,
  SistemaIrrigacao,
  RegistroIrrigacao,
  AlertaClimatico,
  User,
  PaginatedResponse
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
    
    // Verificar periodicamente
    const interval = setInterval(checkElectricConnection, 30000);
    
    return () => clearInterval(interval);
  }, []);

  return isOnline && isElectricConnected;
};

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
        // Tentar operação online primeiro
        if (navigator.onLine) {
          const result = await onlineOperation();
          
          // Salvar no ElectricSQL se disponível
          if (electric && tableName && result) {
            try {
              if (Array.isArray(result)) {
                // Para arrays, usar createMany
                const dataArray = (result as any)?.data || result;
                if (Array.isArray(dataArray) && dataArray.length > 0) {
                  await electric.db[tableName].createMany({
                    data: dataArray.map((item: any) => ({
                      ...item,
                      synced: true,
                      updated_at: new Date()
                    })),
                    skipDuplicates: true
                  });
                }
              } else {
                // Para objetos únicos, usar upsert
                const item = result as any;
                if (item.id) {
                  await electric.db[tableName].upsert({
                    where: { id: item.id },
                    update: { ...item, synced: true, updated_at: new Date() },
                    create: { ...item, synced: true, created_at: new Date(), updated_at: new Date() }
                  });
                }
              }
            } catch (electricError) {
              console.warn('Erro ao salvar no ElectricSQL:', electricError);
            }
          }
          
          // Cache adicional se necessário
          if (cacheKey) {
            await setElectricData(cacheKey, result);
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        // Fallback para ElectricSQL
        if (electric && tableName) {
          try {
            const offlineData = await electric.db[tableName].findMany({
              orderBy: { updated_at: 'desc' }
            });
            
            if (offlineData && offlineData.length > 0) {
              // Retornar dados no formato esperado
              return {
                data: offlineData,
                pagination: {
                  page: 1,
                  limit: offlineData.length,
                  total: offlineData.length,
                  total_pages: 1
                }
              } as T;
            }
          } catch (electricError) {
            console.warn('Erro ao buscar dados offline:', electricError);
          }
        }
        
        // Cache secundário
        if (cacheKey) {
          const cachedData = await getElectricData<T>(cacheKey);
          if (cachedData) {
            return cachedData;
          }
        }
        
        throw error;
      }
    },
    staleTime: 2 * 60 * 1000, // 2 minutos
    retry: (failureCount, error: any) => {
      if (error?.status === 401 || error?.status === 403) return false;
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
        // Tentar operação online
        if (navigator.onLine) {
          const result = await mutationFn(variables);
          
          // Salvar no ElectricSQL
          if (electric && tableName && result) {
            try {
              const item = result as any;
              if (item.id) {
                await electric.db[tableName].upsert({
                  where: { id: item.id },
                  update: { ...item, synced: true, updated_at: new Date() },
                  create: { ...item, synced: true, created_at: new Date(), updated_at: new Date() }
                });
              }
            } catch (electricError) {
              console.warn('Erro ao salvar mutação no ElectricSQL:', electricError);
            }
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        // Operação offline
        if (electric && tableName) {
          try {
            const localId = generateId();
            const localData = {
              ...(variables as any),
              id: localId,
              synced: false,
              created_at: new Date(),
              updated_at: new Date()
            };
            
            await electric.db[tableName].create({
              data: localData
            });
            
            // Salvar operação pendente para sync posterior
            await electric.db.pending_operations.create({
              data: {
                id: generateId(),
                table_name: tableName,
                operation: 'CREATE',
                data: JSON.stringify(variables),
                synced: false,
                created_at: new Date()
              }
            });
            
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
      // Invalidar queries relacionadas
      if (invalidateKeys) {
        invalidateKeys.forEach(key => {
          queryClient.invalidateQueries({ queryKey: key });
        });
      }
      
      // Trigger sync se online
      if (navigator.onLine) {
        setTimeout(() => {
          syncData().catch(error => 
            console.warn('Sync automático falhou:', error)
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
    ['talhoes', filters],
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
          
          if (electric && result) {
            await electric.db.talhoes.upsert({
              where: { id: result.id },
              update: { ...result, synced: true, updated_at: new Date() },
              create: { ...result, synced: true, created_at: new Date(), updated_at: new Date() }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          const offlineData = await electric.db.talhoes.findFirst({
            where: { id }
          });
          
          if (offlineData) {
            return offlineData as Talhao;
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
  const queryClient = useQueryClient();
  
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
          
          if (electric) {
            await electric.db.talhoes.delete({
              where: { id }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          // Marcar como deletado localmente
          await electric.db.talhoes.update({
            where: { id },
            data: { deleted: true, synced: false, updated_at: new Date() }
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
    undefined,
    'talhao-stats'
  );
};

// Hooks de Estoque
export const useEstoque = (filters: EstoqueFilters = {}) => {
  return useOfflineFirst(
    ['estoque', filters],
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
          
          if (electric && result) {
            await electric.db.estoque_itens.upsert({
              where: { id: result.id },
              update: { ...result, synced: true, updated_at: new Date() },
              create: { ...result, synced: true, created_at: new Date(), updated_at: new Date() }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          const offlineData = await electric.db.estoque_itens.findFirst({
            where: { id }
          });
          
          if (offlineData) {
            return offlineData as ItemEstoque;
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
          
          if (electric) {
            await electric.db.estoque_itens.delete({
              where: { id }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          await electric.db.estoque_itens.update({
            where: { id },
            data: { deleted: true, synced: false, updated_at: new Date() }
          });
          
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

export const useMovimentacoesEstoque = (filters: any = {}) => {
  return useOfflineFirst(
    ['movimentacoes-estoque', filters],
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
    undefined,
    'estoque-alertas'
  );
};

// Hooks de Tarefas
export const useTarefas = (filters: TarefaFilters = {}) => {
  return useOfflineFirst(
    ['tarefas', filters],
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
          
          if (electric && result) {
            await electric.db.tarefas.upsert({
              where: { id: result.id },
              update: { ...result, synced: true, updated_at: new Date() },
              create: { ...result, synced: true, created_at: new Date(), updated_at: new Date() }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          const offlineData = await electric.db.tarefas.findFirst({
            where: { id }
          });
          
          if (offlineData) {
            return offlineData as Tarefa;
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
  const queryClient = useQueryClient();
  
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
          
          if (electric) {
            await electric.db.tarefas.delete({
              where: { id }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          await electric.db.tarefas.update({
            where: { id },
            data: { deleted: true, synced: false, updated_at: new Date() }
          });
          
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
    ['dashboard-data', dias],
    () => DashboardService.getDashboardData(dias),
    undefined,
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
    'relatorios',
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
          
          if (electric && result) {
            await electric.db.dados_climaticos.create({
              data: {
                id: generateId(),
                ...result,
                coordenadas: coordenadas || '',
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          const offlineData = await electric.db.dados_climaticos.findFirst({
            where: { coordenadas: coordenadas || '' },
            orderBy: { created_at: 'desc' }
          });
          
          if (offlineData) {
            return offlineData as DadosClima;
          }
        }
        
        throw error;
      }
    },
    staleTime: 15 * 60 * 1000, // 15 minutos
    refetchInterval: 30 * 60 * 1000, // Refetch a cada 30 minutos
  });
};

export const usePrevisaoClima = (dias: number = 7, coordenadas?: string) => {
  return useQuery({
    queryKey: ['previsao-clima', dias, coordenadas],
    queryFn: async (): Promise<PrevisaoClima[]> => {
      const electric = getElectric();
      
      try {
        if (navigator.onLine) {
          const result = await ClimaService.getPrevisao(dias, coordenadas);
          
          if (electric && result) {
            // Salvar previsão no cache
            await setElectricData(`previsao_${dias}_${coordenadas || 'default'}`, result);
          }
          
          return result;
        } else {
          throw new Error('Offline mode');
        }
      } catch (error) {
        if (electric) {
          const cachedData = await getElectricData<PrevisaoClima[]>(`previsao_${dias}_${coordenadas || 'default'}`);
          if (cachedData) {
            return cachedData;
          }
        }
        
        throw error;
      }
    },
    staleTime: 30 * 60 * 1000, // 30 minutos
    refetchInterval: 60 * 60 * 1000, // Refetch a cada hora
  });
};

export const useRelatorios = (filters: RelatorioFilters = {}) => {
  return useOfflineFirst(
    ['relatorios', filters],
    () => RelatorioService.list(filters),
    'relatorios',
    `relatorios_${JSON.stringify(filters)}`
  );
};

export const useRelatorio = (id: string) => {
  return useQuery({
    queryKey: ['relatorio', id],
    queryFn: async (): Promise<Relatorio> => {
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
    [['relatorios'], ['dashboard-stats']]
  );
};

export const useKPIs = (filters: any = {}) => {
  return useOfflineFirst(
    ['kpis', filters],
    () => apiClient.get('/relatorios/kpis', { params: filters }),
    'kpis',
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

// Alias para compatibilidade
export const useAlertas = useAlertasClimaticos;

// Hooks de Irrigação
export const useSistemasIrrigacao = (talhao_id?: string) => {
  return useOfflineFirst(
    ['sistemas-irrigacao', talhao_id],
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
    [['sistemas-irrigacao'], ['irrigacao-stats']]
  );
};

export const useRecomendacoesIrrigacao = () => {
  return useOfflineFirst(
    ['recomendacoes-irrigacao'],
    () => IrrigacaoService.getRecomendacoes(),
    undefined,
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
      // Invalidar todas as queries para forçar refetch com dados atualizados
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
      if (electric) {
        try {
          const pending = await electric.db.pending_operations.count({
            where: { synced: false }
          });
          setPendingOperations(pending);
        } catch (error) {
          console.warn('Erro ao verificar operações pendentes:', error);
        }
      }
    };

    checkSyncStatus();
    const interval = setInterval(checkSyncStatus, 10000); // Verificar a cada 10s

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