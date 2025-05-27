import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from './store';
import TalhaoService, { TalhaoFilters, UpdateTalhaoRequest } from './services/talhao.service';
import EstoqueService, { EstoqueFilters, UpdateItemEstoqueRequest } from './services/estoque.service';
import TarefaService, { TarefaFilters, UpdateTarefaRequest } from './services/tarefa.service';
import { ClimaService, IrrigacaoService } from './services/clima.service';
import AuthService from './services/auth.service';
import { withOfflineSupport, useOnlineStatus as useElectricOnlineStatus, getOfflineData, setOfflineData } from './electric';

// Hook para verificar conectividade
export const useOnlineStatus = () => {
  const electricOnlineStatus = useElectricOnlineStatus();
  const { isOnline } = useAppStore();
  return electricOnlineStatus && isOnline;
};

// Hooks de Autenticação
export const useProfile = () => {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => withOfflineSupport(
      () => AuthService.getProfile(),
      getOfflineData('profile')
    ),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: (failureCount, error: unknown) => {
      if ((error as { status?: number })?.status === 401) return false;
      return failureCount < 3;
    },
  });
};

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Parameters<typeof AuthService.updateProfile>[0]) => 
      withOfflineSupport(
        () => AuthService.updateProfile(data)
      ),
    onSuccess: (data) => {
      setOfflineData('profile', data);
      queryClient.setQueryData(['profile'], data);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
};

// Hooks de Talhões
export const useTalhoes = (filters: TalhaoFilters = {}) => {
  return useQuery({
    queryKey: ['talhoes', filters],
    queryFn: () => TalhaoService.list(filters),
    staleTime: 2 * 60 * 1000, // 2 minutos
  });
};

export const useTalhao = (id: string) => {
  return useQuery({
    queryKey: ['talhao', id],
    queryFn: () => TalhaoService.getById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateTalhao = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: TalhaoService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talhoes'] });
      queryClient.invalidateQueries({ queryKey: ['talhao-stats'] });
    },
  });
};

export const useUpdateTalhao = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTalhaoRequest }) =>
      TalhaoService.update(id, data),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(['talhao', variables.id], data);
      queryClient.invalidateQueries({ queryKey: ['talhoes'] });
    },
  });
};

export const useDeleteTalhao = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: TalhaoService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talhoes'] });
      queryClient.invalidateQueries({ queryKey: ['talhao-stats'] });
    },
  });
};

export const useTalhaoStats = () => {
  return useQuery({
    queryKey: ['talhao-stats'],
    queryFn: TalhaoService.getStats,
    staleTime: 5 * 60 * 1000,
  });
};

// Hooks de Estoque
export const useEstoque = (filters: EstoqueFilters = {}) => {
  return useQuery({
    queryKey: ['estoque', filters],
    queryFn: () => EstoqueService.list(filters),
    staleTime: 2 * 60 * 1000,
  });
};

export const useItemEstoque = (id: string) => {
  return useQuery({
    queryKey: ['item-estoque', id],
    queryFn: () => EstoqueService.getById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateItemEstoque = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: EstoqueService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estoque'] });
      queryClient.invalidateQueries({ queryKey: ['estoque-stats'] });
    },
  });
};

export const useUpdateItemEstoque = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateItemEstoqueRequest }) =>
      EstoqueService.update(id, data),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(['item-estoque', variables.id], data);
      queryClient.invalidateQueries({ queryKey: ['estoque'] });
    },
  });
};

export const useDeleteItemEstoque = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: EstoqueService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estoque'] });
      queryClient.invalidateQueries({ queryKey: ['estoque-stats'] });
    },
  });
};

export const useEstoqueStats = () => {
  return useQuery({
    queryKey: ['estoque-stats'],
    queryFn: EstoqueService.getStats,
    staleTime: 5 * 60 * 1000,
  });
};

export const useEstoqueAlertas = () => {
  return useQuery({
    queryKey: ['estoque-alertas'],
    queryFn: EstoqueService.getAlertas,
    staleTime: 2 * 60 * 1000,
  });
};

// Hooks de Tarefas
export const useTarefas = (filters: TarefaFilters = {}) => {
  return useQuery({
    queryKey: ['tarefas', filters],
    queryFn: () => TarefaService.list(filters),
    staleTime: 1 * 60 * 1000, // 1 minuto
  });
};

export const useTarefa = (id: string) => {
  return useQuery({
    queryKey: ['tarefa', id],
    queryFn: () => TarefaService.getById(id),
    enabled: !!id,
    staleTime: 1 * 60 * 1000,
  });
};

export const useCreateTarefa = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: TarefaService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa-stats'] });
    },
  });
};

export const useUpdateTarefa = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTarefaRequest }) =>
      TarefaService.update(id, data),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(['tarefa', variables.id], data);
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
    },
  });
};

export const useUpdateTarefaStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, status, observacao }: { id: string; status: string; observacao?: string }) =>
      TarefaService.updateStatus(id, status, observacao),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(['tarefa', variables.id], data);
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
    },
  });
};

export const useTarefaStats = () => {
  return useQuery({
    queryKey: ['tarefa-stats'],
    queryFn: TarefaService.getStats,
    staleTime: 2 * 60 * 1000,
  });
};

export const useTarefaAlertas = () => {
  return useQuery({
    queryKey: ['tarefa-alertas'],
    queryFn: TarefaService.getAlertas,
    staleTime: 1 * 60 * 1000,
  });
};

// Hooks de Clima
export const useClimaAtual = (coordenadas?: string) => {
  return useQuery({
    queryKey: ['clima-atual', coordenadas],
    queryFn: () => ClimaService.getDadosAtuais(coordenadas),
    staleTime: 15 * 60 * 1000, // 15 minutos
    refetchInterval: 30 * 60 * 1000, // Refetch a cada 30 minutos
  });
};

export const usePrevisaoClima = (dias: number = 7, coordenadas?: string) => {
  return useQuery({
    queryKey: ['previsao-clima', dias, coordenadas],
    queryFn: () => ClimaService.getPrevisao(dias, coordenadas),
    staleTime: 30 * 60 * 1000, // 30 minutos
    refetchInterval: 60 * 60 * 1000, // Refetch a cada hora
  });
};

export const useAlertas = () => {
  return useQuery({
    queryKey: ['alertas-clima'],
    queryFn: ClimaService.getAlertas,
    staleTime: 10 * 60 * 1000, // 10 minutos
    refetchInterval: 15 * 60 * 1000, // Refetch a cada 15 minutos
  });
};

export const useAlertasClimaticos = () => {
  return useQuery({
    queryKey: ['alertas-climaticos'],
    queryFn: ClimaService.getAlertas,
    staleTime: 10 * 60 * 1000, // 10 minutos
    refetchInterval: 15 * 60 * 1000, // Refetch a cada 15 minutos
  });
};

// Hooks de Irrigação
export const useSistemasIrrigacao = (talhao_id?: string) => {
  return useQuery({
    queryKey: ['sistemas-irrigacao', talhao_id],
    queryFn: () => IrrigacaoService.listSistemas(talhao_id),
    staleTime: 5 * 60 * 1000,
  });
};

export const useRecomendacoesIrrigacao = () => {
  return useQuery({
    queryKey: ['recomendacoes-irrigacao'],
    queryFn: IrrigacaoService.getRecomendacoes,
    staleTime: 10 * 60 * 1000,
  });
};

export const useIrrigacaoStats = () => {
  return useQuery({
    queryKey: ['irrigacao-stats'],
    queryFn: IrrigacaoService.getStats,
    staleTime: 5 * 60 * 1000,
  });
};
