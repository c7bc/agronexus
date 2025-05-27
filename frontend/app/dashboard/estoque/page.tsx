"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEstoque, useEstoqueStats, useEstoqueAlertas, useCreateItemEstoque } from "@/lib/hooks";

const categorias = [
  { id: "todos", nome: "Todos", icon: "📦" },
  { id: "sementes", nome: "Sementes", icon: "🌱" },
  { id: "fertilizantes", nome: "Fertilizantes", icon: "🧪" },
  { id: "defensivos", nome: "Defensivos", icon: "🛡️" },
  { id: "ferramentas", nome: "Ferramentas", icon: "🔧" },
  { id: "equipamentos", nome: "Equipamentos", icon: "🚜" },
];

export default function EstoquePage() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("todos");
  const [selectedTab, setSelectedTab] = useState("estoque");
  
  const { data: estoqueData, isLoading, error } = useEstoque();
  const { data: estoqueStats, isLoading: loadingStats } = useEstoqueStats();
  const { data: alertas, isLoading: loadingAlertas } = useEstoqueAlertas();
  const createItemMutation = useCreateItemEstoque();

  const estoqueItens = estoqueData?.data || [];
  
  // Filter items by category
  const filteredItems = selectedCategory === "todos" 
    ? estoqueItens 
    : estoqueItens.filter(item => item.categoria === selectedCategory);

  const [newItem, setNewItem] = useState({
    nome: "",
    categoria: "sementes",
    quantidade: 0,
    unidade: "kg",
    estoque_minimo: 0,
    preco_unitario: 0,
    fornecedor: "",
    lote: "",
    data_validade: "",
    localizacao: "",
    observacoes: "",
  });

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createItemMutation.mutateAsync(newItem);
      setShowAddForm(false);
      setNewItem({
        nome: "",
        categoria: "sementes",
        quantidade: 0,
        unidade: "kg",
        estoque_minimo: 0,
        preco_unitario: 0,
        fornecedor: "",
        lote: "",
        data_validade: "",
        localizacao: "",
        observacoes: "",
      });
    } catch (error) {
      console.error("Erro ao adicionar item:", error);
    }
  };

  const getStatusColor = (quantidade: number, estoqueMinimo: number) => {
    if (quantidade === 0) return "bg-red-500";
    if (quantidade <= estoqueMinimo) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getStatusText = (quantidade: number, estoqueMinimo: number) => {
    if (quantidade === 0) return "Esgotado";
    if (quantidade <= estoqueMinimo) return "Baixo";
    return "Normal";
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          Erro ao carregar dados do estoque. Tente novamente.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estoque</h1>
          <p className="text-gray-600">Gerencie seus insumos e equipamentos</p>
        </div>
        <Button
          onClick={() => setShowAddForm(true)}
          className="bg-green-600 hover:bg-green-700"
        >
          + Adicionar Item
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => setSelectedTab("estoque")}
          className={`flex-1 py-2 px-4 rounded-md transition-colors ${
            selectedTab === "estoque"
              ? "bg-white text-green-600 shadow-sm"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          📦 Estoque
        </button>
        <button
          onClick={() => setSelectedTab("alertas")}
          className={`flex-1 py-2 px-4 rounded-md transition-colors ${
            selectedTab === "alertas"
              ? "bg-white text-red-600 shadow-sm"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          🚨 Alertas
        </button>
      </div>

      {selectedTab === "estoque" && (
        <>
          {/* Stats Cards */}
          {estoqueStats && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total de Itens</p>
                      <p className="text-2xl font-bold text-gray-900">{estoqueStats.total_itens}</p>
                    </div>
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <span className="text-blue-600">📦</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Valor Total</p>
                      <p className="text-2xl font-bold text-gray-900">
                        R$ {estoqueStats.valor_total?.toLocaleString() || '0'}
                      </p>
                    </div>
                    <div className="p-2 bg-green-100 rounded-lg">
                      <span className="text-green-600">💰</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Estoque Baixo</p>
                      <p className="text-2xl font-bold text-yellow-600">{estoqueStats.itens_baixo_estoque}</p>
                    </div>
                    <div className="p-2 bg-yellow-100 rounded-lg">
                      <span className="text-yellow-600">⚠️</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Esgotados</p>
                      <p className="text-2xl font-bold text-red-600">{estoqueStats.itens_esgotados}</p>
                    </div>
                    <div className="p-2 bg-red-100 rounded-lg">
                      <span className="text-red-600">🔴</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            {categorias.map((categoria) => (
              <Button
                key={categoria.id}
                variant={selectedCategory === categoria.id ? "default" : "outline"}
                onClick={() => setSelectedCategory(categoria.id)}
                className="flex items-center space-x-2"
              >
                <span>{categoria.icon}</span>
                <span>{categoria.nome}</span>
              </Button>
            ))}
          </div>

          {/* Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => (
              <Card key={item.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg">{item.nome}</CardTitle>
                    <Badge 
                      className={`${getStatusColor(item.quantidade, item.estoque_minimo)} text-white`}
                    >
                      {getStatusText(item.quantidade, item.estoque_minimo)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Quantidade:</span>
                    <span className="font-medium">{item.quantidade} {item.unidade}</span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Estoque Mín:</span>
                    <span>{item.estoque_minimo} {item.unidade}</span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Categoria:</span>
                    <Badge variant="outline">{item.categoria}</Badge>
                  </div>
                  
                  {item.preco_unitario && (
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Preço Unit:</span>
                      <span className="font-medium">R$ {item.preco_unitario.toFixed(2)}</span>
                    </div>
                  )}
                  
                  {item.fornecedor && (
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Fornecedor:</span>
                      <span className="text-sm">{item.fornecedor}</span>
                    </div>
                  )}
                  
                  <div className="flex space-x-2 pt-2">
                    <Button size="sm" variant="outline" className="flex-1">
                      Editar
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1">
                      Movimentar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {selectedTab === "alertas" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-red-600">🚨 Alertas de Estoque</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingAlertas ? (
                <div className="text-center py-4">Carregando alertas...</div>
              ) : alertas && alertas.length > 0 ? (
                <div className="space-y-3">
                  {alertas.map((alerta) => (
                    <div key={alerta.id} className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded">
                      <div>
                        <h4 className="font-medium text-red-800">{alerta.titulo}</h4>
                        <p className="text-sm text-red-600">{alerta.descricao}</p>
                      </div>
                      <Badge variant="outline" className="text-red-600 border-red-300">
                        {alerta.tipo}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <span className="text-4xl">✅</span>
                  <p className="mt-2">Nenhum alerta de estoque no momento</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Item Form Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>Adicionar Novo Item</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nome do Item *
                    </label>
                    <Input
                      value={newItem.nome}
                      onChange={(e) => setNewItem({ ...newItem, nome: e.target.value })}
                      placeholder="Ex: Fertilizante NPK"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Categoria *
                    </label>
                    <select
                      value={newItem.categoria}
                      onChange={(e) => setNewItem({ ...newItem, categoria: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      required
                    >
                      <option value="sementes">Sementes</option>
                      <option value="fertilizantes">Fertilizantes</option>
                      <option value="defensivos">Defensivos</option>
                      <option value="ferramentas">Ferramentas</option>
                      <option value="equipamentos">Equipamentos</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Quantidade *
                    </label>
                    <Input
                      type="number"
                      value={newItem.quantidade}
                      onChange={(e) => setNewItem({ ...newItem, quantidade: Number(e.target.value) })}
                      placeholder="0"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Unidade *
                    </label>
                    <select
                      value={newItem.unidade}
                      onChange={(e) => setNewItem({ ...newItem, unidade: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      required
                    >
                      <option value="kg">Quilograma (kg)</option>
                      <option value="l">Litro (l)</option>
                      <option value="un">Unidade (un)</option>
                      <option value="sc">Saco (sc)</option>
                      <option value="t">Tonelada (t)</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Estoque Mínimo *
                    </label>
                    <Input
                      type="number"
                      value={newItem.estoque_minimo}
                      onChange={(e) => setNewItem({ ...newItem, estoque_minimo: Number(e.target.value) })}
                      placeholder="0"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Preço Unitário (R$)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      value={newItem.preco_unitario}
                      onChange={(e) => setNewItem({ ...newItem, preco_unitario: Number(e.target.value) })}
                      placeholder="0.00"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Fornecedor
                    </label>
                    <Input
                      value={newItem.fornecedor}
                      onChange={(e) => setNewItem({ ...newItem, fornecedor: e.target.value })}
                      placeholder="Nome do fornecedor"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Lote
                    </label>
                    <Input
                      value={newItem.lote}
                      onChange={(e) => setNewItem({ ...newItem, lote: e.target.value })}
                      placeholder="Número do lote"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Data de Validade
                    </label>
                    <Input
                      type="date"
                      value={newItem.data_validade}
                      onChange={(e) => setNewItem({ ...newItem, data_validade: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Localização
                    </label>
                    <Input
                      value={newItem.localizacao}
                      onChange={(e) => setNewItem({ ...newItem, localizacao: e.target.value })}
                      placeholder="Ex: Galpão A, Prateleira 3"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Observações
                  </label>
                  <textarea
                    value={newItem.observacoes}
                    onChange={(e) => setNewItem({ ...newItem, observacoes: e.target.value })}
                    placeholder="Observações adicionais..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    rows={3}
                  />
                </div>
                
                <div className="flex space-x-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddForm(false)}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={createItemMutation.isPending}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {createItemMutation.isPending ? "Salvando..." : "Salvar Item"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
