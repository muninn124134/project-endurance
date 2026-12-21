# Authentication workflow

> **Status:** implemented and covered by integration tests.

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

## How the refresh token travels

| Client           | Sent to the client as                      | Sent back as           | Stored in                   |
| ---------------- | ------------------------------------------ | ---------------------- | --------------------------- |
| Web (browser)    | `HttpOnly; Secure; SameSite=Strict` cookie | The same cookie        | The browser cookie jar only |
| Mobile (planned) | `refreshToken` field in the JSON body      | `refreshToken` in body | Expo SecureStore            |

Both clients use the same endpoints. A native client opts into the body transport with the
`X-Client-Type: mobile` header at login. Details and rationale:
[`docs/security/authentication.md`](../security/authentication.md).
