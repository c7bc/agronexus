package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Base model with common fields
type BaseModel struct {
	ID        uuid.UUID      `json:"id" gorm:"type:uuid;default:gen_random_uuid();primaryKey"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `json:"-" gorm:"index"`
}

// User represents the user entity
type User struct {
	BaseModel
	Name            string     `json:"name" gorm:"not null"`
	Email           string     `json:"email" gorm:"unique;not null"`
	Password        string     `json:"-" gorm:"not null"`
	Phone           string     `json:"phone"`
	Plan            string     `json:"plan" gorm:"default:'Gratuito'"` // Gratuito, Premium, Enterprise
	FarmName        string     `json:"farm_name"`
	FarmAddress     string     `json:"farm_address"`
	FarmArea        float64    `json:"farm_area"`
	FarmCoordinates string     `json:"farm_coordinates"`
	ProfileImage    string     `json:"profile_image"`
	IsActive        bool       `json:"is_active" gorm:"default:true"`
	LastLogin       *time.Time `json:"last_login"`

	// Relationships
	Talhoes      []Talhao      `json:"talhoes,omitempty" gorm:"foreignKey:UserID"`
	EstoqueItens []EstoqueItem `json:"estoque_itens,omitempty" gorm:"foreignKey:UserID"`
	Tarefas      []Tarefa      `json:"tarefas,omitempty" gorm:"foreignKey:UserID"`
	Relatorios   []Relatorio   `json:"relatorios,omitempty" gorm:"foreignKey:UserID"`
}

// Talhao represents a farm plot/field
type Talhao struct {
	BaseModel
	UserID        uuid.UUID `json:"user_id" gorm:"not null"`
	Nome          string    `json:"nome" gorm:"not null"`
	Cultura       string    `json:"cultura" gorm:"not null"`
	Area          float64   `json:"area" gorm:"not null"`
	DataPlantio   time.Time `json:"data_plantio"`
	DataColheita  time.Time `json:"data_colheita"`
	Status        string    `json:"status" gorm:"default:'Desenvolvimento'"` // Desenvolvimento, Floração, Germinação, Colhido
	Produtividade string    `json:"produtividade"`
	Coordenadas   string    `json:"coordenadas"`
	Observacoes   string    `json:"observacoes"`

	// Relationships
	User              User               `json:"user,omitempty" gorm:"foreignKey:UserID"`
	SistemasIrrigacao []SistemaIrrigacao `json:"sistemas_irrigacao,omitempty" gorm:"foreignKey:TalhaoID"`
	Movimentacoes     []Movimentacao     `json:"movimentacoes,omitempty" gorm:"foreignKey:TalhaoID"`
}

// EstoqueItem represents inventory items
type EstoqueItem struct {
	BaseModel
	UserID        uuid.UUID  `json:"user_id" gorm:"not null"`
	Nome          string     `json:"nome" gorm:"not null"`
	Categoria     string     `json:"categoria" gorm:"not null"` // Sementes, Fertilizantes, Defensivos
	Quantidade    float64    `json:"quantidade" gorm:"not null"`
	Unidade       string     `json:"unidade" gorm:"not null"`
	EstoqueMinimo float64    `json:"estoque_minimo"`
	Preco         float64    `json:"preco"`
	Fornecedor    string     `json:"fornecedor"`
	DataValidade  *time.Time `json:"data_validade"`
	Localizacao   string     `json:"localizacao"`
	Lote          string     `json:"lote"`

	// Relationships
	User          User           `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Movimentacoes []Movimentacao `json:"movimentacoes,omitempty" gorm:"foreignKey:EstoqueItemID"`
}

// Movimentacao represents stock movements
type Movimentacao struct {
	BaseModel
	UserID        uuid.UUID  `json:"user_id" gorm:"not null"`
	EstoqueItemID *uuid.UUID `json:"estoque_item_id"`
	TalhaoID      *uuid.UUID `json:"talhao_id"`
	Tipo          string     `json:"tipo" gorm:"not null"` // Entrada, Saída
	Quantidade    float64    `json:"quantidade" gorm:"not null"`
	DataMovimento time.Time  `json:"data_movimento" gorm:"not null"`
	Responsavel   string     `json:"responsavel" gorm:"not null"`
	Observacao    string     `json:"observacao"`

	// Relationships
	User        User         `json:"user,omitempty" gorm:"foreignKey:UserID"`
	EstoqueItem *EstoqueItem `json:"estoque_item,omitempty" gorm:"foreignKey:EstoqueItemID"`
	Talhao      *Talhao      `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// Tarefa represents agricultural tasks
type Tarefa struct {
	BaseModel
	UserID      uuid.UUID  `json:"user_id" gorm:"not null"`
	TalhaoID    *uuid.UUID `json:"talhao_id"`
	Titulo      string     `json:"titulo" gorm:"not null"`
	Descricao   string     `json:"descricao"`
	DataTarefa  time.Time  `json:"data_tarefa" gorm:"not null"`
	Hora        string     `json:"hora"`
	Status      string     `json:"status" gorm:"default:'Pendente'"`  // Pendente, Agendado, Em Andamento, Concluído
	Prioridade  string     `json:"prioridade" gorm:"default:'Média'"` // Baixa, Média, Alta, Crítica
	Responsavel string     `json:"responsavel" gorm:"not null"`
	Tipo        string     `json:"tipo"` // Irrigação, Aplicação, Colheita, Plantio, Monitoramento

	// Relationships
	User   User    `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao *Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// SistemaIrrigacao represents irrigation systems
type SistemaIrrigacao struct {
	BaseModel
	UserID           uuid.UUID  `json:"user_id" gorm:"not null"`
	TalhaoID         uuid.UUID  `json:"talhao_id" gorm:"not null"`
	Nome             string     `json:"nome" gorm:"not null"`
	Tipo             string     `json:"tipo" gorm:"not null"`            // Gotejamento, Aspersão, Pivô Central
	Status           string     `json:"status" gorm:"default:'Inativo'"` // Ativo, Inativo, Programado, Pausado
	UltimaIrrigacao  *time.Time `json:"ultima_irrigacao"`
	ProximaIrrigacao *time.Time `json:"proxima_irrigacao"`
	VolumeAplicado   float64    `json:"volume_aplicado"`
	UmidadeSolo      float64    `json:"umidade_solo"`
	Recomendacao     string     `json:"recomendacao"`

	// Relationships
	User   User   `json:"user,omitempty" gorm:"foreignKey:UserID"`
	Talhao Talhao `json:"talhao,omitempty" gorm:"foreignKey:TalhaoID"`
}

// DadosClimaticos represents weather data
type DadosClimaticos struct {
	BaseModel
	UserID             uuid.UUID `json:"user_id" gorm:"not null"`
	Data               time.Time `json:"data" gorm:"not null"`
	Temperatura        float64   `json:"temperatura"`
	Umidade            float64   `json:"umidade"`
	Precipitacao       float64   `json:"precipitacao"`
	VelocidadeVento    float64   `json:"velocidade_vento"`
	DirecaoVento       string    `json:"direcao_vento"`
	PressaoAtmosferica float64   `json:"pressao_atmosferica"`
	IndiceUV           float64   `json:"indice_uv"`
	Visibilidade       float64   `json:"visibilidade"`
	Fonte              string    `json:"fonte"` // API, Sensor, Manual

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// AlertaClimatico represents weather alerts
type AlertaClimatico struct {
	BaseModel
	UserID       uuid.UUID  `json:"user_id" gorm:"not null"`
	Tipo         string     `json:"tipo" gorm:"not null"`       // Chuva, Geada, Vento, Seca, Granizo
	Severidade   string     `json:"severidade" gorm:"not null"` // Baixa, Média, Alta, Crítica
	Titulo       string     `json:"titulo" gorm:"not null"`
	Descricao    string     `json:"descricao" gorm:"not null"`
	Recomendacao string     `json:"recomendacao"`
	DataInicio   time.Time  `json:"data_inicio"`
	DataFim      *time.Time `json:"data_fim"`
	Ativo        bool       `json:"ativo" gorm:"default:true"`
	Visualizado  bool       `json:"visualizado" gorm:"default:false"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// Relatorio represents generated reports
type Relatorio struct {
	BaseModel
	UserID         uuid.UUID `json:"user_id" gorm:"not null"`
	Nome           string    `json:"nome" gorm:"not null"`
	Tipo           string    `json:"tipo" gorm:"not null"` // Produtividade, Financeiro, Estoque, Climático
	Descricao      string    `json:"descricao"`
	Periodo        string    `json:"periodo"`
	Formato        string    `json:"formato" gorm:"default:'PDF'"`    // PDF, Excel, CSV
	Status         string    `json:"status" gorm:"default:'Gerando'"` // Gerando, Disponível, Erro
	CaminhoArquivo string    `json:"caminho_arquivo"`
	DataGeracao    time.Time `json:"data_geracao"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// ConfiguracaoUsuario represents user settings
type ConfiguracaoUsuario struct {
	BaseModel
	UserID           uuid.UUID `json:"user_id" gorm:"not null;unique"`
	NotificacaoEmail bool      `json:"notificacao_email" gorm:"default:true"`
	NotificacaoSMS   bool      `json:"notificacao_sms" gorm:"default:false"`
	NotificacaoPush  bool      `json:"notificacao_push" gorm:"default:true"`
	AlertasClima     bool      `json:"alertas_clima" gorm:"default:true"`
	AlertasEstoque   bool      `json:"alertas_estoque" gorm:"default:true"`
	AlertasTarefas   bool      `json:"alertas_tarefas" gorm:"default:true"`
	RelatoriosEmail  bool      `json:"relatorios_email" gorm:"default:true"`
	IdiomaInterface  string    `json:"idioma_interface" gorm:"default:'pt-BR'"`
	UnidadeMedida    string    `json:"unidade_medida" gorm:"default:'metric'"` // metric, imperial
	TimezoneUsuario  string    `json:"timezone_usuario" gorm:"default:'America/Sao_Paulo'"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}

// KPI represents Key Performance Indicators
type KPI struct {
	BaseModel
	UserID      uuid.UUID `json:"user_id" gorm:"not null"`
	Nome        string    `json:"nome" gorm:"not null"`
	Valor       float64   `json:"valor" gorm:"not null"`
	Unidade     string    `json:"unidade"`
	Meta        float64   `json:"meta"`
	Variacao    float64   `json:"variacao"` // Variação percentual
	Periodo     string    `json:"periodo"`
	DataCalculo time.Time `json:"data_calculo"`

	// Relationships
	User User `json:"user,omitempty" gorm:"foreignKey:UserID"`
}
