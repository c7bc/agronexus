// Tipos baseados na API AgroNexus

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  plan: 'Gratuito' | 'Premium' | 'Enterprise';
  plan_expires_at?: string;
  payment_history?: Array<{
    id: string;
    amount: number;
    currency: string;
    date: string;
    status: string;
    plan: string;
  }>;
  farm_name?: string;
  farm_address?: string;
  farm_area?: number;
  farm_coordinates?: string;
  profile_image?: string;
  is_active: boolean;
  two_factor_enabled?: boolean;
  last_login?: string;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  token: string;
  refresh_token: string;
  user: User;
  expires_in: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string;
  plan?: 'Gratuito' | 'Premium' | 'Enterprise';
  farm_name?: string;
  farm_address?: string;
  farm_area?: number;
  farm_coordinates?: string;
}

export interface ConfiguracaoUsuario {
  id: string;
  user_id: string;
  preferencias_notificacao: {
    email: {
      alertas_clima: boolean;
      relatorios: boolean;
      tarefas: boolean;
      estoque: boolean;
      sistema: boolean;
    };
    sms: {
      alertas_clima: boolean;
      relatorios: boolean;
      tarefas: boolean;
      estoque: boolean;
      sistema: boolean;
    };
    push: {
      alertas_clima: boolean;
      relatorios: boolean;
      tarefas: boolean;
      estoque: boolean;
      sistema: boolean;
    };
  };
  idioma_interface: string;
  unidade_medida: 'metric' | 'imperial';
  timezone_usuario: string;
  created_at: string;
  updated_at: string;
  // Additional properties for configuracoes page compatibility
  timezone?: string;
  idioma?: string;
  moeda?: string;
  formato_data?: string;
  sincronizacao_automatica?: boolean;
  modo_offline?: boolean;
  tema?: string;
}

export interface Talhao {
  id: string;
  user_id: string;
  nome: string;
  cultura: string;
  variedade?: string;
  area: number;
  data_plantio?: string;
  data_colheita?: string;
  data_colheita_prevista?: string;
  status: 'Preparação' | 'Plantio' | 'Desenvolvimento' | 'Floração' | 'Frutificação' | 'Maturação' | 'Colheita' | 'Pousio';
  produtividade_esperada?: number;
  produtividade_real?: number;
  custo_hectare?: number;
  receita_esperada?: number;
  coordenadas?: string;
  observacoes?: string;
  tipo_solo?: string;
  ph_solo?: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ItemEstoque {
  id: string;
  user_id: string;
  nome: string;
  categoria: 'Sementes' | 'Fertilizantes' | 'Defensivos' | 'Ferramentas' | 'Equipamentos' | 'Combustível' | 'Medicamentos Veterinários' | 'Ração' | 'Materiais de Construção' | 'Outros';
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
  status?: 'Disponível' | 'Reservado' | 'Vencido' | 'Esgotado';
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface MovimentacaoEstoque {
  id: string;
  user_id: string;
  item_estoque_id: string;
  tipo: 'Entrada' | 'Saída';
  quantidade: number;
  preco_unitario?: number;
  data_movimentacao: string;
  responsavel?: string;
  talhao_id?: string;
  observacao?: string;
  created_at: string;
  updated_at: string;
}

export interface Tarefa {
  progresso: number;
  id: string;
  user_id: string;
  talhao_id?: string;
  titulo: string;
  descricao?: string;
  tipo: 'Plantio' | 'Irrigação' | 'Aplicação' | 'Colheita' | 'Manutenção' | 'Monitoramento' | 'Outros';
  status: 'Pendente' | 'Em Andamento' | 'Concluída' | 'Cancelada';
  prioridade: 'Baixa' | 'Média' | 'Alta' | 'Crítica';
  data_inicio: string;
  data_fim?: string;
  hora_inicio?: string;
  hora_fim?: string;
  responsavel?: string;
  custo_estimado?: number;
  custo_real?: number;
  observacoes?: string;
  created_at: string;
  updated_at: string;
  // Properties from TarefaService that might be missing or implicitly expected
  synced?: boolean;
  deleted?: boolean;
  data_conclusao?: string;
  motivo_cancelamento?: string;
  data_cancelamento?: string;
  data_inicio_real?: string;
  talhao?: { nome?: string }; // From calculateAlertasFromData
}

export interface DadosClima {
  id: string;
  user_id: string;
  data: string;
  temperatura?: number;          // Changed from temperatura_atual to match backend
  temperatura_atual?: number;
  temperatura_min?: number;
  temperatura_max?: number;
  umidade?: number;              // Added to match backend umidade
  umidade_relativa?: number;
  precipitacao?: number;
  velocidade_vento?: number;
  direcao_vento?: string;
  pressao?: number;              // Added to match backend pressao
  pressao_atmosferica?: number;
  indice_uv?: number;
  visibilidade?: number;
  condicao_tempo?: string;
  nebulosidade?: string;         // Added for clima page compatibility
  previsao_dias?: number;
  fonte_dados: string;
  fonte?: string;                // Added for frontend compatibility (alias for fonte_dados)
  coordenadas?: string;
  data_leitura?: string;         // Added to match backend
  data_coleta?: string;          // Added for clima page compatibility
  localizacao?: string;          // Added to match backend
  created_at: string;
  updated_at: string;
}

export interface PrevisaoClima {
  id?: string;
  data: string;
  condicao: string;
  condicao_tempo?: string;        // Added for agenda page compatibility
  temperatura_min: number;         // Updated property name
  temperatura_max: number;         // Updated property name
  temp_min?: number;              // Keep for backward compatibility
  temp_max?: number;              // Keep for backward compatibility
  probabilidade_chuva: number;
  precipitacao?: number;          // Added for clima page compatibility
  velocidade_vento?: number;      // Added for clima page compatibility
  umidade?: number;
  vento_velocidade?: number;
  vento_direcao?: string;
  descricao?: string;
}

export interface EstatsIrrigacao {
  sistemas_programados: number;
  sistemas_pausados: number;
  sistemas_ativos?: number;
  volume_total_hoje: number;
  volume_hoje?: number;           // Added alias for clima page compatibility
  volume_ontem?: number;          // Added for clima page compatibility
  volume_semana?: number;         // Added for clima page compatibility
  volume_mes?: number;            // Added for clima page compatibility
  volume_total_mes?: number;
  volume_total_ano?: number;
  economia_agua?: number;
  eficiencia_media?: number;
  umidade_media?: number;         // Added for clima page compatibility
  umidade_minima?: number;        // Added for clima page compatibility
  umidade_maxima?: number;        // Added for clima page compatibility
  custo_operacional?: number;     // Added for clima page compatibility
  area_irrigada?: number;         // Added for clima page compatibility
}

export interface AlertaClimatico {
  id: string;
  tipo: string;
  severidade: 'Baixa' | 'Média' | 'Alta' | 'Crítica';
  titulo: string;
  descricao: string;
  data_inicio: string;
  data_alerta?: string;            // Added for component usage
  data_fim?: string;
  ativo: boolean;
  coordenadas?: string;
  recomendacao?: string;           // Added for component usage
  recomendacoes?: string[];
  talhao_nome?: string;            // Added for clima page compatibility
  created_at: string;
}

export interface SistemaIrrigacao {
  id: string;
  user_id: string;
  talhao_id: string;
  talhao_nome?: string;            // Added for clima page compatibility
  nome: string;
  tipo: 'Aspersão' | 'Gotejamento' | 'Pivô Central' | 'Microaspersão' | 'Sulcos' | 'Outros';
  status: 'Ativo' | 'Inativo' | 'Manutenção' | 'Programado' | 'Pausado';
  vazao_lh?: number;
  pressao_bar?: number;
  ultima_manutencao?: string;
  proxima_manutencao?: string;
  // Added properties to match backend response
  umidade_solo_atual?: number;
  ultima_irrigacao?: string;
  proxima_irrigacao?: string;
  volume_aplicado?: number;
  recomendacao?: string;
  observacoes?: string;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegistroIrrigacao {
  id: string;
  user_id: string;
  sistema_irrigacao_id: string;
  data_irrigacao: string;
  duracao_horas?: number;
  volume_agua_mm?: number;
  umidade_solo_antes?: number;
  umidade_solo_depois?: number;
  responsavel?: string;
  observacoes?: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export interface ApiError {
  error: string;
  message?: string;
  details?: unknown;
  status?: number;
  offline?: boolean;
}

// Auth Service Related Types
export interface UpdateProfileRequest {
  name?: string;
  phone?: string;
  farm_name?: string;
  farm_address?: string;
  farm_area?: number;
  farm_coordinates?: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}