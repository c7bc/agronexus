"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEstoque, useEstoqueStats, useEstoqueAlertas, useCreateItemEstoque } from "@/lib/hooks";
import { ItemEstoque } from "@/lib/types";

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
  const filteredItens = selectedCategory === "todos" 
    ? estoqueItens 
    : estoqueItens.filter(item => item.categoria === selectedCategory);

  const getStatusColor = (quantidade: number, minimo: number) => {
    if (quantidade <= minimo * 0.5) return "bg-red-100 text-red-800";
    if (quantidade <= minimo) return "bg-yellow-100 text-yellow-800";
    return "bg-green-100 text-green-800";
  };

  const getStatusText = (quantidade: number, minimo: number) => {
    if (quantidade <= minimo * 0.5) return "Crítico";
    if (quantidade <= minimo) return "Baixo";
    return "Normal";
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Controle de Estoque</h1>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-1/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Erro ao carregar estoque</h3>
          <p className="text-red-600 text-sm mt-1">
            Não foi possível carregar os dados do estoque. Tente novamente.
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
          <h1 className="text-2xl font-bold text-gray-900">Controle de Estoque</h1>
          <p className="text-gray-600">Gerencie seus insumos e materiais</p>
        </div>
        <div className="flex space-x-3">
          <Button 
            onClick={() => setShowAddForm(true)}
            className="bg-green-600 hover:bg-green-700"
          >
            + Novo Item
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              📦
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total de Itens</p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats ? '--' : estoqueStats?.total_itens || 0}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              💰
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Valor Total</p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats ? 'R$ --' : `R$ ${estoqueStats?.valor_total_estoque || '0'}`}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              ⚠️
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Estoque Baixo</p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats ? '--' : estoqueStats?.itens_estoque_baixo || 0}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              📅
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Vencendo</p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats ? '--' : estoqueStats?.itens_vencendo || 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {alertas && alertas.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="text-yellow-800 font-medium mb-2">Alertas de Estoque</h3>
          <div className="space-y-2">
            {alertas.slice(0, 3).map((alerta) => (
              <p key={alerta.id} className="text-yellow-700 text-sm">
                • {alerta.item_nome}: {alerta.tipo === 'estoque_baixo' ? 'Estoque baixo' : 'Vencimento próximo'}
              </p>
            ))}
            {alertas.length > 3 && (
              <p className="text-yellow-600 text-sm font-medium">
                +{alertas.length - 3} alertas adicionais
              </p>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedCategory("todos")}
            className={`px-3 py-1 rounded-full text-sm font-medium ${
              selectedCategory === "todos"
                ? "bg-green-100 text-green-800"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Todos
          </button>
          {["Sementes", "Fertilizantes", "Defensivos", "Ferramentas", "Equipamentos"].map((categoria) => (
            <button
              key={categoria}
              onClick={() => setSelectedCategory(categoria)}
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                selectedCategory === categoria
                  ? "bg-green-100 text-green-800"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {categoria}
            </button>
          ))}
        </div>
      </div>

      {/* Estoque Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Itens em Estoque</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Item
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Categoria
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Quantidade
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estoque Mín.
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Validade
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredItens.map((item: ItemEstoque) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{item.nome}</div>
                      <div className="text-sm text-gray-500">{item.fornecedor || 'Fornecedor não informado'}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {item.categoria}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {item.quantidade} {item.unidade}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {item.estoque_minimo} {item.unidade}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(item.quantidade, item.estoque_minimo)}`}>
                      {getStatusText(item.quantidade, item.estoque_minimo)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {item.data_validade ? new Date(item.data_validade).toLocaleDateString("pt-BR") : 'Não informado'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button className="text-green-600 hover:text-green-900 mr-3">
                      Editar
                    </button>
                    <button className="text-blue-600 hover:text-blue-900">
                      Movimentar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New Item Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Novo Item de Estoque
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome do Item
                </label>
                <Input placeholder="Ex: Sementes de Soja" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Categoria
                </label>
                <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                  <option>Selecione...</option>
                  <option>Sementes</option>
                  <option>Fertilizantes</option>
                  <option>Defensivos</option>
                  <option>Ferramentas</option>
                  <option>Equipamentos</option>
                  <option>Outros</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantidade
                  </label>
                  <Input type="number" placeholder="0" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Unidade
                  </label>
                  <Input placeholder="kg, L, sacos..." />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estoque Mínimo
                </label>
                <Input type="number" placeholder="0" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fornecedor
                </label>
                <Input placeholder="Nome do fornecedor" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Data de Validade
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
                  Adicionar Item
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
