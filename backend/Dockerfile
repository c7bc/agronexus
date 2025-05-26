FROM golang:1.21-alpine AS builder

# Instalar dependências necessárias
RUN apk add --no-cache git

# Configurar diretório de trabalho
WORKDIR /app

# Copiar arquivos de dependências
COPY go.mod go.sum ./

# Baixar dependências
RUN go mod download

# Copiar código fonte
COPY . .

# Compilar aplicação
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o agronexus-backend main.go

# Imagem final
FROM alpine:latest

# Instalar certificados SSL
RUN apk --no-cache add ca-certificates

# Criar usuário não-root
RUN adduser -D -s /bin/sh agronexus

# Configurar diretório de trabalho
WORKDIR /home/agronexus/

# Copiar binário da imagem builder
COPY --from=builder /app/agronexus-backend .

# Copiar arquivo .env
COPY .env .

# Dar permissões para o usuário
RUN chown agronexus:agronexus agronexus-backend
RUN chmod +x agronexus-backend

# Usar usuário não-root
USER agronexus

# Expor porta
EXPOSE 8080

# Comando para executar
CMD ["./agronexus-backend"]
