"use client";

import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';

// Tipos para ElectricSQL
interface ElectricTable<T = Record<string, unknown>> {
  findMany: (params?: QueryParams) => Promise<T[]>;
  findFirst: (params?: QueryParams) => Promise<T | null>;
  create: (params: CreateParams<T>) => Promise<T>;
  createMany: (params: CreateManyParams<T>) => Promise<{ count: number }>;
  update: (params: UpdateParams<T>) => Promise<T>;
  updateMany: (params: UpdateManyParams<T>) => Promise<{ count: number }>;
  upsert: (params: UpsertParams<T>) => Promise<T>;
  delete: (params: DeleteParams) => Promise<T>;
  deleteMany: (params: DeleteManyParams) => Promise<{ count: number }>;
  count: (params?: CountParams) => Promise<number>;
}

interface QueryParams {
  where?: Record<string, unknown>;
  orderBy?: Record<string, string>;
  take?: number;
  skip?: number;
  include?: Record<string, boolean>;
}

interface CreateParams<T> {
  data: Omit<T, 'id' | 'created_at' | 'updated_at'>;
}

interface CreateManyParams<T> {
  data: Array<Omit<T, 'id' | 'created_at' | 'updated_at'>>;
}

interface UpdateParams<T> {
  where: { id: string };
  data: Partial<Omit<T, 'id' | 'created_at' | 'updated_at'>>;
}

interface UpdateManyParams<T> {
  where?: Record<string, unknown>;
  data: Partial<Omit<T, 'id' | 'created_at' | 'updated_at'>>;
}

interface UpsertParams<T> {
  where: { id: string };
  create: Omit<T, 'id' | 'created_at' | 'updated_at'>;
  update: Partial<Omit<T, 'id' | 'created_at' | 'updated_at'>>;
}

interface DeleteParams {
  where: { id: string };
}

interface DeleteManyParams {
  where?: Record<string, unknown>;
}

interface CountParams {
  where?: Record<string, unknown>;
}

export interface Electric {
  isConnected: boolean;
  db: {
    financeiro_transacoes: ElectricTable;
    user: ElectricTable;
    usuarios: ElectricTable;
    talhao: ElectricTable;
    talhoes: ElectricTable;
    item_estoque: ElectricTable;
    estoque_itens: ElectricTable;
    movimentacao_estoque: ElectricTable;
    tarefa: ElectricTable;
    tarefas: ElectricTable;
    sistema_irrigacao: ElectricTable;
    sistemas_irrigacao: ElectricTable;    // Added for compatibility
    registro_irrigacao: ElectricTable;
    registros_irrigacao: ElectricTable;   // Added for compatibility
    programacoes_irrigacao: ElectricTable; // Added for irrigation scheduling
    dados_clima: ElectricTable;
    previsoes_clima: ElectricTable;       // Added for weather forecasts
    alertas_climaticos: ElectricTable;    // Added for weather alerts
    relatorio: ElectricTable;
    relatorios: ElectricTable;
    transacao_financeira: ElectricTable;
    configuracao_usuario: ElectricTable;
    cache_data: ElectricTable;
    pending_operations: ElectricTable;
  };
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  sync: () => Promise<void>;
}

// interface ElectricConfig {
//   url: string;
//   auth: {
//     token: () => string | null;
//   };
// }

let electric: Electric | null = null;
let isInitializing = false;

// Configuração do ElectricSQL (será usada quando integrarmos o ElectricSQL real)
// const ELECTRIC_CONFIG: ElectricConfig = {
//   url: process.env.NEXT_PUBLIC_ELECTRIC_URL || 'ws://localhost:5133',
//   auth: {
//     token: () => {
//       if (typeof window !== 'undefined') {
//         const userData = localStorage.getItem('agronexus_user');
//         if (userData) {
//           try {
//             const parsed = JSON.parse(userData);
//             return parsed.token || null;
//           } catch {
//             return null;
//           }
//         }
//       }
//       return null;
//     },
//   },
// };

// Mock implementation até o ElectricSQL real estar disponível
const createMockElectric = (): Electric => {
  const createTableAPI = (): ElectricTable => ({
    findMany: async (params?: QueryParams) => {
      const baseKey = 'electric_findMany';
      const key = params?.where ? `${baseKey}_${JSON.stringify(params.where)}` : baseKey;
      const cached = localStorage.getItem(`electric_cache_${key}`);
      return cached ? JSON.parse(cached) : [];
    },
    
    findFirst: async (params?: QueryParams) => {
      const baseKey = 'electric_findFirst';
      const key = params?.where ? `${baseKey}_${JSON.stringify(params.where)}` : baseKey;
      const cached = localStorage.getItem(`electric_cache_${key}`);
      const data = cached ? JSON.parse(cached) : null;
      return Array.isArray(data) ? data[0] : data;
    },
    
    create: async (params: CreateParams<Record<string, unknown>>) => {
      const item = { 
        ...params.data, 
        id: uuidv4(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      const cacheKey = `electric_cache_${item.id}`;
      localStorage.setItem(cacheKey, JSON.stringify(item));
      return item;
    },
    
    createMany: async (params: CreateManyParams<Record<string, unknown>>) => {
      const items = params.data.map((item) => ({
        ...item,
        id: uuidv4(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));
      
      items.forEach((item) => {
        const cacheKey = `electric_cache_${item.id}`;
        localStorage.setItem(cacheKey, JSON.stringify(item));
      });
      
      return { count: items.length };
    },
    
    update: async (params: UpdateParams<Record<string, unknown>>) => {
      const id = params.where.id;
      const cacheKey = `electric_cache_${id}`;
      const existing = localStorage.getItem(cacheKey);
      
      if (existing) {
        const updated = { 
          ...JSON.parse(existing), 
          ...params.data,
          updated_at: new Date().toISOString()
        };
        localStorage.setItem(cacheKey, JSON.stringify(updated));
        return updated;
      }
      throw new Error(`Record with id ${id} not found`);
    },
    
    updateMany: async (params: UpdateManyParams<Record<string, unknown>>) => {
      let count = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('electric_cache_')) {
          const existing = localStorage.getItem(key);
          if (existing) {
            const item = JSON.parse(existing);
            // Simple matching logic for mock
            const matches = !params.where || Object.keys(params.where).every(
              k => item[k] === params.where![k]
            );
            if (matches) {
              const updated = { 
                ...item, 
                ...params.data,
                updated_at: new Date().toISOString()
              };
              localStorage.setItem(key, JSON.stringify(updated));
              count++;
            }
          }
        }
      }
      return { count };
    },
    
    upsert: async (params: UpsertParams<Record<string, unknown>>) => {
      const id = params.where.id;
      const cacheKey = `electric_cache_${id}`;
      const existing = localStorage.getItem(cacheKey);
      
      if (existing) {
        const updated = { 
          ...JSON.parse(existing), 
          ...params.update,
          updated_at: new Date().toISOString()
        };
        localStorage.setItem(cacheKey, JSON.stringify(updated));
        return updated;
      } else {
        const created = { 
          ...params.create, 
          id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        localStorage.setItem(cacheKey, JSON.stringify(created));
        return created;
      }
    },
    
    delete: async (params: DeleteParams) => {
      const id = params.where.id;
      const cacheKey = `electric_cache_${id}`;
      const existing = localStorage.getItem(cacheKey);
      
      if (existing) {
        localStorage.removeItem(cacheKey);
        return JSON.parse(existing);
      }
      throw new Error(`Record with id ${id} not found`);
    },
    
    deleteMany: async (params: DeleteManyParams) => {
      let count = 0;
      const keysToDelete: string[] = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('electric_cache_')) {
          const existing = localStorage.getItem(key);
          if (existing) {
            const item = JSON.parse(existing);
            // Simple matching logic for mock
            const matches = !params.where || Object.keys(params.where).every(
              k => item[k] === params.where![k]
            );
            if (matches) {
              keysToDelete.push(key);
              count++;
            }
          }
        }
      }
      
      keysToDelete.forEach(key => localStorage.removeItem(key));
      return { count };
    },
    
    count: async () => {
      // Simular contagem baseada no localStorage
      let count = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('electric_cache_')) {
          count++;
        }
      }
      return count;
    }
  });

  return {
    isConnected: navigator.onLine,
    
    connect: async () => {
      console.log('🔌 Mock ElectricSQL conectado');
    },
    
    disconnect: async () => {
      console.log('🔌 Mock ElectricSQL desconectado');
    },
    
    sync: async () => {
      console.log('🔄 Mock sync executado');
    },
    
    db: {
      user: createTableAPI(),
      usuarios: createTableAPI(),
      talhao: createTableAPI(),
      talhoes: createTableAPI(),
      item_estoque: createTableAPI(),
      estoque_itens: createTableAPI(),
      movimentacao_estoque: createTableAPI(),
      tarefa: createTableAPI(),
      tarefas: createTableAPI(),
      sistema_irrigacao: createTableAPI(),
      registro_irrigacao: createTableAPI(),
      dados_clima: createTableAPI(),
      relatorio: createTableAPI(),
      relatorios: createTableAPI(),
      transacao_financeira: createTableAPI(),
      configuracao_usuario: createTableAPI(),
      cache_data: createTableAPI(),
      pending_operations: createTableAPI(),
      financeiro_transacoes: createTableAPI(),
      sistemas_irrigacao: createTableAPI(),
      registros_irrigacao: createTableAPI(),
      programacoes_irrigacao: createTableAPI(),
      previsoes_clima: createTableAPI(),
      alertas_climaticos: createTableAPI()
    }
  };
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
    console.log('🔌 Inicializando ElectricSQL (Mock)...');
    
    // Por enquanto, usar implementação mock
    electric = createMockElectric();
    
    await electric.connect();
    
    console.log('✅ ElectricSQL (Mock) inicializado com sucesso');
    
    return electric;
  } catch (error) {
    console.error('❌ Erro ao inicializar ElectricSQL:', error);
    
    // Fallback para implementação básica
    electric = createMockElectric();
    return electric;
  } finally {
    isInitializing = false;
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
    await initElectric();
  }

  try {
    console.log('🔄 Sincronizando dados...');
    await electric?.sync();
    console.log('✅ Sincronização concluída');
  } catch (error) {
    console.error('❌ Erro na sincronização:', error);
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
    if (navigator.onLine) {
      const result = await operation();
      
      // Cache o resultado
      if (cacheKey && typeof window !== 'undefined') {
        localStorage.setItem(`offline_cache_${cacheKey}`, JSON.stringify(result));
      }
      
      return result;
    } else {
      throw new Error('Offline mode');
    }
  } catch (error) {
    console.warn('⚠️ Operação online falhou, tentando offline:', error);
    
    if (offlineOperation) {
      return await offlineOperation();
    }
    
    // Tentar cache
    if (cacheKey && typeof window !== 'undefined') {
      const cached = localStorage.getItem(`offline_cache_${cacheKey}`);
      if (cached) {
        return JSON.parse(cached);
      }
    }
    
    throw error;
  }
};

// Salvar dados no ElectricSQL
export const setElectricData = async <T>(key: string, data: T): Promise<void> => {
  if (!electric) {
    await initElectric();
  }

  try {
    await electric?.db.cache_data.upsert({
      where: { id: key },
      create: {
        id: key,
        key,
        data: JSON.stringify(data),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      } as Record<string, unknown>,
      update: {
        data: JSON.stringify(data),
        updated_at: new Date().toISOString()
      } as Record<string, unknown>
    });
  } catch (error) {
    console.warn('⚠️ Erro ao salvar dados no ElectricSQL:', error);
    // Fallback para localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem(`electric_data_${key}`, JSON.stringify(data));
    }
  }
};

// Obter dados do ElectricSQL
export const getElectricData = async <T>(key: string): Promise<T | null> => {
  if (!electric) {
    await initElectric();
  }

  try {
    const result = await electric?.db.cache_data.findFirst({
      where: { key }
    });
    
    return result ? JSON.parse(result.data as string) : null;
  } catch (error) {
    console.warn('⚠️ Erro ao obter dados do ElectricSQL:', error);
    // Fallback para localStorage
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(`electric_data_${key}`);
      return cached ? JSON.parse(cached) : null;
    }
    return null;
  }
};

// Funcionalidades legacy (para compatibilidade)
export const getOfflineData = <T>(key: string): T | null => {
  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem(`agronexus_offline_${key}`);
    return cached ? JSON.parse(cached) : null;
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
      await electric.disconnect();
      electric = null;
      console.log('🔌 ElectricSQL desconectado');
    } catch (error) {
      console.error('❌ Erro ao desconectar ElectricSQL:', error);
    }
  }
};

// Auto-inicialização
if (typeof window !== 'undefined') {
  // Cleanup no unload
  window.addEventListener('beforeunload', cleanup);
}