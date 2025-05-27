"use client";

import { ElectricDatabase, electrify } from 'electric-sql/wa-sqlite';
import { Electric, schema } from '../generated/client';
import { v4 as uuidv4 } from 'uuid';

interface ElectricConfig {
  url: string;
  auth: {
    token: () => string | null;
  };
}

let electric: Electric | null = null;
let isInitializing = false;

// Configuração do ElectricSQL
const ELECTRIC_CONFIG: ElectricConfig = {
  url: process.env.NEXT_PUBLIC_ELECTRIC_URL || 'ws://localhost:5133',
  auth: {
    token: () => {
      if (typeof window !== 'undefined') {
        const userData = localStorage.getItem('agronexus_user');
        if (userData) {
          try {
            const parsed = JSON.parse(userData);
            return parsed.token || null;
          } catch {
            return null;
          }
        }
      }
      return null;
    },
  },
};

// Inicializar ElectricSQL
export const initElectric = async (): Promise<Electric> => {
  if (electric) {
    return electric;
  }

  if (isInitializing) {
    // Aguardar inicialização em progresso
    while (isInitializing && !electric) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (electric) return electric;
  }

  isInitializing = true;

  try {
    console.log('🔌 Inicializando ElectricSQL...');
    
    // Criar conexão com banco local
    const conn = await ElectricDatabase.init('agronexus.db');
    
    // Obter token de autenticação
    const token = ELECTRIC_CONFIG.auth.token();
    if (!token) {
      throw new Error('Token de autenticação não encontrado');
    }

    // Eletrificar a conexão
    electric = await electrify(conn, schema, {
      auth: {
        token,
      },
      url: ELECTRIC_CONFIG.url,
      timeout: 10000,
    });

    // Conectar ao servidor ElectricSQL
    await electric.connect();
    
    console.log('✅ ElectricSQL conectado com sucesso');
    
    // Configurar sincronização automática
    await setupAutoSync();
    
    return electric;
  } catch (error) {
    console.error('❌ Erro ao inicializar ElectricSQL:', error);
    electric = null;
    throw error;
  } finally {
    isInitializing = false;
  }
};

// Configurar sincronização automática
const setupAutoSync = async () => {
  if (!electric) return;

  try {
    // Sincronizar tabelas principais
    await electric.sync.syncTables([
      'usuarios',
      'talhoes', 
      'estoque_itens',
      'movimentacoes_estoque',
      'tarefas',
      'dados_climaticos',
      'sistemas_irrigacao',
      'configuracoes_usuario'
    ]);

    console.log('📊 Tabelas sincronizadas');

    // Configurar listeners de mudanças
    electric.notifier.subscribeToDataChanges((notification) => {
      console.log('🔄 Dados alterados:', notification);
      // Invalidar queries do React Query quando houver mudanças
      if (typeof window !== 'undefined' && window.queryClient) {
        window.queryClient.invalidateQueries();
      }
    });

  } catch (error) {
    console.error('❌ Erro na configuração de sync:', error);
  }
};

// Obter instância do Electric
export const getElectric = (): Electric | null => {
  return electric;
};

// Verificar se está conectado
export const isElectricConnected = (): boolean => {
  return electric?.isConnected ?? false;
};

// Sincronização manual
export const syncData = async (): Promise<void> => {
  if (!electric) {
    console.warn('⚠️ ElectricSQL não inicializado');
    return;
  }

  try {
    console.log('🔄 Iniciando sincronização manual...');
    await electric.sync.syncTables();
    console.log('✅ Sincronização manual concluída');
  } catch (error) {
    console.error('❌ Erro na sincronização manual:', error);
    throw error;
  }
};

// Operações offline-first com ElectricSQL
export const withOfflineSupport = async <T>(
  operation: () => Promise<T>,
  offlineOperation?: () => Promise<T>,
  cacheKey?: string
): Promise<T> => {
  try {
    // Tentar operação online primeiro
    if (navigator.onLine) {
      const result = await operation();
      
      // Cache no ElectricSQL se fornecido
      if (cacheKey && electric) {
        await setElectricData(cacheKey, result);
      }
      
      return result;
    } else {
      throw new Error('Offline - usando fallback');
    }
  } catch (error) {
    console.warn('⚠️ Operação online falhou, tentando offline:', error);
    
    // Tentar operação offline específica
    if (offlineOperation) {
      return await offlineOperation();
    }
    
    // Tentar cache do ElectricSQL
    if (cacheKey && electric) {
      const cachedData = await getElectricData<T>(cacheKey);
      if (cachedData) {
        return cachedData;
      }
    }
    
    throw error;
  }
};

// Salvar dados no ElectricSQL
export const setElectricData = async <T>(key: string, data: T): Promise<void> => {
  if (!electric) {
    console.warn('⚠️ ElectricSQL não disponível, usando localStorage');
    if (typeof window !== 'undefined') {
      localStorage.setItem(`agronexus_cache_${key}`, JSON.stringify(data));
    }
    return;
  }

  try {
    // Usar uma tabela de cache genérica
    await electric.db.cache_data.upsert({
      where: { key },
      update: { 
        data: JSON.stringify(data),
        updated_at: new Date()
      },
      create: {
        id: uuidv4(),
        key,
        data: JSON.stringify(data),
        created_at: new Date(),
        updated_at: new Date()
      }
    });
  } catch (error) {
    console.error('❌ Erro ao salvar no ElectricSQL:', error);
    // Fallback para localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem(`agronexus_cache_${key}`, JSON.stringify(data));
    }
  }
};

// Obter dados do ElectricSQL
export const getElectricData = async <T>(key: string): Promise<T | null> => {
  if (!electric) {
    console.warn('⚠️ ElectricSQL não disponível, usando localStorage');
    if (typeof window !== 'undefined') {
      const data = localStorage.getItem(`agronexus_cache_${key}`);
      return data ? JSON.parse(data) : null;
    }
    return null;
  }

  try {
    const result = await electric.db.cache_data.findFirst({
      where: { key }
    });
    
    return result ? JSON.parse(result.data) : null;
  } catch (error) {
    console.error('❌ Erro ao obter do ElectricSQL:', error);
    // Fallback para localStorage
    if (typeof window !== 'undefined') {
      const data = localStorage.getItem(`agronexus_cache_${key}`);
      return data ? JSON.parse(data) : null;
    }
    return null;
  }
};

// Funcionalidades legacy (para compatibilidade)
export const getOfflineData = <T>(key: string): T | null => {
  if (typeof window !== 'undefined') {
    const data = localStorage.getItem(`agronexus_offline_${key}`);
    return data ? JSON.parse(data) : null;
  }
  return null;
};

export const setOfflineData = (key: string, data: unknown): void => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(`agronexus_offline_${key}`, JSON.stringify(data));
  }
};

// Gerar IDs únicos
export const generateId = (): string => uuidv4();

// Hook para status de conectividade e sincronização
export const useElectricStatus = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  useEffect(() => {
    const checkConnection = async () => {
      if (electric) {
        setIsConnected(electric.isConnected);
      }
    };

    const handleOnline = async () => {
      setIsSyncing(true);
      try {
        await syncData();
        setLastSync(new Date());
      } catch (error) {
        console.error('Erro na sincronização automática:', error);
      } finally {
        setIsSyncing(false);
      }
    };

    const handleOffline = () => {
      setIsConnected(false);
    };

    // Verificar conexão inicial
    checkConnection();

    // Listeners de conectividade
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Interval para verificar conexão ElectricSQL
    const connectionCheck = setInterval(checkConnection, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(connectionCheck);
    };
  }, []);

  return {
    isConnected: isConnected && navigator.onLine,
    isSyncing,
    lastSync,
    syncNow: () => {
      setIsSyncing(true);
      return syncData().finally(() => setIsSyncing(false));
    }
  };
};

// Hook compatibilidade com useOnlineStatus
export const useOnlineStatus = () => {
  const { isConnected } = useElectricStatus();
  return isConnected;
};

// Cleanup ao desmontar
export const cleanup = async (): Promise<void> => {
  if (electric) {
    try {
      await electric.close();
      electric = null;
      console.log('🔌 ElectricSQL desconectado');
    } catch (error) {
      console.error('❌ Erro ao desconectar ElectricSQL:', error);
    }
  }
};

// Auto-inicialização
if (typeof window !== 'undefined') {
  // Inicializar automaticamente quando possível
  const autoInit = async () => {
    try {
      const token = ELECTRIC_CONFIG.auth.token();
      if (token) {
        await initElectric();
      }
    } catch (error) {
      console.warn('⚠️ Auto-inicialização do ElectricSQL falhou:', error);
    }
  };

  // Aguardar DOM carregar
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

  // Cleanup no unload
  window.addEventListener('beforeunload', cleanup);
}