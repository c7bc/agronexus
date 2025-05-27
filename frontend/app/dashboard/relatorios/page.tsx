"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isOffline, getOfflineData, setOfflineData } from "@/lib/pwa";
import { apiClient } from "@/lib/api-client";

interface Relatorio {
  id: string;
  nome: string;
  descricao: string;
  periodo: string;
  tipo: "PDF" | "Excel";
  status: "Disponível" | "Gerando" | "Erro";
  data_geracao: string;
  url_download?: string;
}

interface KPI {
  valor: number;
  unidade: string;
  variacao: number;
  meta: number;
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
}

export default function Relatorios() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [kpis, setKpis] = useState<KPIData | null>(null);
  const [relatorios, setRelatorios] = useState<Relatorio[]>([]);
  const [custosPorCategoria, setCustosPorCategoria] = useState<CustoCategoria[]>([]);

  // Carregar dados ao montar o componente
  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    setError("");

    try {
      if (isOffline()) {
        // Carregar dados offline
        const offlineKpis = getOfflineData("dashboard_kpis");
        const offlineRelatorios = getOfflineData("relatorios_list");
        const offlineCustos = getOfflineData("custos_categoria");

        if (offlineKpis) setKpis(offlineKpis);
        if (offlineRelatorios) setRelatorios(offlineRelatorios);
        if (offlineCustos) setCustosPorCategoria(offlineCustos);

        // Se não há dados offline, usar dados de fallback
        if (!offlineKpis || !offlineRelatorios || !offlineCustos) {
          loadFallbackData();
        }
        return;
      }

      // Carregar dados do backend
      const [kpisResponse, relatoriosResponse, custosResponse] = await Promise.all([
        apiClient.get<KPIData>("/relatorios/kpis"),
        apiClient.get<Relatorio[]>("/relatorios"),
        apiClient.get<CustoCategoria[]>("/relatorios/custos-categoria")
      ]);

      setKpis(kpisResponse);
      setRelatorios(relatoriosResponse);
      setCustosPorCategoria(custosResponse);

      // Salvar dados offline
      setOfflineData("dashboard_kpis", kpisResponse);
      setOfflineData("relatorios_list", relatoriosResponse);
      setOfflineData("custos_categoria", custosResponse);

    } catch (error) {
      console.error("Erro ao carregar dados dos relatórios:", error);
      setError("Erro ao carregar dados. Usando dados offline ou de exemplo.");
      
      // Tentar carregar dados offline como fallback
      const offlineKpis = getOfflineData("dashboard_kpis");
      const offlineRelatorios = getOfflineData("relatorios_list");
      const offlineCustos = getOfflineData("custos_categoria");

      if (offlineKpis) setKpis(offlineKpis);
      if (offlineRelatorios) setRelatorios(offlineRelatorios);
      if (offlineCustos) setCustosPorCategoria(offlineCustos);

      // Se ainda não há dados, usar fallback
      if (!offlineKpis || !offlineRelatorios || !offlineCustos) {
        loadFallbackData();
      }
    } finally {
      setLoading(false);
    }
  };

  const loadFallbackData = () => {
    // Dados de exemplo para quando não há conexão nem cache
    const fallbackKpis: KPIData = {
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

    const fallbackRelatorios: Relatorio[] = [
      {
        id: "1",
        nome: "Relatório de Produtividade",
        descricao: "Análise detalhada da produtividade por talhão e cultura",
        periodo: "Safra 2023/24",
        tipo: "PDF",
        status: "Disponível",
        data_geracao: "2024-01-15"
      },
      {
        id: "2",
        nome: "Análise Financeira",
        descricao: "Custos, receitas e margem de lucro por cultura",
        periodo: "Jan 2024",
        tipo: "Excel",
        status: "Disponível",
        data_geracao: "2024-01-14"
      },
      {
        id: "3",
        nome: "Relatório de Estoque",
        descricao: "Movimentação e saldo atual do estoque",
        periodo: "Jan 2024",
        tipo: "PDF",
        status: "Gerando",
        data_geracao: "2024-01-16"
      }
    ];

    const fallbackCustos: CustoCategoria[] = [
      { categoria: "Sementes", valor: 450, porcentagem: 25 },
      { categoria: "Fertilizantes", valor: 540, porcentagem: 30 },
      { categoria: "Defensivos", valor: 360, porcentagem: 20 },
      { categoria: "Combustível", valor: 270, porcentagem: 15 },
      { categoria: "Mão de Obra", valor: 180, porcentagem: 10 }
    ];

    setKpis(fallbackKpis);
    setRelatorios(fallbackRelatorios);
    setCustosPorCategoria(fallbackCustos);

    // Salvar dados de fallback offline
    setOfflineData("dashboard_kpis", fallbackKpis);
    setOfflineData("relatorios_list", fallbackRelatorios);
    setOfflineData("custos_categoria", fallbackCustos);
  };

  const handleGerarRelatorio = async (tipo: string) => {
    if (isOffline()) {
      setError("Não é possível gerar relatórios offline. Conecte-se à internet.");
      return;
    }

    setLoading(true);
    try {
      await apiClient.post("/relatorios/gerar", { tipo });
      await loadDashboardData(); // Recarregar lista
      setError("");
    } catch (error) {
      console.error("Erro ao gerar relatório:", error);
      setError("Erro ao gerar relatório. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadRelatorio = async (relatorio: Relatorio) => {
    if (isOffline()) {
      setError("Não é possível fazer download offline. Conecte-se à internet.");
      return;
    }

    try {
      const response = await apiClient.get(`/relatorios/${relatorio.id}/download`, {
        responseType: 'blob'
      });
      
      // Criar link para download
      const url = window.URL.createObjectURL(new Blob([response]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${relatorio.nome}.${relatorio.tipo.toLowerCase()}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Erro ao fazer download:", error);
      setError("Erro ao fazer download do relatório.");
    }
  };

  const getVariationColor = (variation: number): string => {
    return variation >= 0 ? "text-green-600" : "text-red-600";
  };

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  if (loading && (!kpis || relatorios.length === 0)) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Carregando relatórios...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Relatórios</h1>
          <p className="text-gray-600">Análises e indicadores da sua propriedade</p>
        </div>
        {isOffline() && (
          <Badge variant="outline" className="text-orange-600 border-orange-600">
            Modo Offline
          </Badge>
        )}
      </div>

      {error && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* KPIs */}
      {kpis && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Produtividade</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {kpis.produtividade.valor} {kpis.produtividade.unidade}
              </div>
              <div className={`text-sm ${getVariationColor(kpis.produtividade.variacao)}`}>
                {kpis.produtividade.variacao > 0 ? "+" : ""}{kpis.produtividade.variacao}% vs meta
              </div>
              <div className="text-xs text-gray-500">
                Meta: {kpis.produtividade.meta} {kpis.produtividade.unidade}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Custo por Hectare</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(kpis.custoHectare.valor)}/ha
              </div>
              <div className={`text-sm ${getVariationColor(kpis.custoHectare.variacao)}`}>
                {kpis.custoHectare.variacao > 0 ? "+" : ""}{kpis.custoHectare.variacao}% vs meta
              </div>
              <div className="text-xs text-gray-500">
                Meta: {formatCurrency(kpis.custoHectare.meta)}/ha
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Lucratividade</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {kpis.lucratividade.valor}%
              </div>
              <div className={`text-sm ${getVariationColor(kpis.lucratividade.variacao)}`}>
                {kpis.lucratividade.variacao > 0 ? "+" : ""}{kpis.lucratividade.variacao}% vs meta
              </div>
              <div className="text-xs text-gray-500">
                Meta: {kpis.lucratividade.meta}%
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Eficiência Irrigação</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {kpis.eficienciaIrrigacao.valor}%
              </div>
              <div className={`text-sm ${getVariationColor(kpis.eficienciaIrrigacao.variacao)}`}>
                {kpis.eficienciaIrrigacao.variacao > 0 ? "+" : ""}{kpis.eficienciaIrrigacao.variacao}% vs meta
              </div>
              <div className="text-xs text-gray-500">
                Meta: {kpis.eficienciaIrrigacao.meta}%
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ações Rápidas */}
      <Card>
        <CardHeader>
          <CardTitle>Gerar Novos Relatórios</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button 
              onClick={() => handleGerarRelatorio("produtividade")}
              disabled={loading || isOffline()}
              className="flex items-center space-x-2"
            >
              <span>📊</span>
              <span>Relatório de Produtividade</span>
            </Button>
            <Button 
              onClick={() => handleGerarRelatorio("financeiro")}
              disabled={loading || isOffline()}
              variant="outline"
              className="flex items-center space-x-2"
            >
              <span>💰</span>
              <span>Análise Financeira</span>
            </Button>
            <Button 
              onClick={() => handleGerarRelatorio("estoque")}
              disabled={loading || isOffline()}
              variant="outline"
              className="flex items-center space-x-2"
            >
              <span>📦</span>
              <span>Relatório de Estoque</span>
            </Button>
          </div>
          {isOffline() && (
            <p className="text-sm text-orange-600 mt-2">
              Conecte-se à internet para gerar novos relatórios
            </p>
          )}
        </CardContent>
      </Card>

      {/* Lista de Relatórios */}
      <Card>
        <CardHeader>
          <CardTitle>Relatórios Disponíveis</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {relatorios.map((relatorio) => (
              <div key={relatorio.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <h3 className="font-semibold">{relatorio.nome}</h3>
                  <p className="text-sm text-gray-600">{relatorio.descricao}</p>
                  <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                    <span>Período: {relatorio.periodo}</span>
                    <span>Tipo: {relatorio.tipo}</span>
                    <span>Gerado em: {new Date(relatorio.data_geracao).toLocaleDateString("pt-BR")}</span>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <Badge
                    className={
                      relatorio.status === "Disponível" 
                        ? "bg-green-100 text-green-800"
                        : relatorio.status === "Gerando"
                        ? "bg-yellow-100 text-yellow-800"
                        : "bg-red-100 text-red-800"
                    }
                  >
                    {relatorio.status}
                  </Badge>
                  {relatorio.status === "Disponível" && (
                    <Button
                      size="sm"
                      onClick={() => handleDownloadRelatorio(relatorio)}
                      disabled={isOffline()}
                    >
                      Download
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Análise de Custos */}
      {custosPorCategoria.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Distribuição de Custos por Categoria</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {custosPorCategoria.map((item) => (
                <div key={item.categoria}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">{item.categoria}</span>
                    <span className="text-sm text-gray-600">
                      {formatCurrency(item.valor)} ({item.porcentagem}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-600 h-2 rounded-full"
                      style={{ width: `${item.porcentagem}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
