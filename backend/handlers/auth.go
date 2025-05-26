package handlers

import (
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

type RegisterRequest struct {
	Name            string  `json:"name" binding:"required,min=2,max=100"`
	Email           string  `json:"email" binding:"required,email"`
	Password        string  `json:"password" binding:"required,min=8,max=100"`
	Phone           string  `json:"phone" binding:"omitempty,min=10,max=15"`
	FarmName        string  `json:"farm_name" binding:"omitempty,max=200"`
	FarmAddress     string  `json:"farm_address" binding:"omitempty,max=500"`
	FarmArea        float64 `json:"farm_area" binding:"omitempty,min=0"`
	FarmCoordinates string  `json:"farm_coordinates" binding:"omitempty,max=100"`
}

type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required"`
	NewPassword     string `json:"new_password" binding:"required,min=8,max=100"`
}

type ForgotPasswordRequest struct {
	Email string `json:"email" binding:"required,email"`
}

type ResetPasswordRequest struct {
	Token       string `json:"token" binding:"required"`
	NewPassword string `json:"new_password" binding:"required,min=8,max=100"`
}

type UpdateProfileRequest struct {
	Name            string  `json:"name" binding:"omitempty,min=2,max=100"`
	Phone           string  `json:"phone" binding:"omitempty,min=10,max=15"`
	FarmName        string  `json:"farm_name" binding:"omitempty,max=200"`
	FarmAddress     string  `json:"farm_address" binding:"omitempty,max=500"`
	FarmArea        float64 `json:"farm_area" binding:"omitempty,min=0"`
	FarmCoordinates string  `json:"farm_coordinates" binding:"omitempty,max=100"`
}

type AuthResponse struct {
	Token        string      `json:"token"`
	RefreshToken string      `json:"refresh_token"`
	User         models.User `json:"user"`
	ExpiresIn    int64       `json:"expires_in"`
}

type TokenRefreshRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

// Login handles user login with rate limiting and security measures
func Login(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	// Normalize email
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	// Check for brute force attempts (simple rate limiting by IP)
	clientIP := c.ClientIP()
	if !checkRateLimit(clientIP) {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "Muitas tentativas de login. Tente novamente mais tarde."})
		return
	}

	// Find user by email
	var user models.User
	result := database.GetDB().Where("email = ? AND is_active = true", req.Email).First(&user)
	if result.Error != nil {
		recordFailedAttempt(clientIP)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Email ou senha inválidos"})
		return
	}

	// Check if user is locked
	if user.LockedUntil != nil && user.LockedUntil.After(time.Now()) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Conta bloqueada temporariamente. Tente novamente mais tarde."})
		return
	}

	// Check password
	if !utils.CheckPassword(req.Password, user.Password) {
		// Increment failed attempts
		user.FailedAttempts++
		now := time.Now()
		user.LastFailedLogin = &now
		if user.FailedAttempts >= 5 { // Lock after 5 failed attempts
			lockedUntil := now.Add(15 * time.Minute)
			user.LockedUntil = &lockedUntil
		}
		database.GetDB().Save(&user)
		recordFailedAttempt(clientIP)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Email ou senha inválidos"})
		return
	}

	// Reset failed attempts on successful login
	user.FailedAttempts = 0
	user.LockedUntil = nil
	user.LastFailedLogin = nil

	// Update last login
	now := time.Now()
	user.LastLogin = &now
	user.LastLoginIP = clientIP
	database.GetDB().Save(&user)

	// Generate tokens
	token, err := utils.GenerateJWT(user.ID.String(), user.Email, user.Plan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao gerar token de acesso"})
		return
	}

	refreshToken, err := utils.GenerateRefreshToken(user.ID.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao gerar token de atualização"})
		return
	}

	// Save refresh token to database
	err = saveRefreshToken(user.ID, refreshToken)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao salvar token de atualização"})
		return
	}

	// Remove sensitive data from response
	user.Password = ""
	user.FailedAttempts = 0
	user.LockedUntil = nil
	user.LastFailedLogin = nil

	c.JSON(http.StatusOK, AuthResponse{
		Token:        token,
		RefreshToken: refreshToken,
		User:         user,
		ExpiresIn:    24 * 3600, // 24 hours in seconds
	})
}

// Register handles user registration with validation and security
func Register(c *gin.Context) {
	var req RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	// Normalize and validate email
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Name = strings.TrimSpace(req.Name)

	// Additional password validation
	if err := utils.ValidatePasswordStrength(req.Password); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Senha inválida", "details": err.Error()})
		return
	}

	// Check if user already exists
	var existingUser models.User
	result := database.GetDB().Where("email = ?", req.Email).First(&existingUser)
	if result.Error == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Usuário com este email já existe"})
		return
	}

	// Validate phone number format if provided
	if req.Phone != "" && !isValidPhoneNumber(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Número de telefone inválido"})
		return
	}

	// Hash password with higher cost for production
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao processar senha"})
		return
	}

	// Start database transaction
	tx := database.GetDB().Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao iniciar transação"})
		return
	}

	// Create new user
	user := models.User{
		BaseModel: models.BaseModel{
			ID: uuid.New(),
		},
		Name:            req.Name,
		Email:           req.Email,
		Password:        string(hashedPassword),
		Phone:           req.Phone,
		Plan:            "Gratuito", // Default plan
		FarmName:        req.FarmName,
		FarmAddress:     req.FarmAddress,
		FarmArea:        decimal.NewFromFloat(req.FarmArea),
		FarmCoordinates: req.FarmCoordinates,
		IsActive:        true, // Activate user by default, consider email verification flow
	}

	if err := tx.Create(&user).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar usuário", "details": err.Error()})
		return
	}

	// Create default user configuration
	config := models.ConfiguracaoUsuario{
		BaseModel: models.BaseModel{ID: uuid.New()},
		UserID:    user.ID,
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

	if err := tx.Create(&config).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao criar configuração do usuário", "details": err.Error()})
		return
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao finalizar registro"})
		return
	}

	// Generate tokens
	token, err := utils.GenerateJWT(user.ID.String(), user.Email, user.Plan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao gerar token de acesso"})
		return
	}

	refreshToken, err := utils.GenerateRefreshToken(user.ID.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao gerar token de atualização"})
		return
	}

	// Save refresh token
	err = saveRefreshToken(user.ID, refreshToken)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao salvar token de atualização"})
		return
	}

	// TODO: Send email verification (implement email service)
	// sendEmailVerification(user.Email, user.ID.String())

	// Remove password from response
	user.Password = ""

	c.JSON(http.StatusCreated, AuthResponse{
		Token:        token,
		RefreshToken: refreshToken,
		User:         user,
		ExpiresIn:    24 * 3600,
	})
}

// GetProfile returns the current user's profile with additional data
func GetProfile(c *gin.Context) {
	userID := c.GetString("user_id")

	var user models.User
	// O Preload("Configuracao") não funcionará como esperado sem uma relação explícita em models.User.
	// A configuração será buscada separadamente se necessário ou retornada por /config.
	result := database.GetDB().Where("id = ?", userID).First(&user)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Usuário não encontrado"})
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao buscar perfil"})
		}
		return
	}

	// Remove sensitive data
	user.Password = ""
	user.FailedAttempts = 0
	user.LockedUntil = nil
	user.LastFailedLogin = nil

	// Get additional statistics
	stats := getUserStats(userID)

	// Get user configuration
	var config models.ConfiguracaoUsuario
	if err := database.GetDB().Where("user_id = ?", userID).First(&config).Error; err != nil {
		// Se não encontrar, pode retornar o usuário sem config ou com config vazia/padrão
		// Aqui, optamos por não incluir se houver erro, mas o ideal seria garantir que sempre exista.
	}

	response := gin.H{
		"user":         user,
		"stats":        stats,
		"configuracao": config, // Incluindo a configuração do usuário
	}

	c.JSON(http.StatusOK, response)
}

// UpdateProfile updates the current user's profile with validation
func UpdateProfile(c *gin.Context) {
	userID := c.GetString("user_id")

	var user models.User
	result := database.GetDB().Where("id = ?", userID).First(&user)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Usuário não encontrado"})
		return
	}

	var req UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	// Validate phone number if provided
	if req.Phone != "" && !isValidPhoneNumber(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Número de telefone inválido"})
		return
	}

	// Update only provided fields
	updates := make(map[string]interface{})
	if req.Name != "" {
		updates["name"] = strings.TrimSpace(req.Name)
	}
	if req.Phone != "" {
		updates["phone"] = req.Phone
	}
	if req.FarmName != "" {
		updates["farm_name"] = req.FarmName
	}
	if req.FarmAddress != "" {
		updates["farm_address"] = req.FarmAddress
	}
	if req.FarmArea > 0 { // Permitir 0 se for para limpar o campo, mas a struct model tem min=0
		updates["farm_area"] = decimal.NewFromFloat(req.FarmArea)
	}
	if req.FarmCoordinates != "" {
		updates["farm_coordinates"] = req.FarmCoordinates
	}

	if len(updates) > 0 {
		updates["updated_at"] = time.Now()
		result = database.GetDB().Model(&user).Updates(updates)
		if result.Error != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar perfil"})
			return
		}
	}

	// Fetch updated user
	database.GetDB().Where("id = ?", userID).First(&user)
	user.Password = "" // Ensure password is not returned

	c.JSON(http.StatusOK, gin.H{
		"message": "Perfil atualizado com sucesso",
		"user":    user,
	})
}

// ChangePassword handles password change with security validations
func ChangePassword(c *gin.Context) {
	userID := c.GetString("user_id")

	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Dados de entrada inválidos", "details": err.Error()})
		return
	}

	var user models.User
	result := database.GetDB().Where("id = ?", userID).First(&user)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Usuário não encontrado"})
		return
	}

	// Verify current password
	if !utils.CheckPassword(req.CurrentPassword, user.Password) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Senha atual incorreta"})
		return
	}

	// Validate new password strength
	if err := utils.ValidatePasswordStrength(req.NewPassword); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nova senha inválida", "details": err.Error()})
		return
	}

	// Check if new password is different from current
	if utils.CheckPassword(req.NewPassword, user.Password) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nova senha deve ser diferente da senha atual"})
		return
	}

	// Hash new password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao processar nova senha"})
		return
	}

	// Update password and invalidate all refresh tokens
	updates := map[string]interface{}{
		"password":   string(hashedPassword),
		"updated_at": time.Now(),
	}

	if err := database.GetDB().Model(&user).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao alterar senha"})
		return
	}

	// Invalidate all refresh tokens for this user
	invalidateAllRefreshTokens(user.ID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Senha alterada com sucesso. Por favor, faça login novamente.",
	})
}

// RefreshToken handles token refresh
func RefreshToken(c *gin.Context) {
	var req TokenRefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Refresh token é obrigatório", "details": err.Error()})
		return
	}

	// Validate refresh token
	userIDStr, err := utils.ValidateRefreshToken(req.RefreshToken)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Refresh token inválido ou expirado", "details": err.Error()})
		return
	}

	userIDUUID, err := uuid.Parse(userIDStr)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "ID de usuário inválido no token"})
		return
	}

	// Check if token exists in database and is not revoked
	if !refreshTokenExists(req.RefreshToken) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Refresh token não encontrado ou revogado"})
		return
	}

	// Get user
	var user models.User
	if err := database.GetDB().Where("id = ?", userIDUUID).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Usuário associado ao token não encontrado"})
		return
	}

	// Generate new tokens
	newToken, err := utils.GenerateJWT(user.ID.String(), user.Email, user.Plan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao gerar novo token de acesso"})
		return
	}

	newRefreshToken, err := utils.GenerateRefreshToken(user.ID.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao gerar novo refresh token"})
		return
	}

	// Replace old refresh token with new one in DB
	if err := replaceRefreshToken(req.RefreshToken, newRefreshToken, user.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao atualizar refresh token no banco de dados"})
		return
	}

	user.Password = "" // Ensure password is not returned
	c.JSON(http.StatusOK, AuthResponse{
		Token:        newToken,
		RefreshToken: newRefreshToken,
		User:         user,
		ExpiresIn:    24 * 3600,
	})
}

// Logout invalidates the current session's refresh token
func Logout(c *gin.Context) {
	var req TokenRefreshRequest // Expect refresh token in body to invalidate it
	if err := c.ShouldBindJSON(&req); err != nil {
		// If no refresh token provided, we can't invalidate it specifically.
		// Client should discard tokens.
		c.JSON(http.StatusOK, gin.H{"message": "Logout realizado. Tokens do lado do cliente devem ser descartados."})
		return
	}

	if req.RefreshToken != "" {
		if err := deleteRefreshToken(req.RefreshToken); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Erro ao invalidar token de atualização"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "Logout realizado com sucesso"})
}

// Helper functions

// Rate limiting map for tracking failed attempts by IP
var rateLimitMap = make(map[string][]time.Time)
var rateLimitMutex = &sync.Mutex{} // Mutex for concurrent access to rateLimitMap

// checkRateLimit checks if IP has exceeded rate limit
func checkRateLimit(ip string) bool {
	rateLimitMutex.Lock()
	defer rateLimitMutex.Unlock()

	attempts, exists := rateLimitMap[ip]
	if !exists {
		rateLimitMap[ip] = []time.Time{}
		return true
	}

	// Remove attempts older than 15 minutes
	var recentAttempts []time.Time
	fifteenMinutesAgo := time.Now().Add(-15 * time.Minute)
	for _, t := range attempts {
		if t.After(fifteenMinutesAgo) {
			recentAttempts = append(recentAttempts, t)
		}
	}
	rateLimitMap[ip] = recentAttempts

	// Allow max 10 attempts per 15 minutes
	return len(recentAttempts) < 10
}

// recordFailedAttempt records a failed login attempt for rate limiting
func recordFailedAttempt(ip string) {
	rateLimitMutex.Lock()
	defer rateLimitMutex.Unlock()
	rateLimitMap[ip] = append(rateLimitMap[ip], time.Now())
}

// isValidPhoneNumber validates Brazilian phone number format
func isValidPhoneNumber(phone string) bool {
	// Remove all non-digit characters
	re := regexp.MustCompile(`\D`)
	cleanedPhone := re.ReplaceAllString(phone, "")

	// Valid formats: 10 digits (landline) or 11 digits (mobile)
	// (XX) XXXX-XXXX or (XX) 9XXXX-XXXX
	match, _ := regexp.MatchString(`^(\d{2})(\d{4,5})(\d{4})$`, cleanedPhone)
	return match && (len(cleanedPhone) == 10 || len(cleanedPhone) == 11)
}

// saveRefreshToken saves refresh token to database
func saveRefreshToken(userID uuid.UUID, token string) error {
	// Invalidate (delete) existing refresh tokens for this user to enforce single session or manage multiple
	// For simplicity, let's allow multiple refresh tokens but with expiry.
	// A more robust solution might limit active refresh tokens per user.

	refreshTokenEntry := models.RefreshToken{
		UserID:    userID,
		Token:     token,
		ExpiresAt: time.Now().Add(7 * 24 * time.Hour), // 7 days expiry
	}
	return database.GetDB().Create(&refreshTokenEntry).Error
}

// refreshTokenExists checks if refresh token exists and is valid
func refreshTokenExists(token string) bool {
	var rt models.RefreshToken
	err := database.GetDB().Where("token = ? AND expires_at > ?", token, time.Now()).First(&rt).Error
	return err == nil
}

// replaceRefreshToken replaces old refresh token with new one
func replaceRefreshToken(oldToken, newToken string, userID uuid.UUID) error {
	tx := database.GetDB().Begin()

	// Delete old token
	if err := tx.Where("token = ?", oldToken).Delete(&models.RefreshToken{}).Error; err != nil {
		tx.Rollback()
		return err
	}

	// Insert new token
	newRefreshTokenEntry := models.RefreshToken{
		UserID:    userID,
		Token:     newToken,
		ExpiresAt: time.Now().Add(7 * 24 * time.Hour),
	}
	if err := tx.Create(&newRefreshTokenEntry).Error; err != nil {
		tx.Rollback()
		return err
	}

	return tx.Commit().Error
}

// deleteRefreshToken deletes a refresh token
func deleteRefreshToken(token string) error {
	return database.GetDB().Where("token = ?", token).Delete(&models.RefreshToken{}).Error
}

// invalidateAllRefreshTokens invalidates all refresh tokens for a user
func invalidateAllRefreshTokens(userID uuid.UUID) error {
	return database.GetDB().Where("user_id = ?", userID).Delete(&models.RefreshToken{}).Error
}

// getUserStats returns user statistics
func getUserStats(userID string) map[string]interface{} {
	db := database.GetDB()
	var talhoesCount int64
	db.Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&talhoesCount)

	var tarefasPendentesCount int64
	db.Model(&models.Tarefa{}).Where("user_id = ? AND status IN (?, ?)", userID, "Pendente", "Em Andamento").Count(&tarefasPendentesCount)

	var alertasAtivosCount int64
	db.Model(&models.AlertaClimatico{}).Where("user_id = ? AND ativo = ?", userID, true).Count(&alertasAtivosCount)
	// Considerar outros tipos de alertas (Estoque, Tarefas) se implementado em NotificacaoService

	var farmAreaTotal decimal.Decimal
	db.Model(&models.User{}).Where("id = ?", userID).Select("farm_area").Scan(&farmAreaTotal)

	return map[string]interface{}{
		"total_talhoes":      talhoesCount,
		"tarefas_pendentes":  tarefasPendentesCount,
		"alertas_ativos":     alertasAtivosCount,
		"area_total_fazenda": farmAreaTotal,
	}
}
