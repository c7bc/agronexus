import { apiClient } from '../api-client';
import { 
  DadosClima, 
  SistemaIrrigacao, 
  RegistroIrrigacao, 
  PaginatedResponse,
  PrevisaoClima,
  AlertaClimatico,
  EstatsIrrigacao
} from '../types';

export interface CreateSistemaIrrigacaoRequest {
  talhao_id: string;
  nome: string;
  tipo: string;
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

export class ClimaService {
  // Obter dados climáticos atuais
  static async getDadosAtuais(coordenadas?: string): Promise<DadosClima> {
    const params = coordenadas ? `?coordenadas=${coordenadas}` : '';
    return apiClient.get<DadosClima>(`/clima/atual${params}`);
  }

  // Obter previsão do tempo
  static async getPrevisao(dias: number = 7, coordenadas?: string): Promise<PrevisaoClima[]> {
    const params = new URLSearchParams();
    params.append('dias', dias.toString());
    if (coordenadas) params.append('coordenadas', coordenadas);

    return apiClient.get<PrevisaoClima[]>(`/clima/previsao?${params.toString()}`);
  }

  // Obter histórico climático
  static async getHistorico(
    data_inicio: string,
    data_fim: string,
    coordenadas?: string
  ): Promise<DadosClima[]> {
    const params = new URLSearchParams();
    params.append('data_inicio', data_inicio);
    params.append('data_fim', data_fim);
    if (coordenadas) params.append('coordenadas', coordenadas);

    return apiClient.get<DadosClima[]>(`/clima/historico?${params.toString()}`);
  }

  // Obter alertas climáticos
  static async getAlertas(): Promise<AlertaClimatico[]> {
    return apiClient.get<AlertaClimatico[]>('/clima/alertas');
  }

  // Obter análise de impacto climático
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
    return apiClient.get(`/clima/analise-impacto/${talhao_id}?periodo=${periodo}`);
  }
}

export class IrrigacaoService {
  // Listar sistemas de irrigação
  static async listSistemas(talhao_id?: string): Promise<SistemaIrrigacao[]> {
    const params = talhao_id ? `?talhao_id=${talhao_id}` : '';
    return apiClient.get<SistemaIrrigacao[]>(`/irrigacao/sistemas${params}`);
  }

  // Obter sistema por ID
  static async getSistemaById(id: string): Promise<SistemaIrrigacao> {
    return apiClient.get<SistemaIrrigacao>(`/irrigacao/sistemas/${id}`);
  }

  // Criar sistema de irrigação
  static async createSistema(data: CreateSistemaIrrigacaoRequest): Promise<SistemaIrrigacao> {
    return apiClient.post<SistemaIrrigacao>('/irrigacao/sistemas', data);
  }

  // Atualizar sistema
  static async updateSistema(
    id: string, 
    data: UpdateSistemaIrrigacaoRequest
  ): Promise<SistemaIrrigacao> {
    return apiClient.put<SistemaIrrigacao>(`/irrigacao/sistemas/${id}`, data);
  }

  // Deletar sistema
  static async deleteSistema(id: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/irrigacao/sistemas/${id}`);
  }

  // Ativar/Desativar sistema
  static async toggleSistema(id: string, status: string): Promise<SistemaIrrigacao> {
    return apiClient.patch<SistemaIrrigacao>(`/irrigacao/sistemas/${id}/status`, { status });
  }

  // Listar registros de irrigação
  static async listRegistros(
    sistema_id?: string,
    filters: {
      page?: number;
      limit?: number;
      data_inicio?: string;
      data_fim?: string;
    } = {}
  ): Promise<PaginatedResponse<RegistroIrrigacao>> {
    const params = new URLSearchParams();
    
    if (sistema_id) params.append('sistema_id', sistema_id);
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.data_inicio) params.append('data_inicio', filters.data_inicio);
    if (filters.data_fim) params.append('data_fim', filters.data_fim);

    const url = `/irrigacao/registros${params.toString() ? `?${params.toString()}` : ''}`;
    return apiClient.get<PaginatedResponse<RegistroIrrigacao>>(url);
  }

  // Criar registro de irrigação
  static async createRegistro(data: CreateRegistroIrrigacaoRequest): Promise<RegistroIrrigacao> {
    return apiClient.post<RegistroIrrigacao>('/irrigacao/registros', data);
  }

  // Obter recomendações de irrigação
  static async getRecomendacoes(): Promise<RecomendacaoIrrigacao[]> {
    return apiClient.get<RecomendacaoIrrigacao[]>('/irrigacao/recomendacoes');
  }

  // Obter estatísticas de irrigação
  static async getStats(): Promise<EstatsIrrigacao> {
    return apiClient.get<EstatsIrrigacao>('/irrigacao/stats');
  }

  // Calcular necessidade de água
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
    return apiClient.post(`/irrigacao/calcular-necessidade/${talhao_id}`, data);
  }

  // Programar irrigação automática
  static async programarIrrigacao(
    sistema_id: string,
    data: {
      data_inicio: string;
      hora_inicio: string;
      duracao_horas: number;
      volume_mm?: number;
      repeticao?: 'diaria' | 'semanal' | 'quinzenal' | 'mensal';
      condicoes_tempo?: boolean; // true = cancelar se chover
    }
  ): Promise<{ message: string; programacao_id: string }> {
    return apiClient.post(`/irrigacao/sistemas/${sistema_id}/programar`, data);
  }

  // Cancelar programação
  static async cancelarProgramacao(programacao_id: string): Promise<{ message: string }> {
    return apiClient.delete(`/irrigacao/programacoes/${programacao_id}`);
  }

  // Obter relatório de eficiência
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
    const params = new URLSearchParams();
    params.append('periodo', periodo);
    if (sistema_id) params.append('sistema_id', sistema_id);

    return apiClient.get(`/irrigacao/relatorio-eficiencia?${params.toString()}`);
  }
}

export default IrrigacaoService;
