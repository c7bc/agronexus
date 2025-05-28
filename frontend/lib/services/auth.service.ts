import apiClient from '@/lib/api-client';
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  User,
  ConfiguracaoUsuario,
} from '@/lib/types';
import { initElectric, getElectric, setElectricData, getElectricData } from '@/lib/electric';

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
            // Salvar usuário na tabela user
            await electric.db.user.upsert({
              where: { id: response.user.id },
              update: {
                ...response.user,
                synced: true,
                updated_at: new Date().toISOString()
              },
              create: {
                ...response.user,
                synced: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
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
          const offlineUser = await electric.db.user.findFirst({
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
                user: offlineUser as unknown as User,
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
            await electric.db.user.create({
              data: {
                ...response.user,
                synced: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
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
              key: 'user_'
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
            await electric.db.user.upsert({
              where: { id: response.user.id },
              update: {
                ...response.user,
                synced: true,
                updated_at: new Date().toISOString()
              },
              create: {
                ...response.user,
                synced: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              }
            });

            // Salvar configurações se existirem
            if (response.configuracao) {
              await electric.db.configuracao_usuario.upsert({
                where: { id: response.configuracao.id },
                update: {
                  ...response.configuracao,
                  synced: true,
                  updated_at: new Date().toISOString()
                },
                create: {
                  ...response.configuracao,
                  synced: true,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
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
          const offlineUser = await electric.db.user.findFirst({
            where: { synced: true }
          });

          const offlineConfig = await electric.db.configuracao_usuario.findFirst({
            where: { user_id: offlineUser?.id }
          });

          // Dados de cache
          const cachedStats = await getElectricData('user_stats');
          
          if (offlineUser) {
            console.log('🔌 Usando perfil offline do ElectricSQL');
            
            return {
              user: offlineUser as unknown as User,
              stats: (cachedStats as ProfileResponse['stats']) || {
                total_talhoes: 0,
                area_total_cultivada: "0",
                tarefas_pendentes: 0,
                alertas_ativos: 0,
              },
              configuracao: (offlineConfig as unknown as ConfiguracaoUsuario) || {
                id: '',
                user_id: '',
                preferencias_notificacao: {
                  email: {
                    alertas_clima: true,
                    relatorios: true,
                    tarefas: true,
                    estoque: true,
                    sistema: true,
                  },
                  sms: {
                    alertas_clima: false,
                    relatorios: false,
                    tarefas: true,
                    estoque: false,
                    sistema: false,
                  },
                  push: {
                    alertas_clima: true,
                    relatorios: false,
                    tarefas: true,
                    estoque: true,
                    sistema: true,
                  },
                },
                idioma_interface: 'pt-BR',
                unidade_medida: 'metric' as const,
                timezone_usuario: 'America/Sao_Paulo',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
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
          user: cachedProfile as User,
          stats: (cachedStats as ProfileResponse['stats']) || {
            total_talhoes: 0,
            area_total_cultivada: "0",
            tarefas_pendentes: 0,
            alertas_ativos: 0,
          },
          configuracao: (cachedConfig as unknown as ConfiguracaoUsuario) || {
            id: '',
            user_id: '',
            preferencias_notificacao: {
              email: {
                alertas_clima: true,
                relatorios: true,
                tarefas: true,
                estoque: true,
                sistema: true,
              },
              sms: {
                alertas_clima: false,
                relatorios: false,
                tarefas: true,
                estoque: false,
                sistema: false,
              },
              push: {
                alertas_clima: true,
                relatorios: false,
                tarefas: true,
                estoque: true,
                sistema: true,
              },
            },
            idioma_interface: 'pt-BR',
            unidade_medida: 'metric' as const,
            timezone_usuario: 'America/Sao_Paulo',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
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
            await electric.db.user.update({
              where: { id: response.user.id },
              data: {
                ...response.user,
                synced: true,
                updated_at: new Date().toISOString()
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
      // Operação offline - salvar localmente
      if (electric) {
        try {
          const currentUser = await electric.db.user.findFirst({});
          
          if (currentUser) {
            const updatedUser = { ...currentUser, ...data };
            
            // Atualizar localmente
            await electric.db.user.update({
              where: { id: currentUser.id as string },
              data: {
                ...updatedUser,
                synced: false,
                updated_at: new Date().toISOString()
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
          await electric.db.user.upsert({
            where: { id: response.user.id },
            update: {
              ...response.user,
              synced: true,
              updated_at: new Date().toISOString()
            },
            create: {
              ...response.user,
              synced: true,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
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
      const user = await electric.db.user.findFirst({
        where: { synced: true }
      });

      return user as User | null;
    } catch (error) {
      console.error('❌ Erro ao buscar usuário do ElectricSQL:', error);
      return null;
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

  // Update notification settings
  static async updateNotificationSettings(data: { preferencias_notificacao: ConfiguracaoUsuario['preferencias_notificacao'] }): Promise<void> {
    const electric = await initElectric().catch(() => null);
    
    try {
      if (navigator.onLine) {
        await apiClient.patch('/auth/notification-settings', data);
      }
      
      // Salvar offline no ElectricSQL
      if (electric) {
        await setElectricData('user_config', data);
      }
    } catch (error) {
      console.error('❌ Erro ao atualizar configurações de notificação:', error);
      throw error;
    }
  }

  // Update general settings
  static async updateGeneralSettings(data: Record<string, string | number | boolean>): Promise<void> {
    const electric = await initElectric().catch(() => null);
    
    try {
      if (navigator.onLine) {
        await apiClient.patch('/auth/general-settings', data);
      }
      
      // Salvar offline no ElectricSQL
      if (electric) {
        await setElectricData('general_config', data);
      }
    } catch (error) {
      console.error('❌ Erro ao atualizar configurações gerais:', error);
      throw error;
    }
  }

  // Reset all settings to default
  static async resetSettings(): Promise<void> {
    const electric = await initElectric().catch(() => null);
    
    try {
      if (navigator.onLine) {
        await apiClient.post('/auth/reset-settings', {});
      }
      
      // Limpar dados offline
      if (electric) {
        await setElectricData('user_config', null);
        await setElectricData('general_config', null);
      }
    } catch (error) {
      console.error('❌ Erro ao resetar configurações:', error);
      throw error;
    }
  }

  // Upgrade user plan
  static async upgradePlan(planName: string): Promise<{ checkout_url?: string }> {
    try {
      if (navigator.onLine) {
        const response = await apiClient.post<{ checkout_url: string }>('/auth/upgrade-plan', { plan: planName });
        return response;
      }
      
      // Offline fallback
      return { checkout_url: undefined };
    } catch (error) {
      console.error('❌ Erro ao processar upgrade do plano:', error);
      throw error;
    }
  }

  // Export user data
  static async exportUserData(): Promise<Record<string, unknown>> {
    const electric = await initElectric().catch(() => null);
    
    try {
      if (navigator.onLine) {
        const response = await apiClient.get<Record<string, unknown>>('/auth/export-data');
        return response;
      }
      
      // Offline fallback - get data from ElectricSQL
      if (electric) {
        const userData = await getElectricData('complete_user_data') as Record<string, unknown> | null;
        return userData || {} as Record<string, unknown>;
      }
      
      return {} as Record<string, unknown>;
    } catch (error) {
      console.error('❌ Erro ao exportar dados do usuário:', error);
      throw error;
    }
  }

  // Delete user account
  static async deleteAccount(): Promise<void> {
    try {
      if (navigator.onLine) {
        await apiClient.delete('/auth/delete-account');
      }
      
      // Clear all local data
      if (typeof window !== 'undefined') {
        localStorage.removeItem('agronexus_user');
        localStorage.removeItem('agronexus_token');
      }
      
      // Clear ElectricSQL data
      const electric = await initElectric().catch(() => null);
      if (electric) {
        // Clear all user data from Electric
        await setElectricData('complete_user_data', null);
        await setElectricData('user_config', null);
        await setElectricData('general_config', null);
      }
    } catch (error) {
      console.error('❌ Erro ao excluir conta:', error);
      throw error;
    }
  }

  // Revoke all user sessions
  static async revokeAllSessions(): Promise<void> {
    try {
      if (navigator.onLine) {
        await apiClient.post('/auth/revoke-all-sessions', {});
      }
    } catch (error) {
      console.error('❌ Erro ao revogar sessões:', error);
      throw error;
    }
  }
}

export default AuthService;
