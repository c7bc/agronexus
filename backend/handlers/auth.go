package handlers

import (
	"net/http"
	"strings"
	"time"

	"agronexus-backend/database"
	"agronexus-backend/models"
	"agronexus-backend/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"golang.org/x/crypto/bcrypt"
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
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request data",
			"details": err.Error(),
		})
		return
	}

	// Normalize email
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	// Check for brute force attempts (simple rate limiting by IP)
	clientIP := c.ClientIP()
	if !checkRateLimit(clientIP) {
		c.JSON(http.StatusTooManyRequests, gin.H{
			"error": "Too many login attempts. Please try again later.",
		})
		return
	}

	// Find user by email
	var user models.User
	result := database.GetDB().Where("email = ? AND is_active = true", req.Email).First(&user)
	if result.Error != nil {
		recordFailedAttempt(clientIP)
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Invalid email or password",
		})
		return
	}

	// Check if user is locked
	if user.LockedUntil != nil && user.LockedUntil.After(time.Now()) {
		c.JSON(http.StatusLocked, gin.H{
			"error":        "Account is temporarily locked",
			"locked_until": user.LockedUntil,
		})
		return
	}

	// Check password
	if !utils.CheckPassword(req.Password, user.Password) {
		// Increment failed attempts
		user.FailedAttempts++
		if user.FailedAttempts >= 5 {
			lockUntil := time.Now().Add(15 * time.Minute)
			user.LockedUntil = &lockUntil
		}
		now := time.Now()
		user.LastFailedLogin = &now
		database.GetDB().Save(&user)

		recordFailedAttempt(clientIP)
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Invalid email or password",
		})
		return
	}

	// Reset failed attempts on successful login
	user.FailedAttempts = 0
	user.LockedUntil = nil

	// Update last login
	now := time.Now()
	user.LastLogin = &now
	user.LastLoginIP = clientIP
	database.GetDB().Save(&user)

	// Generate tokens
	token, err := utils.GenerateJWT(user.ID.String(), user.Email, user.Plan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to generate authentication token",
		})
		return
	}

	refreshToken, err := utils.GenerateRefreshToken(user.ID.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to generate refresh token",
		})
		return
	}

	// Save refresh token to database
	err = saveRefreshToken(user.ID, refreshToken)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to save refresh token",
		})
		return
	}

	// Remove sensitive data from response
	user.Password = ""
	user.FailedAttempts = 0
	user.LockedUntil = nil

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
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request data",
			"details": err.Error(),
		})
		return
	}

	// Normalize and validate email
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Name = strings.TrimSpace(req.Name)

	// Additional password validation
	if !isValidPassword(req.Password) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Password must contain at least 8 characters with uppercase, lowercase, number and special character",
		})
		return
	}

	// Check if user already exists
	var existingUser models.User
	result := database.GetDB().Where("email = ?", req.Email).First(&existingUser)
	if result.Error == nil {
		c.JSON(http.StatusConflict, gin.H{
			"error": "An account with this email already exists",
		})
		return
	}

	// Validate phone number format if provided
	if req.Phone != "" && !isValidPhoneNumber(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid phone number format",
		})
		return
	}

	// Hash password with higher cost for production
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to secure password",
		})
		return
	}

	// Start database transaction
	tx := database.GetDB().Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to start registration process",
		})
		return
	}

	// Create new user
	user := models.User{
		Name:            req.Name,
		Email:           req.Email,
		Password:        string(hashedPassword),
		Phone:           req.Phone,
		Plan:            "Gratuito",
		FarmName:        req.FarmName,
		FarmAddress:     req.FarmAddress,
		FarmArea:        decimal.NewFromFloat(req.FarmArea),
		FarmCoordinates: req.FarmCoordinates,
		IsActive:        true,
	}

	if err := tx.Create(&user).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to create user account",
		})
		return
	}

	// Create default user configuration
	config := models.ConfiguracaoUsuario{
		UserID:            user.ID,
		NotificacaoEmail:  true,
		NotificacaoPush:   true,
		IdiomaInterface:   "pt-BR",
		UnidadeTemp:       "celsius",
		TimezoneUsuario:   "America/Sao_Paulo",
		MoedaPadrao:       "BRL",
		TemaInterface:     "light",
		AlertasClima:      true,
		AlertasEstoque:    true,
		AlertasTarefas:    true,
		AlertasManutencao: true,
		RelatoriosEmail:   true,
	}

	if err := tx.Create(&config).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to create user configuration",
		})
		return
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to complete registration",
		})
		return
	}

	// Generate tokens
	token, err := utils.GenerateJWT(user.ID.String(), user.Email, user.Plan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to generate authentication token",
		})
		return
	}

	refreshToken, err := utils.GenerateRefreshToken(user.ID.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to generate refresh token",
		})
		return
	}

	// Save refresh token
	err = saveRefreshToken(user.ID, refreshToken)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to save refresh token",
		})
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
	result := database.GetDB().Preload("Configuracao").Where("id = ?", userID).First(&user)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "User profile not found",
		})
		return
	}

	// Remove sensitive data
	user.Password = ""
	user.FailedAttempts = 0
	user.LockedUntil = nil

	// Get additional statistics
	stats := getUserStats(userID)

	response := gin.H{
		"user":  user,
		"stats": stats,
	}

	c.JSON(http.StatusOK, response)
}

// UpdateProfile updates the current user's profile with validation
func UpdateProfile(c *gin.Context) {
	userID := c.GetString("user_id")

	var user models.User
	result := database.GetDB().Where("id = ?", userID).First(&user)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "User not found",
		})
		return
	}

	var req UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request data",
			"details": err.Error(),
		})
		return
	}

	// Validate phone number if provided
	if req.Phone != "" && !isValidPhoneNumber(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid phone number format",
		})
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
	if req.FarmArea > 0 {
		updates["farm_area"] = req.FarmArea
	}
	if req.FarmCoordinates != "" {
		updates["farm_coordinates"] = req.FarmCoordinates
	}
	updates["updated_at"] = time.Now()

	result = database.GetDB().Model(&user).Updates(updates)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to update profile",
		})
		return
	}

	// Fetch updated user
	database.GetDB().Where("id = ?", userID).First(&user)
	user.Password = ""

	c.JSON(http.StatusOK, gin.H{
		"message": "Profile updated successfully",
		"user":    user,
	})
}

// ChangePassword handles password change with security validations
func ChangePassword(c *gin.Context) {
	userID := c.GetString("user_id")

	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request data",
			"details": err.Error(),
		})
		return
	}

	var user models.User
	if err := database.GetDB().Where("id = ?", userID).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "User not found",
		})
		return
	}

	// Verify current password
	if !utils.CheckPassword(req.CurrentPassword, user.Password) {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Current password is incorrect",
		})
		return
	}

	// Validate new password strength
	if !isValidPassword(req.NewPassword) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "New password must contain at least 8 characters with uppercase, lowercase, number and special character",
		})
		return
	}

	// Check if new password is different from current
	if utils.CheckPassword(req.NewPassword, user.Password) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "New password must be different from current password",
		})
		return
	}

	// Hash new password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to secure new password",
		})
		return
	}

	// Update password and invalidate all refresh tokens
	updates := map[string]interface{}{
		"password":   string(hashedPassword),
		"updated_at": time.Now(),
	}

	if err := database.GetDB().Model(&user).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to update password",
		})
		return
	}

	// Invalidate all refresh tokens for this user
	invalidateAllRefreshTokens(user.ID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Password changed successfully. Please login again.",
	})
}

// RefreshToken handles token refresh
func RefreshToken(c *gin.Context) {
	var req TokenRefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid request data",
		})
		return
	}

	// Validate refresh token
	userID, err := utils.ValidateRefreshToken(req.RefreshToken)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Invalid refresh token",
		})
		return
	}

	// Check if token exists in database
	if !refreshTokenExists(req.RefreshToken) {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Refresh token not found or expired",
		})
		return
	}

	// Get user
	var user models.User
	if err := database.GetDB().Where("id = ? AND is_active = true", userID).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "User not found or inactive",
		})
		return
	}

	// Generate new tokens
	newToken, err := utils.GenerateJWT(user.ID.String(), user.Email, user.Plan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to generate new token",
		})
		return
	}

	newRefreshToken, err := utils.GenerateRefreshToken(user.ID.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to generate new refresh token",
		})
		return
	}

	// Replace old refresh token with new one
	replaceRefreshToken(req.RefreshToken, newRefreshToken, user.ID)

	user.Password = ""

	c.JSON(http.StatusOK, AuthResponse{
		Token:        newToken,
		RefreshToken: newRefreshToken,
		User:         user,
		ExpiresIn:    24 * 3600,
	})
}

// Logout invalidates the current session
func Logout(c *gin.Context) {
	refreshToken := c.GetHeader("X-Refresh-Token")
	if refreshToken != "" {
		deleteRefreshToken(refreshToken)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Logged out successfully",
	})
}

// Helper functions

// checkRateLimit implements simple rate limiting by IP
func checkRateLimit(_ string) bool {
	// TODO: Implement proper rate limiting using Redis or similar
	// For now, return true (no rate limiting)
	return true
}

// recordFailedAttempt records failed login attempt
func recordFailedAttempt(ip string) {
	// TODO: Implement failed attempt logging
}

// isValidPassword validates password strength
func isValidPassword(password string) bool {
	if len(password) < 8 {
		return false
	}

	hasUpper := false
	hasLower := false
	hasNumber := false
	hasSpecial := false

	for _, char := range password {
		switch {
		case 'A' <= char && char <= 'Z':
			hasUpper = true
		case 'a' <= char && char <= 'z':
			hasLower = true
		case '0' <= char && char <= '9':
			hasNumber = true
		default:
			hasSpecial = true
		}
	}

	return hasUpper && hasLower && hasNumber && hasSpecial
}

// isValidPhoneNumber validates phone number format
func isValidPhoneNumber(phone string) bool {
	// Simple validation for Brazilian phone numbers
	cleaned := strings.ReplaceAll(phone, " ", "")
	cleaned = strings.ReplaceAll(cleaned, "-", "")
	cleaned = strings.ReplaceAll(cleaned, "(", "")
	cleaned = strings.ReplaceAll(cleaned, ")", "")
	cleaned = strings.ReplaceAll(cleaned, "+", "")

	if len(cleaned) < 10 || len(cleaned) > 15 {
		return false
	}

	// Check if all characters are digits
	for _, char := range cleaned {
		if char < '0' || char > '9' {
			return false
		}
	}

	return true
}

// saveRefreshToken saves refresh token to database
func saveRefreshToken(userID uuid.UUID, token string) error {
	query := `
        INSERT INTO refresh_tokens (user_id, token, expires_at, created_at) 
        VALUES ($1, $2, $3, $4)
    `
	expiresAt := time.Now().Add(7 * 24 * time.Hour) // 7 days

	return database.GetDB().Exec(query, userID, token, expiresAt, time.Now()).Error
}

// refreshTokenExists checks if refresh token exists and is valid
func refreshTokenExists(token string) bool {
	var count int64
	database.GetDB().Raw(`
        SELECT COUNT(*) FROM refresh_tokens 
        WHERE token = $1 AND expires_at > $2
    `, token, time.Now()).Scan(&count)

	return count > 0
}

// replaceRefreshToken replaces old refresh token with new one
func replaceRefreshToken(oldToken, newToken string, userID uuid.UUID) {
	tx := database.GetDB().Begin()

	// Delete old token
	tx.Exec("DELETE FROM refresh_tokens WHERE token = $1", oldToken)

	// Insert new token
	expiresAt := time.Now().Add(7 * 24 * time.Hour)
	tx.Exec(`
        INSERT INTO refresh_tokens (user_id, token, expires_at, created_at) 
        VALUES ($1, $2, $3, $4)
    `, userID, newToken, expiresAt, time.Now())

	tx.Commit()
}

// deleteRefreshToken deletes a refresh token
func deleteRefreshToken(token string) {
	database.GetDB().Exec("DELETE FROM refresh_tokens WHERE token = $1", token)
}

// invalidateAllRefreshTokens invalidates all refresh tokens for a user
func invalidateAllRefreshTokens(userID uuid.UUID) {
	database.GetDB().Exec("DELETE FROM refresh_tokens WHERE user_id = $1", userID)
}

// getUserStats returns user statistics
func getUserStats(userID string) map[string]interface{} {
	stats := make(map[string]interface{})

	// Count talhoes
	var talhaoCount int64
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Count(&talhaoCount)
	stats["talhoes_count"] = talhaoCount

	// Count tarefas
	var tarefaCount int64
	database.GetDB().Model(&models.Tarefa{}).Joins("JOIN talhoes ON tarefas.talhao_id = talhoes.id").Where("talhoes.user_id = ?", userID).Count(&tarefaCount)
	stats["tarefas_count"] = tarefaCount

	// Count active alerts
	var alertCount int64
	database.GetDB().Model(&models.AlertaClimatico{}).Where("user_id = ? AND ativo = true", userID).Count(&alertCount)
	stats["alerts_count"] = alertCount

	// Total farm area
	var totalArea float64
	database.GetDB().Model(&models.Talhao{}).Where("user_id = ?", userID).Select("COALESCE(SUM(area), 0)").Scan(&totalArea)
	stats["total_area"] = totalArea

	return stats
}
