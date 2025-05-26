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
	PreferenciasNotif *models.PreferenciasNotificacao `json:"preferencias_notificacao"`
	IdiomaInterface   *string                         `json:"idioma_interface"`
	UnidadeMedida     *string                         `json:"unidade_medida"`
	TimezoneUsuario   *string                         `json:"timezone_usuario"`
}

// getDefaultConfig retorna configurações padrão
func getDefaultConfig(userID string) models.ConfiguracaoUsuario {
	userUUID, _ := uuid.Parse(userID) // Em um cenário real, o erro de Parse deve ser tratado
	return models.ConfiguracaoUsuario{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID: userUUID,
		PreferenciasNotif: models.PreferenciasNotificacao{
			Email: models.PreferenciasCanalNotificacao{
				AlertasClima: true, Relatorios: true, Tarefas: false, Estoque: true, Sistema: true,
			},
			SMS: models.PreferenciasCanalNotificacao{
				AlertasClima: true, Relatorios: false, Tarefas: false, Estoque: false, Sistema: false,
			},
			Push: models.PreferenciasCanalNotificacao{
				AlertasClima: true, Relatorios: true, Tarefas: true, Estoque: true, Sistema: true,
			},
		},
		IdiomaInterface: "pt-BR",
		UnidadeMedida:   "metric",
		TimezoneUsuario: "America/Sao_Paulo",
	}
}

// updateConfigFields atualiza campos da configuração
func updateConfigFields(config *models.ConfiguracaoUsuario, req ConfigRequest) {
	if req.PreferenciasNotif != nil {
		config.PreferenciasNotif = *req.PreferenciasNotif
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

// GetConfiguracoes busca as configurações do usuário
func GetConfiguracoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			// Criar configurações padrão
			defaultCfg := getDefaultConfig(userID)
			if errCreate := database.GetDB().Create(&defaultCfg).Error; errCreate != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar configurações padrão"})
				return
			}
			config = defaultCfg // Usa a configuração padrão recém-criada
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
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
			// Se não existir, cria uma configuração padrão primeiro
			defaultCfg := getDefaultConfig(userID)
			if errCreate := database.GetDB().Create(&defaultCfg).Error; errCreate != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao inicializar configurações do usuário"})
				return
			}
			config = defaultCfg
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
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
	config.UpdatedAt = time.Now()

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
		if err == gorm.ErrRecordNotFound {
			// Se não existir, cria uma configuração padrão e a retorna
			defaultCfg := getDefaultConfig(userID)
			if errCreate := database.GetDB().Create(&defaultCfg).Error; errCreate != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao resetar e criar configurações padrão"})
				return
			}
			c.JSON(http.StatusOK, gin.H{
				"message": "Configurações resetadas para o padrão (criada nova).",
				"config":  defaultCfg,
			})
			return
		}
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Configurações não encontradas para resetar",
		})
		return
	}

	// Resetar para valores padrão
	defaultConfig := getDefaultConfig(userID) // Pega os valores padrão
	config.PreferenciasNotif = defaultConfig.PreferenciasNotif
	config.IdiomaInterface = defaultConfig.IdiomaInterface
	config.UnidadeMedida = defaultConfig.UnidadeMedida
	config.TimezoneUsuario = defaultConfig.TimezoneUsuario
	config.UpdatedAt = time.Now() // Atualiza o timestamp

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
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de importação inválidos", "details": err.Error()})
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
			config = getDefaultConfig(userID) // Cria uma nova se não existir
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações existentes"})
			return
		}
	}

	// Atualizar com dados importados
	config.PreferenciasNotif = importData.Configuracoes.PreferenciasNotif
	config.IdiomaInterface = importData.Configuracoes.IdiomaInterface
	config.UnidadeMedida = importData.Configuracoes.UnidadeMedida
	config.TimezoneUsuario = importData.Configuracoes.TimezoneUsuario
	config.UpdatedAt = time.Now()

	if err := database.GetDB().Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao importar configurações"})
		return
	}

	// TODO: Implementar importação de Talhoes, Estoque, Tarefas com devida validação e tratamento de conflitos.
	// Por ora, apenas logamos a intenção.

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"IMPORT",
		"dados",
		nil,
		fmt.Sprintf("Dados importados: %d talhões, %d itens estoque, %d tarefas. Configurações atualizadas.",
			len(importData.Talhoes), len(importData.Estoque), len(importData.Tarefas)),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Configurações importadas com sucesso. Outros dados requerem processamento adicional.",
		"stats": gin.H{
			"configuracoes_atualizadas": 1,
			"talhoes_para_importar":     len(importData.Talhoes),
			"estoque_para_importar":     len(importData.Estoque),
			"tarefas_para_importar":     len(importData.Tarefas),
		},
	})
}

// GetPreferencesNotificacao busca preferências de notificação
func GetPreferencesNotificacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			defaultCfg := getDefaultConfig(userID)
			if errCreate := database.GetDB().Create(&defaultCfg).Error; errCreate != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao inicializar configurações do usuário"})
				return
			}
			config = defaultCfg
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
	}

	c.JSON(http.StatusOK, config.PreferenciasNotif)
}

// UpdatePreferencesNotificacao atualiza preferências de notificação
func UpdatePreferencesNotificacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			defaultCfg := getDefaultConfig(userID)
			if errCreate := database.GetDB().Create(&defaultCfg).Error; errCreate != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao inicializar configurações do usuário"})
				return
			}
			config = defaultCfg
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar configurações"})
			return
		}
	}

	var req models.PreferenciasNotificacao // Espera o objeto completo de preferências
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	config.PreferenciasNotif = req
	config.UpdatedAt = time.Now()

	if err := database.GetDB().Save(&config).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar preferências de notificação"})
		return
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"configuracao_notificacao",
		&config.ID,
		"Preferências de notificação atualizadas",
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message":     "Preferências de notificação atualizadas com sucesso",
		"preferences": config.PreferenciasNotif,
	})
}
