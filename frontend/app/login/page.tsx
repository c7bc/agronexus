"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/utils";
import { useAuthStore } from "@/lib/store";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const router = useRouter();
  const { login, isLoading, isAuthenticated } = useAuthStore();

  const checkAuth = useAuthStore((state) => state.checkAuth);
  useEffect(() => { checkAuth(); }, [checkAuth]);

  // Redirecionar se já autenticado
  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isAuthenticated, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");

    try {
      const success = await login(email, senha);
      if (success) {
        router.replace("/dashboard");
      } else {
        setErro("Email ou senha incorretos");
      }
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Não foi possível entrar.");
      setErro(errorMessage);
    }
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
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Senha
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full"
                />
              </div>

              {erro && (
                <div role="alert" className="text-red-600 text-sm text-center bg-red-50 p-2 rounded">
                  {erro}
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                {isLoading ? "Entrando..." : "Entrar"}
              </Button>
            </form>

            <div className="text-center">
              <Link href="/cadastro" className="text-green-600 hover:text-green-700 text-sm">
                Não tem conta? Cadastre-se aqui
              </Link>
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
