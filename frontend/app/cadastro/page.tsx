"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/lib/store";
import { isOffline, setOfflineData } from "@/lib/pwa";
import AuthService from "@/lib/services/auth.service";
import type { RegisterRequest } from "@/lib/types";

// Dados dos planos
const planos = {
  free: {
    nome: "Gratuito",
    preco: 0,
    hectares: 10,
    funcionalidades: [
      "Gestão básica de lavoura",
      "Agenda agrícola simples", 
      "Previsão do tempo",
      "Controle de estoque básico"
    ]
  },
  premium: {
    nome: "Premium", 
    preco: 99,
    hectares: 100,
    funcionalidades: [
      "Todas as funcionalidades Gratuito",
      "Marketplace completo",
      "Relatórios avançados",
      "Irrigação inteligente",
      "Alertas por SMS/Email",
      "Suporte prioritário"
    ]
  },
  enterprise: {
    nome: "Enterprise",
    preco: 299,
    hectares: 1000,
    funcionalidades: [
      "Todas as funcionalidades Premium",
      "API para integrações",
      "Múltiplas fazendas",
      "Gestão de equipes",
      "Relatórios personalizados",
      "Gerente de conta dedicado"
    ]
  }
};

export default function CadastroPage() {
  const [etapa, setEtapa] = useState(1);
  const [planoSelecionado, setPlanoSelecionado] = useState("free");
  const [carregando, setCarregando] = useState(false);
  const router = useRouter();
  const { register, isAuthenticated } = useAuthStore();

  // Redirecionar se já autenticado
  useEffect(() => {
    if (isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isAuthenticated, router]);

  const [dadosPessoais, setDadosPessoais] = useState({
    nome: "",
    email: "",
    telefone: "",
    senha: "",
    confirmarSenha: ""
  });

  const [dadosFazenda, setDadosFazenda] = useState({
    nomeFazenda: "",
    cnpj: "",
    endereco: "",
    cidade: "",
    estado: "",
    cep: "",
    areaTotal: "",
    tipoProducao: "",
    culturasPrincipais: ""
  });

  const handleCadastro = async () => {
    if (dadosPessoais.senha !== dadosPessoais.confirmarSenha) {
      alert("As senhas não coincidem!");
      return;
    }

    setCarregando(true);
    
    try {
      const userData: RegisterRequest = {
        name: dadosPessoais.nome,
        email: dadosPessoais.email,
        password: dadosPessoais.senha,
        phone: dadosPessoais.telefone,
        plan: planos[planoSelecionado as keyof typeof planos].nome as "Gratuito" | "Premium" | "Enterprise",
        farm_name: dadosFazenda.nomeFazenda,
        farm_address: `${dadosFazenda.endereco}, ${dadosFazenda.cidade}, ${dadosFazenda.estado} - ${dadosFazenda.cep}`,
        farm_area: parseFloat(dadosFazenda.areaTotal) || 0,
        farm_coordinates: "",
      };

      if (isOffline()) {
        // Modo offline - salvar para sincronização posterior via ElectricSQL
        setOfflineData('pending_registration', userData);
        
        // Simular login offline
        localStorage.setItem("agronexus_user", JSON.stringify({
          email: dadosPessoais.email,
          nome: dadosPessoais.nome,
          fazenda: dadosFazenda.nomeFazenda,
          plano: planos[planoSelecionado as keyof typeof planos].nome,
          tipo: dadosFazenda.tipoProducao,
          loggedIn: true,
          offline: true
        }));
        
        alert("Sem conexão. Dados salvos para sincronização posterior.");
      } else {
        // Registrar via backend real usando AuthService
        await AuthService.register(userData);
        
        // Usar o store para login após registro
        await register(userData as unknown as Record<string, unknown>);
      }
      
      router.push("/dashboard");
    } catch (error: unknown) {
      console.error("Erro no cadastro:", error);
      const errorMessage = error instanceof Error ? error.message : "Erro ao realizar cadastro. Tente novamente.";
      alert(errorMessage);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-lime-50 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center space-x-3">
            <div className="w-12 h-12 bg-gradient-to-r from-green-600 to-lime-600 rounded-xl flex items-center justify-center">
              <span className="text-white text-xl font-bold">🌾</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">AgroNexus</h1>
          </div>
          <p className="text-gray-600">
            Crie sua conta e comece a gerenciar sua fazenda de forma inteligente
          </p>
        </div>

        {/* Indicador de Etapas */}
        <div className="flex justify-center space-x-4 mb-8">
          <div className={`flex items-center space-x-2 ${etapa >= 1 ? 'text-green-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${etapa >= 1 ? 'bg-green-600 text-white' : 'bg-gray-200'}`}>
              1
            </div>
            <span className="hidden sm:block">Escolher Plano</span>
          </div>
          <div className={`w-16 h-px ${etapa >= 2 ? 'bg-green-600' : 'bg-gray-200'} mt-4`}></div>
          <div className={`flex items-center space-x-2 ${etapa >= 2 ? 'text-green-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${etapa >= 2 ? 'bg-green-600 text-white' : 'bg-gray-200'}`}>
              2
            </div>
            <span className="hidden sm:block">Dados Pessoais</span>
          </div>
          <div className={`w-16 h-px ${etapa >= 3 ? 'bg-green-600' : 'bg-gray-200'} mt-4`}></div>
          <div className={`flex items-center space-x-2 ${etapa >= 3 ? 'text-green-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${etapa >= 3 ? 'bg-green-600 text-white' : 'bg-gray-200'}`}>
              3
            </div>
            <span className="hidden sm:block">Dados da Fazenda</span>
          </div>
        </div>

        {/* Etapa 1: Escolher Plano */}
        {etapa === 1 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-center text-gray-900">
              Escolha seu plano
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {Object.entries(planos).map(([key, plano]) => (
                <Card 
                  key={key}
                  className={`cursor-pointer transition-all duration-200 ${
                    planoSelecionado === key 
                      ? 'border-green-500 shadow-lg scale-105' 
                      : 'border-gray-200 hover:border-green-300'
                  }`}
                  onClick={() => setPlanoSelecionado(key)}
                >
                  <CardHeader className="text-center">
                    <div className="space-y-2">
                      <div className="text-3xl">
                        {key === 'free' && '🌱'}
                        {key === 'premium' && '⭐'}
                        {key === 'enterprise' && '👑'}
                      </div>
                      <CardTitle className="text-xl">{plano.nome}</CardTitle>
                      <div className="text-3xl font-bold text-green-600">
                        {plano.preco === 0 ? 'Grátis' : `R$ ${plano.preco}`}
                        {plano.preco > 0 && <span className="text-sm text-gray-500">/mês</span>}
                      </div>
                      <div className="text-sm text-gray-600">
                        Até {plano.hectares} hectares
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {plano.funcionalidades.map((func, index) => (
                        <li key={index} className="flex items-center text-sm">
                          <span className="text-green-500 mr-2">✓</span>
                          {func}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="text-center">
              <Button 
                onClick={() => setEtapa(2)}
                className="bg-green-600 hover:bg-green-700 text-white px-8 py-2"
              >
                Continuar com {planos[planoSelecionado as keyof typeof planos].nome}
              </Button>
            </div>
          </div>
        )}

        {/* Etapa 2: Dados Pessoais */}
        {etapa === 2 && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle className="text-xl text-center">Dados Pessoais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome Completo *
                  </label>
                  <Input
                    value={dadosPessoais.nome}
                    onChange={(e) => setDadosPessoais({...dadosPessoais, nome: e.target.value})}
                    placeholder="Seu nome completo"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email *
                  </label>
                  <Input
                    type="email"
                    value={dadosPessoais.email}
                    onChange={(e) => setDadosPessoais({...dadosPessoais, email: e.target.value})}
                    placeholder="seu@email.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Telefone *
                </label>
                <Input
                  value={dadosPessoais.telefone}
                  onChange={(e) => setDadosPessoais({...dadosPessoais, telefone: e.target.value})}
                  placeholder="(11) 99999-9999"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Senha *
                  </label>
                  <Input
                    type="password"
                    value={dadosPessoais.senha}
                    onChange={(e) => setDadosPessoais({...dadosPessoais, senha: e.target.value})}
                    placeholder="••••••••"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirmar Senha *
                  </label>
                  <Input
                    type="password"
                    value={dadosPessoais.confirmarSenha}
                    onChange={(e) => setDadosPessoais({...dadosPessoais, confirmarSenha: e.target.value})}
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button 
                  onClick={() => setEtapa(1)}
                  variant="outline"
                >
                  Voltar
                </Button>
                <Button 
                  onClick={() => setEtapa(3)}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  disabled={!dadosPessoais.nome || !dadosPessoais.email || !dadosPessoais.senha}
                >
                  Próximo
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Etapa 3: Dados da Fazenda */}
        {etapa === 3 && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle className="text-xl text-center">Dados da Fazenda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome da Fazenda *
                  </label>
                  <Input
                    value={dadosFazenda.nomeFazenda}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, nomeFazenda: e.target.value})}
                    placeholder="Fazenda São José"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    CNPJ/CPF
                  </label>
                  <Input
                    value={dadosFazenda.cnpj}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, cnpj: e.target.value})}
                    placeholder="00.000.000/0000-00"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Endereço *
                </label>
                <Input
                  value={dadosFazenda.endereco}
                  onChange={(e) => setDadosFazenda({...dadosFazenda, endereco: e.target.value})}
                  placeholder="Rua, número, bairro"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Cidade *
                  </label>
                  <Input
                    value={dadosFazenda.cidade}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, cidade: e.target.value})}
                    placeholder="Sorriso"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Estado *
                  </label>
                  <select 
                    className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md"
                    value={dadosFazenda.estado}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, estado: e.target.value})}
                    required
                  >
                    <option value="">Selecione</option>
                    <option value="MT">Mato Grosso</option>
                    <option value="MS">Mato Grosso do Sul</option>
                    <option value="GO">Goiás</option>
                    <option value="SP">São Paulo</option>
                    <option value="RS">Rio Grande do Sul</option>
                    <option value="PR">Paraná</option>
                    <option value="MG">Minas Gerais</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    CEP
                  </label>
                  <Input
                    value={dadosFazenda.cep}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, cep: e.target.value})}
                    placeholder="00000-000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Área Total (hectares) *
                  </label>
                  <Input
                    type="number"
                    value={dadosFazenda.areaTotal}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, areaTotal: e.target.value})}
                    placeholder="500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tipo de Produção *
                  </label>
                  <select 
                    className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md"
                    value={dadosFazenda.tipoProducao}
                    onChange={(e) => setDadosFazenda({...dadosFazenda, tipoProducao: e.target.value})}
                    required
                  >
                    <option value="">Selecione</option>
                    <option value="Pequeno Produtor">Pequeno Produtor</option>
                    <option value="Médio Produtor">Médio Produtor</option>
                    <option value="Grande Produtor">Grande Produtor</option>
                    <option value="Cooperativa">Cooperativa</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Culturas Principais
                </label>
                <Textarea
                  value={dadosFazenda.culturasPrincipais}
                  onChange={(e) => setDadosFazenda({...dadosFazenda, culturasPrincipais: e.target.value})}
                  placeholder="Soja, milho, algodão..."
                  rows={3}
                />
              </div>

              <div className="flex justify-between pt-4">
                <Button 
                  onClick={() => setEtapa(2)}
                  variant="outline"
                >
                  Voltar
                </Button>
                <Button 
                  onClick={handleCadastro}
                  disabled={carregando || !dadosFazenda.nomeFazenda || !dadosFazenda.endereco}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {carregando ? "Criando conta..." : "Criar Conta"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Link para Login */}
        <div className="text-center">
          <Link href="/login" className="text-green-600 hover:text-green-700 text-sm">
            Já tem conta? Faça login aqui
          </Link>
        </div>

        {/* Link para Home */}
        <div className="text-center">
          <Link href="/" className="text-gray-500 hover:text-gray-700 text-sm">
            ← Voltar para o site
          </Link>
        </div>
      </div>
    </div>
  );
}
