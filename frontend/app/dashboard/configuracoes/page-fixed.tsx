"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/lib/store";
import { setOfflineData } from "@/lib/electric";
import AuthService from "@/lib/services/auth.service";
import type { User, ConfiguracaoUsuario, UpdateProfileRequest } from "@/lib/types";

export default function Configuracoes() {
  const { user, updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState("perfil");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  // Estados para edição de perfil
  const [profileData, setProfileData] = useState<UpdateProfileRequest>({
    name: "",
    phone: "",
    farm_name: "",
    farm_address: "",
    farm_area: 0,
    farm_coordinates: "",
  });

  // Estados para configurações de notificação
  const [notificationSettings, setNotificationSettings] = useState({
    email: {
      alertas_clima: true,
      relatorios: true,
      tarefas: false,
      estoque: true,
      sistema: true
    },
    sms: {
      alertas_clima: true,
      relatorios: false,
      tarefas: false,
      estoque: false,
      sistema: false
    },
    push: {
      alertas_clima: true,
      relatorios: true,
      tarefas: true,
      estoque: true,
      sistema: true
    }
  });

  // Estados para mudança de senha
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });

  // Carregar dados do usuário
  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || "",
        phone: user.phone || "",
        farm_name: user.farm_name || "",
        farm_address: user.farm_address || "",
        farm_area: user.farm_area || 0,
        farm_coordinates: user.farm_coordinates || "",
      });
    }
  }, [user]);

  // Salvar perfil
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const updatedUser = await AuthService.updateProfile(profileData);
      updateUser(updatedUser);
      setSuccess("Perfil atualizado com sucesso!");
      
      // Salvar offline
      setOfflineData('user_profile', updatedUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar perfil");
    } finally {
      setLoading(false);
    }
  };

  // Salvar configurações de notificação
  const handleUpdateNotifications = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const updatedConfig = await AuthService.updateNotificationSettings({
        preferencias_notificacao: notificationSettings
      });
      setSuccess("Configurações de notificação atualizadas!");
      
      // Salvar offline
      setOfflineData('user_config', updatedConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar configurações");
    } finally {
      setLoading(false);
    }
  };

  // Alterar senha
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError("As senhas não coincidem");
      setLoading(false);
      return;
    }

    try {
      await AuthService.changePassword({
        current_password: passwordData.currentPassword,
        new_password: passwordData.newPassword
      });
      setSuccess("Senha alterada com sucesso!");
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao alterar senha");
    } finally {
      setLoading(false);
    }
  };

  // Dados dos planos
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
      atual: user?.plan === "Gratuito"
    },
    {
      nome: "Premium",
      preco: 29.90,
      recursos: [
        "Até 15 talhões",
        "Relatórios avançados",
        "Suporte prioritário",
        "50GB de armazenamento",
        "Alertas em tempo real"
      ],
      atual: user?.plan === "Premium"
    },
    {
      nome: "Enterprise",
      preco: 99.90,
      recursos: [
        "Talhões ilimitados",
        "Relatórios personalizados",
        "Suporte 24/7",
        "Armazenamento ilimitado",
        "API personalizada",
        "Integração com ERPs"
      ],
      atual: user?.plan === "Enterprise"
    }
  ];

  const tabs = [
    { id: "perfil", label: "Perfil", icon: "👤" },
    { id: "notificacoes", label: "Notificações", icon: "🔔" },
    { id: "seguranca", label: "Segurança", icon: "🔒" },
    { id: "planos", label: "Planos", icon: "💰" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>
          <p className="text-gray-600">Gerencie suas preferências e configurações da conta</p>
        </div>
        <Badge variant="outline" className="bg-green-50 text-green-700">
          {user?.plan || "Gratuito"}
        </Badge>
      </div>

      {/* Mensagens de feedback */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
          {success}
        </div>
      )}

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md transition-colors ${
              activeTab === tab.id
                ? "bg-white text-green-600 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <span>{tab.icon}</span>
            <span className="font-medium">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === "perfil" && (
        <Card>
          <CardHeader>
            <CardTitle>Informações do Perfil</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome Completo
                  </label>
                  <Input
                    value={profileData.name}
                    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                    placeholder="Seu nome completo"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Telefone
                  </label>
                  <Input
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    placeholder="(11) 99999-9999"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome da Fazenda
                  </label>
                  <Input
                    value={profileData.farm_name}
                    onChange={(e) => setProfileData({ ...profileData, farm_name: e.target.value })}
                    placeholder="Nome da sua propriedade"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Área Total (hectares)
                  </label>
                  <Input
                    type="number"
                    value={profileData.farm_area}
                    onChange={(e) => setProfileData({ ...profileData, farm_area: Number(e.target.value) })}
                    placeholder="0"
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Endereço da Fazenda
                  </label>
                  <Input
                    value={profileData.farm_address}
                    onChange={(e) => setProfileData({ ...profileData, farm_address: e.target.value })}
                    placeholder="Endereço completo da propriedade"
                  />
                </div>
              </div>
              
              <Button 
                type="submit" 
                disabled={loading}
                className="bg-green-600 hover:bg-green-700"
              >
                {loading ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "notificacoes" && (
        <Card>
          <CardHeader>
            <CardTitle>Preferências de Notificação</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {Object.entries(notificationSettings).map(([canal, configuracoes]) => (
              <div key={canal} className="space-y-4">
                <h3 className="font-medium text-gray-900 capitalize">
                  {canal === "email" ? "📧 Email" : canal === "sms" ? "📱 SMS" : "🔔 Push"}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(configuracoes).map(([tipo, ativo]) => (
                    <div key={tipo} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700 capitalize">
                        {tipo.replace('_', ' ')}
                      </span>
                      <input
                        type="checkbox"
                        checked={ativo}
                        onChange={(e) => {
                          setNotificationSettings(prev => ({
                            ...prev,
                            [canal]: {
                              ...prev[canal as keyof typeof prev],
                              [tipo]: e.target.checked
                            }
                          }));
                        }}
                        className="rounded border-gray-300 text-green-600"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            
            <Button 
              onClick={handleUpdateNotifications}
              disabled={loading}
              className="bg-green-600 hover:bg-green-700"
            >
              {loading ? "Salvando..." : "Salvar Configurações"}
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === "seguranca" && (
        <Card>
          <CardHeader>
            <CardTitle>Alterar Senha</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Senha Atual
                </label>
                <Input
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nova Senha
                </label>
                <Input
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirmar Nova Senha
                </label>
                <Input
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
              
              <Button 
                type="submit" 
                disabled={loading}
                className="bg-green-600 hover:bg-green-700"
              >
                {loading ? "Alterando..." : "Alterar Senha"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "planos" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {planos.map((plano) => (
            <Card key={plano.nome} className={`relative ${plano.atual ? 'border-green-500 bg-green-50' : ''}`}>
              {plano.atual && (
                <Badge className="absolute -top-2 -right-2 bg-green-500">
                  Atual
                </Badge>
              )}
              <CardHeader>
                <CardTitle className="text-lg">{plano.nome}</CardTitle>
                <div className="text-2xl font-bold text-green-600">
                  {plano.preco === 0 ? "Grátis" : `R$ ${plano.preco.toFixed(2)}/mês`}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2">
                  {plano.recursos.map((recurso, index) => (
                    <li key={index} className="flex items-center space-x-2 text-sm">
                      <span className="text-green-500">✓</span>
                      <span>{recurso}</span>
                    </li>
                  ))}
                </ul>
                {!plano.atual && (
                  <Button className="w-full bg-green-600 hover:bg-green-700">
                    Fazer Upgrade
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
