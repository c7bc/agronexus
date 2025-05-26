package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// EstoqueItemRequest represents the request structure for creating/updating inventory items
type EstoqueItemRequest struct {
	Nome          string     `json:"nome" binding:"required,min=2,max=100"`
	Categoria     string     `json:"categoria" binding:"required"`
	Subcategoria  string     `json:"subcategoria" binding:"max=50"`
	Quantidade    float64    `json:"quantidade" binding:"required,gte=0"`
	QuantidadeMin float64    `json:"quantidade_minima" binding:"gte=0"`
	QuantidadeMax float64    `json:"quantidade_maxima" binding:"gte=0"`
	Unidade       string     `json:"unidade" binding:"required"`
	PrecoUnitario float64    `json:"preco_unitario" binding:"gte=0"`
	Fornecedor    string     `json:"fornecedor" binding:"max=100"`
	NumeroLote    string     `json:"numero_lote" binding:"max=50"`
	DataValidade  *time.Time `json:"data_validade"`
	DataCompra    *time.Time `json:"data_compra"`
	Localizacao   string     `json:"localizacao" binding:"max=100"`
	CodigoBarras  string     `json:"codigo_barras" binding:"max=50"`
	NotaFiscal    string     `json:"nota_fiscal" binding:"max=50"`
	Status        string     `json:"status" binding:"oneof=Disponível Reservado Vencido Esgotado"`
}

// MovimentacaoRequest represents the request structure for stock movements
type MovimentacaoRequest struct {
	EstoqueItemID *string   `json:"estoque_item_id"`
	TalhaoID      *string   `json:"talhao_id"`
	Tipo          string    `json:"tipo" binding:"required,oneof=Entrada Saída Transferência Ajuste Perda"`
	Quantidade    float64   `json:"quantidade" binding:"required,gt=0"`
	PrecoUnitario float64   `json:"preco_unitario" binding:"gte=0"`
	DataMovimento time.Time `json:"data_movimento" binding:"required"`
	Responsavel   string    `json:"responsavel" binding:"required,min=2,max=100"`
	Observacao    string    `json:"observacao" binding:"max=500"`
	TipoDocumento string    `json:"tipo_documento" binding:"max=50"`
	NumeroDoc     string    `json:"numero_documento" binding:"max=50"`
}

// UpdateEstoqueItemRequest represents the request for updating inventory items
type UpdateEstoqueItemRequest struct {
	Nome          string     `json:"nome" binding:"omitempty,min=2,max=100"`
	Categoria     string     `json:"categoria" binding:"omitempty"`
	Subcategoria  string     `json:"subcategoria" binding:"omitempty,max=50"`
	Quantidade    *float64   `json:"quantidade" binding:"omitempty,gte=0"`
	QuantidadeMin *float64   `json:"quantidade_minima" binding:"omitempty,gte=0"`
	QuantidadeMax *float64   `json:"quantidade_maxima" binding:"omitempty,gte=0"`
	Unidade       string     `json:"unidade" binding:"omitempty"`
	PrecoUnitario *float64   `json:"preco_unitario" binding:"omitempty,gte=0"`
	Fornecedor    string     `json:"fornecedor" binding:"omitempty,max=100"`
	NumeroLote    string     `json:"numero_lote" binding:"omitempty,max=50"`
	DataValidade  *time.Time `json:"data_validade"`
	DataCompra    *time.Time `json:"data_compra"`
	Localizacao   string     `json:"localizacao" binding:"omitempty,max=100"`
	CodigoBarras  string     `json:"codigo_barras" binding:"omitempty,max=50"`
	NotaFiscal    string     `json:"nota_fiscal" binding:"omitempty,max=50"`
	Status        string     `json:"status" binding:"omitempty,oneof=Disponível Reservado Vencido Esgotado"`
}

// EstoqueResponse represents the response structure for inventory items
type EstoqueResponse struct {
	models.EstoqueItem
	QuantidadeDisponivel decimal.Decimal `json:"quantidade_disponivel"`
	ValorTotal           decimal.Decimal `json:"valor_total"`
	DiasVencimento       *int            `json:"dias_vencimento"`
	StatusAlerta         string          `json:"status_alerta"`
}

// GetEstoqueItens returns all inventory items for the current user with filters and pagination
func GetEstoqueItens(c *gin.Context) {
	userID := c.GetString("user_id")

	// Parse query parameters
	categoria := c.Query("categoria")
	subcategoria := c.Query("subcategoria")
	status := c.Query("status")
	localizacao := c.Query("localizacao")
	fornecedor := c.Query("fornecedor")
	search := c.Query("search")
	vencimentoProximo := c.Query("vencimento_proximo") == "true"
	estoqueMinimo := c.Query("estoque_minimo") == "true"

	// Pagination
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 50
	}
	offset := (page - 1) * limit

	// Sorting
	sortBy := c.DefaultQuery("sort_by", "created_at")
	sortOrder := c.DefaultQuery("sort_order", "desc")

	// Validate sort parameters
	validSortFields := []string{"nome", "categoria", "quantidade", "preco_unitario", "data_validade", "created_at", "updated_at"}
	if !utils.Contains(validSortFields, sortBy) {
		sortBy = "created_at"
	}
	if sortOrder != "asc" && sortOrder != "desc" {
		sortOrder = "desc"
	}

	// Build query
	query := database.GetDB().Where("user_id = ?", userID)

	// Apply filters
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}
	if subcategoria != "" {
		query = query.Where("subcategoria = ?", subcategoria)
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if localizacao != "" {
		query = query.Where("localizacao ILIKE ?", "%"+localizacao+"%")
	}
	if fornecedor != "" {
		query = query.Where("fornecedor ILIKE ?", "%"+fornecedor+"%")
	}
	if search != "" {
		searchPattern := "%" + search + "%"
		query = query.Where(
			"nome ILIKE ? OR categoria ILIKE ? OR subcategoria ILIKE ? OR fornecedor ILIKE ? OR numero_lote ILIKE ?",
			searchPattern, searchPattern, searchPattern, searchPattern, searchPattern,
		)
	}
	if vencimentoProximo {
		proximoVencimento := time.Now().AddDate(0, 0, 30) // 30 dias
		query = query.Where("data_validade IS NOT NULL AND data_validade <= ?", proximoVencimento)
	}
	if estoqueMinimo {
		query = query.Where("quantidade <= quantidade_minima AND quantidade_minima > 0")
	}

	// Count total records
	var total int64
	countQuery := query
	countQuery.Model(&models.EstoqueItem{}).Count(&total)

	// Get items with pagination and sorting
	var itens []models.EstoqueItem
	result := query.
		Order(fmt.Sprintf("%s %s", sortBy, sortOrder)).
		Limit(limit).
		Offset(offset).
		Find(&itens)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao buscar itens do estoque",
		})
		return
	}

	// Build response with additional fields
	var response []EstoqueResponse
	for _, item := range itens {
		itemResponse := EstoqueResponse{
			EstoqueItem:          item,
			QuantidadeDisponivel: item.Quantidade,
			ValorTotal:           item.Quantidade.Mul(item.PrecoUnitario),
			StatusAlerta:         calculateEstoqueStatusAlerta(item),
		}

		// Calculate days to expiration
		if item.DataValidade != nil {
			days := int(time.Until(*item.DataValidade).Hours() / 24)
			itemResponse.DiasVencimento = &days
		}

		response = append(response, itemResponse)
	}

	// Calculate pagination metadata
	totalPages := int((total + int64(limit) - 1) / int64(limit))

	c.JSON(http.StatusOK, gin.H{
		"data": response,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total":        total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
		},
		"filters_applied": gin.H{
			"categoria":          categoria,
			"subcategoria":       subcategoria,
			"status":             status,
			"localizacao":        localizacao,
			"fornecedor":         fornecedor,
			"search":             search,
			"vencimento_proximo": vencimentoProximo,
			"estoque_minimo":     estoqueMinimo,
		},
	})
}

// GetEstoqueItem returns a specific inventory item with detailed information
func GetEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")
	itemID := c.Param("id")

	var item models.EstoqueItem
	result := database.GetDB().
		Where("id = ? AND user_id = ?", itemID, userID).
		Preload("Movimentacoes", func(db *gorm.DB) *gorm.DB {
			return db.Order("data_movimento DESC").Limit(20)
		}).
		First(&item)

	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Item do estoque não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar item do estoque",
			})
		}
		return
	}

	// Build detailed response
	response := EstoqueResponse{
		EstoqueItem:          item,
		QuantidadeDisponivel: item.Quantidade,
		ValorTotal:           item.Quantidade.Mul(item.PrecoUnitario),
		StatusAlerta:         calculateEstoqueStatusAlerta(item),
	}

	// Calculate days to expiration
	if item.DataValidade != nil {
		days := int(time.Until(*item.DataValidade).Hours() / 24)
		response.DiasVencimento = &days
	}

	// Get movement statistics
	var totalEntradas, totalSaidas decimal.Decimal
	database.GetDB().Model(&models.Movimentacao{}).
		Where("estoque_item_id = ? AND tipo = 'Entrada'", itemID).
		Select("COALESCE(SUM(quantidade), 0)").
		Scan(&totalEntradas)

	database.GetDB().Model(&models.Movimentacao{}).
		Where("estoque_item_id = ? AND tipo = 'Saída'", itemID).
		Select("COALESCE(SUM(quantidade), 0)").
		Scan(&totalSaidas)

	// Get last movement
	var ultimaMovimentacao models.Movimentacao
	database.GetDB().Where("estoque_item_id = ?", itemID).
		Order("data_movimento DESC").
		First(&ultimaMovimentacao)

	c.JSON(http.StatusOK, gin.H{
		"item": response,
		"estatisticas": gin.H{
			"total_entradas":      totalEntradas,
			"total_saidas":        totalSaidas,
			"ultima_movimentacao": ultimaMovimentacao.DataMovimento,
		},
	})
}

// CreateEstoqueItem creates a new inventory item with comprehensive validation
func CreateEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")

	var req EstoqueItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Additional validations
	if err := validateEstoqueItemRequest(req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}

	// Parse user ID
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "ID de usuário inválido",
		})
		return
	}

	// Check if item with same name and lot already exists
	var existingItem models.EstoqueItem
	if req.NumeroLote != "" {
		result := database.GetDB().Where(
			"user_id = ? AND nome = ? AND numero_lote = ?",
			userID, req.Nome, req.NumeroLote,
		).First(&existingItem)

		if result.Error == nil {
			c.JSON(http.StatusConflict, gin.H{
				"error": "Item com mesmo nome e lote já existe",
			})
			return
		}
	}

	// Start database transaction
	tx := database.GetDB().Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao iniciar transação",
		})
		return
	}

	// Create new inventory item
	item := models.EstoqueItem{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:        userUUID,
		Nome:          strings.TrimSpace(req.Nome),
		Categoria:     req.Categoria,
		Subcategoria:  req.Subcategoria,
		Quantidade:    decimal.NewFromFloat(req.Quantidade),
		QuantidadeMin: decimal.NewFromFloat(req.QuantidadeMin),
		QuantidadeMax: decimal.NewFromFloat(req.QuantidadeMax),
		Unidade:       req.Unidade,
		PrecoUnitario: decimal.NewFromFloat(req.PrecoUnitario),
		PrecoTotal:    decimal.NewFromFloat(req.PrecoUnitario * req.Quantidade),
		Fornecedor:    req.Fornecedor,
		NumeroLote:    req.NumeroLote,
		DataValidade:  req.DataValidade,
		DataCompra:    req.DataCompra,
		Localizacao:   req.Localizacao,
		CodigoBarras:  req.CodigoBarras,
		NotaFiscal:    req.NotaFiscal,
		Status:        getDefaultEstoqueStatus(req.Status),
	}

	if err := tx.Create(&item).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao criar item do estoque",
		})
		return
	}

	// Create initial stock movement (entry)
	if req.Quantidade > 0 {
		movimento := models.Movimentacao{
			BaseModel: models.BaseModel{
				ID: uuid.New(),
			},
			UserID:        userUUID,
			EstoqueItemID: &item.ID,
			Tipo:          "Entrada",
			Quantidade:    decimal.NewFromFloat(req.Quantidade),
			PrecoUnitario: decimal.NewFromFloat(req.PrecoUnitario),
			ValorTotal:    decimal.NewFromFloat(req.PrecoUnitario * req.Quantidade),
			DataMovimento: time.Now(),
			Responsavel:   "Sistema",
			Observacao:    "Entrada inicial do item",
			TipoDocumento: req.NotaFiscal,
			NumeroDoc:     req.NotaFiscal,
		}

		if err := tx.Create(&movimento).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao criar movimentação inicial",
			})
			return
		}
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao finalizar criação do item",
		})
		return
	}

	// Log activity
	database.LogActivity(
		userUUID,
		"CREATE",
		"estoque_item",
		&item.ID,
		fmt.Sprintf("Item criado: %s", item.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Item criado com sucesso",
		"item":    item,
	})
}

// UpdateEstoqueItem updates an existing inventory item
func UpdateEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")
	itemID := c.Param("id")

	var item models.EstoqueItem
	result := database.GetDB().Where("id = ? AND user_id = ?", itemID, userID).First(&item)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Item do estoque não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar item do estoque",
			})
		}
		return
	}

	var req UpdateEstoqueItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Store original values for change tracking
	originalQuantidade := item.Quantidade

	// Update only provided fields
	updates := make(map[string]interface{})
	if req.Nome != "" {
		updates["nome"] = strings.TrimSpace(req.Nome)
	}
	if req.Categoria != "" {
		updates["categoria"] = req.Categoria
	}
	if req.Subcategoria != "" {
		updates["subcategoria"] = req.Subcategoria
	}
	if req.Quantidade != nil {
		updates["quantidade"] = decimal.NewFromFloat(*req.Quantidade)
	}
	if req.QuantidadeMin != nil {
		updates["quantidade_min"] = decimal.NewFromFloat(*req.QuantidadeMin)
	}
	if req.QuantidadeMax != nil {
		updates["quantidade_max"] = decimal.NewFromFloat(*req.QuantidadeMax)
	}
	if req.Unidade != "" {
		updates["unidade"] = req.Unidade
	}
	if req.PrecoUnitario != nil {
		updates["preco_unitario"] = decimal.NewFromFloat(*req.PrecoUnitario)
	}
	if req.Fornecedor != "" {
		updates["fornecedor"] = req.Fornecedor
	}
	if req.NumeroLote != "" {
		updates["numero_lote"] = req.NumeroLote
	}
	if req.DataValidade != nil {
		updates["data_validade"] = req.DataValidade
	}
	if req.DataCompra != nil {
		updates["data_compra"] = req.DataCompra
	}
	if req.Localizacao != "" {
		updates["localizacao"] = req.Localizacao
	}
	if req.CodigoBarras != "" {
		updates["codigo_barras"] = req.CodigoBarras
	}
	if req.NotaFiscal != "" {
		updates["nota_fiscal"] = req.NotaFiscal
	}
	if req.Status != "" {
		updates["status"] = req.Status
	}

	// Calculate new total price if quantity or unit price changed
	if req.Quantidade != nil || req.PrecoUnitario != nil {
		newQuantidade := item.Quantidade
		newPrecoUnitario := item.PrecoUnitario

		if req.Quantidade != nil {
			newQuantidade = decimal.NewFromFloat(*req.Quantidade)
		}
		if req.PrecoUnitario != nil {
			newPrecoUnitario = decimal.NewFromFloat(*req.PrecoUnitario)
		}

		updates["preco_total"] = newQuantidade.Mul(newPrecoUnitario)
	}

	updates["updated_at"] = time.Now()

	// Start transaction
	tx := database.GetDB().Begin()

	// Update item
	result = tx.Model(&item).Updates(updates)
	if result.Error != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao atualizar item do estoque",
		})
		return
	}

	// Create adjustment movement if quantity changed
	if req.Quantidade != nil {
		newQuantidade := decimal.NewFromFloat(*req.Quantidade)
		if !originalQuantidade.Equal(newQuantidade) {
			diferenca := newQuantidade.Sub(originalQuantidade)
			tipoMovimento := "Ajuste"
			observacao := fmt.Sprintf("Ajuste de estoque: %s para %s",
				originalQuantidade.String(), newQuantidade.String())

			movimento := models.Movimentacao{
				BaseModel: models.BaseModel{
					ID: uuid.New(),
				},
				UserID:        item.UserID,
				EstoqueItemID: &item.ID,
				Tipo:          tipoMovimento,
				Quantidade:    diferenca.Abs(),
				DataMovimento: time.Now(),
				Responsavel:   "Sistema",
				Observacao:    observacao,
			}

			if err := tx.Create(&movimento).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{
					"error": "Erro ao criar movimentação de ajuste",
				})
				return
			}
		}
	}

	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao finalizar atualização",
		})
		return
	}

	// Fetch updated item
	database.GetDB().Where("id = ?", itemID).First(&item)

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"UPDATE",
		"estoque_item",
		&item.ID,
		fmt.Sprintf("Item atualizado: %s", item.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Item atualizado com sucesso",
		"item":    item,
	})
}

// DeleteEstoqueItem deletes an inventory item with validation
func DeleteEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")
	itemID := c.Param("id")

	var item models.EstoqueItem
	result := database.GetDB().Where("id = ? AND user_id = ?", itemID, userID).First(&item)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Item do estoque não encontrado",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar item do estoque",
			})
		}
		return
	}

	// Check if item has movements
	var movementCount int64
	database.GetDB().Model(&models.Movimentacao{}).
		Where("estoque_item_id = ?", itemID).
		Count(&movementCount)

	var message string
	if movementCount > 0 {
		// Soft delete - just mark as inactive
		updates := map[string]interface{}{
			"status":     "Inativo",
			"updated_at": time.Now(),
		}

		result = database.GetDB().Model(&item).Updates(updates)
		if result.Error != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao desativar item do estoque",
			})
			return
		}

		message = "Item desativado com sucesso (possui movimentações)"
	} else {
		// Hard delete if no movements
		result = database.GetDB().Delete(&item)
		if result.Error != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao excluir item do estoque",
			})
			return
		}

		message = "Item excluído com sucesso"
	}

	// Log activity
	userUUID, _ := uuid.Parse(userID)
	database.LogActivity(
		userUUID,
		"DELETE",
		"estoque_item",
		&item.ID,
		fmt.Sprintf("Item removido: %s", item.Nome),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusOK, gin.H{
		"message": message,
	})
}

// CreateMovimentacao creates a new stock movement with validation
func CreateMovimentacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var req MovimentacaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Dados de entrada inválidos",
			"details": err.Error(),
		})
		return
	}

	// Parse user ID
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "ID de usuário inválido",
		})
		return
	}

	// Start transaction
	tx := database.GetDB().Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao iniciar transação",
		})
		return
	}

	// Create movement
	movimento := models.Movimentacao{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		UserID:        userUUID,
		Tipo:          req.Tipo,
		Quantidade:    decimal.NewFromFloat(req.Quantidade),
		PrecoUnitario: decimal.NewFromFloat(req.PrecoUnitario),
		ValorTotal:    decimal.NewFromFloat(req.PrecoUnitario * req.Quantidade),
		DataMovimento: req.DataMovimento,
		Responsavel:   strings.TrimSpace(req.Responsavel),
		Observacao:    req.Observacao,
		TipoDocumento: req.TipoDocumento,
		NumeroDoc:     req.NumeroDoc,
	}

	// Parse and validate item ID if provided
	if req.EstoqueItemID != nil {
		estoqueUUID, err := uuid.Parse(*req.EstoqueItemID)
		if err != nil {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "ID do item de estoque inválido",
			})
			return
		}

		// Verify item exists and belongs to user
		var item models.EstoqueItem
		if err := tx.Where("id = ? AND user_id = ?", estoqueUUID, userID).First(&item).Error; err != nil {
			tx.Rollback()
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{
					"error": "Item de estoque não encontrado",
				})
			} else {
				c.JSON(http.StatusInternalServerError, gin.H{
					"error": "Erro ao validar item de estoque",
				})
			}
			return
		}

		movimento.EstoqueItemID = &estoqueUUID

		// Validate stock availability for outgoing movements
		if req.Tipo == "Saída" || req.Tipo == "Transferência" || req.Tipo == "Perda" {
			if item.Quantidade.LessThan(decimal.NewFromFloat(req.Quantidade)) {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{
					"error":                 "Quantidade insuficiente em estoque",
					"quantidade_atual":      item.Quantidade,
					"quantidade_solicitada": req.Quantidade,
				})
				return
			}
		}

		// Update item quantity
		var novaQuantidade decimal.Decimal
		switch req.Tipo {
		case "Entrada":
			novaQuantidade = item.Quantidade.Add(decimal.NewFromFloat(req.Quantidade))
		case "Saída", "Transferência", "Perda":
			novaQuantidade = item.Quantidade.Sub(decimal.NewFromFloat(req.Quantidade))
		case "Ajuste":
			novaQuantidade = decimal.NewFromFloat(req.Quantidade)
		}

		// Update item
		updates := map[string]interface{}{
			"quantidade": novaQuantidade,
			"updated_at": time.Now(),
		}

		// Update status based on quantity
		if novaQuantidade.IsZero() {
			updates["status"] = "Esgotado"
		} else if novaQuantidade.LessThanOrEqual(item.QuantidadeMin) && !item.QuantidadeMin.IsZero() {
			updates["status"] = "Estoque Baixo"
		} else {
			updates["status"] = "Disponível"
		}

		if err := tx.Model(&item).Updates(updates).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao atualizar quantidade do item",
			})
			return
		}
	}

	// Parse and validate talhao ID if provided
	if req.TalhaoID != nil {
		talhaoUUID, err := uuid.Parse(*req.TalhaoID)
		if err != nil {
			tx.Rollback()
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "ID do talhão inválido",
			})
			return
		}

		// Verify talhao exists and belongs to user
		var talhao models.Talhao
		if err := tx.Where("id = ? AND user_id = ?", talhaoUUID, userID).First(&talhao).Error; err != nil {
			tx.Rollback()
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{
					"error": "Talhão não encontrado",
				})
			} else {
				c.JSON(http.StatusInternalServerError, gin.H{
					"error": "Erro ao validar talhão",
				})
			}
			return
		}

		movimento.TalhaoID = &talhaoUUID
	}

	// Create movement record
	if err := tx.Create(&movimento).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao criar movimentação",
		})
		return
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao finalizar movimentação",
		})
		return
	}

	// Load relationships for response
	database.GetDB().
		Preload("EstoqueItem").
		Preload("Talhao").
		Where("id = ?", movimento.ID).
		First(&movimento)

	// Log activity
	database.LogActivity(
		userUUID,
		"CREATE",
		"movimentacao",
		&movimento.ID,
		fmt.Sprintf("Movimentação criada: %s - %s", movimento.Tipo, movimento.Quantidade.String()),
		c.ClientIP(),
		c.GetHeader("User-Agent"),
	)

	c.JSON(http.StatusCreated, gin.H{
		"message":      "Movimentação criada com sucesso",
		"movimentacao": movimento,
	})
}

// GetMovimentacoes returns stock movements for the current user with filters
func GetMovimentacoes(c *gin.Context) {
	userID := c.GetString("user_id")

	// Parse query parameters
	itemID := c.Query("item_id")
	talhaoID := c.Query("talhao_id")
	tipo := c.Query("tipo")
	responsavel := c.Query("responsavel")
	dataInicio := c.Query("data_inicio")
	dataFim := c.Query("data_fim")

	// Pagination
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 50
	}
	offset := (page - 1) * limit

	// Build query
	query := database.GetDB().Where("user_id = ?", userID)

	// Apply filters
	if itemID != "" {
		query = query.Where("estoque_item_id = ?", itemID)
	}
	if talhaoID != "" {
		query = query.Where("talhao_id = ?", talhaoID)
	}
	if tipo != "" {
		query = query.Where("tipo = ?", tipo)
	}
	if responsavel != "" {
		query = query.Where("responsavel ILIKE ?", "%"+responsavel+"%")
	}
	if dataInicio != "" {
		if startDate, err := time.Parse("2006-01-02", dataInicio); err == nil {
			query = query.Where("data_movimento >= ?", startDate)
		}
	}
	if dataFim != "" {
		if endDate, err := time.Parse("2006-01-02", dataFim); err == nil {
			endDate = endDate.AddDate(0, 0, 1) // Include full day
			query = query.Where("data_movimento < ?", endDate)
		}
	}

	// Count total records
	var total int64
	query.Model(&models.Movimentacao{}).Count(&total)

	// Get movements with relationships
	var movimentacoes []models.Movimentacao
	result := query.
		Preload("EstoqueItem").
		Preload("Talhao").
		Order("data_movimento DESC").
		Limit(limit).
		Offset(offset).
		Find(&movimentacoes)

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Erro ao buscar movimentações",
		})
		return
	}

	// Calculate pagination metadata
	totalPages := int((total + int64(limit) - 1) / int64(limit))

	c.JSON(http.StatusOK, gin.H{
		"data": movimentacoes,
		"pagination": gin.H{
			"current_page": page,
			"per_page":     limit,
			"total":        total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
		},
	})
}

// GetMovimentacao returns a specific movement
func GetMovimentacao(c *gin.Context) {
	userID := c.GetString("user_id")
	movimentacaoID := c.Param("id")

	var movimento models.Movimentacao
	result := database.GetDB().
		Where("id = ? AND user_id = ?", movimentacaoID, userID).
		Preload("EstoqueItem").
		Preload("Talhao").
		First(&movimento)

	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Movimentação não encontrada",
			})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Erro ao buscar movimentação",
			})
		}
		return
	}

	c.JSON(http.StatusOK, movimento)
}

// CategoryStats represents statistics about inventory categories
type CategoryStats struct {
	Categoria string `json:"categoria"`
	Count     int64  `json:"count"`
}

// GetEstoqueStats returns comprehensive inventory statistics
func GetEstoqueStats(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats struct {
		TotalItens           int64                 `json:"total_itens"`
		ItensAtivos          int64                 `json:"itens_ativos"`
		ItensAbaixoMinimo    int64                 `json:"itens_abaixo_minimo"`
		ItensVencidos        int64                 `json:"itens_vencidos"`
		ItensProximoVenc     int64                 `json:"itens_proximo_vencimento"`
		ValorTotalEstoque    decimal.Decimal       `json:"valor_total_estoque"`
		MovimentacoesHoje    int64                 `json:"movimentacoes_hoje"`
		MovimentacoesMes     int64                 `json:"movimentacoes_mes"`
		CategoriasMaisUsadas []CategoryStats       `json:"categorias_mais_usadas"`
		MovimentacaoRecente  []models.Movimentacao `json:"movimentacoes_recentes"`
	}

	// Total items
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Count(&stats.TotalItens)

	// Active items
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND status != 'Inativo'", userID).
		Count(&stats.ItensAtivos)

	// Items below minimum stock
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade <= quantidade_minima AND quantidade_minima > 0", userID).
		Count(&stats.ItensAbaixoMinimo)

	// Expired items
	now := time.Now()
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND data_validade IS NOT NULL AND data_validade < ?", userID, now).
		Count(&stats.ItensVencidos)

	// Items expiring soon (30 days)
	proximoVencimento := now.AddDate(0, 0, 30)
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ? AND data_validade IS NOT NULL AND data_validade BETWEEN ? AND ?",
			userID, now, proximoVencimento).
		Count(&stats.ItensProximoVenc)

	// Total stock value
	database.GetDB().Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(quantidade * preco_unitario), 0)").
		Scan(&stats.ValorTotalEstoque)

	// Movements today
	today := time.Now().Format("2006-01-02")
	database.GetDB().Model(&models.Movimentacao{}).
		Where("user_id = ? AND DATE(data_movimento) = ?", userID, today).
		Count(&stats.MovimentacoesHoje)

	// Most used categories
	// CategoryStats is already defined earlier in the file, so we can use it directly
	database.GetDB().Model(&models.EstoqueItem{}).
		Select("categoria, COUNT(*) as count").
		Where("user_id = ? AND status != 'Inativo'", userID).
		Group("categoria").
		Order("count DESC").
		Limit(5).
		Scan(&stats.CategoriasMaisUsadas)

	// Recent movements
	database.GetDB().
		Preload("EstoqueItem").
		Preload("Talhao").
		Where("user_id = ?", userID).
		Order("data_movimento DESC").
		Limit(10).
		Find(&stats.MovimentacaoRecente)

	c.JSON(http.StatusOK, stats)
}

// GetEstoqueAlertas returns inventory alerts
func GetEstoqueAlertas(c *gin.Context) {
	userID := c.GetString("user_id")

	type AlertaEstoque struct {
		ID             uuid.UUID       `json:"id"`
		Nome           string          `json:"nome"`
		Categoria      string          `json:"categoria"`
		Quantidade     decimal.Decimal `json:"quantidade"`
		EstoqueMinimo  decimal.Decimal `json:"estoque_minimo"`
		Unidade        string          `json:"unidade"`
		Localizacao    string          `json:"localizacao"`
		Tipo           string          `json:"tipo"`
		Severidade     string          `json:"severidade"`
		DiasVencimento *int            `json:"dias_vencimento,omitempty"`
		DataValidade   *time.Time      `json:"data_validade,omitempty"`
	}

	var alertas []AlertaEstoque

	// Items with low stock
	var itensEstoqueBaixo []models.EstoqueItem
	database.GetDB().
		Where("user_id = ? AND quantidade <= quantidade_minima AND quantidade_minima > 0", userID).
		Find(&itensEstoqueBaixo)

	for _, item := range itensEstoqueBaixo {
		severity := "Média"
		if item.Quantidade.LessThanOrEqual(item.QuantidadeMin.Div(decimal.NewFromInt(2))) {
			severity = "Alta"
		}
		if item.Quantidade.IsZero() {
			severity = "Crítica"
		}

		alertas = append(alertas, AlertaEstoque{
			ID:            item.ID,
			Nome:          item.Nome,
			Categoria:     item.Categoria,
			Quantidade:    item.Quantidade,
			EstoqueMinimo: item.QuantidadeMin,
			Unidade:       item.Unidade,
			Localizacao:   item.Localizacao,
			Tipo:          "Estoque Baixo",
			Severidade:    severity,
		})
	}

	// Items expiring soon
	now := time.Now()
	proximoVencimento := now.AddDate(0, 0, 30)

	var itensVencimento []models.EstoqueItem
	database.GetDB().
		Where("user_id = ? AND data_validade IS NOT NULL AND data_validade BETWEEN ? AND ?",
			userID, now, proximoVencimento).
		Find(&itensVencimento)

	for _, item := range itensVencimento {
		days := int(time.Until(*item.DataValidade).Hours() / 24)
		severity := "Baixa"

		if days <= 7 {
			severity = "Alta"
		} else if days <= 15 {
			severity = "Média"
		}

		alertas = append(alertas, AlertaEstoque{
			ID:             item.ID,
			Nome:           item.Nome,
			Categoria:      item.Categoria,
			Quantidade:     item.Quantidade,
			Unidade:        item.Unidade,
			Localizacao:    item.Localizacao,
			Tipo:           "Vencimento Próximo",
			Severidade:     severity,
			DiasVencimento: &days,
			DataValidade:   item.DataValidade,
		})
	}

	// Expired items
	var itensVencidos []models.EstoqueItem
	database.GetDB().
		Where("user_id = ? AND data_validade IS NOT NULL AND data_validade < ?", userID, now).
		Find(&itensVencidos)

	for _, item := range itensVencidos {
		days := int(time.Since(*item.DataValidade).Hours() / 24)

		alertas = append(alertas, AlertaEstoque{
			ID:             item.ID,
			Nome:           item.Nome,
			Categoria:      item.Categoria,
			Quantidade:     item.Quantidade,
			Unidade:        item.Unidade,
			Localizacao:    item.Localizacao,
			Tipo:           "Vencido",
			Severidade:     "Crítica",
			DiasVencimento: &days,
			DataValidade:   item.DataValidade,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"alertas": alertas,
		"total":   len(alertas),
	})
}

// GetCategoriasEstoque returns available inventory categories
func GetCategoriasEstoque(c *gin.Context) {
	userID := c.GetString("user_id")

	var categorias []string
	database.GetDB().Model(&models.EstoqueItem{}).
		Distinct("categoria").
		Where("user_id = ? AND categoria != ''", userID).
		Pluck("categoria", &categorias)

	// Default categories if none exist
	if len(categorias) == 0 {
		categorias = []string{
			"Sementes",
			"Fertilizantes",
			"Defensivos",
			"Equipamentos",
			"Combustível",
			"Ferramentas",
			"Medicamentos Veterinários",
			"Ração",
			"Materiais de Construção",
			"Outros",
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"categorias": categorias,
	})
}

// GetRelatorioEstoque generates comprehensive inventory report
func GetRelatorioEstoque(c *gin.Context) {
	userID := c.GetString("user_id")

	// Get all items with current status
	var itens []models.EstoqueItem
	database.GetDB().Where("user_id = ?", userID).Find(&itens)

	// Calculate summary statistics
	totalItens := len(itens)
	var valorTotal decimal.Decimal
	itensBaixoEstoque := 0
	itensVencidos := 0
	itensProximoVenc := 0

	now := time.Now()
	proximoVencimento := now.AddDate(0, 0, 30)

	categorias := make(map[string]struct {
		Quantidade int
		Valor      decimal.Decimal
	})

	for _, item := range itens {
		valorItem := item.Quantidade.Mul(item.PrecoUnitario)
		valorTotal = valorTotal.Add(valorItem)

		if !item.QuantidadeMin.IsZero() && item.Quantidade.LessThanOrEqual(item.QuantidadeMin) {
			itensBaixoEstoque++
		}

		if item.DataValidade != nil {
			if item.DataValidade.Before(now) {
				itensVencidos++
			} else if item.DataValidade.Before(proximoVencimento) {
				itensProximoVenc++
			}
		}

		// Group by category
		if cat, exists := categorias[item.Categoria]; exists {
			cat.Quantidade++
			cat.Valor = cat.Valor.Add(valorItem)
			categorias[item.Categoria] = cat
		} else {
			categorias[item.Categoria] = struct {
				Quantidade int
				Valor      decimal.Decimal
			}{
				Quantidade: 1,
				Valor:      valorItem,
			}
		}
	}

	// Get recent movements
	var movimentacoes []models.Movimentacao
	database.GetDB().
		Preload("EstoqueItem").
		Where("user_id = ?", userID).
		Order("data_movimento DESC").
		Limit(20).
		Find(&movimentacoes)

	relatorio := gin.H{
		"resumo": gin.H{
			"data_geracao":             time.Now(),
			"total_itens":              totalItens,
			"valor_total_estoque":      valorTotal,
			"itens_baixo_estoque":      itensBaixoEstoque,
			"itens_vencidos":           itensVencidos,
			"itens_proximo_vencimento": itensProximoVenc,
			"eficiencia_estoque":       calculateEfficiency(itensBaixoEstoque, totalItens),
		},
		"categorias":             categorias,
		"itens":                  itens,
		"movimentacoes_recentes": movimentacoes,
	}

	c.JSON(http.StatusOK, relatorio)
}

// Helper functions

// validateEstoqueItemRequest validates the inventory item request
func validateEstoqueItemRequest(req EstoqueItemRequest) error {
	validCategories := []string{
		"Sementes", "Fertilizantes", "Defensivos", "Equipamentos",
		"Combustível", "Ferramentas", "Medicamentos Veterinários",
		"Ração", "Materiais de Construção", "Outros",
	}

	if !utils.Contains(validCategories, req.Categoria) {
		return fmt.Errorf("categoria inválida: %s", req.Categoria)
	}

	if req.QuantidadeMin > 0 && req.QuantidadeMax > 0 && req.QuantidadeMin > req.QuantidadeMax {
		return fmt.Errorf("quantidade mínima não pode ser maior que a máxima")
	}

	if req.DataValidade != nil && req.DataValidade.Before(time.Now()) {
		return fmt.Errorf("data de validade não pode ser no passado")
	}

	return nil
}

// getDefaultEstoqueStatus returns the default status for an item
func getDefaultEstoqueStatus(status string) string {
	if status == "" {
		return "Disponível"
	}
	return status
}

// calculateEstoqueStatusAlerta calculates alert status for an item
func calculateEstoqueStatusAlerta(item models.EstoqueItem) string {
	now := time.Now()

	// Check if expired
	if item.DataValidade != nil && item.DataValidade.Before(now) {
		return "vencido"
	}

	// Check if expiring soon (30 days)
	if item.DataValidade != nil {
		daysUntilExpiry := int(time.Until(*item.DataValidade).Hours() / 24)
		if daysUntilExpiry <= 7 {
			return "vencimento_critico"
		} else if daysUntilExpiry <= 30 {
			return "vencimento_proximo"
		}
	}

	// Check stock level
	if item.Quantidade.IsZero() {
		return "esgotado"
	}

	if !item.QuantidadeMin.IsZero() && item.Quantidade.LessThanOrEqual(item.QuantidadeMin) {
		if item.Quantidade.LessThanOrEqual(item.QuantidadeMin.Div(decimal.NewFromInt(2))) {
			return "estoque_critico"
		}
		return "estoque_baixo"
	}

	return "normal"
}

// calculateEfficiency calculates inventory management efficiency
func calculateEfficiency(lowStockItems, totalItems int) float64 {
	if totalItems == 0 {
		return 100.0
	}

	efficiency := float64(totalItems-lowStockItems) / float64(totalItems) * 100
	if efficiency < 0 {
		efficiency = 0
	}

	return efficiency
}
