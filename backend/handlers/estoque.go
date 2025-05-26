package handlers

import (
	"net/http"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type EstoqueItemRequest struct {
	Nome          string     `json:"nome" binding:"required"`
	Categoria     string     `json:"categoria" binding:"required"`
	Quantidade    float64    `json:"quantidade" binding:"required"`
	Unidade       string     `json:"unidade" binding:"required"`
	EstoqueMinimo float64    `json:"estoque_minimo"`
	Preco         float64    `json:"preco"`
	Fornecedor    string     `json:"fornecedor"`
	DataValidade  *time.Time `json:"data_validade"`
	Localizacao   string     `json:"localizacao"`
	Lote          string     `json:"lote"`
}

type MovimentacaoRequest struct {
	EstoqueItemID *string   `json:"estoque_item_id"`
	TalhaoID      *string   `json:"talhao_id"`
	Tipo          string    `json:"tipo" binding:"required"` // Entrada, Saída
	Quantidade    float64   `json:"quantidade" binding:"required"`
	DataMovimento time.Time `json:"data_movimento" binding:"required"`
	Responsavel   string    `json:"responsavel" binding:"required"`
	Observacao    string    `json:"observacao"`
}

// GetEstoqueItens returns all inventory items for the current user
func GetEstoqueItens(c *gin.Context) {
	userID := c.GetString("user_id")
	categoria := c.Query("categoria")

	query := database.DB.Where("user_id = ?", userID)
	if categoria != "" {
		query = query.Where("categoria = ?", categoria)
	}

	var itens []models.EstoqueItem
	result := query.Find(&itens)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch estoque items"})
		return
	}

	c.JSON(http.StatusOK, itens)
}

// GetEstoqueItem returns a specific inventory item
func GetEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")
	itemID := c.Param("id")

	var item models.EstoqueItem
	result := database.DB.Where("id = ? AND user_id = ?", itemID, userID).
		Preload("Movimentacoes").
		First(&item)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Estoque item not found"})
		return
	}

	c.JSON(http.StatusOK, item)
}

// CreateEstoqueItem creates a new inventory item
func CreateEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")

	var req EstoqueItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	item := models.EstoqueItem{
		UserID:        userUUID,
		Nome:          req.Nome,
		Categoria:     req.Categoria,
		Quantidade:    req.Quantidade,
		Unidade:       req.Unidade,
		EstoqueMinimo: req.EstoqueMinimo,
		Preco:         req.Preco,
		Fornecedor:    req.Fornecedor,
		DataValidade:  req.DataValidade,
		Localizacao:   req.Localizacao,
		Lote:          req.Lote,
	}

	result := database.DB.Create(&item)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create estoque item"})
		return
	}

	c.JSON(http.StatusCreated, item)
}

// UpdateEstoqueItem updates an existing inventory item
func UpdateEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")
	itemID := c.Param("id")

	var item models.EstoqueItem
	result := database.DB.Where("id = ? AND user_id = ?", itemID, userID).First(&item)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Estoque item not found"})
		return
	}

	var updateData map[string]interface{}
	if err := c.ShouldBindJSON(&updateData); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Remove protected fields
	delete(updateData, "id")
	delete(updateData, "user_id")

	result = database.DB.Model(&item).Updates(updateData)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update estoque item"})
		return
	}

	c.JSON(http.StatusOK, item)
}

// DeleteEstoqueItem deletes an inventory item
func DeleteEstoqueItem(c *gin.Context) {
	userID := c.GetString("user_id")
	itemID := c.Param("id")

	var item models.EstoqueItem
	result := database.DB.Where("id = ? AND user_id = ?", itemID, userID).First(&item)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Estoque item not found"})
		return
	}

	result = database.DB.Delete(&item)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete estoque item"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Estoque item deleted successfully"})
}

// CreateMovimentacao creates a new stock movement
func CreateMovimentacao(c *gin.Context) {
	userID := c.GetString("user_id")

	var req MovimentacaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userUUID, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	movimentacao := models.Movimentacao{
		UserID:        userUUID,
		Tipo:          req.Tipo,
		Quantidade:    req.Quantidade,
		DataMovimento: req.DataMovimento,
		Responsavel:   req.Responsavel,
		Observacao:    req.Observacao,
	}

	// Parse UUIDs if provided
	if req.EstoqueItemID != nil {
		estoqueUUID, err := uuid.Parse(*req.EstoqueItemID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid estoque item ID"})
			return
		}
		movimentacao.EstoqueItemID = &estoqueUUID
	}

	if req.TalhaoID != nil {
		talhaoUUID, err := uuid.Parse(*req.TalhaoID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid talhao ID"})
			return
		}
		movimentacao.TalhaoID = &talhaoUUID
	}

	result := database.DB.Create(&movimentacao)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create movimentacao"})
		return
	}

	// Update stock quantity if it's a stock movement
	if movimentacao.EstoqueItemID != nil {
		var item models.EstoqueItem
		if database.DB.Where("id = ?", movimentacao.EstoqueItemID).First(&item).Error == nil {
			if req.Tipo == "Entrada" {
				item.Quantidade += req.Quantidade
			} else if req.Tipo == "Saída" {
				item.Quantidade -= req.Quantidade
			}
			database.DB.Save(&item)
		}
	}

	c.JSON(http.StatusCreated, movimentacao)
}

// GetMovimentacoes returns stock movements for the current user
func GetMovimentacoes(c *gin.Context) {
	userID := c.GetString("user_id")

	var movimentacoes []models.Movimentacao
	result := database.DB.Where("user_id = ?", userID).
		Preload("EstoqueItem").
		Preload("Talhao").
		Order("data_movimento DESC").
		Find(&movimentacoes)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch movimentacoes"})
		return
	}

	c.JSON(http.StatusOK, movimentacoes)
}

// GetEstoqueStats returns inventory statistics
func GetEstoqueStats(c *gin.Context) {
	userID := c.GetString("user_id")

	var stats struct {
		TotalItens        int64   `json:"total_itens"`
		ItensAbaixoMinimo int64   `json:"itens_abaixo_minimo"`
		ValorTotal        float64 `json:"valor_total"`
		MovimentacoesHoje int64   `json:"movimentacoes_hoje"`
	}

	// Total items
	database.DB.Model(&models.EstoqueItem{}).Where("user_id = ?", userID).Count(&stats.TotalItens)

	// Items below minimum stock
	database.DB.Model(&models.EstoqueItem{}).
		Where("user_id = ? AND quantidade < estoque_minimo", userID).
		Count(&stats.ItensAbaixoMinimo)

	// Total value
	database.DB.Model(&models.EstoqueItem{}).
		Where("user_id = ?", userID).
		Select("COALESCE(SUM(quantidade * preco), 0)").
		Scan(&stats.ValorTotal)

	// Movements today
	today := time.Now().Format("2006-01-02")
	database.DB.Model(&models.Movimentacao{}).
		Where("user_id = ? AND DATE(data_movimento) = ?", userID, today).
		Count(&stats.MovimentacoesHoje)

	c.JSON(http.StatusOK, stats)
}

// GetAlertasEstoque returns inventory alerts
func GetAlertasEstoque(c *gin.Context) {
	userID := c.GetString("user_id")

	var itens []models.EstoqueItem
	result := database.DB.Where("user_id = ? AND quantidade < estoque_minimo", userID).Find(&itens)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch alerts"})
		return
	}

	// Format alerts
	type AlertaEstoque struct {
		ID            uuid.UUID `json:"id"`
		Nome          string    `json:"nome"`
		Categoria     string    `json:"categoria"`
		Quantidade    float64   `json:"quantidade"`
		EstoqueMinimo float64   `json:"estoque_minimo"`
		Unidade       string    `json:"unidade"`
		Tipo          string    `json:"tipo"`
		Severidade    string    `json:"severidade"`
	}

	var alertas []AlertaEstoque
	for _, item := range itens {
		severity := "Média"
		if item.Quantidade <= item.EstoqueMinimo*0.5 {
			severity = "Alta"
		}
		if item.Quantidade == 0 {
			severity = "Crítica"
		}

		alertas = append(alertas, AlertaEstoque{
			ID:            item.ID,
			Nome:          item.Nome,
			Categoria:     item.Categoria,
			Quantidade:    item.Quantidade,
			EstoqueMinimo: item.EstoqueMinimo,
			Unidade:       item.Unidade,
			Tipo:          "Estoque Baixo",
			Severidade:    severity,
		})
	}

	c.JSON(http.StatusOK, alertas)
}

// GetMovimentacao busca uma movimentação específica
func GetMovimentacao(c *gin.Context) {
	userID := c.GetString("user_id")
	movimentacaoID := c.Param("id")

	var movimentacao models.Movimentacao
	if err := database.DB.Where("id = ? AND user_id = ?", movimentacaoID, userID).First(&movimentacao).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Movimentação não encontrada"})
		return
	}

	c.JSON(http.StatusOK, movimentacao)
}

// UpdateMovimentacao atualiza uma movimentação
func UpdateMovimentacao(c *gin.Context) {
	userID := c.GetString("user_id")
	movimentacaoID := c.Param("id")

	var movimentacao models.Movimentacao
	if err := database.DB.Where("id = ? AND user_id = ?", movimentacaoID, userID).First(&movimentacao).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Movimentação não encontrada"})
		return
	}

	var req MovimentacaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Atualizar campos
	movimentacao.Tipo = req.Tipo
	movimentacao.Quantidade = req.Quantidade
	movimentacao.DataMovimento = req.DataMovimento
	movimentacao.Responsavel = req.Responsavel
	movimentacao.Observacao = req.Observacao
	movimentacao.UpdatedAt = time.Now()

	if err := database.DB.Save(&movimentacao).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar movimentação"})
		return
	}

	c.JSON(http.StatusOK, movimentacao)
}

// DeleteMovimentacao exclui uma movimentação
func DeleteMovimentacao(c *gin.Context) {
	userID := c.GetString("user_id")
	movimentacaoID := c.Param("id")

	result := database.DB.Where("id = ? AND user_id = ?", movimentacaoID, userID).Delete(&models.Movimentacao{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao excluir movimentação"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Movimentação não encontrada"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Movimentação excluída com sucesso"})
}

// GetEstoqueEstatisticas retorna estatísticas do estoque
func GetEstoqueEstatisticas(c *gin.Context) {
	userID := c.GetString("user_id")

	var itens []models.EstoqueItem
	if err := database.DB.Where("user_id = ?", userID).Find(&itens).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar itens"})
		return
	}

	var valorTotal float64
	var itensBaixoEstoque int
	categorias := make(map[string]int)

	for _, item := range itens {
		valorTotal += item.Preco * item.Quantidade
		if item.Quantidade <= item.EstoqueMinimo {
			itensBaixoEstoque++
		}
		categorias[item.Categoria]++
	}

	estatisticas := gin.H{
		"total_itens":         len(itens),
		"valor_total_estoque": valorTotal,
		"itens_baixo_estoque": itensBaixoEstoque,
		"categorias":          categorias,
	}

	c.JSON(http.StatusOK, gin.H{"estatisticas": estatisticas})
}

// GetEstoqueAlertas retorna alertas de estoque
func GetEstoqueAlertas(c *gin.Context) {
	userID := c.GetString("user_id")

	var itens []models.EstoqueItem
	if err := database.DB.Where("user_id = ? AND quantidade <= estoque_minimo", userID).Find(&itens).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar alertas"})
		return
	}

	var alertas []gin.H
	for _, item := range itens {
		severity := "medium"
		if item.Quantidade == 0 {
			severity = "high"
		} else if item.Quantidade < item.EstoqueMinimo*0.5 {
			severity = "high"
		}

		alertas = append(alertas, gin.H{
			"id":             item.ID,
			"nome":           item.Nome,
			"quantidade":     item.Quantidade,
			"estoque_minimo": item.EstoqueMinimo,
			"unidade":        item.Unidade,
			"tipo":           "Estoque Baixo",
			"severidade":     severity,
		})
	}

	c.JSON(http.StatusOK, gin.H{"alertas": alertas})
}
