"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTarefas, useTarefaStats, useUpdateTarefa } from "@/lib/hooks";
import { usePrevisaoClima } from "@/lib/hooks";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

// Mock alerts for now - can be integrated with real API later
const alertas = [
  {
    id: 1,
    tipo: "Clima",
    titulo: "Previsão de Chuva",
    descricao: "Chuva forte prevista para amanhã - adiar aplicações",
    severidade: "Média",
    tempo: "há 2 horas",
  },
  {
    id: 2,
    tipo: "Irrigação",
    titulo: "Baixa Umidade do Solo",
    descricao: "Talhão B2 apresenta umidade abaixo de 40%",
    severidade: "Alta",
    tempo: "há 30 min",
  },
  {
    id: 3,
    tipo: "Pragas",
    titulo: "Detecção de Pragas",
    descricao: "Possível infestação de lagarta no Talhão C3",
    severidade: "Crítica",
    tempo: "há 1 hora",
  },
];

export default function AgendaPage() {
  const [showNewTask, setShowNewTask] = useState(false);
  const [viewMode, setViewMode] = useState("agenda");
  
  // Fetch real data from APIs
  const { data: tarefasResponse, isLoading: tarefasLoading } = useTarefas();
  const { data: tarefaStats, isLoading: statsLoading } = useTarefaStats();
  const { data: previsaoClima } = usePrevisaoClima(7);
  const updateTarefaMutation = useUpdateTarefa();

  // Extract tasks array from paginated response
  const tarefas = tarefasResponse?.data || [];

  const handleCompleteTask = async (taskId: string) => {
    try {
      await updateTarefaMutation.mutateAsync({
        id: taskId,
        data: { status: 'Concluída' }
      });
    } catch (error) {
      console.error('Erro ao concluir tarefa:', error);
    }
  };

  const getPriorityColor = (prioridade: string) => {
    switch (prioridade.toLowerCase()) {
      case "crítica":
        return "bg-red-100 text-red-800";
      case "alta":
        return "bg-orange-100 text-orange-800";
      case "média":
        return "bg-yellow-100 text-yellow-800";
      case "baixa":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "concluída":
        return "bg-green-100 text-green-800";
      case "em andamento":
        return "bg-blue-100 text-blue-800";
      case "pendente":
        return "bg-yellow-100 text-yellow-800";
      case "cancelada":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDateTime = (dateStr: string, timeStr?: string) => {
    try {
      const date = parseISO(dateStr);
      return {
        date: format(date, "dd/MM/yyyy", { locale: ptBR }),
        time: timeStr || format(date, "HH:mm", { locale: ptBR })
      };
    } catch {
      return { date: "Data inválida", time: "" };
    }
  };

  // Get today's tasks
  const today = new Date().toISOString().split('T')[0];
  const todayTasks = tarefas.filter(tarefa => 
    tarefa.data_inicio?.startsWith(today)
  );

  // Count tasks by status
  const tarefasPendentes = tarefas.filter(t => t.status === 'Pendente').length;
  const tarefasConcluidas = tarefas.filter(t => t.status === 'Concluída').length;

  if (tarefasLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-2 text-gray-500">Carregando agenda...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Agenda Agrícola</h1>
          <p className="text-gray-600">Gerencie tarefas, alertas e atividades da fazenda</p>
        </div>
        <Button 
          onClick={() => setShowNewTask(true)}
          className="bg-green-600 hover:bg-green-700"
        >
          + Nova Tarefa
        </Button>
      </div>

      {/* View Mode Tabs */}
      <div className="bg-white rounded-lg shadow-sm p-1 flex space-x-1 w-fit">
        <button
          onClick={() => setViewMode("agenda")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            viewMode === "agenda"
              ? "bg-green-100 text-green-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          📅 Agenda
        </button>
        <button
          onClick={() => setViewMode("tarefas")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            viewMode === "tarefas"
              ? "bg-green-100 text-green-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          ✅ Tarefas
        </button>
        <button
          onClick={() => setViewMode("alertas")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            viewMode === "alertas"
              ? "bg-green-100 text-green-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          ⚠️ Alertas
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              📋
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Tarefas Hoje</p>
              <p className="text-2xl font-bold text-gray-900">{todayTasks.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              ⏰
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Pendentes</p>
              <p className="text-2xl font-bold text-gray-900">{tarefasPendentes}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              ✅
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Concluídas</p>
              <p className="text-2xl font-bold text-gray-900">{tarefasConcluidas}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              🚨
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Alertas Ativos</p>
              <p className="text-2xl font-bold text-gray-900">{alertas.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content Based on View Mode */}
      {viewMode === "agenda" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Calendar View */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">📅 Próximas Atividades</h3>
            <div className="space-y-4">
              {tarefas.slice(0, 4).map((tarefa) => {
                const { date, time } = formatDateTime(tarefa.data_inicio, tarefa.hora_inicio);
                return (
                  <div key={tarefa.id} className="border-l-4 border-green-500 pl-4 py-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium text-gray-900">{tarefa.titulo}</h4>
                        <p className="text-sm text-gray-500">{tarefa.talhao_id ? `Talhão ${tarefa.talhao_id}` : 'Sem talhão'}</p>
                        <p className="text-xs text-gray-400">
                          {date} às {time}
                        </p>
                      </div>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(tarefa.prioridade)}`}>
                        {tarefa.prioridade}
                      </span>
                    </div>
                  </div>
                );
              })}
              {tarefas.length === 0 && (
                <p className="text-gray-500 text-center py-4">Nenhuma tarefa encontrada</p>
              )}
            </div>
          </div>

          {/* Quick Weather */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">🌤️ Previsão Semanal</h3>
            {previsaoClima && previsaoClima.length > 0 ? (
              <div className="grid grid-cols-7 gap-2">
                {previsaoClima.slice(0, 7).map((clima, index) => (
                  <div key={index} className="text-center p-2 border rounded">
                    <p className="text-xs text-gray-500">
                      {format(parseISO(clima.data), "EEE", { locale: ptBR })}
                    </p>
                    <div className="text-lg my-1">
                      {clima.condicao_tempo?.includes('chuva') ? "🌧️" : 
                       clima.condicao_tempo?.includes('nublado') ? "⛅" : "☀️"}
                    </div>
                    <p className="text-xs font-medium">{Math.round(clima.temperatura_max || 25)}°</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-2">
                {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((dia, index) => (
                  <div key={index} className="text-center p-2 border rounded">
                    <p className="text-xs text-gray-500">{dia}</p>
                    <div className="text-lg my-1">
                      {index === 0 ? "☀️" : index === 1 ? "🌧️" : index === 2 ? "⛅" : "☀️"}
                    </div>
                    <p className="text-xs font-medium">{25 + index}°</p>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>💧 Recomendação:</strong> Monitore as condições climáticas antes de realizar atividades de campo.
              </p>
            </div>
          </div>
        </div>
      )}

      {viewMode === "tarefas" && (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Minhas Tarefas</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tarefa
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data/Hora
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Prioridade
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Responsável
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {tarefas.map((tarefa) => {
                  const { date, time } = formatDateTime(tarefa.data_inicio, tarefa.hora_inicio);
                  return (
                    <tr key={tarefa.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {tarefa.titulo}
                          </div>
                          <div className="text-sm text-gray-500">
                            {tarefa.descricao}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {tarefa.tipo}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {date}<br />
                        {time}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(tarefa.status)}`}>
                          {tarefa.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(tarefa.prioridade)}`}>
                          {tarefa.prioridade}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {tarefa.responsavel || 'Não atribuído'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {tarefa.status !== 'Concluída' && (
                          <button 
                            className="text-green-600 hover:text-green-900 mr-3"
                            onClick={() => handleCompleteTask(tarefa.id)}
                            disabled={updateTarefaMutation.isPending}
                          >
                            ✅
                          </button>
                        )}
                        <button className="text-blue-600 hover:text-blue-900 mr-3">
                          ✏️
                        </button>
                        <button className="text-red-600 hover:text-red-900">
                          🗑️
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {tarefas.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-500">Nenhuma tarefa encontrada</p>
              </div>
            )}
          </div>
        </div>
      )}

      {viewMode === "alertas" && (
        <div className="space-y-4">
          {alertas.map((alerta) => (
            <div key={alerta.id} className={`bg-white rounded-lg shadow-sm p-6 border-l-4 ${
              alerta.severidade === "Crítica" ? "border-red-500" :
              alerta.severidade === "Alta" ? "border-orange-500" : "border-yellow-500"
            }`}>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="text-lg">
                      {alerta.tipo === "Clima" ? "🌧️" : 
                       alerta.tipo === "Irrigação" ? "💧" : "🐛"}
                    </span>
                    <h3 className="text-lg font-medium text-gray-900">{alerta.titulo}</h3>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      alerta.severidade === "Crítica" ? "bg-red-100 text-red-800" :
                      alerta.severidade === "Alta" ? "bg-orange-100 text-orange-800" : 
                      "bg-yellow-100 text-yellow-800"
                    }`}>
                      {alerta.severidade}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-2">{alerta.descricao}</p>
                  <p className="text-sm text-gray-400">{alerta.tempo}</p>
                </div>
                <div className="flex space-x-2">
                  <Button size="sm" variant="outline">
                    Visualizar
                  </Button>
                  <Button size="sm" className="bg-green-600 hover:bg-green-700">
                    Resolver
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Task Modal */}
      {showNewTask && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Nova Tarefa
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Título da Tarefa
                </label>
                <Input placeholder="Ex: Aplicação de defensivo" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descrição
                </label>
                <textarea 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  rows={3}
                  placeholder="Descreva os detalhes da tarefa..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data
                  </label>
                  <Input type="date" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Hora
                  </label>
                  <Input type="time" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo
                </label>
                <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                  <option>Selecione o tipo...</option>
                  <option>Plantio</option>
                  <option>Irrigação</option>
                  <option>Aplicação</option>
                  <option>Colheita</option>
                  <option>Manutenção</option>
                  <option>Monitoramento</option>
                  <option>Outros</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Prioridade
                  </label>
                  <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                    <option>Baixa</option>
                    <option>Média</option>
                    <option>Alta</option>
                    <option>Crítica</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Responsável
                  </label>
                  <Input placeholder="Nome do responsável" />
                </div>
              </div>
              <div className="flex justify-end space-x-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setShowNewTask(false)}
                >
                  Cancelar
                </Button>
                <Button 
                  type="button"
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => setShowNewTask(false)}
                >
                  Criar Tarefa
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
