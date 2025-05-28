"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  useRelatorios, 
  useCreateRelatorio, 
  useKPIs, 
  useTarefaStats, 
  useTalhaoStats, 
  useEstoqueStats,
  useOnlineStatus
} from "@/lib/hooks";
import { 
  Download, 
  FileText, 
  TrendingUp, 
  TrendingDown, 
  Activity,
  Droplets,
  DollarSign,
  Target,
  AlertCircle,
  RefreshCw,
  Calendar,
  BarChart3,
  Plus
} from "lucide-react";
import { CreateRelatorioRequest } from "@/lib/services/relatorio.service";

interface KPI {
  valor: number;
  unidade: string;
  variacao: number;
  meta: number;
  tendencia?: 'up' | 'down' | 'stable';
}

interface KPIData {
  produtividade: KPI;
  custoHectare: KPI;
  lucratividade: KPI;
  eficienciaIrrigacao: KPI;
}

interface CustoCategoria {
  categoria: string;
  valor: number;
  porcentagem: number;
  cor: string;
}

interface DashboardMetrics {
  totalTalhoes: number;
  areaTotal: number;
  tarefasPendentes: number;
  alertasAtivos: number;
  ultimaAtualizacao: string;
}

interface Relatorio {
  id: string;
  nome: string;
  tipo: string;
  periodo: string;
  formato: string;
  status: string;
  data_criacao: string; // Fallback for date
  descricao?: string;
  data_geracao?: string; // Preferred date
  created_at?: string; // Another fallback for date
  [key: string]: unknown; // For compatibility with handleDownloadRelatorio and other potential props
}

interface RelatoriosApiResponse {
  data?: Relatorio[];
  pagination?: {
    total?: number;
    // other pagination fields if present
  };
  // other response fields if present
}


export default function Relatorios() {
  const [showNewReport, setShowNewReport] = useState(false);
  const [newReportData, setNewReportData] = useState<CreateRelatorioRequest>({
    nome: "",
    tipo: "geral",
    descricao: "",
    periodo: "mensal",
    formato: "PDF"
  });
  const [customDateRange, setCustomDateRange] = useState({
    data_inicio: "",
    data_fim: ""
  });

  // Hooks para dados
  const isOnline = useOnlineStatus();
  const { data: relatoriosResponse, isLoading: relatoriosLoading, error: relatoriosError, refetch: refetchRelatorios } = useRelatorios();
  const { data: kpisData, isLoading: kpisLoading } = useKPIs();
  const { data: tarefaStats } = useTarefaStats();
  const { data: talhaoStats } = useTalhaoStats();
  const { data: estoqueStats } = useEstoqueStats();
  const createRelatorioMutation = useCreateRelatorio();

  // Processar dados dos hooks
  const relatorios: Relatorio[] = (relatoriosResponse as unknown as RelatoriosApiResponse)?.data || [];
  const totalRelatorios = (relatoriosResponse as unknown as RelatoriosApiResponse)?.pagination?.total || 0;

  // Calcular KPIs baseado nos dados dos stats
  const kpis: KPIData | null = (() => {
    if (kpisData) return kpisData as KPIData;
    
    // Calcular KPIs baseado nos stats disponíveis
    if (tarefaStats && talhaoStats && estoqueStats) {
      const produtividadeMedia = parseFloat(String(talhaoStats.produtividade_media) || "3.2");
      const custoMedio = parseFloat(String(talhaoStats.custo_medio_hectare) || "2850");
      const receitaTotal = parseFloat(String(talhaoStats.receita_esperada_total) || "180000");
      const custoTotal = parseFloat(String(tarefaStats.custo_total_real) || "120000");

      const lucratividade = receitaTotal > 0 ? ((receitaTotal - custoTotal) / receitaTotal) * 100 : 22.8;

      return {
        produtividade: {
          valor: produtividadeMedia,
          unidade: "ton/ha",
          variacao: ((produtividadeMedia - 3.5) / 3.5) * 100,
          meta: 3.5,
          tendencia: produtividadeMedia >= 3.5 ? 'up' : 'down'
        },
        custoHectare: {
          valor: custoMedio,
          unidade: "R$/ha",
          variacao: ((custoMedio - 3000) / 3000) * 100,
          meta: 3000,
          tendencia: custoMedio <= 3000 ? 'up' : 'down'
        },
        lucratividade: {
          valor: lucratividade,
          unidade: "%",
          variacao: ((lucratividade - 25) / 25) * 100,
          meta: 25,
          tendencia: lucratividade >= 25 ? 'up' : 'down'
        },
        eficienciaIrrigacao: {
          valor: 87,
          unidade: "%",
          variacao: ((87 - 90) / 90) * 100,
          meta: 90,
          tendencia: 'down'
        }
      };
    }

    return null;
  })();

  // Calcular distribuição de custos
  const custosPorCategoria: CustoCategoria[] = (() => {
    const custoTotal = parseFloat(tarefaStats?.custo_total_real || "50000");
    
    return [
      { categoria: "Sementes", valor: custoTotal * 0.25, porcentagem: 25, cor: "#10B981" },
      { categoria: "Fertilizantes", valor: custoTotal * 0.30, porcentagem: 30, cor: "#3B82F6" },
      { categoria: "Defensivos", valor: custoTotal * 0.20, porcentagem: 20, cor: "#F59E0B" },
      { categoria: "Combustível", valor: custoTotal * 0.15, porcentagem: 15, cor: "#EF4444" },
      { categoria: "Mão de Obra", valor: custoTotal * 0.10, porcentagem: 10, cor: "#8B5CF6" }
    ];
  })();

  // Métricas do dashboard
  const dashboardMetrics: DashboardMetrics = {
    totalTalhoes: talhaoStats?.total_talhoes || 0,
    areaTotal: parseFloat(talhaoStats?.area_total || "0"),
    tarefasPendentes: tarefaStats?.pendentes || 0,
    alertasAtivos: (tarefaStats?.vencidas || 0) + (estoqueStats?.itens_estoque_baixo || 0),
    ultimaAtualizacao: new Date().toISOString()
  };

  const handleCreateReport = async () => {
    try {
      const reportData: CreateRelatorioRequest = {
        ...newReportData,
        ...(newReportData.periodo === 'personalizado' ? customDateRange : {})
      };

      await createRelatorioMutation.mutateAsync(reportData);
      
      setShowNewReport(false);
      setNewReportData({
        nome: "",
        tipo: "geral",
        descricao: "",
        periodo: "mensal",
        formato: "PDF"
      });
      setCustomDateRange({ data_inicio: "", data_fim: "" });
      
      // Refetch relatórios para mostrar o novo
      refetchRelatorios();
    } catch (error) {
      console.error('Erro ao criar relatório:', error);
    }
  };

  const handleDownloadRelatorio = async (relatorio: Relatorio) => {
    if (!isOnline) {
      alert("Não é possível fazer download offline. Conecte-se à internet.");
      return;
    }

    try {
      // Simular download
      const link = document.createElement('a');
      link.href = '#';
      link.download = `${relatorio.nome.toLowerCase().replace(/\s+/g, '_')}.${String(relatorio.formato || 'pdf').toLowerCase()}`;
      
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

  const getVariationIcon = (tendencia?: 'up' | 'down' | 'stable') => {
    switch (tendencia) {
      case 'up':
        return <TrendingUp className="h-4 w-4" />;
      case 'down':
        return <TrendingDown className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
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

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "Disponível":
        return "bg-green-100 text-green-800 border-green-200";
      case "Processando":
      case "Agendado":
      case "Gerando":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "Erro":
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  if (relatoriosLoading && kpisLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando relatórios...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Relatórios</h1>
          <p className="text-gray-600">Análises e indicadores da sua propriedade</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button
            onClick={() => refetchRelatorios()}
            variant="outline"
            size="sm"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Atualizar
          </Button>
          <Button 
            onClick={() => setShowNewReport(true)}
            className="bg-green-600 hover:bg-green-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Novo Relatório
          </Button>
          {!isOnline && (
            <Badge variant="outline" className="text-orange-600 border-orange-600">
              Modo Offline
            </Badge>
          )}
        </div>
      </div>

      {/* Métricas do Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card className="bg-gradient-to-r from-blue-50 to-blue-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-600">Total de Talhões</p>
                <p className="text-2xl font-bold text-blue-900">{dashboardMetrics.totalTalhoes}</p>
              </div>
              <div className="h-8 w-8 bg-blue-200 rounded-full flex items-center justify-center">
                <BarChart3 className="h-4 w-4 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-green-50 to-green-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-600">Área Total</p>
                <p className="text-2xl font-bold text-green-900">{formatNumber(dashboardMetrics.areaTotal)} ha</p>
              </div>
              <div className="h-8 w-8 bg-green-200 rounded-full flex items-center justify-center">
                <Target className="h-4 w-4 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-yellow-50 to-yellow-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-yellow-600">Tarefas Pendentes</p>
                <p className="text-2xl font-bold text-yellow-900">{dashboardMetrics.tarefasPendentes}</p>
              </div>
              <div className="h-8 w-8 bg-yellow-200 rounded-full flex items-center justify-center">
                <Calendar className="h-4 w-4 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-red-50 to-red-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-red-600">Alertas Ativos</p>
                <p className="text-2xl font-bold text-red-900">{dashboardMetrics.alertasAtivos}</p>
              </div>
              <div className="h-8 w-8 bg-red-200 rounded-full flex items-center justify-center">
                <AlertCircle className="h-4 w-4 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Erros */}
      {Boolean(relatoriosError) && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg">
          <div className="flex">
            <AlertCircle className="h-5 w-5 mr-2 mt-0.5" />
            Erro ao carregar alguns dados. Usando informações em cache.
          </div>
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

      {/* Lista de Relatórios */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileText className="h-5 w-5 mr-2" />
            Relatórios Disponíveis ({totalRelatorios})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {relatorios.length > 0 ? (
              relatorios.map((relatorio: Relatorio) => (
                <div key={relatorio.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-semibold">{relatorio.nome}</h3>
                      <Badge className={getStatusBadgeColor(relatorio.status)}>
                        {relatorio.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      {relatorio.descricao || 'Sem descrição'}
                    </p>
                    <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                      <span className="flex items-center">
                        <Calendar className="h-3 w-3 mr-1" />
                        Período: {relatorio.periodo}
                      </span>
                      <span>Tipo: {relatorio.tipo}</span>
                      <span>Formato: {relatorio.formato || 'PDF'}</span>
                      <span>
                        Gerado em: {new Date(relatorio.data_geracao || relatorio.created_at || relatorio.data_criacao).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    {(relatorio.status === "Disponível") && (
                      <Button
                        size="sm"
                        onClick={() => handleDownloadRelatorio(relatorio)}
                        disabled={!isOnline}
                        className="flex items-center space-x-1"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download</span>
                      </Button>
                    )}
                    {(relatorio.status === "Processando" || relatorio.status === "Gerando" || relatorio.status === "Agendado") && (
                      <div className="flex items-center space-x-2 text-sm text-yellow-600">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600"></div>
                        <span>{relatorio.status}...</span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">Nenhum relatório encontrado</p>
                <p className="text-sm text-gray-400 mt-1">
                  Clique em &quot;Novo Relatório&quot; para criar seu primeiro relatório
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Análise de Custos */}
      {custosPorCategoria.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2" />
              Distribuição de Custos por Categoria
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {custosPorCategoria.map((item) => (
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
                {formatCurrency(custosPorCategoria.reduce((sum, item) => sum + item.valor, 0))}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal Novo Relatório */}
      {showNewReport && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Novo Relatório
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome do Relatório *
                </label>
                <Input 
                  placeholder="Ex: Relatório Mensal de Produtividade"
                  value={newReportData.nome}
                  onChange={(e) => setNewReportData(prev => ({ ...prev, nome: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de Relatório *
                </label>
                <select 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  value={newReportData.tipo}
                  onChange={(e) => setNewReportData(prev => ({ ...prev, tipo: e.target.value as CreateRelatorioRequest['tipo'] }))}
                >
                  <option value="geral">Relatório Geral</option>
                  <option value="producao">Produção</option>
                  <option value="financeiro">Financeiro</option>
                  <option value="estoque">Estoque</option>
                  <option value="tarefas">Tarefas</option>
                  <option value="clima">Clima e Irrigação</option>
                  <option value="sustentabilidade">Sustentabilidade</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Período *
                </label>
                <select 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  value={newReportData.periodo}
                  onChange={(e) => setNewReportData(prev => ({ ...prev, periodo: e.target.value as CreateRelatorioRequest['periodo'] }))}
                >
                  <option value="diario">Diário</option>
                  <option value="semanal">Semanal</option>
                  <option value="mensal">Mensal</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="anual">Anual</option>
                  <option value="personalizado">Período Personalizado</option>
                </select>
              </div>

              {newReportData.periodo === 'personalizado' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Data Início
                    </label>
                    <Input 
                      type="date"
                      value={customDateRange.data_inicio}
                      onChange={(e) => setCustomDateRange(prev => ({ ...prev, data_inicio: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Data Fim
                    </label>
                    <Input 
                      type="date"
                      value={customDateRange.data_fim}
                      onChange={(e) => setCustomDateRange(prev => ({ ...prev, data_fim: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Formato
                </label>
                <select 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  value={newReportData.formato}
                  onChange={(e) => setNewReportData(prev => ({ ...prev, formato: e.target.value as CreateRelatorioRequest['formato'] }))}
                >
                  <option value="PDF">PDF</option>
                  <option value="Excel">Excel</option>
                  <option value="CSV">CSV</option>
                  <option value="JSON">JSON</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descrição
                </label>
                <textarea 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  rows={3}
                  placeholder="Descreva o conteúdo e objetivo do relatório..."
                  value={newReportData.descricao || ""}
                  onChange={(e) => setNewReportData(prev => ({ ...prev, descricao: e.target.value }))}
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setShowNewReport(false)}
                >
                  Cancelar
                </Button>
                <Button 
                  type="button"
                  className="bg-green-600 hover:bg-green-700"
                  onClick={handleCreateReport}
                  disabled={createRelatorioMutation.isPending || !newReportData.nome || !newReportData.tipo}
                >
                  {createRelatorioMutation.isPending ? 'Criando...' : 'Criar Relatório'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer com informações */}
      <div className="text-center text-sm text-gray-500">
        <p>
          Última atualização: {new Date(dashboardMetrics.ultimaAtualizacao).toLocaleString('pt-BR')}
        </p>
        <p className="mt-1">
          {!isOnline ? 'Dados offline' : 'Dados em tempo real'} • 
          {totalRelatorios} relatórios disponíveis
        </p>
      </div>
    </div>
  );
}