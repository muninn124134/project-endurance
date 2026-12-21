# Endurance Project

[English](README.md) | **Português (Brasil)**

O Endurance Project é uma plataforma de gestão de treinos multiesporte que conecta treinadores e
atletas.

Treinadores que acompanham pessoas à distância costumam montar o trabalho com planilhas,
aplicativos de mensagem e PDFs: o plano fica em um lugar, o feedback do atleta em outro, e
ninguém tem uma visão confiável do que foi realmente feito. O objetivo do Endurance Project é reunir
todo o ciclo (planejar, atribuir, executar, relatar, ajustar) em um só lugar, para ciclismo,
corrida, natação e qualquer outro esporte.

> **Estágio do projeto:** fundação. O monorepo, o ambiente de desenvolvimento e um
> **sistema de autenticação** completo e testado estão implementados. As funcionalidades de
> treino estão planejadas e são descritas abaixo como tal.

## Sumário

- [Objetivos](#objetivos)
- [Funcionalidades planejadas](#funcionalidades-planejadas)
- [Estado atual da implementação](#estado-atual-da-implementação)
- [Stack de tecnologia](#stack-de-tecnologia)
- [Arquitetura](#arquitetura)
- [Fluxo do produto](#fluxo-do-produto)
- [Fluxo de autenticação](#fluxo-de-autenticação)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Como começar](#como-começar)
- [Documentação da API](#documentação-da-api)
- [Segurança](#segurança)
- [Roadmap](#roadmap)
- [Como contribuir](#como-contribuir)

## Objetivos

- **Conectar treinadores e atletas.** A relação é muitos-para-muitos: um treinador gerencia
  vários atletas, um atleta pode trabalhar com vários treinadores, e uma mesma conta pode ser
  as duas coisas.
- **Centralizar a gestão de treinos.** Planos, treinos atribuídos, status de execução e
  feedback em um único sistema, em vez de ferramentas espalhadas.
- **Um backend, vários clientes.** Uma aplicação web e uma aplicação mobile (Android e iOS)
  consomem a mesma API.
- **Qualidade de engenharia.** O projeto também é uma demonstração de prática profissional:
  arquitetura limpa, segurança por padrão, testes automatizados e documentação honesta.

## Funcionalidades planejadas

Nenhum dos itens desta seção existe ainda.

- Relação treinador-atleta: convites, solicitações e aprovação pela parte que recebe.
- Sessões de treino individuais e modelos de treino reutilizáveis criados por treinadores.
- Atribuição de treinos a atletas e uma agenda de treinos para cada atleta.
- Status do treino registrado pelo atleta: concluído, parcialmente concluído ou não realizado.
- Feedback do atleta sobre cada sessão, revisado pelo treinador para ajustar o plano.
- Vários esportes: ciclismo, corrida, natação e esportes personalizados.
- Aplicativo mobile para Android e iOS.

## Estado atual da implementação

### Implementado

- Monorepo pnpm com TypeScript estrito, ESLint, Prettier e pipeline de CI (GitHub Actions).
- PostgreSQL via Docker Compose, schema e migrations do Prisma.
- API de autenticação: cadastro, login, access tokens, rotação de refresh tokens com detecção
  de reuso, logout, troca de senha e endpoint de perfil autenticado.
- Middlewares de segurança: Helmet, allowlist de CORS, rate limiting com contadores gravados
  no PostgreSQL (compartilhados por todas as instâncias da API), proteção contra CSRF,
  validação de entrada, tratamento centralizado de erros, validação do ambiente.
- Aplicação web: página de login, página de cadastro, rotas protegidas, dashboard básico
  mostrando o nome e os papéis do usuário, troca de senha, logout, renovação automática do
  access token e tratamento de sessão expirada.
- Build de produção da API (um único arquivo empacotado) e um `Dockerfile` multi-stage. O
  pacote de produção foi executado e testado localmente; **a imagem Docker em si ainda não
  foi construída** (o CI a constrói no primeiro push).
- 47 testes de integração (Vitest + Supertest) executados contra um banco PostgreSQL real e
  isolado.

### Funcionalidades planejadas

- Tudo o que está listado em [Funcionalidades planejadas](#funcionalidades-planejadas).
- Verificação de e-mail, redefinição de senha e autenticação multifator.
- Telas de autenticação no mobile (o contrato da API para elas já existe).
- Testes end-to-end (o Playwright está configurado com uma primeira spec, mas ainda não faz
  parte do CI).

### Infraestrutura futura

Nada abaixo está provisionado. O repositório não contém recursos Terraform e a aplicação
nunca foi implantada.

- AWS ECS Fargate (API), RDS PostgreSQL, S3, Secrets Manager e CloudWatch.
- Terraform para infraestrutura como código.
- Etapa de deploy no GitHub Actions.

## Stack de tecnologia

### Backend

| Tecnologia                       | Finalidade                                                              |
| -------------------------------- | ----------------------------------------------------------------------- |
| Node.js + TypeScript             | Runtime e linguagem; modo estrito em todo o projeto                     |
| Express 5                        | Framework HTTP; suporte nativo à propagação de erros assíncronos        |
| PostgreSQL 17                    | Banco relacional com as constraints das quais o modelo de dados depende |
| Prisma 7                         | Acesso ao banco com tipagem, consultas parametrizadas, migrations       |
| Zod                              | Validação em runtime de toda entrada externa e do ambiente              |
| Argon2id                         | Hash de senhas                                                          |
| JWT (jsonwebtoken)               | Access tokens de curta duração                                          |
| Helmet, cors, express-rate-limit | Headers de segurança, allowlist de origens, proteção contra força bruta |
| pino                             | Logs estruturados com ocultação de credenciais                          |

### Web

| Tecnologia            | Finalidade                                                              |
| --------------------- | ----------------------------------------------------------------------- |
| React 19 + Vite       | Biblioteca de UI e ferramenta de build / servidor de desenvolvimento    |
| React Router          | Roteamento no cliente e guardas de rota                                 |
| TanStack Query        | Estado do servidor: restauração de sessão, cache, ciclo das requisições |
| React Hook Form + Zod | Formulários validados com os mesmos schemas usados pela API             |
| Tailwind CSS 4        | Estilização                                                             |

### Mobile

| Tecnologia          | Finalidade                                               |
| ------------------- | -------------------------------------------------------- |
| React Native + Expo | Aplicativo Android e iOS (apenas a estrutura do projeto) |

### Ferramentas

| Tecnologia              | Finalidade                                                   |
| ----------------------- | ------------------------------------------------------------ |
| pnpm workspaces         | Gestão do monorepo                                           |
| Docker + Docker Compose | PostgreSQL local; imagem de produção da API                  |
| Vitest + Supertest      | Testes de integração contra a aplicação HTTP e o banco reais |
| Playwright              | Testes end-to-end (configurado, primeira spec escrita)       |
| ESLint + Prettier       | Análise estática e formatação                                |
| GitHub Actions          | Integração contínua                                          |

## Arquitetura

Caixas e setas sólidas existem hoje. **As tracejadas estão planejadas** e não foram
implementadas.

```mermaid
flowchart LR
    subgraph clients["Clientes"]
        web["React Web<br/>(implementado: telas de autenticação)"]
        mobile["React Native Mobile<br/>(apenas a estrutura)"]:::planned
    end

    subgraph local["Desenvolvimento local - implementado"]
        api["API Node.js<br/>monólito modular em Express"]
        pg[("PostgreSQL<br/>Docker Compose")]
    end

    subgraph delivery["Entrega"]
        gha["GitHub Actions<br/>(implementado: lint, typecheck, testes, build)"]
        tf["Terraform"]:::planned
    end

    subgraph aws["AWS - planejado, nada provisionado"]
        s3["S3<br/>hospedagem web, upload de arquivos"]:::planned
        ecs["ECS Fargate<br/>executa o contêiner da API"]:::planned
        rds[("RDS PostgreSQL")]:::planned
        sm["Secrets Manager"]:::planned
        cw["CloudWatch<br/>logs e métricas"]:::planned
    end

    web -->|"HTTPS /api/v1"| api
    mobile -.->|"HTTPS /api/v1"| api
    api -->|Prisma| pg

    gha -->|verifica cada push e PR| api
    gha -.->|faz deploy via| tf
    tf -.->|provisiona| aws

    ecs -.->|Prisma| rds
    ecs -.->|lê segredos| sm
    ecs -.->|envia logs| cw
    s3 -.->|serve| web

    classDef planned stroke-dasharray: 5 5,fill:#f8fafc,color:#64748b
```

O backend é um **monólito modular**. Cada funcionalidade é um módulo com as mesmas camadas:
rotas, controller (apenas HTTP), service (regras de negócio) e repository (acesso ao banco).
Mais detalhes, o modelo de dados e a justificativa das principais decisões estão em
[`docs/architecture/overview.md`](docs/architecture/overview.md) (em inglês).

## Fluxo do produto

Este é o fluxo desejado. Hoje existem apenas o cadastro/login e a identificação dos papéis.

```mermaid
flowchart TD
    start([Início]) --> auth[Usuário se cadastra ou faz login]
    auth --> roles{Identificar os papéis do usuário}
    roles -->|COACH| coachDash[Dashboard do treinador]
    roles -->|ATHLETE| athleteDash[Dashboard do atleta]

    subgraph relationship["Relação treinador-atleta"]
        invite[Treinador convida um atleta]
        request[Atleta solicita um treinador]
        approve{A parte que recebe aprova?}
        active[Relação ativa]
        declined([Solicitação recusada])
        invite --> approve
        request --> approve
        approve -->|Sim| active
        approve -->|Não| declined
    end

    coachDash --> invite
    athleteDash --> request
    active --> create[Treinador cria um plano de treino ou treino]
    create --> assign[Treinador atribui o treino ao atleta]
    assign --> receive[Atleta recebe o treino]
    receive --> view[Atleta vê as instruções]
    view --> execute[Atleta executa o treino]
    execute --> status[Atleta registra o status: concluído, parcialmente concluído ou não realizado]
    status --> feedback[Atleta envia o feedback]
    feedback --> review[Treinador recebe o feedback]
    review --> analyze[Treinador analisa a execução]
    analyze --> adjust{O plano precisa de ajuste?}
    adjust -->|Sim| create
    adjust -->|Não, o plano continua| assign
```

Regras da relação:

- Treinadores podem convidar atletas, e atletas podem solicitar a relação com um treinador.
- A parte que recebe precisa aprovar a relação.
- Uma relação aprovada é o que vai autorizar o acesso a recursos compartilhados; essa
  verificação sempre será feita no backend.

## Fluxo de autenticação

Implementado e coberto por testes.

```mermaid
flowchart TD
    submit[Usuário envia as credenciais] --> validate{Backend valida a entrada}
    validate -->|Inválida| e400[400 VALIDATION_ERROR]
    validate -->|Válida| verify{Backend verifica as credenciais<br/>Argon2id}
    verify -->|Inválidas| e401[401 INVALID_CREDENTIALS<br/>mesma resposta para e-mail desconhecido e senha errada]
    verify -->|Válidas| issue[Emite access token - JWT, 15 min<br/>e refresh token - aleatório, 7 dias, só o hash é armazenado]

    issue --> apiCall[Cliente chama um endpoint protegido<br/>Authorization: Bearer access token]
    apiCall --> mw{Middleware valida<br/>o access token}
    mw -->|Válido| authz[Backend autoriza a requisição<br/>os papéis são lidos do banco]
    authz --> ok[Resposta]
    mw -->|Ausente, inválido ou expirado| refresh[Cliente solicita a renovação do token<br/>POST /auth/refresh]

    refresh --> state{Estado do refresh token}
    state -->|Ativo| rotate[Rotação: revoga o token antigo,<br/>emite novo access + refresh token]
    rotate --> apiCall
    state -->|Desconhecido ou expirado| relogin[401 - usuário precisa fazer login de novo]
    state -->|Já revogado = reuso detectado| family[Revoga toda a família de tokens]
    family --> relogin

    ok --> logout[Usuário faz logout<br/>POST /auth/logout]
    logout --> revoked[Sessão revogada, cookie removido]
```

## Estrutura do projeto

```
.
├── apps/
│   ├── api/                  API Express
│   │   ├── prisma/           Schema e migrations
│   │   ├── src/
│   │   │   ├── config/       Validação do ambiente, logger, configuração de cookies
│   │   │   ├── database/     Cliente Prisma, store do rate limit
│   │   │   ├── errors/       AppError e auxiliares
│   │   │   ├── middlewares/  Autenticação, CSRF, rate limit, validação, tratamento de erros
│   │   │   ├── modules/
│   │   │   │   ├── auth/     Rotas, controller, service, repository, schema, tipos
│   │   │   │   └── users/    Repository e service de usuários
│   │   │   ├── utils/        Hash de senha, auxiliares de token
│   │   │   ├── app.ts        Fábrica da aplicação Express
│   │   │   └── server.ts     Ponto de entrada do processo
│   │   ├── tests/            Testes de integração
│   │   └── Dockerfile        Imagem de produção da API
│   ├── web/                  Aplicação React
│   │   ├── e2e/              Specs do Playwright
│   │   └── src/
│   │       ├── components/   UI reutilizável (TextField, Button, Alert)
│   │       ├── contexts/     AuthContext (estado da sessão)
│   │       ├── hooks/        useAuth, useFormSubmit
│   │       ├── layouts/      Estruturas das páginas públicas e autenticadas
│   │       ├── pages/        Login, Cadastro, Dashboard, Troca de senha
│   │       ├── routes/       Tabela de rotas e guardas
│   │       └── services/     Cliente da API e serviço de autenticação
│   └── mobile/               Estrutura do app Expo (sem funcionalidades ainda)
├── packages/
│   └── shared/               Schemas Zod e tipos do contrato da API usados por todos os apps
├── infrastructure/
│   └── terraform/            Reservado para a futura infraestrutura AWS (apenas README)
├── docs/
│   ├── architecture/         Visão geral da arquitetura e decisões
│   ├── diagrams/             Diagramas Mermaid
│   ├── security/             Segurança da autenticação e modelo de ameaças
│   └── api/                  Referência da API
├── docker/postgres/          Script de inicialização do banco (cria o banco de testes)
├── .github/workflows/        Pipeline de CI
├── docker-compose.yml        PostgreSQL local
└── .env.example              Variáveis de ambiente documentadas
```

Os diretórios só são criados quando passam a conter código real; por isso algumas pastas da
estrutura de longo prazo (por exemplo `apps/web/src/types`) ainda não existem.

## Como começar

### Pré-requisitos

- [Node.js](https://nodejs.org) 22.12 ou mais recente
- [Docker](https://www.docker.com/products/docker-desktop/) com Docker Compose
- pnpm

### 1. Instalar o pnpm

```bash
npm install -g pnpm
```

### 2. Instalar as dependências

```bash
pnpm install
```

### 3. Configurar as variáveis de ambiente

```bash
cp .env.example .env
```

Edite o `.env`:

- Troque `change-me-local-only` por uma senha à sua escolha em `POSTGRES_PASSWORD`,
  `DATABASE_URL` e `TEST_DATABASE_URL` (as três precisam ser iguais).
- Defina `JWT_ACCESS_SECRET` com um valor aleatório de pelo menos 32 caracteres:

  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```

A API valida essas variáveis ao iniciar e se recusa a rodar se alguma estiver ausente ou
inválida. O `.env` é ignorado pelo git; nunca faça commit dele.

### 4. Iniciar o PostgreSQL

```bash
pnpm db:up
```

Isso inicia o PostgreSQL 17 em `127.0.0.1:5432` e, na primeira execução, cria dois bancos:
`endurance` (desenvolvimento) e `endurance_test` (testes automatizados).

### 5. Executar as migrations

```bash
pnpm db:migrate
```

### 6. Iniciar o backend

```bash
pnpm dev:api
```

A API responde em <http://localhost:3000>. Verifique em
<http://localhost:3000/api/v1/health>.

### 7. Iniciar a aplicação web

Em um segundo terminal:

```bash
pnpm dev:web
```

Abra <http://localhost:5173>, crie uma conta e faça login.

### 8. Executar os testes

```bash
pnpm test
```

Os testes aplicam as migrations no `endurance_test` e rodam contra ele. Eles nunca tocam no
banco de desenvolvimento e se recusam a rodar se `TEST_DATABASE_URL` não apontar para um banco
cujo nome termine em `_test`.

### Executar a API em contêiner (opcional)

```bash
docker compose --profile api up -d --build
```

Isso constrói a imagem de produção a partir de `apps/api/Dockerfile`, aplica as migrations em
um contêiner avulso e inicia a API em <http://localhost:3000> em modo de produção. Para
construir só a imagem: `docker build -f apps/api/Dockerfile -t endurance-api .`

### Outros comandos

| Comando           | O que faz                                                         |
| ----------------- | ----------------------------------------------------------------- |
| `pnpm lint`       | ESLint em todo o monorepo                                         |
| `pnpm typecheck`  | Verificação de tipos de todos os pacotes                          |
| `pnpm format`     | Formata com o Prettier                                            |
| `pnpm build`      | Verifica os tipos e gera o build da aplicação web, empacota a API |
| `pnpm db:down`    | Para o PostgreSQL (os dados ficam em um volume Docker)            |
| `pnpm dev:mobile` | Inicia o servidor de desenvolvimento do Expo                      |

## Documentação da API

URL base: `http://localhost:3000/api/v1`. Referência completa com exemplos (em inglês):
[`docs/api/authentication.md`](docs/api/authentication.md).

Toda resposta de sucesso é `{ "data": ... }` e toda falha é
`{ "error": { "code": "...", "message": "...", "details": [...] } }`.

| Endpoint                     | Corpo da requisição                                                     | Sucesso                                                                 | Erros                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `POST /auth/register`        | `name`, `email`, `password`, `roles[]`                                  | `201` `{ user }`                                                        | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_REGISTERED`, `429 RATE_LIMITED`                             |
| `POST /auth/login`           | `email`, `password`                                                     | `200` `{ user, accessToken, tokenType, expiresIn }` + cookie de refresh | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`        |
| `POST /auth/refresh`         | nenhum (cookie do navegador) ou `refreshToken` (nativo)                 | `200` mesmo formato do login, com tokens rotacionados                   | `401 INVALID_REFRESH_TOKEN`, `403 CSRF_CHECK_FAILED`, `429 RATE_LIMITED`                               |
| `POST /auth/logout`          | nenhum (cookie do navegador) ou `refreshToken` (nativo)                 | `204` sem conteúdo                                                      | `403 CSRF_CHECK_FAILED`, `429 RATE_LIMITED`                                                            |
| `POST /auth/change-password` | `currentPassword`, `newPassword`; `Authorization: Bearer <accessToken>` | `200` mesmo formato do login; todas as outras sessões são revogadas     | `400 VALIDATION_ERROR`, `400 INVALID_CURRENT_PASSWORD`, `401 INVALID_ACCESS_TOKEN`, `429 RATE_LIMITED` |
| `GET /auth/me`               | nenhum; `Authorization: Bearer <accessToken>`                           | `200` `{ user }`                                                        | `401 INVALID_ACCESS_TOKEN`                                                                             |
| `GET /health`                | nenhum                                                                  | `200` `{ status: "ok" }`                                                |                                                                                                        |

Regras dos campos:

- `name`: de 2 a 100 caracteres.
- `email`: endereço válido; armazenado sem espaços nas pontas e em minúsculas.
- `password`: de 10 a 128 caracteres, com pelo menos uma letra minúscula, uma maiúscula e um
  dígito.
- `roles`: um ou ambos entre `COACH` e `ATHLETE`.

O objeto `user` é `{ id, name, email, roles, createdAt }`. Hashes de senha e dados de sessão
nunca são retornados.

Clientes nativos enviam `X-Client-Type: mobile` no login para receber o `refreshToken` no corpo
da resposta, em vez de um cookie.

## Segurança

A justificativa completa e o modelo de ameaças estão em
[`docs/security/authentication.md`](docs/security/authentication.md) (em inglês). Em resumo:

- **Senhas** recebem hash com Argon2id e nunca são armazenadas em texto puro, registradas em
  log ou retornadas.
- **Access tokens** são JWTs de 15 minutos verificados com algoritmo, emissor e audiência
  fixos. Carregam apenas o id do usuário e uma versão do token, e deixam de funcionar no
  momento em que a senha é trocada.
- **Refresh tokens** são valores aleatórios de 256 bits. Apenas o hash SHA-256 é armazenado;
  eles são rotacionados a cada uso, e o reuso de um token já rotacionado revoga a sessão
  inteira.
- **Clientes web** mantêm o access token em memória e recebem o refresh token em um cookie
  `HttpOnly`, `Secure`, `SameSite=Strict`. Nenhum token é gravado em `localStorage`.
- **CSRF** é bloqueado pelo cookie SameSite, por uma allowlist de origens e por um header
  customizado obrigatório.
- **Os erros de login são genéricos**, com tempo de resposta equalizado, e não revelam se um
  e-mail está cadastrado.
- **Rate limiting** protege os endpoints de autenticação; os contadores ficam no PostgreSQL,
  então sobrevivem a reinícios e são compartilhados entre instâncias da API.
- **Trocar a senha** desconecta a conta de todos os outros dispositivos.
- O **Helmet** define headers HTTP seguros; o **CORS** usa uma allowlist explícita vinda do
  ambiente.
- **Toda entrada** é validada com Zod; todas as consultas são parametrizadas pelo Prisma.
- **Erros** são tratados de forma centralizada e nunca expõem detalhes internos; os logs
  ocultam credenciais.
- **Papéis** são sempre lidos do banco, nunca aceitos do cliente.

As limitações conhecidas (por exemplo, ainda não há verificação de e-mail, e o cadastro
revela se um e-mail já está em uso) estão listadas abertamente no documento de segurança.

## Roadmap

1. **Fundação e autenticação** (esta iteração, concluída).
2. **Reforço das contas:** verificação de e-mail, redefinição de senha por e-mail, limitação
   por conta, gestão de sessões ("sair de todos os dispositivos").
3. **Relação treinador-atleta:** convites, solicitações, aprovação, autorização baseada na
   relação.
4. **Gestão de treinos:** esportes, treinos, modelos reutilizáveis, atribuição, agenda do
   atleta.
5. **Execução e feedback:** status do treino, feedback do atleta, revisão pelo treinador.
6. **Aplicativo mobile:** autenticação com armazenamento seguro, agenda e feedback do atleta.
7. **Infraestrutura:** Terraform, AWS (ECS Fargate, RDS, S3,
   Secrets Manager, CloudWatch), pipeline de deploy.
8. **Depois:** notificações push, métricas de desempenho, integrações como Garmin e Strava.

## Como contribuir

1. Crie uma branch a partir da `main`: `feat/<assunto>`, `fix/<assunto>` ou `docs/<assunto>`.
2. Mantenha as mudanças pequenas e focadas. Siga as camadas existentes: controllers enxutos,
   regras de negócio nos services, acesso ao banco nos repositories, validação com Zod.
3. Adicione ou atualize testes a cada mudança de comportamento. Mudanças de autenticação e
   autorização precisam de testes de integração.
4. Antes de enviar, execute:

   ```bash
   pnpm format && pnpm lint && pnpm typecheck && pnpm test
   ```

5. Escreva as mensagens de commit em inglês, no padrão
   [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`,
   `refactor:`, `test:`, `chore:`).
6. Abra um pull request descrevendo o que mudou e por quê. O CI precisa passar antes do merge.
7. Nunca faça commit de segredos ou de arquivos `.env`. Documente decisões não óbvias em
   `docs/`.
