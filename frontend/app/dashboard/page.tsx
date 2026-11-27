"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  useDashboardData,
  useDashboardKPIs,
  useDashboardMetrics,
  useDashboardCustos,
  useDashboardRelatorios,
  useGerarRelatorio,
  useDashboardSync,
  useOnlineStatus
} from "@/lib/hooks";
import { 
  Download, 
  FileText, 
  TrendingUp, 
  Activity,
  Droplets,
  DollarSign,
  Package,
  Target,
  AlertCircle,
  RefreshCw,
  BarChart3,
  MapPin,
  Clock,
  Thermometer,
  CloudRain,
  Wind,
  CheckCircle,
  XCircle,
  Pause,
  ArrowUp,
  ArrowDown,
  Minus
} from "lucide-react";

// Define RelatorioItem interface based on usage if not already globally available
interface RelatorioItem {
  id: string;
  nome: string;
  data_geracao: string;
  status: string;
  // Add other properties if they exist and are used
}


export default function Dashboard() {
  const [selectedPeriod, setSelectedPeriod] = useState(30);
  const [refreshing, setRefreshing] = useState(false);

  // Hooks para dados do dashboard
  const isOnline = useOnlineStatus();
  const { data: dashboardData, isLoading: dashboardLoading, error: dashboardError, refetch: refetchDashboard } = useDashboardData(selectedPeriod);
  const { data: kpis } = useDashboardKPIs();
  const { data: metrics, isLoading: metricsLoading } = useDashboardMetrics();
  const { data: custos } = useDashboardCustos();
  const { data: relatorios } = useDashboardRelatorios(); // Assuming this returns RelatorioItem[]
  const gerarRelatorioMutation = useGerarRelatorio();
  const syncMutation = useDashboardSync();

  const handleRefreshData = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchDashboard(),
        syncMutation.mutateAsync()
      ]);
    } catch (error) {
      console.error('Erro ao atualizar dados:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleGerarRelatorio = async (tipo: string) => {
    try {
      await gerarRelatorioMutation.mutateAsync(tipo);
    } catch (error) {
      console.error('Erro ao gerar relatório:', error);
    }
  };

  const handleDownloadRelatorio = async (relatorio: { nome: string }) => {
    if (!isOnline) {
      alert("Não é possível fazer download offline. Conecte-se à internet.");
      return;
    }

    try {
      // Simular download
      const link = document.createElement('a');
      link.href = '#';
      link.download = `${relatorio.nome.toLowerCase().replace(/\s+/g, '_')}.pdf`;
      
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      console.log(`Download simulado: ${relatorio.nome}`);
    } catch (error) {
      console.error("Erro ao fazer download:", error);
    }
  };

  const getVariationColor = (variation: number, reverse: boolean = false): string => {
    if (reverse) {
      return variation <= 0 ? "text-green-600" : "text-red-600";
    }
    return variation >= 0 ? "text-green-600" : "text-red-600";
  };

  const getVariationIcon = (tendencia: 'up' | 'down' | 'stable') => {
    switch (tendencia) {
      case 'up':
        return <ArrowUp className="h-4 w-4" />;
      case 'down':
        return <ArrowDown className="h-4 w-4" />;
      default:
        return <Minus className="h-4 w-4" />;
    }
  };

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const formatNumber = (value: number, decimals: number = 1): string => {
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(value);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Disponível':
        return 'text-green-600 bg-green-100';
      case 'Gerando':
      case 'Processando':
        return 'text-yellow-600 bg-yellow-100';
      case 'Erro':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getAlertColor = (nivel: string) => {
    switch (nivel) {
      case 'critico':
        return 'border-l-4 border-red-500 bg-red-50';
      case 'alto':
        return 'border-l-4 border-orange-500 bg-orange-50';
      case 'medio':
        return 'border-l-4 border-yellow-500 bg-yellow-50';
      default:
        return 'border-l-4 border-blue-500 bg-blue-50';
    }
  };

  const getTarefaStatusIcon = (status: string) => {
    switch (status) {
      case 'Concluída':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'Cancelada':
        return <XCircle className="h-4 w-4 text-red-600" />;
      case 'Em Andamento':
        return <Clock className="h-4 w-4 text-blue-600" />;
      case 'Pausada':
        return <Pause className="h-4 w-4 text-yellow-600" />;
      default:
        return <Clock className="h-4 w-4 text-gray-600" />;
    }
  };

  const getPrioridadeColor = (prioridade: string) => {
    switch (prioridade) {
      case 'Alta':
        return 'text-red-600 bg-red-100';
      case 'Média':
        return 'text-yellow-600 bg-yellow-100';
      case 'Baixa':
        return 'text-green-600 bg-green-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  // Loading state
  if (dashboardLoading && metricsLoading && !dashboardData && !metrics) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-gray-600">Visão geral da sua propriedade rural</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Período do painel"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(Number(e.target.value))}
            className="border border-gray-300 rounded-md px-3 py-1 text-sm"
          >
            <option value={7}>7 dias</option>
            <option value={30}>30 dias</option>
            <option value={90}>90 dias</option>
            <option value={365}>1 ano</option>
          </select>
          <Button
            onClick={handleRefreshData}
            disabled={refreshing}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          {!isOnline && (
            <Badge variant="outline" className="text-orange-600 border-orange-600">
              Modo Offline
            </Badge>
          )}
        </div>
      </div>

      {/* Error state */}
      {Boolean(dashboardError) && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg">
          <div className="flex">
            <AlertCircle className="h-5 w-5 mr-2 mt-0.5" />
            Alguns dados podem estar desatualizados. Usando informações em cache.
          </div>
        </div>
      )}

      {/* Métricas Principais */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-gradient-to-r from-blue-50 to-blue-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-600">Total de Talhões</p>
                  <p className="text-3xl font-bold text-blue-900">{metrics.totalTalhoes}</p>
                  <p className="text-xs text-blue-700 mt-1">
                    {formatNumber(metrics.areaTotal)} ha total
                  </p>
                </div>
                <div className="h-12 w-12 bg-blue-200 rounded-full flex items-center justify-center">
                  <MapPin className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-r from-green-50 to-green-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-600">Área Total</p>
                  <p className="text-3xl font-bold text-green-900">{formatNumber(metrics.areaTotal)} ha</p>
                  <p className="text-xs text-green-700 mt-1">
                    Propriedade rural
                  </p>
                </div>
                <div className="h-12 w-12 bg-green-200 rounded-full flex items-center justify-center">
                  <Target className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-r from-yellow-50 to-yellow-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-yellow-600">Tarefas Pendentes</p>
                  <p className="text-3xl font-bold text-yellow-900">{metrics.tarefasPendentes}</p>
                  <p className="text-xs text-yellow-700 mt-1">
                    Atividades em andamento
                  </p>
                </div>
                <div className="h-12 w-12 bg-yellow-200 rounded-full flex items-center justify-center">
                  <Clock className="h-6 w-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-r from-red-50 to-red-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-red-600">Alertas Ativos</p>
                  <p className="text-3xl font-bold text-red-900">{metrics.alertasAtivos}</p>
                  <p className="text-xs text-red-700 mt-1">
                    Requerem atenção
                  </p>
                </div>
                <div className="h-12 w-12 bg-red-200 rounded-full flex items-center justify-center">
                  <AlertCircle className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* KPIs Principais */}
      {kpis && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                <TrendingUp className="h-4 w-4 mr-2" />
                Produtividade
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatNumber(kpis.produtividade.valor)} {kpis.produtividade.unidade}
              </div>
              <div className={`text-sm flex items-center mt-1 ${getVariationColor(kpis.produtividade.variacao)}`}>
                {getVariationIcon(kpis.produtividade.tendencia)}
                <span className="ml-1">
                  {kpis.produtividade.variacao > 0 ? "+" : ""}{formatNumber(kpis.produtividade.variacao)}% vs meta
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Meta: {formatNumber(kpis.produtividade.meta)} {kpis.produtividade.unidade}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                <DollarSign className="h-4 w-4 mr-2" />
                Custo por Hectare
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(kpis.custoHectare.valor)}/ha
              </div>
              <div className={`text-sm flex items-center mt-1 ${getVariationColor(kpis.custoHectare.variacao, true)}`}>
                {getVariationIcon(kpis.custoHectare.tendencia)}
                <span className="ml-1">
                  {kpis.custoHectare.variacao > 0 ? "+" : ""}{formatNumber(kpis.custoHectare.variacao)}% vs meta
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Meta: {formatCurrency(kpis.custoHectare.meta)}/ha
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                <Activity className="h-4 w-4 mr-2" />
                Lucratividade
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatNumber(kpis.lucratividade.valor)}%
              </div>
              <div className={`text-sm flex items-center mt-1 ${getVariationColor(kpis.lucratividade.variacao)}`}>
                {getVariationIcon(kpis.lucratividade.tendencia)}
                <span className="ml-1">
                  {kpis.lucratividade.variacao > 0 ? "+" : ""}{formatNumber(kpis.lucratividade.variacao)}% vs meta
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Meta: {formatNumber(kpis.lucratividade.meta)}%
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                <Droplets className="h-4 w-4 mr-2" />
                Eficiência Irrigação
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatNumber(kpis.eficienciaIrrigacao.valor, 0)}%
              </div>
              <div className={`text-sm flex items-center mt-1 ${getVariationColor(kpis.eficienciaIrrigacao.variacao)}`}>
                {getVariationIcon(kpis.eficienciaIrrigacao.tendencia)}
                <span className="ml-1">
                  {kpis.eficienciaIrrigacao.variacao > 0 ? "+" : ""}{formatNumber(kpis.eficienciaIrrigacao.variacao)}% vs meta
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Meta: {formatNumber(kpis.eficienciaIrrigacao.meta, 0)}%
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Dados Climáticos */}
        {dashboardData?.clima && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <CloudRain className="h-5 w-5 mr-2" />
                Condições Climáticas
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dashboardData.clima.disponivel ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-2">
                        <Thermometer className="h-8 w-8 text-orange-500" />
                      </div>
                      <p className="text-2xl font-bold">{dashboardData.clima.atual.temperatura}°C</p>
                      <p className="text-sm text-gray-600">Temperatura</p>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-2">
                        <Droplets className="h-8 w-8 text-blue-500" />
                      </div>
                      <p className="text-2xl font-bold">{dashboardData.clima.atual.umidade}%</p>
                      <p className="text-sm text-gray-600">Umidade</p>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-2">
                        <CloudRain className="h-8 w-8 text-blue-600" />
                      </div>
                      <p className="text-2xl font-bold">{dashboardData.clima.atual.precipitacao}mm</p>
                      <p className="text-sm text-gray-600">Precipitação</p>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-2">
                        <Wind className="h-8 w-8 text-gray-500" />
                      </div>
                      <p className="text-2xl font-bold">{dashboardData.clima.atual.velocidade_vento} km/h</p>
                      <p className="text-sm text-gray-600">Vento</p>
                    </div>
                  </div>
                  <div className="pt-4 border-t">
                    <p className="text-sm text-gray-600 mb-2">
                      <strong>Condição:</strong> {dashboardData.clima.atual.descricao}
                    </p>
                    <p className="text-xs text-gray-500">
                      Última atualização: {new Date(dashboardData.clima.atual.data_ultima_leitura).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  {dashboardData.clima.recomendacoes && dashboardData.clima.recomendacoes.length > 0 && (
                    <div className="pt-4 border-t">
                      <h4 className="font-semibold text-sm mb-2">Recomendações:</h4>
                      <ul className="space-y-1">
                        {dashboardData.clima.recomendacoes.slice(0, 3).map((rec, index) => (
                          <li key={index} className="text-sm text-gray-600 flex items-start">
                            <span className="text-green-500 mr-2">•</span>
                            <span>{typeof rec === 'string' ? rec : String(rec)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CloudRain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">Dados climáticos não disponíveis</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Conecte-se à internet para obter dados atualizados
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Resumo de Tarefas */}
        {dashboardData?.tarefas && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="h-5 w-5 mr-2" />
                Resumo de Tarefas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">{dashboardData.tarefas.hoje}</p>
                    <p className="text-sm text-gray-600">Para Hoje</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-red-600">{dashboardData.tarefas.atrasadas}</p>
                    <p className="text-sm text-gray-600">Atrasadas</p>
                  </div>
                </div>

                {dashboardData.tarefas.por_prioridade && dashboardData.tarefas.por_prioridade.length > 0 && (
                  <div className="pt-4 border-t">
                    <h4 className="font-semibold text-sm mb-3">Por Prioridade:</h4>
                    <div className="space-y-2">
                      {dashboardData.tarefas.por_prioridade.map((item, index) => (
                        <div key={index} className="flex justify-between items-center">
                          <Badge className={getPrioridadeColor(item.prioridade)}>
                            {item.prioridade}
                          </Badge>
                          <span className="text-sm font-medium">{item.total}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {dashboardData.tarefas.proximas && dashboardData.tarefas.proximas.length > 0 && (
                  <div className="pt-4 border-t">
                    <h4 className="font-semibold text-sm mb-3">Próximas Tarefas:</h4>
                    <div className="space-y-2">
                      {dashboardData.tarefas.proximas.slice(0, 3).map((tarefa) => (
                        <div key={tarefa.id} className="flex items-center justify-between text-sm">
                          <div className="flex items-center space-x-2">
                            {getTarefaStatusIcon('Pendente')}
                            <span className="truncate">{tarefa.titulo}</span>
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(tarefa.data_inicio).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Alertas Ativos */}
      {dashboardData?.alertas && dashboardData.alertas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <AlertCircle className="h-5 w-5 mr-2" />
              Alertas Ativos ({dashboardData.alertas.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dashboardData.alertas.slice(0, 5).map((alerta) => (
                <div key={alerta.id} className={`p-3 rounded-lg ${getAlertColor(alerta.nivel)}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-semibold text-sm">{alerta.titulo}</h4>
                      <p className="text-sm mt-1">{alerta.mensagem}</p>
                      {alerta.acao_sugerida && (
                        <p className="text-xs mt-2 font-medium">
                          Ação sugerida: {alerta.acao_sugerida}
                        </p>
                      )}
                    </div>
                    <Badge variant="outline" className="ml-2">
                      {alerta.nivel}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    {new Date(alerta.data_criacao).toLocaleString('pt-BR')}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Resumo Financeiro */}
        {dashboardData?.financeiro && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <DollarSign className="h-5 w-5 mr-2" />
                Resumo Financeiro
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                    <span className="text-sm font-medium">Receitas</span>
                    <span className="text-lg font-bold text-green-600">
                      {formatCurrency(dashboardData.financeiro.receitas_periodo)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                    <span className="text-sm font-medium">Despesas</span>
                    <span className="text-lg font-bold text-red-600">
                      {formatCurrency(dashboardData.financeiro.despesas_periodo)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                    <span className="text-sm font-medium">Lucro</span>
                    <span className={`text-lg font-bold ${dashboardData.financeiro.lucro_periodo >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {formatCurrency(dashboardData.financeiro.lucro_periodo)}
                    </span>
                  </div>
                </div>
                
                <div className="pt-4 border-t">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Margem de Lucro</span>
                    <span className={`text-lg font-bold ${dashboardData.financeiro.margem_lucro_periodo >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatNumber(dashboardData.financeiro.margem_lucro_periodo)}%
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t">
                  <h4 className="font-semibold text-sm mb-2">Contas Futuras:</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>A Receber</span>
                      <span className="text-green-600 font-medium">
                        {formatCurrency(dashboardData.financeiro.contas_receber_futuro)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>A Pagar</span>
                      <span className="text-red-600 font-medium">
                        {formatCurrency(dashboardData.financeiro.contas_pagar_futuro)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-semibold pt-2 border-t">
                      <span>Fluxo Projetado</span>
                      <span className={dashboardData.financeiro.fluxo_caixa_projetado >= 0 ? 'text-green-600' : 'text-red-600'}>
                        {formatCurrency(dashboardData.financeiro.fluxo_caixa_projetado)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Resumo de Produtividade */}
        {dashboardData?.produtividade && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="h-5 w-5 mr-2" />
                Resumo de Produtividade
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                    <span className="text-sm font-medium">Produção Total</span>
                    <span className="text-lg font-bold text-green-600">
                      {formatNumber(dashboardData.produtividade.producao_total_periodo)} ton
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                    <span className="text-sm font-medium">Área Colhida</span>
                    <span className="text-lg font-bold text-blue-600">
                      {formatNumber(dashboardData.produtividade.area_colhida_periodo)} ha
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-yellow-50 rounded-lg">
                    <span className="text-sm font-medium">Produtividade Média</span>
                    <span className="text-lg font-bold text-yellow-600">
                      {formatNumber(dashboardData.produtividade.produtividade_media_periodo)} ton/ha
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t">
                  <h4 className="font-semibold text-sm mb-2">Comparação com Período Anterior:</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-sm">
                      <span>Variação na Produção</span>
                      <span className={`font-medium flex items-center ${dashboardData.produtividade.comparacao_com_anterior.variacao_producao >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {dashboardData.produtividade.comparacao_com_anterior.variacao_producao >= 0 ? <ArrowUp className="h-3 w-3 mr-1" /> : <ArrowDown className="h-3 w-3 mr-1" />}
                        {formatNumber(Math.abs(dashboardData.produtividade.comparacao_com_anterior.variacao_producao))}%
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span>Variação na Produtividade</span>
                      <span className={`font-medium flex items-center ${dashboardData.produtividade.comparacao_com_anterior.variacao_produtividade >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {dashboardData.produtividade.comparacao_com_anterior.variacao_produtividade >= 0 ? <ArrowUp className="h-3 w-3 mr-1" /> : <ArrowDown className="h-3 w-3 mr-1" />}
                        {formatNumber(Math.abs(dashboardData.produtividade.comparacao_com_anterior.variacao_produtividade))}%
                      </span>
                    </div>
                  </div>
                </div>

                {dashboardData.produtividade.detalhe_por_talhao_periodo && dashboardData.produtividade.detalhe_por_talhao_periodo.length > 0 && (
                  <div className="pt-4 border-t">
                    <h4 className="font-semibold text-sm mb-2">Top Talhões Produtivos:</h4>
                    <div className="space-y-2">
                      {dashboardData.produtividade.detalhe_por_talhao_periodo.slice(0, 3).map((talhao) => (
                        <div key={talhao.talhao_id} className="flex justify-between items-center text-sm">
                          <div>
                            <span className="font-medium">{talhao.talhao_nome}</span>
                            <span className="text-gray-500 ml-2">({talhao.cultura})</span>
                          </div>
                          <span className="text-green-600 font-medium">
                            {formatNumber(talhao.produtividade)} ton/ha
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Distribuição de Custos */}
      {custos && custos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2" />
              Distribuição de Custos por Categoria
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {custos.map((item) => (
                <div key={item.categoria}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium flex items-center">
                      <div 
                        className="w-3 h-3 rounded-full mr-2" 
                        style={{ backgroundColor: item.cor }}
                      ></div>
                      {item.categoria}
                    </span>
                    <span className="text-sm text-gray-600 font-medium">
                      {formatCurrency(item.valor)} ({item.porcentagem}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all duration-500 ease-out"
                      style={{ 
                        width: `${item.porcentagem}%`,
                        backgroundColor: item.cor
                      }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">
                <strong>Custo Total: </strong>
                {formatCurrency(custos.reduce((sum, item) => sum + item.valor, 0))}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ações Rápidas e Relatórios */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="h-5 w-5 mr-2" />
              Ações Rápidas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3">
              <Button 
                onClick={() => handleGerarRelatorio("geral")}
                disabled={gerarRelatorioMutation.isPending || !isOnline}
                className="flex items-center justify-center space-x-2 h-12"
              >
                <FileText className="h-4 w-4" />
                <span>Relatório Geral</span>
              </Button>
              <Button 
                onClick={() => handleGerarRelatorio("produtividade")}
                disabled={gerarRelatorioMutation.isPending || !isOnline}
                variant="outline"
                className="flex items-center justify-center space-x-2 h-12"
              >
                <TrendingUp className="h-4 w-4" />
                <span>Análise de Produtividade</span>
              </Button>
              <Button 
                onClick={() => handleGerarRelatorio("financeiro")}
                disabled={gerarRelatorioMutation.isPending || !isOnline}
                variant="outline"
                className="flex items-center justify-center space-x-2 h-12"
              >
                <DollarSign className="h-4 w-4" />
                <span>Resumo Financeiro</span>
              </Button>
            </div>
            {!isOnline && (
              <p className="text-sm text-orange-600 mt-3 text-center">
                <AlertCircle className="h-4 w-4 inline mr-1" />
                Conecte-se para gerar relatórios
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="h-5 w-5 mr-2" />
              Relatórios Recentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {relatorios && relatorios.length > 0 ? (
              <div className="space-y-3">
                {relatorios.slice(0, 4).map((relatorio: RelatorioItem) => (
                  <div key={relatorio.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex-1">
                      <h4 className="font-semibold text-sm">{relatorio.nome}</h4>
                      <p className="text-xs text-gray-500">
                        {new Date(relatorio.data_geracao).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge className={getStatusColor(relatorio.status)}>
                        {relatorio.status}
                      </Badge>
                      {relatorio.status === 'Disponível' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownloadRelatorio(relatorio)}
                          disabled={!isOnline}
                        >
                          <Download className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">Nenhum relatório disponível</p>
                <p className="text-sm text-gray-400 mt-1">
                  Gere seu primeiro relatório usando as ações rápidas
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Resumo do Estoque */}
      {dashboardData?.estoque && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Package className="h-5 w-5 mr-2" />
              Resumo do Estoque
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-blue-600">{dashboardData.estoque.total_itens_distintos}</p>
                <p className="text-sm text-gray-600">Itens Distintos</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(dashboardData.estoque.valor_total_estimado)}
                </p>
                <p className="text-sm text-gray-600">Valor Total</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-red-600">{dashboardData.estoque.itens_com_estoque_baixo}</p>
                <p className="text-sm text-gray-600">Estoque Baixo</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-yellow-600">{dashboardData.estoque.itens_sem_movimentacao_30d}</p>
                <p className="text-sm text-gray-600">Sem Movimento</p>
              </div>
            </div>

            {dashboardData.estoque.categorias_populares && dashboardData.estoque.categorias_populares.length > 0 && (
              <div className="mt-6 pt-4 border-t">
                <h4 className="font-semibold text-sm mb-3">Categorias Mais Utilizadas:</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {dashboardData.estoque.categorias_populares.slice(0, 6).map((categoria) => (
                    <div key={categoria.categoria} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span className="text-sm font-medium">{categoria.categoria}</span>
                      <span className="text-sm text-gray-600">{categoria.total}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Footer com informações */}
      <div className="text-center text-sm text-gray-500">
        <p>
          Última atualização: {metrics ? new Date(metrics.ultimaAtualizacao).toLocaleString('pt-BR') : new Date().toLocaleString('pt-BR')}
        </p>
        <p className="mt-1">
          {!isOnline ? 'Dados offline' : 'Dados em tempo real'} • 
          Período: {selectedPeriod} dias • 
          {dashboardData ? `${dashboardData.alertas?.length || 0} alertas ativos` : 'Carregando...'}
        </p>
      </div>
    </div>
  );
}