# Architecture overview

## Shape of the system

Endurance Project is a **modular monolith**: one deployable API, organized into feature modules with
explicit boundaries. Microservices were ruled out for this stage: the team and the domain
are small, and module boundaries inside one process give most of the structural benefit
without the operational cost. A module can be extracted later if a real need appears.

```
apps/api       Express API (the only backend)
apps/web       React single-page application
apps/mobile    Expo application shell (no features yet)
packages/shared  Zod schemas and API contract types used by every app
```

## API layering

Each request flows in one direction:

```
route -> middleware (rate limit, CSRF, validation, authentication)
      -> controller  (HTTP only: read the request, choose the response)
      -> service     (business rules)
      -> repository  (database access through Prisma)
```

- **Controllers are thin.** They never contain business rules or queries.
- **Services own the logic** and know nothing about HTTP, cookies or headers. This is what
  lets the web (cookie) and mobile (body) transports share one implementation.
- **Repositories are the only code that touches Prisma.** A query change never leaks into a
  service.
- **Errors are centralized.** Code throws `AppError` (or lets a `ZodError` propagate); a single
  error handler turns them into the standard response shape.

### Response contract

```jsonc
// success
{ "data": { ... } }

// failure
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "path": "email", "message": "..." }] } }
```

`code` is a stable machine-readable identifier; `message` is safe to show to users;
`details` appears only for validation errors.

## Data model

```mermaid
erDiagram
    users ||--o{ user_roles : has
    users ||--o{ refresh_sessions : owns

    users {
        uuid id PK
        varchar name
        varchar email UK "lowercase, CHECK constraint"
        text password_hash "Argon2id"
        int token_version "invalidates access tokens"
        timestamptz created_at
        timestamptz updated_at
    }
    user_roles {
        uuid user_id PK,FK
        Role role PK "COACH | ATHLETE"
        timestamptz created_at
    }
    refresh_sessions {
        uuid id PK
        uuid user_id FK
        char token_hash UK "SHA-256 of the token"
        uuid family_id "one per login"
        timestamptz expires_at
        timestamptz revoked_at "null while active"
        enum revocation_reason "ROTATED | LOGOUT | REUSE_DETECTED | PASSWORD_CHANGED"
        varchar user_agent
        timestamptz created_at
    }
    rate_limits {
        varchar key PK "limiter name + client IP"
        int hits
        timestamptz reset_at
    }
```

- **Roles are rows, not a column.** `user_roles` has a composite primary key
  `(user_id, role)`, so one account can be coach and athlete and a duplicate role is
  impossible at the database level.
- **Ready for the coach-athlete relationship.** The future many-to-many relationship will be
  a table referencing `users` twice (coach and athlete) with a status
  (pending / active / declined). Nothing in the current schema needs to change for it.
- Foreign keys cascade on user deletion; indexes cover the lookups the token lifecycle needs
  (`token_hash`, `family_id`, `user_id`, `expires_at`).

## Decisions worth knowing

| Decision                                                      | Why                                                                                                                                                                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validation schemas live in `packages/shared`                  | The API and the web form validate with the _same_ Zod schema, so client and server rules cannot drift. `auth.schema.ts` re-exports them to keep the module layout conventional.                                                  |
| Shared package is consumed as TypeScript source               | No build step or watch process between packages. Vite and `tsx` compile it on the fly.                                                                                                                                           |
| Development runs with `tsx`; production runs one bundled file | `pnpm build` bundles the API and the shared package into `dist/server.js` with esbuild, leaving `node_modules` external. `pnpm deploy --prod` then assembles the production-only package the Docker image is made of.            |
| Roles are not inside the JWT                                  | Authorization always reflects the current database state; see the security document.                                                                                                                                             |
| One root `.env`                                               | Docker Compose, the API and the Prisma CLI read the same file, so there is one place to configure. Tests ignore it and receive their own environment from `vitest.config.ts`.                                                    |
| Tests use a real PostgreSQL database                          | The token lifecycle is mostly database behavior (unique constraints, conditional updates, transactions); mocking it would test nothing. The test database must be named `*_test` or the suite refuses to run.                    |
| Vite dev proxy for `/api`                                     | The browser sees one origin in development, so the `SameSite=Strict` cookie behaves exactly as in a same-site production deployment.                                                                                             |
| Prisma pinned to 7.10.1                                       | At the time of writing the npm `latest` tag of the `prisma` CLI pointed to an 8.0 release candidate while `@prisma/client` was 7.10.1. Both are pinned to the same stable version.                                               |
| Rate-limit counters in PostgreSQL, not Redis                  | No new infrastructure for five endpoints. The store implements the `express-rate-limit` interface in one file (`database/rate-limit-store.ts`), so swapping it is local.                                                         |
| Database session pinned to UTC                                | The driver sends timestamps without an offset; a server whose default zone is not UTC would shift stored instants and disagree with SQL `now()`. Found on a developer machine, fixed at the connection.                          |
| Migrations are never run at startup                           | The image runs `node dist/server.js` only. `prisma migrate deploy` is an explicit one-off step (a separate Compose service locally, a separate task in a future deployment), so several instances starting together cannot race. |
| React Router 7                                                | Version 8 requires a newer Node.js than the project baseline (22.12).                                                                                                                                                            |

## Deviations from the originally proposed structure

- **No `users.controller.ts`, `users.routes.ts`, `users.schema.ts`.** There is no
  user-facing endpoint outside authentication yet (`/auth/me` belongs to the auth module).
  The users module currently has the repository and service the auth module depends on; the
  HTTP files will be added with the first user endpoint (for example profile editing).
- **No empty directories or placeholder files.** `apps/web/src/types`, the mobile
  sub-directories and `infrastructure/terraform/*.tf` will appear with their first real file.
- **Added:** `tsconfig.base.json` (shared strict compiler options), `docker/postgres/`
  (creates the test database on first start), `apps/api/prisma.config.ts` (required by
  Prisma 7).

## Extending the system

A new feature is a new folder under `apps/api/src/modules/<feature>/` with the same
routes / controller / service / repository / schema files, mounted in `app.ts`. Protected
routes add the `authenticate` middleware and read `req.auth.userId`. Authorization rules
(for example "this coach may read this athlete's workouts") belong in the service layer and
must be decided from database state.
