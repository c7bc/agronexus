#!/bin/bash

# Script para configurar o banco de dados PostgreSQL
# Este script deve ser executado depois de instalar PostgreSQL

echo "🚀 Configurando banco de dados AgroNexus..."

# Verificar se PostgreSQL está instalado
if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL não está instalado. Por favor, instale PostgreSQL primeiro:"
    echo "   Ubuntu/Debian: sudo apt-get install postgresql postgresql-contrib"
    echo "   CentOS/RHEL: sudo yum install postgresql postgresql-server"
    echo "   macOS: brew install postgresql"
    exit 1
fi

# Verificar se PostgreSQL está rodando
if ! sudo systemctl is-active --quiet postgresql; then
    echo "🔄 Iniciando PostgreSQL..."
    sudo systemctl start postgresql
    sudo systemctl enable postgresql
fi

# Criar usuário e banco de dados
echo "🔧 Criando usuário e banco de dados..."

sudo -u postgres psql << EOF
-- Criar usuário se não existir
DO \$\$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'agronexus_user') THEN
        CREATE USER agronexus_user WITH PASSWORD 'agronexus_password';
    END IF;
END
\$\$;

-- Criar banco de dados se não existir
SELECT 'CREATE DATABASE agronexus_db OWNER agronexus_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'agronexus_db')\gexec

-- Conceder privilégios
GRANT ALL PRIVILEGES ON DATABASE agronexus_db TO agronexus_user;
ALTER USER agronexus_user CREATEDB;

\q
EOF

echo "✅ Banco de dados configurado com sucesso!"
echo "📋 Configurações:"
echo "   Database: agronexus_db"
echo "   User: agronexus_user"
echo "   Password: agronexus_password"
echo "   Host: localhost"
echo "   Port: 5432"
echo ""
echo "🏃 Para executar o backend:"
echo "   cd /home/usuario/Downloads/agronexus/backend"
echo "   go run main.go"
echo ""
echo "🌐 O servidor estará disponível em:"
echo "   http://localhost:8080/api/v1/health"
