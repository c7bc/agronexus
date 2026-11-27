"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import DashboardHeader from "@/components/dashboard/header";
import DashboardSidebar from "@/components/dashboard/sidebar";
import { useAuthStore } from "@/lib/store";

export default function DashboardShell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const signedIn = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    checkAuth();
    setReady(true);
  }, [checkAuth]);

  useEffect(() => {
    if (ready && !signedIn) router.replace("/login");
  }, [ready, router, signedIn]);

  if (!ready || !signedIn) {
    return <main className="p-6" role="status">Carregando sessão…</main>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 lg:h-dvh lg:flex-row lg:overflow-hidden">
      <DashboardSidebar />
      <div className="min-w-0 flex-1 lg:flex lg:flex-col lg:overflow-hidden">
        <DashboardHeader />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:overflow-auto">{children}</main>
      </div>
    </div>
  );
}
