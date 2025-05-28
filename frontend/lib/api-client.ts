import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { AuthResponse, ApiError } from './types';
import { getElectric, syncData, setElectricData, getElectricData, generateId } from './electric';

class ApiClient {
  private client: AxiosInstance;
  private token: string | null = null;
  private retryQueue: Array<() => Promise<unknown>> = [];
  private isRefreshing = false;

  constructor() {
    this.client = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
    this.loadStoredToken();
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Adicionar token se disponível
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }

        // Adicionar headers para ElectricSQL
        config.headers['X-Electric-Client'] = 'agronexus-frontend';
        config.headers['X-Request-ID'] = generateId();

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        // Sucesso - trigger sync se necessário
        this.handleSuccessfulResponse(response);
        return response;
      },
      async (error) => {
        const originalRequest = error.config;

        // Erro 401 - Token expirado
        if (error.response?.status === 401 && !originalRequest._retry) {
          return this.handleUnauthorized(originalRequest);
        }

        // Erro de rede - tentar ElectricSQL
        if (!error.response && navigator.onLine === false) {
          return this.handleOfflineError(originalRequest);
        }

        return Promise.reject(this.formatError(error));
      }
    );
  }

  private async handleSuccessfulResponse(response: AxiosResponse) {
    // Trigger sincronização em background após operação bem-sucedida
    if (navigator.onLine && this.shouldTriggerSync(response.config)) {
      setTimeout(() => {
        syncData().catch(error => 
          console.warn('Sincronização automática falhou:', error)
        );
      }, 1000);
    }
  }

  private shouldTriggerSync(config: AxiosRequestConfig): boolean {
    // Trigger sync apenas para operações de escrita
    return ['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase() || '');
  }

  private async handleUnauthorized(originalRequest: AxiosRequestConfig & { _retry?: boolean }) {
    if (this.isRefreshing) {
      // Adicionar à fila de retry
      return new Promise((resolve, reject) => {
        this.retryQueue.push(async () => {
          try {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${this.token}`;
            }
            const response = await this.client(originalRequest);
            resolve(response);
          } catch (error) {
            reject(error);
          }
        });
      });
    }

    originalRequest._retry = true;
    this.isRefreshing = true;

    try {
      // Tentar refresh token
      const newToken = await this.refreshToken();
      this.setToken(newToken);

      // Processar fila de retry
      this.retryQueue.forEach(callback => callback());
      this.retryQueue = [];

      // Retry request original
      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
      }
      return this.client(originalRequest);

    } catch (refreshError) {
      // Refresh falhou - redirecionar para login
      this.handleAuthFailure();
      return Promise.reject(refreshError);
    } finally {
      this.isRefreshing = false;
    }
  }

  private async handleOfflineError(originalRequest: AxiosRequestConfig): Promise<AxiosResponse> {
    const electric = getElectric();
    if (!electric) {
      throw new Error('Sem conexão e ElectricSQL não disponível');
    }

    console.log('🔌 Tentando operação offline com ElectricSQL');

    try {
      // Para operações GET, tentar cache
      if (originalRequest.method?.toLowerCase() === 'get') {
        const cacheKey = this.generateCacheKey(originalRequest);
        const cachedData = await getElectricData(cacheKey);
        
        if (cachedData) {
          return {
            data: cachedData,
            status: 200,
            statusText: 'OK (Cached)',
            headers: {},
            config: originalRequest,
            request: originalRequest
          } as AxiosResponse;
        }
      }

      // Para operações de escrita, salvar localmente para sync posterior
      if (['post', 'put', 'patch', 'delete'].includes(originalRequest.method?.toLowerCase() || '')) {
        return this.handleOfflineWrite(originalRequest);
      }

      throw new Error('Dados não disponíveis offline');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Operação offline falhou';
      throw new Error(`Operação offline falhou: ${errorMessage}`);
    }
  }

  private async handleOfflineWrite(originalRequest: AxiosRequestConfig): Promise<AxiosResponse> {
    const electric = getElectric();
    if (!electric) {
      throw new Error('ElectricSQL não disponível para operação offline');
    }

    try {
      // Salvar operação pendente para sincronização posterior
      const pendingOperation = {
        id: generateId(),
        method: originalRequest.method,
        url: originalRequest.url,
        data: originalRequest.data,
        headers: originalRequest.headers,
        timestamp: new Date(),
        synced: false
      };

      await electric.db.pending_operations.create({
        data: pendingOperation
      });

      // Simular resposta de sucesso
      const mockResponse = {
        data: { 
          id: generateId(), 
          ...originalRequest.data,
          _pendingSync: true 
        },
        status: 201,
        statusText: 'Created (Pending Sync)',
        headers: {},
        config: originalRequest,
        request: originalRequest
      } as AxiosResponse;

      return mockResponse;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Falha ao salvar operação offline';
      throw new Error(`Falha ao salvar operação offline: ${errorMessage}`);
    }
  }

  private generateCacheKey(config: AxiosRequestConfig): string {
    const url = config.url;
    const params = config.params ? JSON.stringify(config.params) : '';
    return `${url}_${params}`;
  }

  private async refreshToken(): Promise<string> {
    const storedData = localStorage.getItem('agronexus_user');
    if (!storedData) {
      throw new Error('Nenhum refresh token encontrado');
    }

    const userData = JSON.parse(storedData);
    if (!userData.refresh_token) {
      throw new Error('Refresh token não encontrado');
    }

    const response = await this.client.post<AuthResponse>('/auth/refresh', {
      refresh_token: userData.refresh_token,
    });

    return response.data.token;
  }

  private handleAuthFailure() {
    this.removeToken();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }

  private formatError(error: unknown): ApiError {
    // Type guard to check if error has axios response structure
    const hasResponse = (err: unknown): err is { response: { data?: { error?: string; message?: string; details?: unknown }; status?: number } } => {
      return typeof err === 'object' && err !== null && 'response' in err;
    };
    
    const hasMessage = (err: unknown): err is { message: string } => {
      return typeof err === 'object' && err !== null && 'message' in err;
    };

    return {
      error: hasResponse(error) ? error.response?.data?.error || 'Erro desconhecido' : 'Erro desconhecido',
      message: hasResponse(error) ? 
        error.response?.data?.message || (hasMessage(error) ? error.message : 'Erro desconhecido') :
        hasMessage(error) ? error.message : 'Erro desconhecido',
      details: hasResponse(error) ? error.response?.data?.details : undefined,
      status: hasResponse(error) ? error.response?.status : undefined,
      offline: !navigator.onLine
    };
  }

  private loadStoredToken() {
    if (typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('agronexus_user');
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser);
          if (userData.token) {
            this.setToken(userData.token);
          }
        } catch (error) {
          console.error('Erro ao carregar token:', error);
          localStorage.removeItem('agronexus_user');
        }
      }
    }
  }

  // Métodos públicos
  setToken(token: string) {
    this.token = token;
    this.updateStoredToken(token);
  }

  removeToken() {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('agronexus_user');
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private updateStoredToken(token: string) {
    if (typeof window !== 'undefined') {
      const existingData = localStorage.getItem('agronexus_user');
      if (existingData) {
        try {
          const userData = JSON.parse(existingData);
          userData.token = token;
          localStorage.setItem('agronexus_user', JSON.stringify(userData));
        } catch (error) {
          console.error('Erro ao atualizar token:', error);
        }
      }
    }
  }

  // Operação offline-first
  async offlineFirstRequest<T>(
    operation: () => Promise<T>,
    cacheKey?: string,
    fallbackData?: T
  ): Promise<T> {
    try {
      // Tentar online primeiro
      if (navigator.onLine) {
        const result = await operation();
        
        // Cache resultado se fornecida chave
        if (cacheKey) {
          await setElectricData(cacheKey, result);
        }
        
        return result;
      } else {
        throw new Error('Modo offline');
      }
    } catch (error) {
      // Tentar cache ElectricSQL
      if (cacheKey) {
        const cachedData = await getElectricData<T>(cacheKey);
        if (cachedData) {
          return cachedData;
        }
      }
      
      // Usar fallback se fornecido
      if (fallbackData !== undefined) {
        return fallbackData;
      }
      
      throw error;
    }
  }

  // Métodos HTTP com suporte offline
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const cacheKey = this.generateCacheKey({ url, params: config?.params });
    
    return this.offlineFirstRequest(
      async () => {
        const response = await this.client.get<T>(url, config);
        return response.data;
      },
      cacheKey
    );
  }

  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.post<T>(url, data, config);
    return response.data;
  }

  async put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.put<T>(url, data, config);
    return response.data;
  }

  async patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.patch<T>(url, data, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<T>(url, config);
    return response.data;
  }

  // Health check
  async checkHealth(): Promise<boolean> {
    try {
      await this.client.get('/health');
      return true;
    } catch {
      return false;
    }
  }

  // Upload de arquivos
  async uploadFile<T>(
    url: string, 
    file: File, 
    onProgress?: (progress: number) => void
  ): Promise<T> {
    const formData = new FormData();
    formData.append('file', file);

    const config: AxiosRequestConfig = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    };

    const response = await this.client.post<T>(url, formData, config);
    return response.data;
  }

  // Sincronizar operações pendentes
  async syncPendingOperations(): Promise<void> {
    const electric = getElectric();
    if (!electric) return;

    try {
      const pendingOps = await electric.db.pending_operations.findMany({
        where: { synced: false }
      });

      for (const op of pendingOps) {
        try {
          const method = op.method as string;
          const url = op.url as string;
          const data = typeof op.data === 'string' ? JSON.parse(op.data) : op.data;
          const headers = typeof op.headers === 'string' ? JSON.parse(op.headers) : op.headers;
          
          await this.client({
            method: method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
            url,
            data,
            headers
          } as AxiosRequestConfig);

          // Marcar como sincronizado
          await electric.db.pending_operations.update({
            where: { id: op.id as string },
            data: { synced: true }
          });

        } catch (error) {
          console.error(`Erro ao sincronizar operação ${op.id}:`, error);
        }
      }
    } catch (error) {
      console.error('Erro ao sincronizar operações pendentes:', error);
    }
  }
}

// Instância global
export const apiClient = new ApiClient();
export default apiClient;

// Auto-sincronização quando voltar online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    apiClient.syncPendingOperations().catch(error =>
      console.error('Erro na sincronização automática:', error)
    );
  });
}