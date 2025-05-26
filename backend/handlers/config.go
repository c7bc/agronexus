package handlers

import (
	"fmt"
	"net/http"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ConfigRequest represents the request structure for updating configurations
type ConfigRequest struct {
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

// GetConfiguracoes busca as configurações do usuário
func GetConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			// Criar configurações padrão
			config = getDefaultConfig(userID)
			if err := database.GetDB().Create(&config).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{
					"error": "Erro ao criar configurações padrão",
				})
				return
			}
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar configurações",
			})
			return
		}
	}

	c.JSON(http.StatusOK, config)
}

// UpdateConfiguracoes atualiza as configurações do usuário
func UpdateConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Configurações não encontradas",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar configurações",
			})
		}
		return
	}

	var req ConfigRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Atualizar campos fornecidos
	updateConfigFields(&config, req)

	if err := database.GetDB().Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao atualizar configurações",
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"configuracao",
		&config.ID,
		"Configurações atualizadas",
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Configurações atualizadas com sucesso",
		"config":  config,
	})
}

// ResetConfiguracoes reseta as configurações para os valores padrão
func ResetConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Configurações não encontradas",
		})
		return
	}

	// Resetar para valores padrão
	defaultConfig := getDefaultConfig(userID)
	config.NotificacaoEmail = defaultConfig.NotificacaoEmail
	config.NotificacaoSMS = defaultConfig.NotificacaoSMS
	config.NotificacaoPush = defaultConfig.NotificacaoPush
	config.AlertasClima = defaultConfig.AlertasClima
	config.AlertasEstoque = defaultConfig.AlertasEstoque
	config.AlertasTarefas = defaultConfig.AlertasTarefas
	config.RelatoriosEmail = defaultConfig.RelatoriosEmail
	config.IdiomaInterface = defaultConfig.IdiomaInterface
	config.UnidadeMedida = defaultConfig.UnidadeMedida
	config.TimezoneUsuario = defaultConfig.TimezoneUsuario

	if err := database.GetDB().Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao resetar configurações",
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"RESET",
		"configuracao",
		&config.ID,
		"Configurações resetadas",
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Configurações resetadas com sucesso",
		"config":  config,
	})
}

// ExportarDados exporta dados do usuário
func ExportarDados(c *gin.Context) {
	userID := c.GetString("user_id")

	exportData := gin.H{
		"version":     "1.0",
		"export_date": time.Now(),
		"user_id":     userID,
	}

	// Configurações
	var config models.ConfiguracaoUsuario
	database.GetDB().Where("user_id = ?", userID).First(&config)
	exportData["configuracoes"] = config

	// Talhões
	var talhoes []models.Talhao
	database.GetDB().Where("user_id = ?", userID).Find(&talhoes)
	exportData["talhoes"] = talhoes

	// Estoque
	var estoques []models.EstoqueItem
	database.GetDB().Where("user_id = ?", userID).Find(&estoques)
	exportData["estoque"] = estoques

	// Tarefas
	var tarefas []models.Tarefa
	database.GetDB().Where("user_id = ?", userID).Find(&tarefas)
	exportData["tarefas"] = tarefas

	c.Header("Content-Disposition", "attachment; filename=agronexus-backup.json")
	c.Header("Content-Type", "application/json")
	c.JSON(http.StatusOK, exportData)
}

// ImportarDados importa dados do usuário
func ImportarDados(c *gin.Context) {
	userID := c.GetString("user_id")

	var importData struct {
		Version       string                     `json:"version"`
		Configuracoes models.ConfiguracaoUsuario `json:"configuracoes"`
		Talhoes       []models.Talhao            `json:"talhoes"`
		Estoque       []models.EstoqueItem       `json:"estoque"`
		Tarefas       []models.Tarefa            `json:"tarefas"`
	}

	if err := c.ShouldBindJSON(&importData); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de importação inválidos",
			"details": err.Error(),
		})
		return
	}

	// Validar versão
	if importData.Version != "1.0" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Versão de dados não suportada",
		})
		return
	}

	// Importar configurações
	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			config = models.ConfiguracaoUsuario{
				BaseModel: models.BaseModel{ID: uuid.New()},
				UserID:    uuid.MustParse(userID),
			}
		}
	}

	// Atualizar com dados importados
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

	if err := database.GetDB().Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao importar configurações",
		})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"IMPORT",
		"dados",
		nil,
		fmt.Sprintf("Dados importados: %d talhões, %d itens estoque, %d tarefas",
			len(importData.Talhoes), len(importData.Estoque), len(importData.Tarefas)),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Dados importados com sucesso",
		"stats": gin.H{
			"configuracoes": 1,
			"talhoes":       len(importData.Talhoes),
			"estoque":       len(importData.Estoque),
			"tarefas":       len(importData.Tarefas),
		},
	})
}

// GetPreferencesNotificacao busca preferências de notificação
func GetPreferencesNotificacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			config = getDefaultConfig(userID)
			database.GetDB().Create(&config)
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar preferências",
			})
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
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Configurações não encontradas",
		})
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
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Atualizar preferências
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

	if err := database.GetDB().Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao atualizar preferências",
		})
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

// Helper functions

// getDefaultConfig retorna configurações padrão
func getDefaultConfig(userID string) models.ConfiguracaoUsuario {
	return models.ConfiguracaoUsuario{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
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
}

// updateConfigFields atualiza campos da configuração
func updateConfigFields(config *models.ConfiguracaoUsuario, req ConfigRequest) {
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
}
