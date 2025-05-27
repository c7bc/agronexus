'use client';

import React, { useState, useEffect, createContext, useContext } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useAppStore, useAuthStore } from './store';
import { initElectric, getElectric, syncData } from './electric';
import type { Electric } from '../generated/client';

interface ElectricContextType {
  electric: Electric | null;
  isInitialized: boolean;
  isConnected: boolean;
  initializeElectric: () => Promise<void>;
  syncNow: () => Promise<void>;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
}

const ElectricContext = createContext<ElectricContextType | null>(null);

export const useElectric = () => {
  const context = useContext(ElectricContext);
  if (!context) {
    throw new Error('useElectric deve ser usado dentro de ElectricProvider');
  }
  return context;
};

interface ElectricProviderProps {
  children: React.ReactNode;
}

function ElectricProvider({ children }: ElectricProviderProps) {
  const [electric, setElectric] = useState<Electric | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const { setElectricStatus } = useAppStore();
  const { checkAuth } = useAuthStore();

  const initializeElectric = async () => {
    if (electric || isInitialized) return;

    setConnectionStatus('connecting');
    try {
      console.log('🔌 Inicializando ElectricSQL...');
      const electricInstance = await initElectric();
      
      setElectric(electricInstance);
      setIsInitialized(true);
      setIsConnected(electricInstance.isConnected);
      setElectricStatus(electricInstance.isConnected);
      setConnectionStatus('connected');
      
      console.log('✅ ElectricSQL inicializado com sucesso');
      
      // Configurar listeners de mudanças
      electricInstance.notifier.subscribeToDataChanges((notification) => {
        console.log('🔄 Dados alterados no ElectricSQL:', notification);
        // Trigger refresh das queries quando houver mudanças
        if (typeof window !== 'undefined' && window.queryClient) {
          window.queryClient.invalidateQueries();
        }
      });

    } catch (error) {
      console.error('❌ Erro ao inicializar ElectricSQL:', error);
      setConnectionStatus('error');
      setElectricStatus(false);
    }
  };

  const syncNow = async () => {
    if (!electric || !navigator.onLine) {
      console.warn('⚠️ Não é possível sincronizar: ElectricSQL não disponível ou offline');
      return;
    }

    try {
      console.log('🔄 Iniciando sincronização manual...');
      await syncData();
      console.log('✅ Sincronização concluída');
    } catch (error) {
      console.error('❌ Erro na sincronização:', error);
      throw error;
    }
  };

  // Auto-inicializar quando possível
  useEffect(() => {
    const autoInit = async () => {
      // Aguardar um pouco para garantir que o DOM está pronto
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Verificar se há token de autenticação
      if (typeof window !== 'undefined') {
        const userData = localStorage.getItem('agronexus_user');
        if (userData) {
          try {
            const parsed = JSON.parse(userData);
            if (parsed.token && parsed.loggedIn) {
              await initializeElectric();
            }
          } catch (error) {
            console.warn('⚠️ Erro ao verificar dados de auth:', error);
          }
        }
      }
    };

    autoInit();
  }, []);

  // Monitor de conectividade
  useEffect(() => {
    const handleOnline = async () => {
      if (electric && !isConnected) {
        try {
          await electric.connect();
          setIsConnected(true);
          setElectricStatus(true);
          setConnectionStatus('connected');
          
          // Auto-sync quando voltar online
          setTimeout(() => {
            syncNow().catch(error => 
              console.warn('⚠️ Auto-sync falhou:', error)
            );
          }, 1000);
        } catch (error) {
          console.error('❌ Erro ao reconectar ElectricSQL:', error);
          setConnectionStatus('error');
        }
      }
    };

    const handleOffline = () => {
      setIsConnected(false);
      setElectricStatus(false);
      setConnectionStatus('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [electric, isConnected, setElectricStatus]);

  // Verificar conexão periodicamente
  useEffect(() => {
    if (!electric) return;

    const checkConnection = () => {
      const connected = electric.isConnected;
      if (connected !== isConnected) {
        setIsConnected(connected);
        setElectricStatus(connected);
        setConnectionStatus(connected ? 'connected' : 'disconnected');
      }
    };

    const interval = setInterval(checkConnection, 5000);
    return () => clearInterval(interval);
  }, [electric, isConnected, setElectricStatus]);

  const contextValue: ElectricContextType = {
    electric,
    isInitialized,
    isConnected,
    initializeElectric,
    syncNow,
    connectionStatus,
  };

  return (
    <ElectricContext.Provider value={contextValue}>
      {children}
    </ElectricContext.Provider>
  );
}

interface AppProvidersProps {
  children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutos
            gcTime: 1000 * 60 * 30, // 30 minutos
            retry: (failureCount, error: any) => {
              if (error?.status === 401 || error?.status === 403 || error?.status === 404) {
                return false;
              }
              return failureCount < 3;
            },
            refetchOnWindowFocus: false,
            refetchOnReconnect: 'always',
          },
          mutations: {
            retry: (failureCount, error: any) => {
              if (error?.status && error.status >= 400 && error.status < 500) {
                return false;
              }
              return failureCount < 2;
            },
          },
        },
      })
  );

  const { setOnlineStatus, syncAllData } = useAppStore();
  const { checkAuth } = useAuthStore();

  // Disponibilizar queryClient globalmente para ElectricSQL
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).queryClient = queryClient;
    }
  }, [queryClient]);

  useEffect(() => {
    // Verificar autenticação ao carregar
    checkAuth();

    // Configurar listeners de conectividade
    const handleOnline = async () => {
      setOnlineStatus(true);
      
      // Refetch todas as queries quando voltar online
      queryClient.refetchQueries();
      
      // Sincronizar dados automaticamente
      try {
        await syncAllData();
      } catch (error) {
        console.warn('⚠️ Auto-sync falhou:', error);
      }
    };

    const handleOffline = () => {
      setOnlineStatus(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Verificar status inicial
    setOnlineStatus(navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnlineStatus, checkAuth, queryClient, syncAllData]);

  return (
    <ElectricProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        {process.env.NODE_ENV === 'development' && <ReactQueryDevtools />}
      </QueryClientProvider>
    </ElectricProvider>
  );
}

export default AppProviders;