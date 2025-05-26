#!/bin/bash

# Script simples para inicializar o AgroNexus Backend

echo "🌾 Iniciando AgroNexus Backend..."

# Navegar para o diretório correto
cd /home/usuario/Downloads/agronexus/backend

# Verificar se Go está instalado
if ! command -v go &> /dev/null; then
    echo "❌ Go não está instalado"
    exit 1
fi

# Instalar dependências
echo "📦 Instalando dependências..."
go mod tidy

# Verificar se PostgreSQL está rodando via Docker
echo "🗄️  Verificando PostgreSQL..."
if ! docker ps | grep -q agronexus-postgres; then
    echo "🚀 Iniciando PostgreSQL..."
    docker-compose up -d postgres
    sleep 10
fi

# Compilar e executar
echo "🔨 Compilando aplicação..."
go run main.go
