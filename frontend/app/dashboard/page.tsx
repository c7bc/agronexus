"use client";

import { useAuthStore } from "@/lib/store";
import { useTalhaoStats } from "@/lib/hooks";
import { useClimaAtual } from "@/lib/hooks";
import { useTarefas } from "@/lib/hooks";
import { useEstoqueStats, useEstoqueAlertas } from "@/lib/hooks";
import { Tarefa } from "@/lib/types";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data: talhaoStats, isLoading: loadingTalhaoStats } = useTalhaoStats();
  const { data: climaAtual, isLoading: loadingClima } = useClimaAtual();
  const { data: tarefas, isLoading: loadingTarefas } = useTarefas({ 
    status: 'pendente',
    limit: 5 
  });
  const { data: estoqueStats, isLoading: loadingEstoque } = useEstoqueStats();
  const { data: alertasEstoque, isLoading: loadingAlertas } = useEstoqueAlertas();

  const firstName = user?.name?.split(' ')[0] || 'Usuário';
  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Bem-vindo ao seu painel, {firstName}!
        </h1>
        <p className="text-gray-600">
          Gerencie sua fazenda de forma inteligente e eficiente
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                🌱
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">
                  Total de Talhões
                </dt>
                <dd className="text-lg font-medium text-gray-900">
                  {loadingTalhaoStats ? '...' : talhaoStats?.total_talhoes || 0}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                📦
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">
                  Itens em Estoque
                </dt>
                <dd className="text-lg font-medium text-gray-900">
                  {loadingEstoque ? '...' : estoqueStats?.total_itens || 0}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                ⚠️
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">
                  Alertas Pendentes
                </dt>
                <dd className="text-lg font-medium text-gray-900">
                  {loadingAlertas ? '...' : alertasEstoque?.length || 0}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                🌾
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">
                  Próximas Colheitas
                </dt>
                <dd className="text-lg font-medium text-gray-900">
                  {loadingTalhaoStats ? '--' : talhaoStats?.proximas_colheitas || 0}
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weather Widget */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Clima Atual</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">
                  {loadingClima ? 'Carregando...' : 'Localização Atual'}
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {loadingClima ? '--°C' : `${climaAtual?.temperatura_atual || '--'}°C`}
                </p>
              </div>
              <div className="text-4xl">
                {climaAtual?.condicao_tempo === 'ensolarado' ? '☀️' :
                 climaAtual?.condicao_tempo === 'nublado' ? '☁️' :
                 climaAtual?.condicao_tempo === 'chuvoso' ? '🌧️' : '☀️'}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Umidade</p>
                <p className="font-medium">
                  {loadingClima ? '--' : `${climaAtual?.umidade_relativa || '--'}%`}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Vento</p>
                <p className="font-medium">
                  {loadingClima ? '--' : `${climaAtual?.velocidade_vento || '--'} km/h`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Tasks */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Tarefas Recentes</h3>
          <div className="space-y-3">
            {loadingTarefas ? (
              <div className="text-sm text-gray-500">Carregando tarefas...</div>
            ) : tarefas?.data && tarefas.data.length > 0 ? (
              tarefas.data.slice(0, 3).map((tarefa: Tarefa) => (
                <div key={tarefa.id} className="flex items-center space-x-3">
                  <div className={`w-2 h-2 rounded-full ${
                    tarefa.prioridade === 'Alta' || tarefa.prioridade === 'Crítica' ? 'bg-red-500' :
                    tarefa.prioridade === 'Média' ? 'bg-yellow-500' : 'bg-green-500'
                  }`}></div>
                  <span className="text-sm text-gray-600 truncate">
                    {tarefa.titulo}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-sm text-gray-500">Nenhuma tarefa pendente</div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Ações Rápidas</h3>
          <div className="space-y-3">
            <button className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors">
              Nova Tarefa
            </button>
            <button className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              Registrar Aplicação
            </button>
            <button className="w-full bg-yellow-600 text-white px-4 py-2 rounded-md hover:bg-yellow-700 transition-colors">
              Ver Marketplace
            </button>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Production Chart */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Produção por Mês</h3>
          <div className="h-64 bg-gray-50 rounded flex items-center justify-center">
            <p className="text-gray-500">Gráfico de Produção</p>
          </div>
        </div>

        {/* Expenses Chart */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Gastos por Categoria</h3>
          <div className="h-64 bg-gray-50 rounded flex items-center justify-center">
            <p className="text-gray-500">Gráfico de Gastos</p>
          </div>
        </div>
      </div>
    </div>
  );
}
