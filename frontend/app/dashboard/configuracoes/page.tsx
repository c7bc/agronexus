"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";
import { 
  useProfile, 
  useUpdateProfile, 
  useChangePassword,
  useSyncData 
} from "@/lib/hooks";
import { useAuthStore } from "@/lib/store";
import AuthService from "@/lib/services/auth.service";
import type { UpdateProfileRequest, ChangePasswordRequest } from "@/lib/types";

export default function ConfiguracoesPage() {
  const { updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState("perfil");
  const [isLoading, setIsLoading] = useState(false);

  // Profile hook
  const { 
    data: profileData, 
    isLoading: isLoadingProfile, 
    error: profileError,
    refetch: refetchProfile 
  } = useProfile();

  // Mutations
  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const syncMutation = useSyncData();

  // Estados para formulários
  const [profileForm, setProfileForm] = useState<UpdateProfileRequest>({
    name: "",
    phone: "",
    farm_name: "",
    farm_address: "",
    farm_area: 0,
    farm_coordinates: "",
  });

  const [passwordForm, setPasswordForm] = useState<ChangePasswordRequest>({
    current_password: "",
    new_password: "",
  });

  const [confirmPassword, setConfirmPassword] = useState("");

  // Estados para notificações
  const [notificationSettings, setNotificationSettings] = useState({
    email_alertas_clima: true,
    email_relatorios: true,
    email_tarefas: false,
    email_estoque: true,
    email_sistema: true,
    sms_alertas_clima: true,
    sms_relatorios: false,
    sms_tarefas: false,
    sms_estoque: false,
    sms_sistema: false,
    push_alertas_clima: true,
    push_relatorios: true,
    push_tarefas: true,
    push_estoque: true,
    push_sistema: true,
  });

  // Estados para configurações gerais
  const [generalSettings, setGeneralSettings] = useState({
    timezone: "America/Sao_Paulo",
    language: "pt-BR",
    currency: "BRL",
    date_format: "DD/MM/YYYY",
    measurement_unit: "metric",
    auto_sync: true,
    offline_mode: false,
    theme: "light",
    data_sharing: true,
    analytics: true,
  });

  // Carregar dados do perfil quando disponível
  useEffect(() => {
    if (profileData?.user) {
      setProfileForm({
        name: profileData.user.name || "",
        phone: profileData.user.phone || "",
        farm_name: profileData.user.farm_name || "",
        farm_address: profileData.user.farm_address || "",
        farm_area: profileData.user.farm_area || 0,
        farm_coordinates: profileData.user.farm_coordinates || "",
      });
    }

    if (profileData?.configuracao) {
      const config = profileData.configuracao;
      
      // Carregar configurações de notificação
      if (config.preferencias_notificacao) {
        setNotificationSettings({
          email_alertas_clima: config.preferencias_notificacao.email?.alertas_clima ?? true,
          email_relatorios: config.preferencias_notificacao.email?.relatorios ?? true,
          email_tarefas: config.preferencias_notificacao.email?.tarefas ?? false,
          email_estoque: config.preferencias_notificacao.email?.estoque ?? true,
          email_sistema: config.preferencias_notificacao.email?.sistema ?? true,
          sms_alertas_clima: config.preferencias_notificacao.sms?.alertas_clima ?? true,
          sms_relatorios: config.preferencias_notificacao.sms?.relatorios ?? false,
          sms_tarefas: config.preferencias_notificacao.sms?.tarefas ?? false,
          sms_estoque: config.preferencias_notificacao.sms?.estoque ?? false,
          sms_sistema: config.preferencias_notificacao.sms?.sistema ?? false,
          push_alertas_clima: config.preferencias_notificacao.push?.alertas_clima ?? true,
          push_relatorios: config.preferencias_notificacao.push?.relatorios ?? true,
          push_tarefas: config.preferencias_notificacao.push?.tarefas ?? true,
          push_estoque: config.preferencias_notificacao.push?.estoque ?? true,
          push_sistema: config.preferencias_notificacao.push?.sistema ?? true,
        });
      }

      // Carregar configurações gerais
      setGeneralSettings({
        timezone: config.timezone || "America/Sao_Paulo",
        language: config.idioma || "pt-BR",
        currency: config.moeda || "BRL",
        date_format: config.formato_data || "DD/MM/YYYY",
        measurement_unit: config.unidade_medida || "metric",
        auto_sync: config.sincronizacao_automatica ?? true,
        offline_mode: config.modo_offline ?? false,
        theme: config.tema || "light",
        data_sharing: true, // Default value since it's not in the config yet
        analytics: true, // Default value since it's not in the config yet
      });
    }
  }, [profileData]);

  // Handlers para formulários
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!profileForm.name || profileForm.name.trim().length < 2) {
      toast({
        title: "Erro de validação",
        description: "Nome deve ter pelo menos 2 caracteres",
        variant: "destructive",
      });
      return;
    }

    if (profileForm.farm_area && profileForm.farm_area < 0) {
      toast({
        title: "Erro de validação",
        description: "Área da fazenda não pode ser negativa",
        variant: "destructive",
      });
      return;
    }

    try {
      const result = await updateProfileMutation.mutateAsync(profileForm);
      
      // Atualizar store local
      if (result.user) {
        updateUser(result.user);
      }

      toast({
        title: "Perfil atualizado",
        description: "Suas informações foram atualizadas com sucesso",
      });

      // Refetch para garantir dados atualizados
      refetchProfile();
    } catch (error) {
      toast({
        title: "Erro ao atualizar perfil",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!passwordForm.current_password || !passwordForm.new_password) {
      toast({
        title: "Erro de validação",
        description: "Todos os campos de senha são obrigatórios",
        variant: "destructive",
      });
      return;
    }

    if (passwordForm.new_password.length < 8) {
      toast({
        title: "Erro de validação",
        description: "Nova senha deve ter pelo menos 8 caracteres",
        variant: "destructive",
      });
      return;
    }

    if (passwordForm.new_password !== confirmPassword) {
      toast({
        title: "Erro de validação",
        description: "Nova senha e confirmação não coincidem",
        variant: "destructive",
      });
      return;
    }

    try {
      await changePasswordMutation.mutateAsync(passwordForm);
      
      toast({
        title: "Senha alterada",
        description: "Sua senha foi alterada com sucesso",
      });

      // Limpar formulário
      setPasswordForm({ current_password: "", new_password: "" });
      setConfirmPassword("");
    } catch (error) {
      toast({
        title: "Erro ao alterar senha",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    }
  };

  const handleUpdateNotifications = async () => {
    setIsLoading(true);
    
    try {
      const notificationData = {
        preferencias_notificacao: {
          email: {
            alertas_clima: notificationSettings.email_alertas_clima,
            relatorios: notificationSettings.email_relatorios,
            tarefas: notificationSettings.email_tarefas,
            estoque: notificationSettings.email_estoque,
            sistema: notificationSettings.email_sistema,
          },
          sms: {
            alertas_clima: notificationSettings.sms_alertas_clima,
            relatorios: notificationSettings.sms_relatorios,
            tarefas: notificationSettings.sms_tarefas,
            estoque: notificationSettings.sms_estoque,
            sistema: notificationSettings.sms_sistema,
          },
          push: {
            alertas_clima: notificationSettings.push_alertas_clima,
            relatorios: notificationSettings.push_relatorios,
            tarefas: notificationSettings.push_tarefas,
            estoque: notificationSettings.push_estoque,
            sistema: notificationSettings.push_sistema,
          },
        },
      };

      await AuthService.updateNotificationSettings(notificationData);
      
      toast({
        title: "Configurações atualizadas",
        description: "Suas preferências de notificação foram salvas",
      });

      refetchProfile();
    } catch (error) {
      toast({
        title: "Erro ao atualizar configurações",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateGeneralSettings = async () => {
    setIsLoading(true);
    
    try {
      const configData = {
        timezone: generalSettings.timezone,
        idioma: generalSettings.language,
        moeda: generalSettings.currency,
        formato_data: generalSettings.date_format,
        unidade_medida: generalSettings.measurement_unit,
        sincronizacao_automatica: generalSettings.auto_sync,
        modo_offline: generalSettings.offline_mode,
        tema: generalSettings.theme,
      };

      await AuthService.updateGeneralSettings(configData);
      
      toast({
        title: "Configurações atualizadas",
        description: "Suas configurações gerais foram salvas",
      });

      refetchProfile();
    } catch (error) {
      toast({
        title: "Erro ao atualizar configurações",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualSync = async () => {
    try {
      await syncMutation.mutateAsync();
      
      toast({
        title: "Sincronização concluída",
        description: "Dados sincronizados com sucesso",
      });

      refetchProfile();
    } catch (error) {
      toast({
        title: "Erro na sincronização",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    }
  };

  const handleResetSettings = async () => {
    if (!confirm("Tem certeza que deseja restaurar todas as configurações para os valores padrão?")) {
      return;
    }

    setIsLoading(true);
    
    try {
      await AuthService.resetSettings();
      
      toast({
        title: "Configurações resetadas",
        description: "Todas as configurações foram restauradas para os valores padrão",
      });

      refetchProfile();
    } catch (error) {
      toast({
        title: "Erro ao resetar configurações",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpgradePlan = async (planName: string) => {
    try {
      const response = await AuthService.upgradePlan(planName);
      
      if (response.checkout_url) {
        window.open(response.checkout_url, '_blank');
      }
      
      toast({
        title: "Redirecionando para pagamento",
        description: `Você será redirecionado para completar a assinatura do plano ${planName}`,
      });
    } catch (error) {
      toast({
        title: "Erro ao processar upgrade",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    }
  };

  const handleExportData = async () => {
    setIsLoading(true);
    
    try {
      const exportData = await AuthService.exportUserData();
      
      // Criar e baixar arquivo
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { 
        type: 'application/json' 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agronexus_dados_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({
        title: "Dados exportados",
        description: "Seus dados foram exportados com sucesso",
      });
    } catch (error) {
      toast({
        title: "Erro ao exportar dados",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmation = prompt(
      'Para confirmar a exclusão da conta, digite "EXCLUIR" (em maiúsculas):'
    );
    
    if (confirmation !== "EXCLUIR") {
      toast({
        title: "Exclusão cancelada",
        description: "A confirmação não foi digitada corretamente",
      });
      return;
    }

    setIsLoading(true);
    
    try {
      await AuthService.deleteAccount();
      
      toast({
        title: "Conta excluída",
        description: "Sua conta foi excluída com sucesso. Você será redirecionado.",
      });

      // Logout e redirecionamento
      setTimeout(() => {
        AuthService.logout();
      }, 2000);
    } catch (error) {
      toast({
        title: "Erro ao excluir conta",
        description: error instanceof Error ? error.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Loading state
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

  // Error state
  if (profileError) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
            <p className="text-red-600">Erro ao carregar configurações</p>
          </div>
          <Button onClick={() => refetchProfile()} variant="outline">
            🔄 Tentar Novamente
          </Button>
        </div>
        <Card className="border-red-200">
          <CardContent className="p-6">
            <div className="text-center">
              <p className="text-red-600 mb-2">❌ {profileError instanceof Error ? profileError.message : "Não foi possível carregar o perfil."}</p>
              <Button onClick={() => refetchProfile()} variant="outline" size="sm">
                🔄 Recarregar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const tabs = [
    { id: "perfil", label: "Perfil", icon: "👤" },
    { id: "notificacoes", label: "Notificações", icon: "🔔" },
    { id: "geral", label: "Geral", icon: "⚙️" },
    { id: "seguranca", label: "Segurança", icon: "🔒" },
    { id: "planos", label: "Planos & Billing", icon: "💰" },
    { id: "dados", label: "Dados & Privacidade", icon: "🗃️" },
  ];

  const planos = [
    {
      nome: "Gratuito",
      preco: 0,
      periodo: "Para sempre",
      recursos: [
        "Até 3 talhões",
        "Relatórios básicos",
        "Suporte por email",
        "5GB de armazenamento",
        "Dados climáticos básicos"
      ],
      atual: profileData?.user?.plan === "Gratuito" || !profileData?.user?.plan,
      cor: "gray"
    },
    {
      nome: "Premium",
      preco: 29.90,
      periodo: "por mês",
      recursos: [
        "Até 15 talhões",
        "Relatórios avançados",
        "Suporte prioritário",
        "50GB de armazenamento",
        "Alertas em tempo real",
        "Análises de solo",
        "Integração com drones"
      ],
      atual: profileData?.user?.plan === "Premium",
      cor: "blue"
    },
    {
      nome: "Enterprise",
      preco: 99.90,
      periodo: "por mês",
      recursos: [
        "Talhões ilimitados",
        "Relatórios personalizados",
        "Suporte 24/7",
        "Armazenamento ilimitado",
        "API personalizada",
        "Integração com ERPs",
        "Consultoria agronômica",
        "Dashboard executivo"
      ],
      atual: profileData?.user?.plan === "Enterprise",
      cor: "green"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
          <p className="text-gray-600">
            Gerencie suas preferências e configurações da conta
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            {profileData?.user?.plan || "Gratuito"}
          </Badge>
          <Button 
            onClick={handleManualSync}
            disabled={syncMutation.isPending}
            variant="outline"
            size="sm"
          >
            {syncMutation.isPending ? "🔄 Sincronizando..." : "🔄 Sincronizar"}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? "border-green-500 text-green-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <span className="flex items-center space-x-2">
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      
      {/* Tab Perfil */}
      {activeTab === "perfil" && (
        <Card>
          <CardHeader>
            <CardTitle>Informações do Perfil</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateProfile} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Nome Completo *</Label>
                  <Input
                    id="name"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    placeholder="Seu nome completo"
                    required
                    minLength={2}
                  />
                </div>
                
                <div>
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="(11) 99999-9999"
                    type="tel"
                  />
                </div>
                
                <div>
                  <Label htmlFor="farm_name">Nome da Propriedade</Label>
                  <Input
                    id="farm_name"
                    value={profileForm.farm_name}
                    onChange={(e) => setProfileForm({ ...profileForm, farm_name: e.target.value })}
                    placeholder="Nome da sua propriedade"
                  />
                </div>
                
                <div>
                  <Label htmlFor="farm_area">Área Total (hectares)</Label>
                  <Input
                    id="farm_area"
                    type="number"
                    min="0"
                    step="0.01"
                    value={profileForm.farm_area}
                    onChange={(e) => setProfileForm({ ...profileForm, farm_area: Number(e.target.value) })}
                    placeholder="0.00"
                  />
                </div>
                
                <div className="md:col-span-2">
                  <Label htmlFor="farm_address">Endereço da Propriedade</Label>
                  <Textarea
                    id="farm_address"
                    value={profileForm.farm_address}
                    onChange={(e) => setProfileForm({ ...profileForm, farm_address: e.target.value })}
                    placeholder="Endereço completo da propriedade"
                    rows={2}
                  />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="farm_coordinates">Coordenadas GPS (opcional)</Label>
                  <Input
                    id="farm_coordinates"
                    value={profileForm.farm_coordinates}
                    onChange={(e) => setProfileForm({ ...profileForm, farm_coordinates: e.target.value })}
                    placeholder="Ex: -23.5505,-46.6333"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    Formato: latitude,longitude (para dados climáticos mais precisos)
                  </p>
                </div>
              </div>
              
              <div className="flex justify-end space-x-3">
                <Button 
                  type="button"
                  variant="outline"
                  onClick={() => refetchProfile()}
                >
                  Cancelar
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateProfileMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {updateProfileMutation.isPending ? "Salvando..." : "Salvar Alterações"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Tab Notificações */}
      {activeTab === "notificacoes" && (
        <Card>
          <CardHeader>
            <CardTitle>Preferências de Notificação</CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            {/* Email Notifications */}
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900 flex items-center">
                <span className="text-xl mr-2">📧</span>
                Notificações por Email
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Alertas Climáticos</Label>
                    <p className="text-sm text-gray-500">Receber alertas sobre condições meteorológicas</p>
                  </div>
                  <Switch
                    checked={notificationSettings.email_alertas_clima}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, email_alertas_clima: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Relatórios</Label>
                    <p className="text-sm text-gray-500">Relatórios semanais e mensais</p>
                  </div>
                  <Switch
                    checked={notificationSettings.email_relatorios}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, email_relatorios: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Tarefas</Label>
                    <p className="text-sm text-gray-500">Lembrete de tarefas vencidas</p>
                  </div>
                  <Switch
                    checked={notificationSettings.email_tarefas}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, email_tarefas: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Estoque</Label>
                    <p className="text-sm text-gray-500">Alertas de estoque baixo</p>
                  </div>
                  <Switch
                    checked={notificationSettings.email_estoque}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, email_estoque: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Sistema</Label>
                    <p className="text-sm text-gray-500">Atualizações e manutenções</p>
                  </div>
                  <Switch
                    checked={notificationSettings.email_sistema}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, email_sistema: checked }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* SMS Notifications */}
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900 flex items-center">
                <span className="text-xl mr-2">📱</span>
                Notificações por SMS
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Alertas Climáticos</Label>
                    <p className="text-sm text-gray-500">Alertas críticos por SMS</p>
                  </div>
                  <Switch
                    checked={notificationSettings.sms_alertas_clima}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, sms_alertas_clima: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Relatórios</Label>
                    <p className="text-sm text-gray-500">Resumos por SMS</p>
                  </div>
                  <Switch
                    checked={notificationSettings.sms_relatorios}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, sms_relatorios: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Tarefas</Label>
                    <p className="text-sm text-gray-500">Tarefas urgentes por SMS</p>
                  </div>
                  <Switch
                    checked={notificationSettings.sms_tarefas}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, sms_tarefas: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Estoque</Label>
                    <p className="text-sm text-gray-500">Estoque crítico por SMS</p>
                  </div>
                  <Switch
                    checked={notificationSettings.sms_estoque}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, sms_estoque: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Sistema</Label>
                    <p className="text-sm text-gray-500">Alertas de sistema por SMS</p>
                  </div>
                  <Switch
                    checked={notificationSettings.sms_sistema}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, sms_sistema: checked }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Push Notifications */}
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900 flex items-center">
                <span className="text-xl mr-2">🔔</span>
                Notificações Push
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Alertas Climáticos</Label>
                    <p className="text-sm text-gray-500">Notificações instantâneas no app</p>
                  </div>
                  <Switch
                    checked={notificationSettings.push_alertas_clima}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, push_alertas_clima: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Relatórios</Label>
                    <p className="text-sm text-gray-500">Notificação de novos relatórios</p>
                  </div>
                  <Switch
                    checked={notificationSettings.push_relatorios}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, push_relatorios: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Tarefas</Label>
                    <p className="text-sm text-gray-500">Lembretes de tarefas</p>
                  </div>
                  <Switch
                    checked={notificationSettings.push_tarefas}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, push_tarefas: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Estoque</Label>
                    <p className="text-sm text-gray-500">Alertas de estoque no app</p>
                  </div>
                  <Switch
                    checked={notificationSettings.push_estoque}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, push_estoque: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Sistema</Label>
                    <p className="text-sm text-gray-500">Notificações do sistema</p>
                  </div>
                  <Switch
                    checked={notificationSettings.push_sistema}
                    onCheckedChange={(checked) => 
                      setNotificationSettings(prev => ({ ...prev, push_sistema: checked }))
                    }
                  />
                </div>
              </div>
            </div>
            
            <div className="flex justify-end pt-6 border-t">
              <Button 
                onClick={handleUpdateNotifications}
                disabled={isLoading}
                className="bg-green-600 hover:bg-green-700"
              >
                {isLoading ? "Salvando..." : "Salvar Preferências"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab Configurações Gerais */}
      {activeTab === "geral" && (
        <Card>
          <CardHeader>
            <CardTitle>Configurações Gerais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="timezone">Fuso Horário</Label>
                <select
                  id="timezone"
                  value={generalSettings.timezone}
                  onChange={(e) => setGeneralSettings(prev => ({ ...prev, timezone: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="America/Sao_Paulo">Brasília (UTC-3)</option>
                  <option value="America/Manaus">Manaus (UTC-4)</option>
                  <option value="America/Rio_Branco">Rio Branco (UTC-5)</option>
                </select>
              </div>

              <div>
                <Label htmlFor="language">Idioma</Label>
                <select
                  id="language"
                  value={generalSettings.language}
                  onChange={(e) => setGeneralSettings(prev => ({ ...prev, language: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="pt-BR">Português (Brasil)</option>
                  <option value="en-US">English (US)</option>
                  <option value="es-ES">Español</option>
                </select>
              </div>

              <div>
                <Label htmlFor="currency">Moeda</Label>
                <select
                  id="currency"
                  value={generalSettings.currency}
                  onChange={(e) => setGeneralSettings(prev => ({ ...prev, currency: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="BRL">Real (R$)</option>
                  <option value="USD">Dólar ($)</option>
                  <option value="EUR">Euro (€)</option>
                </select>
              </div>

              <div>
                <Label htmlFor="date_format">Formato de Data</Label>
                <select
                  id="date_format"
                  value={generalSettings.date_format}
                  onChange={(e) => setGeneralSettings(prev => ({ ...prev, date_format: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="DD/MM/YYYY">DD/MM/AAAA</option>
                  <option value="MM/DD/YYYY">MM/DD/AAAA</option>
                  <option value="YYYY-MM-DD">AAAA-MM-DD</option>
                </select>
              </div>

              <div>
                <Label htmlFor="measurement_unit">Unidade de Medida</Label>
                <select
                  id="measurement_unit"
                  value={generalSettings.measurement_unit}
                  onChange={(e) => setGeneralSettings(prev => ({ ...prev, measurement_unit: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="metric">Métrico (ha, kg, L)</option>
                  <option value="imperial">Imperial (acre, lb, gal)</option>
                </select>
              </div>

              <div>
                <Label htmlFor="theme">Tema</Label>
                <select
                  id="theme"
                  value={generalSettings.theme}
                  onChange={(e) => setGeneralSettings(prev => ({ ...prev, theme: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="light">Claro</option>
                  <option value="dark">Escuro</option>
                  <option value="auto">Automático</option>
                </select>
              </div>
            </div>

            <div className="space-y-4 pt-6 border-t">
              <h3 className="font-medium text-gray-900">Sincronização e Offline</h3>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label>Sincronização Automática</Label>
                  <p className="text-sm text-gray-500">Sincronizar dados automaticamente quando online</p>
                </div>
                <Switch
                  checked={generalSettings.auto_sync}
                  onCheckedChange={(checked) => 
                    setGeneralSettings(prev => ({ ...prev, auto_sync: checked }))
                  }
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label>Modo Offline Avançado</Label>
                  <p className="text-sm text-gray-500">Permitir operações completas offline</p>
                </div>
                <Switch
                  checked={generalSettings.offline_mode}
                  onCheckedChange={(checked) => 
                    setGeneralSettings(prev => ({ ...prev, offline_mode: checked }))
                  }
                />
              </div>
            </div>
            
            <div className="flex justify-between pt-6 border-t">
              <Button 
                onClick={handleResetSettings}
                variant="outline"
                disabled={isLoading}
              >
                Restaurar Padrões
              </Button>
              <Button 
                onClick={handleUpdateGeneralSettings}
                disabled={isLoading}
                className="bg-green-600 hover:bg-green-700"
              >
                {isLoading ? "Salvando..." : "Salvar Configurações"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab Segurança */}
      {activeTab === "seguranca" && (
        <div className="space-y-6">
          {/* Alterar Senha */}
          <Card>
            <CardHeader>
              <CardTitle>Alterar Senha</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <Label htmlFor="current_password">Senha Atual *</Label>
                  <Input
                    id="current_password"
                    type="password"
                    value={passwordForm.current_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                    placeholder="••••••••"
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="new_password">Nova Senha *</Label>
                  <Input
                    id="new_password"
                    type="password"
                    value={passwordForm.new_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                    placeholder="••••••••"
                    minLength={8}
                    required
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    Mínimo 8 caracteres, incluindo letras, números e símbolos
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="confirm_password">Confirmar Nova Senha *</Label>
                  <Input
                    id="confirm_password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
                
                <div className="flex justify-end space-x-3">
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPasswordForm({ current_password: "", new_password: "" });
                      setConfirmPassword("");
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={changePasswordMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {changePasswordMutation.isPending ? "Alterando..." : "Alterar Senha"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Sessões Ativas */}
          <Card>
            <CardHeader>
              <CardTitle>Sessões Ativas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <span className="text-green-600 text-sm">🖥️</span>
                    </div>
                    <div>
                      <p className="font-medium">Sessão Atual</p>
                      <p className="text-sm text-gray-500">
                        Chrome • {navigator.platform} • IP: ***.***.1.100
                      </p>
                      <p className="text-sm text-gray-500">
                        Último acesso: Agora
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-green-100 text-green-800">Ativa</Badge>
                </div>
                
                <div className="text-center py-4">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      if (confirm("Deseja encerrar todas as outras sessões?")) {
                        AuthService.revokeAllSessions();
                        toast({
                          title: "Sessões encerradas",
                          description: "Todas as outras sessões foram encerradas",
                        });
                      }
                    }}
                  >
                    Encerrar Outras Sessões
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Autenticação em Dois Fatores */}
          <Card>
            <CardHeader>
              <CardTitle>Autenticação em Dois Fatores (2FA)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Status do 2FA</p>
                    <p className="text-sm text-gray-500">
                      {profileData?.user?.two_factor_enabled 
                        ? "Autenticação em dois fatores está ativa" 
                        : "Autenticação em dois fatores está desativada"
                      }
                    </p>
                  </div>
                  <Badge 
                    className={
                      profileData?.user?.two_factor_enabled 
                        ? "bg-green-100 text-green-800" 
                        : "bg-yellow-100 text-yellow-800"
                    }
                  >
                    {profileData?.user?.two_factor_enabled ? "Ativado" : "Desativado"}
                  </Badge>
                </div>
                
                <Button 
                  variant={profileData?.user?.two_factor_enabled ? "outline" : "default"}
                  onClick={() => {
                    // TODO: Implementar ativação/desativação 2FA
                    toast({
                      title: "Em desenvolvimento",
                      description: "Funcionalidade 2FA em desenvolvimento",
                    });
                  }}
                >
                  {profileData?.user?.two_factor_enabled ? "Desativar 2FA" : "Ativar 2FA"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab Planos */}
      {activeTab === "planos" && (
        <div className="space-y-6">
          {/* Plano Atual */}
          <Card>
            <CardHeader>
              <CardTitle>Plano Atual</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold">{profileData?.user?.plan || "Gratuito"}</h3>
                  <p className="text-gray-600">
                    {profileData?.user?.plan_expires_at 
                      ? `Renova em ${new Date(profileData.user.plan_expires_at).toLocaleDateString('pt-BR')}`
                      : "Plano vitalício"
                    }
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-green-600">
                    {profileData?.user?.plan === "Gratuito" || !profileData?.user?.plan 
                      ? "Grátis" 
                      : profileData?.user?.plan === "Premium" 
                        ? "R$ 29,90/mês" 
                        : "R$ 99,90/mês"
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Planos Disponíveis */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {planos.map((plano) => (
              <Card 
                key={plano.nome} 
                className={`relative ${
                  plano.atual 
                    ? 'border-green-500 bg-green-50' 
                    : plano.nome === "Premium" 
                      ? 'border-blue-200 shadow-lg scale-105' 
                      : ''
                }`}
              >
                {plano.atual && (
                  <Badge className="absolute -top-2 -right-2 bg-green-500">
                    Atual
                  </Badge>
                )}
                {plano.nome === "Premium" && !plano.atual && (
                  <Badge className="absolute -top-2 -right-2 bg-blue-500">
                    Recomendado
                  </Badge>
                )}
                
                <CardHeader>
                  <CardTitle className="text-lg">{plano.nome}</CardTitle>
                  <div className="text-2xl font-bold text-green-600">
                    {plano.preco === 0 ? "Grátis" : `R$ ${plano.preco.toFixed(2)}`}
                    <span className="text-sm font-normal text-gray-500">
                      {plano.preco === 0 ? "" : `/${plano.periodo}`}
                    </span>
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
                    <Button 
                      className="w-full bg-green-600 hover:bg-green-700"
                      onClick={() => handleUpgradePlan(plano.nome)}
                    >
                      {plano.preco === 0 ? "Fazer Downgrade" : "Fazer Upgrade"}
                    </Button>
                  )}
                  
                  {plano.atual && plano.preco > 0 && (
                    <Button 
                      variant="outline" 
                      className="w-full"
                      onClick={() => {
                        // TODO: Implementar cancelamento
                        toast({
                          title: "Em desenvolvimento",
                          description: "Cancelamento de plano em desenvolvimento",
                        });
                      }}
                    >
                      Gerenciar Assinatura
                    </Button>
                  )}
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
              <div className="space-y-3">
                {profileData?.user?.payment_history && profileData.user.payment_history.length > 0 ? (
                  profileData.user.payment_history.map((payment: { id: string; amount: number; currency: string; date: string; status: string; plan: string; }, index: number) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">Plano {payment.plan}</p>
                        <p className="text-sm text-gray-500">{payment.date}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">R$ {payment.amount}</p>
                        <Badge className={
                          payment.status === 'paid' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-yellow-100 text-yellow-800'
                        }>
                          {payment.status === 'paid' ? 'Pago' : 'Pendente'}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>Nenhum histórico de pagamento disponível</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab Dados & Privacidade */}
      {activeTab === "dados" && (
        <div className="space-y-6">
          {/* Exportar Dados */}
          <Card>
            <CardHeader>
              <CardTitle>Exportar Dados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-gray-600">
                  Baixe uma cópia de todos os seus dados armazenados no AgroNexus
                </p>
                
                <div className="space-y-2">
                  <p className="text-sm font-medium">Os dados exportados incluem:</p>
                  <ul className="text-sm text-gray-600 list-disc list-inside space-y-1">
                    <li>Informações do perfil</li>
                    <li>Dados de talhões e cultivos</li>
                    <li>Histórico de tarefas</li>
                    <li>Dados de estoque</li>
                    <li>Relatórios gerados</li>
                    <li>Configurações da conta</li>
                  </ul>
                </div>
                
                <Button 
                  onClick={handleExportData}
                  disabled={isLoading}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isLoading ? "Exportando..." : "Exportar Dados"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Importar Dados */}
          <Card>
            <CardHeader>
              <CardTitle>Importar Dados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-gray-600">
                  Importe dados de outros sistemas agrícolas ou de um backup anterior
                </p>
                
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <input
                    type="file"
                    accept=".json,.csv,.xlsx"
                    className="hidden"
                    id="import-file"
                    onChange={() => {
                      // TODO: Implementar importação
                      toast({
                        title: "Em desenvolvimento",
                        description: "Funcionalidade de importação em desenvolvimento",
                      });
                    }}
                  />
                  <label 
                    htmlFor="import-file"
                    className="cursor-pointer"
                  >
                    <div className="space-y-2">
                      <div className="text-4xl">📁</div>
                      <p className="text-lg font-medium">Clique para selecionar arquivo</p>
                      <p className="text-sm text-gray-500">
                        Formatos suportados: JSON, CSV, Excel
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Privacidade */}
          <Card>
            <CardHeader>
              <CardTitle>Configurações de Privacidade</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Compartilhar dados para melhorias</Label>
                    <p className="text-sm text-gray-500">
                      Permitir uso anônimo dos dados para melhorar o sistema
                    </p>
                  </div>
                  <Switch
                    checked={generalSettings.data_sharing}
                    onCheckedChange={(checked) => 
                      setGeneralSettings(prev => ({ ...prev, data_sharing: checked }))
                    }
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Analytics de uso</Label>
                    <p className="text-sm text-gray-500">
                      Coletar dados de uso para melhorar a experiência
                    </p>
                  </div>
                  <Switch
                    checked={generalSettings.analytics}
                    onCheckedChange={(checked) => 
                      setGeneralSettings(prev => ({ ...prev, analytics: checked }))
                    }
                  />
                </div>
                
                <div className="pt-4 border-t">
                  <Button 
                    variant="outline"
                    onClick={() => {
                      // TODO: Abrir modal de política de privacidade
                      window.open('/privacy-policy', '_blank');
                    }}
                  >
                    Ver Política de Privacidade
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Excluir Conta */}
          <Card className="border-red-200">
            <CardHeader>
              <CardTitle className="text-red-600">Zona de Perigo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-red-600">Excluir Conta</h3>
                  <p className="text-sm text-gray-600">
                    Excluir permanentemente sua conta e todos os dados associados. 
                    Esta ação não pode ser desfeita.
                  </p>
                </div>
                
                <div className="bg-red-50 border border-red-200 rounded p-4">
                  <p className="text-sm text-red-800">
                    ⚠️ <strong>Atenção:</strong> Ao excluir sua conta, todos os seus dados serão 
                    permanentemente removidos, incluindo talhões, tarefas, relatórios e histórico.
                  </p>
                </div>
                
                <Button 
                  className="bg-red-600 hover:bg-red-700 text-white"
                  onClick={handleDeleteAccount}
                  disabled={isLoading}
                >
                  {isLoading ? "Excluindo..." : "Excluir Conta Permanentemente"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}