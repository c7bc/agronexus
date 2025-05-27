import apiClient from '@/lib/api-client';
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  User,
  ConfiguracaoUsuario,
} from '@/lib/types';
import { withOfflineSupport, setOfflineData, getOfflineData } from '@/lib/electric';

export interface ProfileResponse {
  user: User;
  stats: {
    total_talhoes: number;
    area_total_cultivada: string;
    tarefas_pendentes: number;
    alertas_ativos: number;
  };
  configuracao: ConfiguracaoUsuario;
}

export interface UpdateProfileRequest {
  name?: string;
  phone?: string;
  farm_name?: string;
  farm_address?: string;
  farm_area?: number;
  farm_coordinates?: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export class AuthService {
  // Login do usuário
  static async login(credentials: LoginRequest): Promise<AuthResponse> {
    return withOfflineSupport(async () => {
      const response = await apiClient.post<AuthResponse>('/auth/login', credentials);
      
      // Armazenar token no cliente
      apiClient.setToken(response.token);
      
      // Salvar dados completos no localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('agronexus_user', JSON.stringify({
          ...response.user,
          token: response.token,
          refresh_token: response.refresh_token,
          expires_in: response.expires_in,
          loggedIn: true,
        }));
      }
      
      // Salvar dados offline
      setOfflineData('auth_token', response.token);
      setOfflineData('user_profile', response.user);
      
      return response;
    });
  }

  // Registro de novo usuário
  static async register(userData: RegisterRequest): Promise<AuthResponse> {
    return withOfflineSupport(async () => {
      const response = await apiClient.post<AuthResponse>('/auth/register', userData);
      
      // Armazenar token no cliente
      apiClient.setToken(response.token);
      
      // Salvar dados completos no localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('agronexus_user', JSON.stringify({
          ...response.user,
          token: response.token,
          refresh_token: response.refresh_token,
          expires_in: response.expires_in,
          loggedIn: true,
        }));
      }
      
      // Salvar dados offline
      setOfflineData('auth_token', response.token);
      setOfflineData('user_profile', response.user);
      
      return response;
    });
  }

  // Logout
  static async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      // Mesmo se der erro no servidor, vamos limpar localmente
      console.warn('Erro ao fazer logout no servidor:', error);
    } finally {
      apiClient.removeToken();
      if (typeof window !== 'undefined') {
        localStorage.removeItem('agronexus_user');
        window.location.href = '/login';
      }
    }
  }

  // Obter perfil do usuário
  static async getProfile(): Promise<ProfileResponse> {
    return withOfflineSupport(
      async () => {
        const response = await apiClient.get<ProfileResponse>('/auth/profile');
        
        // Salvar dados offline
        setOfflineData('user_profile', response.user);
        setOfflineData('user_stats', response.stats);
        setOfflineData('user_config', response.configuracao);
        
        return response;
      },
      // Fallback offline
      {
        user: getOfflineData('user_profile') || {} as User,
        stats: getOfflineData('user_stats') || {
          total_talhoes: 0,
          area_total_cultivada: "0",
          tarefas_pendentes: 0,
          alertas_ativos: 0,
        },
        configuracao: getOfflineData('user_config') || {} as ConfiguracaoUsuario,
      }
    );
  }

  // Atualizar perfil do usuário
  static async updateProfile(data: UpdateProfileRequest): Promise<{ message: string; user: User }> {
    const response = await apiClient.put<{ message: string; user: User }>('/auth/profile', data);
    
    // Atualizar dados no localStorage
    if (typeof window !== 'undefined') {
      const storedData = localStorage.getItem('agronexus_user');
      if (storedData) {
        try {
          const userData = JSON.parse(storedData);
          const updatedData = { ...userData, ...response.user };
          localStorage.setItem('agronexus_user', JSON.stringify(updatedData));
        } catch (error) {
          console.error('Erro ao atualizar dados no localStorage:', error);
        }
      }
    }
    
    return response;
  }

  // Alterar senha
  static async changePassword(data: ChangePasswordRequest): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>('/auth/change-password', data);
  }

  // Refresh token
  static async refreshToken(): Promise<AuthResponse> {
    const storedData = localStorage.getItem('agronexus_user');
    if (!storedData) {
      throw new Error('Nenhum refresh token encontrado');
    }

    const userData = JSON.parse(storedData);
    if (!userData.refresh_token) {
      throw new Error('Refresh token não encontrado');
    }

    const response = await apiClient.post<AuthResponse>('/auth/refresh', {
      refresh_token: userData.refresh_token,
    });

    // Atualizar token
    apiClient.setToken(response.token);
    
    // Atualizar dados no localStorage
    const updatedData = {
      ...userData,
      ...response.user,
      token: response.token,
      refresh_token: response.refresh_token,
      expires_in: response.expires_in,
    };
    localStorage.setItem('agronexus_user', JSON.stringify(updatedData));

    return response;
  }

  // Verificar se usuário está autenticado
  static isAuthenticated(): boolean {
    if (typeof window === 'undefined') return false;
    
    const storedData = localStorage.getItem('agronexus_user');
    if (!storedData) return false;

    try {
      const userData = JSON.parse(storedData);
      return userData.loggedIn && userData.token;
    } catch {
      localStorage.removeItem('agronexus_user');
      return false;
    }
  }

  // Obter dados do usuário do localStorage
  static getCurrentUser(): User | null {
    if (typeof window === 'undefined') return null;
    
    const storedData = localStorage.getItem('agronexus_user');
    if (!storedData) return null;

    try {
      const userData = JSON.parse(storedData);
      if (userData.loggedIn) {
        return userData as User;
      }
    } catch {
      localStorage.removeItem('agronexus_user');
    }
    
    return null;
  }
}

export default AuthService;
