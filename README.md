# AgroNexus

Painel web para acompanhar talhões, planejar atividades e consultar insumos da fazenda em uma única sessão.

![Painel do AgroNexus em uma fazenda de demonstração, capturado no aplicativo real.](docs/preview.webp)

<sub>Painel do AgroNexus em uma fazenda de demonstração, capturado no aplicativo real.</sub>

[Ver o estudo de caso](https://www.danielneri.pro/pt/work/agronexus) · [Código do frontend](frontend/) · [Código da API](backend/)

## O que dá para explorar

| Fluxo | O que a interface mostra |
| --- | --- |
| Cadastro | Cria a conta e registra o nome e a área inicial da fazenda. |
| Lavoura | Organiza áreas e cultivos por talhão. |
| Agenda e estoque | Separa o planejamento de atividades da consulta de insumos. |
| Clima e irrigação | Reúne informações de acompanhamento da propriedade. |

## Percurso para revisão

1. Abra o cadastro, envie um campo inválido e confira o erro junto ao campo.
2. Cadastre uma fazenda fictícia, entre no painel e alterne entre Lavoura, Agenda e Estoque.
3. Atualize a página para conferir a sessão. Ao sair, o navegador volta para o login e a API invalida o token de renovação.

## Como o projeto se organiza

| Camada | Pontos de entrada |
| --- | --- |
| Interface | [Next.js App Router e React](frontend/app/) com TypeScript, Tailwind CSS e TanStack Query. |
| Cadastro | [Formulário](frontend/app/cadastro/page.tsx) e [schema Zod](frontend/lib/registration.ts) integrados com React Hook Form. |
| Sessão | [Cliente HTTP](frontend/lib/api-client.ts), [rotas de autenticação](backend/handlers/auth.go) e [middleware](backend/middleware/middleware.go). |
| API e dados | [Go, Gin e GORM](backend/go.mod) com PostgreSQL. |

## Executar localmente

Use Node.js 22 ou mais recente, npm e Docker Compose. Os comandos abaixo geram segredos apenas para o ambiente local.

~~~sh
export DB_PASSWORD="$(openssl rand -hex 24)"
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose -f backend/docker-compose.yml up --build -d
curl --fail http://localhost:8080/api/v1/health

cd frontend
npm ci
npm run dev
~~~

Abra [localhost:3000](http://localhost:3000). Para trocar as portas, configure `API_LOCAL_PORT` e `DB_LOCAL_PORT` no Compose e aponte `NEXT_PUBLIC_API_URL` para o novo endereço, com o sufixo `/api/v1`. Use a mesma origem do frontend na configuração de CORS. A [documentação da API](backend/README.md) cobre a execução sem Docker.

## Lavoura

O [serviço de talhões](frontend/lib/services/talhao.service.ts) converte os decimais da API na entrada do frontend. O [agregado de lavoura](backend/handlers/talhao.go) calcula a área total e a distribuição por cultura no PostgreSQL, para que a paginação da lista não altere os indicadores.

## Verificações

~~~sh
(cd frontend && npm run lint && npm run typecheck && npm test && npm run build)
(cd backend && go test ./... && go vet ./...)
~~~

A jornada de cadastro, atualização de sessão e saída foi testada em Chromium com viewport de 390 px e um PostgreSQL descartável. O modo offline é experimental. Marketplace, faturamento e sincronização distribuída ficam fora do percurso demonstrado.
