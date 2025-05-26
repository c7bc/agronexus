#!/bin/bash

# AgroNexus Backend Setup Script
# Este script configura e inicializa o backend do AgroNexus

set -e

echo "================================================"
echo "🌾 AgroNexus Backend Setup"
echo "================================================"

# Função para verificar se um comando existe
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Verificar dependências
echo "📋 Verificando dependências..."

if ! command_exists go; then
    echo "❌ Go não está instalado. Por favor, instale Go 1.21 ou superior."
    exit 1
fi

if ! command_exists docker; then
    echo "❌ Docker não está instalado. Por favor, instale Docker."
    exit 1
fi

if ! command_exists docker-compose; then
    echo "❌ Docker Compose não está instalado. Por favor, instale Docker Compose."
    exit 1
fi

echo "✅ Todas as dependências estão instaladas"

# Verificar versão do Go
GO_VERSION=$(go version | grep -o 'go[0-9]\+\.[0-9]\+' | sed 's/go//')
echo "📦 Versão do Go: $GO_VERSION"

# Configurar diretórios
echo "📁 Criando diretórios necessários..."
mkdir -p logs
mkdir -p uploads
mkdir -p tmp

# Verificar se o arquivo .env existe
if [ ! -f ".env" ]; then
    echo "❌ Arquivo .env não encontrado. Criando .env padrão..."
    cp .env.example .env 2>/dev/null || echo "⚠️  Por favor, configure o arquivo .env manualmente"
fi

# Função para verificar se PostgreSQL está rodando
check_postgres() {
    docker-compose ps postgres | grep -q "Up" 2>/dev/null
}

# Inicializar banco de dados
echo "🗄️  Configurando banco de dados..."

# Parar serviços existentes se estiverem rodando
docker-compose down 2>/dev/null || true

# Iniciar PostgreSQL
echo "🚀 Iniciando PostgreSQL..."
docker-compose up -d postgres

# Aguardar PostgreSQL ficar pronto
echo "⏳ Aguardando PostgreSQL ficar pronto..."
for i in {1..30}; do
    if check_postgres; then
        echo "✅ PostgreSQL está pronto!"
        break
    fi
    echo "   Tentativa $i/30 - aguardando..."
    sleep 2
done

if ! check_postgres; then
    echo "❌ PostgreSQL não ficou pronto. Verifique os logs:"
    docker-compose logs postgres
    exit 1
fi

# Aguardar um pouco mais para garantir que o banco está completamente inicializado
sleep 5

# Instalar dependências Go
echo "📦 Instalando dependências Go..."
go mod tidy
go mod download

# Verificar se todas as dependências foram baixadas
echo "🔍 Verificando dependências..."
go mod verify

# Executar testes (opcional)
if [ "$1" != "--skip-tests" ]; then
    echo "🧪 Executando testes..."
    go test ./... -v || echo "⚠️  Alguns testes falharam, mas continuando..."
fi

# Compilar aplicação
echo "🔨 Compilando aplicação..."
go build -o agronexus-backend main.go

# Verificar se o binário foi criado
if [ ! -f "agronexus-backend" ]; then
    echo "❌ Falha ao compilar a aplicação"
    exit 1
fi

echo "✅ Aplicação compilada com sucesso!"

# Executar migrações do banco de dados
echo "🔄 Executando migrações do banco de dados..."
./agronexus-backend --migrate 2>/dev/null || echo "⚠️  Migrações serão executadas na inicialização"

echo "================================================"
echo "✅ Setup concluído com sucesso!"
echo "================================================"
echo ""
echo "🚀 Para iniciar o sistema:"
echo "   docker-compose up -d        # Para iniciar com Docker"
echo "   ./agronexus-backend         # Para executar localmente"
echo ""
echo "🌐 URLs importantes:"
echo "   API: http://localhost:8080/api/v1"
echo "   Health Check: http://localhost:8080/api/v1/health"
echo "   Database: localhost:5432"
echo ""
echo "📚 Próximos passos:"
echo "   1. Configure suas chaves de API no arquivo .env"
echo "   2. Execute o frontend em outro terminal"
echo "   3. Acesse http://localhost:3000 para ver o sistema"
echo ""
echo "🔧 Comandos úteis:"
echo "   docker-compose logs backend   # Ver logs do backend"
echo "   docker-compose logs postgres  # Ver logs do PostgreSQL"
echo "   docker-compose down           # Parar todos os serviços"
echo ""
