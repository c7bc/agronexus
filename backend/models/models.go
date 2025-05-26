package models

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// BaseModel with common fields for all models
type BaseModel struct {
	ID        uuid.UUID      `json:"id" gorm:"type:uuid;default:gen_random_uuid();primaryKey"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `json:"-" gorm:"index"`
}

// User represents the user entity
type User struct {
	BaseModel
	Name            string          `json:"name" gorm:"not null"`
	Email           string          `json:"email" gorm:"unique;not null"`
	Password        string          `json:"-" gorm:"not null"`
	Phone           string          `json:"phone"`
	Plan            string          `json:"plan" gorm:"default:'Gratuito'"` // Gratuito, Premium, Enterprise
	FarmName        string          `json:"farm_name"`
	FarmAddress     string          `json:"farm_address"`
	FarmArea        decimal.Decimal `json:"farm_area" gorm:"type:decimal(12,2)"`
	FarmCoordinates string          `json:"farm_coordinates"`
	ProfileImage    string          `json:"profile_image"`
	IsActive        bool            `json:"is_active" gorm:"default:true"`
	LastLogin       *time.Time      `json:"last_login"`
	LastLoginIP     string          `json:"-"`
	FailedAttempts  int             `json:"-" gorm:"default:0"`
	LastFailedLogin *time.Time      `json:"-"`
	LockedUntil     *time.Time      `json:"-"`

	// Relationships
	Talhoes      []Talhao      `json:"talhoes,omitempty" gorm:"foreignKey:UserID"`
	EstoqueItens []EstoqueItem `json:"estoque_itens,omitempty" gorm:"foreignKey:UserID"`
	Tarefas      []Tarefa      `json:"tarefas,omitempty" gorm:"foreignKey:UserID"`
	Relatorios   []Relatorio   `json:"relatorios,omitempty" gorm:"foreignKey:UserID"`
	// Configuracao ConfiguracaoUsuario `json:"configuracao,omitempty" gorm:"foreignKey:UserID;references:ID"` // Se quiser preload direto
}

// Talhao represents a farm plot/field
type Talhao struct {
	BaseModel
	UserID            uuid.UUID       `json:"user_id" gorm:"not null"`
	Nome              string          `json:"nome" gorm:"not null"`
	Cultura           string          `json:"cultura" gorm:"not null"`
	Variedade         string          `json:"variedade"`
	Area              decimal.Decimal `json:"area" gorm:"type:decimal(12,2);not null"`
	DataPlantio       *time.Time      `json:"data_plantio"`
	DataColheita      *time.Time      `json:"data_colheita"`
	DataColheitaPrev  *time.Time      `json:"data_colheita_prevista"`
	Status            string          `json:"status" gorm:"default:'Preparação'"` // Preparação, Plantio, Desenvolvimento, Floração, Colheita, Pousio
	ProdutividadeEsp  decimal.Decimal `json:"produtividade_esperada" gorm:"type:decimal(8,2)"`
	ProdutividadeReal decimal.Decimal `json:"produtividade_real" gorm:"type:decimal(8,2)"`
	CustoHectare      decimal.Decimal `json:"custo_hectare" gorm:"type:decimal(10,2)"`
	ReceitaEsperada   decimal.Decimal `json:"receita_esperada" gorm:"type:decimal(12,2)"`
	Coordenadas       string          `json:"coordenadas"`
	Observacoes       string          `json:"observacoes"`
	TipoSolo          string          `json:"tipo_solo"`
	PHSolo            decimal.Decimal `json:"ph_solo" gorm:"type:decimal(3,1)"`
	Ativo             bool            `json:"ativo" gorm:"default:true"`

	// Relationships
	User              User               `json:"user,omitempty" gorm:"foreignKey:UserID"`
	SistemasIrrigacao []SistemaIrrigacao `json:"sistemas_irrigacao,omitempty" gorm:"foreignKey:TalhaoID"`
	Movimentacoes     []Movimentacao     `json:"movimentacoes,omitempty" gorm:"foreignKey:TalhaoID"`
	Tarefas           []Tarefa           `json:"tarefas,omitempty" gorm:"foreignKey:TalhaoID"`
}

// EstoqueItem represents inventory items
type EstoqueItem struct {
	BaseModel
	UserID        uuid.UUID       `json:"user_id" gorm:"not null"`
	Nome          string          `json:"nome" gorm:"not null"`
	Categoria     string          `json:"categoria" gorm:"not null"` // Sementes, Fertilizantes, Defensivos, Equipamentos, Combustível
	Subcategoria  string          `json:"subcategoria"`
	Quantidade    decimal.Decimal `json:"quantidade" gorm:"type:decimal(12,3);not null"`
	QuantidadeMin decimal.Decimal `json:"quantidade_minima" gorm:"type:decimal(12,3)"`
	QuantidadeMax decimal.Decimal `json:"quantidade_maxima" gorm:"type:decimal(12,3)"`
	Unidade       string          `json:"unidade" gorm:"not null"`
	PrecoUnitario decimal.Decimal `json:"preco_unitario" gorm:"type:decimal(10,2)"`
	PrecoTotal    decimal.Decimal `json:"preco_total" gorm:"type:decimal(12,2)"`
	Fornecedor    string          `json:"fornecedor"`
	NumeroLote    string          `json:"numero_lote"`
	DataValidade  *time.Time      `json:"data_validade"`
	DataCompra    *time.Time      `json:"data_compra"`
	Localizacao   string          `json:"localizacao"`
	CodigoBarras  string          `json:"codigo_barras"`
	NotaFiscal    string          `json:"nota_fiscal"`
	Status        string          `json:"status" gorm:"default:'Disponível'"` // Disponível, Reservado, Vencido, Esgotado

	// Relationships
	User          User           `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Movimentacoes []Movimentacao `json:"movimentacoes,omitempty" gorm:"foreignKey:EstoqueItemID"`
}

// Movimentacao represents stock movements
type Movimentacao struct {
	BaseModel
	UserID        uuid.UUID       `json:"user_id" gorm:"not null"`
	EstoqueItemID *uuid.UUID      `json:"estoque_item_id"`
	TalhaoID      *uuid.UUID      `json:"talhao_id"`
	Tipo          string          `json:"tipo" gorm:"not null"` // Entrada, Saída, Transferência, Ajuste, Perda
	Quantidade    decimal.Decimal `json:"quantidade" gorm:"type:decimal(12,3);not null"`
	PrecoUnitario decimal.Decimal `json:"preco_unitario" gorm:"type:decimal(10,2)"`
	ValorTotal    decimal.Decimal `json:"valor_total" gorm:"type:decimal(12,2)"`
	DataMovimento time.Time       `json:"data_movimento" gorm:"not null"`
	Responsavel   string          `json:"responsavel" gorm:"not null"`
	Observacao    string          `json:"observacao"`
	TipoDocumento string          `json:"tipo_documento"` // NotaFiscal, Recibo, Transferência
	NumeroDoc     string          `json:"numero_documento"`

	// Relationships
	User        User         `json:"user,omitempty" gorm:"foreignKey:UserID"`
	EstoqueItem *EstoqueItem `json:"estoque_item,omitempty" gorm:"foreignKey:EstoqueItemID"`
	Talhao      *Talhao      `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// Tarefa represents agricultural tasks
type Tarefa struct {
	BaseModel
	UserID        uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID      *uuid.UUID      `json:"talhao_id"`
	EstoqueItemID *uuid.UUID      `json:"estoque_item_id"`
	Titulo        string          `json:"titulo" gorm:"not null"`
	Descricao     string          `json:"descricao"`
	DataInicio    time.Time       `json:"data_inicio" gorm:"not null"`
	DataFim       *time.Time      `json:"data_fim"`
	DataPrevista  *time.Time      `json:"data_prevista"` // Renomeado de DataConclusaoPrev
	Hora          string          `json:"hora"`
	Status        string          `json:"status" gorm:"default:'Pendente'"`  // Pendente, Agendado, Em Andamento, Concluído, Cancelado
	Prioridade    string          `json:"prioridade" gorm:"default:'Média'"` // Baixa, Média, Alta, Crítica
	Categoria     string          `json:"categoria"`                         // Plantio, Irrigação, Aplicação, Colheita, Monitoramento, Manutenção, Fertilização, Pulverização
	Tipo          string          `json:"tipo"`
	Responsavel   string          `json:"responsavel" gorm:"not null"`
	Equipamento   string          `json:"equipamento"`
	QuantidadeApl decimal.Decimal `json:"quantidade_aplicada" gorm:"type:decimal(10,3)"`
	UnidadeApl    string          `json:"unidade_aplicada"`
	AreaAplicada  decimal.Decimal `json:"area_aplicada" gorm:"type:decimal(10,2)"`
	CustoEstimado decimal.Decimal `json:"custo_estimado" gorm:"type:decimal(10,2)"`
	CustoReal     decimal.Decimal `json:"custo_real" gorm:"type:decimal(10,2)"`
	TempoEstimado int             `json:"tempo_estimado"` // em minutos
	TempoReal     int             `json:"tempo_real"`     // em minutos
	Resultado     string          `json:"resultado"`
	Observacoes   string          `json:"observacoes"`

	// Relationships
	User        User         `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao      *Talhao      `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
	EstoqueItem *EstoqueItem `json:"estoque_item,omitempty" gorm:"foreignKey:EstoqueItemID"`
}

// SistemaIrrigacao represents irrigation systems
type SistemaIrrigacao struct {
	BaseModel
	UserID            uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID          uuid.UUID       `json:"talhao_id" gorm:"not null"`
	Nome              string          `json:"nome" gorm:"not null"`
	Tipo              string          `json:"tipo" gorm:"not null"`                      // Gotejamento, Aspersão, Pivô Central, Sulcos
	Status            string          `json:"status" gorm:"default:'Inativo'"`           // Ativo, Inativo, Programado, Pausado, Manutenção
	CapacidadeHora    decimal.Decimal `json:"capacidade_hora" gorm:"type:decimal(8,2)"`  // L/h
	ConsumoEnergia    decimal.Decimal `json:"consumo_energia" gorm:"type:decimal(8,2)"`  // kWh
	PressaoOperacao   decimal.Decimal `json:"pressao_operacao" gorm:"type:decimal(6,2)"` // bar
	VazaoNominal      decimal.Decimal `json:"vazao_nominal" gorm:"type:decimal(8,2)"`    // L/min
	UltimaIrrigacao   *time.Time      `json:"ultima_irrigacao"`
	ProximaIrrigacao  *time.Time      `json:"proxima_irrigacao"`
	VolumeAplicado    decimal.Decimal `json:"volume_aplicado" gorm:"type:decimal(10,2)"`
	TempoOperacao     int             `json:"tempo_operacao"` // em minutos
	UmidadeAlvo       decimal.Decimal `json:"umidade_alvo" gorm:"type:decimal(5,2)"`
	UmidadeAtual      decimal.Decimal `json:"umidade_atual" gorm:"type:decimal(5,2)"`
	SetorIrrigacao    string          `json:"setor_irrigacao"`
	AutomaticoEnabled bool            `json:"automatico_enabled" gorm:"default:false"`
	ConfigHorarios    string          `json:"config_horarios"` // JSON com horários programados

	// Relationships
	User   User   `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// DadosClimaticos represents weather data
type DadosClimaticos struct {
	BaseModel
	UserID             uuid.UUID       `json:"user_id" gorm:"not null"`
	DataColeta         time.Time       `json:"data_coleta" gorm:"not null"`
	Temperatura        decimal.Decimal `json:"temperatura" gorm:"type:decimal(5,2)"`
	TemperaturaMin     decimal.Decimal `json:"temperatura_min" gorm:"type:decimal(5,2)"`
	TemperaturaMax     decimal.Decimal `json:"temperatura_max" gorm:"type:decimal(5,2)"`
	Umidade            decimal.Decimal `json:"umidade" gorm:"type:decimal(5,2)"`
	Precipitacao       decimal.Decimal `json:"precipitacao" gorm:"type:decimal(6,2)"` // mm
	VelocidadeVento    decimal.Decimal `json:"velocidade_vento" gorm:"type:decimal(5,2)"`
	DirecaoVento       string          `json:"direcao_vento"`
	PressaoAtmosferica decimal.Decimal `json:"pressao_atmosferica" gorm:"type:decimal(6,2)"`
	IndiceUV           decimal.Decimal `json:"indice_uv" gorm:"type:decimal(4,2)"`
	Visibilidade       decimal.Decimal `json:"visibilidade" gorm:"type:decimal(6,2)"` // km
	Nebulosidade       decimal.Decimal `json:"nebulosidade" gorm:"type:decimal(5,2)"` // %
	Fonte              string          `json:"fonte"`                                 // API, Estação Meteorológica
	Localizacao        string          `json:"localizacao"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// AlertaClimatico represents weather alerts
type AlertaClimatico struct {
	BaseModel
	UserID       uuid.UUID  `json:"user_id" gorm:"not null"`
	Tipo         string     `json:"tipo" gorm:"not null"` // Chuva Forte, Geada, Vento Forte, Seca, Onda de Calor
	Severidade   string     `json:"severidade" gorm:"not null"`
	Titulo       string     `json:"titulo" gorm:"not null"`
	Descricao    string     `json:"descricao" gorm:"not null"`
	Recomendacao string     `json:"recomendacao"`
	DataInicio   time.Time  `json:"data_inicio" gorm:"not null"`
	DataFim      *time.Time `json:"data_fim"`
	Ativo        bool       `json:"ativo" gorm:"default:true"`
	Visualizado  bool       `json:"visualizado" gorm:"default:false"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// Relatorio represents generated reports
type Relatorio struct {
	BaseModel
	UserID         uuid.UUID       `json:"user_id" gorm:"not null"`
	Nome           string          `json:"nome" gorm:"not null"`
	Tipo           string          `json:"tipo" gorm:"not null"` // Geral, Produção, Estoque, Financeiro, Tarefas, Clima, Sustentabilidade
	Descricao      string          `json:"descricao"`
	Periodo        string          `json:"periodo"` // Mensal, Anual, Personalizado
	Formato        string          `json:"formato" gorm:"default:'JSON'"`
	PeriodoInicio  time.Time       `json:"periodo_inicio"`
	PeriodoFim     time.Time       `json:"periodo_fim"`
	Status         string          `json:"status" gorm:"default:'Pendente'"` // Pendente, Processando, Concluído, Falhou
	DataGeracao    time.Time       `json:"data_geracao"`
	CaminhoArquivo string          `json:"caminho_arquivo"`
	Parametros     string          `json:"parametros" gorm:"type:jsonb"`      // JSON com filtros e parâmetros
	ConteudoGerado json.RawMessage `json:"conteudo_gerado" gorm:"type:jsonb"` // Conteúdo em JSON
	Automatico     bool            `json:"automatico" gorm:"default:false"`
	Frequencia     string          `json:"frequencia"` // Diaria, Semanal, Mensal (se automatico)

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// PreferenciasCanalNotificacao define as preferências para um canal específico (email, sms, push)
type PreferenciasCanalNotificacao struct {
	AlertasClima bool `json:"alertas_clima" gorm:"default:true"`
	Relatorios   bool `json:"relatorios" gorm:"default:true"`
	Tarefas      bool `json:"tarefas" gorm:"default:true"`
	Estoque      bool `json:"estoque" gorm:"default:true"`
	Sistema      bool `json:"sistema" gorm:"default:true"`
}

// PreferenciasNotificacao agrupa as preferências por canal
type PreferenciasNotificacao struct {
	Email PreferenciasCanalNotificacao `json:"email" gorm:"type:jsonb"`
	SMS   PreferenciasCanalNotificacao `json:"sms" gorm:"type:jsonb"`
	Push  PreferenciasCanalNotificacao `json:"push" gorm:"type:jsonb"`
}

// ConfiguracaoUsuario represents user settings
type ConfiguracaoUsuario struct {
	BaseModel
	UserID            uuid.UUID               `json:"user_id" gorm:"not null;unique"`
	PreferenciasNotif PreferenciasNotificacao `json:"preferencias_notificacao" gorm:"type:jsonb"`
	IdiomaInterface   string                  `json:"idioma_interface" gorm:"default:'pt-BR'"`
	UnidadeMedida     string                  `json:"unidade_medida" gorm:"default:'metric'"` // metric, imperial
	TimezoneUsuario   string                  `json:"timezone_usuario" gorm:"default:'America/Sao_Paulo'"`
}

// KPI represents Key Performance Indicators
type KPI struct {
	BaseModel
	UserID     uuid.UUID       `json:"user_id" gorm:"not null"`
	Nome       string          `json:"nome" gorm:"not null"`
	Categoria  string          `json:"categoria" gorm:"not null"`
	Valor      decimal.Decimal `json:"valor" gorm:"type:decimal(12,2);not null"`
	Unidade    string          `json:"unidade" gorm:"not null"`
	Meta       decimal.Decimal `json:"meta" gorm:"type:decimal(12,2)"`
	Variacao   decimal.Decimal `json:"variacao" gorm:"type:decimal(5,2)"` // Variação percentual em relação ao período anterior ou meta
	Periodo    string          `json:"periodo"`                           // Mensal, Anual, Safra
	DataInicio time.Time       `json:"data_inicio"`
	DataFim    time.Time       `json:"data_fim"`
	Descricao  string          `json:"descricao"`
	Tendencia  string          `json:"tendencia"` // Crescente, Decrescente, Estável

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// FinanceiroTransacao represents financial transactions
type FinanceiroTransacao struct {
	BaseModel
	UserID         uuid.UUID       `json:"user_id" gorm:"not null"`
	Tipo           string          `json:"tipo" gorm:"not null"` // Receita, Despesa
	Descricao      string          `json:"descricao" gorm:"not null"`
	Valor          decimal.Decimal `json:"valor" gorm:"type:decimal(12,2);not null"`
	Categoria      string          `json:"categoria"` // Venda, Insumos, Mão de Obra, Manutenção
	DataTransacao  time.Time       `json:"data_transacao" gorm:"not null"`
	DataVencimento time.Time       `json:"data_vencimento"`
	Status         string          `json:"status" gorm:"default:'Pendente'"` // Pendente, Pago, Cancelado, Vencido
	MetodoPgto     string          `json:"metodo_pagamento"`
	NotaFiscal     string          `json:"nota_fiscal"`
	Observacoes    string          `json:"observacoes"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// SensorData represents IoT sensor data
type SensorData struct {
	BaseModel
	UserID    uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID  *uuid.UUID      `json:"talhao_id"`
	SensorID  string          `json:"sensor_id" gorm:"not null"`
	TipoDados string          `json:"tipo_dados" gorm:"not null"` // UmidadeSolo, TemperaturaSolo, NivelAgua, etc.
	Valor     decimal.Decimal `json:"valor" gorm:"type:decimal(10,2);not null"`
	Unidade   string          `json:"unidade" gorm:"not null"`
	Timestamp time.Time       `json:"timestamp" gorm:"not null"`

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// Notificacao represents system notifications
type Notificacao struct {
	BaseModel
	UserID     uuid.UUID  `json:"user_id" gorm:"not null"`
	Tipo       string     `json:"tipo" gorm:"not null"` // AlertaClima, EstoqueBaixo, TarefaAtrasada, Sistema
	Titulo     string     `json:"titulo" gorm:"not null"`
	Mensagem   string     `json:"mensagem" gorm:"not null"`
	Prioridade string     `json:"prioridade" gorm:"default:'media'"` // baixa, media, alta, critica
	Categoria  string     `json:"categoria"`                         // clima, estoque, tarefa, financeiro, sistema
	Lida       bool       `json:"lida" gorm:"default:false"`
	DataLida   *time.Time `json:"data_lida"`
	Link       string     `json:"link"`      // Link para a entidade relacionada (tarefa, item de estoque, etc.)
	Metadados  string     `json:"metadados"` // JSON com dados adicionais

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// Orcamento represents budget management
type Orcamento struct {
	BaseModel
	UserID      uuid.UUID       `json:"user_id" gorm:"not null"`
	Nome        string          `json:"nome" gorm:"not null"`
	Descricao   string          `json:"descricao"`
	Categoria   string          `json:"categoria"` // Ex: Custeio Safra Soja 2024, Investimento Maquinário
	Periodo     string          `json:"periodo"`   // Ex: Safra 2024, Anual 2024, Mensal Jul/2024
	DataInicio  time.Time       `json:"data_inicio"`
	DataFim     time.Time       `json:"data_fim"`
	ValorLimite decimal.Decimal `json:"valor_limite" gorm:"type:decimal(14,2);not null"`
	ValorGasto  decimal.Decimal `json:"valor_gasto" gorm:"type:decimal(14,2);default:0"`
	Status      string          `json:"status" gorm:"default:'ativo'"` // ativo, concluido, cancelado
	Observacoes string          `json:"observacoes"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// ActivityLog represents user activity logs
type ActivityLog struct {
	ID           uuid.UUID  `json:"id" gorm:"type:uuid;default:gen_random_uuid();primaryKey"`
	UserID       uuid.UUID  `json:"user_id" gorm:"not null"`
	Action       string     `json:"action" gorm:"not null"` // CREATE, UPDATE, DELETE, LOGIN, LOGOUT, VIEW
	ResourceType string     `json:"resource_type"`          // talhao, estoque_item, tarefa, etc.
	ResourceID   *uuid.UUID `json:"resource_id"`
	Description  string     `json:"description"`
	IPAddress    string     `json:"ip_address"`
	UserAgent    string     `json:"user_agent"`
	CreatedAt    time.Time  `json:"created_at"`
}

// RefreshToken stores refresh tokens
type RefreshToken struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;default:gen_random_uuid();primaryKey"`
	UserID    uuid.UUID `json:"user_id" gorm:"not null"`
	Token     string    `json:"token" gorm:"unique;not null"`
	ExpiresAt time.Time `json:"expires_at" gorm:"not null"`
	CreatedAt time.Time `json:"created_at"`
}

// SyncChange for ElectricSQL (example, may need adjustment based on ElectricSQL's specific needs)
type SyncChange struct {
	ID           uuid.UUID `json:"id" gorm:"type:uuid;default:gen_random_uuid();primaryKey"`
	TableName    string    `json:"table_name" gorm:"not null"`
	RecordID     uuid.UUID `json:"record_id" gorm:"not null"` // ID of the record in the original table
	Operation    string    `json:"operation" gorm:"not null"` // INSERT, UPDATE, DELETE
	Data         string    `json:"data" gorm:"type:jsonb"`    // JSON representation of the (new) data
	PreviousData string    `json:"previous_data" gorm:"type:jsonb"`
	Timestamp    time.Time `json:"timestamp" gorm:"not null"`
	UserID       uuid.UUID `json:"user_id"` // User who made the change
	DeviceID     string    `json:"device_id"`
	Checksum     string    `json:"checksum"` // Checksum of the data for conflict detection
	Version      int64     `json:"version"`  // Version number for optimistic locking
	Applied      bool      `json:"applied" gorm:"default:false"`
	Resolved     bool      `json:"resolved" gorm:"default:false"` // If there was a conflict and it was resolved
	CreatedAt    time.Time `json:"created_at"`
}
