# Endurance Project Mobile

Expo (React Native + TypeScript) application shell. **Only the project structure exists today**:
there are no authentication screens and the app does not talk to the API yet.

```bash
pnpm dev:mobile   # from the repository root; opens the Expo dev server
```

## Planned structure

| Directory         | Responsibility                                                 |
| ----------------- | -------------------------------------------------------------- |
| `src/screens/`    | Full-screen views (currently a placeholder)                    |
| `src/components/` | Reusable UI components                                         |
| `src/navigation/` | Navigators and route guards                                    |
| `src/services/`   | API client and secure token storage                            |
| `src/types/`      | App-specific types (shared ones come from `@endurance/shared`) |

Directories are created when their first real file is added.

## Authentication contract (already supported by the API)

The mobile app uses the same endpoints as the web app. The only difference is how the refresh
token travels, because native apps have no HttpOnly cookie jar:

1. Send the header `X-Client-Type: mobile` on `POST /api/v1/auth/login`.
   The response body then includes `refreshToken` (and no cookie is set).
2. Store the refresh token with **Expo SecureStore** (Keychain / Keystore). Keep the access
   token in memory only.
3. To refresh or log out, send `{ "refreshToken": "..." }` in the JSON body of
   `POST /api/v1/auth/refresh` / `POST /api/v1/auth/logout`.
4. Every refresh returns a **new** refresh token. Replace the stored one immediately; the
   old one is revoked and presenting it again revokes the whole session.

See [`docs/security/authentication.md`](../../docs/security/authentication.md).
