# AgroNexus API Test Collection

Este arquivo contém exemplos de requests para testar todas as APIs do backend AgroNexus.

## 🔧 Configuração

Base URL: `http://localhost:8080/api/v1`

## 📋 Testes Sequenciais

### 1. Health Check

```bash
curl -X GET http://localhost:8080/api/v1/health
```

### 2. Registro de Usuário

```bash
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "João Silva",
    "email": "joao@agronexus.com",
    "senha": "senha123",
    "telefone": "+5511999999999"
  }'
```

### 3. Login (salve o token retornado)

```bash
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "joao@agronexus.com",
    "senha": "senha123"
  }'
```

**Resposta esperada:**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid-here",
    "nome": "João Silva",
    "email": "joao@agronexus.com"
  }
}
```

### 4. Definir Token (use o token do login)

```bash
export TOKEN="seu_token_jwt_aqui"
```

### 5. Perfil do Usuário

```bash
curl -X GET http://localhost:8080/api/v1/auth/profile \
  -H "Authorization: Bearer $TOKEN"
```

## 🏡 Talhões (Fazendas)

### Criar Talhão

```bash
curl -X POST http://localhost:8080/api/v1/talhoes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Talhão Norte",
    "area": 50.5,
    "localizacao": "Norte da propriedade",
    "cultura": "Soja",
    "data_plantio": "2024-03-15T00:00:00Z"
  }'
```

### Listar Talhões

```bash
curl -X GET http://localhost:8080/api/v1/talhoes \
  -H "Authorization: Bearer $TOKEN"
```

### Obter Estatísticas de Talhões

```bash
curl -X GET http://localhost:8080/api/v1/talhoes/estatisticas \
  -H "Authorization: Bearer $TOKEN"
```

## 📦 Estoque

### Criar Item de Estoque

```bash
curl -X POST http://localhost:8080/api/v1/estoque/itens \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Sementes de Soja",
    "categoria": "sementes",
    "quantidade": 1000,
    "unidade": "kg",
    "preco_unitario": 15.50,
    "estoque_minimo": 100,
    "localizacao": "Galpão A"
  }'
```

### Criar Movimentação de Estoque

```bash
curl -X POST http://localhost:8080/api/v1/estoque/movimentacoes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "item_id": "uuid-do-item-criado",
    "tipo": "saida",
    "quantidade": 50,
    "motivo": "Plantio do Talhão Norte",
    "responsavel": "João Silva"
  }'
```

### Listar Itens de Estoque

```bash
curl -X GET http://localhost:8080/api/v1/estoque/itens \
  -H "Authorization: Bearer $TOKEN"
```

### Obter Alertas de Estoque

```bash
curl -X GET http://localhost:8080/api/v1/estoque/alertas \
  -H "Authorization: Bearer $TOKEN"
```

### Estatísticas de Estoque

```bash
curl -X GET http://localhost:8080/api/v1/estoque/estatisticas \
  -H "Authorization: Bearer $TOKEN"
```

## 📅 Tarefas

### Criar Tarefa

```bash
curl -X POST http://localhost:8080/api/v1/tarefas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "titulo": "Irrigação Talhão Norte",
    "descricao": "Verificar sistema de irrigação",
    "data_inicio": "2024-06-01T08:00:00Z",
    "data_fim": "2024-06-01T10:00:00Z",
    "prioridade": "alta",
    "categoria": "irrigacao",
    "talhao_id": "uuid-do-talhao-criado"
  }'
```

### Listar Tarefas

```bash
curl -X GET http://localhost:8080/api/v1/tarefas \
  -H "Authorization: Bearer $TOKEN"
```

### Atualizar Status da Tarefa

```bash
curl -X PATCH http://localhost:8080/api/v1/tarefas/uuid-da-tarefa/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "concluida"
  }'
```

### Visualização de Calendário

```bash
curl -X GET "http://localhost:8080/api/v1/tarefas/calendario?mes=6&ano=2024" \
  -H "Authorization: Bearer $TOKEN"
```

## 🌤️ Clima e Irrigação

### Adicionar Dados Climáticos

```bash
curl -X POST http://localhost:8080/api/v1/clima/dados \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "temperatura": 25.5,
    "umidade": 65.0,
    "pressao_atmosferica": 1013.2,
    "velocidade_vento": 12.0,
    "precipitacao": 0.0,
    "data_coleta": "2024-06-01T12:00:00Z"
  }'
```

### Criar Sistema de Irrigação

```bash
curl -X POST http://localhost:8080/api/v1/clima/irrigacao \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Irrigação Norte",
    "tipo": "gotejamento",
    "vazao": 100.0,
    "area_cobertura": 50.5,
    "status": "ativo",
    "talhao_id": "uuid-do-talhao-criado"
  }'
```

### Ativar Sistema de Irrigação

```bash
curl -X POST http://localhost:8080/api/v1/clima/irrigacao/uuid-do-sistema/ativar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "tempo_execucao": 60
  }'
```

### Criar Alerta Climático

```bash
curl -X POST http://localhost:8080/api/v1/clima/alertas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "tipo": "geada",
    "severidade": "alta",
    "descricao": "Risco de geada para amanhã",
    "data_inicio": "2024-06-02T02:00:00Z",
    "data_fim": "2024-06-02T08:00:00Z"
  }'
```

## 📊 Relatórios e Analytics

### Gerar Relatório

```bash
curl -X POST http://localhost:8080/api/v1/relatorios \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "titulo": "Relatório Mensal - Junho 2024",
    "tipo": "producao",
    "periodo_inicio": "2024-06-01T00:00:00Z",
    "periodo_fim": "2024-06-30T23:59:59Z",
    "parametros": {
      "incluir_estoque": true,
      "incluir_tarefas": true,
      "incluir_clima": true
    }
  }'
```

### Obter KPIs

```bash
curl -X GET http://localhost:8080/api/v1/analytics/kpis \
  -H "Authorization: Bearer $TOKEN"
```

### Listar Relatórios

```bash
curl -X GET http://localhost:8080/api/v1/relatorios \
  -H "Authorization: Bearer $TOKEN"
```

## ⚙️ Configurações

### Obter Configurações

```bash
curl -X GET http://localhost:8080/api/v1/config \
  -H "Authorization: Bearer $TOKEN"
```

### Atualizar Configurações

```bash
curl -X PUT http://localhost:8080/api/v1/config \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "notificacao_email": true,
    "alertas_clima": true,
    "idioma_interface": "pt-BR",
    "timezone_usuario": "America/Sao_Paulo"
  }'
```

### Exportar Configurações

```bash
curl -X GET http://localhost:8080/api/v1/config/export \
  -H "Authorization: Bearer $TOKEN" \
  -o configuracoes_backup.json
```

### Obter Preferências de Notificação

```bash
curl -X GET http://localhost:8080/api/v1/config/notificacoes \
  -H "Authorization: Bearer $TOKEN"
```

## 🧪 Script de Teste Completo

Salve este script como `test_api.sh` e execute:

```bash
#!/bin/bash

BASE_URL="http://localhost:8080/api/v1"

echo "🚀 Testando AgroNexus API..."

# Health check
echo "1. Health check..."
curl -s $BASE_URL/health | jq .

# Registro
echo -e "\n2. Registrando usuário..."
curl -s -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Teste User",
    "email": "teste@agronexus.com",
    "senha": "teste123",
    "telefone": "+5511999999999"
  }' | jq .

# Login e capturar token
echo -e "\n3. Fazendo login..."
TOKEN=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "teste@agronexus.com",
    "senha": "teste123"
  }' | jq -r .token)

echo "Token: $TOKEN"

# Perfil
echo -e "\n4. Obtendo perfil..."
curl -s -X GET $BASE_URL/auth/profile \
  -H "Authorization: Bearer $TOKEN" | jq .

# Criar talhão
echo -e "\n5. Criando talhão..."
TALHAO_ID=$(curl -s -X POST $BASE_URL/talhoes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Talhão Teste",
    "area": 10.0,
    "cultura": "Milho"
  }' | jq -r .id)

echo "Talhão ID: $TALHAO_ID"

# KPIs
echo -e "\n6. Obtendo KPIs..."
curl -s -X GET $BASE_URL/analytics/kpis \
  -H "Authorization: Bearer $TOKEN" | jq .

echo -e "\n✅ Testes concluídos!"
```

Execute com:

```bash
chmod +x test_api.sh
./test_api.sh
```

## 📱 Testando com Aplicativos

### Postman

Importe a coleção usando a base URL `http://localhost:8080/api/v1`

### Insomnia

Use os endpoints acima para criar requests no Insomnia

### HTTPie

Exemplo com HTTPie:

```bash
# Health check
http GET localhost:8080/api/v1/health

# Login
http POST localhost:8080/api/v1/auth/login email=teste@agronexus.com senha=teste123

# Perfil (com token)
http GET localhost:8080/api/v1/auth/profile Authorization:"Bearer $TOKEN"
```

## 🔍 Validação de Respostas

### Respostas de Sucesso

- Status 200: Operação bem-sucedida
- Status 201: Recurso criado
- Status 204: Operação bem-sucedida sem conteúdo

### Respostas de Erro

- Status 400: Dados inválidos
- Status 401: Não autorizado
- Status 404: Recurso não encontrado
- Status 500: Erro interno do servidor

### Estrutura de Erro Padrão

```json
{
  "error": "Mensagem do erro"
}
```

## 📝 Notas Importantes

1. **Token JWT**: Expira em 24 horas por padrão
2. **UUIDs**: Todos os IDs são UUIDs v4
3. **Timestamps**: Formato ISO 8601 (RFC 3339)
4. **Paginação**: Use parâmetros `page` e `limit` quando disponível
5. **Filtros**: Use parâmetros de query para filtrar resultados
