import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AuthResponse, ApiError, User } from './types';
import { getElectric, syncData, setElectricData, getElectricData, generateId } from './electric';

type StoredSession = User & Pick<AuthResponse, 'token' | 'refresh_token' | 'expires_in'> & {
  loggedIn: true;
  loginTime: number;
};
const sessionKey = 'agronexus_user';
const authEndpoints = new Set(['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']);

class ApiClient {
  private client: AxiosInstance;
  private token: string | null = null;
  private sessionRefresh: Promise<AuthResponse> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
    this.token = this.readSession()?.token ?? null;
    if (typeof window !== 'undefined') {
      // Descarta rascunhos legados que podiam armazenar a senha.
      localStorage.removeItem('agronexus_offline_pending_registration');
    }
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
        const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
        if (!originalRequest) throw this.formatError(error);
        const isAuthRequest = authEndpoints.has(originalRequest.url ?? '');

        // Erro 401 - Token expirado
        if (error.response?.status === 401 && !isAuthRequest && !originalRequest._retry && this.readSession()) {
          return this.handleUnauthorized(originalRequest);
        }

        // Erro de rede - tentar ElectricSQL
        if (!error.response && !isAuthRequest && typeof navigator !== "undefined" && !navigator.onLine) {
          return this.handleOfflineError(originalRequest);
        }

        return Promise.reject(this.formatError(error));
      }
    );
  }

  private async handleSuccessfulResponse(response: AxiosResponse) {
    // Trigger sincronização em background após operação bem-sucedida
    if (typeof navigator !== "undefined" && navigator.onLine && this.shouldTriggerSync(response.config)) {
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

  private async handleUnauthorized(request: InternalAxiosRequestConfig & { _retry?: boolean }) {
    request._retry = true;
    const session = this.readSession();
    // Um 401 atrasado pode chegar depois da renovação em outra requisição.
    if (!session || request.headers.Authorization === `Bearer ${session.token}`) {
      await this.refreshSession();
    }
    return this.client(request);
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
    const account = this.readSession()?.id ?? 'public';
    return JSON.stringify([account, config.url ?? '', config.params ?? {}]);
  }

  async refreshSession(): Promise<AuthResponse> {
    if (this.sessionRefresh) return this.sessionRefresh;
    const refreshToken = this.readSession()?.refresh_token;
    if (!refreshToken) throw new Error('Entre novamente para continuar.');

    this.sessionRefresh = this.client.post<AuthResponse>('/auth/refresh', {
      refresh_token: refreshToken,
    }).then(({ data }) => {
      if (this.readSession()?.refresh_token !== refreshToken) {
        throw new Error('A sessão mudou durante a renovação.');
      }
      this.saveSession(data);
      return data;
    }).catch((error: unknown) => {
      if (typeof window !== 'undefined' &&
          typeof error === 'object' && error !== null && 'status' in error &&
          error.status === 401 && this.readSession()?.refresh_token === refreshToken) {
        this.removeToken();
        window.location.assign('/login');
      }
      throw error;
    }).finally(() => {
      this.sessionRefresh = null;
    });
    return this.sessionRefresh;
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
        error.response?.data?.message || error.response?.data?.error || (hasMessage(error) ? error.message : 'Erro desconhecido') :
        hasMessage(error) ? error.message : 'Erro desconhecido',
      details: hasResponse(error) ? error.response?.data?.details : undefined,
      status: hasResponse(error) ? error.response?.status : undefined,
      offline: typeof navigator !== 'undefined' && !navigator.onLine
    };
  }

  readSession(): StoredSession | null {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem(sessionKey);
    if (!stored) return null;

    try {
      const session: unknown = JSON.parse(stored);
      if (session && typeof session === 'object' && 'id' in session &&
          typeof session.id === 'string' && 'loggedIn' in session && session.loggedIn === true &&
          'token' in session && typeof session.token === 'string' && session.token &&
          'refresh_token' in session && typeof session.refresh_token === 'string') {
        return session as StoredSession;
      }
    } catch {
      // Dados persistidos inválidos são descartados.
    }
    localStorage.removeItem(sessionKey);
    return null;
  }

  saveSession(response: AuthResponse) {
    this.token = response.token;
    if (typeof window !== 'undefined') {
      localStorage.setItem(sessionKey, JSON.stringify({
        ...response.user,
        token: response.token,
        refresh_token: response.refresh_token,
        expires_in: response.expires_in,
        loggedIn: true,
        loginTime: Date.now(),
      } satisfies StoredSession));
    }
  }

  removeToken() {
    this.token = null;
    if (typeof window !== 'undefined') localStorage.removeItem(sessionKey);
  }

  getToken(): string | null {
    return this.token;
  }

  // Operação offline-first
  async offlineFirstRequest<T>(
    operation: () => Promise<T>,
    cacheKey?: string,
    fallbackData?: T
  ): Promise<T> {
    if (typeof navigator === 'undefined' || navigator.onLine) {
      const result = await operation();
      if (cacheKey) await setElectricData(cacheKey, result);
      return result;
    }

    if (cacheKey) {
      const cached = await getElectricData<T>(cacheKey);
      if (cached !== null) return cached;
    }
    if (fallbackData !== undefined) return fallbackData;
    throw new Error('Dados não disponíveis offline.');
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