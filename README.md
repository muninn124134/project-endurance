# Endurance Project

**English** | [Português (Brasil)](README.pt-BR.md)

Endurance Project is a multi-sport training management platform that connects coaches and athletes.

Coaches who train people remotely usually stitch their work together from spreadsheets,
messaging apps and PDFs: the plan lives in one place, the athlete's feedback in another, and
nobody has a reliable picture of what was actually done. Endurance Project's goal is to put the whole
loop (plan, assign, execute, report, adjust) in one place, for cycling, running, swimming and
any other sport.

> **Project stage:** the authentication system, athlete and coach onboarding, coach-athlete
> links (by code), and the training calendar with structured workouts (steps and nested loops),
> completion with RPE and athlete feedback are all implemented and tested. The mobile app, email
> flows and cloud infrastructure are still planned and are described below as such.

## Table of contents

- [Objectives](#objectives)
- [Planned features](#planned-features)
- [Current implementation status](#current-implementation-status)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Product workflow](#product-workflow)
- [Authentication flow](#authentication-flow)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [API documentation](#api-documentation)
- [Security](#security)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Objectives

- **Connect coaches and athletes.** The relationship is many-to-many: a coach manages several
  athletes, an athlete can work with several coaches, and one account can be both.
- **Centralize training management.** Plans, assigned workouts, execution status and feedback
  in a single system instead of scattered tools.
- **One backend, several clients.** A web application and a mobile application (Android and
  iOS) consume the same API.
- **Engineering quality.** The project is also a demonstration of professional practice:
  clean architecture, security by default, automated tests and honest documentation.

## Planned features

These are not implemented yet (see [Current implementation status](#current-implementation-status)
for what is).

- Reusable workout templates a coach can save and re-apply.
- Richer completion statuses (partially completed, missed) beyond planned/done.
- Coach-athlete links by invitation or email, in addition to the current code-based linking.
- Email verification, password reset and multi-factor authentication.
- Mobile application for Android and iOS.
- Cloud infrastructure and a deployment pipeline.

## Current implementation status

### Implemented

- pnpm monorepo with strict TypeScript, ESLint, Prettier and a CI pipeline (GitHub Actions).
- PostgreSQL through Docker Compose, Prisma schema and migrations.
- Authentication API: registration, login, access tokens, refresh token rotation with reuse
  detection, logout, password change and an authenticated profile endpoint.
- Onboarding for both roles: an athlete answers training experience and main sport; a coach
  answers how many athletes they coach and which sports; one account can be both. Each coach
  gets a unique, shareable code on completion.
- Coach-athlete links by code: an athlete enters a coach's code to link (many-to-many, either
  side can unlink).
- Training calendar: a week view of workouts, plus a "today" panel. Workouts carry an ordered
  structure of steps and nested loops, each step with an intensity and a duration or distance
  target; the total duration is derived from the structure.
- Workout completion by the athlete (date, RPE 0-10 and a note to the coach), a coach message
  on each workout, and strict authorization: an athlete and their linked coaches can create,
  edit and delete that athlete's workouts, only the athlete completes, and only a coach writes
  the coach message. Every check runs on the backend and is scoped so a coach reaches only
  their own athletes.
- AI training plans (athletes only): a closed form (race, goal, race date, weekly hours,
  training days, long day, optional gym sessions) becomes a plan written by Google Gemini.
  A plan is a training cycle generated in blocks of at most 12 weeks; the athlete reviews a
  summary before anything is added to the calendar, continues with "Generate next block" in
  the last week of a block, and can delete a block or the whole cycle (completed workouts
  stay). Every generated workout is validated with the same schemas as a hand-made one, the
  draft is kept server-side, and each user gets one generation per 24 hours.
- Security middleware: Helmet, CORS allowlist, rate limiting with counters stored in
  PostgreSQL (shared by every API instance), CSRF protection, input validation, centralized
  error handling, environment validation.
- Web application: registration, login, onboarding, the training calendar and workout editor,
  a coach area (athletes list and each athlete's calendar), settings (profile, coach code,
  linked coaches), password change, automatic access-token refresh and expired-session handling.
- Production build of the API (single bundled file) and a multi-stage `Dockerfile`. The
  bundle and the production-only package were run and tested locally; **the Docker image
  itself has not been built yet** (it is built by CI on the first push).
- 104 integration tests (Vitest + Supertest) running against a real, isolated PostgreSQL
  database, including the coach/athlete authorization rules and the AI plans (with the AI
  provider mocked).

### Planned functionality

- Everything listed under [Planned features](#planned-features).
- Mobile authentication and training screens (the API contract for them already exists).
- End-to-end tests (Playwright is configured with a first spec, but it is not part of CI yet).

### Future infrastructure

Nothing below is provisioned. The repository contains no Terraform resources and the
application has never been deployed.

- AWS ECS Fargate (API), RDS PostgreSQL, S3, Secrets Manager and CloudWatch.
- Terraform for infrastructure as code.
- Deployment stage in GitHub Actions.

## Technology stack

### Backend

| Technology                       | Purpose                                                           |
| -------------------------------- | ----------------------------------------------------------------- |
| Node.js + TypeScript             | Runtime and language; strict mode everywhere                      |
| Express 5                        | HTTP framework; native support for async error propagation        |
| PostgreSQL 17                    | Relational database with the constraints the data model relies on |
| Prisma 7                         | Type-safe database access, parameterized queries, migrations      |
| Zod                              | Runtime validation of every external input and of the environment |
| Argon2id                         | Password hashing                                                  |
| JWT (jsonwebtoken)               | Short-lived access tokens                                         |
| Helmet, cors, express-rate-limit | Security headers, origin allowlist, brute-force protection        |
| pino                             | Structured logging with credential redaction                      |

### Web

| Technology            | Purpose                                                   |
| --------------------- | --------------------------------------------------------- |
| React 19 + Vite       | UI library and build tool / dev server                    |
| React Router          | Client-side routing and route guards                      |
| TanStack Query        | Server state: session restore, caching, request lifecycle |
| React Hook Form + Zod | Forms validated with the same schemas the API uses        |
| Tailwind CSS 4        | Styling                                                   |

### Mobile

| Technology          | Purpose                                          |
| ------------------- | ------------------------------------------------ |
| React Native + Expo | Android and iOS application (project shell only) |

### Tooling

| Technology              | Purpose                                                  |
| ----------------------- | -------------------------------------------------------- |
| pnpm workspaces         | Monorepo management                                      |
| Docker + Docker Compose | Local PostgreSQL; production image of the API            |
| Vitest + Supertest      | Integration tests against the real HTTP app and database |
| Playwright              | End-to-end tests (configured, first spec written)        |
| ESLint + Prettier       | Static analysis and formatting                           |
| GitHub Actions          | Continuous integration                                   |

## Architecture

Solid boxes and arrows exist today. **Dashed ones are planned** and not implemented.

```mermaid
flowchart LR
    subgraph clients["Clients"]
        web["React Web<br/>(auth, onboarding, calendar, coaching)"]
        mobile["React Native Mobile<br/>(project shell only)"]:::planned
    end

    subgraph local["Local development - implemented"]
        api["Node.js API<br/>Express modular monolith"]
        pg[("PostgreSQL<br/>Docker Compose")]
    end

    subgraph delivery["Delivery"]
        gha["GitHub Actions<br/>(implemented: lint, typecheck, test, build)"]
        tf["Terraform"]:::planned
    end

    subgraph aws["AWS - planned, nothing provisioned"]
        s3["S3<br/>web hosting, file uploads"]:::planned
        ecs["ECS Fargate<br/>runs the API container"]:::planned
        rds[("RDS PostgreSQL")]:::planned
        sm["Secrets Manager"]:::planned
        cw["CloudWatch<br/>logs and metrics"]:::planned
    end

    web -->|"HTTPS /api/v1"| api
    mobile -.->|"HTTPS /api/v1"| api
    api -->|Prisma| pg

    gha -->|verifies every push and PR| api
    gha -.->|deploys through| tf
    tf -.->|provisions| aws

    ecs -.->|Prisma| rds
    ecs -.->|reads secrets| sm
    ecs -.->|ships logs| cw
    s3 -.->|serves| web

    classDef planned stroke-dasharray: 5 5,fill:#f8fafc,color:#64748b
```

The backend is a **modular monolith**. Each feature is a module with the same layers:
routes, controller (HTTP only), service (business rules) and repository (database access).
More detail, the data model and the reasoning behind the main decisions are in
[`docs/architecture/overview.md`](docs/architecture/overview.md).

## Product workflow

Implemented today, except the mobile client and email flows.

```mermaid
flowchart TD
    start([Start]) --> auth[User registers or logs in]
    auth --> onboard[Onboarding: athlete and/or coach profile]
    onboard --> roles{Roles}
    roles -->|COACH| coachArea[Athletes list]
    roles -->|ATHLETE| athleteArea[Training calendar]

    subgraph relationship["Coach-athlete link (by code)"]
        share[Coach shares their code]
        enter[Athlete enters the code]
        linked[Link active - many-to-many]
        share --> enter --> linked
    end

    coachArea --> share
    athleteArea --> enter
    linked --> create[Coach or athlete creates a workout<br/>steps and nested loops, on a day]
    create --> view[Athlete opens it: sees the structure<br/>and the coach message]
    view --> execute[Athlete trains]
    execute --> complete[Athlete completes it:<br/>date, RPE 0-10, note to the coach]
    complete --> review[Coach sees the completion and feedback]
    review --> adjust{Adjust the plan?}
    adjust -->|Yes| create
    adjust -->|No| view
```

Link and authorization rules (all enforced on the backend):

- The coach-athlete link is **many-to-many** and created by **code**: a coach shares their
  code, an athlete enters it, and either side can remove the link. One account can be both.
- An athlete and each of their linked coaches can create, edit and delete that athlete's
  workouts. **Only the athlete** marks a workout complete; **only a coach** writes the coach
  message.
- A coach reaches only the athletes linked to them, never another coach's athletes.

## Authentication flow

Implemented and covered by tests.

```mermaid
flowchart TD
    submit[User submits credentials] --> validate{Backend validates input}
    validate -->|Invalid| e400[400 VALIDATION_ERROR]
    validate -->|Valid| verify{Backend verifies credentials<br/>Argon2id}
    verify -->|Invalid| e401[401 INVALID_CREDENTIALS<br/>same answer for unknown email and wrong password]
    verify -->|Valid| issue[Issue access token - JWT, 15 min<br/>and refresh token - random, 7 days, only its hash is stored]

    issue --> apiCall[Client calls a protected endpoint<br/>Authorization: Bearer access token]
    apiCall --> mw{Middleware validates<br/>the access token}
    mw -->|Valid| authz[Backend authorizes the request<br/>roles are read from the database]
    authz --> ok[Response]
    mw -->|Missing, invalid or expired| refresh[Client requests a token refresh<br/>POST /auth/refresh]

    refresh --> state{Refresh token state}
    state -->|Active| rotate[Rotate: revoke the old token,<br/>issue a new access + refresh token]
    rotate --> apiCall
    state -->|Unknown or expired| relogin[401 - user must log in again]
    state -->|Already revoked = reuse detected| family[Revoke the whole token family]
    family --> relogin

    ok --> logout[User logs out<br/>POST /auth/logout]
    logout --> revoked[Session revoked, cookie cleared]
```

## Project structure

```
.
├── apps/
│   ├── api/                  Express API
│   │   ├── prisma/           Schema and migrations
│   │   ├── src/
│   │   │   ├── config/       Environment validation, logger, cookie settings
│   │   │   ├── database/     Prisma client, rate-limit store
│   │   │   ├── errors/       AppError and helpers
│   │   │   ├── middlewares/  Authentication, CSRF, rate limit, validation, error handler
│   │   │   ├── modules/
│   │   │   │   ├── auth/       Routes, controller, service, repository, schema, types
│   │   │   │   ├── users/      User repository, profile and onboarding service
│   │   │   │   ├── onboarding/ Onboarding endpoint for both roles
│   │   │   │   ├── coaching/   Coach-athlete links (code, link, list, unlink)
│   │   │   │   └── workouts/   Calendar workouts, structure and completion
│   │   │   ├── utils/        Password hashing, token helpers
│   │   │   ├── app.ts        Express application factory
│   │   │   └── server.ts     Process entry point
│   │   ├── tests/            Integration tests
│   │   └── Dockerfile        Production image of the API
│   ├── web/                  React application
│   │   ├── e2e/              Playwright specs
│   │   └── src/
│   │       ├── components/   Reusable UI and workout calendar/editor/detail
│   │       ├── contexts/     AuthContext (session state)
│   │       ├── hooks/        useAuth, useFormSubmit
│   │       ├── layouts/      Public and authenticated page shells
│   │       ├── lib/          Shared formatting helpers
│   │       ├── pages/        Login, Register, Onboarding, Calendar, Athletes, Settings, Change password
│   │       ├── routes/       Route table and guards
│   │       └── services/     API client, auth, workouts and coaching services
│   └── mobile/               Expo application shell (no features yet)
├── packages/
│   └── shared/               Zod schemas and API contract types used by all apps
├── infrastructure/
│   └── terraform/            Reserved for future AWS infrastructure (README only)
├── docs/
│   ├── architecture/         Architecture overview and decisions
│   ├── diagrams/             Mermaid diagrams
│   ├── security/             Authentication security and threat model
│   └── api/                  API reference
├── docker/postgres/          Database init script (creates the test database)
├── .github/workflows/        CI pipeline
├── docker-compose.yml        Local PostgreSQL
└── .env.example              Documented environment variables
```

Directories are created only when they hold real code, so a few folders from the long-term
layout (for example `apps/web/src/types`) do not exist yet.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 22.12 or newer
- [Docker](https://www.docker.com/products/docker-desktop/) with Docker Compose
- pnpm

### 1. Install pnpm

```bash
npm install -g pnpm
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

- Replace `change-me-local-only` with a password of your choice in `POSTGRES_PASSWORD`,
  `DATABASE_URL` and `TEST_DATABASE_URL` (the three must match).
- Set `JWT_ACCESS_SECRET` to a random value of at least 32 characters:

  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```

- Optional — AI training plans: set `GEMINI_API_KEY` to a
  [Google AI Studio](https://aistudio.google.com/apikey) key. Without it the application
  works normally and the plan endpoints answer `503 AI_NOT_CONFIGURED`. `GEMINI_MODEL`
  defaults to `gemini-3.5-flash-lite`.

The API validates these variables at startup and refuses to run if any is missing or invalid.
`.env` is git-ignored; never commit it.

### 4. Start PostgreSQL

```bash
pnpm db:up
```

This starts PostgreSQL 17 on `127.0.0.1:5432` and, on first start, creates two databases:
`endurance` (development) and `endurance_test` (automated tests).

### 5. Run the database migrations

```bash
pnpm db:migrate
```

### 6. Start the backend

```bash
pnpm dev:api
```

The API listens on <http://localhost:3000>. Check it with
<http://localhost:3000/api/v1/health>.

### 7. Start the web application

In a second terminal:

```bash
pnpm dev:web
```

Open <http://localhost:5173>, create an account and sign in.

### 8. Run the tests

```bash
pnpm test
```

The tests apply the migrations to `endurance_test` and run against it. They never touch the
development database, and they refuse to run if `TEST_DATABASE_URL` does not point to a
database whose name ends in `_test`.

### Running the API as a container (optional)

```bash
docker compose --profile api up -d --build
```

This builds the production image from `apps/api/Dockerfile`, applies the migrations in a
one-off container and starts the API on <http://localhost:3000> in production mode. To build
the image alone: `docker build -f apps/api/Dockerfile -t endurance-api .`

### Other commands

| Command           | What it does                                             |
| ----------------- | -------------------------------------------------------- |
| `pnpm lint`       | ESLint across the monorepo                               |
| `pnpm typecheck`  | TypeScript check for every package                       |
| `pnpm format`     | Format with Prettier                                     |
| `pnpm build`      | Type-check and build the web application, bundle the API |
| `pnpm db:down`    | Stop PostgreSQL (data is kept in a Docker volume)        |
| `pnpm dev:mobile` | Start the Expo dev server for the mobile shell           |

## API documentation

Base URL: `http://localhost:3000/api/v1`. Full reference with examples:
[`docs/api/authentication.md`](docs/api/authentication.md).

Every success response is `{ "data": ... }` and every failure is
`{ "error": { "code": "...", "message": "...", "details": [...] } }`.

| Endpoint                     | Request body                                                            | Success                                                              | Errors                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `POST /auth/register`        | `name`, `email`, `password`, `roles[]`                                  | `201` `{ user }`                                                     | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_REGISTERED`, `429 RATE_LIMITED`                             |
| `POST /auth/login`           | `email`, `password`                                                     | `200` `{ user, accessToken, tokenType, expiresIn }` + refresh cookie | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`        |
| `POST /auth/refresh`         | none (browser cookie) or `refreshToken` (native)                        | `200` same shape as login, with rotated tokens                       | `401 INVALID_REFRESH_TOKEN`, `403 CSRF_CHECK_FAILED`, `429 RATE_LIMITED`                               |
| `POST /auth/logout`          | none (browser cookie) or `refreshToken` (native)                        | `204` no content                                                     | `403 CSRF_CHECK_FAILED`, `429 RATE_LIMITED`                                                            |
| `POST /auth/change-password` | `currentPassword`, `newPassword`; `Authorization: Bearer <accessToken>` | `200` same shape as login; every other session is revoked            | `400 VALIDATION_ERROR`, `400 INVALID_CURRENT_PASSWORD`, `401 INVALID_ACCESS_TOKEN`, `429 RATE_LIMITED` |
| `GET /auth/me`               | none; `Authorization: Bearer <accessToken>`                             | `200` `{ user }`                                                     | `401 INVALID_ACCESS_TOKEN`                                                                             |
| `GET /health`                | none                                                                    | `200` `{ status: "ok" }`                                             |                                                                                                        |

Field rules:

- `name`: 2 to 100 characters.
- `email`: valid address; stored trimmed and lowercased.
- `password`: 10 to 128 characters with at least one lowercase letter, one uppercase letter
  and one digit.
- `roles`: one or both of `COACH` and `ATHLETE`.

The `user` object is `{ id, name, email, roles, createdAt, onboardingComplete, athleteProfile,
coachProfile, coachCode }` (`coachCode` only for coaches). Password hashes and session data are
never returned.

Native clients send `X-Client-Type: mobile` on login to receive `refreshToken` in the response
body instead of a cookie.

### Onboarding, coaching and workouts

All of these require `Authorization: Bearer <accessToken>`.

| Endpoint                           | Purpose                                                       | Success              |
| ---------------------------------- | ------------------------------------------------------------- | -------------------- |
| `POST /onboarding`                 | Save the athlete and/or coach profile; allocate a coach code  | `200` `{ user }`     |
| `POST /coaching/coaches`           | Link to a coach by `{ code }`                                 | `201` `{ coach }`    |
| `GET /coaching/coaches`            | List the athlete's coaches                                    | `200` `{ coaches }`  |
| `DELETE /coaching/coaches/:id`     | Unlink a coach                                                | `204`                |
| `GET /coaching/athletes`           | List the coach's athletes                                     | `200` `{ athletes }` |
| `DELETE /coaching/athletes/:id`    | Remove an athlete                                             | `204`                |
| `GET /workouts?from&to&athleteId?` | List workouts in a date range (self, or a linked athlete)     | `200` `{ workouts }` |
| `POST /workouts`                   | Create a workout (self, or `athleteId` for a linked athlete)  | `201` `{ workout }`  |
| `PUT /workouts/:id`                | Replace a workout (self or a linked coach)                    | `200` `{ workout }`  |
| `POST /workouts/:id/completion`    | Athlete marks it done: `{ completedDate, rpe, athleteNote? }` | `200` `{ workout }`  |
| `DELETE /workouts/:id`             | Delete a workout (self or a linked coach)                     | `204`                |

Access is always checked on the backend: a user reaches a workout only as its athlete or as one
of that athlete's coaches; unrelated access returns `403`/`404`. Only the athlete completes a
workout; only a coach sets the coach message.

### AI training plans

Athletes only (`403 ATHLETES_ONLY` otherwise), always for the signed-in account.

| Endpoint                            | Purpose                                                         | Success           |
| ----------------------------------- | --------------------------------------------------------------- | ----------------- |
| `GET /plans`                        | Active cycle and blocks, pending draft, next allowed generation | `200` `{ plan }`  |
| `POST /plans/generate`              | Generate the first block of a new cycle from the form           | `201` `{ draft }` |
| `POST /plans/cycles/:id/next-block` | Generate the next block: `{ hoursPerWeek, trainingDays? }`      | `201` `{ draft }` |
| `POST /plans/drafts/:id/save`       | Add the draft's workouts to the calendar (one transaction)      | `200` `{ plan }`  |
| `POST /plans/drafts/:id/discard`    | Discard the draft (still counts for the 24-hour limit)          | `204`             |
| `DELETE /plans/cycles/:id`          | Delete a cycle and its workouts that are not completed          | `204`             |
| `DELETE /plans/blocks/:id`          | Delete one block and its workouts that are not completed        | `204`             |

Errors: `409 CYCLE_OVERLAP`, `409 NEXT_BLOCK_LOCKED`, `429 PLAN_LIMIT_REACHED`,
`502 AI_INVALID_PLAN`, `502 AI_UNAVAILABLE`, `503 AI_RATE_LIMITED`, `503 AI_QUOTA_EXHAUSTED`, `503 AI_OVERLOADED`,
`503 AI_NOT_CONFIGURED`. A failed generation does not consume the daily limit.

**Provider quota.** The Gemini free tier allows few requests per day and per minute, shared
by the whole application. So a block costs a single request (it is split, into at most three,
only when the answer is cut off by the output limit), nothing is retried automatically, and
invalid output is not asked again. When the daily quota runs out the API answers
`AI_QUOTA_EXHAUSTED`, which is different from the per-user limit (`PLAN_LIMIT_REACHED`).

**Privacy.** The prompt is built on the server from the form answers, the athlete's level,
dates and, for a continuation block, the previous block's adherence (workouts completed out of
planned, average RPE). No name, email or other personal data is sent. On the Gemini **free
tier, Google may use the submitted content to improve its products**; use a paid key if that
is not acceptable. The provider lives behind one small interface
(`apps/api/src/modules/plans/ai`) and can be swapped by configuration.

## Security

The full rationale and the threat model are in
[`docs/security/authentication.md`](docs/security/authentication.md). In short:

- **Passwords** are hashed with Argon2id and never stored, logged or returned.
- **Access tokens** are 15-minute JWTs verified with a pinned algorithm, issuer and audience.
  They carry only the user id and a token version, and stop working the moment the password
  changes.
- **Refresh tokens** are random 256-bit values. Only their SHA-256 hash is stored; they are
  rotated on every use, and reuse of a rotated token revokes the whole session.
- **Web clients** keep the access token in memory and receive the refresh token as an
  `HttpOnly`, `Secure`, `SameSite=Strict` cookie. No token is ever written to `localStorage`.
- **CSRF** is blocked by the SameSite cookie, an origin allowlist and a required custom
  header.
- **Login errors are generic**, with equalized timing, so they do not reveal whether an email
  is registered.
- **Rate limiting** protects the authentication endpoints; its counters live in PostgreSQL, so
  they survive restarts and are shared between API instances.
- **Changing the password** signs the account out of every other device.
- **Helmet** sets secure HTTP headers; **CORS** uses an explicit allowlist from the
  environment.
- **All input** is validated with Zod; all queries are parameterized by Prisma.
- **Errors** are handled centrally and never leak internals; logs redact credentials.
- **Roles** are always read from the database, never trusted from the client.

Known limitations (for example no email verification yet, registration reveals whether an
email is taken) are listed openly in the security document.

## Roadmap

1. **Foundation and authentication** — **done**.
2. **Onboarding and coach-athlete links** (role profiles, coach codes, code-based linking) —
   **done**.
3. **Training management** (the calendar, structured workouts with steps and nested loops,
   coach-authored workouts for their athletes) — **done**.
4. **Execution and feedback** (workout completion with RPE and a note, coach review) — **done**.
5. **Account hardening:** email verification, password reset by email, per-account throttling,
   session management ("log out everywhere").
6. **More training:** reusable workout templates, richer completion statuses, link by invitation.
7. **Mobile application:** authentication with secure storage, athlete schedule and feedback.
8. **Infrastructure:** Terraform, AWS (ECS Fargate, RDS, S3, Secrets Manager, CloudWatch),
   deployment pipeline.
9. **Later:** push notifications, performance metrics, integrations such as Garmin and Strava.

## Contributing

1. Create a branch from `main`: `feat/<topic>`, `fix/<topic>` or `docs/<topic>`.
2. Keep changes small and focused. Follow the existing layering: thin controllers, business
   rules in services, database access in repositories, validation with Zod.
3. Add or update tests for every behavior change. Authentication and authorization changes
   need integration tests.
4. Before pushing, run:

   ```bash
   pnpm format && pnpm lint && pnpm typecheck && pnpm test
   ```

5. Write commit messages in English using [Conventional Commits](https://www.conventionalcommits.org)
   (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
6. Open a pull request describing what changed and why. CI must pass before merging.
7. Never commit secrets or `.env` files. Document non-obvious decisions in `docs/`.
