# AgroNexus

Aplicação web para organizar a rotina de uma fazenda. O painel reúne talhões, agenda de atividades, estoque, clima e irrigação. O cadastro cria uma conta gratuita e grava os dados iniciais da fazenda no PostgreSQL.

| Camada | Implementação |
| --- | --- |
| Interface | Next.js App Router, React, TypeScript e Tailwind CSS |
| Formulários | React Hook Form e Zod no cadastro. A API também valida os dados. |
| Estado | TanStack Query para dados remotos e Zustand para estado de sessão e interface |
| API | Go, Gin, GORM e PostgreSQL |

## Executar localmente

Use Node.js 22 ou mais recente com npm e Docker Compose. Crie credenciais locais no terminal antes de iniciar qualquer serviço.

```sh
export DB_PASSWORD="$(openssl rand -hex 24)"
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose -f backend/docker-compose.yml up --build -d
curl --fail http://localhost:8080/api/v1/health

cd frontend
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000), cadastre uma conta de teste e siga para o painel. Use o endereço `localhost` no frontend para corresponder à origem configurada no CORS. Se as portas estiverem ocupadas, configure `DB_LOCAL_PORT` e `API_LOCAL_PORT` antes de subir o Compose e use `NEXT_PUBLIC_API_URL` para apontar o frontend para a API, incluindo o sufixo `/api/v1`.

Para rodar a API sem Docker, use Go 1.24.3 ou mais recente e um PostgreSQL local. Configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` e `JWT_SECRET`. Execute `go run .` na pasta `backend`.

## Onde revisar

- [Cadastro](frontend/app/cadastro/page.tsx) e [schema](frontend/lib/registration.ts). O formulário valida antes do envio e apresenta erros associados aos campos. A conta só é aberta após a resposta da API.
- [Layout do painel](frontend/components/dashboard/shell.tsx) e [cliente da API](frontend/lib/api-client.ts). A navegação funciona em telas estreitas. Respostas 401 concorrentes compartilham a renovação de sessão no navegador.
- [Autenticação da API](backend/handlers/auth.go) e [proteção de rotas](backend/middleware/middleware.go). O backend verifica cada acesso, renova o token em transação e invalida o token de renovação no logout.

## Verificações

```sh
(cd frontend && npm ci && npm run lint && npm run typecheck && npm run build)
(cd backend && go test ./... && go vet ./...)
```

No ambiente local, confira a jornada de cadastro, entrada, atualização da página e saída. O servidor usa tokens de portador. A sessão desta versão fica no navegador. O PWA contém cache local experimental. O marketplace, o faturamento e a sincronização distribuída não fazem parte da demonstração verificada.
