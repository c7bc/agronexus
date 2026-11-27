"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/store";

const navigation = [
  { 
    name: "Dashboard", 
    href: "/dashboard", 
    icon: "🏠",
    current: true 
  },
  { 
    name: "Gestão de Lavoura", 
    href: "/dashboard/lavoura", 
    icon: "🌾",
    current: false 
  },
  { 
    name: "Agenda Agrícola", 
    href: "/dashboard/agenda", 
    icon: "📅",
    current: false 
  },
  { 
    name: "Controle de Estoque", 
    href: "/dashboard/estoque", 
    icon: "📦",
    current: false 
  },
  { 
    name: "Clima & Irrigação", 
    href: "/dashboard/clima", 
    icon: "🌦️",
    current: false 
  },
  { 
    name: "Marketplace", 
    href: "/dashboard/marketplace", 
    icon: "🛒",
    current: false 
  },
  { 
    name: "Relatórios", 
    href: "/dashboard/relatorios", 
    icon: "📊",
    current: false 
  },
  { 
    name: "Configurações", 
    href: "/dashboard/configuracoes", 
    icon: "⚙️",
    current: false 
  },
];

export default function DashboardSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
  };

  // Get user initials for avatar
  const getUserInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="w-full bg-white shadow-lg flex flex-col lg:w-64 lg:shrink-0">
      {/* Logo */}
      <div className="flex items-center px-6 py-6 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-green-500 to-lime-500/60" />
            <div className="absolute inset-0 rounded-full bg-lime-400" />
            <div className="absolute top-1 left-1 w-8 h-8 rounded-full bg-neutral-600" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-xl font-black text-neutral-600 uppercase">AgroNexus</span>
            <span className="text-xs text-stone-400 font-medium">Dashboard</span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Painel" className="flex flex-wrap gap-1 px-4 py-3 lg:block lg:flex-1 lg:space-y-2 lg:py-6">
        {navigation.map((item) => (
          <Link
            key={item.name}
            href={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
            className={cn(
              "flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors",
              pathname === item.href
                ? "bg-green-50 text-green-700 border-r-4 border-green-500"
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            )}
          >
            <span className="text-lg mr-3">{item.icon}</span>
            {item.name}
          </Link>
        ))}
      </nav>

      {/* User Account */}
      <div className="px-4 py-4 border-t border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white font-bold">
            {user ? getUserInitials(user.name) : 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {user?.name || 'Usuário'}
            </p>
            <p className="text-sm text-gray-500 truncate">
              {user?.plan || 'Plano Gratuito'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            title="Sair"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Plan Upgrade */}
      <div className="px-4 pb-4">
        <div className="bg-gradient-to-r from-green-500 to-lime-500 rounded-lg p-4 text-white text-sm">
          <p className="font-medium mb-2">Upgrade para Empresarial</p>
          <p className="text-xs opacity-90 mb-3">
            Desbloqueie recursos avançados e relatórios completos
          </p>
          <button className="w-full bg-white text-green-600 font-medium py-2 px-3 rounded text-xs hover:bg-gray-50 transition-colors">
            Fazer Upgrade
          </button>
        </div>
      </div>
    </div>
  );
}
