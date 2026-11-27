package database

import (
	"fmt"
	"log"
	"os"
	"strconv"
	"time"

	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

// Connect establishes database connection with production optimizations
func Connect() error {
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	dbname := os.Getenv("DB_NAME")
	sslmode := os.Getenv("DB_SSL_MODE")

	if host == "" {
		host = "localhost"
	}
	if port == "" {
		port = "5432"
	}
	if sslmode == "" {
		sslmode = "disable"
	}

	dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=America/Sao_Paulo",
		host, user, password, dbname, port, sslmode)

	logLevel := logger.Warn
	if os.Getenv("APP_ENV") == "production" {
		logLevel = logger.Error
	}
	gormLogger := logger.New(log.New(os.Stderr, "", log.LstdFlags), logger.Config{
		LogLevel:                  logLevel,
		IgnoreRecordNotFoundError: true,
		ParameterizedQueries:      true,
	})

	var err error
	DB, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:                 gormLogger,
		SkipDefaultTransaction: true,
		PrepareStmt:            true,
		CreateBatchSize:        1000,
		NowFunc: func() time.Time {
			return time.Now().Local()
		},
	})

	if err != nil {
		return fmt.Errorf("failed to connect to database: %v", err)
	}

	// Configure connection pool for production
	sqlDB, err := DB.DB()
	if err != nil {
		return fmt.Errorf("failed to get underlying sql.DB: %v", err)
	}

	// Production optimized settings
	maxOpenConns := getEnvAsInt("DB_MAX_OPEN_CONNS", 25)
	maxIdleConns := getEnvAsInt("DB_MAX_IDLE_CONNS", 10)
	maxLifetime := getEnvAsInt("DB_CONN_MAX_LIFETIME", 300) // 5 minutes
	maxIdleTime := getEnvAsInt("DB_CONN_MAX_IDLE_TIME", 60) // 1 minute

	sqlDB.SetMaxOpenConns(maxOpenConns)
	sqlDB.SetMaxIdleConns(maxIdleConns)
	sqlDB.SetConnMaxLifetime(time.Duration(maxLifetime) * time.Second)
	sqlDB.SetConnMaxIdleTime(time.Duration(maxIdleTime) * time.Second)

	// Test connection
	if err := sqlDB.Ping(); err != nil {
		return fmt.Errorf("failed to ping database: %v", err)
	}

	log.Printf("Database connected successfully with %d max connections", maxOpenConns)

	// Run migrations
	if err := Migrate(); err != nil {
		return fmt.Errorf("failed to run migrations: %v", err)
	}

	log.Println("Database setup completed successfully")
	return nil
}

// Migrate runs database migrations and creates necessary structures
func Migrate() error {
	log.Println("Running database migrations...")

	// Enable UUID extension
	if err := DB.Exec("CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\"").Error; err != nil {
		log.Printf("Warning: Could not create uuid-ossp extension: %v", err)
	}

	// Migrate all models
	models := []interface{}{
		&models.User{},
		&models.Talhao{},
		&models.EstoqueItem{},
		&models.Movimentacao{},
		&models.Tarefa{},
		&models.SistemaIrrigacao{},
		&models.DadosClimaticos{},
		&models.AlertaClimatico{},
		&models.Relatorio{},
		&models.ConfiguracaoUsuario{},
		&models.KPI{},
		&models.FinanceiroTransacao{},
		&models.SensorData{},
		&models.Notificacao{},
		&models.Orcamento{},
	}

	for _, model := range models {
		if err := DB.AutoMigrate(model); err != nil {
			return fmt.Errorf("failed to migrate %T: %v", model, err)
		}
	}

	// Create refresh tokens table
	if err := DB.Exec(`
        CREATE TABLE IF NOT EXISTS refresh_tokens (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            token TEXT UNIQUE NOT NULL,
            user_id UUID NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `).Error; err != nil {
		log.Printf("Warning: Could not create refresh_tokens table: %v", err)
	}

	if err := DB.Exec("ALTER TABLE refresh_tokens ALTER COLUMN token TYPE text").Error; err != nil {
		return fmt.Errorf("could not migrate refresh token storage: %w", err)
	}

	// Create indexes for refresh tokens table
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at)")

	// Create sync changes table for ElectricSQL
	if err := DB.Exec(`
        CREATE TABLE IF NOT EXISTS sync_changes (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            table_name VARCHAR(100) NOT NULL,
            record_id UUID NOT NULL,
            operation VARCHAR(20) NOT NULL,
            data JSONB,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            user_id UUID,
            checksum VARCHAR(64),
            applied BOOLEAN DEFAULT false,
            resolved BOOLEAN DEFAULT false,
            conflict_data JSONB
        )
    `).Error; err != nil {
		log.Printf("Warning: Could not create sync_changes table: %v", err)
	}

	// Create indexes for sync changes table
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_sync_changes_table_record ON sync_changes(table_name, record_id)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_sync_changes_timestamp ON sync_changes(timestamp)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_sync_changes_checksum ON sync_changes(checksum)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_sync_changes_applied ON sync_changes(applied)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_sync_changes_resolved ON sync_changes(resolved)")

	// Create activity log table
	if err := DB.Exec(`
        CREATE TABLE IF NOT EXISTS activity_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL,
            action VARCHAR(50) NOT NULL,
            resource_type VARCHAR(50) NOT NULL,
            resource_id UUID,
            description TEXT,
            ip_address INET,
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `).Error; err != nil {
		log.Printf("Warning: Could not create activity_logs table: %v", err)
	}

	// Create indexes for activity logs
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at)")

	// Create performance indexes for better query optimization
	if err := createIndexes(); err != nil {
		log.Printf("Warning: Some indexes could not be created: %v", err)
	}

	// Create triggers for audit and data integrity
	if err := createTriggers(); err != nil {
		log.Printf("Warning: Some triggers could not be created: %v", err)
	}

	log.Println("Database migrations completed successfully")
	return nil
}

// createIndexes creates database indexes for performance optimization
func createIndexes() error {
	indexes := []string{
		// User indexes
		"CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)",
		"CREATE INDEX IF NOT EXISTS idx_users_plan ON users(plan)",
		"CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active)",

		// Talhao indexes
		"CREATE INDEX IF NOT EXISTS idx_talhoes_user_id ON talhoes(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_talhoes_status ON talhoes(status)",
		"CREATE INDEX IF NOT EXISTS idx_talhoes_cultura ON talhoes(cultura)",
		"CREATE INDEX IF NOT EXISTS idx_talhoes_ativo ON talhoes(ativo)",

		// EstoqueItem indexes
		"CREATE INDEX IF NOT EXISTS idx_estoque_itens_user_id ON estoque_itens(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_estoque_itens_categoria ON estoque_itens(categoria)",
		"CREATE INDEX IF NOT EXISTS idx_estoque_itens_status ON estoque_itens(status)",
		"CREATE INDEX IF NOT EXISTS idx_estoque_itens_data_validade ON estoque_itens(data_validade)",

		// Movimentacao indexes
		"CREATE INDEX IF NOT EXISTS idx_movimentacoes_user_id ON movimentacoes(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_movimentacoes_estoque_item_id ON movimentacoes(estoque_item_id)",
		"CREATE INDEX IF NOT EXISTS idx_movimentacoes_talhao_id ON movimentacoes(talhao_id)",
		"CREATE INDEX IF NOT EXISTS idx_movimentacoes_tipo ON movimentacoes(tipo)",
		"CREATE INDEX IF NOT EXISTS idx_movimentacoes_data_movimento ON movimentacoes(data_movimento)",

		// Tarefa indexes
		"CREATE INDEX IF NOT EXISTS idx_tarefas_user_id ON tarefas(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_tarefas_talhao_id ON tarefas(talhao_id)",
		"CREATE INDEX IF NOT EXISTS idx_tarefas_status ON tarefas(status)",
		"CREATE INDEX IF NOT EXISTS idx_tarefas_prioridade ON tarefas(prioridade)",
		"CREATE INDEX IF NOT EXISTS idx_tarefas_categoria ON tarefas(categoria)",
		"CREATE INDEX IF NOT EXISTS idx_tarefas_data_inicio ON tarefas(data_inicio)",
		"CREATE INDEX IF NOT EXISTS idx_tarefas_data_prevista ON tarefas(data_prevista)",

		// SistemaIrrigacao indexes
		"CREATE INDEX IF NOT EXISTS idx_sistemas_irrigacao_user_id ON sistemas_irrigacao(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_sistemas_irrigacao_talhao_id ON sistemas_irrigacao(talhao_id)",
		"CREATE INDEX IF NOT EXISTS idx_sistemas_irrigacao_status ON sistemas_irrigacao(status)",

		// DadosClimaticos indexes
		"CREATE INDEX IF NOT EXISTS idx_dados_climaticos_user_id ON dados_climaticos(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_dados_climaticos_data_coleta ON dados_climaticos(data_coleta)",

		// AlertaClimatico indexes
		"CREATE INDEX IF NOT EXISTS idx_alertas_climaticos_user_id ON alertas_climaticos(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_alertas_climaticos_ativo ON alertas_climaticos(ativo)",
		"CREATE INDEX IF NOT EXISTS idx_alertas_climaticos_tipo ON alertas_climaticos(tipo)",

		// FinanceiroTransacao indexes
		"CREATE INDEX IF NOT EXISTS idx_financeiro_transacoes_user_id ON financeiro_transacoes(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_financeiro_transacoes_tipo ON financeiro_transacoes(tipo)",
		"CREATE INDEX IF NOT EXISTS idx_financeiro_transacoes_status ON financeiro_transacoes(status)",
		"CREATE INDEX IF NOT EXISTS idx_financeiro_transacoes_data_vencimento ON financeiro_transacoes(data_vencimento)",
		"CREATE INDEX IF NOT EXISTS idx_financeiro_transacoes_categoria ON financeiro_transacoes(categoria)",

		// KPI indexes
		"CREATE INDEX IF NOT EXISTS idx_kpis_user_id ON kpis(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_kpis_categoria ON kpis(categoria)",
		"CREATE INDEX IF NOT EXISTS idx_kpis_periodo ON kpis(periodo)",
		"CREATE INDEX IF NOT EXISTS idx_kpis_data_inicio ON kpis(data_inicio)",

		// Relatorio indexes
		"CREATE INDEX IF NOT EXISTS idx_relatorios_user_id ON relatorios(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_relatorios_tipo ON relatorios(tipo)",
		"CREATE INDEX IF NOT EXISTS idx_relatorios_status ON relatorios(status)",

		// Notificacao indexes
		"CREATE INDEX IF NOT EXISTS idx_notificacoes_user_id ON notificacoes(user_id)",
		"CREATE INDEX IF NOT EXISTS idx_notificacoes_lida ON notificacoes(lida)",
		"CREATE INDEX IF NOT EXISTS idx_notificacoes_tipo ON notificacoes(tipo)",
		"CREATE INDEX IF NOT EXISTS idx_notificacoes_categoria ON notificacoes(categoria)",
	}

	for _, indexSQL := range indexes {
		if err := DB.Exec(indexSQL).Error; err != nil {
			log.Printf("Warning: Could not create index: %s - %v", indexSQL, err)
		}
	}

	return nil
}

// createTriggers creates database triggers for audit and data integrity
func createTriggers() error {

	// Create trigger functions
	triggers := []string{
		`CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
        END;
        $$ language 'plpgsql';`,

		`CREATE OR REPLACE FUNCTION sync_changes_trigger()
        RETURNS TRIGGER AS $$
        BEGIN
            IF TG_OP = 'INSERT' THEN
                INSERT INTO sync_changes (table_name, record_id, operation, data, user_id)
                VALUES (TG_TABLE_NAME, NEW.id, TG_OP, row_to_json(NEW), NEW.user_id);
                RETURN NEW;
            ELSIF TG_OP = 'UPDATE' THEN
                INSERT INTO sync_changes (table_name, record_id, operation, data, user_id)
                VALUES (TG_TABLE_NAME, NEW.id, TG_OP, row_to_json(NEW), NEW.user_id);
                RETURN NEW;
            ELSIF TG_OP = 'DELETE' THEN
                INSERT INTO sync_changes (table_name, record_id, operation, data, user_id)
                VALUES (TG_TABLE_NAME, OLD.id, TG_OP, row_to_json(OLD), OLD.user_id);
                RETURN OLD;
            END IF;
            RETURN NULL;
        END;
        $$ language 'plpgsql';`,
	}

	for _, trigger := range triggers {
		if err := DB.Exec(trigger).Error; err != nil {
			log.Printf("Warning: Could not create trigger function: %v", err)
		}
	}

	// Create updated_at triggers for all tables
	tables := []string{
		"users", "talhoes", "estoque_itens", "movimentacoes", "tarefas",
		"sistemas_irrigacao", "dados_climaticos", "alertas_climaticos",
		"relatorios", "configuracao_usuarios", "kpis", "financeiro_transacoes",
		"sensor_data", "notificacoes", "orcamentos",
	}

	for _, table := range tables {
		triggerSQL := fmt.Sprintf(`
            DROP TRIGGER IF EXISTS update_%s_updated_at ON %s;
            CREATE TRIGGER update_%s_updated_at
                BEFORE UPDATE ON %s
                FOR EACH ROW
                EXECUTE FUNCTION update_updated_at_column();`,
			table, table, table, table)

		if err := DB.Exec(triggerSQL).Error; err != nil {
			log.Printf("Warning: Could not create updated_at trigger for %s: %v", table, err)
		}
	}

	// Create sync triggers for specific tables
	syncTables := []string{"talhoes", "estoque_itens", "tarefas", "sistemas_irrigacao"}
	for _, table := range syncTables {
		triggerSQL := fmt.Sprintf(`
            DROP TRIGGER IF EXISTS sync_%s_changes ON %s;
            CREATE TRIGGER sync_%s_changes
                AFTER INSERT OR UPDATE OR DELETE ON %s
                FOR EACH ROW
                EXECUTE FUNCTION sync_changes_trigger();`,
			table, table, table, table)

		if err := DB.Exec(triggerSQL).Error; err != nil {
			log.Printf("Warning: Could not create sync trigger for %s: %v", table, err)
		}
	}

	return nil
}

// Helper functions

// GetDB returns the database instance
func GetDB() *gorm.DB {
	return DB
}

// Close closes the database connection
func Close() error {
	if DB != nil {
		sqlDB, err := DB.DB()
		if err != nil {
			return err
		}
		return sqlDB.Close()
	}
	return nil
}

// HealthCheck verifies database connectivity
func HealthCheck() error {
	if DB == nil {
		return fmt.Errorf("database connection is nil")
	}

	sqlDB, err := DB.DB()
	if err != nil {
		return fmt.Errorf("failed to get underlying sql.DB: %v", err)
	}

	return sqlDB.Ping()
}

// GetConnectionStats returns database connection statistics
func GetConnectionStats() map[string]interface{} {
	if DB == nil {
		return map[string]interface{}{
			"status": "disconnected",
			"error":  "database connection is nil",
		}
	}

	sqlDB, err := DB.DB()
	if err != nil {
		return map[string]interface{}{
			"status": "error",
			"error":  err.Error(),
		}
	}

	stats := sqlDB.Stats()
	return map[string]interface{}{
		"status":              "connected",
		"open_connections":    stats.OpenConnections,
		"in_use":              stats.InUse,
		"idle":                stats.Idle,
		"wait_count":          stats.WaitCount,
		"wait_duration":       stats.WaitDuration.String(),
		"max_idle_closed":     stats.MaxIdleClosed,
		"max_lifetime_closed": stats.MaxLifetimeClosed,
	}
}

// getEnvAsInt gets environment variable as integer with default value
func getEnvAsInt(name string, defaultVal int) int {
	valueStr := os.Getenv(name)
	if valueStr == "" {
		return defaultVal
	}

	value, err := strconv.Atoi(valueStr)
	if err != nil {
		log.Printf("Warning: Invalid integer value for %s: %s, using default: %d", name, valueStr, defaultVal)
		return defaultVal
	}

	return value
}

// CleanupExpiredTokens removes expired refresh tokens
func CleanupExpiredTokens() {
	result := DB.Exec("DELETE FROM refresh_tokens WHERE expires_at < NOW()")
	if result.Error != nil {
		log.Printf("Error cleaning up expired tokens: %v", result.Error)
	} else if result.RowsAffected > 0 {
		log.Printf("Cleaned up %d expired refresh tokens", result.RowsAffected)
	}
}

// RunMaintenance performs routine database maintenance
func RunMaintenance() {
	log.Println("Running database maintenance...")

	// Cleanup expired tokens
	CleanupExpiredTokens()

	// Analyze tables for query optimization
	tables := []string{
		"users", "talhoes", "estoque_itens", "tarefas",
		"dados_climaticos", "alertas_climaticos",
	}

	for _, table := range tables {
		DB.Exec(fmt.Sprintf("ANALYZE %s", table))
	}

	// Cleanup old sync changes (older than 30 days)
	thirtyDaysAgo := time.Now().AddDate(0, 0, -30)
	result := DB.Exec("DELETE FROM sync_changes WHERE timestamp < ? AND applied = true", thirtyDaysAgo)
	if result.RowsAffected > 0 {
		log.Printf("Cleaned up %d old sync changes", result.RowsAffected)
	}

	// Cleanup old activity logs (older than 90 days)
	ninetyDaysAgo := time.Now().AddDate(0, 0, -90)
	result = DB.Exec("DELETE FROM activity_logs WHERE created_at < ?", ninetyDaysAgo)
	if result.RowsAffected > 0 {
		log.Printf("Cleaned up %d old activity logs", result.RowsAffected)
	}

	log.Println("Database maintenance completed")
}

// BackupDatabase creates a database backup
func BackupDatabase(backupPath string) error {
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	dbname := os.Getenv("DB_NAME")

	if host == "" {
		host = "localhost"
	}
	if port == "" {
		port = "5432"
	}

	// Note: This would need to be implemented with proper pg_dump execution
	// For now, just log the action
	log.Printf("Database backup requested to %s for database %s", backupPath, dbname)

	return nil
}

// ValidateDataIntegrity performs comprehensive data integrity checks
func ValidateDataIntegrity() (bool, []string, error) {
	issues := []string{}

	// Check foreign key constraints
	checks := []struct {
		query string
		desc  string
	}{
		{
			"SELECT COUNT(*) FROM talhoes WHERE user_id NOT IN (SELECT id FROM users)",
			"talhões com usuários inexistentes",
		},
		{
			"SELECT COUNT(*) FROM tarefas WHERE user_id NOT IN (SELECT id FROM users)",
			"tarefas com usuários inexistentes",
		},
		{
			"SELECT COUNT(*) FROM tarefas WHERE talhao_id IS NOT NULL AND talhao_id NOT IN (SELECT id FROM talhoes)",
			"tarefas com talhões inexistentes",
		},
		{
			"SELECT COUNT(*) FROM sistemas_irrigacao WHERE user_id NOT IN (SELECT id FROM users)",
			"sistemas de irrigação com usuários inexistentes",
		},
		{
			"SELECT COUNT(*) FROM sistemas_irrigacao WHERE talhao_id NOT IN (SELECT id FROM talhoes)",
			"sistemas de irrigação com talhões inexistentes",
		},
		{
			"SELECT COUNT(*) FROM estoque_itens WHERE user_id NOT IN (SELECT id FROM users)",
			"itens de estoque com usuários inexistentes",
		},
		{
			"SELECT COUNT(*) FROM movimentacoes WHERE user_id NOT IN (SELECT id FROM users)",
			"movimentações com usuários inexistentes",
		},
		{
			"SELECT COUNT(*) FROM estoque_itens WHERE quantidade < 0",
			"itens com estoque negativo",
		},
		{
			"SELECT COUNT(*) FROM talhoes WHERE area <= 0",
			"talhões com área inválida",
		},
		{
			"SELECT COUNT(*) FROM users WHERE email IS NULL OR email = ''",
			"usuários sem email",
		},
	}

	for _, check := range checks {
		var count int64
		if err := DB.Raw(check.query).Scan(&count).Error; err != nil {
			return false, issues, fmt.Errorf("failed to run integrity check: %v", err)
		}

		if count > 0 {
			issues = append(issues, fmt.Sprintf("%d %s", count, check.desc))
		}
	}

	return len(issues) == 0, issues, nil
}

// OptimizeDatabase performs database optimization tasks
func OptimizeDatabase() error {
	log.Println("Starting database optimization...")

	// Update table statistics
	if err := DB.Exec("ANALYZE").Error; err != nil {
		return fmt.Errorf("failed to analyze database: %v", err)
	}

	// Vacuum tables to reclaim space
	tables := []string{
		"users", "talhoes", "estoque_itens", "movimentacoes", "tarefas",
		"sistemas_irrigacao", "dados_climaticos", "alertas_climaticos",
		"relatorios", "configuracao_usuarios", "kpis", "financeiro_transacoes",
		"sensor_data", "sync_changes", "activity_logs", "refresh_tokens",
		"notificacoes", "orcamentos",
	}

	for _, table := range tables {
		if err := DB.Exec(fmt.Sprintf("VACUUM %s", table)).Error; err != nil {
			log.Printf("Warning: Could not vacuum table %s: %v", table, err)
		}
	}

	log.Println("Database optimization completed")
	return nil
}

// CreateAdminUser creates an admin user if none exists
func CreateAdminUser() error {
	var count int64
	DB.Model(&models.User{}).Where("plan = ?", "Enterprise").Count(&count)

	if count > 0 {
		return nil // Admin user already exists
	}

	// Create admin user
	adminUser := models.User{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		Name:            "Administrador",
		Email:           "admin@agronexus.com",
		Password:        "", // Will be set below
		Phone:           "+5511999999999",
		Plan:            "Enterprise",
		FarmName:        "AgroNexus Central",
		FarmAddress:     "São Paulo, SP, Brasil",
		FarmArea:        decimal.NewFromFloat(1000.0),
		FarmCoordinates: "-23.5505,-46.6333",
		IsActive:        true,
	}

	// Hash default password
	hashedPassword, err := utils.HashPassword("Admin@123")
	if err != nil {
		return fmt.Errorf("failed to hash admin password: %v", err)
	}
	adminUser.Password = hashedPassword

	// Create admin user
	if err := DB.Create(&adminUser).Error; err != nil {
		return fmt.Errorf("failed to create admin user: %v", err)
	}

	// Create admin configuration
	config := models.ConfiguracaoUsuario{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID: adminUser.ID,
		PreferenciasNotif: models.PreferenciasNotificacao{
			Email: models.PreferenciasCanalNotificacao{
				AlertasClima: true,
				Relatorios:   true,
				Tarefas:      false,
				Estoque:      true,
				Sistema:      true,
			},
			SMS: models.PreferenciasCanalNotificacao{
				AlertasClima: true,
				Relatorios:   false,
				Tarefas:      false,
				Estoque:      false,
				Sistema:      false,
			},
			Push: models.PreferenciasCanalNotificacao{
				AlertasClima: true,
				Relatorios:   true,
				Tarefas:      true,
				Estoque:      true,
				Sistema:      true,
			},
		},
		IdiomaInterface: "pt-BR",
		UnidadeMedida:   "metric",
		TimezoneUsuario: "America/Sao_Paulo",
	}

	if err := DB.Create(&config).Error; err != nil {
		return fmt.Errorf("failed to create admin configuration: %v", err)
	}

	log.Printf("Admin user created: %s / Admin@123", adminUser.Email)
	return nil
}

// LogActivity logs user activity
func LogActivity(userID uuid.UUID, action, resourceType string, resourceID *uuid.UUID, description, ipAddress, userAgent string) {
	activityLog := map[string]interface{}{
		"user_id":       userID,
		"action":        action,
		"resource_type": resourceType,
		"description":   description,
		"ip_address":    ipAddress,
		"user_agent":    userAgent,
		"created_at":    time.Now(),
	}

	if resourceID != nil {
		activityLog["resource_id"] = *resourceID
	}

	query := `
        INSERT INTO activity_logs (user_id, action, resource_type, resource_id, description, ip_address, user_agent, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `

	if err := DB.Exec(query,
		activityLog["user_id"],
		activityLog["action"],
		activityLog["resource_type"],
		activityLog["resource_id"],
		activityLog["description"],
		activityLog["ip_address"],
		activityLog["user_agent"],
		activityLog["created_at"],
	).Error; err != nil {
		log.Printf("Error logging activity: %v", err)
	}
}

// GetUserActivityLogs returns activity logs for a user
func GetUserActivityLogs(userID uuid.UUID, limit int, offset int) ([]map[string]interface{}, error) {
	var logs []map[string]interface{}

	query := `
        SELECT action, resource_type, resource_id, description, ip_address, created_at
        FROM activity_logs 
        WHERE user_id = $1 
        ORDER BY created_at DESC 
        LIMIT $2 OFFSET $3
    `

	rows, err := DB.Raw(query, userID, limit, offset).Rows()
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var log map[string]interface{}
		var action, resourceType, description, ipAddress string
		var resourceID *uuid.UUID
		var createdAt time.Time

		if err := rows.Scan(&action, &resourceType, &resourceID, &description, &ipAddress, &createdAt); err != nil {
			continue
		}

		log = map[string]interface{}{
			"action":        action,
			"resource_type": resourceType,
			"resource_id":   resourceID,
			"description":   description,
			"ip_address":    ipAddress,
			"created_at":    createdAt,
		}

		logs = append(logs, log)
	}

	return logs, nil
}
