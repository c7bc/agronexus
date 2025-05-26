# 🚀 Guia de Deploy - AgroNexus Backend

Este guia fornece instruções completas para fazer deploy do backend AgroNexus em diferentes ambientes.

## 📋 Pré-requisitos

- Docker e Docker Compose
- PostgreSQL (se não usar Docker)
- Go 1.21+ (para desenvolvimento)

## 🐳 Deploy com Docker (Recomendado)

### 1. Deploy Completo com Docker Compose

```bash
# Clone ou navegue até o diretório do projeto
cd /home/usuario/Downloads/agronexus/backend

# Iniciar todos os serviços
docker-compose up -d

# Verificar logs
docker-compose logs -f backend
```

### 2. Serviços Incluídos

- **PostgreSQL**: Banco de dados na porta 5432
- **Backend**: API REST na porta 8080
- **PgAdmin**: Interface web na porta 5050 (opcional)

### 3. Verificar Deploy

```bash
# Health check
curl http://localhost:8080/api/v1/health

# Logs do backend
docker-compose logs backend

# Status dos serviços
docker-compose ps
```

### 4. Parar Serviços

```bash
# Parar todos os serviços
docker-compose down

# Parar e remover volumes (CUIDADO: remove dados do banco)
docker-compose down -v
```

## 🔧 Deploy Manual

### 1. Configurar PostgreSQL

```bash
# Instalar PostgreSQL
sudo apt-get install postgresql postgresql-contrib

# Executar script de configuração
./scripts/setup_database.sh
```

### 2. Configurar Ambiente

```bash
# Copiar e editar arquivo de configuração
cp .env.example .env
nano .env
```

### 3. Compilar e Executar

```bash
# Instalar dependências
go mod tidy

# Compilar
go build -o agronexus-backend main.go

# Executar
./agronexus-backend
```

## ☁️ Deploy em Produção

### 1. AWS EC2

```bash
# Conectar na instância
ssh -i sua-chave.pem ubuntu@seu-ip-ec2

# Instalar Docker
sudo apt-get update
sudo apt-get install docker.io docker-compose

# Clonar projeto
git clone https://github.com/seu-usuario/agronexus.git
cd agronexus/backend

# Configurar variáveis de produção
nano .env
# Alterar:
# - GIN_MODE=release
# - JWT_SECRET para um valor seguro
# - Configurações de banco se necessário

# Deploy
docker-compose up -d

# Configurar proxy reverso (Nginx)
sudo apt-get install nginx
```

### 2. Configuração Nginx

```nginx
# /etc/nginx/sites-available/agronexus
server {
    listen 80;
    server_name seu-dominio.com;

    location /api/ {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Ativar configuração
sudo ln -s /etc/nginx/sites-available/agronexus /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 3. SSL com Let's Encrypt

```bash
# Instalar Certbot
sudo apt-get install certbot python3-certbot-nginx

# Obter certificado
sudo certbot --nginx -d seu-dominio.com
```

## 🌊 Deploy com DigitalOcean

### 1. Droplet Setup

```bash
# Criar droplet Ubuntu 22.04
# Conectar via SSH

# Instalar Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
sudo usermod -aG docker $USER

# Instalar Docker Compose
sudo apt-get install docker-compose

# Deploy do projeto
git clone https://github.com/seu-usuario/agronexus.git
cd agronexus/backend
docker-compose up -d
```

## 🔒 Configurações de Segurança

### 1. Variáveis de Ambiente Seguras

```bash
# Gerar JWT secret seguro
openssl rand -base64 64

# Configurar no .env
JWT_SECRET=seu_jwt_secret_super_seguro_gerado
```

### 2. Firewall

```bash
# UFW (Ubuntu)
sudo ufw enable
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw allow 8080  # Apenas se necessário acesso direto
```

### 3. Backup do Banco

```bash
# Script de backup
#!/bin/bash
BACKUP_DIR="/backup/postgres"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

docker exec agronexus-postgres pg_dump -U agronexus_user agronexus_db > \
    $BACKUP_DIR/agronexus_backup_$DATE.sql

# Manter apenas os últimos 7 backups
find $BACKUP_DIR -name "*.sql" -mtime +7 -delete
```

## 📊 Monitoramento

### 1. Logs

```bash
# Logs do Docker Compose
docker-compose logs -f

# Logs específicos do backend
docker-compose logs -f backend

# Logs do PostgreSQL
docker-compose logs -f postgres
```

### 2. Health Checks

```bash
# Script de monitoramento
#!/bin/bash
HEALTH_URL="http://localhost:8080/api/v1/health"

if curl -f -s $HEALTH_URL > /dev/null; then
    echo "✅ Backend está rodando"
else
    echo "❌ Backend não está respondendo"
    # Reiniciar serviço se necessário
    docker-compose restart backend
fi
```

### 3. Métricas com Prometheus (Opcional)

```yaml
# docker-compose.monitoring.yml
version: '3.8'
services:
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
```

## 🔄 CI/CD com GitHub Actions

### 1. Workflow Deploy

```yaml
# .github/workflows/deploy.yml
name: Deploy AgroNexus Backend

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Deploy to server
        uses: appleboy/ssh-action@v0.1.4
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USERNAME }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd agronexus/backend
            git pull origin main
            docker-compose down
            docker-compose up -d --build
```

## 🛠️ Troubleshooting

### 1. Problemas Comuns

```bash
# Porta já em uso
sudo lsof -i :8080
sudo kill -9 PID

# Problemas de permissão Docker
sudo usermod -aG docker $USER
newgrp docker

# Banco não conecta
docker-compose logs postgres
docker-compose restart postgres
```

### 2. Reset Completo

```bash
# Parar tudo e limpar
docker-compose down -v
docker system prune -a
docker-compose up -d
```

## 📞 Suporte

### Logs de Debug

```bash
# Ativar modo debug
export GIN_MODE=debug

# Logs detalhados do banco
export DB_LOG_LEVEL=info

# Executar testes
./test_api.sh
```

### Verificação de Saúde

```bash
# Verificar serviços
docker-compose ps

# Verificar conectividade
telnet localhost 8080

# Verificar banco
docker exec -it agronexus-postgres psql -U agronexus_user -d agronexus_db -c "\dt"
```

---

## 🎯 Checklist de Deploy

- [ ] PostgreSQL configurado
- [ ] Variáveis de ambiente configuradas
- [ ] Backend compilando sem erros
- [ ] Health check respondendo
- [ ] Autenticação funcionando
- [ ] Testes da API passando
- [ ] Firewall configurado (produção)
- [ ] SSL configurado (produção)
- [ ] Backup configurado (produção)
- [ ] Monitoramento ativo (produção)

**✅ Deploy concluído com sucesso!**
