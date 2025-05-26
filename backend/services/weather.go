package services

import (
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"sync"
	"time"

	"agronexus-backend/models"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

// WeatherService gerencia dados climáticos
type WeatherService struct {
	apiKey      string
	client      *http.Client
	rateLimiter chan struct{}
	cache       map[string]CacheEntry
	cacheTTL    time.Duration
	cacheMutex  sync.RWMutex
}

// CacheEntry representa entrada no cache
type CacheEntry struct {
	Data      interface{}
	ExpiresAt time.Time
}

// NewWeatherService cria uma nova instância do serviço de clima
func NewWeatherService() *WeatherService {
	return &WeatherService{
		apiKey:      os.Getenv("OPENWEATHER_API_KEY"),
		rateLimiter: make(chan struct{}, 60), // 60 calls per minute
		cache:       make(map[string]CacheEntry),
		cacheTTL:    10 * time.Minute,
		client: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

// OpenWeatherResponse estrutura da resposta da API OpenWeather
type OpenWeatherResponse struct {
	Main struct {
		Temp      float64 `json:"temp"`
		FeelsLike float64 `json:"feels_like"`
		TempMin   float64 `json:"temp_min"`
		TempMax   float64 `json:"temp_max"`
		Pressure  float64 `json:"pressure"`
		Humidity  int     `json:"humidity"`
		SeaLevel  float64 `json:"sea_level"`
		GrndLevel float64 `json:"grnd_level"`
	} `json:"main"`
	Weather []struct {
		ID          int    `json:"id"`
		Main        string `json:"main"`
		Description string `json:"description"`
		Icon        string `json:"icon"`
	} `json:"weather"`
	Visibility int `json:"visibility"`
	Wind       struct {
		Speed float64 `json:"speed"`
		Deg   int     `json:"deg"`
		Gust  float64 `json:"gust"`
	} `json:"wind"`
	Rain struct {
		OneHour   float64 `json:"1h"`
		ThreeHour float64 `json:"3h"`
	} `json:"rain"`
	Snow struct {
		OneHour   float64 `json:"1h"`
		ThreeHour float64 `json:"3h"`
	} `json:"snow"`
	Clouds struct {
		All int `json:"all"`
	} `json:"clouds"`
	DT  int64 `json:"dt"`
	Sys struct {
		Type    int    `json:"type"`
		ID      int    `json:"id"`
		Country string `json:"country"`
		Sunrise int64  `json:"sunrise"`
		Sunset  int64  `json:"sunset"`
	} `json:"sys"`
	Timezone int    `json:"timezone"`
	ID       int    `json:"id"`
	Name     string `json:"name"`
	Cod      int    `json:"cod"`
}

// ForecastResponse estrutura da resposta de previsão
type ForecastResponse struct {
	Cod     string `json:"cod"`
	Message int    `json:"message"`
	Cnt     int    `json:"cnt"`
	List    []struct {
		DT   int64 `json:"dt"`
		Main struct {
			Temp      float64 `json:"temp"`
			FeelsLike float64 `json:"feels_like"`
			TempMin   float64 `json:"temp_min"`
			TempMax   float64 `json:"temp_max"`
			Pressure  float64 `json:"pressure"`
			SeaLevel  float64 `json:"sea_level"`
			GrndLevel float64 `json:"grnd_level"`
			Humidity  int     `json:"humidity"`
			TempKf    float64 `json:"temp_kf"`
		} `json:"main"`
		Weather []struct {
			ID          int    `json:"id"`
			Main        string `json:"main"`
			Description string `json:"description"`
			Icon        string `json:"icon"`
		} `json:"weather"`
		Clouds struct {
			All int `json:"all"`
		} `json:"clouds"`
		Wind struct {
			Speed float64 `json:"speed"`
			Deg   int     `json:"deg"`
			Gust  float64 `json:"gust"`
		} `json:"wind"`
		Visibility int `json:"visibility"`
		Rain       struct {
			ThreeHour float64 `json:"3h"`
		} `json:"rain"`
		Snow struct {
			ThreeHour float64 `json:"3h"`
		} `json:"snow"`
		Pop   float64 `json:"pop"`
		DtTxt string  `json:"dt_txt"`
		Sys   struct {
			Pod string `json:"pod"`
		} `json:"sys"`
	} `json:"list"`
	City struct {
		ID    int    `json:"id"`
		Name  string `json:"name"`
		Coord struct {
			Lat float64 `json:"lat"`
			Lon float64 `json:"lon"`
		} `json:"coord"`
		Country    string `json:"country"`
		Population int    `json:"population"`
		Timezone   int    `json:"timezone"`
		Sunrise    int64  `json:"sunrise"`
		Sunset     int64  `json:"sunset"`
	} `json:"city"`
}

// validateCoordinates valida coordenadas
func (w *WeatherService) validateCoordinates(lat, lon float64) error {
	if lat < -90 || lat > 90 {
		return fmt.Errorf("latitude inválida: %.6f (deve estar entre -90 e 90)", lat)
	}
	if lon < -180 || lon > 180 {
		return fmt.Errorf("longitude inválida: %.6f (deve estar entre -180 e 180)", lon)
	}
	return nil
}

// makeAPIRequest faz requisição para API com rate limiting
func (w *WeatherService) makeAPIRequest(url string) ([]byte, error) {
	// Aguardar rate limiter
	select {
	case w.rateLimiter <- struct{}{}:
		defer func() {
			go func() {
				time.Sleep(time.Minute)
				<-w.rateLimiter
			}()
		}()
	case <-time.After(5 * time.Second):
		return nil, fmt.Errorf("timeout aguardando rate limiter")
	}

	resp, err := w.client.Get(url)
	if err != nil {
		return nil, fmt.Errorf("erro na requisição HTTP: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("erro na API OpenWeather: status %d, body: %s", resp.StatusCode, string(body))
	}

	return io.ReadAll(resp.Body)
}

// GetCurrentWeather obtém dados climáticos atuais para coordenadas específicas
func (w *WeatherService) GetCurrentWeather(userID uuid.UUID, lat, lon float64) (*models.DadosClimaticos, error) {
	if err := w.validateCoordinates(lat, lon); err != nil {
		return nil, err
	}

	if w.apiKey == "" {
		return nil, fmt.Errorf("OPENWEATHER_API_KEY não configurada")
	}

	url := fmt.Sprintf("https://api.openweathermap.org/data/2.5/weather?lat=%.6f&lon=%.6f&appid=%s&units=metric&lang=pt_br",
		lat, lon, w.apiKey)

	body, err := w.makeAPIRequest(url)
	if err != nil {
		return nil, err
	}

	var weatherResp OpenWeatherResponse
	if err := json.Unmarshal(body, &weatherResp); err != nil {
		return nil, fmt.Errorf("erro ao fazer parse da resposta: %v", err)
	}

	// Converter precipitação
	precipitacao := weatherResp.Rain.OneHour
	if precipitacao == 0 {
		precipitacao = weatherResp.Rain.ThreeHour / 3 // Média por hora
	}

	dadosClimaticos := &models.DadosClimaticos{
		UserID:             userID,
		DataColeta:         time.Unix(weatherResp.DT, 0),
		Temperatura:        decimal.NewFromFloat(weatherResp.Main.Temp),
		TemperaturaMin:     decimal.NewFromFloat(weatherResp.Main.TempMin),
		TemperaturaMax:     decimal.NewFromFloat(weatherResp.Main.TempMax),
		Umidade:            decimal.NewFromFloat(float64(weatherResp.Main.Humidity)),
		Precipitacao:       decimal.NewFromFloat(precipitacao),
		VelocidadeVento:    decimal.NewFromFloat(weatherResp.Wind.Speed * 3.6), // m/s para km/h
		DirecaoVento:       fmt.Sprintf("%d°", weatherResp.Wind.Deg),
		PressaoAtmosferica: decimal.NewFromFloat(weatherResp.Main.Pressure),
		IndiceUV:           decimal.NewFromFloat(5.0), // Valor padrão
		Visibilidade:       decimal.NewFromFloat(float64(weatherResp.Visibility)),
		Nebulosidade:       decimal.NewFromFloat(float64(weatherResp.Clouds.All)),
		Fonte:              "OpenWeather",
		Localizacao:        weatherResp.Name,
	}

	return dadosClimaticos, nil
}

// GetWeatherForecast obtém previsão do tempo para os próximos 5 dias
func (w *WeatherService) GetWeatherForecast(userID uuid.UUID, lat, lon float64) ([]models.DadosClimaticos, error) {
	if err := w.validateCoordinates(lat, lon); err != nil {
		return nil, err
	}

	if w.apiKey == "" {
		return nil, fmt.Errorf("OPENWEATHER_API_KEY não configurada")
	}

	url := fmt.Sprintf("https://api.openweathermap.org/data/2.5/forecast?lat=%.6f&lon=%.6f&appid=%s&units=metric&lang=pt_br",
		lat, lon, w.apiKey)

	body, err := w.makeAPIRequest(url)
	if err != nil {
		return nil, err
	}

	var forecastResp ForecastResponse
	if err := json.Unmarshal(body, &forecastResp); err != nil {
		return nil, fmt.Errorf("erro ao fazer parse da resposta: %v", err)
	}

	var previsoes []models.DadosClimaticos
	for _, item := range forecastResp.List {
		precipitacao := item.Rain.ThreeHour
		if precipitacao == 0 {
			precipitacao = item.Snow.ThreeHour
		}

		dadosClimaticos := models.DadosClimaticos{
			UserID:             userID,
			DataColeta:         time.Unix(item.DT, 0),
			Temperatura:        decimal.NewFromFloat(item.Main.Temp),
			TemperaturaMin:     decimal.NewFromFloat(item.Main.TempMin),
			TemperaturaMax:     decimal.NewFromFloat(item.Main.TempMax),
			Umidade:            decimal.NewFromFloat(float64(item.Main.Humidity)),
			Precipitacao:       decimal.NewFromFloat(precipitacao),
			VelocidadeVento:    decimal.NewFromFloat(item.Wind.Speed * 3.6), // m/s para km/h
			DirecaoVento:       fmt.Sprintf("%d°", item.Wind.Deg),
			PressaoAtmosferica: decimal.NewFromFloat(item.Main.Pressure),
			IndiceUV:           decimal.NewFromFloat(5.0), // Estimativa
			Visibilidade:       decimal.NewFromFloat(float64(item.Visibility)),
			Nebulosidade:       decimal.NewFromFloat(float64(item.Clouds.All)),
			Fonte:              "OpenWeather",
			Localizacao:        forecastResp.City.Name,
		}
		previsoes = append(previsoes, dadosClimaticos)
	}

	return previsoes, nil
}

// AnalyzeWeatherAlerts analisa dados climáticos e gera alertas
func (w *WeatherService) AnalyzeWeatherAlerts(userID uuid.UUID, dados *models.DadosClimaticos) []models.AlertaClimatico {
	var alertas []models.AlertaClimatico
	now := time.Now()

	temp, _ := dados.Temperatura.Float64()
	precipitacao, _ := dados.Precipitacao.Float64()
	vento, _ := dados.VelocidadeVento.Float64()
	umidade, _ := dados.Umidade.Float64()

	// Alerta de chuva forte
	if precipitacao > 15.0 {
		severidade := "Média"
		if precipitacao > 30.0 {
			severidade = "Alta"
		}
		if precipitacao > 50.0 {
			severidade = "Crítica"
		}

		dataFim := now.Add(12 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Precipitação",
			Severidade: severidade,
			Titulo:     "Chuva Forte Prevista",
			Descricao:  fmt.Sprintf("Precipitação de %.1fmm prevista. Monitore drenagem e proteja culturas sensíveis.", precipitacao),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	}

	// Alerta de temperatura extrema
	if temp > 38.0 {
		dataFim := now.Add(8 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Temperatura",
			Severidade: "Alta",
			Titulo:     "Temperatura Crítica",
			Descricao:  fmt.Sprintf("Temperatura crítica de %.1f°C. Irrigação emergencial recomendada.", temp),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	} else if temp > 32.0 {
		dataFim := now.Add(6 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Temperatura",
			Severidade: "Média",
			Titulo:     "Temperatura Elevada",
			Descricao:  fmt.Sprintf("Temperatura de %.1f°C. Monitore irrigação e proteção das culturas.", temp),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	}

	// Alerta de vento forte
	if vento > 40.0 {
		dataFim := now.Add(6 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Vento",
			Severidade: "Alta",
			Titulo:     "Vento Muito Forte",
			Descricao:  fmt.Sprintf("Vento de %.1f km/h. Risco de danos estruturais e acamamento.", vento),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	} else if vento > 25.0 {
		dataFim := now.Add(4 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Vento",
			Severidade: "Média",
			Titulo:     "Vento Forte",
			Descricao:  fmt.Sprintf("Vento de %.1f km/h. Proteja culturas altas e estruturas.", vento),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	}

	// Alerta de geada
	if temp < 5.0 {
		severidade := "Alta"
		if temp < 0.0 {
			severidade = "Crítica"
		}

		dataFim := now.Add(12 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Geada",
			Severidade: severidade,
			Titulo:     "Risco de Geada",
			Descricao:  fmt.Sprintf("Temperatura de %.1f°C. Ative proteção contra geada imediatamente.", temp),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	}

	// Alerta de condições de seca
	if umidade < 25 && precipitacao == 0 && temp > 30 {
		dataFim := now.Add(24 * time.Hour)
		alertas = append(alertas, models.AlertaClimatico{
			UserID:     userID,
			Tipo:       "Seca",
			Severidade: "Média",
			Titulo:     "Condições Severas de Seca",
			Descricao:  fmt.Sprintf("Umidade crítica (%.1f%%), alta temperatura e sem chuva. Irrigação urgente.", umidade),
			DataInicio: now,
			DataFim:    &dataFim,
			Ativo:      true,
			Automatico: true,
		})
	}

	return alertas
}

// CalculateIrrigationRecommendation calcula recomendações de irrigação
func (w *WeatherService) CalculateIrrigationRecommendation(
	dadosClimaticos *models.DadosClimaticos,
	talhao models.Talhao,
) (bool, float64, string) {
	temp, _ := dadosClimaticos.Temperatura.Float64()
	precipitacao, _ := dadosClimaticos.Precipitacao.Float64()
	umidade, _ := dadosClimaticos.Umidade.Float64()
	vento, _ := dadosClimaticos.VelocidadeVento.Float64()

	// Fatores para recomendação
	temperaturaAlta := temp > 28.0
	temperaturaExtrema := temp > 35.0
	umidadeBaixa := umidade < 50
	umidadeCritica := umidade < 30
	semChuva := precipitacao < 2.0
	ventoForte := vento > 15.0

	// Cálculo baseado na evapotranspiração (método simplificado)
	et0 := w.calculateEvapotranspiration(dadosClimaticos)

	// Ajustar por cultura e estágio
	kc := w.getCropCoefficient(talhao.Cultura, talhao.Status)
	etc := et0 * kc

	// Condições que requerem irrigação
	if temperaturaExtrema && umidadeCritica && semChuva {
		return true, etc * 1.5, "Condições extremas: temperatura muito alta, umidade crítica e sem chuva"
	} else if temperaturaAlta && umidadeBaixa && semChuva {
		return true, etc * 1.2, "Temperatura alta, umidade baixa e sem previsão de chuva"
	} else if umidadeBaixa && ventoForte && semChuva {
		return true, etc * 1.15, "Umidade baixa com vento forte (alta evaporação)"
	} else if temperaturaAlta && semChuva {
		return true, etc, "Temperatura elevada sem precipitação"
	}

	// Não irrigar se houver chuva suficiente prevista
	if precipitacao >= 5.0 {
		return false, 0, "Precipitação suficiente prevista"
	}

	return false, 0, "Condições normais"
}

// calculateEvapotranspiration calcula ET0 usando método simplificado
func (w *WeatherService) calculateEvapotranspiration(dados *models.DadosClimaticos) float64 {
	temp, _ := dados.Temperatura.Float64()
	vento, _ := dados.VelocidadeVento.Float64()
	umidade, _ := dados.Umidade.Float64()

	// Fórmula simplificada de Penman-Monteith
	// ET0 = delta/(delta+gamma) * Rn + gamma/(delta+gamma) * 6.43 * u2 * (es-ea)

	// Pressão de vapor de saturação (kPa)
	es := 0.6108 * math.Exp((17.27*temp)/(temp+237.3))

	// Pressão de vapor atual (kPa)
	ea := es * (umidade / 100.0)

	// Déficit de pressão de vapor
	vpd := es - ea

	// Inclinação da curva de pressão de vapor (kPa/°C)
	delta := (4098 * es) / math.Pow(temp+237.3, 2)

	// Constante psicrométrica (aproximada)
	gamma := 0.665

	// Velocidade do vento a 2m (simplificado)
	u2 := vento * 0.748 / 3.6 // converter km/h para m/s

	// ET0 (mm/dia) - versão simplificada
	et0 := (delta*15.0 + gamma*6.43*u2*vpd) / (delta + gamma)

	// Garantir valor positivo e razoável
	if et0 < 0 {
		et0 = 0
	}
	if et0 > 15 {
		et0 = 15
	}

	return et0
}

// getCropCoefficient retorna coeficiente da cultura baseado no tipo e estágio
func (w *WeatherService) getCropCoefficient(cultura, status string) float64 {
	coefficients := map[string]map[string]float64{
		"Soja": {
			"Plantio":         0.4,
			"Germinação":      0.5,
			"Desenvolvimento": 0.8,
			"Floração":        1.15,
			"Frutificação":    1.15,
			"Maturação":       0.7,
			"Pousio":          0.2,
		},
		"Milho": {
			"Plantio":         0.4,
			"Germinação":      0.5,
			"Desenvolvimento": 0.8,
			"Floração":        1.2,
			"Frutificação":    1.2,
			"Maturação":       0.8,
			"Pousio":          0.2,
		},
		"Algodão": {
			"Plantio":         0.4,
			"Germinação":      0.5,
			"Desenvolvimento": 0.8,
			"Floração":        1.25,
			"Frutificação":    1.25,
			"Maturação":       0.9,
			"Pousio":          0.2,
		},
		"Feijão": {
			"Plantio":         0.4,
			"Germinação":      0.5,
			"Desenvolvimento": 0.8,
			"Floração":        1.1,
			"Frutificação":    1.1,
			"Maturação":       0.6,
			"Pousio":          0.2,
		},
		"Café": {
			"Plantio":         0.6,
			"Germinação":      0.7,
			"Desenvolvimento": 0.9,
			"Floração":        1.1,
			"Frutificação":    1.1,
			"Maturação":       0.8,
			"Pousio":          0.3,
		},
	}

	if culturaMap, exists := coefficients[cultura]; exists {
		if kc, exists := culturaMap[status]; exists {
			return kc
		}
	}

	// Valor padrão baseado no estágio
	statusDefaults := map[string]float64{
		"Plantio":         0.4,
		"Germinação":      0.5,
		"Desenvolvimento": 0.8,
		"Floração":        1.1,
		"Frutificação":    1.1,
		"Maturação":       0.7,
		"Pousio":          0.2,
	}

	if kc, exists := statusDefaults[status]; exists {
		return kc
	}

	return 0.8 // Valor padrão geral
}
