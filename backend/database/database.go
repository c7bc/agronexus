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

	// Configure GORM logger for production
	var gormLogger logger.Interface
	if os.Getenv("APP_ENV") == "production" {
		gormLogger = logger.Default.LogMode(logger.Silent)
	} else {
		gormLogger = logger.Default.LogMode(logger.Info)
	}

	var err error
	DB, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:                 gormLogger,
		SkipDefaultTransaction: true,
		PrepareStmt:            true,
		CreateBatchSize:        1000,
		NowFunc: func() time.Time {
			return time.Now().UTC()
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
		return fmt.Errorf("failed to create uuid extension: %v", err)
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
	}

	for _, model := range models {
		if err := DB.AutoMigrate(model); err != nil {
			return fmt.Errorf("failed to migrate model: %v", err)
		}
	}

	// Create refresh tokens table
	if err := DB.Exec(`
        CREATE TABLE IF NOT EXISTS refresh_tokens (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token TEXT NOT NULL UNIQUE,
            expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
    `).Error; err != nil {
		log.Printf("Refresh tokens table might already exist or error: %v", err)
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
            previous_data JSONB,
            checksum VARCHAR(32),
            timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            user_id UUID,
            device_id VARCHAR(100),
            version BIGINT DEFAULT 1,
            dependencies UUID[],
            priority INTEGER DEFAULT 5,
            retries INTEGER DEFAULT 0,
            applied BOOLEAN DEFAULT FALSE,
            resolved BOOLEAN DEFAULT FALSE
        )
    `).Error; err != nil {
		log.Printf("Sync changes table might already exist or error: %v", err)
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
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action VARCHAR(100) NOT NULL,
            resource_type VARCHAR(50),
            resource_id UUID,
            description TEXT,
            ip_address INET,
            user_agent TEXT,
            metadata JSONB,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
    `).Error; err != nil {
		log.Printf("Activity logs table might already exist or error: %v", err)
	}

	// Create indexes for activity logs
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action)")
	DB.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at)")

	// Create performance indexes for better query optimization
	if err := createIndexes(); err != nil {
		log.Printf("Warning: Some indexes might not have been created: %v", err)
	}

	// Create triggers for audit and data integrity
	if err := createTriggers(); err != nil {
		log.Printf("Warning: Some triggers might not have been created: %v", err)
	}

	log.Println("Database migrations completed successfully")
	return nil
}

// createIndexes creates database indexes for performance optimization
func createIndexes() error {
	indexes := []string{
		// Users indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email ON users(email)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_active ON users(is_active)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_plan ON users(plan)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_last_login ON users(last_login)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_at ON users(created_at)",

		// Talhoes indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_user_id ON talhoes(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_cultura ON talhoes(cultura)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_status ON talhoes(status)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_data_plantio ON talhoes(data_plantio)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_data_colheita ON talhoes(data_colheita)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_area ON talhoes(area)",

		// Tarefas indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_user_id ON tarefas(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_talhao_id ON tarefas(talhao_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_status ON tarefas(status)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_data_inicio ON tarefas(data_inicio)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_prioridade ON tarefas(prioridade)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_categoria ON tarefas(categoria)",

		// Estoque indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estoque_itens_user_id ON estoque_itens(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estoque_itens_categoria ON estoque_itens(categoria)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estoque_itens_status ON estoque_itens(status)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estoque_itens_data_validade ON estoque_itens(data_validade)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estoque_itens_quantidade ON estoque_itens(quantidade)",

		// Movimentações indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_movimentacoes_user_id ON movimentacoes(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_movimentacoes_item_id ON movimentacoes(estoque_item_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_movimentacoes_tipo ON movimentacoes(tipo)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_movimentacoes_data ON movimentacoes(data_movimento)",

		// Dados climáticos indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dados_climaticos_user_id ON dados_climaticos(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dados_climaticos_data_coleta ON dados_climaticos(data_coleta)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dados_climaticos_temperatura ON dados_climaticos(temperatura)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dados_climaticos_precipitacao ON dados_climaticos(precipitacao)",

		// Alertas indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alertas_climaticos_user_id ON alertas_climaticos(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alertas_climaticos_ativo ON alertas_climaticos(ativo)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alertas_climaticos_severidade ON alertas_climaticos(severidade)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alertas_climaticos_data_inicio ON alertas_climaticos(data_inicio)",

		// Sistemas irrigação indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sistemas_irrigacao_user_id ON sistemas_irrigacao(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sistemas_irrigacao_talhao_id ON sistemas_irrigacao(talhao_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sistemas_irrigacao_status ON sistemas_irrigacao(status)",

		// KPIs indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_kpis_user_id ON kpis(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_kpis_periodo ON kpis(periodo)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_kpis_categoria ON kpis(categoria)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_kpis_data_inicio ON kpis(data_inicio)",

		// Transações financeiras indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_financeiro_transacoes_user_id ON financeiro_transacoes(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_financeiro_transacoes_tipo ON financeiro_transacoes(tipo)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_financeiro_transacoes_data_vencimento ON financeiro_transacoes(data_vencimento)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_financeiro_transacoes_status ON financeiro_transacoes(status)",

		// Sensor data indexes
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sensor_data_user_id ON sensor_data(user_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sensor_data_sensor_id ON sensor_data(sensor_id)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sensor_data_timestamp ON sensor_data(data_leitura)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sensor_data_tipo_sensor ON sensor_data(tipo_sensor)",

		// Composite indexes for common queries
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_talhoes_user_status ON talhoes(user_id, status)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_user_status ON tarefas(user_id, status)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tarefas_talhao_status ON tarefas(talhao_id, status)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dados_climaticos_date_coords ON dados_climaticos(data_coleta, localizacao)",
		"CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alertas_user_ativo ON alertas_climaticos(user_id, ativo)",
	}

	for _, index := range indexes {
		if err := DB.Exec(index).Error; err != nil {
			log.Printf("Warning: Failed to create index: %s - %v", index, err)
		}
	}

	return nil
}

// createTriggers creates database triggers for audit and data integrity
func createTriggers() error {
	triggers := []string{
		// Updated at trigger function
		`CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $$ language 'plpgsql'`,

		// Sync tracking trigger function
		`CREATE OR REPLACE FUNCTION sync_change_trigger()
        RETURNS TRIGGER AS $$
        BEGIN
            IF TG_OP = 'INSERT' THEN
                INSERT INTO sync_changes (table_name, record_id, operation, data, timestamp)
                VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', row_to_json(NEW), NOW());
                RETURN NEW;
            ELSIF TG_OP = 'UPDATE' THEN
                INSERT INTO sync_changes (table_name, record_id, operation, data, previous_data, timestamp)
                VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', row_to_json(NEW), row_to_json(OLD), NOW());
                RETURN NEW;
            ELSIF TG_OP = 'DELETE' THEN
                INSERT INTO sync_changes (table_name, record_id, operation, previous_data, timestamp)
                VALUES (TG_TABLE_NAME, OLD.id, 'DELETE', row_to_json(OLD), NOW());
                RETURN OLD;
            END IF;
            RETURN NULL;
        END;
        $$ language 'plpgsql'`,

		// Activity log trigger function
		`CREATE OR REPLACE FUNCTION log_activity_trigger()
        RETURNS TRIGGER AS $$
        BEGIN
            IF TG_OP = 'INSERT' THEN
                INSERT INTO activity_logs (user_id, action, resource_type, resource_id, description)
                VALUES (NEW.user_id, 'CREATE', TG_TABLE_NAME, NEW.id, 'Record created');
                RETURN NEW;
            ELSIF TG_OP = 'UPDATE' THEN
                INSERT INTO activity_logs (user_id, action, resource_type, resource_id, description)
                VALUES (NEW.user_id, 'UPDATE', TG_TABLE_NAME, NEW.id, 'Record updated');
                RETURN NEW;
            ELSIF TG_OP = 'DELETE' THEN
                INSERT INTO activity_logs (user_id, action, resource_type, resource_id, description)
                VALUES (OLD.user_id, 'DELETE', TG_TABLE_NAME, OLD.id, 'Record deleted');
                RETURN OLD;
            END IF;
            RETURN NULL;
        END;
        $$ language 'plpgsql'`,
	}

	// Create trigger functions
	for _, trigger := range triggers {
		if err := DB.Exec(trigger).Error; err != nil {
			log.Printf("Warning: Failed to create trigger function: %v", err)
		}
	}

	// Create updated_at triggers for all tables
	tables := []string{
		"users", "talhoes", "estoque_itens", "movimentacoes", "tarefas",
		"sistemas_irrigacao", "dados_climaticos", "alertas_climaticos",
		"relatorios", "configuracao_usuarios", "kpis", "financeiro_transacoes",
		"sensor_data",
	}

	for _, table := range tables {
		triggerSQL := fmt.Sprintf(`
            DROP TRIGGER IF EXISTS update_%s_updated_at ON %s;
            CREATE TRIGGER update_%s_updated_at
                BEFORE UPDATE ON %s
                FOR EACH ROW
                EXECUTE FUNCTION update_updated_at_column()
        `, table, table, table, table)

		if err := DB.Exec(triggerSQL).Error; err != nil {
			log.Printf("Warning: Failed to create updated_at trigger for %s: %v", table, err)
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
                EXECUTE FUNCTION sync_change_trigger()
        `, table, table, table, table)

		if err := DB.Exec(triggerSQL).Error; err != nil {
			log.Printf("Warning: Failed to create sync trigger for %s: %v", table, err)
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
		return fmt.Errorf("failed to get sql.DB: %w", err)
	}

	if err := sqlDB.Ping(); err != nil {
		return fmt.Errorf("failed to ping database: %w", err)
	}

	return nil
}

// GetConnectionStats returns database connection statistics
func GetConnectionStats() map[string]interface{} {
	if DB == nil {
		return map[string]interface{}{
			"status": "disconnected",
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
			return false, nil, fmt.Errorf("error running integrity check: %v", err)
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
	}

	for _, table := range tables {
		if err := DB.Exec(fmt.Sprintf("VACUUM %s", table)).Error; err != nil {
			log.Printf("Warning: Failed to vacuum table %s: %v", table, err)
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
		UserID:                adminUser.ID,
		NotificacaoEmail:      true,
		NotificacaoPush:       true,
		AlertasClima:          true,
		AlertasEstoque:        true,
		AlertasTarefas:        true,
		AlertasManutencao:     true,
		RelatoriosEmail:       true,
		RelatoriosAutomaticos: false,
		IdiomaInterface:       "pt-BR",
		UnidadeMedida:         "metric",
		UnidadeArea:           "hectare",
		UnidadeTemp:           "celsius",
		TimezoneUsuario:       "America/Sao_Paulo",
		MoedaPadrao:           "BRL",
		TemaInterface:         "light",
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
		log.Printf("Failed to log activity: %v", err)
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
		var action, resourceType, description, ipAddress string
		var resourceID *uuid.UUID
		var createdAt time.Time

		if err := rows.Scan(&action, &resourceType, &resourceID, &description, &ipAddress, &createdAt); err != nil {
			continue
		}

		log := map[string]interface{}{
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
