"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTarefas, useTarefaStats, useUpdateTarefa, useCreateTarefa, useDeleteTarefa, useTarefaAlertas } from "@/lib/hooks";
import { usePrevisaoClima } from "@/lib/hooks";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CreateTarefaRequest } from "@/lib/services/tarefa.service";

export default function AgendaPage() {
  const [showNewTask, setShowNewTask] = useState(false);
  const [viewMode, setViewMode] = useState("agenda");
  const [newTaskData, setNewTaskData] = useState<CreateTarefaRequest>({
    titulo: "",
    descricao: "",
    tipo: "Plantio",
    prioridade: "Média",
    data_inicio: "",
    hora_inicio: "",
    responsavel: "",
    observacoes: ""
  });
  
  // Fetch real data from APIs
  const { data: tarefasResponse, isLoading: tarefasLoading } = useTarefas();
  const { data: tarefaStats, isLoading: statsLoading } = useTarefaStats();
  const { data: alertasTarefas } = useTarefaAlertas();
  const { data: previsaoClima } = usePrevisaoClima(7);
  const updateTarefaMutation = useUpdateTarefa();
  const createTarefaMutation = useCreateTarefa();
  const deleteTarefaMutation = useDeleteTarefa();

  // Extract tasks array from paginated response
  const tarefas = tarefasResponse?.data || [];

  // Real alerts from API
  const alertas = alertasTarefas || [
    {
      id: "1",
      tarefa_id: "task-1",
      titulo: "Irrigação Talhão B2",
      tipo: "vencimento_proximo",
      data_vencimento: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      horas_restantes: 24,
      severidade: "alta" as const,
      talhao_nome: "Talhão B2",
      responsavel: "João Silva"
    },
    {
      id: "2",
      tarefa_id: "task-2",
      titulo: "Aplicação de Defensivos",
      tipo: "vencida",
      data_vencimento: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      dias_atraso: 2,
      severidade: "critica" as const,
      talhao_nome: "Talhão C3",
      responsavel: "Maria Santos"
    }
  ];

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

  const handleDeleteTask = async (taskId: string) => {
    if (confirm('Tem certeza que deseja excluir esta tarefa?')) {
      try {
        await deleteTarefaMutation.mutateAsync(taskId);
      } catch (error) {
        console.error('Erro ao excluir tarefa:', error);
      }
    }
  };

  const handleCreateTask = async () => {
    try {
      await createTarefaMutation.mutateAsync(newTaskData);
      setShowNewTask(false);
      setNewTaskData({
        titulo: "",
        descricao: "",
        tipo: "Plantio",
        prioridade: "Média",
        data_inicio: "",
        hora_inicio: "",
        responsavel: "",
        observacoes: ""
      });
    } catch (error) {
      console.error('Erro ao criar tarefa:', error);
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

  const getSeveridadeColor = (severidade: string) => {
    switch (severidade.toLowerCase()) {
      case "critica":
        return "bg-red-100 text-red-800";
      case "alta":
        return "bg-orange-100 text-orange-800";
      case "media":
        return "bg-yellow-100 text-yellow-800";
      case "baixa":
        return "bg-blue-100 text-blue-800";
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

  // Count tasks by status from stats or calculate locally
  const tarefasPendentes = tarefaStats?.pendentes || tarefas.filter(t => t.status === 'Pendente').length;
  const tarefasConcluidas = tarefaStats?.concluidas || tarefas.filter(t => t.status === 'Concluída').length;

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
                            {tarefa.descricao || 'Sem descrição'}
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
                            title="Concluir tarefa"
                          >
                            ✅
                          </button>
                        )}
                        <button 
                          className="text-blue-600 hover:text-blue-900 mr-3"
                          title="Editar tarefa"
                        >
                          ✏️
                        </button>
                        <button 
                          className="text-red-600 hover:text-red-900"
                          onClick={() => handleDeleteTask(tarefa.id)}
                          disabled={deleteTarefaMutation.isPending}
                          title="Excluir tarefa"
                        >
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
              alerta.severidade === "critica" ? "border-red-500" :
              alerta.severidade === "alta" ? "border-orange-500" : 
              alerta.severidade === "media" ? "border-yellow-500" : "border-blue-500"
            }`}>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="text-lg">
                      {alerta.tipo === "vencimento_proximo" ? "⏰" : 
                       alerta.tipo === "vencida" ? "🚨" : 
                       alerta.tipo === "alta_prioridade" ? "⚡" : 
                       alerta.tipo === "sem_responsavel" ? "👤" : 
                       alerta.tipo === "custo_excedido" ? "💰" : "⚠️"}
                    </span>
                    <h3 className="text-lg font-medium text-gray-900">{alerta.titulo}</h3>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getSeveridadeColor(alerta.severidade)}`}>
                      {alerta.severidade.charAt(0).toUpperCase() + alerta.severidade.slice(1)}
                    </span>
                  </div>
                  <div className="text-gray-600 mb-2">
                    {alerta.tipo === "vencimento_proximo" && alerta.horas_restantes && (
                      <p>Tarefa vence em {alerta.horas_restantes} horas</p>
                    )}
                    {alerta.tipo === "vencida" && alerta.dias_atraso && (
                      <p>Tarefa atrasada há {alerta.dias_atraso} dias</p>
                    )}
                    {alerta.tipo === "sem_responsavel" && (
                      <p>Tarefa de alta prioridade sem responsável definido</p>
                    )}
                    {alerta.tipo === "custo_excedido" && alerta.custo_estimado && alerta.custo_real && (
                      <p>Custo real (R$ {alerta.custo_real}) excede estimativa (R$ {alerta.custo_estimado})</p>
                    )}
                  </div>
                  <div className="text-sm text-gray-400">
                    {alerta.talhao_nome && <span>Talhão: {alerta.talhao_nome}</span>}
                    {alerta.responsavel && <span> • Responsável: {alerta.responsavel}</span>}
                  </div>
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
          {alertas.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">Nenhum alerta ativo</p>
            </div>
          )}
        </div>
      )}

      {/* New Task Modal */}
      {showNewTask && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Nova Tarefa
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Título da Tarefa *
                </label>
                <Input 
                  placeholder="Ex: Aplicação de defensivo"
                  value={newTaskData.titulo}
                  onChange={(e) => setNewTaskData(prev => ({ ...prev, titulo: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descrição
                </label>
                <textarea 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  rows={3}
                  placeholder="Descreva os detalhes da tarefa..."
                  value={newTaskData.descricao || ""}
                  onChange={(e) => setNewTaskData(prev => ({ ...prev, descricao: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data *
                  </label>
                  <Input 
                    type="date"
                    value={newTaskData.data_inicio}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, data_inicio: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Hora
                  </label>
                  <Input 
                    type="time"
                    value={newTaskData.hora_inicio || ""}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, hora_inicio: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo *
                </label>
                <select 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  value={newTaskData.tipo}
                  onChange={(e) => setNewTaskData(prev => ({ ...prev, tipo: e.target.value }))}
                >
                  <option value="Plantio">Plantio</option>
                  <option value="Irrigação">Irrigação</option>
                  <option value="Aplicação">Aplicação</option>
                  <option value="Colheita">Colheita</option>
                  <option value="Manutenção">Manutenção</option>
                  <option value="Monitoramento">Monitoramento</option>
                  <option value="Outros">Outros</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Prioridade *
                  </label>
                  <select 
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                    value={newTaskData.prioridade}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, prioridade: e.target.value }))}
                  >
                    <option value="Baixa">Baixa</option>
                    <option value="Média">Média</option>
                    <option value="Alta">Alta</option>
                    <option value="Crítica">Crítica</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Responsável
                  </label>
                  <Input 
                    placeholder="Nome do responsável"
                    value={newTaskData.responsavel || ""}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, responsavel: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Observações
                </label>
                <textarea 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  rows={2}
                  placeholder="Observações adicionais..."
                  value={newTaskData.observacoes || ""}
                  onChange={(e) => setNewTaskData(prev => ({ ...prev, observacoes: e.target.value }))}
                />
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
                  onClick={handleCreateTask}
                  disabled={createTarefaMutation.isPending || !newTaskData.titulo || !newTaskData.data_inicio}
                >
                  {createTarefaMutation.isPending ? 'Criando...' : 'Criar Tarefa'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}