"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTalhoes, useCreateTalhao, useDeleteTalhao, useTalhaoStats } from "@/lib/hooks";
import { Talhao } from "@/lib/types";

export default function LavouraPage() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedTalhao, setSelectedTalhao] = useState<Talhao | null>(null);
  
  const { data: talhoesData, isLoading, error } = useTalhoes();
  const { data: stats } = useTalhaoStats();
  const createTalhaoMutation = useCreateTalhao();
  const deleteTalhaoMutation = useDeleteTalhao();

  const talhoes = talhoesData?.data || [];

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

  const handleCreateTalhao = async () => {
    try {
      await createTalhaoMutation.mutateAsync({
        nome: newTalhaoForm.nome,
        cultura: newTalhaoForm.cultura,
        variedade: newTalhaoForm.variedade,
        area: parseFloat(newTalhaoForm.area),
        data_plantio: newTalhaoForm.data_plantio,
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
    } catch (error) {
      console.error('Erro ao criar talhão:', error);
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

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return "Não informado";
    try {
      return new Date(dateString).toLocaleDateString('pt-BR');
    } catch {
      return "Data inválida";
    }
  };

  const formatArea = (area: number | undefined) => {
    return area ? area.toFixed(1) : "0.0";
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
      <div className="flex justify-between items-center">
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
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("overview")}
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
                      {stats?.total_talhoes || talhoes.length}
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
                      {stats?.area_total || 
                        talhoes.reduce((sum, t) => sum + (t.area || 0), 0).toFixed(1)
                      } ha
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
                      {stats?.em_desenvolvimento || 
                        talhoes.filter(t => ['Desenvolvimento', 'Floração', 'Frutificação'].includes(t.status || '')).length
                      }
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
                      {stats?.produtividade_media || "3.2"} t/ha
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Culturas Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Distribuição por Cultura</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Object.entries(
                  talhoes.reduce((acc, talhao) => {
                    const cultura = talhao.cultura || 'Não definida';
                    acc[cultura] = (acc[cultura] || 0) + (talhao.area || 0);
                    return acc;
                  }, {} as Record<string, number>)
                ).map(([cultura, area]) => (
                  <div key={cultura} className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-3xl mb-2">{getCulturaIcon(cultura)}</div>
                    <div className="font-medium text-gray-900">{cultura}</div>
                    <div className="text-sm text-gray-600">{area.toFixed(1)} ha</div>
                  </div>
                ))}
                {talhoes.length === 0 && (
                  <div className="col-span-4 text-center py-8 text-gray-500">
                    Nenhum talhão cadastrado
                  </div>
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
                          {formatArea(talhao.area)} ha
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
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-green-50 p-4 rounded-lg">
                  <h4 className="font-medium text-green-800">Produção Estimada</h4>
                  <p className="text-2xl font-bold text-green-900">
                    {talhoes.reduce((sum, t) => sum + ((t.produtividade_esperada || 3.2) * (t.area || 0)), 0).toFixed(1)} t
                  </p>
                </div>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-800">Produção Real</h4>
                  <p className="text-2xl font-bold text-blue-900">
                    {talhoes.reduce((sum, t) => sum + ((t.produtividade_real || 0) * (t.area || 0)), 0).toFixed(1)} t
                  </p>
                </div>
                <div className="bg-yellow-50 p-4 rounded-lg">
                  <h4 className="font-medium text-yellow-800">Eficiência</h4>
                  <p className="text-2xl font-bold text-yellow-900">
                    {((talhoes.reduce((sum, t) => sum + ((t.produtividade_real || 0) * (t.area || 0)), 0) / 
                       Math.max(talhoes.reduce((sum, t) => sum + ((t.produtividade_esperada || 3.2) * (t.area || 0)), 0), 1)) * 100).toFixed(1)}%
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
                          {talhao.cultura} - {formatArea(talhao.area)} ha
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
                              {(talhao.produtividade_esperada || 3.2).toFixed(1)} t/ha
                            </p>
                          </div>
                          {talhao.produtividade_real && (
                            <div>
                              <p className="text-sm text-gray-500">Produtividade Real</p>
                              <p className="font-medium text-blue-600">
                                {talhao.produtividade_real.toFixed(1)} t/ha
                              </p>
                            </div>
                          )}
                          <div>
                            <p className="text-sm text-gray-500">Produção Total Estimada</p>
                            <p className="font-medium text-gray-900">
                              {((talhao.produtividade_esperada || 3.2) * (talhao.area || 0)).toFixed(1)} t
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
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Adicionar Novo Talhão
            </h3>
            <div className="space-y-4">
              <Input
                placeholder="Nome do talhão"
                value={newTalhaoForm.nome}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, nome: e.target.value })}
              />
              <Input
                type="number"
                placeholder="Área (hectares)"
                value={newTalhaoForm.area}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, area: e.target.value })}
              />
              <select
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
                placeholder="Variedade"
                value={newTalhaoForm.variedade}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, variedade: e.target.value })}
              />
              <Input
                type="date"
                placeholder="Data do plantio"
                value={newTalhaoForm.data_plantio}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, data_plantio: e.target.value })}
              />
              <Input
                placeholder="Coordenadas (lat, lng)"
                value={newTalhaoForm.coordenadas}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, coordenadas: e.target.value })}
              />
              <Input
                placeholder="Observações"
                value={newTalhaoForm.observacoes}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, observacoes: e.target.value })}
              />
            </div>
            <div className="flex space-x-3 mt-6">
              <Button
                onClick={handleCreateTalhao}
                disabled={createTalhaoMutation.isPending || !newTalhaoForm.nome || !newTalhaoForm.area || !newTalhaoForm.cultura}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {createTalhaoMutation.isPending ? "Criando..." : "Criar Talhão"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowAddForm(false)}
                className="flex-1"
              >
                Cancelar
              </Button>
            </div>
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
                <p className="text-sm text-gray-900">{formatArea(selectedTalhao.area)} ha</p>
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
                  {selectedTalhao.produtividade_esperada?.toFixed(1) || "Não definida"} t/ha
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