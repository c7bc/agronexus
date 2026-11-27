import { useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { RegisterRequest, User, Talhao, ItemEstoque, Tarefa } from './types';
import AuthService from './services/auth.service';
import { getElectric, setElectricData, getElectricData, syncData } from './electric';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (userData: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
  checkAuth: () => void;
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

function isTalhao(item: Record<string, unknown>): item is Record<string, unknown> & Talhao {
  return typeof item.id === 'string' && typeof item.user_id === 'string' &&
    typeof item.nome === 'string' && typeof item.cultura === 'string';
}

function isItemEstoque(item: Record<string, unknown>): item is Record<string, unknown> & ItemEstoque {
  return typeof item.id === 'string' && typeof item.user_id === 'string' &&
    typeof item.nome === 'string' && typeof item.categoria === 'string';
}

function isTarefa(item: Record<string, unknown>): item is Record<string, unknown> & Tarefa {
  return typeof item.id === 'string' && typeof item.user_id === 'string' &&
    typeof item.titulo === 'string' && typeof item.progresso === 'number';
}

// ElectricSQL storage adapter
const electricStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (typeof window === "undefined") return null;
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

// A sessão gravada pelo serviço é a fonte de verdade na reabertura do app.
export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { user } = await AuthService.login({ email, password });
      set({ user, isAuthenticated: true });
      return true;
    } finally {
      set({ isLoading: false });
    }
  },

  register: async (userData) => {
    set({ isLoading: true });
    try {
      const { user } = await AuthService.register(userData);
      set({ user, isAuthenticated: true });
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    try {
      await AuthService.logout();
    } finally {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  updateUser: (userData) => {
    const user = get().user;
    if (user) set({ user: { ...user, ...userData } });
  },

  checkAuth: () => {
    const user = AuthService.isAuthenticated() ? AuthService.getCurrentUser() : null;
    set({ isAuthenticated: Boolean(user), user });
  },
}));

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
            talhoes: talhoes.filter(isTalhao),
            estoque: estoque.filter(isItemEstoque),
            tarefas: tarefas.filter(isTarefa)
          });
        } catch (error) {
          console.error('❌ Erro ao carregar dados do ElectricSQL:', error);
        }
      },
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => electricStorage),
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

  useEffect(() => {
    const onOnline = () => {
      setOnlineStatus(true);
      setElectricStatus(getElectric()?.isConnected ?? false);
    };
    const onOffline = () => {
      setOnlineStatus(false);
      setElectricStatus(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setOnlineStatus, setElectricStatus]);

  return isOnline && isElectricConnected;
};