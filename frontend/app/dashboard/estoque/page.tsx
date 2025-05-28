"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { 
  useEstoque, 
  useEstoqueStats, 
  useEstoqueAlertas, 
  useCreateItemEstoque,
  useUpdateItemEstoque,
  useDeleteItemEstoque,
  useCreateMovimentacaoEstoque 
} from "@/lib/hooks";
import { ItemEstoque } from "@/lib/types";
import { CreateItemEstoqueRequest } from "@/lib/services/estoque.service";

const categorias = [
  { id: "todos", nome: "Todos", icon: "📦" },
  { id: "Sementes", nome: "Sementes", icon: "🌱" },
  { id: "Fertilizantes", nome: "Fertilizantes", icon: "🧪" },
  { id: "Defensivos", nome: "Defensivos", icon: "🛡️" },
  { id: "Ferramentas", nome: "Ferramentas", icon: "🔧" },
  { id: "Equipamentos", nome: "Equipamentos", icon: "🚜" },
  { id: "Combustíveis", nome: "Combustíveis", icon: "⛽" },
];

export default function EstoquePage() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showMovimentForm, setShowMovimentForm] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("todos");
  const [selectedTab, setSelectedTab] = useState("estoque");
  const [selectedItem, setSelectedItem] = useState<ItemEstoque | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Hooks
  const { data: estoqueData, isLoading, error, refetch } = useEstoque({
    categoria: selectedCategory === "todos" ? undefined : selectedCategory,
    search: searchTerm || undefined,
    page: 1,
    limit: 50
  });
  
  const { data: estoqueStats, isLoading: loadingStats } = useEstoqueStats();
  const { data: alertas, isLoading: loadingAlertas } = useEstoqueAlertas();
  
  // Mutations
  const createItemMutation = useCreateItemEstoque();
  const updateItemMutation = useUpdateItemEstoque();
  const deleteItemMutation = useDeleteItemEstoque();
  const createMovimentacaoMutation = useCreateMovimentacaoEstoque();

  const estoqueItens = estoqueData?.data || [];
  
  // Filter items by search term
  const filteredItems = estoqueItens.filter(item =>
    item.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.categoria.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (item.fornecedor && item.fornecedor.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Form states
  const [newItem, setNewItem] = useState<CreateItemEstoqueRequest>({
    nome: "",
    categoria: "Sementes",
    subcategoria: "",
    quantidade: 0,
    unidade: "kg",
    estoque_minimo: 0,
    preco_unitario: 0,
    fornecedor: "",
    lote: "",
    data_validade: "",
    localizacao: "",
    observacoes: "",
    status: "Disponível",
  });

  const [editItem, setEditItem] = useState<Partial<ItemEstoque>>({});

  const [movimentacao, setMovimentacao] = useState({
    tipo: "Entrada" as "Entrada" | "Saída",
    quantidade: 0,
    preco_unitario: 0,
    responsavel: "",
    observacao: "",
    numero_documento: "",
  });

  // Handlers
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newItem.nome.trim()) {
      toast({
        title: "Erro",
        description: "Nome do item é obrigatório",
        variant: "destructive",
      });
      return;
    }

    if (newItem.quantidade < 0) {
      toast({
        title: "Erro",
        description: "Quantidade não pode ser negativa",
        variant: "destructive",
      });
      return;
    }

    try {
      await createItemMutation.mutateAsync(newItem);
      
      toast({
        title: "Sucesso",
        description: "Item adicionado com sucesso",
      });
      
      setShowAddForm(false);
      resetNewItemForm();
      refetch();
    } catch (error: unknown) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao adicionar item",
        variant: "destructive",
      });
    }
  };

  const handleEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedItem) return;

    try {
      await updateItemMutation.mutateAsync({
        id: selectedItem.id,
        data: editItem
      });
      
      toast({
        title: "Sucesso",
        description: "Item atualizado com sucesso",
      });
      
      setShowEditForm(false);
      setSelectedItem(null);
      setEditItem({});
      refetch();
    } catch (error: unknown) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao atualizar item",
        variant: "destructive",
      });
    }
  };

  const handleDeleteItem = async (item: ItemEstoque) => {
    if (!confirm(`Tem certeza que deseja excluir "${item.nome}"?`)) {
      return;
    }

    try {
      await deleteItemMutation.mutateAsync(item.id);
      
      toast({
        title: "Sucesso",
        description: "Item excluído com sucesso",
      });
      
      refetch();
    } catch (error: unknown) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao excluir item",
        variant: "destructive",
      });
    }
  };

  const handleMovimentacao = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedItem) return;

    if (movimentacao.quantidade <= 0) {
      toast({
        title: "Erro",
        description: "Quantidade deve ser maior que zero",
        variant: "destructive",
      });
      return;
    }

    if (movimentacao.tipo === "Saída" && movimentacao.quantidade > (selectedItem.quantidade || 0)) {
      toast({
        title: "Erro",
        description: "Quantidade de saída maior que disponível em estoque",
        variant: "destructive",
      });
      return;
    }

    try {
      await createMovimentacaoMutation.mutateAsync({
        item_estoque_id: selectedItem.id,
        tipo: movimentacao.tipo,
        quantidade: movimentacao.quantidade,
        preco_unitario: movimentacao.preco_unitario,
        data_movimentacao: new Date().toISOString(),
        responsavel: movimentacao.responsavel || "Sistema",
        observacao: movimentacao.observacao,
        numero_documento: movimentacao.numero_documento,
      });
      
      toast({
        title: "Sucesso",
        description: `${movimentacao.tipo} registrada com sucesso`,
      });
      
      setShowMovimentForm(false);
      setSelectedItem(null);
      resetMovimentacaoForm();
      refetch();
    } catch (error: unknown) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao registrar movimentação",
        variant: "destructive",
      });
    }
  };

  const resetNewItemForm = () => {
    setNewItem({
      nome: "",
      categoria: "Sementes",
      subcategoria: "",
      quantidade: 0,
      unidade: "kg",
      estoque_minimo: 0,
      preco_unitario: 0,
      fornecedor: "",
      lote: "",
      data_validade: "",
      localizacao: "",
      observacoes: "",
      status: "Disponível",
    });
  };

  const resetMovimentacaoForm = () => {
    setMovimentacao({
      tipo: "Entrada",
      quantidade: 0,
      preco_unitario: 0,
      responsavel: "",
      observacao: "",
      numero_documento: "",
    });
  };

  const openEditForm = (item: ItemEstoque) => {
    setSelectedItem(item);
    setEditItem({
      nome: item.nome,
      categoria: item.categoria,
      subcategoria: item.subcategoria,
      quantidade: item.quantidade,
      unidade: item.unidade,
      estoque_minimo: item.estoque_minimo,
      preco_unitario: item.preco_unitario,
      fornecedor: item.fornecedor,
      lote: item.lote,
      data_validade: item.data_validade ? new Date(item.data_validade).toISOString().split('T')[0] : "",
      localizacao: item.localizacao,
      observacoes: item.observacoes,
      status: item.status,
    });
    setShowEditForm(true);
  };

  const openMovimentForm = (item: ItemEstoque) => {
    setSelectedItem(item);
    setMovimentacao({
      tipo: "Entrada",
      quantidade: 0,
      preco_unitario: item.preco_unitario || 0,
      responsavel: "",
      observacao: "",
      numero_documento: "",
    });
    setShowMovimentForm(true);
  };

  const getStatusColor = (quantidade: number, estoqueMinimo: number) => {
    if (quantidade === 0) return "bg-red-500";
    if (quantidade <= estoqueMinimo) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getStatusText = (quantidade: number, estoqueMinimo: number) => {
    if (quantidade === 0) return "Esgotado";
    if (quantidade <= estoqueMinimo) return "Baixo";
    return "Normal";
  };

  const getVencimentoStatus = (dataValidade: string | undefined) => {
    if (!dataValidade) return null;
    
    const hoje = new Date();
    const vencimento = new Date(dataValidade);
    const diasRestantes = Math.ceil((vencimento.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diasRestantes < 0) return { text: "Vencido", color: "bg-red-500" };
    if (diasRestantes <= 7) return { text: `${diasRestantes}d`, color: "bg-red-400" };
    if (diasRestantes <= 30) return { text: `${diasRestantes}d`, color: "bg-yellow-400" };
    
    return null;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-64 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          <h3 className="font-medium">Erro ao carregar estoque</h3>
          <p className="text-sm mt-1">
            {error instanceof Error ? error.message : "Erro desconhecido ao carregar dados"}
          </p>
          <Button 
            onClick={() => refetch()} 
            variant="outline" 
            size="sm" 
            className="mt-2"
          >
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estoque</h1>
          <p className="text-gray-600">Gerencie seus insumos e equipamentos</p>
        </div>
        <Button
          onClick={() => setShowAddForm(true)}
          className="bg-green-600 hover:bg-green-700"
        >
          + Adicionar Item
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => setSelectedTab("estoque")}
          className={`flex-1 py-2 px-4 rounded-md transition-colors ${
            selectedTab === "estoque"
              ? "bg-white text-green-600 shadow-sm"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          📦 Estoque
        </button>
        <button
          onClick={() => setSelectedTab("alertas")}
          className={`flex-1 py-2 px-4 rounded-md transition-colors ${
            selectedTab === "alertas"
              ? "bg-white text-red-600 shadow-sm"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          🚨 Alertas {alertas && alertas.length > 0 && `(${alertas.length})`}
        </button>
      </div>

      {selectedTab === "estoque" && (
        <>
          {/* Stats Cards */}
          {!loadingStats && estoqueStats && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total de Itens</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {estoqueStats.total_itens || 0}
                      </p>
                    </div>
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <span className="text-blue-600 text-xl">📦</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Valor Total</p>
                      <p className="text-2xl font-bold text-gray-900">
                        R$ {parseFloat(estoqueStats.valor_total_estoque || "0").toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </p>
                    </div>
                    <div className="p-2 bg-green-100 rounded-lg">
                      <span className="text-green-600 text-xl">💰</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Estoque Baixo</p>
                      <p className="text-2xl font-bold text-yellow-600">
                        {estoqueStats.itens_estoque_baixo || 0}
                      </p>
                    </div>
                    <div className="p-2 bg-yellow-100 rounded-lg">
                      <span className="text-yellow-600 text-xl">⚠️</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Vencendo</p>
                      <p className="text-2xl font-bold text-red-600">
                        {estoqueStats.itens_vencendo || 0}
                      </p>
                    </div>
                    <div className="p-2 bg-red-100 rounded-lg">
                      <span className="text-red-600 text-xl">📅</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Search and Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Buscar por nome, categoria ou fornecedor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {categorias.map((categoria) => (
                <Button
                  key={categoria.id}
                  variant={selectedCategory === categoria.id ? "default" : "outline"}
                  onClick={() => setSelectedCategory(categoria.id)}
                  className="flex items-center space-x-2"
                  size="sm"
                >
                  <span>{categoria.icon}</span>
                  <span>{categoria.nome}</span>
                </Button>
              ))}
            </div>
          </div>

          {/* Items Grid */}
          {filteredItems.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <div className="text-6xl mb-4">📦</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {searchTerm || selectedCategory !== "todos" 
                    ? "Nenhum item encontrado" 
                    : "Nenhum item no estoque"
                  }
                </h3>
                <p className="text-gray-600 mb-4">
                  {searchTerm || selectedCategory !== "todos"
                    ? "Tente ajustar os filtros de busca"
                    : "Comece adicionando seu primeiro item ao estoque"
                  }
                </p>
                {!searchTerm && selectedCategory === "todos" && (
                  <Button 
                    onClick={() => setShowAddForm(true)}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    Adicionar Primeiro Item
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const statusAlerta = getVencimentoStatus(item.data_validade);
                
                return (
                  <Card key={item.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg line-clamp-2">{item.nome}</CardTitle>
                        <div className="flex gap-1">
                          <Badge 
                            className={`${getStatusColor(item.quantidade || 0, item.estoque_minimo || 0)} text-white`}
                          >
                            {getStatusText(item.quantidade || 0, item.estoque_minimo || 0)}
                          </Badge>
                          {statusAlerta && (
                            <Badge className={`${statusAlerta.color} text-white`}>
                              {statusAlerta.text}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Quantidade:</span>
                        <span className="font-medium">
                          {(item.quantidade || 0).toLocaleString('pt-BR')} {item.unidade}
                        </span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Estoque Mín:</span>
                        <span className="text-sm">
                          {(item.estoque_minimo || 0).toLocaleString('pt-BR')} {item.unidade}
                        </span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Categoria:</span>
                        <Badge variant="outline">{item.categoria}</Badge>
                      </div>
                      
                      {item.preco_unitario && item.preco_unitario > 0 && (
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Preço Unit:</span>
                          <span className="font-medium">
                            R$ {item.preco_unitario.toLocaleString('pt-BR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}
                          </span>
                        </div>
                      )}
                      
                      {item.fornecedor && (
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Fornecedor:</span>
                          <span className="text-sm truncate max-w-32" title={item.fornecedor}>
                            {item.fornecedor}
                          </span>
                        </div>
                      )}
                      
                      {item.localizacao && (
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Local:</span>
                          <span className="text-sm truncate max-w-32" title={item.localizacao}>
                            {item.localizacao}
                          </span>
                        </div>
                      )}

                      {item.data_validade && (
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Validade:</span>
                          <span className="text-sm">
                            {new Date(item.data_validade).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                      )}
                      
                      <div className="flex space-x-2 pt-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="flex-1"
                          onClick={() => openEditForm(item)}
                        >
                          ✏️ Editar
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="flex-1"
                          onClick={() => openMovimentForm(item)}
                        >
                          📊 Movimentar
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="text-red-600 hover:text-red-700"
                          onClick={() => handleDeleteItem(item)}
                        >
                          🗑️
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {selectedTab === "alertas" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-red-600 flex items-center gap-2">
                🚨 Alertas de Estoque
                {alertas && alertas.length > 0 && (
                  <Badge variant="destructive">{alertas.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingAlertas ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto"></div>
                  <p className="mt-2 text-gray-600">Carregando alertas...</p>
                </div>
              ) : alertas && alertas.length > 0 ? (
                <div className="space-y-3">
                  {alertas.map((alerta) => {
                    const getSeverityColor = (severidade: string) => {
                      switch (severidade) {
                        case 'critica': return 'bg-red-100 border-red-300 text-red-800';
                        case 'alta': return 'bg-orange-100 border-orange-300 text-orange-800';
                        case 'media': return 'bg-yellow-100 border-yellow-300 text-yellow-800';
                        default: return 'bg-blue-100 border-blue-300 text-blue-800';
                      }
                    };

                    const getSeverityIcon = (severidade: string) => {
                      switch (severidade) {
                        case 'critica': return '🔴';
                        case 'alta': return '🟠';
                        case 'media': return '🟡';
                        default: return '🔵';
                      }
                    };

                    const getTipoText = (tipo: string) => {
                      switch (tipo) {
                        case 'estoque_baixo': return 'Estoque Baixo';
                        case 'vencimento_proximo': return 'Vencimento Próximo';
                        case 'vencido': return 'Produto Vencido';
                        case 'sem_movimentacao': return 'Sem Movimentação';
                        default: return tipo;
                      }
                    };

                    return (
                      <div 
                        key={alerta.id} 
                        className={`p-4 rounded-lg border ${getSeverityColor(alerta.severidade)}`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-lg">{getSeverityIcon(alerta.severidade)}</span>
                              <h4 className="font-medium">{alerta.item_nome}</h4>
                              <Badge variant="outline" className="text-xs">
                                {alerta.categoria}
                              </Badge>
                            </div>
                            
                            <div className="space-y-1 text-sm">
                              <p>
                                <span className="font-medium">Tipo:</span> {getTipoText(alerta.tipo)}
                              </p>
                              
                              <p>
                                <span className="font-medium">Quantidade atual:</span> {alerta.quantidade_atual}
                              </p>
                              
                              {alerta.estoque_minimo && (
                                <p>
                                  <span className="font-medium">Estoque mínimo:</span> {alerta.estoque_minimo}
                                </p>
                              )}
                              
                              {alerta.data_validade && (
                                <p>
                                  <span className="font-medium">Data de validade:</span>{" "}
                                  {new Date(alerta.data_validade).toLocaleDateString('pt-BR')}
                                </p>
                              )}
                              
                              {alerta.dias_vencimento !== undefined && (
                                <p>
                                  <span className="font-medium">
                                    {alerta.dias_vencimento < 0 ? 'Vencido há' : 'Vence em'}:
                                  </span>{" "}
                                  {Math.abs(alerta.dias_vencimento)} dias
                                </p>
                              )}
                              
                              {alerta.localizacao && (
                                <p>
                                  <span className="font-medium">Localização:</span> {alerta.localizacao}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          <div className="ml-4">
                            <Badge 
                              variant="outline" 
                              className={getSeverityColor(alerta.severidade)}
                            >
                              {alerta.severidade.charAt(0).toUpperCase() + alerta.severidade.slice(1)}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <span className="text-6xl mb-4 block">✅</span>
                  <h3 className="text-lg font-medium mb-2">Nenhum alerta ativo</h3>
                  <p>Todos os itens do estoque estão em situação normal</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Item Form Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4">
            <CardHeader>
              <CardTitle>Adicionar Novo Item</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="nome">Nome do Item *</Label>
                    <Input
                      id="nome"
                      value={newItem.nome}
                      onChange={(e) => setNewItem({ ...newItem, nome: e.target.value })}
                      placeholder="Ex: Fertilizante NPK 10-10-10"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="categoria">Categoria *</Label>
                    <select
                      id="categoria"
                      value={newItem.categoria}
                      onChange={(e) => setNewItem({ ...newItem, categoria: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      required
                    >
                      <option value="Sementes">Sementes</option>
                      <option value="Fertilizantes">Fertilizantes</option>
                      <option value="Defensivos">Defensivos</option>
                      <option value="Ferramentas">Ferramentas</option>
                      <option value="Equipamentos">Equipamentos</option>
                      <option value="Combustíveis">Combustíveis</option>
                    </select>
                  </div>
                  
                  <div>
                    <Label htmlFor="subcategoria">Subcategoria</Label>
                    <Input
                      id="subcategoria"
                      value={newItem.subcategoria}
                      onChange={(e) => setNewItem({ ...newItem, subcategoria: e.target.value })}
                      placeholder="Ex: NPK Granulado"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="quantidade">Quantidade *</Label>
                    <Input
                      id="quantidade"
                      type="number"
                      step="0.01"
                      min="0"
                      value={newItem.quantidade}
                      onChange={(e) => setNewItem({ ...newItem, quantidade: Number(e.target.value) })}
                      placeholder="0"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="unidade">Unidade *</Label>
                    <select
                      id="unidade"
                      value={newItem.unidade}
                      onChange={(e) => setNewItem({ ...newItem, unidade: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      required
                    >
                      <option value="kg">Quilograma (kg)</option>
                      <option value="l">Litro (l)</option>
                      <option value="un">Unidade (un)</option>
                      <option value="sc">Saco (sc)</option>
                      <option value="t">Tonelada (t)</option>
                      <option value="m">Metro (m)</option>
                      <option value="m²">Metro quadrado (m²)</option>
                    </select>
                  </div>
                  
                  <div>
                    <Label htmlFor="estoque_minimo">Estoque Mínimo *</Label>
                    <Input
                      id="estoque_minimo"
                      type="number"
                      step="0.01"
                      min="0"
                      value={newItem.estoque_minimo}
                      onChange={(e) => setNewItem({ ...newItem, estoque_minimo: Number(e.target.value) })}
                      placeholder="0"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="preco_unitario">Preço Unitário (R$)</Label>
                    <Input
                      id="preco_unitario"
                      type="number"
                      step="0.01"
                      min="0"
                      value={newItem.preco_unitario}
                      onChange={(e) => setNewItem({ ...newItem, preco_unitario: Number(e.target.value) })}
                      placeholder="0.00"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="fornecedor">Fornecedor</Label>
                    <Input
                      id="fornecedor"
                      value={newItem.fornecedor}
                      onChange={(e) => setNewItem({ ...newItem, fornecedor: e.target.value })}
                      placeholder="Nome do fornecedor"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="lote">Lote</Label>
                    <Input
                      id="lote"
                      value={newItem.lote}
                      onChange={(e) => setNewItem({ ...newItem, lote: e.target.value })}
                      placeholder="Número do lote"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="data_validade">Data de Validade</Label>
                    <Input
                      id="data_validade"
                      type="date"
                      value={newItem.data_validade}
                      onChange={(e) => setNewItem({ ...newItem, data_validade: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="localizacao">Localização</Label>
                    <Input
                      id="localizacao"
                      value={newItem.localizacao}
                      onChange={(e) => setNewItem({ ...newItem, localizacao: e.target.value })}
                      placeholder="Ex: Galpão A, Prateleira 3"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="status">Status</Label>
                    <select
                      id="status"
                      value={newItem.status}
                      onChange={(e) => setNewItem({ ...newItem, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="Disponível">Disponível</option>
                      <option value="Reservado">Reservado</option>
                      <option value="Esgotado">Esgotado</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="observacoes">Observações</Label>
                  <Textarea
                    id="observacoes"
                    value={newItem.observacoes}
                    onChange={(e) => setNewItem({ ...newItem, observacoes: e.target.value })}
                    placeholder="Observações adicionais..."
                    rows={3}
                  />
                </div>
                
                <div className="flex space-x-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowAddForm(false);
                      resetNewItemForm();
                    }}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={createItemMutation.isPending}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {createItemMutation.isPending ? "Salvando..." : "Salvar Item"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Item Form Modal */}
      {showEditForm && selectedItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4">
            <CardHeader>
              <CardTitle>Editar Item: {selectedItem.nome}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEditItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="edit_nome">Nome do Item</Label>
                    <Input
                      id="edit_nome"
                      value={editItem.nome || ""}
                      onChange={(e) => setEditItem({ ...editItem, nome: e.target.value })}
                      placeholder="Nome do item"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_categoria">Categoria</Label>
                    <select
                      id="edit_categoria"
                      value={editItem.categoria || ""}
                      onChange={(e) => setEditItem({ ...editItem, categoria: e.target.value as ItemEstoque['categoria'] })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">Selecione uma categoria</option>
                      <option value="Sementes">Sementes</option>
                      <option value="Fertilizantes">Fertilizantes</option>
                      <option value="Defensivos">Defensivos</option>
                      <option value="Ferramentas">Ferramentas</option>
                      <option value="Equipamentos">Equipamentos</option>
                      <option value="Combustível">Combustível</option>
                      <option value="Medicamentos Veterinários">Medicamentos Veterinários</option>
                      <option value="Ração">Ração</option>
                      <option value="Materiais de Construção">Materiais de Construção</option>
                      <option value="Outros">Outros</option>
                    </select>
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_subcategoria">Subcategoria</Label>
                    <Input
                      id="edit_subcategoria"
                      value={editItem.subcategoria || ""}
                      onChange={(e) => setEditItem({ ...editItem, subcategoria: e.target.value })}
                      placeholder="Subcategoria"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_quantidade">Quantidade</Label>
                    <Input
                      id="edit_quantidade"
                      type="number"
                      step="0.01"
                      min="0"
                      value={editItem.quantidade || 0}
                      onChange={(e) => setEditItem({ ...editItem, quantidade: Number(e.target.value) })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_unidade">Unidade</Label>
                    <select
                      id="edit_unidade"
                      value={editItem.unidade || ""}
                      onChange={(e) => setEditItem({ ...editItem, unidade: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="kg">Quilograma (kg)</option>
                      <option value="l">Litro (l)</option>
                      <option value="un">Unidade (un)</option>
                      <option value="sc">Saco (sc)</option>
                      <option value="t">Tonelada (t)</option>
                      <option value="m">Metro (m)</option>
                      <option value="m²">Metro quadrado (m²)</option>
                    </select>
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_estoque_minimo">Estoque Mínimo</Label>
                    <Input
                      id="edit_estoque_minimo"
                      type="number"
                      step="0.01"
                      min="0"
                      value={editItem.estoque_minimo || 0}
                      onChange={(e) => setEditItem({ ...editItem, estoque_minimo: Number(e.target.value) })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_preco_unitario">Preço Unitário (R$)</Label>
                    <Input
                      id="edit_preco_unitario"
                      type="number"
                      step="0.01"
                      min="0"
                      value={editItem.preco_unitario || 0}
                      onChange={(e) => setEditItem({ ...editItem, preco_unitario: Number(e.target.value) })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_fornecedor">Fornecedor</Label>
                    <Input
                      id="edit_fornecedor"
                      value={editItem.fornecedor || ""}
                      onChange={(e) => setEditItem({ ...editItem, fornecedor: e.target.value })}
                      placeholder="Nome do fornecedor"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_lote">Lote</Label>
                    <Input
                      id="edit_lote"
                      value={editItem.lote || ""}
                      onChange={(e) => setEditItem({ ...editItem, lote: e.target.value })}
                      placeholder="Número do lote"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_data_validade">Data de Validade</Label>
                    <Input
                      id="edit_data_validade"
                      type="date"
                      value={editItem.data_validade || ""}
                      onChange={(e) => setEditItem({ ...editItem, data_validade: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_localizacao">Localização</Label>
                    <Input
                      id="edit_localizacao"
                      value={editItem.localizacao || ""}
                      onChange={(e) => setEditItem({ ...editItem, localizacao: e.target.value })}
                      placeholder="Localização"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="edit_status">Status</Label>
                    <select
                      id="edit_status"
                      value={editItem.status || ""}
                      onChange={(e) => setEditItem({ ...editItem, status: e.target.value as ItemEstoque['status'] })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="Disponível">Disponível</option>
                      <option value="Reservado">Reservado</option>
                      <option value="Vencido">Vencido</option>
                      <option value="Esgotado">Esgotado</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="edit_observacoes">Observações</Label>
                  <Textarea
                    id="edit_observacoes"
                    value={editItem.observacoes || ""}
                    onChange={(e) => setEditItem({ ...editItem, observacoes: e.target.value })}
                    placeholder="Observações adicionais..."
                    rows={3}
                  />
                </div>
                
                <div className="flex space-x-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowEditForm(false);
                      setSelectedItem(null);
                      setEditItem({});
                    }}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={updateItemMutation.isPending}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {updateItemMutation.isPending ? "Salvando..." : "Salvar Alterações"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Movimentação Form Modal */}
      {showMovimentForm && selectedItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-lg m-4">
            <CardHeader>
              <CardTitle>Movimentar: {selectedItem.nome}</CardTitle>
              <p className="text-sm text-gray-600">
                Estoque atual: {(selectedItem.quantidade || 0).toLocaleString('pt-BR')} {selectedItem.unidade}
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleMovimentacao} className="space-y-4">
                <div>
                  <Label htmlFor="tipo_movimentacao">Tipo de Movimentação *</Label>
                  <select
                    id="tipo_movimentacao"
                    value={movimentacao.tipo}
                    onChange={(e) => setMovimentacao({ ...movimentacao, tipo: e.target.value as "Entrada" | "Saída" })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    required
                  >
                    <option value="Entrada">Entrada</option>
                    <option value="Saída">Saída</option>
                  </select>
                </div>
                
                <div>
                  <Label htmlFor="quantidade_movimentacao">Quantidade *</Label>
                  <Input
                    id="quantidade_movimentacao"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={movimentacao.tipo === "Saída" ? (selectedItem.quantidade || 0) : undefined}
                    value={movimentacao.quantidade}
                    onChange={(e) => setMovimentacao({ ...movimentacao, quantidade: Number(e.target.value) })}
                    placeholder={`Quantidade em ${selectedItem.unidade}`}
                    required
                  />
                  {movimentacao.tipo === "Saída" && (
                    <p className="text-xs text-gray-500 mt-1">
                      Máximo: {(selectedItem.quantidade || 0).toLocaleString('pt-BR')} {selectedItem.unidade}
                    </p>
                  )}
                </div>
                
                <div>
                  <Label htmlFor="preco_unitario_movimentacao">Preço Unitário (R$)</Label>
                  <Input
                    id="preco_unitario_movimentacao"
                    type="number"
                    step="0.01"
                    min="0"
                    value={movimentacao.preco_unitario}
                    onChange={(e) => setMovimentacao({ ...movimentacao, preco_unitario: Number(e.target.value) })}
                    placeholder="0.00"
                  />
                </div>
                
                <div>
                  <Label htmlFor="responsavel_movimentacao">Responsável</Label>
                  <Input
                    id="responsavel_movimentacao"
                    value={movimentacao.responsavel}
                    onChange={(e) => setMovimentacao({ ...movimentacao, responsavel: e.target.value })}
                    placeholder="Nome do responsável"
                  />
                </div>
                
                <div>
                  <Label htmlFor="numero_documento_movimentacao">Número do Documento</Label>
                  <Input
                    id="numero_documento_movimentacao"
                    value={movimentacao.numero_documento}
                    onChange={(e) => setMovimentacao({ ...movimentacao, numero_documento: e.target.value })}
                    placeholder="NF, Requisição, etc."
                  />
                </div>
                
                <div>
                  <Label htmlFor="observacao_movimentacao">Observação</Label>
                  <Textarea
                    id="observacao_movimentacao"
                    value={movimentacao.observacao}
                    onChange={(e) => setMovimentacao({ ...movimentacao, observacao: e.target.value })}
                    placeholder="Observações sobre a movimentação..."
                    rows={3}
                  />
                </div>
                
                {movimentacao.quantidade > 0 && movimentacao.preco_unitario > 0 && (
                  <div className="p-3 bg-gray-50 rounded">
                    <p className="text-sm font-medium">
                      Valor total: R$ {(movimentacao.quantidade * movimentacao.preco_unitario).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </p>
                  </div>
                )}
                
                <div className="flex space-x-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowMovimentForm(false);
                      setSelectedItem(null);
                      resetMovimentacaoForm();
                    }}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMovimentacaoMutation.isPending}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {createMovimentacaoMutation.isPending ? "Processando..." : "Registrar Movimentação"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}