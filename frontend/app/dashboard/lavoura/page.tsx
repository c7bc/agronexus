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
        ...newTalhaoForm,
        area: parseFloat(newTalhaoForm.area)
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
      case "Plantado": return "bg-green-100 text-green-800";
      case "Preparando": return "bg-blue-100 text-blue-800";
      case "Colheita": return "bg-yellow-100 text-yellow-800";
      case "Pousio": return "bg-gray-100 text-gray-800";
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
                      {stats?.area_total_hectares || 
                        talhoes.reduce((sum, t) => sum + (t.area_hectares || 0), 0).toFixed(1)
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
                      {stats?.talhoes_ativos || 
                        talhoes.filter(t => t.status === 'Plantado').length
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
                    acc[cultura] = (acc[cultura] || 0) + (talhao.area_hectares || 0);
                    return acc;
                  }, {} as Record<string, number>)
                ).map(([cultura, area]) => (
                  <div key={cultura} className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-3xl mb-2">{getCulturaIcon(cultura)}</div>
                    <div className="font-medium text-gray-900">{cultura}</div>
                    <div className="text-sm text-gray-600">{area.toFixed(1)} ha</div>
                  </div>
                ))}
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
                                {talhao.variedade}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {talhao.cultura}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {talhao.area_hectares} ha
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge className={getStatusColor(talhao.status || "")}>
                            {talhao.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {talhao.data_plantio || "Não informado"}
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
              <CardTitle>Histórico de Produção</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {talhoes.filter(t => t.status === 'Colheita' || t.producao_estimada).map((talhao) => (
                  <div key={talhao.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium text-gray-900">{talhao.nome}</h4>
                        <p className="text-sm text-gray-500">
                          {talhao.cultura} - {talhao.area_hectares} ha
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-green-600">
                          {talhao.producao_estimada || "3.2"} t/ha
                        </p>
                        <p className="text-sm text-gray-500">
                          Produção estimada
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                {talhoes.filter(t => t.status === 'Colheita' || t.producao_estimada).length === 0 && (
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
                value={newTalhaoForm.area_hectares}
                onChange={(e) => setNewTalhaoForm({ ...newTalhaoForm, area_hectares: e.target.value })}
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
            </div>
            <div className="flex space-x-3 mt-6">
              <Button
                onClick={handleCreateTalhao}
                disabled={createTalhaoMutation.isPending}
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
                <p className="text-sm text-gray-900">{selectedTalhao.cultura}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Área</p>
                <p className="text-sm text-gray-900">{selectedTalhao.area_hectares} ha</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Status</p>
                <p className="text-sm text-gray-900">{selectedTalhao.status}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Data Plantio</p>
                <p className="text-sm text-gray-900">{selectedTalhao.data_plantio || "Não informado"}</p>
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
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestão de Lavoura</h1>
          <p className="text-gray-600">Gerencie seus talhões e culturas</p>
        </div>
        <Button 
          onClick={() => setShowAddForm(true)}
          className="bg-green-600 hover:bg-green-700"
        >
          + Novo Talhão
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              🌾
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Talhões</p>
              <p className="text-2xl font-bold text-gray-900">{talhoes.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              📏
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Área Total</p>
              <p className="text-2xl font-bold text-gray-900">
                {talhoes.reduce((acc, t) => acc + t.area, 0).toFixed(1)} ha
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              🌱
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Em Desenvolvimento</p>
              <p className="text-2xl font-bold text-gray-900">
                {talhoes.filter(t => t.status === "Desenvolvimento").length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              📈
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Produtividade Média</p>
              <p className="text-2xl font-bold text-gray-900">4.6 t/ha</p>
            </div>
          </div>
        </div>
      </div>

      {/* Talhões Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Meus Talhões</h3>
        </div>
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
                  Área (ha)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Plantio
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Colheita Prevista
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Produtividade
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {talhoes.map((talhao) => (
                <tr key={talhao.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {talhao.nome}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {talhao.cultura}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {talhao.area}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {talhao.data_plantio ? new Date(talhao.data_plantio).toLocaleDateString("pt-BR") : 'Não informado'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {talhao.data_colheita_prevista ? new Date(talhao.data_colheita_prevista).toLocaleDateString("pt-BR") : 'Não informado'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      talhao.status === "Desenvolvimento" 
                        ? "bg-yellow-100 text-yellow-800"
                        : talhao.status === "Floração"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-green-100 text-green-800"
                    }`}>
                      {talhao.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {talhao.produtividade_real ? `${talhao.produtividade_real} t/ha` : 
                     talhao.produtividade_esperada ? `${talhao.produtividade_esperada} t/ha (prev)` : 
                     'Não informado'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button className="text-green-600 hover:text-green-900 mr-3">
                      Editar
                    </button>
                    <button className="text-blue-600 hover:text-blue-900">
                      Ver Detalhes
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New Talhão Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Novo Talhão
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome do Talhão
                </label>
                <Input placeholder="Ex: Talhão D4" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cultura
                </label>
                <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                  <option>Selecione...</option>
                  <option>Soja</option>
                  <option>Milho</option>
                  <option>Algodão</option>
                  <option>Café</option>
                  <option>Cana-de-açúcar</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Área (hectares)
                </label>
                <Input type="number" placeholder="0.0" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Data de Plantio
                </label>
                <Input type="date" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Previsão de Colheita
                </label>
                <Input type="date" />
              </div>
              <div className="flex justify-end space-x-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancelar
                </Button>
                <Button 
                  type="button"
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => setShowAddForm(false)}
                >
                  Criar Talhão
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
