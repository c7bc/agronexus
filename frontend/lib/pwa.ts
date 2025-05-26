"use client";

export const registerSW = () => {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('SW registered: ', registration);
        })
        .catch((registrationError) => {
          console.log('SW registration failed: ', registrationError);
        });
    });
  }
};

export const isOffline = () => {
  return typeof window !== 'undefined' && !navigator.onLine;
};

export const getOfflineData = (key: string) => {
  if (typeof window !== 'undefined') {
    const data = localStorage.getItem(`agronexus_offline_${key}`);
    return data ? JSON.parse(data) : null;
  }
  return null;
};

export const setOfflineData = (key: string, data: unknown) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(`agronexus_offline_${key}`, JSON.stringify(data));
  }
};
