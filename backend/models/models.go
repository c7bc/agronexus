package models

import (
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
	DataPrevista  *time.Time      `json:"data_prevista"`
	Hora          string          `json:"hora"`
	Status        string          `json:"status" gorm:"default:'Pendente'"`  // Pendente, Agendado, Em Andamento, Concluído, Cancelado
	Prioridade    string          `json:"prioridade" gorm:"default:'Média'"` // Baixa, Média, Alta, Crítica
	Categoria     string          `json:"categoria"`                         // Plantio, Irrigação, Aplicação, Colheita, Monitoramento, Manutenção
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
	Precipitacao       decimal.Decimal `json:"precipitacao" gorm:"type:decimal(6,2)"`
	VelocidadeVento    decimal.Decimal `json:"velocidade_vento" gorm:"type:decimal(5,2)"`
	DirecaoVento       string          `json:"direcao_vento"`
	PressaoAtmosferica decimal.Decimal `json:"pressao_atmosferica" gorm:"type:decimal(7,2)"`
	IndiceUV           decimal.Decimal `json:"indice_uv" gorm:"type:decimal(4,2)"`
	Visibilidade       decimal.Decimal `json:"visibilidade" gorm:"type:decimal(6,2)"`
	Nebulosidade       decimal.Decimal `json:"nebulosidade" gorm:"type:decimal(5,2)"`
	PontoOrvalho       decimal.Decimal `json:"ponto_orvalho" gorm:"type:decimal(5,2)"`
	Fonte              string          `json:"fonte" gorm:"default:'API'"` // API, Sensor, Manual
	Localizacao        string          `json:"localizacao"`
	Estacao            string          `json:"estacao"` // Estação meteorológica

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// AlertaClimatico represents weather alerts
type AlertaClimatico struct {
	BaseModel
	UserID       uuid.UUID  `json:"user_id" gorm:"not null"`
	TalhaoID     *uuid.UUID `json:"talhao_id"`
	Tipo         string     `json:"tipo" gorm:"not null"`       // Chuva, Geada, Vento, Seca, Granizo, Calor, Frio
	Severidade   string     `json:"severidade" gorm:"not null"` // Baixa, Média, Alta, Crítica
	Titulo       string     `json:"titulo" gorm:"not null"`
	Descricao    string     `json:"descricao" gorm:"not null"`
	Recomendacao string     `json:"recomendacao"`
	DataInicio   time.Time  `json:"data_inicio"`
	DataFim      *time.Time `json:"data_fim"`
	Ativo        bool       `json:"ativo" gorm:"default:true"`
	Visualizado  bool       `json:"visualizado" gorm:"default:false"`
	Automatico   bool       `json:"automatico" gorm:"default:false"`
	ConfigLimite string     `json:"config_limite"` // JSON com configurações de limite

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// Relatorio represents generated reports
type Relatorio struct {
	BaseModel
	UserID         uuid.UUID  `json:"user_id" gorm:"not null"`
	Nome           string     `json:"nome" gorm:"not null"`
	Tipo           string     `json:"tipo" gorm:"not null"` // Produtividade, Financeiro, Estoque, Climático, Tarefas, Geral
	Categoria      string     `json:"categoria"`            // Mensal, Anual, Safra, Personalizado
	Descricao      string     `json:"descricao"`
	PeriodoInicio  time.Time  `json:"periodo_inicio"`
	PeriodoFim     time.Time  `json:"periodo_fim"`
	Formato        string     `json:"formato" gorm:"default:'PDF'"`    // PDF, Excel, CSV, JSON
	Status         string     `json:"status" gorm:"default:'Gerando'"` // Gerando, Disponível, Erro, Expirado
	CaminhoArquivo string     `json:"caminho_arquivo"`
	TamanhoArquivo int64      `json:"tamanho_arquivo"`
	DataGeracao    time.Time  `json:"data_geracao"`
	DataExpiracao  *time.Time `json:"data_expiracao"`
	Parametros     string     `json:"parametros"` // JSON com parâmetros do relatório
	HashArquivo    string     `json:"hash_arquivo"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// ConfiguracaoUsuario represents user settings
type ConfiguracaoUsuario struct {
	BaseModel
	UserID                uuid.UUID `json:"user_id" gorm:"not null;unique"`
	NotificacaoEmail      bool      `json:"notificacao_email" gorm:"default:true"`
	NotificacaoSMS        bool      `json:"notificacao_sms" gorm:"default:false"`
	NotificacaoPush       bool      `json:"notificacao_push" gorm:"default:true"`
	AlertasClima          bool      `json:"alertas_clima" gorm:"default:true"`
	AlertasEstoque        bool      `json:"alertas_estoque" gorm:"default:true"`
	AlertasTarefas        bool      `json:"alertas_tarefas" gorm:"default:true"`
	AlertasManutencao     bool      `json:"alertas_manutencao" gorm:"default:true"`
	RelatoriosEmail       bool      `json:"relatorios_email" gorm:"default:true"`
	RelatoriosAutomaticos bool      `json:"relatorios_automaticos" gorm:"default:false"`
	IdiomaInterface       string    `json:"idioma_interface" gorm:"default:'pt-BR'"`
	UnidadeMedida         string    `json:"unidade_medida" gorm:"default:'metric'"`       // metric, imperial
	UnidadeArea           string    `json:"unidade_area" gorm:"default:'hectare'"`        // hectare, acre
	UnidadeTemp           string    `json:"unidade_temperatura" gorm:"default:'celsius'"` // celsius, fahrenheit
	TimezoneUsuario       string    `json:"timezone_usuario" gorm:"default:'America/Sao_Paulo'"`
	MoedaPadrao           string    `json:"moeda_padrao" gorm:"default:'BRL'"`
	TemaInterface         string    `json:"tema_interface" gorm:"default:'light'"` // light, dark, auto
	DashboardLayout       string    `json:"dashboard_layout"`                      // JSON com layout personalizado
	ConfigBackup          string    `json:"config_backup"`                         // JSON com configurações de backup

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// KPI represents Key Performance Indicators
type KPI struct {
	BaseModel
	UserID      uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID    *uuid.UUID      `json:"talhao_id"`
	Nome        string          `json:"nome" gorm:"not null"`
	Categoria   string          `json:"categoria"` // Produtividade, Financeiro, Operacional, Sustentabilidade
	Valor       decimal.Decimal `json:"valor" gorm:"type:decimal(15,4);not null"`
	Unidade     string          `json:"unidade"`
	Meta        decimal.Decimal `json:"meta" gorm:"type:decimal(15,4)"`
	Variacao    decimal.Decimal `json:"variacao" gorm:"type:decimal(8,4)"` // Variação percentual
	VariacaoAbs decimal.Decimal `json:"variacao_absoluta" gorm:"type:decimal(15,4)"`
	Periodo     string          `json:"periodo"`      // diario, semanal, mensal, anual, safra
	TipoPeriodo string          `json:"tipo_periodo"` // atual, anterior, acumulado
	DataInicio  time.Time       `json:"data_inicio"`
	DataFim     time.Time       `json:"data_fim"`
	DataCalculo time.Time       `json:"data_calculo"`
	Automatico  bool            `json:"automatico" gorm:"default:true"`
	Formula     string          `json:"formula"`    // Fórmula de cálculo
	Parametros  string          `json:"parametros"` // JSON com parâmetros

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// FinanceiroTransacao represents financial transactions
type FinanceiroTransacao struct {
	BaseModel
	UserID         uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID       *uuid.UUID      `json:"talhao_id"`
	EstoqueItemID  *uuid.UUID      `json:"estoque_item_id"`
	TarefaID       *uuid.UUID      `json:"tarefa_id"`
	Tipo           string          `json:"tipo" gorm:"not null"`      // Receita, Despesa
	Categoria      string          `json:"categoria" gorm:"not null"` // Insumos, Mão de obra, Combustível, Venda, etc.
	Subcategoria   string          `json:"subcategoria"`
	Descricao      string          `json:"descricao" gorm:"not null"`
	Valor          decimal.Decimal `json:"valor" gorm:"type:decimal(12,2);not null"`
	DataVencimento *time.Time      `json:"data_vencimento"`
	DataPagamento  *time.Time      `json:"data_pagamento"`
	Status         string          `json:"status" gorm:"default:'Pendente'"` // Pendente, Pago, Vencido, Cancelado
	FormaPagamento string          `json:"forma_pagamento"`                  // Dinheiro, PIX, Cartão, Financiamento
	NumeroDoc      string          `json:"numero_documento"`
	Fornecedor     string          `json:"fornecedor"`
	Cliente        string          `json:"cliente"`
	Observacoes    string          `json:"observacoes"`

	// Relationships
	User        User         `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao      *Talhao      `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
	EstoqueItem *EstoqueItem `json:"estoque_item,omitempty" gorm:"foreignKey:EstoqueItemID"`
	Tarefa      *Tarefa      `json:"tarefa,omitempty" gorm:"foreignKey:TarefaID"`
}

// SensorData represents IoT sensor data
type SensorData struct {
	BaseModel
	UserID       uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID     *uuid.UUID      `json:"talhao_id"`
	SensorID     string          `json:"sensor_id" gorm:"not null"`
	TipoSensor   string          `json:"tipo_sensor" gorm:"not null"` // Umidade, Temperatura, pH, Condutividade
	Valor        decimal.Decimal `json:"valor" gorm:"type:decimal(10,4);not null"`
	Unidade      string          `json:"unidade" gorm:"not null"`
	Localizacao  string          `json:"localizacao"`
	Profundidade decimal.Decimal `json:"profundidade" gorm:"type:decimal(6,2)"` // para sensores de solo
	StatusSensor string          `json:"status_sensor" gorm:"default:'Ativo'"`  // Ativo, Inativo, Erro
	BateriaLevel decimal.Decimal `json:"bateria_level" gorm:"type:decimal(5,2)"`
	DataLeitura  time.Time       `json:"data_leitura" gorm:"not null"`

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// Notificacao represents system notifications
type Notificacao struct {
	BaseModel
	UserID        uuid.UUID  `json:"user_id" gorm:"not null"`
	TalhaoID      *uuid.UUID `json:"talhao_id"`
	TarefaID      *uuid.UUID `json:"tarefa_id"`
	Tipo          string     `json:"tipo" gorm:"not null"`      // Alerta, Info, Sucesso, Erro, Lembrete
	Categoria     string     `json:"categoria" gorm:"not null"` // Clima, Estoque, Tarefa, Financeiro, Sistema
	Titulo        string     `json:"titulo" gorm:"not null"`
	Mensagem      string     `json:"mensagem" gorm:"not null"`
	Lida          bool       `json:"lida" gorm:"default:false"`
	Prioridade    string     `json:"prioridade" gorm:"default:'Media'"` // Baixa, Media, Alta, Critica
	DataLida      *time.Time `json:"data_lida"`
	Acao          string     `json:"acao"`      // JSON com dados da ação (botão, link, etc.)
	Metadados     string     `json:"metadados"` // JSON com dados extras
	Expirada      bool       `json:"expirada" gorm:"default:false"`
	DataExpiracao *time.Time `json:"data_expiracao"`

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
	Tarefa *Tarefa `json:"tarefa,omitempty" gorm:"foreignKey:TarefaID"`
}

// Orcamento represents budget management
type Orcamento struct {
	BaseModel
	UserID             uuid.UUID       `json:"user_id" gorm:"not null"`
	TalhaoID           *uuid.UUID      `json:"talhao_id"`
	Nome               string          `json:"nome" gorm:"not null"`
	Descricao          string          `json:"descricao"`
	Categoria          string          `json:"categoria"` // Geral, Insumos, Mão de obra, Equipamentos
	ValorLimite        decimal.Decimal `json:"valor_limite" gorm:"type:decimal(12,2);not null"`
	ValorGasto         decimal.Decimal `json:"valor_gasto" gorm:"type:decimal(12,2);default:0"`
	PercentualExecucao decimal.Decimal `json:"percentual_execucao" gorm:"type:decimal(5,2);default:0"`
	PeriodoTipo        string          `json:"periodo_tipo" gorm:"default:'mensal'"` // diario, semanal, mensal, anual
	DataInicio         time.Time       `json:"data_inicio" gorm:"not null"`
	DataFim            time.Time       `json:"data_fim" gorm:"not null"`
	Status             string          `json:"status" gorm:"default:'ativo'"`                     // ativo, inativo, excedido
	AlertaLimite       decimal.Decimal `json:"alerta_limite" gorm:"type:decimal(5,2);default:80"` // Porcentagem para alerta
	Observacoes        string          `json:"observacoes"`

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}
