package utils

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/shopspring/decimal"
)

// ValidateEmail validates email format
func ValidateEmail(email string) bool {
	pattern := `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$`
	matched, _ := regexp.MatchString(pattern, email)
	return matched
}

// ValidatePassword validates password strength
func ValidatePassword(password string) (bool, []string) {
	var errors []string

	if len(password) < 8 {
		errors = append(errors, "Password must be at least 8 characters long")
	}

	if len(password) > 100 {
		errors = append(errors, "Password must be less than 100 characters")
	}

	hasUpper := regexp.MustCompile(`[A-Z]`).MatchString(password)
	if !hasUpper {
		errors = append(errors, "Password must contain at least one uppercase letter")
	}

	hasLower := regexp.MustCompile(`[a-z]`).MatchString(password)
	if !hasLower {
		errors = append(errors, "Password must contain at least one lowercase letter")
	}

	hasNumber := regexp.MustCompile(`[0-9]`).MatchString(password)
	if !hasNumber {
		errors = append(errors, "Password must contain at least one number")
	}

	hasSpecial := regexp.MustCompile(`[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\?]`).MatchString(password)
	if !hasSpecial {
		errors = append(errors, "Password must contain at least one special character")
	}

	return len(errors) == 0, errors
}

// ValidateCPF validates Brazilian CPF format
func ValidateCPF(cpf string) bool {
	// Remove caracteres não numéricos
	cpf = regexp.MustCompile(`[^0-9]`).ReplaceAllString(cpf, "")

	// Verificar se tem 11 dígitos
	if len(cpf) != 11 {
		return false
	}

	// Verificar se todos os dígitos são iguais
	allSame := true
	for i := 1; i < 11; i++ {
		if cpf[i] != cpf[0] {
			allSame = false
			break
		}
	}
	if allSame {
		return false
	}

	// Calcular primeiro dígito verificador
	sum := 0
	for i := 0; i < 9; i++ {
		digit := int(cpf[i] - '0')
		sum += digit * (10 - i)
	}
	firstDigit := (sum * 10) % 11
	if firstDigit == 10 {
		firstDigit = 0
	}

	// Verificar primeiro dígito
	if firstDigit != int(cpf[9]-'0') {
		return false
	}

	// Calcular segundo dígito verificador
	sum = 0
	for i := 0; i < 10; i++ {
		digit := int(cpf[i] - '0')
		sum += digit * (11 - i)
	}
	secondDigit := (sum * 10) % 11
	if secondDigit == 10 {
		secondDigit = 0
	}

	// Verificar segundo dígito
	return secondDigit == int(cpf[10]-'0')
}

// ValidateCNPJ validates Brazilian CNPJ format
func ValidateCNPJ(cnpj string) bool {
	// Remove caracteres não numéricos
	cnpj = regexp.MustCompile(`[^0-9]`).ReplaceAllString(cnpj, "")

	// Verificar se tem 14 dígitos
	if len(cnpj) != 14 {
		return false
	}

	// Verificar se todos os dígitos são iguais
	allSame := true
	for i := 1; i < 14; i++ {
		if cnpj[i] != cnpj[0] {
			allSame = false
			break
		}
	}
	if allSame {
		return false
	}

	// Pesos para o primeiro dígito
	weights1 := []int{5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2}
	sum := 0
	for i := 0; i < 12; i++ {
		digit := int(cnpj[i] - '0')
		sum += digit * weights1[i]
	}
	firstDigit := sum % 11
	if firstDigit < 2 {
		firstDigit = 0
	} else {
		firstDigit = 11 - firstDigit
	}

	// Verificar primeiro dígito
	if firstDigit != int(cnpj[12]-'0') {
		return false
	}

	// Pesos para o segundo dígito
	weights2 := []int{6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2}
	sum = 0
	for i := 0; i < 13; i++ {
		digit := int(cnpj[i] - '0')
		sum += digit * weights2[i]
	}
	secondDigit := sum % 11
	if secondDigit < 2 {
		secondDigit = 0
	} else {
		secondDigit = 11 - secondDigit
	}

	// Verificar segundo dígito
	return secondDigit == int(cnpj[13]-'0')
}

// ValidatePhone validates Brazilian phone number
func ValidatePhone(phone string) bool {
	// Remove caracteres não numéricos
	phone = regexp.MustCompile(`[^0-9]`).ReplaceAllString(phone, "")

	// Verificar se tem 10 ou 11 dígitos (telefone fixo ou celular)
	if len(phone) != 10 && len(phone) != 11 {
		return false
	}

	// Verificar se começa com código de área válido (11-99)
	if len(phone) >= 2 {
		areaCode := phone[:2]
		if areaCode < "11" || areaCode > "99" {
			return false
		}
	}

	// Verificar se celular (11 dígitos) tem 9 como terceiro dígito
	if len(phone) == 11 && phone[2] != '9' {
		return false
	}

	return true
}

// ValidateCEP validates Brazilian postal code
func ValidateCEP(cep string) bool {
	// Remove caracteres não numéricos
	cep = regexp.MustCompile(`[^0-9]`).ReplaceAllString(cep, "")

	// Verificar se tem 8 dígitos
	return len(cep) == 8
}

// ValidateCoordinates validates latitude and longitude
func ValidateCoordinates(lat, lng decimal.Decimal) bool {
	// Latitude deve estar entre -90 e 90
	if lat.LessThan(decimal.NewFromInt(-90)) || lat.GreaterThan(decimal.NewFromInt(90)) {
		return false
	}

	// Longitude deve estar entre -180 e 180
	if lng.LessThan(decimal.NewFromInt(-180)) || lng.GreaterThan(decimal.NewFromInt(180)) {
		return false
	}

	return true
}

// ValidateArea validates area value
func ValidateArea(area decimal.Decimal) bool {
	// Área deve ser positiva
	return area.GreaterThan(decimal.Zero)
}

// ValidatePrice validates price value
func ValidatePrice(price decimal.Decimal) bool {
	// Preço deve ser positivo ou zero
	return price.GreaterThanOrEqual(decimal.Zero)
}

// ValidateQuantity validates quantity value
func ValidateQuantity(quantity decimal.Decimal) bool {
	// Quantidade deve ser positiva ou zero
	return quantity.GreaterThanOrEqual(decimal.Zero)
}

// ValidatePercentage validates percentage value (0-100)
func ValidatePercentage(percentage decimal.Decimal) bool {
	// Percentual deve estar entre 0 e 100
	return percentage.GreaterThanOrEqual(decimal.Zero) && percentage.LessThanOrEqual(decimal.NewFromInt(100))
}

// ValidateDate validates date format and range
func ValidateDate(date time.Time) bool {
	// Data não pode ser zero
	if date.IsZero() {
		return false
	}

	// Data não pode ser muito no passado (mais de 100 anos)
	hundredYearsAgo := time.Now().AddDate(-100, 0, 0)
	if date.Before(hundredYearsAgo) {
		return false
	}

	// Data não pode ser muito no futuro (mais de 50 anos)
	fiftyYearsFromNow := time.Now().AddDate(50, 0, 0)
	if date.After(fiftyYearsFromNow) {
		return false
	}

	return true
}

// ValidateDateRange validates date range
func ValidateDateRange(start, end time.Time) bool {
	// Data de início deve ser anterior à data de fim
	if !start.Before(end) {
		return false
	}

	// Ambas as datas devem ser válidas
	return ValidateDate(start) && ValidateDate(end)
}

// ValidateStringLength validates string length
func ValidateStringLength(str string, min, max int) bool {
	length := len(strings.TrimSpace(str))
	return length >= min && length <= max
}

// ValidateStringNotEmpty validates that string is not empty after trimming
func ValidateStringNotEmpty(str string) bool {
	return len(strings.TrimSpace(str)) > 0
}

// ValidateStringAlphanumeric validates that string contains only alphanumeric characters
func ValidateStringAlphanumeric(str string) bool {
	pattern := `^[a-zA-Z0-9]+$`
	matched, _ := regexp.MatchString(pattern, str)
	return matched
}

// ValidateStringAlpha validates that string contains only alphabetic characters
func ValidateStringAlpha(str string) bool {
	pattern := `^[a-zA-ZÀ-ÿ\s]+$`
	matched, _ := regexp.MatchString(pattern, str)
	return matched
}

// ValidateURL validates URL format
func ValidateURL(url string) bool {
	pattern := `^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$`
	matched, _ := regexp.MatchString(pattern, url)
	return matched
}

// ValidateJSON validates JSON string format
func ValidateJSON(jsonStr string) bool {
	var js interface{}
	return json.Unmarshal([]byte(jsonStr), &js) == nil
}

// ValidateStatus validates status against allowed values
func ValidateStatus(status string, allowedStatuses []string) bool {
	for _, allowed := range allowedStatuses {
		if status == allowed {
			return true
		}
	}
	return false
}

// ValidatePriority validates priority level
func ValidatePriority(priority string) bool {
	allowedPriorities := []string{"baixa", "media", "alta", "critica"}
	return ValidateStatus(priority, allowedPriorities)
}

// ValidateTaskStatus validates task status
func ValidateTaskStatus(status string) bool {
	allowedStatuses := []string{"pendente", "em_andamento", "concluida", "cancelada"}
	return ValidateStatus(status, allowedStatuses)
}

// ValidateTransactionType validates financial transaction type
func ValidateTransactionType(tipo string) bool {
	allowedTypes := []string{"receita", "despesa"}
	return ValidateStatus(tipo, allowedTypes)
}

// ValidateTransactionStatus validates financial transaction status
func ValidateTransactionStatus(status string) bool {
	allowedStatuses := []string{"pendente", "pago", "cancelado", "vencido"}
	return ValidateStatus(status, allowedStatuses)
}

// ValidateInventoryMovementType validates inventory movement type
func ValidateInventoryMovementType(tipo string) bool {
	allowedTypes := []string{"entrada", "saida", "ajuste", "perda", "transferencia"}
	return ValidateStatus(tipo, allowedTypes)
}

// ValidateCulture validates culture/crop name
func ValidateCulture(culture string) bool {
	// Lista básica de culturas aceitas (pode ser expandida)
	allowedCultures := []string{
		"soja", "milho", "algodao", "cafe", "cana-de-acucar", "feijao", "arroz", "trigo",
		"sorgo", "girassol", "amendoim", "batata", "tomate", "cebola", "alface", "cenoura",
		"banana", "laranja", "maca", "uva", "manga", "abacaxi", "melancia", "melao",
		"pastagem", "eucalipto", "pinus", "outros",
	}

	cultureLower := strings.ToLower(strings.TrimSpace(culture))
	for _, allowed := range allowedCultures {
		if cultureLower == allowed {
			return true
		}
	}

	// Aceitar "outros" se não estiver na lista
	return cultureLower == "outros" || ValidateStringNotEmpty(culture)
}

// ValidateUnit validates measurement unit
func ValidateUnit(unit string) bool {
	allowedUnits := []string{
		// Peso
		"kg", "g", "t", "lb", "oz",
		// Volume
		"l", "ml", "m3", "gal",
		// Área
		"m2", "ha", "km2", "alq", "ac",
		// Comprimento
		"m", "cm", "mm", "km", "ft", "in",
		// Quantidade
		"un", "pç", "cx", "sc", "frd", "dz",
		// Outros
		"min", "h", "dia", "%",
	}

	unitLower := strings.ToLower(strings.TrimSpace(unit))
	return ValidateStatus(unitLower, allowedUnits)
}

// ValidateIrrigationSystem validates irrigation system type
func ValidateIrrigationSystem(sistema string) bool {
	allowedSystems := []string{
		"aspersao", "gotejamento", "micro_aspersao", "pivotal", "sulco", "inundacao", "outros",
	}
	return ValidateStatus(strings.ToLower(sistema), allowedSystems)
}

// ValidateWeatherCondition validates weather condition
func ValidateWeatherCondition(condition string) bool {
	allowedConditions := []string{
		"ensolarado", "parcialmente_nublado", "nublado", "chuvoso", "tempestade",
		"neblina", "neve", "granizo", "vento_forte", "outros",
	}
	return ValidateStatus(strings.ToLower(condition), allowedConditions)
}

// ValidationResult represents the result of a validation
type ValidationResult struct {
	Valid  bool     `json:"valid"`
	Errors []string `json:"errors,omitempty"`
}

// NewValidationResult creates a new validation result
func NewValidationResult() *ValidationResult {
	return &ValidationResult{
		Valid:  true,
		Errors: []string{},
	}
}

// AddError adds an error to the validation result
func (vr *ValidationResult) AddError(error string) {
	vr.Valid = false
	vr.Errors = append(vr.Errors, error)
}

// AddErrors adds multiple errors to the validation result
func (vr *ValidationResult) AddErrors(errors []string) {
	if len(errors) > 0 {
		vr.Valid = false
		vr.Errors = append(vr.Errors, errors...)
	}
}

// ValidateRequired validates required fields
func (vr *ValidationResult) ValidateRequired(value interface{}, fieldName string) {
	switch v := value.(type) {
	case string:
		if !ValidateStringNotEmpty(v) {
			vr.AddError(fieldName + " é obrigatório")
		}
	case decimal.Decimal:
		if v.IsZero() {
			vr.AddError(fieldName + " é obrigatório")
		}
	case time.Time:
		if v.IsZero() {
			vr.AddError(fieldName + " é obrigatório")
		}
	case nil:
		vr.AddError(fieldName + " é obrigatório")
	}
}

// ValidateEmail validates email field
func (vr *ValidationResult) ValidateEmailField(email, fieldName string) {
	if email != "" && !ValidateEmail(email) {
		vr.AddError(fieldName + " deve ter um formato válido")
	}
}

// ValidatePasswordField validates password field
func (vr *ValidationResult) ValidatePasswordField(password, fieldName string) {
	if password != "" {
		if valid, errors := ValidatePassword(password); !valid {
			for _, err := range errors {
				vr.AddError(fieldName + ": " + err)
			}
		}
	}
}

// ValidateLengthField validates string length field
func (vr *ValidationResult) ValidateLengthField(value string, min, max int, fieldName string) {
	if !ValidateStringLength(value, min, max) {
		vr.AddError(fmt.Sprintf("%s deve ter entre %d e %d caracteres", fieldName, min, max))
	}
}

// ValidatePositiveField validates positive number field
func (vr *ValidationResult) ValidatePositiveField(value decimal.Decimal, fieldName string) {
	if !value.GreaterThan(decimal.Zero) {
		vr.AddError(fieldName + " deve ser maior que zero")
	}
}

// ValidateNonNegativeField validates non-negative number field
func (vr *ValidationResult) ValidateNonNegativeField(value decimal.Decimal, fieldName string) {
	if value.LessThan(decimal.Zero) {
		vr.AddError(fieldName + " não pode ser negativo")
	}
}

// ValidateDateField validates date field
func (vr *ValidationResult) ValidateDateField(date time.Time, fieldName string) {
	if !ValidateDate(date) {
		vr.AddError(fieldName + " deve ser uma data válida")
	}
}

// ValidateDateRangeField validates date range field
func (vr *ValidationResult) ValidateDateRangeField(start, end time.Time, fieldName string) {
	if !ValidateDateRange(start, end) {
		vr.AddError(fieldName + " deve ter data de início anterior à data de fim")
	}
}

// ValidateStatusField validates status field
func (vr *ValidationResult) ValidateStatusField(status string, allowedStatuses []string, fieldName string) {
	if !ValidateStatus(status, allowedStatuses) {
		vr.AddError(fmt.Sprintf("%s deve ser um dos valores: %s", fieldName, strings.Join(allowedStatuses, ", ")))
	}
}
