"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Contas de teste para demonstração
const contasTeste = {
  "joao@free.com": {
    senha: "123456",
    plano: "Free",
    nome: "João Silva",
    fazenda: "Fazenda São João",
    tipo: "Pequeno Produtor"
  },
  "maria@premium.com": {
    senha: "123456", 
    plano: "Premium",
    nome: "Maria Santos",
    fazenda: "Fazenda Santa Maria",
    tipo: "Médio Produtor"
  },
  "carlos@enterprise.com": {
    senha: "123456",
    plano: "Enterprise", 
    nome: "Carlos Oliveira",
    fazenda: "Agropecuária Oliveira Ltda",
    tipo: "Grande Produtor"
  }
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarregando(true);
    setErro("");

    // Simular delay de autenticação
    await new Promise(resolve => setTimeout(resolve, 1000));

    const conta = contasTeste[email as keyof typeof contasTeste];
    
    if (conta && conta.senha === senha) {
      // Salvar dados da sessão no localStorage (para demonstração)
      localStorage.setItem("agronexus_user", JSON.stringify({
        email,
        nome: conta.nome,
        fazenda: conta.fazenda,
        plano: conta.plano,
        tipo: conta.tipo,
        loggedIn: true
      }));
      
      router.push("/dashboard");
    } else {
      setErro("Email ou senha incorretos");
    }
    
    setCarregando(false);
  };

  const loginRapido = (email: string) => {
    const conta = contasTeste[email as keyof typeof contasTeste];
    setEmail(email);
    setSenha("123456");
    
    // Auto login
    setTimeout(() => {
      localStorage.setItem("agronexus_user", JSON.stringify({
        email,
        nome: conta.nome,
        fazenda: conta.fazenda,
        plano: conta.plano,
        tipo: conta.tipo,
        loggedIn: true
      }));
      router.push("/dashboard");
    }, 500);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-lime-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo e Título */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center space-x-3">
            <div className="w-12 h-12 bg-gradient-to-r from-green-600 to-lime-600 rounded-xl flex items-center justify-center">
              <span className="text-white text-xl font-bold">🌾</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">AgroNexus</h1>
          </div>
          <p className="text-gray-600">
            Entre na sua conta para acessar o dashboard
          </p>
        </div>

        {/* Formulário de Login */}
        <Card className="border-gray-200 shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl text-center">Fazer Login</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Senha
                </label>
                <Input
                  type="password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full"
                />
              </div>

              {erro && (
                <div className="text-red-600 text-sm text-center bg-red-50 p-2 rounded">
                  {erro}
                </div>
              )}

              <Button
                type="submit"
                disabled={carregando}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                {carregando ? "Entrando..." : "Entrar"}
              </Button>
            </form>

            <div className="text-center">
              <Link href="/cadastro" className="text-green-600 hover:text-green-700 text-sm">
                Não tem conta? Cadastre-se aqui
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Contas de Teste */}
        <Card className="border-green-200 bg-green-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg text-green-800">🧪 Contas de Teste</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-green-700 mb-3">
              Clique em qualquer conta para fazer login instantâneo:
            </p>
            
            <div className="space-y-2">
              <Button
                onClick={() => loginRapido("joao@free.com")}
                variant="outline"
                className="w-full justify-between text-left border-green-200 hover:bg-green-100"
              >
                <div>
                  <div className="font-medium">Plano Free</div>
                  <div className="text-xs text-gray-600">joao@free.com | Pequeno Produtor</div>
                </div>
                <span className="text-green-600">🌱</span>
              </Button>

              <Button
                onClick={() => loginRapido("maria@premium.com")}
                variant="outline"
                className="w-full justify-between text-left border-green-200 hover:bg-green-100"
              >
                <div>
                  <div className="font-medium">Plano Premium</div>
                  <div className="text-xs text-gray-600">maria@premium.com | Médio Produtor</div>
                </div>
                <span className="text-orange-500">⭐</span>
              </Button>

              <Button
                onClick={() => loginRapido("carlos@enterprise.com")}
                variant="outline"
                className="w-full justify-between text-left border-green-200 hover:bg-green-100"
              >
                <div>
                  <div className="font-medium">Plano Enterprise</div>
                  <div className="text-xs text-gray-600">carlos@enterprise.com | Grande Produtor</div>
                </div>
                <span className="text-purple-600">👑</span>
              </Button>
            </div>

            <div className="text-xs text-green-600 mt-3 p-2 bg-green-100 rounded">
              💡 Todas as senhas são: <strong>123456</strong>
            </div>
          </CardContent>
        </Card>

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
