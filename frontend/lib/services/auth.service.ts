import apiClient from '@/lib/api-client';
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  User,
  ConfiguracaoUsuario,
} from '@/lib/types';
import { initElectric, getElectric, setElectricData, getElectricData, generateId } from '@/lib/electric';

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
  // Login do usuário com ElectricSQL real
  static async login(credentials: LoginRequest): Promise<AuthResponse> {
    const electric = await initElectric().catch(() => null);
    
    try {
      // Tentar login online
      if (navigator.onLine) {
        const response = await apiClient.post<AuthResponse>('/auth/login', credentials);
        
        // Armazenar token no cliente
        apiClient.setToken(response.token);
        
        // Salvar dados completos no localStorage para compatibilidade
        if (typeof window !== 'undefined') {
          localStorage.setItem('agronexus_user', JSON.stringify({
            ...response.user,
            token: response.token,
            refresh_token: response.refresh_token,
            expires_in: response.expires_in,
            loggedIn: true,
          }));
        }
        
        // Salvar no ElectricSQL se disponível
        if (electric) {
          try {
            // Salvar usuário na tabela usuarios
            await electric.db.usuarios.upsert({
              where: { id: response.user.id },
              update: {
                ...response.user,
                synced: true,
                updated_at: new Date()
              },
              create: {
                ...response.user,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });

            // Salvar token em cache
            await setElectricData('auth_token', response.token);
            await setElectricData('auth_refresh_token', response.refresh_token);
            await setElectricData('user_profile', response.user);
            
            console.log('✅ Dados de login salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar login no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Sem conexão para login');
      }
    } catch (error) {
      // Fallback offline para login (apenas se credenciais já foram validadas antes)
      if (electric) {
        try {
          const offlineUser = await electric.db.usuarios.findFirst({
            where: { email: credentials.email }
          });
          
          if (offlineUser) {
            // Verificar se há token cached
            const cachedToken = await getElectricData<string>('auth_token');
            const cachedRefreshToken = await getElectricData<string>('auth_refresh_token');
            
            if (cachedToken) {
              console.log('🔌 Login offline usando dados do ElectricSQL');
              
              // Configurar token no cliente
              apiClient.setToken(cachedToken);
              
              // Salvar no localStorage para compatibilidade
              if (typeof window !== 'undefined') {
                localStorage.setItem('agronexus_user', JSON.stringify({
                  ...offlineUser,
                  token: cachedToken,
                  refresh_token: cachedRefreshToken || '',
                  expires_in: 86400,
                  loggedIn: true,
                }));
              }
              
              return {
                user: offlineUser as User,
                token: cachedToken,
                refresh_token: cachedRefreshToken || '',
                expires_in: 86400
              };
            }
          }
        } catch (electricError) {
          console.error('❌ Erro no login offline:', electricError);
        }
      }
      
      throw error;
    }
  }

  // Registro de novo usuário com ElectricSQL
  static async register(userData: RegisterRequest): Promise<AuthResponse> {
    const electric = await initElectric().catch(() => null);
    
    try {
      // Tentar registro online
      if (navigator.onLine) {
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
        
        // Salvar no ElectricSQL se disponível
        if (electric) {
          try {
            await electric.db.usuarios.create({
              data: {
                ...response.user,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });

            await setElectricData('auth_token', response.token);
            await setElectricData('auth_refresh_token', response.refresh_token);
            await setElectricData('user_profile', response.user);
            
            console.log('✅ Dados de registro salvos no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar registro no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Registro requer conexão com internet');
      }
    } catch (error) {
      // Registro offline não é permitido (requer validação no servidor)
      throw error;
    }
  }

  // Logout com limpeza completa
  static async logout(): Promise<void> {
    const electric = getElectric();
    
    try {
      // Tentar logout no servidor se online
      if (navigator.onLine) {
        await apiClient.post('/auth/logout');
      }
    } catch (error) {
      console.warn('⚠️ Erro ao fazer logout no servidor:', error);
    } finally {
      // Limpeza local sempre
      apiClient.removeToken();
      
      // Limpar localStorage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('agronexus_user');
      }
      
      // Limpar dados do ElectricSQL se disponível
      if (electric) {
        try {
          await setElectricData('auth_token', null);
          await setElectricData('auth_refresh_token', null);
          await setElectricData('user_profile', null);
          
          // Opcional: limpar cache de dados do usuário
          await electric.db.cache_data.deleteMany({
            where: {
              key: {
                startsWith: 'user_'
              }
            }
          });
          
          console.log('🗑️ Dados de autenticação removidos do ElectricSQL');
        } catch (electricError) {
          console.warn('⚠️ Erro ao limpar dados do ElectricSQL:', electricError);
        }
      }
      
      // Redirecionar para login
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
  }

  // Obter perfil do usuário com ElectricSQL
  static async getProfile(): Promise<ProfileResponse> {
    const electric = getElectric();
    
    try {
      // Tentar busca online primeiro
      if (navigator.onLine) {
        const response = await apiClient.get<ProfileResponse>('/auth/profile');
        
        // Salvar dados atualizados no ElectricSQL
        if (electric) {
          try {
            // Atualizar dados do usuário
            await electric.db.usuarios.upsert({
              where: { id: response.user.id },
              update: {
                ...response.user,
                synced: true,
                updated_at: new Date()
              },
              create: {
                ...response.user,
                synced: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            });

            // Salvar configurações se existirem
            if (response.configuracao) {
              await electric.db.configuracoes_usuario.upsert({
                where: { user_id: response.user.id },
                update: {
                  ...response.configuracao,
                  synced: true,
                  updated_at: new Date()
                },
                create: {
                  ...response.configuracao,
                  synced: true,
                  created_at: new Date(),
                  updated_at: new Date()
                }
              });
            }

            // Cache dados para acesso rápido
            await setElectricData('user_profile', response.user);
            await setElectricData('user_stats', response.stats);
            await setElectricData('user_config', response.configuracao);
            
            console.log('✅ Perfil atualizado no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao salvar perfil no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline');
      }
    } catch (error) {
      // Fallback para dados offline do ElectricSQL
      if (electric) {
        try {
          const offlineUser = await electric.db.usuarios.findFirst({
            where: { synced: true },
            orderBy: { updated_at: 'desc' }
          });

          const offlineConfig = await electric.db.configuracoes_usuario.findFirst({
            where: { user_id: offlineUser?.id },
            orderBy: { updated_at: 'desc' }
          });

          // Dados de cache
          const cachedStats = await getElectricData('user_stats');
          
          if (offlineUser) {
            console.log('🔌 Usando perfil offline do ElectricSQL');
            
            return {
              user: offlineUser as User,
              stats: cachedStats || {
                total_talhoes: 0,
                area_total_cultivada: "0",
                tarefas_pendentes: 0,
                alertas_ativos: 0,
              },
              configuracao: (offlineConfig || {}) as ConfiguracaoUsuario,
            };
          }
        } catch (electricError) {
          console.error('❌ Erro ao buscar perfil offline:', electricError);
        }
      }
      
      // Fallback final para localStorage
      const cachedProfile = await getElectricData('user_profile');
      const cachedStats = await getElectricData('user_stats');
      const cachedConfig = await getElectricData('user_config');
      
      if (cachedProfile) {
        console.log('🗂️ Usando perfil do cache');
        return {
          user: cachedProfile,
          stats: cachedStats || {
            total_talhoes: 0,
            area_total_cultivada: "0",
            tarefas_pendentes: 0,
            alertas_ativos: 0,
          },
          configuracao: cachedConfig || {} as ConfiguracaoUsuario,
        };
      }
      
      throw error;
    }
  }

  // Atualizar perfil do usuário com ElectricSQL
  static async updateProfile(data: UpdateProfileRequest): Promise<{ message: string; user: User }> {
    const electric = getElectric();
    
    try {
      // Tentar atualização online
      if (navigator.onLine) {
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
        
        // Atualizar no ElectricSQL
        if (electric) {
          try {
            await electric.db.usuarios.update({
              where: { id: response.user.id },
              data: {
                ...response.user,
                synced: true,
                updated_at: new Date()
              }
            });

            await setElectricData('user_profile', response.user);
            console.log('✅ Perfil atualizado no ElectricSQL');
          } catch (electricError) {
            console.warn('⚠️ Erro ao atualizar perfil no ElectricSQL:', electricError);
          }
        }
        
        return response;
      } else {
        throw new Error('Modo offline');
      }
    } catch (error) {
      // Operação offline - salvar para sincronização posterior
      if (electric) {
        try {
          const currentUser = await electric.db.usuarios.findFirst({
            orderBy: { updated_at: 'desc' }
          });
          
          if (currentUser) {
            const updatedUser = { ...currentUser, ...data };
            
            // Atualizar localmente
            await electric.db.usuarios.update({
              where: { id: currentUser.id },
              data: {
                ...updatedUser,
                synced: false,
                updated_at: new Date()
              }
            });

            // Salvar operação pendente
            await electric.db.pending_operations.create({
              data: {
                id: generateId(),
                table_name: 'usuarios',
                operation: 'UPDATE',
                data: JSON.stringify({ id: currentUser.id, ...data }),
                synced: false,
                created_at: new Date()
              }
            });

            await setElectricData('user_profile', updatedUser);
            
            console.log('🔌 Perfil atualizado offline - pendente sync');
            
            return {
              message: 'Perfil atualizado offline (pendente sincronização)',
              user: updatedUser as User
            };
          }
        } catch (electricError) {
          console.error('❌ Erro na atualização offline:', electricError);
        }
      }
      
      throw error;
    }
  }

  // Alterar senha (sempre requer conexão)
  static async changePassword(data: ChangePasswordRequest): Promise<{ message: string }> {
    if (!navigator.onLine) {
      throw new Error('Alteração de senha requer conexão com internet');
    }
    
    return apiClient.post<{ message: string }>('/auth/change-password', data);
  }

  // Refresh token com ElectricSQL
  static async refreshToken(): Promise<AuthResponse> {
    const electric = getElectric();
    
    // Tentar refresh token do localStorage primeiro
    let refreshToken: string | null = null;
    
    if (typeof window !== 'undefined') {
      const storedData = localStorage.getItem('agronexus_user');
      if (storedData) {
        try {
          const userData = JSON.parse(storedData);
          refreshToken = userData.refresh_token;
        } catch (error) {
          console.error('Erro ao ler refresh token do localStorage:', error);
        }
      }
    }
    
    // Fallback para ElectricSQL
    if (!refreshToken && electric) {
      refreshToken = await getElectricData('auth_refresh_token');
    }
    
    if (!refreshToken) {
      throw new Error('Nenhum refresh token encontrado');
    }

    try {
      const response = await apiClient.post<AuthResponse>('/auth/refresh', {
        refresh_token: refreshToken,
      });

      // Atualizar token no cliente
      apiClient.setToken(response.token);
      
      // Atualizar dados no localStorage
      if (typeof window !== 'undefined') {
        const existingData = localStorage.getItem('agronexus_user');
        if (existingData) {
          try {
            const userData = JSON.parse(existingData);
            const updatedData = {
              ...userData,
              ...response.user,
              token: response.token,
              refresh_token: response.refresh_token,
              expires_in: response.expires_in,
            };
            localStorage.setItem('agronexus_user', JSON.stringify(updatedData));
          } catch (error) {
            console.error('Erro ao atualizar localStorage:', error);
          }
        }
      }
      
      // Atualizar no ElectricSQL
      if (electric) {
        try {
          await electric.db.usuarios.upsert({
            where: { id: response.user.id },
            update: {
              ...response.user,
              synced: true,
              updated_at: new Date()
            },
            create: {
              ...response.user,
              synced: true,
              created_at: new Date(),
              updated_at: new Date()
            }
          });

          await setElectricData('auth_token', response.token);
          await setElectricData('auth_refresh_token', response.refresh_token);
          await setElectricData('user_profile', response.user);
          
          console.log('✅ Token renovado e salvo no ElectricSQL');
        } catch (electricError) {
          console.warn('⚠️ Erro ao salvar token renovado no ElectricSQL:', electricError);
        }
      }

      return response;
    } catch (error) {
      // Se refresh falhar, limpar dados e forçar novo login
      this.logout();
      throw error;
    }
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

  // Obter dados do usuário do localStorage (compatibilidade)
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

  // Obter usuário atual do ElectricSQL
  static async getCurrentUserFromElectric(): Promise<User | null> {
    const electric = getElectric();
    if (!electric) return null;

    try {
      const user = await electric.db.usuarios.findFirst({
        where: { synced: true },
        orderBy: { updated_at: 'desc' }
      });

      return user as User | null;
    } catch (error) {
      console.error('❌ Erro ao buscar usuário do ElectricSQL:', error);
      return null;
    }
  }

  // Sincronizar dados de autenticação
  static async syncAuthData(): Promise<void> {
    const electric = getElectric();
    if (!electric || !navigator.onLine) return;

    try {
      // Buscar operações pendentes de usuário
      const pendingUserOps = await electric.db.pending_operations.findMany({
        where: {
          table_name: 'usuarios',
          synced: false
        },
        orderBy: { created_at: 'asc' }
      });

      for (const op of pendingUserOps) {
        try {
          const operationData = JSON.parse(op.data);
          
          switch (op.operation) {
            case 'UPDATE':
              await apiClient.put(`/auth/profile`, operationData);
              break;
            // Adicionar outros tipos de operação conforme necessário
          }

          // Marcar como sincronizado
          await electric.db.pending_operations.update({
            where: { id: op.id },
            data: { synced: true }
          });

          console.log(`✅ Operação ${op.operation} sincronizada`);
        } catch (syncError) {
          console.error(`❌ Erro ao sincronizar operação ${op.id}:`, syncError);
        }
      }
    } catch (error) {
      console.error('❌ Erro na sincronização de dados de auth:', error);
    }
  }

  // Verificar e renovar token automaticamente
  static async checkAndRefreshToken(): Promise<boolean> {
    if (!this.isAuthenticated()) return false;

    const storedData = localStorage.getItem('agronexus_user');
    if (!storedData) return false;

    try {
      const userData = JSON.parse(storedData);
      const tokenExpiry = userData.expires_in * 1000; // Converter para ms
      const now = Date.now();
      const tokenAge = now - (userData.loginTime || 0);

      // Se token está próximo do vencimento (90% do tempo), renovar
      if (tokenAge > tokenExpiry * 0.9) {
        await this.refreshToken();
        return true;
      }

      return true;
    } catch (error) {
      console.error('❌ Erro ao verificar token:', error);
      return false;
    }
  }
}

export default AuthService;