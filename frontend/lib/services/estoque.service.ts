import { apiClient } from '../api-client';
import { ItemEstoque, MovimentacaoEstoque, PaginatedResponse } from '../types';

export interface CreateItemEstoqueRequest {
  nome: string;
  categoria: string;
  quantidade: number;
  unidade: string;
  estoque_minimo: number;
  preco_unitario?: number;
  fornecedor?: string;
  lote?: string;
  data_validade?: string;
  localizacao?: string;
  observacoes?: string;
}

export interface UpdateItemEstoqueRequest extends Partial<CreateItemEstoqueRequest> {}

export interface EstoqueFilters {
  page?: number;
  limit?: number;
  categoria?: string;
  fornecedor?: string;
  status?: 'todos' | 'estoque_baixo' | 'vencendo' | 'vencidos';
  search?: string;
}

export interface CreateMovimentacaoRequest {
  item_estoque_id: string;
  tipo: 'Entrada' | 'Saída';
  quantidade: number;
  preco_unitario?: number;
  data_movimentacao: string;
  responsavel?: string;
  talhao_id?: string;
  observacao?: string;
}

export interface EstoqueStats {
  total_itens: number;
  valor_total_estoque: string;
  itens_estoque_baixo: number;
  itens_vencendo: number;
  movimentacoes_mes: number;
}

export interface AlertaEstoque {
  id: string;
  tipo: 'estoque_baixo' | 'vencimento_proximo' | 'vencido';
  item_nome: string;
  item_id: string;
  quantidade_atual: number;
  estoque_minimo?: number;
  data_validade?: string;
  dias_vencimento?: number;
  severidade: 'baixa' | 'media' | 'alta';
}

export class EstoqueService {
  // Listar itens do estoque
  static async list(filters: EstoqueFilters = {}): Promise<PaginatedResponse<ItemEstoque>> {
    const params = new URLSearchParams();
    
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.categoria) params.append('categoria', filters.categoria);
    if (filters.fornecedor) params.append('fornecedor', filters.fornecedor);
    if (filters.status) params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);

    const url = `/estoque${params.toString() ? `?${params.toString()}` : ''}`;
    return apiClient.get<PaginatedResponse<ItemEstoque>>(url);
  }

  // Obter item por ID
  static async getById(id: string): Promise<ItemEstoque> {
    return apiClient.get<ItemEstoque>(`/estoque/${id}`);
  }

  // Criar novo item
  static async create(data: CreateItemEstoqueRequest): Promise<ItemEstoque> {
    return apiClient.post<ItemEstoque>('/estoque', data);
  }

  // Atualizar item
  static async update(id: string, data: UpdateItemEstoqueRequest): Promise<ItemEstoque> {
    return apiClient.put<ItemEstoque>(`/estoque/${id}`, data);
  }

  // Deletar item
  static async delete(id: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/estoque/${id}`);
  }

  // Obter estatísticas do estoque
  static async getStats(): Promise<EstoqueStats> {
    return apiClient.get<EstoqueStats>('/estoque/stats');
  }

  // Listar movimentações
  static async getMovimentacoes(filters: {
    page?: number;
    limit?: number;
    item_id?: string;
    tipo?: string;
    data_inicio?: string;
    data_fim?: string;
  } = {}): Promise<PaginatedResponse<MovimentacaoEstoque>> {
    const params = new URLSearchParams();
    
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.item_id) params.append('item_id', filters.item_id);
    if (filters.tipo) params.append('tipo', filters.tipo);
    if (filters.data_inicio) params.append('data_inicio', filters.data_inicio);
    if (filters.data_fim) params.append('data_fim', filters.data_fim);

    const url = `/estoque/movimentacoes${params.toString() ? `?${params.toString()}` : ''}`;
    return apiClient.get<PaginatedResponse<MovimentacaoEstoque>>(url);
  }

  // Criar movimentação
  static async createMovimentacao(data: CreateMovimentacaoRequest): Promise<MovimentacaoEstoque> {
    return apiClient.post<MovimentacaoEstoque>('/estoque/movimentacoes', data);
  }

  // Obter alertas de estoque
  static async getAlertas(): Promise<AlertaEstoque[]> {
    return apiClient.get<AlertaEstoque[]>('/estoque/alertas');
  }

  // Ajustar estoque
  static async ajustarEstoque(
    id: string,
    data: {
      quantidade_ajuste: number;
      motivo: string;
      observacao?: string;
    }
  ): Promise<{ message: string; item: ItemEstoque }> {
    return apiClient.post(`/estoque/${id}/ajustar`, data);
  }

  // Importar itens em lote
  static async importarLote(file: File): Promise<{
    total_processados: number;
    importados: number;
    erros: Array<{ linha: number; erro: string }>;
  }> {
    return apiClient.uploadFile('/estoque/importar', file);
  }

  // Exportar relatório
  static async exportarRelatorio(formato: 'pdf' | 'excel', filtros?: EstoqueFilters): Promise<Blob> {
    const params = new URLSearchParams();
    params.append('formato', formato);
    
    if (filtros?.categoria) params.append('categoria', filtros.categoria);
    if (filtros?.fornecedor) params.append('fornecedor', filtros.fornecedor);
    if (filtros?.status) params.append('status', filtros.status);

    const response = await apiClient.get(`/estoque/exportar?${params.toString()}`, {
      responseType: 'blob',
    });
    
    return response as unknown as Blob;
  }
}

export default EstoqueService;
