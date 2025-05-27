"use client";

import { useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";

// Configuração offline-first
export const API_CONFIG = {
  url: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1",
  auth: {
    token: () => {
      if (typeof window !== "undefined") {
        return localStorage.getItem("agronexus_token");
      }
      return null;
    },
  },
};

interface ElectricClient {
  sync: () => Promise<void>;
  isConnected: boolean;
}

let electric: ElectricClient | null = null;

export const initElectric = async () => {
  if (!electric) {
    try {
      electric = {
        sync: async () => {
          console.log("Sincronização offline-first simulada");
        },
        isConnected: navigator.onLine
      };
      console.log("Electric client inicializado com sucesso");
    } catch (error) {
      console.error("Erro ao inicializar electric client:", error);
    }
  }
  return electric;
};

export const getElectric = () => electric;

// Helpers para operações offline-first
export const withOfflineSupport = async <T>(
  operation: () => Promise<T>,
  fallbackData?: T
): Promise<T> => {
  try {
    if (navigator.onLine) {
      return await operation();
    } else {
      if (fallbackData) {
        return fallbackData;
      }
      throw new Error("Operação requer conexão com internet");
    }
  } catch (error) {
    if (fallbackData) {
      return fallbackData;
    }
    throw error;
  }
};

// Função para obter dados offline
export const getOfflineData = (key: string) => {
  if (typeof window !== "undefined") {
    const data = localStorage.getItem(`agronexus_offline_${key}`);
    return data ? JSON.parse(data) : null;
  }
  return null;
};

// Função para salvar dados offline
export const setOfflineData = (key: string, data: unknown) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(`agronexus_offline_${key}`, JSON.stringify(data));
  }
};

// Função para gerar IDs únicos
export const generateId = () => uuidv4();

// Função para sincronização manual
export const syncData = async () => {
  if (electric) {
    try {
      await electric.sync();
      console.log("Sincronização manual concluída");
    } catch (error) {
      console.error("Erro na sincronização:", error);
    }
  }
};

// Hook para status de sincronização
export const useSyncStatus = () => {
  const [isConnected, setIsConnected] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = async () => {
      setIsConnected(true);
      setIsSyncing(true);
      await syncData();
      setIsSyncing(false);
    };
    
    const handleOffline = () => setIsConnected(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return { isConnected, isSyncing };
};
