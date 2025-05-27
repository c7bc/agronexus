import { apiClient } from '../api-client';
import { Tarefa, PaginatedResponse } from '../types';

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

export interface UpdateTarefaRequest extends Partial<CreateTarefaRequest> {}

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
}

export interface AlertaTarefa {
  id: string;
  tarefa_id: string;
  titulo: string;
  tipo: 'vencimento_proximo' | 'vencida' | 'alta_prioridade';
  data_vencimento: string;
  horas_restantes?: number;
  severidade: 'baixa' | 'media' | 'alta' | 'critica';
  talhao_nome?: string;
}

export class TarefaService {
  // Listar tarefas
  static async list(filters: TarefaFilters = {}): Promise<PaginatedResponse<Tarefa>> {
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

    const url = `/tarefas${params.toString() ? `?${params.toString()}` : ''}`;
    return apiClient.get<PaginatedResponse<Tarefa>>(url);
  }

  // Obter tarefa por ID
  static async getById(id: string): Promise<Tarefa> {
    return apiClient.get<Tarefa>(`/tarefas/${id}`);
  }

  // Criar nova tarefa
  static async create(data: CreateTarefaRequest): Promise<Tarefa> {
    return apiClient.post<Tarefa>('/tarefas', data);
  }

  // Atualizar tarefa
  static async update(id: string, data: UpdateTarefaRequest): Promise<Tarefa> {
    return apiClient.put<Tarefa>(`/tarefas/${id}`, data);
  }

  // Deletar tarefa
  static async delete(id: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/tarefas/${id}`);
  }

  // Obter estatísticas das tarefas
  static async getStats(): Promise<TarefaStats> {
    return apiClient.get<TarefaStats>('/tarefas/stats');
  }

  // Atualizar status da tarefa
  static async updateStatus(
    id: string, 
    status: string,
    observacao?: string
  ): Promise<Tarefa> {
    return apiClient.patch<Tarefa>(`/tarefas/${id}/status`, { 
      status, 
      observacao 
    });
  }

  // Iniciar tarefa
  static async iniciar(id: string, observacao?: string): Promise<Tarefa> {
    return apiClient.post<Tarefa>(`/tarefas/${id}/iniciar`, { observacao });
  }

  // Concluir tarefa
  static async concluir(
    id: string,
    data: {
      custo_real?: number;
      observacoes?: string;
      data_conclusao?: string;
    }
  ): Promise<Tarefa> {
    return apiClient.post<Tarefa>(`/tarefas/${id}/concluir`, data);
  }

  // Cancelar tarefa
  static async cancelar(id: string, motivo: string): Promise<Tarefa> {
    return apiClient.post<Tarefa>(`/tarefas/${id}/cancelar`, { motivo });
  }

  // Obter alertas de tarefas
  static async getAlertas(): Promise<AlertaTarefa[]> {
    return apiClient.get<AlertaTarefa[]>('/tarefas/alertas');
  }

  // Obter tarefas por data (para calendar)
  static async getTarefasPorData(
    data_inicio: string, 
    data_fim: string
  ): Promise<Tarefa[]> {
    const params = new URLSearchParams();
    params.append('data_inicio', data_inicio);
    params.append('data_fim', data_fim);
    
    return apiClient.get<Tarefa[]>(`/tarefas/calendario?${params.toString()}`);
  }

  // Duplicar tarefa
  static async duplicar(
    id: string,
    data: {
      nova_data_inicio: string;
      nova_data_fim?: string;
      talhao_id?: string;
    }
  ): Promise<Tarefa> {
    return apiClient.post<Tarefa>(`/tarefas/${id}/duplicar`, data);
  }

  // Obter templates de tarefas
  static async getTemplates(): Promise<Array<{
    id: string;
    nome: string;
    tipo: string;
    descricao: string;
    duracao_estimada: number;
    custo_estimado?: number;
  }>> {
    return apiClient.get('/tarefas/templates');
  }

  // Criar tarefa a partir de template
  static async criarDeTemplate(
    template_id: string,
    data: {
      talhao_id?: string;
      data_inicio: string;
      responsavel?: string;
    }
  ): Promise<Tarefa> {
    return apiClient.post<Tarefa>(`/tarefas/templates/${template_id}/criar`, data);
  }

  // Gerar relatório de produtividade
  static async getRelatorioProducao(
    filtros: {
      data_inicio: string;
      data_fim: string;
      responsavel?: string;
      tipo?: string;
    }
  ): Promise<{
    total_tarefas: number;
    tarefas_concluidas: number;
    taxa_conclusao: number;
    tempo_medio_conclusao: number;
    custo_total: number;
    detalhes_por_tipo: Array<{
      tipo: string;
      total: number;
      concluidas: number;
      taxa_conclusao: number;
    }>;
  }> {
    const params = new URLSearchParams();
    params.append('data_inicio', filtros.data_inicio);
    params.append('data_fim', filtros.data_fim);
    if (filtros.responsavel) params.append('responsavel', filtros.responsavel);
    if (filtros.tipo) params.append('tipo', filtros.tipo);

    return apiClient.get(`/tarefas/relatorio-producao?${params.toString()}`);
  }
}

export default TarefaService;
