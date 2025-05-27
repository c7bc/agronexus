"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTalhoes, useCreateTalhao, useDeleteTalhao } from "@/lib/hooks";
import { Talhao } from "@/lib/types";

export default function LavouraPage() {
  const [showAddForm, setShowAddForm] = useState(false);
  const { data: talhoesData, isLoading, error } = useTalhoes();
  const createTalhaoMutation = useCreateTalhao();
  const deleteTalhaoMutation = useDeleteTalhao();

  const talhoes = talhoesData?.data || [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Gestão de Lavoura</h1>
            <p className="text-gray-600">Carregando dados...</p>
          </div>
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
