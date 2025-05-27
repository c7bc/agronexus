# Documentação da API AgroNexus Backend
```markdown
# Documentação da API AgroNexus Backend

Esta documentação detalha os endpoints da API backend do AgroNexus, projetada para integração com o frontend.

**URL Base:** `/api/v1`

**Autenticação:** A maioria dos endpoints requer um token JWT Bearer no header `Authorization`.

```

Authorization: Bearer <seu_token_jwt>

```

## Sumário

1.  [Autenticação](#autenticacao)
2.  [Perfil do Usuário](#perfil-do-usuario)
3.  [Talhões (Fazendas/Lotes)](#talhoes-fazendaslotes)
4.  [Estoque](#estoque)
5.  [Tarefas](#tarefas)
6.  [Clima e Irrigação](#clima-e-irrigacao)
7.  [Relatórios](#relatorios)
8.  [Analytics (Dashboard)](#analytics-dashboard)
9.  [Financeiro](#financeiro)
10. [Configurações](#configuracoes)
11. [Sincronização (ElectricSQL)](#sincronizacao-electricsql)
12. [Health Check](#health-check)

---

## 1. Autenticação

Endpoints para login e registro de usuários.

### 1.1. Login do Usuário

*   **Endpoint:** `POST /auth/login`
*   **Descrição:** Autentica um usuário e retorna tokens JWT.
*   **Request Body:**
    ```json
    {
        "email": "usuario@exemplo.com", // string, required, email
        "password": "sua_senha"         // string, required
    }
    ```
*   **Response (200 OK):**
    ```json
    {
        "token": "jwt_access_token",
        "refresh_token": "jwt_refresh_token",
        "user": {
            "id": "uuid",
            "name": "Nome do Usuário",
            "email": "usuario@exemplo.com",
            "phone": "11999998888",
            "plan": "Gratuito", // ou Premium, Enterprise
            "farm_name": "Fazenda Exemplo",
            "farm_address": "Endereço da Fazenda",
            "farm_area": "100.50", // decimal
            "farm_coordinates": "lat,lon",
            "profile_image": "url_da_imagem.jpg",
            "is_active": true,
            "last_login": "2025-05-26T10:00:00Z",
            "created_at": "2025-01-01T10:00:00Z",
            "updated_at": "2025-01-01T10:00:00Z"
            // Outros campos do modelo User (sem senha)
        },
        "expires_in": 86400 // (24 * 3600) segundos
    }
    ```
*   **Responses de Erro:**
    *   `400 Bad Request`: Campos inválidos.
    *   `401 Unauthorized`: Credenciais inválidas, usuário inativo ou bloqueado.
    *   `500 Internal Server Error`: Erro no servidor.

### 1.2. Registro de Usuário

*   **Endpoint:** `POST /auth/register`
*   **Descrição:** Registra um novo usuário.
*   **Request Body:**
    ```json
    {
        "name": "Novo Usuário",             // string, required, min:2, max:100
        "email": "novo@exemplo.com",        // string, required, email
        "password": "SenhaForte123!",      // string, required, min:8, max:100
        "phone": "11988887777",           // string, omitempty, min:10, max:15
        "farm_name": "Minha Nova Fazenda",  // string, omitempty, max:200
        "farm_address": "Rua X, 123",      // string, omitempty, max:500
        "farm_area": 50.75,                 // float64, omitempty, min:0
        "farm_coordinates": "-10.0,-45.0"   // string, omitempty, max:100
    }
    ```
*   **Response (201 Created):**
    *   Mesma estrutura do response de Login (tokens e dados do usuário).
*   **Responses de Erro:**
    *   `400 Bad Request`: Dados inválidos (ex: email já existe, senha fraca).
    *   `500 Internal Server Error`: Erro no servidor.

---

## 2. Perfil do Usuário

Endpoints para gerenciar o perfil do usuário autenticado. (Requer Autenticação)

### 2.1. Obter Perfil do Usuário

*   **Endpoint:** `GET /auth/profile`
*   **Descrição:** Retorna os dados do perfil do usuário autenticado, estatísticas e configurações.
*   **Response (200 OK):**
    ```json
    {
        "user": {
            // ... dados do usuário (modelo User, sem senha)
        },
        "stats": {
            "total_talhoes": 5,
            "area_total_cultivada": "150.75", // decimal
            "tarefas_pendentes": 3,
            "alertas_ativos": 1
        },
        "configuracao": {
            // ... dados de configuração do usuário (modelo ConfiguracaoUsuario)
            "id": "uuid_config",
            "user_id": "uuid_user",
            "preferencias_notificacao": {
                "email": {"alertas_clima": true, /* ... */},
                "sms":   {/* ... */},
                "push":  {/* ... */}
            },
            "idioma_interface": "pt-BR",
            "unidade_medida": "metric",
            "timezone_usuario": "America/Sao_Paulo",
            "created_at": "...",
            "updated_at": "..."
        }
    }
    ```
*   **Responses de Erro:**
    *   `401 Unauthorized`: Token inválido ou ausente.
    *   `404 Not Found`: Usuário não encontrado.
    *   `500 Internal Server Error`.

### 2.2. Atualizar Perfil do Usuário

*   **Endpoint:** `PUT /auth/profile`
*   **Descrição:** Atualiza os dados do perfil do usuário autenticado.
*   **Request Body:**
    ```json
    {
        "name": "Nome Atualizado",         // string, omitempty, min:2, max:100
        "phone": "11977776666",           // string, omitempty, min:10, max:15
        "farm_name": "Fazenda Renovada",    // string, omitempty, max:200
        "farm_address": "Nova Rua, 456",   // string, omitempty, max:500
        "farm_area": 75.0,                  // float64, omitempty, min:0
        "farm_coordinates": "-10.1,-45.1"   // string, omitempty, max:100
    }
    ```
*   **Response (200 OK):**
    ```json
    {
        "message": "Perfil atualizado com sucesso",
        "user": {
            // ... dados do usuário atualizados (modelo User, sem senha)
        }
    }
    ```
*   **Responses de Erro:**
    *   `400 Bad Request`: Dados inválidos.
    *   `401 Unauthorized`.
    *   `404 Not Found`.
    *   `500 Internal Server Error`.

### 2.3. Alterar Senha

*   **Endpoint:** `POST /auth/change-password`
*   **Descrição:** Altera a senha do usuário autenticado.
*   **Request Body:**
    ```json
    {
        "current_password": "senha_antiga", // string, required
        "new_password": "NovaSenhaForte123!" // string, required, min:8, max:100
    }
    ```
*   **Response (200 OK):**
    ```json
    {
        "message": "Senha alterada com sucesso. Por favor, faça login novamente."
    }
    ```
*   **Responses de Erro:**
    *   `400 Bad Request`: Senha atual incorreta, nova senha inválida ou igual à antiga.
    *   `401 Unauthorized`.
    *   `404 Not Found`.
    *   `500 Internal Server Error`.

---

## 3. Talhões (Fazendas/Lotes)

Endpoints para gerenciar talhões. (Requer Autenticação)

### 3.1. Listar Talhões

*   **Endpoint:** `GET /talhoes`
*   **Descrição:** Retorna uma lista paginada de talhões do usuário, com filtros.
*   **Query Parameters:**
    *   `page` (int, opcional, default: 1): Número da página.
    *   `limit` (int, opcional, default: 50): Itens por página.
    *   `cultura` (string, opcional): Filtrar por cultura.
    *   `status` (string, opcional): Filtrar por status.
    *   `search` (string, opcional): Termo de busca no nome do talhão.
*   **Response (200 OK):**
    ```json
    {
        "data": [
            {
                "id": "uuid_talhao",
                "user_id": "uuid_user",
                "nome": "Talhão Alpha",
                "cultura": "Soja",
                "variedade": "TMG 7062 IPRO",
                "area": "50.00", // decimal
                "data_plantio": "2024-10-15T00:00:00Z",
                "data_colheita": null,
                "data_colheita_prevista": "2025-03-01T00:00:00Z",
                "status": "Desenvolvimento", // Preparação, Plantio, Desenvolvimento, Floração, Frutificação, Maturação, Colheita, Pousio
                "produtividade_esperada": "70.00", // decimal
                "produtividade_real": "0.00", // decimal
                "custo_hectare": "1200.00", // decimal
                "receita_esperada": "245000.00", // decimal
                "coordenadas": "-10.123,-45.456",
                "observacoes": "Solo argiloso, boa drenagem.",
                "tipo_solo": "Argiloso",
                "ph_solo": "6.5", // decimal
                "ativo": true,
                "created_at": "...",
                "updated_at": "..."
                // Relacionamentos como SistemasIrrigacao, Tarefas podem ser incluídos dependendo do endpoint específico de detalhe
            }
            // ... mais talhões
        ],
        "pagination": {
            "page": 1,
            "limit": 50,
            "total": 1,
            "total_pages": 1
        }
    }
    ```
*   **Responses de Erro:** `401 Unauthorized`, `500 Internal Server Error`.

### 3.2. Criar Talhão

*   **Endpoint:** `POST /talhoes`
*   **Descrição:** Cria um novo talhão.
*   **Request Body (modelo `TalhaoRequest`):**
    ```json
    {
        "nome": "Talhão Beta",                      // string, required, min:2, max:100
        "cultura": "Milho",                       // string, required, min:2, max:50
        "variedade": "AG 8025 PRO3",              // string, omitempty, max:50
        "area": 75.5,                             // float64, required, min:0.01
        "data_plantio": "2024-11-01T00:00:00Z",    // string (ISO8601 date-time), opcional
        "data_colheita_prevista": "2025-04-15T00:00:00Z", // string (ISO8601 date-time), opcional
        "status": "Plantio",                      // string, omitempty, oneof: Preparação, Plantio, ...
        "produtividade_esperada": 65.0,           // float64, min:0
        "custo_hectare": 1100.0,                  // float64, min:0
        "receita_esperada": 180000.0,             // float64, min:0
        "coordenadas": "-10.456,-45.789",         // string, omitempty, max:100
        "observacoes": "Necessita calcário.",       // string, omitempty, max:1000
        "tipo_solo": "Arenoso",                   // string, omitempty, max:50
        "ph_solo": 5.8                            // float64, omitempty, min:0, max:14
    }
    ```
*   **Response (201 Created):**
    *   Objeto do talhão criado (mesma estrutura do item em "Listar Talhões").
*   **Responses de Erro:** `400 Bad Request` (dados inválidos, limite de talhões excedido), `401 Unauthorized`, `500 Internal Server Error`.

### 3.3. Obter Talhão Específico

*   **Endpoint:** `GET /talhoes/:id`
*   **Descrição:** Retorna os detalhes de um talhão específico, incluindo dados relacionados.
*   **Path Parameters:**
    *   `id` (uuid, required): ID do talhão.
*   **Response (200 OK):**
    *   Objeto do talhão (mesma estrutura do item em "Listar Talhões"), possivelmente com `SistemasIrrigacao` e `Tarefas` (ativas) populados.
*   **Responses de Erro:** `401 Unauthorized`, `404 Not Found`, `500 Internal Server Error`.

### 3.4. Atualizar Talhão

*   **Endpoint:** `PUT /talhoes/:id`
*   **Descrição:** Atualiza os dados de um talhão existente.
*   **Path Parameters:**
    *   `id` (uuid, required): ID do talhão.
*   **Request Body (modelo `TalhaoUpdateRequest` - todos os campos são opcionais):**
    ```json
    {
        "nome": "Talhão Beta Atualizado",
        "status": "Desenvolvimento",
        "produtividade_real": 72.0 // float64, omitempty, min:0
        // ... outros campos do TalhaoUpdateRequest
    }
    ```
*   **Response (200 OK):**
    *   Objeto do talhão atualizado.
*   **Responses de Erro:** `400 Bad Request`, `401 Unauthorized`, `404 Not Found`, `500 Internal Server Error`.

### 3.5. Deletar Talhão

*   **Endpoint:** `DELETE /talhoes/:id`
*   **Descrição:** Exclui um talhão.
*   **Path Parameters:**
    *   `id` (uuid, required): ID do talhão.
*   **Response (200 OK):**
    ```json
    {
        "message": "Talhão excluído com sucesso"
    }
    ```
*   **Responses de Erro:** `400 Bad Request` (ex: talhão com tarefas pendentes), `401 Unauthorized`, `404 Not Found`, `500 Internal Server Error`.

---

## 4. Estoque

Endpoints para gerenciar itens de estoque e suas movimentações. (Requer Autenticação)

### Itens de Estoque

#### 4.1.1. Listar Itens de Estoque

*   **Endpoint:** `GET /estoque/itens`
*   **Descrição:** Retorna uma lista paginada de itens de estoque do usuário.
*   **Query Parameters:**
    *   `page` (int, opcional, default: 1)
    *   `limit` (int, opcional, default: 50, max: 100)
    *   `categoria` (string, opcional)
    *   `subcategoria` (string, opcional)
    *   `status` (string, opcional)
    *   `localizacao` (string, opcional)
    *   `fornecedor` (string, opcional)
    *   `search` (string, opcional): Busca no nome do item.
    *   `vencimento_proximo` (bool, opcional, default: false): Itens vencendo nos próximos 30 dias.
    *   `estoque_minimo` (bool, opcional, default: false): Itens abaixo ou no estoque mínimo.
    *   `sort_by` (string, opcional, default: `created_at`): Campo para ordenação (ex: `nome`, `quantidade`, `data_validade`).
    *   `sort_order` (string, opcional, default: `desc`): Ordem (`asc` ou `desc`).
*   **Response (200 OK):**
    ```json
    {
        "data": [
            {
                "id": "uuid_item",
                "user_id": "uuid_user",
                "nome": "Semente de Soja XPTO",
                "categoria": "Sementes",
                "subcategoria": "Soja Transgênica",
                "quantidade": "1000.000", // decimal
                "quantidade_minima": "200.000", // decimal
                "quantidade_maxima": "5000.000", // decimal
                "unidade": "kg",
                "preco_unitario": "2.50", // decimal
                "preco_total": "2500.00", // decimal
                "fornecedor": "AgroSeeds Ltda",
                "numero_lote": "LOTE2024SOJA001",
                "data_validade": "2025-12-31T00:00:00Z",
                "data_compra": "2024-09-01T00:00:00Z",
                "localizacao": "Armazém 1, Prateleira A",
                "codigo_barras": "9876543210123",
                "nota_fiscal": "NF001234",
                "status": "Disponível", // Disponível, Reservado, Vencido, Esgotado
                "created_at": "...",
                "updated_at": "...",
                "quantidade_disponivel": "1000.000", // decimal (calculado)
                "valor_total": "2500.00", // decimal (calculado)
                "dias_vencimento": 180, // int (calculado, pode ser null)
                "status_alerta": "ok" // ok, baixo_estoque, vencendo_logo, vencido (calculado)
            }
            // ... mais itens
        ],
        "pagination": { /* ... */ },
        "filters_applied": { /* ... */ }
    }
    ```

#### 4.1.2. Criar Item de Estoque

*   **Endpoint:** `POST /estoque/itens`
*   **Descrição:** Cria um novo item de estoque.
*   **Request Body (modelo `EstoqueItemRequest`):**
    ```json
    {
        "nome": "Fertilizante NPK 10-10-10", // string, required, min:2, max:100
        "categoria": "Fertilizantes",       // string, required
        "subcategoria": "NPK Granulado",     // string, max:50
        "quantidade": 500.0,                // float64, required, gte:0
        "quantidade_minima": 100.0,         // float64, gte:0
        "quantidade_maxima": 2000.0,        // float64, gte:0
        "unidade": "kg",                    // string, required
        "preco_unitario": 1.80,             // float64, gte:0
        "fornecedor": "Fertiliza Bem",       // string, max:100
        "numero_lote": "LOTEFERT2024005",   // string, max:50
        "data_validade": "2026-06-30T00:00:00Z", // string (ISO8601 date-time), opcional
        "data_compra": "2024-08-15T00:00:00Z",   // string (ISO8601 date-time), opcional
        "localizacao": "Armazém 2",         // string, max:100
        "codigo_barras": "1234509876543",   // string, max:50
        "nota_fiscal": "NF005678",          // string, max:50
        "status": "Disponível"              // string, oneof: Disponível, Reservado, Vencido, Esgotado
    }
    ```
*   **Response (201 Created):**
    *   Objeto do item de estoque criado (estrutura similar à listagem, mas sem os campos calculados de `EstoqueResponse`).
*   **Responses de Erro:** `400 Bad Request`, `401 Unauthorized`, `500 Internal Server Error`.

#### 4.1.3. Obter Item de Estoque Específico

*   **Endpoint:** `GET /estoque/itens/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):**
    ```json
    {
        "item": {
            // ... dados do item (estrutura EstoqueResponse)
            "movimentacoes": [ // Preload das movimentações
                {
                    "id": "uuid_mov",
                    "tipo": "Entrada",
                    "quantidade": "500.000",
                    "data_movimento": "2024-08-15T00:00:00Z",
                    // ... outros campos de Movimentacao
                }
            ]
        },
        "estatisticas": {
            "total_entradas": "500.000", // decimal
            "total_saidas": "0.000",   // decimal
            "ultima_movimentacao": "2024-08-15T00:00:00Z"
        }
    }
    ```

#### 4.1.4. Atualizar Item de Estoque

*   **Endpoint:** `PUT /estoque/itens/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Request Body (modelo `UpdateEstoqueItemRequest` - todos campos opcionais):**
    ```json
    {
        "quantidade": 450.0,
        "preco_unitario": 1.85,
        "status": "Disponível"
        // ... outros campos
    }
    ```
*   **Response (200 OK):** Objeto do item atualizado.

#### 4.1.5. Deletar Item de Estoque

*   **Endpoint:** `DELETE /estoque/itens/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** `{"message": "Item de estoque deletado com sucesso"}`
*   **Responses de Erro:** `400 Bad Request` (ex: item com movimentações).

### Movimentações de Estoque

#### 4.2.1. Listar Movimentações de Estoque

*   **Endpoint:** `GET /estoque/movimentacoes`
*   **Query Parameters:**
    *   `page`, `limit`, `sort_by`, `sort_order`
    *   `item_id` (uuid, opcional): Filtrar por ID do item de estoque.
    *   `talhao_id` (uuid, opcional): Filtrar por ID do talhão.
    *   `tipo` (string, opcional): Filtrar por tipo de movimentação.
    *   `data_inicio`, `data_fim` (string ISO8601, opcional): Filtrar por período.
*   **Response (200 OK):**
    ```json
    {
        "data": [
            {
                "id": "uuid_mov",
                "user_id": "uuid_user",
                "estoque_item_id": "uuid_item",
                "talhao_id": null, // ou uuid_talhao
                "tipo": "Entrada", // Entrada, Saída, Transferência, Ajuste, Perda
                "quantidade": "500.000", // decimal
                "preco_unitario": "1.80", // decimal
                "valor_total": "900.00", // decimal
                "data_movimento": "2024-08-15T00:00:00Z",
                "responsavel": "Usuário Admin",
                "observacao": "Compra inicial do item.",
                "tipo_documento": "NotaFiscal",
                "numero_documento": "NF005678",
                "created_at": "...",
                "updated_at": "...",
                "estoque_item": { /* ... dados do item ... */ }, // Preloaded
                "talhao": null // ou { /* ... dados do talhão ... */ } // Preloaded
            }
        ],
        "pagination": { /* ... */ }
    }
    ```

#### 4.2.2. Criar Movimentação de Estoque

*   **Endpoint:** `POST /estoque/movimentacoes`
*   **Request Body (modelo `MovimentacaoRequest`):**
    ```json
    {
        "estoque_item_id": "uuid_do_item_existente", // string (uuid), opcional se for entrada de novo item (verificar lógica do handler)
        "talhao_id": "uuid_do_talhao",             // string (uuid), opcional
        "tipo": "Saída",                           // string, required, oneof: Entrada, Saída, Transferência, Ajuste, Perda
        "quantidade": 10.5,                        // float64, required, gt:0
        "preco_unitario": 0.0,                     // float64, gte:0 (pode ser 0 para saídas sem custo direto)
        "data_movimento": "2024-09-10T00:00:00Z",   // string (ISO8601 date-time), required
        "responsavel": "Funcionário X",            // string, required, min:2, max:100
        "observacao": "Uso no Talhão Gamma.",        // string, max:500
        "tipo_documento": "Requisição Interna",    // string, max:50
        "numero_documento": "REQ001"               // string, max:50
    }
    ```
*   **Response (201 Created):** Objeto da movimentação criada.

#### 4.2.3. Obter Movimentação Específica

*   **Endpoint:** `GET /estoque/movimentacoes/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** Objeto da movimentação.

### Outros Endpoints de Estoque

*   **`GET /estoque/alertas`**: Lista alertas de estoque (baixo estoque, vencimento próximo).
*   **`GET /estoque/categorias`**: Lista categorias de estoque disponíveis.
*   **`GET /estoque/stats`**: Retorna estatísticas consolidadas do estoque.
*   **`GET /estoque/relatorio`**: Gera um relatório completo do estoque.

---

## 5. Tarefas

Endpoints para gerenciar tarefas agrícolas. (Requer Autenticação)

### 5.1. Listar Tarefas

*   **Endpoint:** `GET /tarefas`
*   **Query Parameters:**
    *   `page`, `limit`, `sort_by` (default: `data_inicio`), `sort_order` (default: `desc`)
    *   `status`, `prioridade`, `categoria`, `talhao_id`, `responsavel`, `search`
    *   `data_inicio`, `data_fim` (ISO8601)
    *   `atrasadas` (bool), `hoje` (bool), `proximas` (bool, próximos 7 dias)
*   **Response (200 OK):**
    ```json
    {
        "data": [
            {
                "id": "uuid_tarefa",
                "user_id": "uuid_user",
                "talhao_id": "uuid_talhao",
                "estoque_item_id": null, // ou uuid_item
                "titulo": "Aplicação de Herbicida no Talhão Alpha",
                "descricao": "Aplicar herbicida XPTO conforme recomendação.",
                "data_inicio": "2024-09-15T08:00:00Z",
                "data_fim": null, // ou data de conclusão
                "data_prevista": "2024-09-15T17:00:00Z",
                "hora": "08:00",
                "status": "Em Andamento", // Pendente, Agendado, Em Andamento, Concluído, Cancelado
                "prioridade": "Alta",    // Baixa, Média, Alta, Crítica
                "categoria": "Aplicação", // Plantio, Irrigação, Aplicação, Colheita, Monitoramento, Manutenção, Fertilização, Pulverização
                "tipo": "Herbicida Pré-emergente",
                "responsavel": "João Silva",
                "equipamento": "Pulverizador Costal",
                "quantidade_aplicada": "20.000", // decimal
                "unidade_aplicada": "L",
                "area_aplicada": "50.00", // decimal
                "custo_estimado": "300.00", // decimal
                "custo_real": "0.00", // decimal
                "tempo_estimado": 480, // minutos
                "tempo_real": 0,       // minutos
                "resultado": "",
                "observacoes": "Cuidado com deriva.",
                "created_at": "...",
                "updated_at": "...",
                "talhao": { /* ... dados do talhão ... */ }, // Preloaded
                "estoque_item": null, // ou { /* ... dados do item ... */ } // Preloaded
                "status_alerta": "ok", // ok, atrasada, vencendo_hoje, prioridade_alta (calculado)
                "dias_atraso": null, // int (calculado, pode ser null ou 0)
                "progresso_execucao": 50.0, // float64 (calculado, 0-100)
                "eficiencia_estimada": 0.0 // float64 (calculado)
            }
        ],
        "pagination": { /* ... */ },
        "filters_applied": { /* ... */ }
    }
    ```

### 5.2. Criar Tarefa

*   **Endpoint:** `POST /tarefas`
*   **Request Body (modelo `TarefaRequest`):**
    ```json
    {
        "talhao_id": "uuid_talhao",         // string (uuid), opcional
        "estoque_item_id": "uuid_item",     // string (uuid), opcional
        "titulo": "Plantio de Milho Safrinha",// string, required, min:3, max:200
        "descricao": "Plantio direto.",     // string, max:1000
        "data_inicio": "2025-02-01T07:00:00Z",// string (ISO8601 date-time), required
        "data_prevista": "2025-02-03T18:00:00Z",// string (ISO8601 date-time), opcional
        "hora": "07:00",                    // string, max:5 (HH:MM)
        "status": "Agendado",               // string, oneof: Pendente, Agendado, ...
        "prioridade": "Média",              // string, oneof: Baixa, Média, ...
        "categoria": "Plantio",             // string, required, oneof: Plantio, Irrigação, ...
        "tipo": "Milho",                    // string, max:100
        "responsavel": "Maria Oliveira",    // string, required, min:2, max:100
        "equipamento": "Plantadeira XPTO",  // string, max:100
        "custo_estimado": 1500.0,           // float64, gte:0
        "tempo_estimado": 1440,             // int (minutos), gte:0
        "observacoes": "Verificar umidade do solo." // string, max:1000
    }
    ```
*   **Response (201 Created):** Objeto da tarefa criada.

### 5.3. Obter Tarefa Específica

*   **Endpoint:** `GET /tarefas/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** Objeto da tarefa com detalhes.

### 5.4. Atualizar Tarefa

*   **Endpoint:** `PUT /tarefas/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Request Body (modelo `UpdateTarefaRequest` - todos campos opcionais):**
    ```json
    {
        "status": "Em Andamento",
        "descricao": "Plantio direto, primeira parte concluída.",
        "custo_real": 700.0,
        "tempo_real": 720
        // ... outros campos
    }
    ```
*   **Response (200 OK):** Objeto da tarefa atualizada.

### 5.5. Deletar Tarefa

*   **Endpoint:** `DELETE /tarefas/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** `{"message": "Tarefa deletada com sucesso"}`
*   **Responses de Erro:** `400 Bad Request` (ex: não pode deletar tarefa concluída).

### 5.6. Atualizar Status da Tarefa

*   **Endpoint:** `PATCH /tarefas/:id/status`
*   **Path Parameters:** `id` (uuid, required)
*   **Request Body:**
    ```json
    {
        "status": "Concluído" // string, required, oneof: Pendente, Agendado, ...
    }
    ```
*   **Response (200 OK):** Objeto da tarefa atualizada.

### Outros Endpoints de Tarefas

*   **`GET /tarefas/estatisticas`**: Retorna estatísticas consolidadas das tarefas.
*   **`GET /tarefas/calendario`**: Retorna tarefas formatadas para visualização em calendário.
*   **`GET /tarefas/hoje`**: Lista tarefas agendadas para hoje.
*   **`POST /tarefas/:id/complete`**: Marca uma tarefa como concluída (alternativa ao PATCH status).

---

## 6. Clima e Irrigação

Endpoints para dados climáticos e gerenciamento de sistemas de irrigação. (Requer Autenticação)

### Dados Climáticos

#### 6.1.1. Obter Dados Climáticos (Histórico/Atual)

*   **Endpoint:** `GET /clima/dados`
*   **Descrição:** Retorna dados climáticos. Pode ser usado para buscar o mais recente ou um histórico (depende da implementação do handler `GetDadosClimaticos`).
    *   *Nota: O handler `GetClimaAtual` parece ser o mais adequado para o clima atual, mas `main.go` mapeia `/clima/dados` para `GetDadosClimaticos`. Se for para o clima atual, o response abaixo é um exemplo.*
*   **Response (200 OK - Exemplo para Clima Atual):**
    ```json
    {
        "temperatura": 28.5, // float64
        "umidade": 65.0, // float64 (%)
        "precipitacao": 0.0, // float64 (mm na última hora/período)
        "velocidade_vento": 15.5, // float64 (km/h)
        "direcao_vento": "180°", // string
        "pressao_atmosferica": 1012.5, // float64 (hPa)
        "indice_uv": 7.0, // float64
        "visibilidade": 10.0, // float64 (km)
        "nebulosidade": "25.0", // decimal (%)
        "localizacao": "Nome da Cidade/Estação",
        "fonte": "OpenWeather",
        "ultima_atualizacao": "2025-05-26T14:30:00Z"
    }
    ```

#### 6.1.2. Criar Dados Climáticos (Manual/Sensor)

*   **Endpoint:** `POST /clima/dados`
*   **Request Body (modelo `DadosClimaticos` - adaptado para request):**
    ```json
    {
        // Campos do modelo DadosClimaticos, como:
        "temperatura": 25.5,
        "umidade": 70.0,
        "precipitacao": 2.5,
        "data_coleta": "2025-05-26T10:00:00Z", // string (ISO8601 date-time)
        "localizacao": "Estação Local",
        "fonte": "Sensor XYZ"
        // ... outros campos relevantes
    }
    ```
*   **Response (201 Created):** Objeto dos dados climáticos criados.

#### 6.1.3. Obter Previsão do Tempo

*   **Endpoint:** `GET /clima/dados/previsao`
*   **Descrição:** Retorna a previsão do tempo para os próximos dias.
*   **Response (200 OK):**
    ```json
    [
        {
            "data": "2025-05-27",
            "dia_semana": "Terça-feira",
            "temperatura_min": 18.0,
            "temperatura_max": 29.0,
            "descricao": "Parcialmente Nublado",
            "icone": "cloudy-day-1", // Nome do ícone para o frontend
            "precipitacao_mm": 1.5,
            "prob_precipitacao_percent": 30,
            "umidade_percent": 60,
            "vento_kmh": 12.0
        }
        // ... mais dias de previsão
    ]
    ```

### Sistemas de Irrigação

#### 6.2.1. Listar Sistemas de Irrigação

*   **Endpoint:** `GET /clima/irrigacao`
*   **Response (200 OK):** Lista de objetos `SistemaIrrigacao`.
    ```json
    [
        {
            "id": "uuid_sistema",
            "user_id": "uuid_user",
            "talhao_id": "uuid_talhao",
            "nome": "Pivô Central Talhão Alpha",
            "tipo": "Pivô Central", // Gotejamento, Aspersão, Pivô Central, Sulcos
            "status": "Ativo", // Ativo, Inativo, Programado, Pausado, Manutenção
            "capacidade_hora": "5000.00", // decimal (L/h)
            "consumo_energia": "15.50", // decimal (kWh)
            "pressao_operacao": "3.50", // decimal (bar)
            "vazao_nominal": "80.00", // decimal (L/min)
            "ultima_irrigacao": "2025-05-25T06:00:00Z",
            "proxima_irrigacao": "2025-05-27T06:00:00Z",
            "volume_aplicado": "25000.00", // decimal (L)
            "tempo_operacao": 300, // minutos
            "umidade_alvo": "60.00", // decimal (%)
            "umidade_atual": "55.00", // decimal (%)
            "setor_irrigacao": "Setor 1",
            "automatico_enabled": true,
            "config_horarios": "{\"dias\": [1,3,5], \"hora_inicio\": \"06:00\", \"duracao_min\": 120}", // JSON string
            "created_at": "...",
            "updated_at": "...",
            "talhao": { /* ... dados do talhão ... */ } // Preloaded
        }
    ]
    ```

#### 6.2.2. Criar Sistema de Irrigação

*   **Endpoint:** `POST /clima/irrigacao`
*   **Request Body:**
    ```json
    {
        "talhao_id": "uuid_talhao_existente", // string, required
        "nome": "Gotejamento Setor Beta",    // string, required
        "tipo": "Gotejamento",               // string, required
        "status": "Ativo"                    // string, opcional (default: Inativo)
        // ... outros campos do modelo SistemaIrrigacao podem ser enviados
    }
    ```
*   **Response (201 Created):** Objeto do sistema de irrigação criado.

#### 6.2.3. Atualizar Sistema de Irrigação

*   **Endpoint:** `PUT /clima/irrigacao/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Request Body:** Objeto com campos do `SistemaIrrigacao` a serem atualizados (todos opcionais).
*   **Response (200 OK):** Objeto do sistema atualizado.

#### 6.2.4. Controlar Sistema de Irrigação (Ativar/Desativar)

*   **Endpoint:** `POST /clima/irrigacao/:id/ativar`
*   **Endpoint:** `POST /clima/irrigacao/:id/desativar`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** Objeto do sistema com status atualizado.

### Alertas Climáticos

#### 6.3.1. Listar Alertas Climáticos Ativos

*   **Endpoint:** `GET /clima/alertas`
*   **Response (200 OK):** Lista de objetos `AlertaClimatico` ativos.
    ```json
    [
        {
            "id": "uuid_alerta",
            "user_id": "uuid_user",
            "tipo": "Temperatura Alta", // Geada, Chuva Forte, Vento Forte, Seca, etc.
            "severidade": "Moderada", // Baixa, Moderada, Alta, Crítica
            "titulo": "Onda de Calor Prevista",
            "descricao": "Temperaturas acima de 35°C esperadas para os próximos 3 dias.",
            "recomendacao": "Aumentar frequência de irrigação, evitar atividades extenuantes ao sol.",
            "data_inicio": "2025-05-28T00:00:00Z",
            "data_fim": "2025-05-30T23:59:59Z",
            "ativo": true,
            "visualizado": false,
            "created_at": "...",
            "updated_at": "..."
        }
    ]
    ```

#### 6.3.2. Criar Alerta Climático (Manual)

*   **Endpoint:** `POST /clima/alertas`
*   **Request Body:**
    ```json
    {
        "tipo": "Risco de Geada",             // string, required
        "severidade": "Alta",                // string, required
        "titulo": "Alerta de Geada Iminente", // string, required
        "descricao": "Temperaturas podem cair abaixo de 0°C esta noite.", // string, required
        "recomendacao": "Proteger culturas sensíveis.", // string, opcional
        "data_inicio": "2025-06-10T22:00:00Z", // string (ISO8601 date-time), required
        "data_fim": "2025-06-11T06:00:00Z"      // string (ISO8601 date-time), opcional
    }
    ```
*   **Response (201 Created):** Objeto do alerta criado.

### Outros Endpoints de Clima

*   **`GET /clima/estatisticas`**: Retorna estatísticas consolidadas de clima e irrigação.

---

## 7. Relatórios

Endpoints para gerenciar relatórios gerados pelo sistema. (Requer Autenticação)

### 7.1. Listar Relatórios

*   **Endpoint:** `GET /relatorios`
*   **Query Parameters:** `page`, `limit`, `tipo`, `status`, `periodo`, `automatico`, `search`.
*   **Response (200 OK):**
    ```json
    {
        "data": [
            {
                "id": "uuid_relatorio",
                "user_id": "uuid_user",
                "nome": "Relatório de Produção Mensal - Soja",
                "tipo": "producao", // geral, producao, estoque, financeiro, tarefas, clima, sustentabilidade
                "descricao": "Análise da produção de soja do último mês.",
                "periodo": "mensal", // diario, semanal, mensal, trimestral, anual, personalizado
                "formato": "PDF", // JSON, PDF, Excel, CSV
                "periodo_inicio": "2025-04-01T00:00:00Z",
                "periodo_fim": "2025-04-30T23:59:59Z",
                "status": "Concluído", // Agendado, Processando, Concluído, Falhou
                "data_geracao": "2025-05-01T10:00:00Z",
                "caminho_arquivo": "/path/to/report.pdf", // Se aplicável
                "parametros": "{\"cultura\": \"Soja\"}", // JSON string
                "automatico": false,
                "frequencia": null, // diaria, semanal, mensal (se automatico)
                "conteudo_gerado": { /* ... conteúdo JSON se formato for JSON ... */ }, // json.RawMessage
                "created_at": "...",
                "updated_at": "..."
            }
        ],
        "pagination": { /* ... */ }
    }
    ```

### 7.2. Criar Relatório

*   **Endpoint:** `POST /relatorios`
*   **Request Body (modelo `RelatorioRequest`):**
    ```json
    {
        "nome": "Análise Financeira Trimestral Q1", // string, required, min:2, max:100
        "tipo": "financeiro",                     // string, required, oneof: geral, producao, ...
        "descricao": "Visão geral das finanças do primeiro trimestre.", // string, max:500
        "periodo": "trimestral",                  // string, required, oneof: diario, semanal, ...
        "formato": "Excel",                       // string, omitempty, oneof: JSON, PDF, ... (default: JSON)
        "data_inicio": "2025-01-01T00:00:00Z",    // string (ISO8601 date-time), opcional (obrigatório se periodo="personalizado")
        "data_fim": "2025-03-31T23:59:59Z",      // string (ISO8601 date-time), opcional (obrigatório se periodo="personalizado")
        "parametros": {                           // map[string]interface{}, opcional
            "incluir_detalhes_custos": true
        },
        "automatico": false,                      // bool, opcional
        "frequencia": null                        // string, omitempty, oneof: diaria, semanal, ... (obrigatório se automatico=true)
    }
    ```
*   **Response (202 Accepted):**
    ```json
    {
        "message": "Relatório agendado para geração",
        "relatorio": { /* ... objeto do relatório criado (status inicial: Agendado) ... */ }
    }
    ```
    A geração do relatório é assíncrona.

### 7.3. Obter Relatório Específico

*   **Endpoint:** `GET /relatorios/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** Objeto do relatório, incluindo `conteudo_gerado` se disponível.

### 7.4. Atualizar Relatório

*   **Endpoint:** `PUT /relatorios/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Request Body (modelo `UpdateRelatorioRequest` - todos campos opcionais):**
    ```json
    {
        "nome": "Análise Financeira Trimestral Q1 - Revisado",
        "automatico": true,
        "frequencia": "mensal"
        // ... outros campos
    }
    ```
*   **Response (200 OK):** `{"message": "Relatório atualizado com sucesso", "relatorio": { /* ... objeto atualizado ... */ }}`

### 7.5. Deletar Relatório

*   **Endpoint:** `DELETE /relatorios/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** `{"message": "Relatório excluído com sucesso"}`

---

## 8. Analytics (Dashboard)

Endpoints para obter dados consolidados para o dashboard. (Requer Autenticação)

### 8.1. Obter Dados do Dashboard

*   **Endpoint:** `GET /analytics/dashboard`
*   **Descrição:** Retorna um conjunto de dados agregados para popular o dashboard principal.
*   **Response (200 OK):**
    ```json
    {
        "periodo": {
            "inicio": "2025-04-26", // YYYY-MM-DD
            "fim": "2025-05-26",    // YYYY-MM-DD
            "dias": 30
        },
        "estatisticas": {
            "talhoes": { "total": 5, "area_total": "150.75" },
            "tarefas": { "pendentes": 3 },
            "estoque": { "total_itens": 25, "itens_baixo_estoque": 2 },
            "financeiro": { "receita": "15000.00", "despesa": "8000.00", "lucro": "7000.00" },
            "safra": { "progresso_percent": 60, "dias_restantes": 45, "cultura_principal": "Soja" }
        },
        "clima": {
            "disponivel": true,
            "atual": { "temperatura": 27.0, "umidade": 60.0, /* ... mais dados ... */ },
            "recomendacoes": ["Verificar irrigação do Talhão Alpha."],
            "alertas": [ { "tipo": "vento_forte", "mensagem": "Ventos fortes previstos para amanhã." } ]
        },
        "tarefas": {
            "hoje": 1,
            "atrasadas": 2,
            "proximas": [ /* ... 5 próximas tarefas ... */ ],
            "por_prioridade": [ {"prioridade": "Alta", "total": 2}, {"prioridade": "Média", "total": 1} ]
        },
        "alertas": [
            { "tipo": "estoque_baixo", "mensagem": "Item 'Semente Milho Híbrido' está abaixo do mínimo.", "severidade": "media" },
            { "tipo": "tarefa_atrasada", "mensagem": "Tarefa 'Colheita Talhão Beta' está atrasada.", "severidade": "alta" }
        ],
        "financeiro": { /* ... resumo financeiro ... */ },
        "produtividade": { /* ... resumo de produtividade ... */ },
        "estoque": { /* ... resumo de estoque ... */ },
        "ultima_atualizacao": 1685088000 // timestamp Unix
    }
    ```

### 8.2. Obter Analytics Financeiro

*   **Endpoint:** `GET /analytics/financeiro`
*   **Query Parameters:**
    *   `periodo` (string, opcional, default: "30"): Número de dias para análise (ex: "30", "90").
*   **Response (200 OK):**
    ```json
    {
        "receitas": "50000.00",
        "despesas": "30000.00",
        "lucro": "20000.00",
        "margem_lucro": "40.00", // percentual
        "fluxo_mensal": [
            {"mes": "2025-03", "receita": "18000.00", "despesa": "10000.00", "saldo": "8000.00"},
            {"mes": "2025-04", "receita": "20000.00", "despesa": "12000.00", "saldo": "8000.00"},
            {"mes": "2025-05", "receita": "12000.00", "despesa": "8000.00", "saldo": "4000.00"}
        ],
        "roi": "15.50", // percentual
        "ponto_equilibrio": "25000.00", // valor
        "tendencia_crescimento": "estavel" // crescente, decrescente, estavel
        // ... outras métricas do AnalyticsService.CalculateFinancialAnalytics
    }
    ```

---

## 9. Financeiro

Endpoints para gerenciamento financeiro. (Requer Autenticação)

### Transações Financeiras

#### 9.1.1. Listar Transações Financeiras

*   **Endpoint:** `GET /financeiro/transacoes`
*   **Query Parameters:**
    *   `page` (int, opcional, default: 1), `limit` (int, opcional, default: 20)
    *   `tipo` (string, opcional: `receita` ou `despesa`)
    *   `status` (string, opcional: `pendente`, `pago`, `cancelado`)
    *   `categoria` (string, opcional)
    *   `data_inicio`, `data_fim` (string ISO8601, opcional)
*   **Response (200 OK):**
    ```json
    {
        "transacoes": [
            {
                "id": "uuid_transacao",
                "user_id": "uuid_user",
                "talhao_id": null, // ou uuid_talhao
                "tipo": "despesa", // receita, despesa
                "descricao": "Compra de Diesel para Trator",
                "valor": "350.75", // decimal
                "categoria": "Combustível",
                "data_transacao": "2025-05-20T00:00:00Z",
                "data_vencimento": "2025-05-20T00:00:00Z",
                "status": "pago", // pendente, pago, cancelado
                "observacoes": "Posto Shell NF 12345",
                "created_at": "...",
                "updated_at": "..."
            }
        ],
        "pagination": { /* ... */ },
        "totais": {
            "total": "350.75",
            "total_receitas": "0.00",
            "total_despesas": "350.75",
            "saldo": "-350.75"
        }
    }
    ```

#### 9.1.2. Criar Transação Financeira

*   **Endpoint:** `POST /financeiro/transacoes`
*   **Request Body (campos do modelo `FinanceiroTransacao`, adaptado para request):**
    ```json
    {
        "tipo": "receita",                      // string, required, "receita" ou "despesa"
        "descricao": "Venda de Soja - Lote A",  // string, required
        "valor": 12500.50,                      // float64, required, > 0
        "categoria": "Venda de Grãos",          // string, required
        "data_transacao": "2025-05-25T00:00:00Z",// string (ISO8601 date-time), required
        "data_vencimento": "2025-06-25T00:00:00Z",// string (ISO8601 date-time), opcional
        "status": "pendente",                   // string, required
        "talhao_id": "uuid_talhao_opcional",    // string (uuid), opcional
        "observacoes": "Cliente XPTO Agro"
    }
    ```
*   **Response (201 Created):** Objeto da transação criada.

#### 9.1.3. Obter Transação Específica

*   **Endpoint:** `GET /financeiro/transacoes/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** Objeto da transação.

#### 9.1.4. Atualizar Transação Financeira

*   **Endpoint:** `PUT /financeiro/transacoes/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Request Body:** Objeto com campos da transação a serem atualizados (todos opcionais).
*   **Response (200 OK):** Objeto da transação atualizada.

#### 9.1.5. Deletar Transação Financeira

*   **Endpoint:** `DELETE /financeiro/transacoes/:id`
*   **Path Parameters:** `id` (uuid, required)
*   **Response (200 OK):** `{"message": "Transação deletada com sucesso"}`

### Outros Endpoints Financeiros

*   **`GET /financeiro/receitas`**: Lista todas as transações do tipo "receita".
*   **`GET /financeiro/despesas`**: Lista todas as transações do tipo "despesa".
*   **`GET /financeiro/fluxo-caixa`**: Retorna dados para o fluxo de caixa.
    *   Query Params: `data_inicio`, `data_fim`, `agrupamento` (diario, semanal, mensal - default: mensal).
*   **`GET /financeiro/balanco`**: Retorna o balanço financeiro (receitas/despesas por categoria, lucro).
    *   Query Params: `data_inicio`, `data_fim`.
*   **`GET /financeiro/margem-lucro`**: Retorna análise da evolução da margem de lucro.
    *   Query Params: `periodo` (meses, default: 12).
*   **`POST /financeiro/orcamento`**: Cria um novo orçamento.
*   **`GET /financeiro/orcamentos`**: Lista orçamentos com status de execução.

---

## 10. Configurações

Endpoints para gerenciar as configurações do usuário. (Requer Autenticação)

### 10.1. Obter Configurações do Usuário

*   **Endpoint:** `GET /config`
*   **Response (200 OK):** Objeto `ConfiguracaoUsuario`.
    ```json
    {
        "id": "uuid_config",
        "user_id": "uuid_user",
        "preferencias_notificacao": {
            "email": {
                "alertas_clima": true, "relatorios": true, "tarefas": false, "estoque": true, "sistema": true
            },
            "sms": {
                "alertas_clima": true, "relatorios": false, "tarefas": false, "estoque": false, "sistema": false
            },
            "push": {
                "alertas_clima": true, "relatorios": true, "tarefas": true, "estoque": true, "sistema": true
            }
        },
        "idioma_interface": "pt-BR",
        "unidade_medida": "metric", // metric, imperial
        "timezone_usuario": "America/Sao_Paulo",
        "created_at": "...",
        "updated_at": "..."
    }
    ```
    Se não existir, cria e retorna configurações padrão.

### 10.2. Atualizar Configurações do Usuário

*   **Endpoint:** `PUT /config`
*   **Request Body (modelo `ConfigRequest` - todos campos opcionais):**
    ```json
    {
        "preferencias_notificacao": {
            "email": { "tarefas": true }, // Apenas o que mudou ou o objeto completo
            "push": { "alertas_clima": false }
        },
        "idioma_interface": "en-US",
        "unidade_medida": "imperial"
    }
    ```
*   **Response (200 OK):** `{"message": "Configurações atualizadas com sucesso", "config": { /* ... objeto atualizado ... */ }}`

### 10.3. Resetar Configurações

*   **Endpoint:** `POST /config/reset`
*   **Response (200 OK):** `{"message": "Configurações resetadas com sucesso", "config": { /* ... configurações padrão ... */ }}`

### 10.4. Obter Preferências de Notificação

*   **Endpoint:** `GET /config/notificacoes`
*   **Response (200 OK):** Objeto `PreferenciasNotificacao`.

### 10.5. Atualizar Preferências de Notificação

*   **Endpoint:** `PUT /config/notificacoes`
*   **Request Body:** Objeto completo `PreferenciasNotificacao`.
*   **Response (200 OK):** `{"message": "Preferências de notificação atualizadas com sucesso", "preferences": { /* ... objeto atualizado ... */ }}`

---

## 11. Sincronização (ElectricSQL)

Endpoints para interagir com o serviço de sincronização. (Requer Autenticação)

### 11.1. Obter Status da Sincronização

*   **Endpoint:** `GET /sync/status`
*   **Response (200 OK):** Objeto `SyncStatus`.
    ```json
    {
        "last_sync": "2025-05-26T14:00:00Z",
        "pending_ops": 5,
        "conflicts": 0,
        "status": "SYNCED", // SYNCED, PENDING, ERROR, SYNCING, OFFLINE
        "error_msg": "",
        "connected_to": "wss://electric-sql.example.com/ws/sync",
        "bandwidth": "1.2 Mbps",
        "queue_size": 0,
        "sync_speed": 10.5, // records/sec
        "last_error": null
    }
    ```

### 11.2. Forçar Sincronização

*   **Endpoint:** `POST /sync/force`
*   **Response (200 OK):** `{"message": "Sincronização forçada iniciada"}`
*   **Responses de Erro:** `500 Internal Server Error` se a sincronização falhar ao iniciar.

---

## 12. Health Check

Endpoint público para verificar a saúde do backend.

### 12.1. Verificar Saúde do Sistema

*   **Endpoint:** `GET /health`
*   **Descrição:** Retorna o status do backend e serviços dependentes.
*   **Response (200 OK):**
    ```json
    {
        "status": "ok",
        "message": "AgroNexus Backend is running",
        "version": "1.0.0",
        "timestamp": "2025-05-26T00:00:00Z", // Timestamp da build/deploy ou atual
        "services": {
            "database": "connected",
            "weather": "available",
            "electric_sql": "available" // ou "disabled" se não configurado
        },
        "endpoints": { /* ... lista de grupos de endpoints ... */ }
    }
    ```

---

**Notas Adicionais:**

*   **Tipos Decimais:** Campos numéricos que representam valores monetários, áreas, quantidades precisas são geralmente strings no JSON para manter a precisão decimal (ex: "100.50"). O backend os manipula como `decimal.Decimal`. O frontend deve tratar esses campos como strings ou usar bibliotecas de alta precisão.
*   **Datas:** Todas as datas e horas são em formato ISO8601 UTC (ex: `2025-05-26T14:30:00Z`).
*   **UUIDs:** IDs são geralmente UUIDs no formato string.
*   **Paginação:** Respostas de listagem incluem um objeto `pagination` com metadados.
*   **Validação:** `binding` tags nos structs de request no backend (ex: `binding:"required,email"`) indicam regras de validação. Erros de validação geralmente resultam em `400 Bad Request` com detalhes.
*   **Respostas de Erro Comuns:**
    *   `400 Bad Request`: Requisição malformada ou dados inválidos.
    *   `401 Unauthorized`: Autenticação necessária ou falhou.
    *   `403 Forbidden`: Autenticado, mas sem permissão para o recurso.
    *   `404 Not Found`: Recurso não encontrado.
    *   `500 Internal Server Error`: Erro inesperado no servidor.
    As respostas de erro geralmente seguem o formato: `{"error": "Mensagem de erro", "details": "..."}`.
```
