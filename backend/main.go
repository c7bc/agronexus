package main

import (
	"log"
	"os"
	"strings"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/handlers"
	"agronexus-backend/middleware"
	"agronexus-backend/services"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	// Carregar variáveis de ambiente
	if err := godotenv.Load(); err != nil {
		log.Println("Arquivo .env não encontrado, usando variáveis do sistema")
	}

	if strings.TrimSpace(os.Getenv("JWT_SECRET")) == "" {
		log.Fatal("JWT_SECRET é obrigatório para iniciar a API")
	}

	// Conectar ao banco de dados
	if err := database.Connect(); err != nil {
		log.Fatal("Erro ao conectar com o banco de dados:", err)
	}

	// Inicializar serviços
	weatherService := services.NewWeatherService()
	electricService := services.NewElectricService()

	// Log de inicialização dos serviços
	log.Println("Serviço meteorológico inicializado")
	log.Println("Serviço ElectricSQL inicializado")

	// Configurar modo do Gin
	mode := os.Getenv("GIN_MODE")
	if mode == "" {
		mode = "debug"
	}
	gin.SetMode(mode)

	// Criar instância do router
	r := gin.New()

	// Aplicar middleware global
	r.Use(middleware.LoggerMiddleware())
	r.Use(gin.Recovery())
	r.Use(middleware.CORSMiddleware())

	// Rotas públicas (sem autenticação)
	public := r.Group("/api/v1")
	{
		// Autenticação
		public.POST("/auth/login", handlers.Login)
		public.POST("/auth/register", handlers.Register)
		public.POST("/auth/refresh", handlers.RefreshToken)

		// Health check
		public.GET("/health", func(c *gin.Context) {
			dbStatus := "connected"
			if database.GetDB() == nil {
				dbStatus = "disconnected"
			}

			weatherStatus := "available"
			if weatherService == nil {
				weatherStatus = "unavailable"
			}

			electricStatus := "available"
			if electricService == nil {
				electricStatus = "unavailable"
			}

			c.JSON(200, gin.H{
				"status":    "ok",
				"message":   "AgroNexus Backend is running",
				"version":   "1.0.0",
				"timestamp": time.Now().UTC().Format(time.RFC3339),
				"services": gin.H{
					"database":     dbStatus,
					"weather":      weatherStatus,
					"electric_sql": electricStatus,
				},
				"endpoints": gin.H{
					"auth":      "/api/v1/auth",
					"talhoes":   "/api/v1/talhoes",
					"estoque":   "/api/v1/estoque",
					"tarefas":   "/api/v1/tarefas",
					"clima":     "/api/v1/clima",
					"analytics": "/api/v1/analytics",
				},
			})
		})
	}

	// Rotas protegidas (com autenticação)
	protected := r.Group("/api/v1")
	protected.Use(middleware.AuthMiddleware())
	{
		// Perfil do usuário
		auth := protected.Group("/auth")
		{
			auth.GET("/profile", handlers.GetProfile)
			auth.PUT("/profile", handlers.UpdateProfile)
			auth.POST("/change-password", handlers.ChangePassword)
			auth.POST("/logout", handlers.Logout)
		}

		// Gestão de Talhões (Fazendas) - core handlers only
		talhoes := protected.Group("/talhoes")
		{
			talhoes.GET("", handlers.GetTalhoes)
			talhoes.POST("", handlers.CreateTalhao)
			talhoes.GET("/stats", handlers.GetTalhaoStats)
			talhoes.GET("/:id", handlers.GetTalhao)
			talhoes.PUT("/:id", handlers.UpdateTalhao)
			talhoes.DELETE("/:id", handlers.DeleteTalhao)
		}

		// Gestão de Estoque - core handlers only
		estoque := protected.Group("/estoque")
		{
			estoque.GET("/itens", handlers.GetEstoqueItens)
			estoque.POST("/itens", handlers.CreateEstoqueItem)
			estoque.GET("/itens/:id", handlers.GetEstoqueItem)
			estoque.PUT("/itens/:id", handlers.UpdateEstoqueItem)
			estoque.DELETE("/itens/:id", handlers.DeleteEstoqueItem)
			estoque.GET("/alertas", handlers.GetEstoqueAlertas)
			estoque.GET("/categorias", handlers.GetCategoriasEstoque)

			// Movimentações
			estoque.GET("/movimentacoes", handlers.GetMovimentacoes)
			estoque.POST("/movimentacoes", handlers.CreateMovimentacao)
			estoque.GET("/movimentacoes/:id", handlers.GetMovimentacao)
		}

		// Gestão de Tarefas - core handlers only
		tarefas := protected.Group("/tarefas")
		{
			tarefas.GET("", handlers.GetTarefas)
			tarefas.POST("", handlers.CreateTarefa)
			tarefas.GET("/:id", handlers.GetTarefa)
			tarefas.PUT("/:id", handlers.UpdateTarefa)
			tarefas.DELETE("/:id", handlers.DeleteTarefa)
			tarefas.PATCH("/:id/status", handlers.UpdateTarefaStatus)
			tarefas.GET("/estatisticas", handlers.GetTarefasEstatisticas)
			tarefas.GET("/calendario", handlers.GetTarefasCalendario)
			tarefas.GET("/hoje", handlers.GetTarefasHoje)
		}

		// Clima e Irrigação - core handlers only
		clima := protected.Group("/clima")
		{
			clima.GET("/dados", handlers.GetDadosClimaticos)
			clima.POST("/dados", handlers.CreateDadosClimaticos)
			clima.GET("/dados/:id", handlers.GetDadosClimatico)
			clima.PUT("/dados/:id", handlers.UpdateDadosClimaticos)
			clima.DELETE("/dados/:id", handlers.DeleteDadosClimaticos)
			clima.GET("/dados/previsao", handlers.GetPrevisaoTempo)

			// Sistemas de irrigação
			clima.GET("/irrigacao", handlers.GetSistemasIrrigacao)
			clima.POST("/irrigacao", handlers.CreateSistemaIrrigacao)
			clima.GET("/irrigacao/:id", handlers.GetSistemaIrrigacao)
			clima.PUT("/irrigacao/:id", handlers.UpdateSistemaIrrigacao)
			clima.DELETE("/irrigacao/:id", handlers.DeleteSistemaIrrigacao)
			clima.POST("/irrigacao/:id/ativar", handlers.AtivarSistemaIrrigacao)
			clima.POST("/irrigacao/:id/desativar", handlers.DesativarSistemaIrrigacao)

			// Alertas climáticos
			clima.GET("/alertas", handlers.GetAlertasClimaticos)
			clima.POST("/alertas", handlers.CreateAlertaClimatico)
			clima.GET("/alertas/:id", handlers.GetAlertaClimatico)
			clima.PUT("/alertas/:id", handlers.UpdateAlertaClimatico)
			clima.DELETE("/alertas/:id", handlers.DeleteAlertaClimatico)
			clima.GET("/estatisticas", handlers.GetClimaEstatisticas)
		}

		// Relatórios e Analytics - core handlers only
		relatorios := protected.Group("/relatorios")
		{
			relatorios.GET("", handlers.GetRelatorios)
			relatorios.POST("", handlers.CreateRelatorio)
			relatorios.GET("/:id", handlers.GetRelatorio)
			relatorios.PUT("/:id", handlers.UpdateRelatorio)
			relatorios.DELETE("/:id", handlers.DeleteRelatorio)
		}

		// Dashboard e Analytics
		analytics := protected.Group("/analytics")
		{
			analytics.GET("/dashboard", handlers.GetDashboardData)
			analytics.GET("/financeiro", handlers.GetAnalyticsFinanceiro)
		}

		// Gestão Financeira
		financeiro := protected.Group("/financeiro")
		{
			financeiro.GET("/transacoes", handlers.GetTransacoesFinanceiras)
			financeiro.POST("/transacoes", handlers.CreateTransacaoFinanceira)
			financeiro.GET("/transacoes/:id", handlers.GetTransacaoFinanceira)
			financeiro.PUT("/transacoes/:id", handlers.UpdateTransacaoFinanceira)
			financeiro.DELETE("/transacoes/:id", handlers.DeleteTransacaoFinanceira)
			financeiro.GET("/receitas", handlers.GetReceitas)
			financeiro.GET("/despesas", handlers.GetDespesas)
			financeiro.GET("/fluxo-caixa", handlers.GetFluxoCaixa)
			financeiro.GET("/balanco", handlers.GetBalanco)
			financeiro.GET("/margem-lucro", handlers.GetMargemLucro)
			financeiro.POST("/orcamento", handlers.CreateOrcamento)
			financeiro.GET("/orcamentos", handlers.GetOrcamentos)
		}

		// Configurações - core handlers only
		config := protected.Group("/config")
		{
			config.GET("", handlers.GetConfiguracoes)
			config.PUT("", handlers.UpdateConfiguracoes)
			config.POST("/reset", handlers.ResetConfiguracoes)
			config.GET("/notificacoes", handlers.GetPreferencesNotificacao)
			config.PUT("/notificacoes", handlers.UpdatePreferencesNotificacao)
		}

		// Sincronização ElectricSQL
		sync := protected.Group("/sync")
		{
			sync.GET("/status", func(c *gin.Context) {
				status := electricService.GetSyncStatus()
				c.JSON(200, status)
			})
			sync.POST("/force", func(c *gin.Context) {
				err := electricService.ForceSync()
				if err != nil {
					c.JSON(500, gin.H{"error": err.Error()})
					return
				}
				c.JSON(200, gin.H{"message": "Sincronização forçada iniciada"})
			})
		}
	}

	// Middleware para capturar rotas não encontradas
	r.NoRoute(func(c *gin.Context) {
		c.JSON(404, gin.H{
			"error":   "Endpoint não encontrado",
			"path":    c.Request.URL.Path,
			"method":  c.Request.Method,
			"suggest": "Consulte a documentação da API em /api/v1/health",
		})
	})

	// Configurar porta do servidor
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("=================================")
	log.Printf("🚀 AgroNexus Backend Iniciado")
	log.Printf("=================================")
	log.Printf("Porta: %s", port)
	log.Printf("Ambiente: %s", gin.Mode())
	log.Printf("Base URL: http://localhost:%s/api/v1", port)
	log.Printf("Health Check: http://localhost:%s/api/v1/health", port)
	log.Printf("=================================")

	// Iniciar servidor
	if err := r.Run(":" + port); err != nil {
		log.Fatal("Erro ao iniciar o servidor:", err)
	}
}
