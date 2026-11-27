"use client";

import { type FormEvent, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTalhoes, useCreateTalhao, useDeleteTalhao, useTalhaoStats } from "@/lib/hooks";
import { type Talhao } from "@/lib/types";
import { getErrorMessage } from "@/lib/utils";

const decimalFormat = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});
const calendarFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

function formatDate(value: string | undefined) {
  if (!value) return "Não informado";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data inválida" : calendarFormat.format(date);
}

function formatMetric(value: number | undefined, unit: string) {
  return value === undefined ? "—" : `${decimalFormat.format(value)} ${unit}`;
}


export default function LavouraPage() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedTalhao, setSelectedTalhao] = useState<Talhao | null>(null);
  
  const { data: talhoesData, isLoading, error } = useTalhoes();
  const { data: stats, isError: statsUnavailable } = useTalhaoStats();
  const createTalhaoMutation = useCreateTalhao();
  const deleteTalhaoMutation = useDeleteTalhao();

  const talhoes = talhoesData?.data ?? [];
  const completeList = talhoesData?.pagination.total === talhoes.length;
  const totalArea = stats?.area_total ?? (completeList
    ? talhoes.reduce((sum, talhao) => sum + talhao.area, 0)
    : undefined);
  const areaByCrop = stats ? Object.entries(stats.cultura_distribuicao)
    .map(([name, data]) => [name, data.area] as const) : [];
  const expectedProduction = talhoes.reduce((sum, talhao) => sum + talhao.area * (talhao.produtividade_esperada ?? 0), 0);
  const actualProduction = talhoes.reduce((sum, talhao) => sum + talhao.area * (talhao.produtividade_real ?? 0), 0);
  const efficiency = expectedProduction > 0 ? 100 * actualProduction / expectedProduction : undefined;

  const [newTalhaoForm, setNewTalhaoForm] = useState({
    nome: "",
    area: "",
    cultura: "",
    variedade: "",
    data_plantio: "",
    coordenadas: "",
    observacoes: ""
  });

  const culturas = [
    "Soja", "Milho", "Algodão", "Café", "Cana-de-açúcar", 
    "Feijão", "Trigo", "Arroz", "Tomate", "Alface"
  ];

  const handleCreateTalhao = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (createTalhaoMutation.isPending) return;
    try {
      await createTalhaoMutation.mutateAsync({
        nome: newTalhaoForm.nome.trim(),
        cultura: newTalhaoForm.cultura,
        variedade: newTalhaoForm.variedade,
        area: Number(newTalhaoForm.area),
        data_plantio: newTalhaoForm.data_plantio ? `${newTalhaoForm.data_plantio}T00:00:00Z` : undefined,
        coordenadas: newTalhaoForm.coordenadas,
        observacoes: newTalhaoForm.observacoes,
        status: "Preparação"
      });
      setShowAddForm(false);
      setNewTalhaoForm({
        nome: "",
        area: "",
        cultura: "",
        variedade: "",
        data_plantio: "",
        coordenadas: "",
        observacoes: ""
      });
    } catch {
      // A mutação expõe o erro sem descartar os campos digitados.
    }
  };

  const handleDeleteTalhao = async (id: string) => {
    if (confirm('Tem certeza que deseja excluir este talhão?')) {
      try {
        await deleteTalhaoMutation.mutateAsync(id);
      } catch (error) {
        console.error('Erro ao excluir talhão:', error);
      }
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Plantio": return "bg-green-100 text-green-800";
      case "Desenvolvimento": return "bg-blue-100 text-blue-800";
      case "Floração": return "bg-purple-100 text-purple-800";
      case "Frutificação": return "bg-orange-100 text-orange-800";
      case "Maturação": return "bg-yellow-100 text-yellow-800";
      case "Colheita": return "bg-red-100 text-red-800";
      case "Pousio": return "bg-gray-100 text-gray-800";
      case "Preparação": return "bg-cyan-100 text-cyan-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getCulturaIcon = (cultura: string) => {
    const icons: { [key: string]: string } = {
      "Soja": "🌱",
      "Milho": "🌽",
      "Algodão": "☁️",
      "Café": "☕",
      "Cana-de-açúcar": "🎋",
      "Feijão": "🫘",
      "Trigo": "🌾",
      "Arroz": "🌾",
      "Tomate": "🍅",
      "Alface": "🥬"
    };
    return icons[cultura] || "🌱";
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestão de Lavoura</h1>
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

  if (error) {
    return (
      <div className="space-y-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Erro ao carregar dados</h3>
          <p className="text-red-600 text-sm mt-1">
            Não foi possível carregar os dados dos talhões. Tente novamente.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestão de Lavoura</h1>
          <p className="text-gray-600">
            Gerencie seus talhões, culturas e produção agrícola
          </p>
        </div>
        <Button
          onClick={() => setShowAddForm(true)}
          className="bg-green-600 hover:bg-green-700"
        >
          + Novo Talhão
        </Button>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav aria-label="Visões da lavoura" className="-mb-px flex flex-wrap gap-x-6">
          <button
            onClick={() => setActiveTab("overview")}
            aria-pressed={activeTab === "overview"}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "overview"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            📊 Visão Geral
          </button>
          <button
            onClick={() => setActiveTab("talhoes")}
            aria-pressed={activeTab === "talhoes"}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "talhoes"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🌾 Talhões
          </button>
          <button
            onClick={() => setActiveTab("producao")}
            aria-pressed={activeTab === "producao"}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "producao"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            📈 Produção
          </button>
        </nav>
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-md">
                    <span className="text-2xl">🌾</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Talhões</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {stats?.total_talhoes ?? talhoesData?.pagination.total ?? 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-md">
                    <span className="text-2xl">📏</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Área Total</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatMetric(totalArea, "ha")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-100 rounded-md">
                    <span className="text-2xl">🌱</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Em Cultivo</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {stats?.em_desenvolvimento ?? "—"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-100 rounded-md">
                    <span className="text-2xl">📊</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Produtividade</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatMetric(stats?.produtividade_media, "t/ha")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {statsUnavailable && (
            <p role="status" className="text-sm text-gray-600">
              Alguns indicadores estão indisponíveis. A lista de talhões continua acessível.
            </p>
          )}

          {/* Culturas Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Distribuição por Cultura</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {areaByCrop.map(([cultura, area]) => (
                  <div key={cultura} className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-3xl mb-2">{getCulturaIcon(cultura)}</div>
                    <div className="font-medium text-gray-900">{cultura}</div>
                    <div className="text-sm text-gray-600">{formatMetric(area, "ha")}</div>
                  </div>
                ))}
                {areaByCrop.length === 0 && (
                  <p className="col-span-full py-8 text-center text-gray-600">
                    {talhoes.length ? "Distribuição por cultura indisponível." : "Nenhum talhão cadastrado."}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Talhões Tab */}
      {activeTab === "talhoes" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Lista de Talhões</CardTitle>
                <Button
                  onClick={() => setShowAddForm(true)}
                  className="bg-green-600 hover:bg-green-700"
                >
                  + Adicionar Talhão
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Talhão
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Cultura
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Área
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Data Plantio
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {talhoes.map((talhao) => (
                      <tr key={talhao.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="text-2xl mr-3">
                              {getCulturaIcon(talhao.cultura || "")}
                            </span>
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {talhao.nome}
                              </div>
                              <div className="text-sm text-gray-500">
                                {talhao.variedade || "Não especificada"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {talhao.cultura || "Não definida"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatMetric(talhao.area, "ha")}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge className={getStatusColor(talhao.status || "")}>
                            {talhao.status || "Indefinido"}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(talhao.data_plantio)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedTalhao(talhao)}
                            >
                              Ver
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDeleteTalhao(talhao.id)}
                              className="text-red-600 hover:text-red-700"
                            >
                              Excluir
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {talhoes.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    Nenhum talhão cadastrado
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Produção Tab */}
      {activeTab === "producao" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Análise de Produção</CardTitle>
              {!completeList && <p className="text-sm text-gray-600">Indicadores dos talhões exibidos nesta página.</p>}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-green-50 p-4 rounded-lg">
                  <h4 className="font-medium text-green-800">Produção Estimada</h4>
                  <p className="text-2xl font-bold text-green-900">
                    {formatMetric(expectedProduction, "t")}
                  </p>
                </div>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-800">Produção Real</h4>
                  <p className="text-2xl font-bold text-blue-900">
                    {formatMetric(actualProduction, "t")}
                  </p>
                </div>
                <div className="bg-yellow-50 p-4 rounded-lg">
                  <h4 className="font-medium text-yellow-800">Eficiência</h4>
                  <p className="text-2xl font-bold text-yellow-900">
                    {efficiency === undefined ? "—" : `${decimalFormat.format(efficiency)}%`}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium text-gray-900">Histórico por Talhão</h4>
                {talhoes.map((talhao) => (
                  <div key={talhao.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium text-gray-900">{talhao.nome}</h4>
                        <p className="text-sm text-gray-500">
                          {talhao.cultura} - {formatMetric(talhao.area, "ha")}
                        </p>
                        <p className="text-sm text-gray-500">
                          Status: {talhao.status || "Indefinido"}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="space-y-1">
                          <div>
                            <p className="text-sm text-gray-500">Produtividade Esperada</p>
                            <p className="font-medium text-green-600">
                              {formatMetric(talhao.produtividade_esperada, "t/ha")}
                            </p>
                          </div>
                          {talhao.produtividade_real !== undefined && (
                            <div>
                              <p className="text-sm text-gray-500">Produtividade Real</p>
                              <p className="font-medium text-blue-600">
                                {formatMetric(talhao.produtividade_real, "t/ha")}
                              </p>
                            </div>
                          )}
                          <div>
                            <p className="text-sm text-gray-500">Produção Total Estimada</p>
                            <p className="font-medium text-gray-900">
                              {formatMetric(talhao.area * (talhao.produtividade_esperada ?? 0), "t")}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    {talhao.data_colheita_prevista && (
                      <div className="mt-2 pt-2 border-t">
                        <p className="text-sm text-gray-600">
                          Colheita prevista: {formatDate(talhao.data_colheita_prevista)}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
                {talhoes.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    Nenhum dado de produção disponível
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Talhão Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div role="dialog" aria-modal="true" aria-labelledby="new-plot-title" className="max-h-[90dvh] w-full max-w-md overflow-auto rounded-lg bg-white p-6">
            <h3 id="new-plot-title" className="mb-4 text-lg font-medium text-gray-900">
              Adicionar Novo Talhão
            </h3>
            <form onSubmit={handleCreateTalhao} className="space-y-4">
              <Input
                aria-label="Nome do talhão"
                placeholder="Nome do talhão"
                minLength={2}
                maxLength={100}
                required
                value={newTalhaoForm.nome}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, nome: e.target.value })}
              />
              <Input
                type="number"
                aria-label="Área (hectares)"
                placeholder="Área (hectares)"
                min="0.01"
                step="0.01"
                required
                value={newTalhaoForm.area}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, area: e.target.value })}
              />
              <select aria-label="Cultura" required
                value={newTalhaoForm.cultura}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, cultura: e.target.value })}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                <option value="">Selecionar cultura</option>
                {culturas.map((cultura) => (
                  <option key={cultura} value={cultura}>{cultura}</option>
                ))}
              </select>
              <Input
                aria-label="Variedade"
                placeholder="Variedade"
                value={newTalhaoForm.variedade}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, variedade: e.target.value })}
              />
              <Input
                type="date"
                aria-label="Data do plantio"
                value={newTalhaoForm.data_plantio}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, data_plantio: e.target.value })}
              />
              <Input
                aria-label="Coordenadas (lat, lng)"
                placeholder="Coordenadas (lat, lng)"
                value={newTalhaoForm.coordenadas}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, coordenadas: e.target.value })}
              />
              <Input
                aria-label="Observações"
                placeholder="Observações"
                value={newTalhaoForm.observacoes}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, observacoes: e.target.value })}
              />
              {createTalhaoMutation.isError && (
                <p role="alert" className="text-sm text-red-700">
                  {getErrorMessage(createTalhaoMutation.error, "Não foi possível salvar o talhão.")}
                </p>
              )}
              <div className="flex gap-3">
                <Button
                  type="submit"
                  disabled={createTalhaoMutation.isPending}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {createTalhaoMutation.isPending ? "Criando..." : "Criar Talhão"}
                </Button>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => { createTalhaoMutation.reset(); setShowAddForm(false); }}
                  className="flex-1"
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Talhão Details Modal */}
      {selectedTalhao && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium text-gray-900">
                Detalhes do Talhão: {selectedTalhao.nome}
              </h3>
              <Button
                variant="outline"
                onClick={() => setSelectedTalhao(null)}
              >
                ✕
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-gray-600">Cultura</p>
                <p className="text-sm text-gray-900">{selectedTalhao.cultura || "Não definida"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Variedade</p>
                <p className="text-sm text-gray-900">{selectedTalhao.variedade || "Não especificada"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Área</p>
                <p className="text-sm text-gray-900">{formatMetric(selectedTalhao.area, "ha")}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Status</p>
                <p className="text-sm text-gray-900">{selectedTalhao.status || "Indefinido"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Data Plantio</p>
                <p className="text-sm text-gray-900">{formatDate(selectedTalhao.data_plantio)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Colheita Prevista</p>
                <p className="text-sm text-gray-900">{formatDate(selectedTalhao.data_colheita_prevista)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Produtividade Esperada</p>
                <p className="text-sm text-gray-900">
                  {formatMetric(selectedTalhao.produtividade_esperada, "t/ha")}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Custo por Hectare</p>
                <p className="text-sm text-gray-900">
                  {selectedTalhao.custo_hectare ? `R$ ${selectedTalhao.custo_hectare.toFixed(2)}` : "Não definido"}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Tipo de Solo</p>
                <p className="text-sm text-gray-900">{selectedTalhao.tipo_solo || "Não informado"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">pH do Solo</p>
                <p className="text-sm text-gray-900">
                  {selectedTalhao.ph_solo ? selectedTalhao.ph_solo.toFixed(1) : "Não informado"}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Coordenadas</p>
                <p className="text-sm text-gray-900">{selectedTalhao.coordenadas || "Não informadas"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Receita Esperada</p>
                <p className="text-sm text-gray-900">
                  {selectedTalhao.receita_esperada ? `R$ ${selectedTalhao.receita_esperada.toFixed(2)}` : "Não calculada"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-sm font-medium text-gray-600">Observações</p>
                <p className="text-sm text-gray-900">{selectedTalhao.observacoes || "Nenhuma observação"}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}