"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// Flag de desenvolvimento
const inDevelopment = true;

// Dados simulados
const categorias = [
  { id: "sementes", nome: "Sementes", icon: "🌱", count: 24 },
  { id: "fertilizantes", nome: "Fertilizantes", icon: "🧪", count: 18 },
  { id: "defensivos", nome: "Defensivos", icon: "🛡️", count: 32 },
  { id: "equipamentos", nome: "Equipamentos", icon: "🚜", count: 15 },
  { id: "ferramentas", nome: "Ferramentas", icon: "🔧", count: 28 },
  { id: "irrigacao", nome: "Irrigação", icon: "💧", count: 12 }
];

const produtos = [
  {
    id: 1,
    nome: "Semente de Soja Premium",
    categoria: "sementes",
    preco: 189.90,
    unidade: "saca 50kg",
    vendedor: "AgroSeeds Brasil",
    rating: 4.8,
    reviews: 156,
    imagem: "🌱",
    descricao: "Sementes de soja de alta qualidade, variedade adaptada ao clima brasileiro",
    disponivel: true,
    frete: "Grátis"
  },
  {
    id: 2,
    nome: "Fertilizante NPK 20-05-20",
    categoria: "fertilizantes",
    preco: 85.50,
    unidade: "saca 50kg",
    vendedor: "FertilMax",
    rating: 4.6,
    reviews: 89,
    imagem: "🧪",
    descricao: "Fertilizante granulado de liberação controlada para máxima produtividade",
    disponivel: true,
    frete: "R$ 25,00"
  },
  {
    id: 3,
    nome: "Herbicida Sistêmico",
    categoria: "defensivos",
    preco: 245.00,
    unidade: "litro",
    vendedor: "DefensaAgro",
    rating: 4.7,
    reviews: 73,
    imagem: "🛡️",
    descricao: "Herbicida de amplo espectro para controle eficaz de plantas daninhas",
    disponivel: true,
    frete: "R$ 15,00"
  },
  {
    id: 4,
    nome: "Trator Compacto 75CV",
    categoria: "equipamentos",
    preco: 125000.00,
    unidade: "unidade",
    vendedor: "TratorCenter",
    rating: 4.9,
    reviews: 24,
    imagem: "🚜",
    descricao: "Trator compacto ideal para propriedades de médio porte",
    disponivel: true,
    frete: "Consultar"
  },
  {
    id: 5,
    nome: "Enxada Rotativa 1.80m",
    categoria: "ferramentas",
    preco: 3250.00,
    unidade: "unidade",
    vendedor: "FerramentasRural",
    rating: 4.5,
    reviews: 41,
    imagem: "🔧",
    descricao: "Enxada rotativa para preparo de solo, largura 1.80m",
    disponivel: false,
    frete: "R$ 150,00"
  },
  {
    id: 6,
    nome: "Sistema Irrigação Gotejamento",
    categoria: "irrigacao",
    preco: 1890.00,
    unidade: "kit 1000m",
    vendedor: "IrrigaTech",
    rating: 4.8,
    reviews: 67,
    imagem: "💧",
    descricao: "Kit completo para irrigação por gotejamento em 1000m lineares",
    disponivel: true,
    frete: "R$ 80,00"
  }
];

const pedidos = [
  {
    id: "PED001",
    data: "2024-01-15",
    status: "Entregue",
    total: 2750.40,
    itens: 3,
    vendedor: "AgroSeeds Brasil"
  },
  {
    id: "PED002",
    data: "2024-01-12",
    status: "Em Trânsito",
    total: 1245.90,
    itens: 2,
    vendedor: "FertilMax"
  },
  {
    id: "PED003",
    data: "2024-01-10",
    status: "Processando",
    total: 890.50,
    itens: 1,
    vendedor: "DefensaAgro"
  }
];

export default function MarketplacePage() {
  const [activeTab, setActiveTab] = useState("produtos");
  const [categoriaFiltro, setCategoriaFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [carrinho, setCarrinho] = useState<{id: number, nome: string, preco: number, quantidade: number}[]>([]);

  // Componente para desenvolvimento
  if (inDevelopment) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-2xl mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2 text-2xl">
              🚧 Marketplace em Desenvolvimento
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-gray-600">
              O marketplace está sendo desenvolvido com integração completa ao backend.
            </p>
            <div className="space-y-2 text-left bg-gray-50 p-4 rounded-lg">
              <h4 className="font-semibold">Funcionalidades em desenvolvimento:</h4>
              <ul className="list-disc list-inside space-y-1 text-sm text-gray-600">
                <li>Integração com fornecedores reais</li>
                <li>Sistema de pagamento seguro</li>
                <li>Rastreamento de pedidos em tempo real</li>
                <li>Avaliações e reviews verificados</li>
                <li>Negociação de preços direto com fornecedores</li>
                <li>Cotação automática de fretes</li>
              </ul>
            </div>
            <Badge variant="secondary" className="mx-auto">
              Versão atual: Demonstração com dados simulados
            </Badge>
          </CardContent>
        </Card>
      </div>
    );
  }

  const produtosFiltrados = produtos.filter(produto => {
    const matchCategoria = categoriaFiltro === "todos" || produto.categoria === categoriaFiltro;
    const matchBusca = busca === "" || produto.nome.toLowerCase().includes(busca.toLowerCase());
    return matchCategoria && matchBusca;
  });

  const adicionarAoCarrinho = (produto: {id: number, nome: string, preco: number}) => {
    setCarrinho([...carrinho, { ...produto, quantidade: 1 }]);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Entregue": return "bg-green-100 text-green-800";
      case "Em Trânsito": return "bg-blue-100 text-blue-800";
      case "Processando": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const formatPreco = (preco: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(preco);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Marketplace AgroNexus</h1>
          <p className="text-gray-600">
            Encontre os melhores produtos e equipamentos para sua fazenda
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
              {carrinho.length}
            </span>
            <Button variant="outline" className="px-3">
              🛒 Carrinho
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("produtos")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "produtos"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🛒 Catálogo de Produtos
          </button>
          <button
            onClick={() => setActiveTab("pedidos")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "pedidos"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            📦 Meus Pedidos
          </button>
          <button
            onClick={() => setActiveTab("favoritos")}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === "favoritos"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            ❤️ Favoritos
          </button>
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === "produtos" && (
        <div className="space-y-6">
          {/* Filtros e Busca */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Buscar produtos..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
            <select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
            >
              <option value="todos">Todas as Categorias</option>
              {categorias.map(categoria => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </select>
          </div>

          {/* Categorias */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {categorias.map((categoria) => (
              <Card
                key={categoria.id}
                className={`cursor-pointer transition-colors ${
                  categoriaFiltro === categoria.id ? "ring-2 ring-green-500" : ""
                }`}
                onClick={() => setCategoriaFiltro(categoria.id)}
              >
                <CardContent className="p-4 text-center">
                  <div className="text-3xl mb-2">{categoria.icon}</div>
                  <div className="font-medium text-sm">{categoria.nome}</div>
                  <div className="text-xs text-gray-500">{categoria.count} produtos</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Grid de Produtos */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {produtosFiltrados.map((produto) => (
              <Card key={produto.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <CardContent className="p-0">
                  {/* Imagem do Produto */}
                  <div className="bg-gray-100 h-48 flex items-center justify-center text-6xl">
                    {produto.imagem}
                  </div>
                  
                  {/* Informações do Produto */}
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="text-xs">
                        {categorias.find(c => c.id === produto.categoria)?.nome}
                      </Badge>
                      {!produto.disponivel && (
                        <Badge className="bg-red-100 text-red-800 text-xs">
                          Indisponível
                        </Badge>
                      )}
                    </div>
                    
                    <h3 className="font-semibold text-lg mb-2">{produto.nome}</h3>
                    <p className="text-gray-600 text-sm mb-3">{produto.descricao}</p>
                    
                    <div className="flex items-center mb-2">
                      <div className="flex items-center">
                        <span className="text-yellow-400">★</span>
                        <span className="text-sm ml-1">{produto.rating}</span>
                        <span className="text-gray-500 text-sm ml-1">({produto.reviews})</span>
                      </div>
                    </div>
                    
                    <div className="text-sm text-gray-600 mb-2">
                      Vendido por: <span className="font-medium">{produto.vendedor}</span>
                    </div>
                    
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="text-2xl font-bold text-green-600">
                          {formatPreco(produto.preco)}
                        </div>
                        <div className="text-sm text-gray-500">por {produto.unidade}</div>
                      </div>
                      <div className="text-sm text-gray-600">
                        Frete: {produto.frete}
                      </div>
                    </div>
                    
                    <div className="flex space-x-2">
                      <Button 
                        className="flex-1 bg-green-600 hover:bg-green-700"
                        disabled={!produto.disponivel}
                        onClick={() => adicionarAoCarrinho(produto)}
                      >
                        🛒 Adicionar
                      </Button>
                      <Button variant="outline" size="sm">
                        ❤️
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === "pedidos" && (
        <div className="space-y-6">
          {/* Resumo dos Pedidos */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-md">
                    <span className="text-2xl">✅</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Entregues</p>
                    <p className="text-2xl font-bold text-gray-900">1</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-md">
                    <span className="text-2xl">🚚</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Em Trânsito</p>
                    <p className="text-2xl font-bold text-gray-900">1</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-100 rounded-md">
                    <span className="text-2xl">⏳</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Processando</p>
                    <p className="text-2xl font-bold text-gray-900">1</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-100 rounded-md">
                    <span className="text-2xl">💰</span>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Gasto</p>
                    <p className="text-2xl font-bold text-gray-900">R$ 4,9K</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Lista de Pedidos */}
          <Card>
            <CardHeader>
              <CardTitle>Histórico de Pedidos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pedidos.map((pedido) => (
                  <div
                    key={pedido.id}
                    className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-4">
                        <div>
                          <div className="font-medium text-gray-900">
                            Pedido #{pedido.id}
                          </div>
                          <div className="text-sm text-gray-500">
                            {new Date(pedido.data).toLocaleDateString('pt-BR')}
                          </div>
                        </div>
                        <Badge className={getStatusColor(pedido.status)}>
                          {pedido.status}
                        </Badge>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg text-gray-900">
                          {formatPreco(pedido.total)}
                        </div>
                        <div className="text-sm text-gray-500">
                          {pedido.itens} item(s)
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        Vendedor: <span className="font-medium">{pedido.vendedor}</span>
                      </div>
                      <div className="flex space-x-2">
                        <Button size="sm" variant="outline">
                          Ver Detalhes
                        </Button>
                        <Button size="sm" variant="outline">
                          Rastrear
                        </Button>
                        {pedido.status === "Entregue" && (
                          <Button size="sm" variant="outline">
                            Avaliar
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "favoritos" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Produtos Favoritos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12">
                <div className="text-6xl mb-4">❤️</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Nenhum produto favoritado ainda
                </h3>
                <p className="text-gray-600 mb-6">
                  Adicione produtos aos favoritos para acessá-los rapidamente
                </p>
                <Button 
                  onClick={() => setActiveTab("produtos")}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Explorar Produtos
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
