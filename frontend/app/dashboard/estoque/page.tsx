"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const estoqueItens = [
  {
    id: 1,
    nome: "Semente de Soja",
    categoria: "Sementes",
    quantidade: 150,
    unidade: "kg",
    estoqueMinimo: 100,
    preco: 12.50,
    fornecedor: "AgroSementes Ltda",
    validade: "2025-03-15",
    localizacao: "Galpão A - Prateleira 1",
  },
  {
    id: 2,
    nome: "Fertilizante NPK 20-05-20",
    categoria: "Fertilizantes",
    quantidade: 45,
    unidade: "sacos",
    estoqueMinimo: 50,
    preco: 85.00,
    fornecedor: "FertilMax",
    validade: "2026-01-20",
    localizacao: "Galpão B - Setor 2",
  },
  {
    id: 3,
    nome: "Herbicida Glifosato",
    categoria: "Defensivos",
    quantidade: 25,
    unidade: "litros",
    estoqueMinimo: 30,
    preco: 28.90,
    fornecedor: "QuímicaAgro S.A.",
    validade: "2024-12-10",
    localizacao: "Depósito Químicos",
  },
  {
    id: 4,
    nome: "Semente de Milho",
    categoria: "Sementes",
    quantidade: 80,
    unidade: "kg",
    estoqueMinimo: 60,
    preco: 15.75,
    fornecedor: "Sementes Premium",
    validade: "2025-06-30",
    localizacao: "Galpão A - Prateleira 3",
  },
];

const movimentacoes = [
  {
    id: 1,
    item: "Fertilizante NPK 20-05-20",
    tipo: "Saída",
    quantidade: 10,
    data: "2024-05-25",
    responsavel: "João Silva",
    talhao: "Talhão A1",
    observacao: "Aplicação de base",
  },
  {
    id: 2,
    item: "Semente de Soja",
    tipo: "Entrada",
    quantidade: 50,
    data: "2024-05-24",
    responsavel: "Maria Santos",
    talhao: null,
    observacao: "Compra para próximo plantio",
  },
  {
    id: 3,
    item: "Herbicida Glifosato",
    tipo: "Saída",
    quantidade: 5,
    data: "2024-05-23",
    responsavel: "Carlos Oliveira",
    talhao: "Talhão B2",
    observacao: "Controle de ervas daninhas",
  },
];

export default function EstoquePage() {
  const [showNewItem, setShowNewItem] = useState(false);
  const [showMovimentacao, setShowMovimentacao] = useState(false);
  const [selectedTab, setSelectedTab] = useState("estoque");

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

  const alertasEstoque = estoqueItens.filter(item => item.quantidade <= item.estoqueMinimo);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Controle de Estoque</h1>
          <p className="text-gray-600">Gerencie insumos, sementes e defensivos</p>
        </div>
        <div className="flex space-x-3">
          <Button 
            onClick={() => setShowMovimentacao(true)}
            variant="outline"
          >
            + Movimentação
          </Button>
          <Button 
            onClick={() => setShowNewItem(true)}
            className="bg-green-600 hover:bg-green-700"
          >
            + Novo Item
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm p-1 flex space-x-1 w-fit">
        <button
          onClick={() => setSelectedTab("estoque")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            selectedTab === "estoque"
              ? "bg-green-100 text-green-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          📦 Estoque
        </button>
        <button
          onClick={() => setSelectedTab("movimentacoes")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            selectedTab === "movimentacoes"
              ? "bg-green-100 text-green-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          📋 Movimentações
        </button>
        <button
          onClick={() => setSelectedTab("alertas")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            selectedTab === "alertas"
              ? "bg-green-100 text-green-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          ⚠️ Alertas ({alertasEstoque.length})
        </button>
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
              <p className="text-2xl font-bold text-gray-900">{estoqueItens.length}</p>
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
                R$ {estoqueItens.reduce((acc, item) => acc + (item.quantidade * item.preco), 0).toFixed(0)}k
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
              <p className="text-2xl font-bold text-gray-900">{alertasEstoque.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              🔄
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Movimentações Hoje</p>
              <p className="text-2xl font-bold text-gray-900">3</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content Based on Selected Tab */}
      {selectedTab === "estoque" && (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">Inventário</h3>
              <div className="flex space-x-2">
                <Input placeholder="Buscar item..." className="w-64" />
                <select className="border border-gray-300 rounded-md px-3 py-2 text-sm">
                  <option>Todas as categorias</option>
                  <option>Sementes</option>
                  <option>Fertilizantes</option>
                  <option>Defensivos</option>
                </select>
              </div>
            </div>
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
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Valor Unit.
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fornecedor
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
                {estoqueItens.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {item.nome}
                        </div>
                        <div className="text-sm text-gray-500">
                          {item.localizacao}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.categoria}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.quantidade} {item.unidade}
                      <div className="text-xs text-gray-400">
                        Mín: {item.estoqueMinimo} {item.unidade}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(item.quantidade, item.estoqueMinimo)}`}>
                        {getStatusText(item.quantidade, item.estoqueMinimo)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      R$ {item.preco.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.fornecedor}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(item.validade).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button className="text-blue-600 hover:text-blue-900 mr-3">
                        ✏️
                      </button>
                      <button className="text-green-600 hover:text-green-900 mr-3">
                        📥
                      </button>
                      <button className="text-orange-600 hover:text-orange-900">
                        📤
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedTab === "movimentacoes" && (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Histórico de Movimentações</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Item
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Quantidade
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Responsável
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Talhão
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Observação
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {movimentacoes.map((mov) => (
                  <tr key={mov.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(mov.data).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {mov.item}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        mov.tipo === "Entrada" 
                          ? "bg-green-100 text-green-800" 
                          : "bg-red-100 text-red-800"
                      }`}>
                        {mov.tipo === "Entrada" ? "📥 Entrada" : "📤 Saída"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {mov.quantidade}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {mov.responsavel}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {mov.talhao || "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {mov.observacao}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedTab === "alertas" && (
        <div className="space-y-4">
          {alertasEstoque.map((item) => (
            <div key={item.id} className="bg-white rounded-lg shadow-sm p-6 border-l-4 border-orange-500">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="text-lg">⚠️</span>
                    <h3 className="text-lg font-medium text-gray-900">
                      Estoque Baixo: {item.nome}
                    </h3>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(item.quantidade, item.estoqueMinimo)}`}>
                      {getStatusText(item.quantidade, item.estoqueMinimo)}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-2">
                    Restam apenas {item.quantidade} {item.unidade} em estoque. 
                    Mínimo recomendado: {item.estoqueMinimo} {item.unidade}.
                  </p>
                  <p className="text-sm text-gray-400">
                    Localização: {item.localizacao} • Fornecedor: {item.fornecedor}
                  </p>
                </div>
                <div className="flex space-x-2">
                  <Button size="sm" variant="outline">
                    Ver Item
                  </Button>
                  <Button size="sm" className="bg-green-600 hover:bg-green-700">
                    Reabastecer
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add New Item Modal */}
      {showNewItem && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Novo Item de Estoque
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome do Item
                </label>
                <Input placeholder="Ex: Fertilizante NPK 10-10-10" />
              </div>
              <div className="grid grid-cols-2 gap-4">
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
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Unidade
                  </label>
                  <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                    <option>kg</option>
                    <option>litros</option>
                    <option>sacos</option>
                    <option>unidades</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantidade Inicial
                  </label>
                  <Input type="number" placeholder="0" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Estoque Mínimo
                  </label>
                  <Input type="number" placeholder="0" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Preço Unitário (R$)
                  </label>
                  <Input type="number" step="0.01" placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data de Validade
                  </label>
                  <Input type="date" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fornecedor
                </label>
                <Input placeholder="Nome do fornecedor" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Localização
                </label>
                <Input placeholder="Ex: Galpão A - Prateleira 1" />
              </div>
              <div className="flex justify-end space-x-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setShowNewItem(false)}
                >
                  Cancelar
                </Button>
                <Button 
                  type="button"
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => setShowNewItem(false)}
                >
                  Adicionar Item
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Movimentação Modal */}
      {showMovimentacao && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Nova Movimentação
            </h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de Movimentação
                </label>
                <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                  <option>Entrada</option>
                  <option>Saída</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Item
                </label>
                <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                  <option>Selecione o item...</option>
                  {estoqueItens.map(item => (
                    <option key={item.id}>{item.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantidade
                </label>
                <Input type="number" placeholder="0" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Talhão (para saídas)
                </label>
                <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500">
                  <option>Não se aplica</option>
                  <option>Talhão A1</option>
                  <option>Talhão B2</option>
                  <option>Talhão C3</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Observação
                </label>
                <textarea 
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500"
                  rows={2}
                  placeholder="Detalhes da movimentação..."
                />
              </div>
              <div className="flex justify-end space-x-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setShowMovimentacao(false)}
                >
                  Cancelar
                </Button>
                <Button 
                  type="button"
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => setShowMovimentacao(false)}
                >
                  Registrar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
