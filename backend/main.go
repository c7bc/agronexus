package main

import (
	"agronexus-backend/database"
	"agronexus-backend/handlers"
	"agronexus-backend/middleware"
	"log"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	// Carregar variáveis de ambiente
	if err := godotenv.Load(); err != nil {
		log.Println("Arquivo .env não encontrado, usando variáveis do sistema")
	}

	// Conectar ao banco de dados
	if err := database.Connect(); err != nil {
		log.Fatal("Erro ao conectar com o banco de dados:", err)
	}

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

		// Health check
		public.GET("/health", func(c *gin.Context) {
			c.JSON(200, gin.H{
				"status":  "ok",
				"message": "AgroNexus Backend is running",
				"version": "1.0.0",
			})
		})
	}

	// Rotas protegidas (com autenticação)
	protected := r.Group("/api/v1")
	protected.Use(middleware.AuthMiddleware())
	{
		// Perfil do usuário
		protected.GET("/auth/profile", handlers.GetProfile)
		protected.PUT("/auth/profile", handlers.UpdateProfile)
		protected.POST("/auth/change-password", handlers.ChangePassword)

		// Gestão de Talhões (Fazendas)
		talhoes := protected.Group("/talhoes")
		{
			talhoes.GET("", handlers.GetTalhoes)
			talhoes.POST("", handlers.CreateTalhao)
			talhoes.GET("/:id", handlers.GetTalhao)
			talhoes.PUT("/:id", handlers.UpdateTalhao)
			talhoes.DELETE("/:id", handlers.DeleteTalhao)
			talhoes.GET("/estatisticas", handlers.GetTalhoesEstatisticas)
		}

		// Gestão de Estoque
		estoque := protected.Group("/estoque")
		{
			// Itens
			estoque.GET("/itens", handlers.GetEstoqueItens)
			estoque.POST("/itens", handlers.CreateEstoqueItem)
			estoque.GET("/itens/:id", handlers.GetEstoqueItem)
			estoque.PUT("/itens/:id", handlers.UpdateEstoqueItem)
			estoque.DELETE("/itens/:id", handlers.DeleteEstoqueItem)

			// Movimentações
			estoque.GET("/movimentacoes", handlers.GetMovimentacoes)
			estoque.POST("/movimentacoes", handlers.CreateMovimentacao)
			estoque.GET("/movimentacoes/:id", handlers.GetMovimentacao)
			estoque.PUT("/movimentacoes/:id", handlers.UpdateMovimentacao)
			estoque.DELETE("/movimentacoes/:id", handlers.DeleteMovimentacao)

			// Estatísticas e alertas
			estoque.GET("/estatisticas", handlers.GetEstoqueEstatisticas)
			estoque.GET("/alertas", handlers.GetEstoqueAlertas)
		}

		// Gestão de Tarefas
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
		}

		// Clima e Irrigação
		clima := protected.Group("/clima")
		{
			// Dados climáticos
			clima.GET("/dados", handlers.GetDadosClimaticos)
			clima.POST("/dados", handlers.CreateDadosClimaticos)
			clima.GET("/dados/:id", handlers.GetDadosClimatico)
			clima.PUT("/dados/:id", handlers.UpdateDadosClimaticos)
			clima.DELETE("/dados/:id", handlers.DeleteDadosClimaticos)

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

			// Estatísticas
			clima.GET("/estatisticas", handlers.GetClimaEstatisticas)
		}

		// Relatórios e Analytics
		relatorios := protected.Group("/relatorios")
		{
			relatorios.GET("", handlers.GetRelatorios)
			relatorios.POST("", handlers.CreateRelatorio)
			relatorios.GET("/:id", handlers.GetRelatorio)
			relatorios.PUT("/:id", handlers.UpdateRelatorio)
			relatorios.DELETE("/:id", handlers.DeleteRelatorio)
		}

		// KPIs e Indicadores
		analytics := protected.Group("/analytics")
		{
			analytics.GET("/kpis", handlers.GetKPIs)
		}

		// Configurações
		config := protected.Group("/config")
		{
			config.GET("", handlers.GetConfiguracoes)
			config.PUT("", handlers.UpdateConfiguracoes)
			config.POST("/reset", handlers.ResetConfiguracoes)
			config.GET("/export", handlers.ExportarConfiguracoes)
			config.POST("/import", handlers.ImportarConfiguracoes)
			config.GET("/notificacoes", handlers.GetPreferencesNotificacao)
			config.PUT("/notificacoes", handlers.UpdatePreferencesNotificacao)
		}
	}

	// Configurar porta do servidor
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Servidor iniciado na porta %s", port)
	log.Printf("Ambiente: %s", gin.Mode())
	log.Printf("Base URL: http://localhost:%s/api/v1", port)

	// Iniciar servidor
	if err := r.Run(":" + port); err != nil {
		log.Fatal("Erro ao iniciar o servidor:", err)
	}
}
