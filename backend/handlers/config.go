package handlers

import (
	"agronexus-backend/database"
	"agronexus-backend/models"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// GetConfiguracoes busca as configurações do usuário
func GetConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			// Criar configurações padrão se não existirem
			config = models.ConfiguracaoUsuario{
				UserID:           uuid.MustParse(userID),
				NotificacaoEmail: true,
				NotificacaoSMS:   false,
				NotificacaoPush:  true,
				AlertasClima:     true,
				AlertasEstoque:   true,
				AlertasTarefas:   true,
				RelatoriosEmail:  true,
				IdiomaInterface:  "pt-BR",
				UnidadeMedida:    "metric",
				TimezoneUsuario:  "America/Sao_Paulo",
			}

			if err := database.DB.Create(&config).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar configurações padrão"})
				return
			}
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
	}

	c.JSON(http.StatusOK, config)
}

// AtualizarConfiguracoes atualiza as configurações do usuário
func AtualizarConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Configurações não encontradas"})
		return
	}

	var req struct {
		NotificacaoEmail *bool   `json:"notificacao_email"`
		NotificacaoSMS   *bool   `json:"notificacao_sms"`
		NotificacaoPush  *bool   `json:"notificacao_push"`
		AlertasClima     *bool   `json:"alertas_clima"`
		AlertasEstoque   *bool   `json:"alertas_estoque"`
		AlertasTarefas   *bool   `json:"alertas_tarefas"`
		RelatoriosEmail  *bool   `json:"relatorios_email"`
		IdiomaInterface  *string `json:"idioma_interface"`
		UnidadeMedida    *string `json:"unidade_medida"`
		TimezoneUsuario  *string `json:"timezone_usuario"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Atualizar campos opcionais
	if req.NotificacaoEmail != nil {
		config.NotificacaoEmail = *req.NotificacaoEmail
	}
	if req.NotificacaoSMS != nil {
		config.NotificacaoSMS = *req.NotificacaoSMS
	}
	if req.NotificacaoPush != nil {
		config.NotificacaoPush = *req.NotificacaoPush
	}
	if req.AlertasClima != nil {
		config.AlertasClima = *req.AlertasClima
	}
	if req.AlertasEstoque != nil {
		config.AlertasEstoque = *req.AlertasEstoque
	}
	if req.AlertasTarefas != nil {
		config.AlertasTarefas = *req.AlertasTarefas
	}
	if req.RelatoriosEmail != nil {
		config.RelatoriosEmail = *req.RelatoriosEmail
	}
	if req.IdiomaInterface != nil {
		config.IdiomaInterface = *req.IdiomaInterface
	}
	if req.UnidadeMedida != nil {
		config.UnidadeMedida = *req.UnidadeMedida
	}
	if req.TimezoneUsuario != nil {
		config.TimezoneUsuario = *req.TimezoneUsuario
	}

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar configurações"})
		return
	}

	c.JSON(http.StatusOK, config)
}

// UpdateConfiguracoes atualiza as configurações do usuário
func UpdateConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Configurações não encontradas"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
		}
		return
	}

	var req struct {
		NotificacaoEmail *bool   `json:"notificacao_email"`
		NotificacaoSMS   *bool   `json:"notificacao_sms"`
		NotificacaoPush  *bool   `json:"notificacao_push"`
		AlertasClima     *bool   `json:"alertas_clima"`
		AlertasEstoque   *bool   `json:"alertas_estoque"`
		AlertasTarefas   *bool   `json:"alertas_tarefas"`
		RelatoriosEmail  *bool   `json:"relatorios_email"`
		IdiomaInterface  *string `json:"idioma_interface"`
		UnidadeMedida    *string `json:"unidade_medida"`
		TimezoneUsuario  *string `json:"timezone_usuario"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Atualizar campos opcionais
	if req.NotificacaoEmail != nil {
		config.NotificacaoEmail = *req.NotificacaoEmail
	}
	if req.NotificacaoSMS != nil {
		config.NotificacaoSMS = *req.NotificacaoSMS
	}
	if req.NotificacaoPush != nil {
		config.NotificacaoPush = *req.NotificacaoPush
	}
	if req.AlertasClima != nil {
		config.AlertasClima = *req.AlertasClima
	}
	if req.AlertasEstoque != nil {
		config.AlertasEstoque = *req.AlertasEstoque
	}
	if req.AlertasTarefas != nil {
		config.AlertasTarefas = *req.AlertasTarefas
	}
	if req.RelatoriosEmail != nil {
		config.RelatoriosEmail = *req.RelatoriosEmail
	}
	if req.IdiomaInterface != nil {
		config.IdiomaInterface = *req.IdiomaInterface
	}
	if req.UnidadeMedida != nil {
		config.UnidadeMedida = *req.UnidadeMedida
	}
	if req.TimezoneUsuario != nil {
		config.TimezoneUsuario = *req.TimezoneUsuario
	}

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar configurações"})
		return
	}

	c.JSON(http.StatusOK, config)
}

// ResetarConfiguracoes reseta as configurações para os valores padrão
func ResetarConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Configurações não encontradas"})
		return
	}

	// Resetar para valores padrão
	config.NotificacaoEmail = true
	config.NotificacaoSMS = false
	config.NotificacaoPush = true
	config.AlertasClima = true
	config.AlertasEstoque = true
	config.AlertasTarefas = true
	config.RelatoriosEmail = true
	config.IdiomaInterface = "pt-BR"
	config.UnidadeMedida = "metric"
	config.TimezoneUsuario = "America/Sao_Paulo"

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao resetar configurações"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Configurações resetadas com sucesso", "config": config})
}

// ResetConfiguracoes reseta as configurações para os valores padrão
func ResetConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Configurações não encontradas"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
		}
		return
	}

	// Resetar para valores padrão
	config.NotificacaoEmail = true
	config.NotificacaoSMS = false
	config.NotificacaoPush = true
	config.AlertasClima = true
	config.AlertasEstoque = true
	config.AlertasTarefas = true
	config.RelatoriosEmail = true
	config.IdiomaInterface = "pt-BR"
	config.UnidadeMedida = "metric"
	config.TimezoneUsuario = "America/Sao_Paulo"

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao resetar configurações"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Configurações resetadas com sucesso",
		"config":  config,
	})
}

// ExportarDados exporta dados do usuário
func ExportarDados(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	database.DB.Where("user_id = ?", userID).First(&config)

	var talhoes []models.Talhao
	database.DB.Where("user_id = ?", userID).Find(&talhoes)

	var estoques []models.EstoqueItem
	database.DB.Where("user_id = ?", userID).Find(&estoques)

	var tarefas []models.Tarefa
	database.DB.Where("user_id = ?", userID).Find(&tarefas)

	var relatorios []models.Relatorio
	database.DB.Where("user_id = ?", userID).Find(&relatorios)

	exportData := gin.H{
		"configuracoes": config,
		"talhoes":       talhoes,
		"estoque":       estoques,
		"tarefas":       tarefas,
		"relatorios":    relatorios,
		"data_export":   "agronexus-export",
	}

	c.Header("Content-Disposition", "attachment; filename=agronexus-dados.json")
	c.Header("Content-Type", "application/json")
	c.JSON(http.StatusOK, exportData)
}

// ImportarDados importa dados do usuário
func ImportarDados(c *gin.Context) {
	userID := c.GetString("user_id")

	var importData struct {
		Configuracoes models.ConfiguracaoUsuario `json:"configuracoes"`
		Talhoes       []models.Talhao            `json:"talhoes"`
		Estoque       []models.EstoqueItem       `json:"estoque"`
		Tarefas       []models.Tarefa            `json:"tarefas"`
		Relatorios    []models.Relatorio         `json:"relatorios"`
	}

	if err := c.ShouldBindJSON(&importData); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Buscar configurações existentes ou criar novas
	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			config = models.ConfiguracaoUsuario{
				UserID: uuid.MustParse(userID),
			}
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
	}

	// Atualizar configurações com dados importados
	config.NotificacaoEmail = importData.Configuracoes.NotificacaoEmail
	config.NotificacaoSMS = importData.Configuracoes.NotificacaoSMS
	config.NotificacaoPush = importData.Configuracoes.NotificacaoPush
	config.AlertasClima = importData.Configuracoes.AlertasClima
	config.AlertasEstoque = importData.Configuracoes.AlertasEstoque
	config.AlertasTarefas = importData.Configuracoes.AlertasTarefas
	config.RelatoriosEmail = importData.Configuracoes.RelatoriosEmail
	config.IdiomaInterface = importData.Configuracoes.IdiomaInterface
	config.UnidadeMedida = importData.Configuracoes.UnidadeMedida
	config.TimezoneUsuario = importData.Configuracoes.TimezoneUsuario

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao salvar configurações"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Dados importados com sucesso"})
}

// ExportarConfiguracoes exporta dados do usuário
func ExportarConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Configurações não encontradas"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
		}
		return
	}

	exportData := gin.H{
		"version":       "1.0",
		"export_date":   time.Now(),
		"configuracoes": config,
	}

	c.Header("Content-Disposition", "attachment; filename=configuracoes_agronexus.json")
	c.JSON(http.StatusOK, exportData)
}

// ImportarConfiguracoes importa dados do usuário
func ImportarConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var importData struct {
		Version       string                     `json:"version"`
		ExportDate    time.Time                  `json:"export_date"`
		Configuracoes models.ConfiguracaoUsuario `json:"configuracoes"`
	}

	if err := c.ShouldBindJSON(&importData); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Buscar configurações existentes ou criar novas
	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			config = models.ConfiguracaoUsuario{
				UserID: uuid.MustParse(userID),
			}
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
	}

	// Atualizar configurações com dados importados
	config.NotificacaoEmail = importData.Configuracoes.NotificacaoEmail
	config.NotificacaoSMS = importData.Configuracoes.NotificacaoSMS
	config.NotificacaoPush = importData.Configuracoes.NotificacaoPush
	config.AlertasClima = importData.Configuracoes.AlertasClima
	config.AlertasEstoque = importData.Configuracoes.AlertasEstoque
	config.AlertasTarefas = importData.Configuracoes.AlertasTarefas
	config.RelatoriosEmail = importData.Configuracoes.RelatoriosEmail
	config.IdiomaInterface = importData.Configuracoes.IdiomaInterface
	config.UnidadeMedida = importData.Configuracoes.UnidadeMedida
	config.TimezoneUsuario = importData.Configuracoes.TimezoneUsuario

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao salvar configurações"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Dados importados com sucesso"})
}

// GetPreferencesNotificacao busca preferências de notificação
func GetPreferencesNotificacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			// Criar configurações padrão se não existirem
			config = models.ConfiguracaoUsuario{
				UserID:           uuid.MustParse(userID),
				NotificacaoEmail: true,
				NotificacaoSMS:   false,
				NotificacaoPush:  true,
				AlertasClima:     true,
				AlertasEstoque:   true,
				AlertasTarefas:   true,
				RelatoriosEmail:  true,
			}

			if err := database.DB.Create(&config).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar configurações padrão"})
				return
			}
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
	}

	preferences := gin.H{
		"notificacao_email": config.NotificacaoEmail,
		"notificacao_sms":   config.NotificacaoSMS,
		"notificacao_push":  config.NotificacaoPush,
		"alertas_clima":     config.AlertasClima,
		"alertas_estoque":   config.AlertasEstoque,
		"alertas_tarefas":   config.AlertasTarefas,
		"relatorios_email":  config.RelatoriosEmail,
	}

	c.JSON(http.StatusOK, preferences)
}

// UpdatePreferencesNotificacao atualiza preferências de notificação
func UpdatePreferencesNotificacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.DB.Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Configurações não encontradas"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
		}
		return
	}

	var req struct {
		NotificacaoEmail *bool `json:"notificacao_email"`
		NotificacaoSMS   *bool `json:"notificacao_sms"`
		NotificacaoPush  *bool `json:"notificacao_push"`
		AlertasClima     *bool `json:"alertas_clima"`
		AlertasEstoque   *bool `json:"alertas_estoque"`
		AlertasTarefas   *bool `json:"alertas_tarefas"`
		RelatoriosEmail  *bool `json:"relatorios_email"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Atualizar apenas as preferências de notificação
	if req.NotificacaoEmail != nil {
		config.NotificacaoEmail = *req.NotificacaoEmail
	}
	if req.NotificacaoSMS != nil {
		config.NotificacaoSMS = *req.NotificacaoSMS
	}
	if req.NotificacaoPush != nil {
		config.NotificacaoPush = *req.NotificacaoPush
	}
	if req.AlertasClima != nil {
		config.AlertasClima = *req.AlertasClima
	}
	if req.AlertasEstoque != nil {
		config.AlertasEstoque = *req.AlertasEstoque
	}
	if req.AlertasTarefas != nil {
		config.AlertasTarefas = *req.AlertasTarefas
	}
	if req.RelatoriosEmail != nil {
		config.RelatoriosEmail = *req.RelatoriosEmail
	}

	if err := database.DB.Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar preferências"})
		return
	}

	preferences := gin.H{
		"notificacao_email": config.NotificacaoEmail,
		"notificacao_sms":   config.NotificacaoSMS,
		"notificacao_push":  config.NotificacaoPush,
		"alertas_clima":     config.AlertasClima,
		"alertas_estoque":   config.AlertasEstoque,
		"alertas_tarefas":   config.AlertasTarefas,
		"relatorios_email":  config.RelatoriosEmail,
	}

	c.JSON(http.StatusOK, gin.H{
		"message":     "Preferências atualizadas com sucesso",
		"preferences": preferences,
	})
}
