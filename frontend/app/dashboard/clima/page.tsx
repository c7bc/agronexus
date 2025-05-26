"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// Dados simulados
const climaData = {
  atual: {
    temperatura: 24,
    umidade: 65,
    precipitacao: 0,
    vento: 8,
    pressao: 1013,
    indiceUV: 7
  },
  previsao: [
    { dia: "Hoje", temp: "22°/30°", condicao: "☀️", precipitacao: 10 },
    { dia: "Amanhã", temp: "20°/28°", condicao: "⛅", precipitacao: 30 },
    { dia: "Ter", temp: "18°/25°", condicao: "🌧️", precipitacao: 80 },
    { dia: "Qua", temp: "19°/26°", condicao: "⛅", precipitacao: 20 },
    { dia: "Qui", temp: "21°/29°", condicao: "☀️", precipitacao: 5 },
    { dia: "Sex", temp: "23°/31°", condicao: "☀️", precipitacao: 0 },
    { dia: "Sáb", temp: "24°/32°", condicao: "☀️", precipitacao: 5 }
  ]
};

const irrigacaoData = [
  {
    id: 1,
    talhao: "Talhão 001 - Soja",
    status: "Ativo",
    ultimaIrrigacao: "2024-01-15",
    proximaIrrigacao: "2024-01-18",
    volumeAplicado: 25,
    umidadeSolo: 45,
    recomendacao: "Irrigar em 24h"
  },
  {
    id: 2,
    talhao: "Talhão 002 - Milho",
    status: "Programado",
    ultimaIrrigacao: "2024-01-14",
    proximaIrrigacao: "2024-01-17",
    volumeAplicado: 30,
    umidadeSolo: 38,
    recomendacao: "Irrigar urgente"
  },
  {
    id: 3,
    talhao: "Talhão 003 - Feijão",
    status: "Pausado",
    ultimaIrrigacao: "2024-01-13",
    proximaIrrigacao: "2024-01-20",
    volumeAplicado: 20,
    umidadeSolo: 52,
    recomendacao: "Aguardar"
  }
];

const alertasClima = [
  {
    id: 1,
    tipo: "Chuva",
    severidade: "Alta",
    data: "2024-01-17",
    descricao: "Previsão de chuva intensa - 80mm",
    recomendacao: "Suspender pulverizações"
  },
  {
    id: 2,
    tipo: "Geada",
    severidade: "Média",
    data: "2024-01-20",
    descricao: "Risco de geada - temperatura mínima 2°C",
    recomendacao: "Proteger culturas sensíveis"
  },
  {
    id: 3,
    tipo: "Vento",
    severidade: "Baixa",
    data: "2024-01-16",
    descricao: "Ventos fortes - até 45 km/h",
    recomendacao: "Evitar aplicações aéreas"
  }
];

export default function ClimaPage() {
  const [activeTab, setActiveTab] = useState("clima");

  const getSeverityColor = (severidade: string) => {
    switch (severidade) {
      case "Alta": return "bg-red-100 text-red-800";
      case "Média": return "bg-yellow-100 text-yellow-800";
      case "Baixa": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Ativo": return "bg-green-100 text-green-800";
      case "Programado": return "bg-blue-100 text-blue-800";
      case "Pausado": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getUmidadeColor = (umidade: number) => {
    if (umidade < 40) return "text-red-600";
    if (umidade < 50) return "text-yellow-600";
    return "text-green-600";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Clima & Irrigação</h1>
          <p className="text-gray-600">
            Monitore condições climáticas e gerencie sistemas de irrigação
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("clima")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "clima"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🌦️ Monitoramento Climático
          </button>
          <button
            onClick={() => setActiveTab("irrigacao")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "irrigacao"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            💧 Sistema de Irrigação
          </button>
          <button
            onClick={() => setActiveTab("alertas")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "alertas"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            ⚠️ Alertas Climáticos
          </button>
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === "clima" && (
        <div className="space-y-6">
          {/* Condições Atuais */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">🌤️</span>
                  Condições Atuais
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-green-600">
                      {climaData.atual.temperatura}°C
                    </div>
                    <div className="text-sm text-gray-500">Temperatura</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-600">
                      {climaData.atual.umidade}%
                    </div>
                    <div className="text-sm text-gray-500">Umidade</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-gray-600">
                      {climaData.atual.vento} km/h
                    </div>
                    <div className="text-sm text-gray-500">Vento</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-purple-600">
                      {climaData.atual.pressao} hPa
                    </div>
                    <div className="text-sm text-gray-500">Pressão</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-orange-600">
                      {climaData.atual.indiceUV}
                    </div>
                    <div className="text-sm text-gray-500">Índice UV</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-indigo-600">
                      {climaData.atual.precipitacao} mm
                    </div>
                    <div className="text-sm text-gray-500">Precipitação</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Estação Meteorológica</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Status</span>
                    <Badge className="bg-green-100 text-green-800">Online</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Última Leitura</span>
                    <span className="text-sm font-medium">Agora</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Localização</span>
                    <span className="text-sm font-medium">Fazenda Central</span>
                  </div>
                  <Button className="w-full mt-4">
                    Calibrar Sensores
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Previsão do Tempo */}
          <Card>
            <CardHeader>
              <CardTitle>Previsão dos Próximos 7 Dias</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-7 gap-4">
                {climaData.previsao.map((dia, index) => (
                  <div key={index} className="text-center p-3 rounded-lg bg-gray-50">
                    <div className="font-medium text-sm text-gray-900 mb-2">
                      {dia.dia}
                    </div>
                    <div className="text-2xl mb-2">{dia.condicao}</div>
                    <div className="text-sm font-medium text-gray-700 mb-1">
                      {dia.temp}
                    </div>
                    <div className="text-xs text-blue-600">
                      {dia.precipitacao}% chuva
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "irrigacao" && (
        <div className="space-y-6">
          {/* Resumo dos Sistemas */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-md">
                    <span className="text-2xl">💧</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Sistemas Ativos</p>
                    <p className="text-2xl font-bold text-gray-900">1</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-md">
                    <span className="text-2xl">📅</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Programados</p>
                    <p className="text-2xl font-bold text-gray-900">1</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-100 rounded-md">
                    <span className="text-2xl">⏸️</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Pausados</p>
                    <p className="text-2xl font-bold text-gray-900">1</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-100 rounded-md">
                    <span className="text-2xl">🌊</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Volume Hoje</p>
                    <p className="text-2xl font-bold text-gray-900">75L</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Lista de Sistemas de Irrigação */}
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Sistemas de Irrigação</CardTitle>
                <Button className="bg-green-600 hover:bg-green-700">
                  + Novo Sistema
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
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Umidade Solo
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Última Irrigação
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Próxima
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Volume
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Recomendação
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {irrigacaoData.map((sistema) => (
                      <tr key={sistema.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {sistema.talhao}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge className={getStatusColor(sistema.status)}>
                            {sistema.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className={`text-sm font-medium ${getUmidadeColor(sistema.umidadeSolo)}`}>
                            {sistema.umidadeSolo}%
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(sistema.ultimaIrrigacao).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(sistema.proximaIrrigacao).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {sistema.volumeAplicado}L
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {sistema.recomendacao}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex space-x-2">
                            <Button size="sm" variant="outline">
                              ⚙️
                            </Button>
                            <Button size="sm" variant="outline">
                              ▶️
                            </Button>
                            <Button size="sm" variant="outline">
                              ⏸️
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "alertas" && (
        <div className="space-y-6">
          {/* Alertas Ativos */}
          <Card>
            <CardHeader>
              <CardTitle>Alertas Climáticos Ativos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {alertasClima.map((alerta) => (
                  <div
                    key={alerta.id}
                    className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <Badge className={getSeverityColor(alerta.severidade)}>
                            {alerta.severidade}
                          </Badge>
                          <span className="text-sm font-medium text-gray-900">
                            {alerta.tipo}
                          </span>
                          <span className="text-sm text-gray-500">
                            {new Date(alerta.data).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 mb-2">
                          {alerta.descricao}
                        </p>
                        <p className="text-sm text-green-700 bg-green-50 p-2 rounded">
                          <strong>Recomendação:</strong> {alerta.recomendacao}
                        </p>
                      </div>
                      <div className="flex space-x-2 ml-4">
                        <Button size="sm" variant="outline">
                          Detalhes
                        </Button>
                        <Button size="sm" variant="outline">
                          Dispensar
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Configuração de Alertas */}
          <Card>
            <CardHeader>
              <CardTitle>Configuração de Alertas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Alertas de Chuva</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Chuva intensa (&gt;50mm)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Chuva moderada (20-50mm)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" />
                      <span className="text-sm">Chuva leve (&lt;20mm)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Alertas de Temperatura</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Risco de geada (&lt;5°C)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Temperatura alta (&gt;35°C)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" />
                      <span className="text-sm">Variação brusca (&gt;10°C)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Alertas de Vento</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Vento forte (&gt;40 km/h)</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" />
                      <span className="text-sm">Vento moderado (20-40 km/h)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium text-gray-900">Notificações</h4>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Email</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">SMS</span>
                    </label>
                    <label className="flex items-center">
                      <input type="checkbox" className="mr-2" defaultChecked />
                      <span className="text-sm">Push notification</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200">
                <Button className="bg-green-600 hover:bg-green-700">
                  Salvar Configurações
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
