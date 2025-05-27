"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProfile, useUpdateProfile } from "@/lib/hooks";
import { useAuthStore } from "@/lib/store";
import { isOffline, setOfflineData, getOfflineData } from "@/lib/pwa";

// Configuração de desenvolvimento
const inDevelopment = true;

// Dados simulados do usuário
const usuario = {
  nome: "João Silva",
  email: "joao.silva@fazendacentral.com.br",
  telefone: "+55 (11) 99999-9999",
  cargo: "Proprietário",
  plano: "Premium",
  dataRegistro: "2023-06-15",
  ultimoLogin: "2024-01-16T08:30:00"
};

const fazenda = {
  nome: "Fazenda Central",
  cnpj: "12.345.678/0001-90",
  endereco: "Rodovia BR-163, Km 45",
  cidade: "Sorriso",
  estado: "MT",
  cep: "78890-000",
  areaTotal: 1250,
  coordenadas: "-12.5464, -55.7153"
};

const configuracaoNotificacoes = {
  email: {
    alertasClima: true,
    relatorios: true,
    tarefas: false,
    estoque: true,
    sistema: true
  },
  sms: {
    alertasClima: true,
    relatorios: false,
    tarefas: false,
    estoque: false,
    sistema: false
  },
  push: {
    alertasClima: true,
    relatorios: true,
    tarefas: true,
    estoque: true,
    sistema: true
  }
};

const planos = [
  {
    nome: "Gratuito",
    preco: 0,
    recursos: [
      "Até 3 talhões",
      "Relatórios básicos",
      "Suporte por email",
      "5GB de armazenamento"
    ],
    atual: false
  },
  {
    nome: "Premium",
    preco: 149,
    recursos: [
      "Até 50 talhões",
      "Relatórios avançados",
      "Suporte prioritário",
      "100GB de armazenamento",
      "Integração com APIs",
      "Alertas climáticos"
    ],
    atual: true
  },
  {
    nome: "Enterprise",
    preco: 299,
    recursos: [
      "Talhões ilimitados",
      "Relatórios personalizados",
      "Suporte 24/7",
      "1TB de armazenamento",
      "API completa",
      "Análise avançada",
      "Multi-usuários",
      "Backup automático"
    ],
    atual: false
  }
];

export default function ConfiguracoesPage() {
  const [activeTab, setActiveTab] = useState("perfil");
  const [notificacoes, setNotificacoes] = useState(configuracaoNotificacoes);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    farm_name: "",
    farm_address: "",
    farm_area: 0
  });
  const [loading, setLoading] = useState(false);

  // Hooks para API
  const { data: profileData, isLoading: isProfileLoading, error: profileError } = useProfile();
  const updateProfileMutation = useUpdateProfile();
  const { user } = useAuthStore();

  // Carregar dados do perfil
  useEffect(() => {
    if (profileData?.user) {
      setFormData({
        name: profileData.user.name || "",
        email: profileData.user.email || "",
        phone: profileData.user.phone || "",
        farm_name: profileData.user.farm_name || "",
        farm_address: profileData.user.farm_address || "",
        farm_area: profileData.user.farm_area || 0
      });
    } else if (isOffline()) {
      // Carregar dados offline
      const offlineProfile = getOfflineData('user_profile');
      if (offlineProfile) {
        setFormData(offlineProfile);
      }
    }
  }, [profileData]);

  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      if (isOffline()) {
        // Salvar offline para sincronização posterior
        setOfflineData('pending_profile_update', formData);
        setOfflineData('user_profile', formData);
        alert("Perfil salvo offline. Será sincronizado quando conectado.");
      } else {
        // Salvar via backend
        await updateProfileMutation.mutateAsync(formData);
        alert("Perfil atualizado com sucesso!");
      }
    } catch (error) {
      console.error("Erro ao salvar perfil:", error);
      alert("Erro ao salvar perfil. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleNotificacaoChange = (tipo: string, canal: string, valor: boolean) => {
    setNotificacoes(prev => ({
      ...prev,
      [canal]: {
        ...prev[canal as keyof typeof prev],
        [tipo]: valor
      }
    }));
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
          <p className="text-gray-600">
            Gerencie sua conta, fazenda e preferências do sistema
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("perfil")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "perfil"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            👤 Perfil
          </button>
          <button
            onClick={() => setActiveTab("fazenda")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "fazenda"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🚜 Fazenda
          </button>
          <button
            onClick={() => setActiveTab("notificacoes")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "notificacoes"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🔔 Notificações
          </button>
          <button
            onClick={() => setActiveTab("planos")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "planos"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            💎 Planos
          </button>
          <button
            onClick={() => setActiveTab("seguranca")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "seguranca"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🔒 Segurança
          </button>
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === "perfil" && (
        <div className="space-y-6">
          {/* Informações Pessoais */}
          <Card>
            <CardHeader>
              <CardTitle>Informações Pessoais</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    defaultValue={usuario.nome}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    defaultValue={usuario.email}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Telefone
                  </label>
                  <input
                    type="tel"
                    defaultValue={usuario.telefone}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cargo
                  </label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500">
                    <option value="Proprietário">Proprietário</option>
                    <option value="Gerente">Gerente</option>
                    <option value="Agrônomo">Agrônomo</option>
                    <option value="Operador">Operador</option>
                  </select>
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-gray-200">
                <Button className="bg-green-600 hover:bg-green-700">
                  Salvar Alterações
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Informações da Conta */}
          <Card>
            <CardHeader>
              <CardTitle>Informações da Conta</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b border-gray-200">
                  <div>
                    <span className="text-sm font-medium text-gray-700">Plano Atual</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-green-100 text-green-800">{usuario.plano}</Badge>
                    <Button size="sm" variant="outline">Gerenciar</Button>
                  </div>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-gray-200">
                  <div>
                    <span className="text-sm font-medium text-gray-700">Data de Registro</span>
                  </div>
                  <div>
                    <span className="text-sm text-gray-600">
                      {new Date(usuario.dataRegistro).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <span className="text-sm font-medium text-gray-700">Último Login</span>
                  </div>
                  <div>
                    <span className="text-sm text-gray-600">
                      {new Date(usuario.ultimoLogin).toLocaleString('pt-BR')}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "fazenda" && (
        <div className="space-y-6">
          {/* Informações da Fazenda */}
          <Card>
            <CardHeader>
              <CardTitle>Informações da Fazenda</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome da Fazenda
                  </label>
                  <input
                    type="text"
                    defaultValue={fazenda.nome}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    CNPJ
                  </label>
                  <input
                    type="text"
                    defaultValue={fazenda.cnpj}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Endereço
                  </label>
                  <input
                    type="text"
                    defaultValue={fazenda.endereco}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cidade
                  </label>
                  <input
                    type="text"
                    defaultValue={fazenda.cidade}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Estado
                  </label>
                  <select 
                    defaultValue={fazenda.estado}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="MT">Mato Grosso</option>
                    <option value="MS">Mato Grosso do Sul</option>
                    <option value="GO">Goiás</option>
                    <option value="SP">São Paulo</option>
                    <option value="PR">Paraná</option>
                    <option value="RS">Rio Grande do Sul</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    CEP
                  </label>
                  <input
                    type="text"
                    defaultValue={fazenda.cep}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Área Total (hectares)
                  </label>
                  <input
                    type="number"
                    defaultValue={fazenda.areaTotal}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Coordenadas GPS
                  </label>
                  <input
                    type="text"
                    defaultValue={fazenda.coordenadas}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-gray-200">
                <Button className="bg-green-600 hover:bg-green-700">
                  Salvar Alterações
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Configurações Gerais */}
          <Card>
            <CardHeader>
              <CardTitle>Configurações Gerais</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Fuso Horário
                  </label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500">
                    <option value="America/Cuiaba">América/Cuiabá (UTC-4)</option>
                    <option value="America/Sao_Paulo">América/São_Paulo (UTC-3)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Unidade de Medida
                  </label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500">
                    <option value="metric">Métrico (hectares, kg, °C)</option>
                    <option value="imperial">Imperial (acres, lb, °F)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Idioma
                  </label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500">
                    <option value="pt-BR">Português (Brasil)</option>
                    <option value="en-US">English (US)</option>
                    <option value="es-ES">Español</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "notificacoes" && (
        <div className="space-y-6">
          {/* Configurações de Notificação */}
          <Card>
            <CardHeader>
              <CardTitle>Preferências de Notificação</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-0 font-medium text-gray-700">
                        Tipo de Notificação
                      </th>
                      <th className="text-center py-3 px-4 font-medium text-gray-700">
                        Email
                      </th>
                      <th className="text-center py-3 px-4 font-medium text-gray-700">
                        SMS
                      </th>
                      <th className="text-center py-3 px-4 font-medium text-gray-700">
                        Push
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    <tr>
                      <td className="py-4 px-0">
                        <div>
                          <div className="font-medium text-gray-900">Alertas Climáticos</div>
                          <div className="text-sm text-gray-500">Previsões de tempo adverso</div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.email.alertasClima}
                          onChange={(e) => handleNotificacaoChange('alertasClima', 'email', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.sms.alertasClima}
                          onChange={(e) => handleNotificacaoChange('alertasClima', 'sms', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.push.alertasClima}
                          onChange={(e) => handleNotificacaoChange('alertasClima', 'push', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-4 px-0">
                        <div>
                          <div className="font-medium text-gray-900">Relatórios</div>
                          <div className="text-sm text-gray-500">Relatórios automáticos prontos</div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.email.relatorios}
                          onChange={(e) => handleNotificacaoChange('relatorios', 'email', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.sms.relatorios}
                          onChange={(e) => handleNotificacaoChange('relatorios', 'sms', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.push.relatorios}
                          onChange={(e) => handleNotificacaoChange('relatorios', 'push', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-4 px-0">
                        <div>
                          <div className="font-medium text-gray-900">Tarefas</div>
                          <div className="text-sm text-gray-500">Lembretes de tarefas pendentes</div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.email.tarefas}
                          onChange={(e) => handleNotificacaoChange('tarefas', 'email', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.sms.tarefas}
                          onChange={(e) => handleNotificacaoChange('tarefas', 'sms', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.push.tarefas}
                          onChange={(e) => handleNotificacaoChange('tarefas', 'push', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-4 px-0">
                        <div>
                          <div className="font-medium text-gray-900">Estoque</div>
                          <div className="text-sm text-gray-500">Alertas de estoque baixo</div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.email.estoque}
                          onChange={(e) => handleNotificacaoChange('estoque', 'email', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.sms.estoque}
                          onChange={(e) => handleNotificacaoChange('estoque', 'sms', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.push.estoque}
                          onChange={(e) => handleNotificacaoChange('estoque', 'push', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-4 px-0">
                        <div>
                          <div className="font-medium text-gray-900">Sistema</div>
                          <div className="text-sm text-gray-500">Atualizações e manutenções</div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.email.sistema}
                          onChange={(e) => handleNotificacaoChange('sistema', 'email', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.sms.sistema}
                          onChange={(e) => handleNotificacaoChange('sistema', 'sms', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                      <td className="py-4 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={notificacoes.push.sistema}
                          onChange={(e) => handleNotificacaoChange('sistema', 'push', e.target.checked)}
                          className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-6 pt-6 border-t border-gray-200">
                <Button className="bg-green-600 hover:bg-green-700">
                  Salvar Preferências
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "planos" && (
        <div className="space-y-6">
          {/* Comparação de Planos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {planos.map((plano, index) => (
              <Card key={index} className={`relative ${plano.atual ? 'ring-2 ring-green-500' : ''}`}>
                {plano.atual && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <Badge className="bg-green-500 text-white px-4 py-1">
                      Plano Atual
                    </Badge>
                  </div>
                )}
                <CardHeader className="text-center">
                  <CardTitle className="text-xl">{plano.nome}</CardTitle>
                  <div className="text-3xl font-bold text-green-600">
                    {plano.preco === 0 ? 'Grátis' : `${formatCurrency(plano.preco)}/mês`}
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 mb-6">
                    {plano.recursos.map((recurso, idx) => (
                      <li key={idx} className="flex items-center text-sm">
                        <span className="text-green-500 mr-2">✓</span>
                        {recurso}
                      </li>
                    ))}
                  </ul>
                  <Button 
                    className={`w-full ${
                      plano.atual 
                        ? 'bg-gray-100 text-gray-500 cursor-not-allowed' 
                        : 'bg-green-600 hover:bg-green-700'
                    }`}
                    disabled={plano.atual}
                  >
                    {plano.atual ? 'Plano Atual' : 'Fazer Upgrade'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Histórico de Pagamentos */}
          <Card>
            <CardHeader>
              <CardTitle>Histórico de Pagamentos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium">Plano Premium - Janeiro 2024</div>
                    <div className="text-sm text-gray-600">Pago em 01/01/2024</div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold">{formatCurrency(149)}</span>
                    <Badge className="bg-green-100 text-green-800">Pago</Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium">Plano Premium - Dezembro 2023</div>
                    <div className="text-sm text-gray-600">Pago em 01/12/2023</div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold">{formatCurrency(149)}</span>
                    <Badge className="bg-green-100 text-green-800">Pago</Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium">Plano Premium - Novembro 2023</div>
                    <div className="text-sm text-gray-600">Pago em 01/11/2023</div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold">{formatCurrency(149)}</span>
                    <Badge className="bg-green-100 text-green-800">Pago</Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "seguranca" && (
        <div className="space-y-6">
          {/* Alterar Senha */}
          <Card>
            <CardHeader>
              <CardTitle>Alterar Senha</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Senha Atual
                  </label>
                  <input
                    type="password"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nova Senha
                  </label>
                  <input
                    type="password"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Confirmar Nova Senha
                  </label>
                  <input
                    type="password"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-gray-200">
                <Button className="bg-green-600 hover:bg-green-700">
                  Alterar Senha
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Autenticação de Dois Fatores */}
          <Card>
            <CardHeader>
              <CardTitle>Autenticação de Dois Fatores (2FA)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-medium">Status do 2FA</h4>
                  <p className="text-sm text-gray-600">Adicione uma camada extra de segurança</p>
                </div>
                <Badge className="bg-red-100 text-red-800">Desativado</Badge>
              </div>
              <Button variant="outline">
                Ativar 2FA
              </Button>
            </CardContent>
          </Card>

          {/* Sessões Ativas */}
          <Card>
            <CardHeader>
              <CardTitle>Sessões Ativas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium">Desktop - Windows</div>
                    <div className="text-sm text-gray-600">Chrome - São Paulo, SP</div>
                    <div className="text-sm text-gray-500">Ativo agora</div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-green-100 text-green-800">Atual</Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium">Mobile - Android</div>
                    <div className="text-sm text-gray-600">App AgroNexus - São Paulo, SP</div>
                    <div className="text-sm text-gray-500">2 horas atrás</div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button size="sm" variant="outline">
                      Revogar
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Backup e Exportação */}
          <Card>
            <CardHeader>
              <CardTitle>Backup e Exportação de Dados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Backup Automático</h4>
                    <p className="text-sm text-gray-600">Backup diário dos seus dados</p>
                  </div>
                  <Badge className="bg-green-100 text-green-800">Ativo</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Último Backup</h4>
                    <p className="text-sm text-gray-600">16/01/2024 às 03:00</p>
                  </div>
                  <Button size="sm" variant="outline">
                    Download
                  </Button>
                </div>
                <div className="pt-4 border-t border-gray-200">
                  <Button variant="outline">
                    Exportar Todos os Dados
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
