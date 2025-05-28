import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, Talhao, ItemEstoque, Tarefa } from './types';
import AuthService from './services/auth.service';
import { getElectric, setElectricData, getElectricData, syncData } from './electric';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (userData: Record<string, unknown>) => Promise<boolean>;
  logout: () => void;
  updateUser: (userData: Partial<User>) => void;
  checkAuth: () => void;
  syncUserData: () => Promise<void>;
}

interface AppState {
  // Estados globais
  isOnline: boolean;
  isElectricConnected: boolean;
  lastSync: Date | null;
  
  // Cache de dados
  talhoes: Talhao[];
  estoque: ItemEstoque[];
  tarefas: Tarefa[];
  
  // Loading states
  loadingTalhoes: boolean;
  loadingEstoque: boolean;
  loadingTarefas: boolean;
  isSyncing: boolean;
  
  // Actions
  setOnlineStatus: (isOnline: boolean) => void;
  setElectricStatus: (isConnected: boolean) => void;
  setLastSync: (date: Date) => void;
  setTalhoes: (talhoes: Talhao[]) => void;
  setEstoque: (estoque: ItemEstoque[]) => void;
  setTarefas: (tarefas: Tarefa[]) => void;
  setLoadingTalhoes: (loading: boolean) => void;
  setLoadingEstoque: (loading: boolean) => void;
  setLoadingTarefas: (loading: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  syncAllData: () => Promise<void>;
  loadFromElectric: () => Promise<void>;
}

// ElectricSQL storage adapter
const electricStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      const data = await getElectricData(name);
      return data ? JSON.stringify(data) : null;
    } catch {
      return localStorage.getItem(name);
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    try {
      const data = JSON.parse(value);
      await setElectricData(name, data);
    } catch (error) {
      console.warn('⚠️ Fallback para localStorage:', error);
    }
    localStorage.setItem(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    try {
      await setElectricData(name, null);
    } catch (error) {
      console.warn('⚠️ Erro ao remover do ElectricSQL:', error);
    }
    localStorage.removeItem(name);
  },
};

// Store de autenticação com ElectricSQL
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const response = await AuthService.login({ email, password });
          
          // Salvar no ElectricSQL
          const electric = getElectric();
          if (electric) {
            await electric.db.usuarios.upsert({
              where: { id: response.user.id },
              update: { ...response.user, synced: true, updated_at: new Date() },
              create: { ...response.user, synced: true, created_at: new Date(), updated_at: new Date() }
            });
          }
          
          set({ 
            user: response.user, 
            isAuthenticated: true, 
            isLoading: false 
          });
          return true;
        } catch (error) {
          console.error('Erro no login:', error);
          set({ isLoading: false });
          return false;
        }
      },

      register: async (userData: Record<string, unknown>) => {
        set({ isLoading: true });
        try {
          const response = await AuthService.register(userData);
          
          // Salvar no ElectricSQL
          const electric = getElectric();
          if (electric) {
            await electric.db.usuarios.create({
              data: { ...response.user, synced: true, created_at: new Date(), updated_at: new Date() }
            });
          }
          
          set({ 
            user: response.user, 
            isAuthenticated: true, 
            isLoading: false 
          });
          return true;
        } catch (error) {
          console.error('Erro no registro:', error);
          set({ isLoading: false });
          return false;
        }
      },

      logout: async () => {
        const electric = getElectric();
        if (electric) {
          try {
            // Limpar dados do usuário no ElectricSQL
            await electric.db.cache_data.deleteMany({
              where: { key: { startsWith: 'user_' } }
            });
          } catch (error) {
            console.warn('⚠️ Erro ao limpar dados do ElectricSQL:', error);
          }
        }
        
        await AuthService.logout();
        set({ 
          user: null, 
          isAuthenticated: false, 
          isLoading: false 
        });
      },

      updateUser: async (userData: Partial<User>) => {
        const currentUser = get().user;
        if (currentUser) {
          const updatedUser = { ...currentUser, ...userData };
          
          // Atualizar no ElectricSQL
          const electric = getElectric();
          if (electric) {
            try {
              await electric.db.usuarios.update({
                where: { id: currentUser.id },
                data: { ...updatedUser, synced: false, updated_at: new Date() }
              });
            } catch (error) {
              console.warn('⚠️ Erro ao atualizar usuário no ElectricSQL:', error);
            }
          }
          
          set({ user: updatedUser });
        }
      },

      checkAuth: async () => {
        const isAuth = AuthService.isAuthenticated();
        let currentUser = AuthService.getCurrentUser();
        
        // Se não há usuário no localStorage, tentar ElectricSQL
        if (!currentUser) {
          const electric = getElectric();
          if (electric) {
            try {
              const electricUser = await electric.db.usuarios.findFirst({
                where: { synced: true },
                orderBy: { updated_at: 'desc' }
              });
              if (electricUser) {
                currentUser = electricUser as User;
              }
            } catch (error) {
              console.warn('⚠️ Erro ao buscar usuário do ElectricSQL:', error);
            }
          }
        }
        
        set({ 
          isAuthenticated: isAuth && !!currentUser,
          user: currentUser,
          isLoading: false
        });
      },

      syncUserData: async () => {
        const electric = getElectric();
        if (!electric || !navigator.onLine) return;

        try {
          const currentUser = get().user;
          if (currentUser) {
            // Sincronizar dados do usuário
            await AuthService.syncAuthData();
            
            // Atualizar estado local
            const updatedProfile = await AuthService.getProfile();
            set({ user: updatedProfile.user });
          }
        } catch (error) {
          console.error('❌ Erro na sincronização do usuário:', error);
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: electricStorage,
      partialize: (state) => ({ 
        user: state.user, 
        isAuthenticated: state.isAuthenticated 
      }),
    }
  )
);

// Store principal da aplicação com ElectricSQL
export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Estados iniciais
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      isElectricConnected: false,
      lastSync: null,
      talhoes: [],
      estoque: [],
      tarefas: [],
      loadingTalhoes: false,
      loadingEstoque: false,
      loadingTarefas: false,
      isSyncing: false,

      // Actions
      setOnlineStatus: (isOnline: boolean) => set({ isOnline }),
      
      setElectricStatus: (isConnected: boolean) => set({ isElectricConnected: isConnected }),
      
      setLastSync: (date: Date) => {
        set({ lastSync: date });
        setElectricData('last_sync', date).catch(console.warn);
      },
      
      setTalhoes: async (talhoes: Talhao[]) => {
        set({ talhoes });
        
        // Salvar no ElectricSQL
        const electric = getElectric();
        if (electric) {
          try {
            for (const talhao of talhoes) {
              await electric.db.talhoes.upsert({
                where: { id: talhao.id },
                update: { ...talhao, synced: true, updated_at: new Date() },
                create: { ...talhao, synced: true, created_at: new Date(), updated_at: new Date() }
              });
            }
          } catch (error) {
            console.warn('⚠️ Erro ao salvar talhões no ElectricSQL:', error);
          }
        }
      },
      
      setEstoque: async (estoque: ItemEstoque[]) => {
        set({ estoque });
        
        // Salvar no ElectricSQL
        const electric = getElectric();
        if (electric) {
          try {
            for (const item of estoque) {
              await electric.db.estoque_itens.upsert({
                where: { id: item.id },
                update: { ...item, synced: true, updated_at: new Date() },
                create: { ...item, synced: true, created_at: new Date(), updated_at: new Date() }
              });
            }
          } catch (error) {
            console.warn('⚠️ Erro ao salvar estoque no ElectricSQL:', error);
          }
        }
      },
      
      setTarefas: async (tarefas: Tarefa[]) => {
        set({ tarefas });
        
        // Salvar no ElectricSQL
        const electric = getElectric();
        if (electric) {
          try {
            for (const tarefa of tarefas) {
              await electric.db.tarefas.upsert({
                where: { id: tarefa.id },
                update: { ...tarefa, synced: true, updated_at: new Date() },
                create: { ...tarefa, synced: true, created_at: new Date(), updated_at: new Date() }
              });
            }
          } catch (error) {
            console.warn('⚠️ Erro ao salvar tarefas no ElectricSQL:', error);
          }
        }
      },
      
      setLoadingTalhoes: (loading: boolean) => set({ loadingTalhoes: loading }),
      setLoadingEstoque: (loading: boolean) => set({ loadingEstoque: loading }),
      setLoadingTarefas: (loading: boolean) => set({ loadingTarefas: loading }),
      setSyncing: (syncing: boolean) => set({ isSyncing: syncing }),
      
      syncAllData: async () => {
        if (!navigator.onLine) return;
        
        set({ isSyncing: true });
        try {
          await syncData();
          await get().loadFromElectric();
          set({ lastSync: new Date() });
        } catch (error) {
          console.error('❌ Erro na sincronização:', error);
        } finally {
          set({ isSyncing: false });
        }
      },
      
      loadFromElectric: async () => {
        const electric = getElectric();
        if (!electric) return;

        try {
          // Carregar dados do ElectricSQL
          const [talhoes, estoque, tarefas] = await Promise.all([
            electric.db.talhoes.findMany({ where: { deleted: { not: true } } }),
            electric.db.estoque_itens.findMany({ where: { deleted: { not: true } } }),
            electric.db.tarefas.findMany({ where: { deleted: { not: true } } })
          ]);

          set({
            talhoes: talhoes as Talhao[],
            estoque: estoque as ItemEstoque[],
            tarefas: tarefas as Tarefa[]
          });
        } catch (error) {
          console.error('❌ Erro ao carregar dados do ElectricSQL:', error);
        }
      },
    }),
    {
      name: 'app-storage',
      storage: electricStorage,
      partialize: (state) => ({
        talhoes: state.talhoes,
        estoque: state.estoque,
        tarefas: state.tarefas,
        lastSync: state.lastSync,
      }),
    }
  )
);

// Hook para monitorar status online/offline com ElectricSQL
export const useOnlineStatus = () => {
  const { isOnline, isElectricConnected, setOnlineStatus, setElectricStatus } = useAppStore();

  // Detectar mudanças no status de conectividade
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      setOnlineStatus(true);
      // Verificar ElectricSQL quando voltar online
      const electric = getElectric();
      setElectricStatus(electric?.isConnected ?? false);
    });
    
    window.addEventListener('offline', () => {
      setOnlineStatus(false);
      setElectricStatus(false);
    });
  }

  return isOnline && isElectricConnected;
};