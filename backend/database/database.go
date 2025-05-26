package database

import (
	"fmt"
	"log"
	"os"

	"agronexus-backend/models"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

// Connect establishes database connection
func Connect() error {
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	dbname := os.Getenv("DB_NAME")
	sslmode := os.Getenv("DB_SSL_MODE")

	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=%s",
		host, port, user, password, dbname, sslmode)

	var err error
	DB, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})

	if err != nil {
		return fmt.Errorf("failed to connect to database: %w", err)
	}

	log.Println("Database connected successfully!")

	// Run migrations
	Migrate()

	// Create default users for development
	CreateDefaultUsers()

	return nil
}

// Migrate runs database migrations
func Migrate() {
	err := DB.AutoMigrate(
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
	)

	if err != nil {
		log.Fatal("Failed to migrate database:", err)
	}

	log.Println("Database migration completed successfully!")
}

// CreateDefaultUsers creates default test users for development
func CreateDefaultUsers() {
	// Check if users already exist
	var count int64
	DB.Model(&models.User{}).Count(&count)
	if count > 0 {
		return
	}

	defaultUsers := []models.User{
		{
			Name:            "João Silva",
			Email:           "joao@teste.com",
			Password:        "$2a$10$VqHtLyVZF5gqz8f8aMc7U.Q8Q8H5Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q", // senha: 123456
			Phone:           "(11) 99999-9999",
			Plan:            "Gratuito",
			FarmName:        "Fazenda São João",
			FarmAddress:     "Estrada Rural, 123 - Interior/SP",
			FarmArea:        150.0,
			FarmCoordinates: "-23.5489, -46.6388",
			IsActive:        true,
		},
		{
			Name:            "Maria Santos",
			Email:           "maria@teste.com",
			Password:        "$2a$10$VqHtLyVZF5gqz8f8aMc7U.Q8Q8H5Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q", // senha: 123456
			Phone:           "(11) 88888-8888",
			Plan:            "Premium",
			FarmName:        "Fazenda Santa Maria",
			FarmAddress:     "Rodovia BR-050, Km 125 - Interior/MG",
			FarmArea:        500.0,
			FarmCoordinates: "-19.9167, -43.9345",
			IsActive:        true,
		},
		{
			Name:            "Carlos Oliveira",
			Email:           "carlos@teste.com",
			Password:        "$2a$10$VqHtLyVZF5gqz8f8aMc7U.Q8Q8H5Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q8Q", // senha: 123456
			Phone:           "(11) 77777-7777",
			Plan:            "Enterprise",
			FarmName:        "AgroTech Oliveira",
			FarmAddress:     "Fazenda Modelo, s/n - Interior/GO",
			FarmArea:        1200.0,
			FarmCoordinates: "-16.6869, -49.2648",
			IsActive:        true,
		},
	}

	for _, user := range defaultUsers {
		result := DB.Create(&user)
		if result.Error != nil {
			log.Printf("Error creating default user %s: %v", user.Email, result.Error)
		} else {
			log.Printf("Created default user: %s", user.Email)
		}
	}
}

// GetDB returns the database instance
func GetDB() *gorm.DB {
	return DB
}
