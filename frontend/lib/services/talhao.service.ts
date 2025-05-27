import { apiClient } from '../api-client';
import { Talhao, PaginatedResponse } from '../types';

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

export interface UpdateTalhaoRequest extends Partial<CreateTalhaoRequest> {}

export interface TalhaoFilters {
  page?: number;
  limit?: number;
  cultura?: string;
  status?: string;
  search?: string;
}

export interface TalhaoStats {
  total_talhoes: number;
  area_total: string;
  culturas_ativas: number;
  proximas_colheitas: number;
}

export class TalhaoService {
  // Listar talhões com filtros e paginação
  static async list(filters: TalhaoFilters = {}): Promise<PaginatedResponse<Talhao>> {
    const params = new URLSearchParams();
    
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.cultura) params.append('cultura', filters.cultura);
    if (filters.status) params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);

    const url = `/talhoes${params.toString() ? `?${params.toString()}` : ''}`;
    return apiClient.get<PaginatedResponse<Talhao>>(url);
  }

  // Obter talhão por ID
  static async getById(id: string): Promise<Talhao> {
    return apiClient.get<Talhao>(`/talhoes/${id}`);
  }

  // Criar novo talhão
  static async create(data: CreateTalhaoRequest): Promise<Talhao> {
    return apiClient.post<Talhao>('/talhoes', data);
  }

  // Atualizar talhão
  static async update(id: string, data: UpdateTalhaoRequest): Promise<Talhao> {
    return apiClient.put<Talhao>(`/talhoes/${id}`, data);
  }

  // Deletar talhão
  static async delete(id: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/talhoes/${id}`);
  }

  // Obter estatísticas dos talhões
  static async getStats(): Promise<TalhaoStats> {
    return apiClient.get<TalhaoStats>('/talhoes/stats');
  }

  // Atualizar status do talhão
  static async updateStatus(id: string, status: string): Promise<Talhao> {
    return apiClient.patch<Talhao>(`/talhoes/${id}/status`, { status });
  }

  // Registrar colheita
  static async registrarColheita(
    id: string, 
    data: {
      data_colheita: string;
      produtividade_real: number;
      observacoes?: string;
    }
  ): Promise<Talhao> {
    return apiClient.post<Talhao>(`/talhoes/${id}/colheita`, data);
  }

  // Obter histórico de produtividade
  static async getHistoricoProducao(id: string): Promise<any[]> {
    return apiClient.get<any[]>(`/talhoes/${id}/historico-producao`);
  }

  // Calcular estimativas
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
    return apiClient.post(`/talhoes/${id}/calcular-estimativas`, data);
  }
}

export default TalhaoService;
