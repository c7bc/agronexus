"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

export default function DashboardHeader() {
  const usuario = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [menuAberto, setMenuAberto] = useState(false);
  const router = useRouter();

  if (!usuario) return null;

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-semibold text-gray-900">
            {usuario.farm_name || "Minha fazenda"}
          </h1>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            Online
          </span>
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            usuario.plan === 'Gratuito' ? 'bg-gray-100 text-gray-800' :
            usuario.plan === 'Premium' ? 'bg-orange-100 text-orange-800' :
            'bg-purple-100 text-purple-800'
          }`}>
            {usuario.plan}
          </span>
        </div>

        <div className="flex items-center space-x-4">
          {/* Search */}
          <div className="relative hidden sm:block">
            <input
              type="text"
              placeholder="Buscar..."
              aria-label="Buscar no painel"
              className="w-64 pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center">
              🔍
            </div>
          </div>

          {/* Notificações */}
          <Button variant="ghost" className="relative p-2">
            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-red-500"></span>
            <span className="text-gray-600">🔔</span>
          </Button>

          {/* Menu do usuário */}
          <div className="relative">
            <Button
              variant="ghost"
              aria-label="Menu da conta"
              aria-expanded={menuAberto}
              onClick={() => setMenuAberto(!menuAberto)}
              className="flex items-center space-x-2 p-2"
            >
              <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-semibold">
                  {usuario.name?.charAt(0) || 'U'}
                </span>
              </div>
              <span className="hidden md:block text-gray-700">{usuario.name}</span>
              <span className="text-gray-400">▼</span>
            </Button>

            {menuAberto && (
              <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-50">
                <div className="py-1">
                  <div className="px-4 py-2 text-sm text-gray-700 border-b">
                    <div className="font-medium">{usuario.name}</div>
                    <div className="text-gray-500">{usuario.email}</div>
                  </div>
                  <button
                    onClick={() => router.push("/dashboard/configuracoes")}
                    className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    ⚙️ Configurações
                  </button>
                  <button
                    onClick={() => { void logout(); }}
                    className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    🚪 Sair
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
