#!/bin/bash

# Script de teste da API AgroNexus
# Executa testes básicos para verificar se todas as funcionalidades estão funcionando

BASE_URL="http://localhost:8080/api/v1"
BOLD='\033[1m'
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Função para imprimir mensagens coloridas
print_step() {
    echo -e "${BOLD}${YELLOW}$1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

# Verificar se jq está instalado
if ! command -v jq &> /dev/null; then
    print_error "jq não está instalado. Instale com: sudo apt-get install jq"
    exit 1
fi

echo -e "${BOLD}🚀 Testando AgroNexus API...${NC}\n"

# Verificar se o servidor está rodando
print_step "1. Verificando se o servidor está rodando..."
if curl -s --connect-timeout 5 $BASE_URL/health > /dev/null; then
    print_success "Servidor está rodando"
else
    print_error "Servidor não está respondendo em $BASE_URL"
    print_info "Certifique-se de que o backend está rodando: go run main.go"
    exit 1
fi

# Health check
print_step "2. Testando health check..."
HEALTH_RESPONSE=$(curl -s $BASE_URL/health)
if echo $HEALTH_RESPONSE | jq -e '.status == "ok"' > /dev/null; then
    print_success "Health check OK"
else
    print_error "Health check falhou"
    echo $HEALTH_RESPONSE
fi

# Registrar usuário de teste
print_step "3. Registrando usuário de teste..."
REGISTER_RESPONSE=$(curl -s -X POST $BASE_URL/auth/register \
    -H "Content-Type: application/json" \
    -d '{
        "nome": "Teste User",
        "email": "teste@agronexus.com",
        "senha": "teste123",
        "telefone": "+5511999999999"
    }')

if echo $REGISTER_RESPONSE | jq -e '.user.id' > /dev/null; then
    print_success "Usuário registrado com sucesso"
    USER_ID=$(echo $REGISTER_RESPONSE | jq -r '.user.id')
    print_info "User ID: $USER_ID"
elif echo $REGISTER_RESPONSE | grep -q "já existe"; then
    print_info "Usuário já existe, continuando..."
else
    print_error "Falha no registro"
    echo $REGISTER_RESPONSE | jq .
fi

# Login e capturar token
print_step "4. Fazendo login..."
LOGIN_RESPONSE=$(curl -s -X POST $BASE_URL/auth/login \
    -H "Content-Type: application/json" \
    -d '{
        "email": "teste@agronexus.com",
        "senha": "teste123"
    }')

TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.token')
if [ "$TOKEN" != "null" ] && [ "$TOKEN" != "" ]; then
    print_success "Login realizado com sucesso"
    print_info "Token obtido (primeiros 50 caracteres): ${TOKEN:0:50}..."
else
    print_error "Falha no login"
    echo $LOGIN_RESPONSE | jq .
    exit 1
fi

# Testar perfil do usuário
print_step "5. Obtendo perfil do usuário..."
PROFILE_RESPONSE=$(curl -s -X GET $BASE_URL/auth/profile \
    -H "Authorization: Bearer $TOKEN")

if echo $PROFILE_RESPONSE | jq -e '.nome' > /dev/null; then
    print_success "Perfil obtido com sucesso"
    USER_NAME=$(echo $PROFILE_RESPONSE | jq -r '.nome')
    print_info "Nome do usuário: $USER_NAME"
else
    print_error "Falha ao obter perfil"
    echo $PROFILE_RESPONSE | jq .
fi

# Criar talhão de teste
print_step "6. Criando talhão de teste..."
TALHAO_RESPONSE=$(curl -s -X POST $BASE_URL/talhoes \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "nome": "Talhão Teste API",
        "area": 25.5,
        "localizacao": "Norte da propriedade",
        "cultura": "Soja"
    }')

TALHAO_ID=$(echo $TALHAO_RESPONSE | jq -r '.id')
if [ "$TALHAO_ID" != "null" ] && [ "$TALHAO_ID" != "" ]; then
    print_success "Talhão criado com sucesso"
    print_info "Talhão ID: $TALHAO_ID"
else
    print_error "Falha ao criar talhão"
    echo $TALHAO_RESPONSE | jq .
fi

# Listar talhões
print_step "7. Listando talhões..."
TALHOES_RESPONSE=$(curl -s -X GET $BASE_URL/talhoes \
    -H "Authorization: Bearer $TOKEN")

TALHOES_COUNT=$(echo $TALHOES_RESPONSE | jq '. | length')
if [ "$TALHOES_COUNT" != "null" ] && [ "$TALHOES_COUNT" -gt 0 ]; then
    print_success "Talhões listados: $TALHOES_COUNT"
else
    print_error "Falha ao listar talhões"
    echo $TALHOES_RESPONSE | jq .
fi

# Criar item de estoque
print_step "8. Criando item de estoque..."
ESTOQUE_RESPONSE=$(curl -s -X POST $BASE_URL/estoque/itens \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "nome": "Sementes de Soja Teste",
        "categoria": "sementes",
        "quantidade": 500,
        "unidade": "kg",
        "preco_unitario": 12.50,
        "estoque_minimo": 50,
        "localizacao": "Galpão A"
    }')

ESTOQUE_ITEM_ID=$(echo $ESTOQUE_RESPONSE | jq -r '.id')
if [ "$ESTOQUE_ITEM_ID" != "null" ] && [ "$ESTOQUE_ITEM_ID" != "" ]; then
    print_success "Item de estoque criado"
    print_info "Item ID: $ESTOQUE_ITEM_ID"
else
    print_error "Falha ao criar item de estoque"
    echo $ESTOQUE_RESPONSE | jq .
fi

# Criar tarefa
print_step "9. Criando tarefa..."
TAREFA_RESPONSE=$(curl -s -X POST $BASE_URL/tarefas \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "titulo": "Irrigação Teste",
        "descricao": "Teste do sistema de irrigação",
        "data_inicio": "2024-06-01T08:00:00Z",
        "data_fim": "2024-06-01T10:00:00Z",
        "prioridade": "media",
        "categoria": "irrigacao"
    }')

TAREFA_ID=$(echo $TAREFA_RESPONSE | jq -r '.id')
if [ "$TAREFA_ID" != "null" ] && [ "$TAREFA_ID" != "" ]; then
    print_success "Tarefa criada"
    print_info "Tarefa ID: $TAREFA_ID"
else
    print_error "Falha ao criar tarefa"
    echo $TAREFA_RESPONSE | jq .
fi

# Obter KPIs
print_step "10. Obtendo KPIs..."
KPIS_RESPONSE=$(curl -s -X GET $BASE_URL/analytics/kpis \
    -H "Authorization: Bearer $TOKEN")

if echo $KPIS_RESPONSE | jq -e '.total_talhoes' > /dev/null; then
    print_success "KPIs obtidos com sucesso"
    TOTAL_TALHOES=$(echo $KPIS_RESPONSE | jq -r '.total_talhoes')
    print_info "Total de talhões: $TOTAL_TALHOES"
else
    print_error "Falha ao obter KPIs"
    echo $KPIS_RESPONSE | jq .
fi

# Testar configurações
print_step "11. Testando configurações..."
CONFIG_RESPONSE=$(curl -s -X GET $BASE_URL/config \
    -H "Authorization: Bearer $TOKEN")

if echo $CONFIG_RESPONSE | jq -e '.notificacao_email' > /dev/null; then
    print_success "Configurações obtidas com sucesso"
else
    print_error "Falha ao obter configurações"
    echo $CONFIG_RESPONSE | jq .
fi

# Adicionar dados climáticos
print_step "12. Adicionando dados climáticos..."
CLIMA_RESPONSE=$(curl -s -X POST $BASE_URL/clima/dados \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "temperatura": 24.5,
        "umidade": 70.0,
        "pressao_atmosferica": 1013.2,
        "velocidade_vento": 10.0,
        "precipitacao": 0.0
    }')

CLIMA_ID=$(echo $CLIMA_RESPONSE | jq -r '.id')
if [ "$CLIMA_ID" != "null" ] && [ "$CLIMA_ID" != "" ]; then
    print_success "Dados climáticos adicionados"
else
    print_error "Falha ao adicionar dados climáticos"
    echo $CLIMA_RESPONSE | jq .
fi

# Gerar relatório
print_step "13. Gerando relatório..."
RELATORIO_RESPONSE=$(curl -s -X POST $BASE_URL/relatorios \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "titulo": "Relatório de Teste API",
        "tipo": "geral",
        "periodo_inicio": "2024-06-01T00:00:00Z",
        "periodo_fim": "2024-06-30T23:59:59Z"
    }')

RELATORIO_ID=$(echo $RELATORIO_RESPONSE | jq -r '.id')
if [ "$RELATORIO_ID" != "null" ] && [ "$RELATORIO_ID" != "" ]; then
    print_success "Relatório gerado"
else
    print_error "Falha ao gerar relatório"
    echo $RELATORIO_RESPONSE | jq .
fi

# Resumo final
echo -e "\n${BOLD}📊 Resumo dos Testes:${NC}"
echo -e "✅ Funcionalidades testadas:"
echo -e "   - Health check"
echo -e "   - Autenticação (registro e login)"
echo -e "   - Gestão de talhões"
echo -e "   - Controle de estoque"
echo -e "   - Gerenciamento de tarefas"
echo -e "   - Dados climáticos"
echo -e "   - Relatórios"
echo -e "   - Configurações"
echo -e "   - KPIs e analytics"

echo -e "\n${GREEN}🎉 Todos os testes básicos foram executados!${NC}"
echo -e "${YELLOW}ℹ️  Para testes mais detalhados, consulte o arquivo API_TESTS.md${NC}"
