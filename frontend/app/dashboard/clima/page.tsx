"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  useClimaAtual, 
  usePrevisaoClima, 
  useSistemasIrrigacao, 
  useIrrigacaoStats, 
  useAlertasClimaticos,
  useCreateSistemaIrrigacao,
  useUpdateSistemaIrrigacao,
  useCreateRegistroIrrigacao,
  useSyncData
} from "@/lib/hooks";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "@/components/ui/use-toast";

export default function ClimaPage() {
  const [activeTab, setActiveTab] = useState("clima");
  const [isMounted, setIsMounted] = useState(false);
  const [selectedSistema, setSelectedSistema] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // API Hooks reais
  const { 
    data: climaAtual, 
    isLoading: isLoadingClima, 
    error: errorClima,
    refetch: refetchClima 
  } = useClimaAtual();

  const { 
    data: previsaoClima, 
    isLoading: isLoadingPrevisao, 
    error: errorPrevisao,
    refetch: refetchPrevisao 
  } = usePrevisaoClima(7);

  const { 
    data: sistemasIrrigacao, 
    isLoading: isLoadingSistemas, 
    error: errorSistemas,
    refetch: refetchSistemas 
  } = useSistemasIrrigacao();

  const { 
    data: irrigacaoStats, 
    isLoading: isLoadingStats, 
    error: errorStats,
    refetch: refetchStats 
  } = useIrrigacaoStats();

  const { 
    data: alertasClima, 
    isLoading: isLoadingAlertas, 
    error: errorAlertas,
    refetch: refetchAlertas 
  } = useAlertasClimaticos();

  // Mutations
  const createSistemaMutation = useCreateSistemaIrrigacao();
  const updateSistemaMutation = useUpdateSistemaIrrigacao();
  const createRegistroMutation = useCreateRegistroIrrigacao();
  const syncMutation = useSyncData();

  // Handlers
  const handleCreateSistema = async (data: any) => {
    try {
      await createSistemaMutation.mutateAsync(data);
      toast({
        title: "Sistema criado",
        description: "Sistema de irrigação criado com sucesso",
      });
      refetchSistemas();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao criar sistema de irrigação",
        variant: "destructive",
      });
    }
  };

  const handleToggleSistema = async (sistemaId: string, novoStatus: string) => {
    try {
      await updateSistemaMutation.mutateAsync({
        id: sistemaId,
        data: { status: novoStatus }
      });
      toast({
        title: "Status atualizado",
        description: `Sistema ${novoStatus.toLowerCase()} com sucesso`,
      });
      refetchSistemas();
      refetchStats();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao atualizar status do sistema",
        variant: "destructive",
      });
    }
  };

  const handleManualSync = async () => {
    try {
      await syncMutation.mutateAsync();
      toast({
        title: "Sincronização concluída",
        description: "Dados sincronizados com sucesso",
      });
      // Refetch all data
      refetchClima();
      refetchPrevisao();
      refetchSistemas();
      refetchStats();
      refetchAlertas();
    } catch (error) {
      toast({
        title: "Erro na sincronização",
        description: "Erro ao sincronizar dados",
        variant: "destructive",
      });
    }
  };

  const getSeverityColor = (severidade: string) => {
    switch (severidade) {
      case "Crítica": case "Alta": return "bg-red-100 text-red-800 border-red-200";
      case "Média": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "Baixa": return "bg-green-100 text-green-800 border-green-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Ativo": return "bg-green-100 text-green-800 border-green-200";
      case "Programado": return "bg-blue-100 text-blue-800 border-blue-200";
      case "Pausado": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "Inativo": return "bg-gray-100 text-gray-800 border-gray-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getUmidadeColor = (umidade: number) => {
    if (umidade < 40) return "text-red-600 font-semibold";
    if (umidade < 50) return "text-yellow-600 font-semibold";
    return "text-green-600 font-semibold";
  };

  const getWeatherIcon = (condicao: string) => {
    switch (condicao?.toLowerCase()) {
      case "ensolarado": case "sol": return "☀️";
      case "parcialmente nublado": case "nuvens": return "⛅";
      case "nublado": return "☁️";
      case "chuvoso": case "chuva": return "🌧️";
      case "tempestade": return "⛈️";
      case "neblina": return "🌫️";
      default: return "🌤️";
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return format(parseISO(dateString), "dd/MM", { locale: ptBR });
    } catch {
      return dateString;
    }
  };

  const formatDateTime = (dateString: string) => {
    try {
      return format(parseISO(dateString), "dd/MM/yyyy HH:mm", { locale: ptBR });
    } catch {
      return dateString;
    }
  };

  const formatTime = (dateString: string) => {
    try {
      return format(parseISO(dateString), "HH:mm", { locale: ptBR });
    } catch {
      return dateString;
    }
  };

  // Loading state
  if (!isMounted || (isLoadingClima && isLoadingPrevisao && isLoadingSistemas && isLoadingStats && isLoadingAlertas)) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Clima & Irrigação</h1>
            <p className="text-gray-600">Carregando dados...</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-20 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Clima & Irrigação</h1>
          <p className="text-gray-600">
            Monitore condições climáticas e gerencie sistemas de irrigação
          </p>
        </div>
        <div className="flex items-center space-x-3">
          {(errorClima || errorPrevisao || errorSistemas || errorStats || errorAlertas) && (
            <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
              📡 Dados Limitados
            </Badge>
          )}
          <Button 
            onClick={handleManualSync}
            disabled={syncMutation.isPending}
            variant="outline"
            size="sm"
          >
            {syncMutation.isPending ? "🔄 Sincronizando..." : "🔄 Sincronizar"}
          </Button>
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            📊 {sistemasIrrigacao?.length || 0} sistemas • {alertasClima?.length || 0} alertas
          </Badge>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("clima")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "clima"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🌦️ Monitoramento Climático
          </button>
          <button
            onClick={() => setActiveTab("irrigacao")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "irrigacao"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            💧 Sistema de Irrigação
          </button>
          <button
            onClick={() => setActiveTab("alertas")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "alertas"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            ⚠️ Alertas Climáticos ({alertasClima?.length || 0})
          </button>
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === "clima" && (
        <div className="space-y-6">
          {/* Condições Atuais */}
          {errorClima ? (
            <Card className="border-red-200">
              <CardContent className="p-6">
                <div className="text-center">
                  <p className="text-red-600 mb-2">❌ Erro ao carregar dados climáticos</p>
                  <p className="text-sm text-gray-600 mb-4">{errorClima.message}</p>
                  <Button onClick={() => refetchClima()} variant="outline" size="sm">
                    🔄 Tentar Novamente
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <span className="text-2xl">🌤️</span>
                    Condições Atuais
                    {climaAtual?.fonte && (
                      <Badge variant="outline" className="ml-auto">
                        {climaAtual.fonte}
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {climaAtual ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                      <div className="text-center p-4 bg-gradient-to-br from-orange-50 to-red-50 rounded-lg border border-orange-100">
                        <div className="text-4xl font-bold text-orange-600 mb-1">
                          {climaAtual.temperatura?.toFixed(1) || "--"}°C
                        </div>
                        <div className="text-sm text-gray-600">Temperatura</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-lg border border-blue-100">
                        <div className="text-4xl font-bold text-blue-600 mb-1">
                          {climaAtual.umidade || "--"}%
                        </div>
                        <div className="text-sm text-gray-600">Umidade</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-gray-50 to-slate-50 rounded-lg border border-gray-100">
                        <div className="text-4xl font-bold text-gray-600 mb-1">
                          {climaAtual.velocidade_vento || "--"} km/h
                        </div>
                        <div className="text-sm text-gray-600">Vento {climaAtual.direcao_vento || ''}</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-indigo-50 rounded-lg border border-purple-100">
                        <div className="text-4xl font-bold text-purple-600 mb-1">
                          {climaAtual.pressao_atmosferica?.toFixed(1) || "--"} hPa
                        </div>
                        <div className="text-sm text-gray-600">Pressão</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-yellow-50 to-orange-50 rounded-lg border border-yellow-100">
                        <div className="text-4xl font-bold text-orange-600 mb-1">
                          {climaAtual.indice_uv || "--"}
                        </div>
                        <div className="text-sm text-gray-600">Índice UV</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
                        <div className="text-4xl font-bold text-indigo-600 mb-1">
                          {climaAtual.precipitacao?.toFixed(1) || "0.0"} mm
                        </div>
                        <div className="text-sm text-gray-600">Precipitação</div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <p>Nenhum dado climático disponível</p>
                      <Button onClick={() => refetchClima()} variant="outline" size="sm" className="mt-2">
                        🔄 Buscar Dados
                      </Button>
                    </div>
                  )}
                  {climaAtual?.nebulosidade && (
                    <div className="mt-4 p-3 bg-gray-50 rounded-lg border">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{getWeatherIcon(climaAtual.nebulosidade)}</span>
                        <span className="font-medium">{climaAtual.nebulosidade}</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Estação Meteorológica</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                      <span className="text-sm text-gray-600">Status</span>
                      <Badge className="bg-green-100 text-green-800 border-green-200">
                        {errorClima ? "🔴 Offline" : "🟢 Online"}
                      </Badge>
                    </div>
                    {climaAtual?.data_coleta && (
                      <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-100">
                        <span className="text-sm text-gray-600">Última Leitura</span>
                        <span className="text-sm font-medium">
                          {formatDateTime(climaAtual.data_coleta)}
                        </span>
                      </div>
                    )}
                    {climaAtual?.localizacao && (
                      <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg border border-purple-100">
                        <span className="text-sm text-gray-600">Localização</span>
                        <span className="text-sm font-medium">
                          {climaAtual.localizacao}
                        </span>
                      </div>
                    )}
                    {climaAtual?.visibilidade && (
                      <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                        <span className="text-sm text-gray-600">Visibilidade</span>
                        <span className="text-sm font-medium">
                          {climaAtual.visibilidade} km
                        </span>
                      </div>
                    )}
                    <Button className="w-full mt-4 bg-blue-600 hover:bg-blue-700">
                      🔧 Calibrar Sensores
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Previsão do Tempo */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                📊 Previsão dos Próximos 7 Dias
                {!errorPrevisao && (
                  <Badge variant="outline" className="ml-auto">
                    {previsaoClima?.length || 0} dias disponíveis
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {errorPrevisao ? (
                <div className="text-center py-8">
                  <p className="text-red-600 mb-2">❌ Erro ao carregar previsão</p>
                  <p className="text-sm text-gray-600 mb-4">{errorPrevisao.message}</p>
                  <Button onClick={() => refetchPrevisao()} variant="outline" size="sm">
                    🔄 Tentar Novamente
                  </Button>
                </div>
              ) : previsaoClima && previsaoClima.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-7 gap-4">
                  {previsaoClima.map((dia, index) => {
                    const isToday = index === 0;
                    return (
                      <div key={dia.id || index} className={`text-center p-4 rounded-lg border transition-all hover:shadow-md ${
                        isToday 
                          ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-100' 
                          : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                      }`}>
                        <div className={`font-medium text-sm mb-2 ${isToday ? 'text-blue-900' : 'text-gray-900'}`}>
                          {isToday ? 'Hoje' : formatDate(dia.data)}
                        </div>
                        <div className="text-3xl mb-2">{getWeatherIcon(dia.condicao)}</div>
                        <div className="text-sm font-medium text-gray-700 mb-1">
                          <span className="text-blue-600">{dia.temperatura_min?.toFixed(0) || "--"}°</span>
                          <span className="mx-1 text-gray-400">/</span>
                          <span className="text-red-600">{dia.temperatura_max?.toFixed(0) || "--"}°</span>
                        </div>
                        <div className="text-xs text-blue-600 mb-1">
                          💧 {dia.probabilidade_chuva || 0}% chuva
                        </div>
                        {(dia.precipitacao || 0) > 0 && (
                          <div className="text-xs text-indigo-600">
                            🌧️ {dia.precipitacao}mm
                          </div>
                        )}
                        <div className="text-xs text-gray-500 mt-1">
                          💨 {dia.velocidade_vento || 0} km/h
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>Nenhuma previsão disponível</p>
                  <Button onClick={() => refetchPrevisao()} variant="outline" size="sm" className="mt-2">
                    🔄 Buscar Previsão
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "irrigacao" && (
        <div className="space-y-6">
          {/* Resumo dos Sistemas */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-green-100 rounded-md">
                    <span className="text-2xl">💧</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Sistemas Ativos</p>
                    <p className="text-3xl font-bold text-green-600">
                      {irrigacaoStats?.sistemas_ativos || 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-md">
                    <span className="text-2xl">📅</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Programados</p>
                    <p className="text-3xl font-bold text-blue-600">
                      {irrigacaoStats?.sistemas_programados || 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-yellow-100 rounded-md">
                    <span className="text-2xl">⏸️</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Pausados</p>
                    <p className="text-3xl font-bold text-yellow-600">
                      {irrigacaoStats?.sistemas_pausados || 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-purple-100 rounded-md">
                    <span className="text-2xl">🌊</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Volume Hoje</p>
                    <p className="text-3xl font-bold text-purple-600">
                      {irrigacaoStats?.volume_hoje || "0"}L
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Estatísticas Adicionais */}
          {irrigacaoStats && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">💧 Consumo de Água</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Ontem</span>
                      <span className="font-medium">{irrigacaoStats.volume_ontem}L</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Esta semana</span>
                      <span className="font-medium">{irrigacaoStats.volume_semana}L</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Este mês</span>
                      <span className="font-medium">{irrigacaoStats.volume_mes}L</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">🌱 Umidade do Solo</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Média</span>
                      <span className="font-medium">{irrigacaoStats.umidade_media}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Mínima</span>
                      <span className={`font-medium ${getUmidadeColor(irrigacaoStats.umidade_minima)}`}>
                        {irrigacaoStats.umidade_minima}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Máxima</span>
                      <span className="font-medium text-green-600">{irrigacaoStats.umidade_maxima}%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">📊 Eficiência</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Eficiência Média</span>
                      <span className="font-medium text-green-600">{irrigacaoStats.eficiencia_media}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Área Irrigada</span>
                      <span className="font-medium">{irrigacaoStats.area_irrigada} ha</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Custo Operacional</span>
                      <span className="font-medium">R$ {irrigacaoStats.custo_operacional}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Lista de Sistemas de Irrigação */}
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Sistemas de Irrigação</CardTitle>
                <Button 
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => {
                    // TODO: Implementar modal de criação
                    toast({
                      title: "Em desenvolvimento",
                      description: "Modal de criação em desenvolvimento",
                    });
                  }}
                >
                  + Novo Sistema
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {errorSistemas ? (
                <div className="text-center py-8">
                  <p className="text-red-600 mb-2">❌ Erro ao carregar sistemas</p>
                  <p className="text-sm text-gray-600 mb-4">{errorSistemas.message}</p>
                  <Button onClick={() => refetchSistemas()} variant="outline" size="sm">
                    🔄 Tentar Novamente
                  </Button>
                </div>
              ) : sistemasIrrigacao && sistemasIrrigacao.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Sistema
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Tipo
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Umidade Solo
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Última Irrigação
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Próxima
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {sistemasIrrigacao.map((sistema) => (
                        <tr key={sistema.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {sistema.nome}
                              </div>
                              {sistema.talhao_nome && (
                                <div className="text-sm text-gray-500">
                                  {sistema.talhao_nome}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="text-sm text-gray-900">{sistema.tipo}</span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <Badge className={getStatusColor(sistema.status)}>
                              {sistema.status}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className={`text-sm font-medium ${
                              sistema.umidade_solo_atual 
                                ? getUmidadeColor(sistema.umidade_solo_atual)
                                : 'text-gray-500'
                            }`}>
                              {sistema.umidade_solo_atual ? `${sistema.umidade_solo_atual}%` : '--'}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {sistema.ultima_irrigacao ? formatDateTime(sistema.ultima_irrigacao) : "Nunca"}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {sistema.proxima_irrigacao ? formatDateTime(sistema.proxima_irrigacao) : "Não programada"}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <div className="flex space-x-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => {
                                  toast({
                                    title: "Em desenvolvimento",
                                    description: "Configurações em desenvolvimento",
                                  });
                                }}
                              >
                                ⚙️
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleToggleSistema(sistema.id, sistema.status === 'Ativo' ? 'Pausado' : 'Ativo')}
                                disabled={updateSistemaMutation.isPending}
                              >
                                {sistema.status === 'Ativo' ? '⏸️' : '▶️'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p className="mb-4">Nenhum sistema de irrigação cadastrado</p>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      toast({
                        title: "Em desenvolvimento",
                        description: "Criação de sistema em desenvolvimento",
                      });
                    }}
                  >
                    + Criar Primeiro Sistema
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "alertas" && (
        <div className="space-y-6">
          {/* Alertas Ativos */}
          <Card>
            <CardHeader>
              <CardTitle>Alertas Climáticos Ativos</CardTitle>
            </CardHeader>
            <CardContent>
              {errorAlertas ? (
                <div className="text-center py-8">
                  <p className="text-red-600 mb-2">❌ Erro ao carregar alertas</p>
                  <p className="text-sm text-gray-600 mb-4">{errorAlertas.message}</p>
                  <Button onClick={() => refetchAlertas()} variant="outline" size="sm">
                    🔄 Tentar Novamente
                  </Button>
                </div>
              ) : alertasClima && alertasClima.length > 0 ? (
                <div className="space-y-4">
                  {alertasClima.map((alerta) => (
                    <div
                      key={alerta.id}
                      className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <Badge className={getSeverityColor(alerta.severidade)}>
                              {alerta.severidade}
                            </Badge>
                            <span className="text-sm font-medium text-gray-900">
                              {alerta.titulo || alerta.tipo}
                            </span>
                            {alerta.data_alerta && (
                              <span className="text-sm text-gray-500">
                                {formatDateTime(alerta.data_alerta)}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-700 mb-2">
                            {alerta.descricao}
                          </p>
                          {alerta.recomendacao && (
                            <p className="text-sm text-green-700 bg-green-50 p-2 rounded">
                              <strong>Recomendação:</strong> {alerta.recomendacao}
                            </p>
                          )}
                          {alerta.talhao_nome && (
                            <p className="text-sm text-blue-600 mt-2">
                              📍 {alerta.talhao_nome}
                            </p>
                          )}
                        </div>
                        <div className="flex space-x-2 ml-4">
                          <Button size="sm" variant="outline">
                            👁️ Detalhes
                          </Button>
                          <Button size="sm" variant="outline">
                            ✅ Dispensar
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p className="mb-4">✅ Nenhum alerta climático ativo</p>
                  <p className="text-sm">Suas condições estão dentro dos parâmetros normais</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Configuração de Alertas */}
          <Card>
            <CardHeader>
              <CardTitle>Configuração de Alertas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Alertas de Chuva</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Chuva intensa (&gt;50mm)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Chuva moderada (20-50mm)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" />
                      <span className="text-sm">Chuva leve (&lt;20mm)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Alertas de Temperatura</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Risco de geada (&lt;5°C)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Temperatura alta (&gt;35°C)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" />
                      <span className="text-sm">Variação brusca (&gt;10°C)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Alertas de Vento</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Vento forte (&gt;40 km/h)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" />
                      <span className="text-sm">Vento moderado (20-40 km/h)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Notificações</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Email</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">SMS</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Push notification</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200">
                <Button className="bg-green-600 hover:bg-green-700">
                  Salvar Configurações
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}