# Authentication security

This document records the security decisions behind Endurance Project's authentication, why they were
made, and the threats they address. Everything described here is implemented and covered by
integration tests unless it is explicitly marked as **not implemented**.

## 1. Summary of the design

| Concern              | Decision                                                                               |
| -------------------- | -------------------------------------------------------------------------------------- |
| Password storage     | Argon2id (64 MiB, 3 iterations, parallelism 4), unique salt per hash                   |
| Access token         | JWT, HS256, 15 minutes, payload contains only `sub`, `ver`, `iss`, `aud`, `iat`, `exp` |
| Refresh token        | 256-bit random value, 7 days, single use, only its SHA-256 hash is stored              |
| Refresh rotation     | Every use revokes the token and issues a new one in the same _family_                  |
| Reuse detection      | Presenting a revoked token revokes the whole family                                    |
| Web token storage    | Access token in JavaScript memory; refresh token in an HttpOnly cookie                 |
| Mobile token storage | Refresh token in the response body, to be kept in Expo SecureStore                     |
| CSRF                 | `SameSite=Strict` cookie + origin allowlist + required custom header                   |
| Authorization data   | Roles are read from the database on each request, never from the client                |

## 2. Passwords

- **Argon2id** through the `argon2` package (the reference C implementation). Parameters are
  above the OWASP minimum and are stored inside each hash, so they can be raised later without
  invalidating existing passwords.
- **Policy** (enforced by the shared Zod schema on both client and server): 10 to 128
  characters with at least one lowercase letter, one uppercase letter and one digit. The upper
  bound exists so that an attacker cannot force the server to hash megabytes of input.
- The plain-text password is never stored, logged, or returned. The hash never leaves the
  users module: every response goes through `toUserProfile`, which is an explicit allowlist of
  fields.
- **Constant work on login:** when the email is unknown, the API still verifies the password
  against a dummy hash. "Unknown account" and "wrong password" take the same time and return
  the same body (`401 INVALID_CREDENTIALS`).

## 3. Access tokens (JWT)

- Signed with **HS256** using `JWT_ACCESS_SECRET` (validated at startup: at least 32
  characters). HS256 is appropriate while a single service both issues and verifies tokens;
  if other services ever need to verify them, switch to an asymmetric algorithm (EdDSA/RS256)
  so they do not need the signing key.
- Verification pins `algorithms: ['HS256']`, `issuer` and `audience`. Tokens using `none`, a
  different algorithm, another issuer/audience, or an expired `exp` are rejected (tested).
- The payload carries **no personal data and no roles**: only the standard claims and `ver`,
  the user's token version. Roles are loaded from the database, so a role change takes effect
  immediately instead of when the token expires.
- **Token version:** each user has a `token_version` counter. The `authenticate` middleware
  compares the token's `ver` with the database on every request (one primary-key lookup), so
  incrementing the counter invalidates every access token of that user at once. This happens
  on password change. The same lookup rejects tokens of deleted accounts.
- Logout does **not** invalidate the access token of that session (it revokes the refresh
  session only); it stays valid for at most 15 minutes. This is the accepted trade-off that
  keeps logout from signing out the user's other devices.

## 4. Refresh tokens and sessions

Each refresh token is one row in `refresh_sessions`.

- **Generation:** 32 bytes from the operating system CSPRNG (`crypto.randomBytes`).
- **Storage:** only `SHA-256(token)` is stored. A database leak therefore does not yield usable
  tokens. A fast hash is sufficient here because the input is a 256-bit random value; slow
  hashes only help against guessable inputs such as passwords.
- **Rotation:** a refresh token can be used exactly once. Using it revokes it (`ROTATED`) and
  creates a successor with the same `family_id`. The revoke-and-create runs in one database
  transaction and the revoke is conditional (`WHERE revoked_at IS NULL`), so two concurrent
  requests with the same token cannot both succeed.
- **Reuse detection:** if a token that is already revoked is presented, either the legitimate
  client or an attacker is replaying a stolen token, and the server cannot know which. The
  whole family is revoked (`REUSE_DETECTED`), a warning is logged (user id and family id only),
  and the user has to log in again.
- **Expiry:** 7 days per token, sliding with each rotation.
- **Logout:** revokes every active token of the family (`LOGOUT`) and clears the cookie. It is
  idempotent: an unknown or expired token still returns `204`, so the endpoint reveals nothing.
- **One error for every failure:** unknown, expired, revoked and reused tokens all return
  `401 INVALID_REFRESH_TOKEN`.

### Why two transports for one backend

|                | Web                                             | Mobile (contract ready, app not built)  |
| -------------- | ----------------------------------------------- | --------------------------------------- |
| Receives token | `Set-Cookie: ep_refresh=...`                    | `refreshToken` in the JSON body         |
| Opt-in         | Default                                         | Header `X-Client-Type: mobile` at login |
| Sends token    | Cookie, automatically                           | `{ "refreshToken": "..." }` in the body |
| Storage        | Browser cookie jar (not readable by JavaScript) | Expo SecureStore (Keychain / Keystore)  |

A browser has no storage that is safe from XSS except HttpOnly cookies, so the web client never
sees its refresh token. A native app has no cookie jar worth trusting but does have
hardware-backed secure storage, so it receives the token explicitly. The service layer is
identical for both; only the controller chooses the transport.

`localStorage` and `sessionStorage` are never used for any token. The web app stores one
non-secret flag in `localStorage` (`ep_has_session`) meaning "this browser probably has a
session". It only decides whether a session restore is attempted on page load, so signed-out
visitors do not fire a refresh request that is bound to fail. Forging it gains nothing: the
request still needs the HttpOnly cookie.

### Password change

`POST /auth/change-password` requires a valid access token **and** the current password, so a
stolen access token alone cannot take over the account. In one database transaction it stores
the new Argon2id hash, increments the token version and revokes every refresh session
(`PASSWORD_CHANGED`). The client that made the change receives a brand-new session; every
other device is signed out immediately. The new password must satisfy the password policy and
differ from the current one. The endpoint shares the strict rate limit of login.

## 5. Cookie configuration

```
Set-Cookie: ep_refresh=<token>; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth; Max-Age=604800
```

- `HttpOnly`: not readable by JavaScript, so XSS cannot exfiltrate it.
- `Secure`: sent over HTTPS only. Controlled by `COOKIE_SECURE`; the API **refuses to start**
  in production with it disabled. It is `false` only for plain-HTTP local development.
- `SameSite=Strict`: never attached to cross-site requests.
- `Path=/api/v1/auth`: the browser only sends it to the endpoints that need it.

Deployment constraint: the web app and the API must be **same-site** (for example
`app.example.com` and `api.example.com`), otherwise a `SameSite=Strict` cookie is not sent.

## 6. CSRF protection

Only the refresh cookie is ambient authority; the access token is sent in a header by
JavaScript and is immune to CSRF. The cookie-authenticated endpoints (`/auth/refresh`,
`/auth/logout`) are protected by three independent layers:

1. **`SameSite=Strict`** on the cookie.
2. **Origin validation:** any request carrying an `Origin` header must match
   `CORS_ALLOWED_ORIGINS`; a cookie-authenticated request _must_ carry one.
3. **Required custom header** (`X-Requested-With`) on cookie-authenticated requests. HTML forms
   cannot set it, and a cross-site `fetch` cannot send it without a CORS preflight, which the
   allowlist rejects.

The origin check also applies to `/auth/login` and `/auth/register`, which prevents login CSRF
(an attacker silently logging a victim into the attacker's account).

A synchronizer/double-submit CSRF token was considered and not added: with no cross-site
cookie use and an exact-match origin allowlist it would not close any additional gap.

## 7. Other controls

- **Input validation:** every request body is parsed by a Zod schema before reaching a
  controller; unknown fields are stripped. Emails are trimmed and lowercased, and a database
  `CHECK` constraint guarantees no un-normalized email can be stored.
- **SQL injection:** all queries go through Prisma's parameterized operations. No raw SQL is
  built from user input.
- **Rate limiting:** per IP, per 15 minutes. `RATE_LIMIT_AUTH_MAX` (default 10) for `/login`,
  `/register` and `/change-password`; ten times that for `/refresh` and `/logout`. Counters
  are stored in PostgreSQL (`rate_limits`) and incremented with a single atomic statement, so
  they are shared by every API instance, survive restarts and cannot under-count concurrent
  requests. PostgreSQL was chosen over Redis because it adds no new infrastructure and the
  cost (one write per limited request) is negligible for the auth endpoints; the store is
  isolated in one file if that ever changes.
- **Time zone:** the database session is pinned to UTC, so stored instants and SQL-side
  `now()` always agree regardless of the server's default zone.
- **HTTP headers:** Helmet defaults (CSP, HSTS, `nosniff`, frame protection, no
  `X-Powered-By`). Auth responses are sent with `Cache-Control: no-store`.
- **CORS:** explicit allowlist from `CORS_ALLOWED_ORIGINS`; no wildcard, credentials enabled
  only for those origins.
- **Body size:** JSON bodies are limited to 10 kB.
- **Error handling:** one central handler. Clients receive `{ error: { code, message } }`;
  stack traces, SQL errors and internal messages are logged server-side only.
- **Logging:** structured request logs (pino). Request and response bodies are never logged;
  `Authorization`, `Cookie` and `Set-Cookie` headers are redacted.
- **Configuration:** environment variables are validated at startup with Zod. The process
  exits with the list of invalid variable _names_ (never values). No secret has a default.
- **Authorization principle:** the client never tells the server who it is or what it may do.
  Identity comes from the verified token, roles from the database, and future resource access
  will be decided on the backend from the coach-athlete relationship.

## 8. Threat model

Scope: registration, login, token refresh, logout and authenticated requests.

| #   | Threat                                           | Mitigation                                                                                           | Residual risk / next step                                                                                                                    |
| --- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Online password guessing / credential stuffing   | Per-IP rate limit, password policy, generic errors                                                   | Distributed attacks bypass per-IP limits. Add per-account throttling and breached-password checks.                                           |
| T2  | Offline cracking after a database leak           | Argon2id with per-password salt                                                                      | Weak passwords remain crackable in principle; policy reduces this.                                                                           |
| T3  | Account enumeration through login                | Identical response and equalized timing for unknown email / wrong password                           | None known on login.                                                                                                                         |
| T4  | Account enumeration through registration         | Rate limit only                                                                                      | **Accepted:** `409 EMAIL_ALREADY_REGISTERED` reveals that an email is registered. Removing it requires an email-verification flow (planned). |
| T5  | Refresh token theft (XSS, malware, device theft) | HttpOnly cookie on web, SecureStore on mobile, rotation, reuse detection, 7-day expiry               | A stolen token works until either party uses the rotated-out one.                                                                            |
| T6  | Refresh tokens read from a leaked database       | Only SHA-256 hashes are stored                                                                       | None: hashes of 256-bit random values cannot be reversed.                                                                                    |
| T7  | Access token theft                               | Kept in memory only, 15-minute lifetime, HTTPS; all tokens are invalidated when the password changes | Valid until expiry or password change.                                                                                                       |
| T8  | Token forgery, `alg=none`, algorithm confusion   | Pinned algorithm, issuer and audience; 32+ character secret validated at startup                     | Depends on the secret staying secret (Secrets Manager planned).                                                                              |
| T9  | CSRF on cookie endpoints, login CSRF             | SameSite=Strict, origin allowlist, required custom header                                            | None known.                                                                                                                                  |
| T10 | XSS in the web app                               | React escaping, no `dangerouslySetInnerHTML`, Helmet CSP on API responses, no tokens in web storage  | An XSS could still act as the user while the tab is open. Add a CSP for the web host at deployment.                                          |
| T11 | Privilege escalation by forging roles            | Roles only come from the database; none are accepted from tokens or request data after registration  | Role-specific authorization rules arrive with the features that need them.                                                                   |
| T12 | SQL injection                                    | Prisma parameterized queries, Zod validation                                                         | None known.                                                                                                                                  |
| T13 | Sensitive data in logs or error responses        | Header redaction, no body logging, generic 500 responses                                             | Review whenever new log statements are added.                                                                                                |
| T14 | Denial of service through expensive requests     | Rate limiting (shared PostgreSQL store), 10 kB body limit, 128-character password limit              | Per-IP only; a distributed attack needs an upstream WAF.                                                                                     |
| T15 | Session fixation / indefinite sessions           | New token family at every login, rotation, expiry, logout revocation                                 | No absolute session lifetime: an actively used session can be extended indefinitely.                                                         |
| T16 | Self-registration with any role                  | Both roles are intentionally self-service                                                            | **Accepted:** a role alone grants no access to anyone's data; access will require an approved relationship.                                  |
| T17 | Account takeover with a hijacked session         | Changing the password requires the current password and signs out every other device                 | Without email verification the owner is not notified of a change.                                                                            |

## 9. Not implemented yet

These are deliberate omissions for this iteration, listed so they are not mistaken for
existing protections:

- Email verification and password reset by email ("forgot my password").
- Multi-factor authentication.
- Per-account lockout or throttling (only per-IP rate limiting exists).
- Breached-password screening.
- Absolute maximum session lifetime and a "log out of all devices" endpoint.
- Scheduled cleanup of expired `refresh_sessions` rows.
- Secret storage in AWS Secrets Manager and key rotation.
