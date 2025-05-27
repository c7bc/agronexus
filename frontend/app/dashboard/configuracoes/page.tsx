"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProfile, useUpdateProfile } from "@/lib/hooks";
import { withOfflineSupport, getOfflineData, setOfflineData } from "@/lib/electric";

interface NotificationSettings {
  email: boolean;
  sms: boolean;
  push: boolean;
  clima: boolean;
  irrigacao: boolean;
  pragas: boolean;
  estoque: boolean;
}

interface PlanoAssinatura {
  id: string;
  nome: string;
  preco: number;
  recursos: string[];
  ativo: boolean;
}

export default function ConfiguracoesPage() {
  const [activeTab, setActiveTab] = useState("perfil");
  const [isEditing, setIsEditing] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  
  // Profile data
  const { data: profileData, isLoading: isLoadingProfile } = useProfile();
  const updateProfileMutation = useUpdateProfile();
  
  // Form states
  const [profileForm, setProfileForm] = useState({
    nome: "",
    email: "",
    telefone: "",
    empresa: "",
    cargo: "",
    endereco: ""
  });

  const [passwordForm, setPasswordForm] = useState({
    senhaAtual: "",
    novaSenha: "",
    confirmarSenha: ""
  });

  const [notifications, setNotifications] = useState<NotificationSettings>({
    email: true,
    sms: false,
    push: true,
    clima: true,
    irrigacao: true,
    pragas: true,
    estoque: false
  });

  const [planos] = useState<PlanoAssinatura[]>([
    {
      id: "basico",
      nome: "Básico",
      preco: 99,
      recursos: [
        "Gestão de até 3 talhões",
        "Monitoramento climático básico",
        "Controle de estoque simples",
        "Relatórios mensais"
      ],
      ativo: false
    },
    {
      id: "profissional",
      nome: "Profissional",
      preco: 199,
      recursos: [
        "Gestão ilimitada de talhões",
        "Monitoramento climático avançado",
        "Sistema de irrigação inteligente",
        "Alertas em tempo real",
        "Relatórios semanais",
        "Suporte prioritário"
      ],
      ativo: true
    },
    {
      id: "empresarial",
      nome: "Empresarial",
      preco: 399,
      recursos: [
        "Todas as funcionalidades do Profissional",
        "Análise preditiva avançada",
        "Integração com sensores IoT",
        "API personalizada",
        "Suporte 24/7",
        "Consultoria especializada"
      ],
      ativo: false
    }
  ]);

  // Load profile data
  useEffect(() => {
    if (profileData?.user) {
      setProfileForm({
        nome: profileData.user.nome || "",
        email: profileData.user.email || "",
        telefone: profileData.user.telefone || "",
        empresa: profileData.user.empresa || "",
        cargo: profileData.user.cargo || "",
        endereco: profileData.user.endereco || ""
      });
    }
  }, [profileData]);

  // Load offline settings
  useEffect(() => {
    const offlineNotifications = getOfflineData('notifications');
    if (offlineNotifications) {
      setNotifications(offlineNotifications);
    }
  }, []);

  const handleProfileUpdate = async () => {
    try {
      await updateProfileMutation.mutateAsync(profileForm);
      setIsEditing(false);
    } catch (error) {
      console.error('Erro ao atualizar perfil:', error);
    }
  };

  const handlePasswordChange = async () => {
    if (passwordForm.novaSenha !== passwordForm.confirmarSenha) {
      alert("As senhas não coincidem");
      return;
    }

    try {
      // Here you would call a password change service
      await withOfflineSupport(async () => {
        // Simulated password change - replace with actual API call
        console.log("Alterando senha...");
        return { success: true };
      });
      
      setShowChangePassword(false);
      setPasswordForm({ senhaAtual: "", novaSenha: "", confirmarSenha: "" });
      alert("Senha alterada com sucesso!");
    } catch (error) {
      console.error('Erro ao alterar senha:', error);
      alert("Erro ao alterar senha");
    }
  };

  const handleNotificationChange = (key: keyof NotificationSettings) => {
    const updated = { ...notifications, [key]: !notifications[key] };
    setNotifications(updated);
    setOfflineData('notifications', updated);
  };

  const handlePlanChange = (planId: string) => {
    // Here you would implement plan change logic
    console.log(`Alterando para o plano: ${planId}`);
  };

  if (isLoadingProfile) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
            <p className="text-gray-600">Carregando configurações...</p>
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
          <p className="text-gray-600">
            Gerencie suas configurações pessoais e preferências do sistema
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
            onClick={() => setActiveTab("assinatura")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "assinatura"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            💳 Assinatura
          </button>
        </nav>
      </div>

      {/* Perfil Tab */}
      {activeTab === "perfil" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Informações Pessoais</CardTitle>
                <Button
                  onClick={() => setIsEditing(!isEditing)}
                  variant="outline"
                >
                  {isEditing ? "Cancelar" : "Editar"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome Completo
                  </label>
                  <Input
                    value={profileForm.nome}
                    onChange={(e) => setProfileForm({ ...profileForm, nome: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <Input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Telefone
                  </label>
                  <Input
                    value={profileForm.telefone}
                    onChange={(e) => setProfileForm({ ...profileForm, telefone: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Empresa
                  </label>
                  <Input
                    value={profileForm.empresa}
                    onChange={(e) => setProfileForm({ ...profileForm, empresa: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Cargo
                  </label>
                  <Input
                    value={profileForm.cargo}
                    onChange={(e) => setProfileForm({ ...profileForm, cargo: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Endereço
                  </label>
                  <Input
                    value={profileForm.endereco}
                    onChange={(e) => setProfileForm({ ...profileForm, endereco: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
              </div>
              
              {isEditing && (
                <div className="flex space-x-3 pt-4">
                  <Button 
                    onClick={handleProfileUpdate}
                    disabled={updateProfileMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {updateProfileMutation.isPending ? "Salvando..." : "Salvar Alterações"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Alterar Senha */}
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Segurança</CardTitle>
                <Button
                  onClick={() => setShowChangePassword(!showChangePassword)}
                  variant="outline"
                >
                  Alterar Senha
                </Button>
              </div>
            </CardHeader>
            {showChangePassword && (
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Senha Atual
                  </label>
                  <Input
                    type="password"
                    value={passwordForm.senhaAtual}
                    onChange={(e) => setPasswordForm({ ...passwordForm, senhaAtual: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nova Senha
                  </label>
                  <Input
                    type="password"
                    value={passwordForm.novaSenha}
                    onChange={(e) => setPasswordForm({ ...passwordForm, novaSenha: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirmar Nova Senha
                  </label>
                  <Input
                    type="password"
                    value={passwordForm.confirmarSenha}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmarSenha: e.target.value })}
                  />
                </div>
                <Button 
                  onClick={handlePasswordChange}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Alterar Senha
                </Button>
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {/* Notificações Tab */}
      {activeTab === "notificacoes" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Preferências de Notificação</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Canais de Notificação</h4>
                <div className="space-y-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.email}
                      onChange={() => handleNotificationChange('email')}
                      className="mr-3"
                    />
                    <span className="text-sm">Email</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.sms}
                      onChange={() => handleNotificationChange('sms')}
                      className="mr-3"
                    />
                    <span className="text-sm">SMS</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.push}
                      onChange={() => handleNotificationChange('push')}
                      className="mr-3"
                    />
                    <span className="text-sm">Push Notifications</span>
                  </label>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-gray-900 mb-3">Tipos de Alertas</h4>
                <div className="space-y-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.clima}
                      onChange={() => handleNotificationChange('clima')}
                      className="mr-3"
                    />
                    <span className="text-sm">Alertas Climáticos</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.irrigacao}
                      onChange={() => handleNotificationChange('irrigacao')}
                      className="mr-3"
                    />
                    <span className="text-sm">Sistema de Irrigação</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.pragas}
                      onChange={() => handleNotificationChange('pragas')}
                      className="mr-3"
                    />
                    <span className="text-sm">Detecção de Pragas</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={notifications.estoque}
                      onChange={() => handleNotificationChange('estoque')}
                      className="mr-3"
                    />
                    <span className="text-sm">Estoque Baixo</span>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Assinatura Tab */}
      {activeTab === "assinatura" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {planos.map((plano) => (
              <Card key={plano.id} className={`relative ${plano.ativo ? 'ring-2 ring-green-500' : ''}`}>
                {plano.ativo && (
                  <Badge className="absolute top-4 right-4 bg-green-100 text-green-800">
                    Plano Atual
                  </Badge>
                )}
                <CardHeader>
                  <CardTitle className="text-center">
                    {plano.nome}
                  </CardTitle>
                  <div className="text-center">
                    <span className="text-3xl font-bold">R$ {plano.preco}</span>
                    <span className="text-gray-500">/mês</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 mb-6">
                    {plano.recursos.map((recurso, index) => (
                      <li key={index} className="flex items-center text-sm">
                        <span className="text-green-500 mr-2">✓</span>
                        {recurso}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className={`w-full ${
                      plano.ativo
                        ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                        : 'bg-green-600 hover:bg-green-700'
                    }`}
                    onClick={() => !plano.ativo && handlePlanChange(plano.id)}
                    disabled={plano.ativo}
                  >
                    {plano.ativo ? 'Plano Atual' : 'Selecionar Plano'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Histórico de Pagamentos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded">
                  <div>
                    <p className="font-medium">Plano Profissional</p>
                    <p className="text-sm text-gray-500">Dezembro 2024</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">R$ 199,00</p>
                    <Badge className="bg-green-100 text-green-800">Pago</Badge>
                  </div>
                </div>
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded">
                  <div>
                    <p className="font-medium">Plano Profissional</p>
                    <p className="text-sm text-gray-500">Novembro 2024</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">R$ 199,00</p>
                    <Badge className="bg-green-100 text-green-800">Pago</Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}