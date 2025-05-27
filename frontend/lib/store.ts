import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { User, Talhao, ItemEstoque, Tarefa } from './types';
import AuthService from './services/auth.service';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (userData: any) => Promise<boolean>;
  logout: () => void;
  updateUser: (userData: Partial<User>) => void;
  checkAuth: () => void;
}

interface AppState {
  // Estados globais
  isOnline: boolean;
  lastSync: Date | null;
  
  // Cache de dados
  talhoes: Talhao[];
  estoque: ItemEstoque[];
  tarefas: Tarefa[];
  
  // Loading states
  loadingTalhoes: boolean;
  loadingEstoque: boolean;
  loadingTarefas: boolean;
  
  // Actions
  setOnlineStatus: (isOnline: boolean) => void;
  setLastSync: (date: Date) => void;
  setTalhoes: (talhoes: Talhao[]) => void;
  setEstoque: (estoque: ItemEstoque[]) => void;
  setTarefas: (tarefas: Tarefa[]) => void;
  setLoadingTalhoes: (loading: boolean) => void;
  setLoadingEstoque: (loading: boolean) => void;
  setLoadingTarefas: (loading: boolean) => void;
}

// Store de autenticação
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

      register: async (userData: any) => {
        set({ isLoading: true });
        try {
          const response = await AuthService.register(userData);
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

      logout: () => {
        AuthService.logout();
        set({ 
          user: null, 
          isAuthenticated: false, 
          isLoading: false 
        });
      },

      updateUser: (userData: Partial<User>) => {
        const currentUser = get().user;
        if (currentUser) {
          set({ 
            user: { ...currentUser, ...userData } 
          });
        }
      },

      checkAuth: () => {
        const isAuth = AuthService.isAuthenticated();
        const currentUser = AuthService.getCurrentUser();
        
        set({ 
          isAuthenticated: isAuth,
          user: currentUser,
          isLoading: false
        });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        user: state.user, 
        isAuthenticated: state.isAuthenticated 
      }),
    }
  )
);

// Store principal da aplicação
export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Estados iniciais
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      lastSync: null,
      talhoes: [],
      estoque: [],
      tarefas: [],
      loadingTalhoes: false,
      loadingEstoque: false,
      loadingTarefas: false,

      // Actions
      setOnlineStatus: (isOnline: boolean) => set({ isOnline }),
      setLastSync: (date: Date) => set({ lastSync: date }),
      setTalhoes: (talhoes: Talhao[]) => set({ talhoes }),
      setEstoque: (estoque: ItemEstoque[]) => set({ estoque }),
      setTarefas: (tarefas: Tarefa[]) => set({ tarefas }),
      setLoadingTalhoes: (loading: boolean) => set({ loadingTalhoes: loading }),
      setLoadingEstoque: (loading: boolean) => set({ loadingEstoque: loading }),
      setLoadingTarefas: (loading: boolean) => set({ loadingTarefas: loading }),
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        talhoes: state.talhoes,
        estoque: state.estoque,
        tarefas: state.tarefas,
        lastSync: state.lastSync,
      }),
    }
  )
);

// Hook para monitorar status online/offline
export const useOnlineStatus = () => {
  const { isOnline, setOnlineStatus } = useAppStore();

  // Detectar mudanças no status de conectividade
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => setOnlineStatus(true));
    window.addEventListener('offline', () => setOnlineStatus(false));
  }

  return isOnline;
};
