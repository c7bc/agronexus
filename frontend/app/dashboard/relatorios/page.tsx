"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { isOffline, getOfflineData, setOfflineData } from "@/lib/pwa";

// Dados simulados para relatórios
const kpis = {
  produtividade: {
    valor: 3.2,
    unidade: "ton/ha",
    variacao: 8.5,
    meta: 3.5
  },
  custoHectare: {
    valor: 2850,
    unidade: "R$/ha",
    variacao: -4.2,
    meta: 3000
  },
  lucratividade: {
    valor: 22.8,
    unidade: "%",
    variacao: 3.1,
    meta: 25
  },
  eficienciaIrrigacao: {
    valor: 87,
    unidade: "%",
    variacao: 5.2,
    meta: 90
  }
};

const relatoriosDisponiveis = [
  {
    id: 1,
    nome: "Relatório de Produtividade",
    descricao: "Análise detalhada da produtividade por talhão e cultura",
    periodo: "Safra 2023/24",
    tipo: "PDF",
    status: "Disponível",
    dataGeracao: "2024-01-15"
  },
  {
    id: 2,
    nome: "Análise Financeira",
    descricao: "Custos, receitas e margem de lucro por cultura",
    periodo: "Jan 2024",
    tipo: "Excel",
    status: "Disponível",
    dataGeracao: "2024-01-14"
  },
  {
    id: 3,
    nome: "Relatório de Estoque",
    descricao: "Movimentação e saldo atual do estoque",
    periodo: "Jan 2024",
    tipo: "PDF",
    status: "Gerando",
    dataGeracao: "2024-01-16"
  },
  {
    id: 4,
    nome: "Análise Climática",
    descricao: "Histórico climático e impacto na produção",
    periodo: "2023",
    tipo: "PDF",
    status: "Disponível",
    dataGeracao: "2024-01-10"
  }
];

/*
const dadosProducao = [
  { mes: "Jul", soja: 0, milho: 0, feijao: 0 },
  { mes: "Ago", soja: 0, milho: 0, feijao: 0 },
  { mes: "Set", soja: 2.1, milho: 0, feijao: 0 },
  { mes: "Out", soja: 2.8, milho: 0, feijao: 1.2 },
  { mes: "Nov", soja: 3.1, milho: 0, feijao: 1.5 },
  { mes: "Dez", soja: 3.2, milho: 0, feijao: 1.8 },
  { mes: "Jan", soja: 3.2, milho: 4.2, feijao: 1.8 },
  { mes: "Fev", soja: 3.0, milho: 4.5, feijao: 1.6 },
  { mes: "Mar", soja: 2.8, milho: 4.8, feijao: 1.4 },
  { mes: "Abr", soja: 0, milho: 5.1, feijao: 0 },
  { mes: "Mai", soja: 0, milho: 5.2, feijao: 0 },
  { mes: "Jun", soja: 0, milho: 0, feijao: 0 }
];
*/

const custosPorCategoria = [
  { categoria: "Sementes", valor: 450, porcentagem: 25 },
  { categoria: "Fertilizantes", valor: 540, porcentagem: 30 },
  { categoria: "Defensivos", valor: 360, porcentagem: 20 },
  { categoria: "Combustível", valor: 270, porcentagem: 15 },
  { categoria: "Mão de Obra", valor: 180, porcentagem: 10 }
];

export default function RelatoriosPage() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [periodoSelecionado, setPeriodoSelecionado] = useState("2024");

  // Queries para dados reais
  const { data: dashboardData, isLoading: dashboardLoading, error: dashboardError } = useQuery({
    queryKey: ['dashboard-analytics', periodoSelecionado],
    queryFn: () => apiClient.get<{kpis: typeof kpis}>(`/analytics/dashboard?periodo=${periodoSelecionado}`),
    staleTime: 1000 * 60 * 5, // 5 minutos
    enabled: !isOffline()
  });

  const { data: relatoriosData, isLoading: relatoriosLoading } = useQuery({
    queryKey: ['relatorios-list'],
    queryFn: () => apiClient.get<{relatorios: typeof relatoriosDisponiveis}>('/relatorios'),
    staleTime: 1000 * 60 * 10, // 10 minutos
    enabled: !isOffline()
  });

  // Dados offline como fallback
  const [offlineData, setOfflineDataState] = useState({
    kpis: kpis,
    relatorios: relatoriosDisponiveis
  });

  useEffect(() => {
    if (isOffline()) {
      // Carregar dados offline salvos
      const savedData = getOfflineData('relatorios_data');
      if (savedData) {
        setOfflineDataState(savedData);
      }
    } else if (dashboardData || relatoriosData) {
      // Salvar dados atualizados para uso offline
      const dataToSave = {
        kpis: dashboardData?.kpis || kpis,
        relatorios: relatoriosData?.relatorios || relatoriosDisponiveis
      };
      setOfflineData('relatorios_data', dataToSave);
      setOfflineDataState(dataToSave);
    }
  }, [dashboardData, relatoriosData]);

  // Usar dados da API ou fallback para dados simulados
  const currentKpis = dashboardData?.kpis || offlineData.kpis;
  const currentRelatorios = relatoriosData?.relatorios || offlineData.relatorios;

  // Mostrar loading apenas quando necessário
  if (dashboardLoading && !isOffline()) {
    return <div className="p-8">Carregando dados...</div>;
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Disponível": return "bg-green-100 text-green-800";
      case "Gerando": return "bg-yellow-100 text-yellow-800";
      case "Erro": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const getVariacaoColor = (variacao: number) => {
    return variacao >= 0 ? "text-green-600" : "text-red-600";
  };

  const getVariacaoIcon = (variacao: number) => {
    return variacao >= 0 ? "↗️" : "↘️";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Relatórios e Analytics</h1>
          <p className="text-gray-600">
            Análise completa dos dados da sua fazenda
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <select
            value={periodoSelecionado}
            onChange={(e) => setPeriodoSelecionado(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
          >
            <option value="2024">2024</option>
            <option value="2023">2023</option>
            <option value="2022">2022</option>
          </select>
          <Button className="bg-green-600 hover:bg-green-700">
            📊 Gerar Relatório
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "dashboard"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            📈 Dashboard Executivo
          </button>
          <button
            onClick={() => setActiveTab("producao")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "producao"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🌾 Análise de Produção
          </button>
          <button
            onClick={() => setActiveTab("financeiro")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "financeiro"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            💰 Relatório Financeiro
          </button>
          <button
            onClick={() => setActiveTab("relatorios")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "relatorios"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            📄 Relatórios Gerados
          </button>
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          {/* KPIs Principais */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Produtividade Média</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {kpis.produtividade.valor} {kpis.produtividade.unidade}
                    </p>
                    <div className="flex items-center mt-1">
                      <span className={`text-sm ${getVariacaoColor(kpis.produtividade.variacao)}`}>
                        {getVariacaoIcon(kpis.produtividade.variacao)} {Math.abs(kpis.produtividade.variacao)}%
                      </span>
                      <span className="text-sm text-gray-500 ml-2">vs. período anterior</span>
                    </div>
                  </div>
                  <div className="p-2 bg-green-100 rounded-md">
                    <span className="text-2xl">🌾</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-sm">
                    <span>Meta: {kpis.produtividade.meta} {kpis.produtividade.unidade}</span>
                    <span>{((kpis.produtividade.valor / kpis.produtividade.meta) * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div 
                      className="bg-green-600 h-2 rounded-full" 
                      style={{ width: `${(kpis.produtividade.valor / kpis.produtividade.meta) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Custo por Hectare</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(kpis.custoHectare.valor)}
                    </p>
                    <div className="flex items-center mt-1">
                      <span className={`text-sm ${getVariacaoColor(kpis.custoHectare.variacao)}`}>
                        {getVariacaoIcon(kpis.custoHectare.variacao)} {Math.abs(kpis.custoHectare.variacao)}%
                      </span>
                      <span className="text-sm text-gray-500 ml-2">vs. período anterior</span>
                    </div>
                  </div>
                  <div className="p-2 bg-blue-100 rounded-md">
                    <span className="text-2xl">💰</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-sm">
                    <span>Meta: {formatCurrency(kpis.custoHectare.meta)}</span>
                    <span>{((kpis.custoHectare.valor / kpis.custoHectare.meta) * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div 
                      className="bg-blue-600 h-2 rounded-full" 
                      style={{ width: `${(kpis.custoHectare.valor / kpis.custoHectare.meta) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Lucratividade</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {kpis.lucratividade.valor}%
                    </p>
                    <div className="flex items-center mt-1">
                      <span className={`text-sm ${getVariacaoColor(kpis.lucratividade.variacao)}`}>
                        {getVariacaoIcon(kpis.lucratividade.variacao)} {Math.abs(kpis.lucratividade.variacao)}%
                      </span>
                      <span className="text-sm text-gray-500 ml-2">vs. período anterior</span>
                    </div>
                  </div>
                  <div className="p-2 bg-yellow-100 rounded-md">
                    <span className="text-2xl">📈</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-sm">
                    <span>Meta: {kpis.lucratividade.meta}%</span>
                    <span>{((kpis.lucratividade.valor / kpis.lucratividade.meta) * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div 
                      className="bg-yellow-600 h-2 rounded-full" 
                      style={{ width: `${(kpis.lucratividade.valor / kpis.lucratividade.meta) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Eficiência Irrigação</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {kpis.eficienciaIrrigacao.valor}%
                    </p>
                    <div className="flex items-center mt-1">
                      <span className={`text-sm ${getVariacaoColor(kpis.eficienciaIrrigacao.variacao)}`}>
                        {getVariacaoIcon(kpis.eficienciaIrrigacao.variacao)} {Math.abs(kpis.eficienciaIrrigacao.variacao)}%
                      </span>
                      <span className="text-sm text-gray-500 ml-2">vs. período anterior</span>
                    </div>
                  </div>
                  <div className="p-2 bg-purple-100 rounded-md">
                    <span className="text-2xl">💧</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-sm">
                    <span>Meta: {kpis.eficienciaIrrigacao.meta}%</span>
                    <span>{((kpis.eficienciaIrrigacao.valor / kpis.eficienciaIrrigacao.meta) * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div 
                      className="bg-purple-600 h-2 rounded-full" 
                      style={{ width: `${(kpis.eficienciaIrrigacao.valor / kpis.eficienciaIrrigacao.meta) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Gráfico de Produção Mensal (Simulado) */}
          <Card>
            <CardHeader>
              <CardTitle>Produção Mensal por Cultura</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-80 bg-gray-50 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl mb-4">📊</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    Gráfico de Produção Mensal
                  </h3>
                  <p className="text-gray-600 mb-4">
                    Visualização da produção ao longo do ano por cultura
                  </p>
                  <div className="bg-white p-4 rounded border">
                    <div className="grid grid-cols-4 gap-4 text-sm">
                      <div className="text-center">
                        <div className="text-green-600 font-bold">Soja</div>
                        <div>3.2 ton/ha</div>
                      </div>
                      <div className="text-center">
                        <div className="text-yellow-600 font-bold">Milho</div>
                        <div>5.2 ton/ha</div>
                      </div>
                      <div className="text-center">
                        <div className="text-blue-600 font-bold">Feijão</div>
                        <div>1.8 ton/ha</div>
                      </div>
                      <div className="text-center">
                        <div className="text-gray-600 font-bold">Total</div>
                        <div>10.2 ton/ha</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "producao" && (
        <div className="space-y-6">
          {/* Resumo de Produção */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-md">
                    <span className="text-2xl">🌱</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Área Plantada</p>
                    <p className="text-2xl font-bold text-gray-900">1.250 ha</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-100 rounded-md">
                    <span className="text-2xl">🌾</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Produção Total</p>
                    <p className="text-2xl font-bold text-gray-900">4.080 ton</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-md">
                    <span className="text-2xl">📊</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Produtividade Média</p>
                    <p className="text-2xl font-bold text-gray-900">3.26 ton/ha</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Produção por Talhão */}
          <Card>
            <CardHeader>
              <CardTitle>Produção por Talhão</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Talhão
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Cultura
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Área (ha)
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Produção (ton)
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Produtividade
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    <tr>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        Talhão 001
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        Soja
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        450
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        1.440
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        3.2 ton/ha
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge className="bg-green-100 text-green-800">Colhido</Badge>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        Talhão 002
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        Milho
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        500
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        2.600
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        5.2 ton/ha
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge className="bg-yellow-100 text-yellow-800">Colheita</Badge>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        Talhão 003
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        Feijão
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        300
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        540
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        1.8 ton/ha
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge className="bg-green-100 text-green-800">Colhido</Badge>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "financeiro" && (
        <div className="space-y-6">
          {/* Resumo Financeiro */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-md">
                    <span className="text-2xl">💰</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Receita Total</p>
                    <p className="text-2xl font-bold text-gray-900">R$ 4.8M</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-red-100 rounded-md">
                    <span className="text-2xl">💸</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Custos Totais</p>
                    <p className="text-2xl font-bold text-gray-900">R$ 3.7M</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-md">
                    <span className="text-2xl">📈</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Lucro Líquido</p>
                    <p className="text-2xl font-bold text-gray-900">R$ 1.1M</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-100 rounded-md">
                    <span className="text-2xl">📊</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Margem Líquida</p>
                    <p className="text-2xl font-bold text-gray-900">22.8%</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Distribuição de Custos */}
          <Card>
            <CardHeader>
              <CardTitle>Distribuição de Custos por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {custosPorCategoria.map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-4 h-4 rounded" style={{ backgroundColor: `hsl(${index * 60}, 70%, 50%)` }}></div>
                        <span className="font-medium">{item.categoria}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{formatCurrency(item.valor)}</div>
                        <div className="text-sm text-gray-500">{item.porcentagem}%</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-center bg-gray-50 rounded-lg">
                  <div className="text-center">
                    <div className="text-6xl mb-4">🍰</div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Gráfico de Pizza
                    </h3>
                    <p className="text-gray-600">
                      Distribuição visual dos custos por categoria
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "relatorios" && (
        <div className="space-y-6">
          {/* Lista de Relatórios */}
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Relatórios Gerados</CardTitle>
                <Button className="bg-green-600 hover:bg-green-700">
                  + Novo Relatório
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {relatoriosDisponiveis.map((relatorio) => (
                  <div
                    key={relatorio.id}
                    className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-medium text-gray-900">
                            {relatorio.nome}
                          </h3>
                          <Badge className={getStatusColor(relatorio.status)}>
                            {relatorio.status}
                          </Badge>
                          <Badge variant="outline">
                            {relatorio.tipo}
                          </Badge>
                        </div>
                        <p className="text-gray-600 mb-2">{relatorio.descricao}</p>
                        <div className="flex items-center space-x-4 text-sm text-gray-500">
                          <span>Período: {relatorio.periodo}</span>
                          <span>Gerado em: {new Date(relatorio.dataGeracao).toLocaleDateString('pt-BR')}</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 ml-4">
                        {relatorio.status === "Disponível" && (
                          <>
                            <Button size="sm" variant="outline">
                              👁️ Visualizar
                            </Button>
                            <Button size="sm" variant="outline">
                              📥 Download
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="outline">
                          ⚙️ Configurar
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Relatórios Automáticos */}
          <Card>
            <CardHeader>
              <CardTitle>Relatórios Automáticos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h4 className="font-medium">Relatório Mensal de Produtividade</h4>
                    <p className="text-sm text-gray-600">Gerado automaticamente todo dia 1º do mês</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-green-100 text-green-800">Ativo</Badge>
                    <Button size="sm" variant="outline">Configurar</Button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h4 className="font-medium">Análise Financeira Trimestral</h4>
                    <p className="text-sm text-gray-600">Gerado a cada 3 meses com análise completa</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-green-100 text-green-800">Ativo</Badge>
                    <Button size="sm" variant="outline">Configurar</Button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h4 className="font-medium">Relatório de Estoque Semanal</h4>
                    <p className="text-sm text-gray-600">Controle de estoque enviado todas as sextas-feiras</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-gray-100 text-gray-800">Pausado</Badge>
                    <Button size="sm" variant="outline">Ativar</Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
