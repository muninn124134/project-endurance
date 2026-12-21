# Authentication API reference

Base URL (local): `http://localhost:3000/api/v1`

All requests and responses are JSON. Successful responses are wrapped in `{ "data": ... }`,
failures in `{ "error": { "code", "message", "details?" } }`.

## Common error codes

| Status | Code                       | Meaning                                                    |
| ------ | -------------------------- | ---------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`         | Body failed validation; `details` lists each field problem |
| 400    | `BAD_REQUEST`              | Malformed JSON                                             |
| 400    | `INVALID_CURRENT_PASSWORD` | The current password sent to change-password is wrong      |
| 401    | `INVALID_CREDENTIALS`      | Wrong email or password (deliberately not distinguished)   |
| 401    | `INVALID_ACCESS_TOKEN`     | Access token missing, malformed, forged or expired         |
| 401    | `INVALID_REFRESH_TOKEN`    | Refresh token missing, unknown, expired, revoked or reused |
| 403    | `ORIGIN_NOT_ALLOWED`       | Browser request from an origin outside the allowlist       |
| 403    | `CSRF_CHECK_FAILED`        | Cookie-authenticated request without the required headers  |
| 404    | `NOT_FOUND`                | Unknown route                                              |
| 409    | `EMAIL_ALREADY_REGISTERED` | An account with this email exists                          |
| 413    | `BAD_REQUEST`              | Body larger than 10 kB                                     |
| 429    | `RATE_LIMITED`             | Too many requests from this IP                             |
| 500    | `INTERNAL_ERROR`           | Unexpected error (details are logged, never returned)      |

## Browser clients

Browsers must send `X-Requested-With: XMLHttpRequest` and include credentials
(`fetch(..., { credentials: 'include' })`) on `/auth/refresh` and `/auth/logout`. The refresh
token is managed entirely by the browser as an HttpOnly cookie.

## Native clients

Send `X-Client-Type: mobile` on login to receive the refresh token in the body, then pass it
as `{ "refreshToken": "..." }` to `/auth/refresh` and `/auth/logout`.

---

## POST /auth/register

Creates an account. Does not log the user in.

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "<10-128 chars, upper + lower + digit>",
  "roles": ["COACH", "ATHLETE"]
}
```

| Field      | Rules                                                                  |
| ---------- | ---------------------------------------------------------------------- |
| `name`     | 2 to 100 characters after trimming                                     |
| `email`    | Valid address; trimmed and lowercased before storage                   |
| `password` | 10 to 128 characters; at least one lowercase, one uppercase, one digit |
| `roles`    | Non-empty array of unique values from `COACH`, `ATHLETE`               |

**201 Created**

```json
{
  "data": {
    "user": {
      "id": "0f8b6c1e-2d4a-4f6b-9c3e-1a2b3c4d5e6f",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "roles": ["COACH", "ATHLETE"],
      "createdAt": "2026-12-21T20:00:00.000Z"
    }
  }
}
```

Errors: `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_REGISTERED`, `429 RATE_LIMITED`.

## POST /auth/login

```json
{ "email": "ada@example.com", "password": "..." }
```

**200 OK (browser)** plus `Set-Cookie: ep_refresh=...; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`

```json
{
  "data": {
    "user": {
      "id": "...",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "roles": ["COACH"],
      "createdAt": "..."
    },
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 900
  }
}
```

**200 OK (with `X-Client-Type: mobile`)**: same body plus `"refreshToken": "<token>"`, and no
cookie.

Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ORIGIN_NOT_ALLOWED`,
`429 RATE_LIMITED`.

## POST /auth/refresh

Exchanges a refresh token for a new access token **and a new refresh token**. The presented
refresh token is revoked and must not be used again: reusing it revokes the entire session.

- Browser: no body; the cookie is sent automatically.
- Native: `{ "refreshToken": "<token>" }`

**200 OK**: same shape as the login response (new cookie for browsers, new `refreshToken`
in the body for native clients).

Errors: `401 INVALID_REFRESH_TOKEN`, `403 CSRF_CHECK_FAILED`, `403 ORIGIN_NOT_ALLOWED`,
`429 RATE_LIMITED`.

## POST /auth/logout

Revokes the session the refresh token belongs to and clears the cookie.

- Browser: no body. Native: `{ "refreshToken": "<token>" }`

**204 No Content**, always, including when the token is unknown, expired or missing (the
endpoint is idempotent and reveals nothing about token validity).

Errors: `403 CSRF_CHECK_FAILED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`.

## POST /auth/change-password

Requires `Authorization: Bearer <accessToken>`.

```json
{ "currentPassword": "...", "newPassword": "<10-128 chars, upper + lower + digit>" }
```

Every refresh session and every access token of the account is invalidated, including the
ones used for this request. The response is a **new session** for the calling client, in the
same shape as the login response (new cookie for browsers; new `refreshToken` in the body
for native clients sending `X-Client-Type: mobile`). Replace the stored tokens with it.

**200 OK**: same shape as the login response.

Errors: `400 VALIDATION_ERROR` (weak new password, or same as the current one),
`400 INVALID_CURRENT_PASSWORD`, `401 INVALID_ACCESS_TOKEN`, `403 CSRF_CHECK_FAILED`,
`429 RATE_LIMITED`.

## GET /auth/me

Requires `Authorization: Bearer <accessToken>`.

**200 OK**

```json
{
  "data": {
    "user": {
      "id": "...",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "roles": ["COACH"],
      "createdAt": "..."
    }
  }
}
```

Errors: `401 INVALID_ACCESS_TOKEN` (also returned after a password change or when the account
no longer exists).

## GET /health

`200 OK` with `{ "data": { "status": "ok" } }`. No authentication.

---

## Trying it with curl

```bash
API=http://localhost:3000/api/v1

curl -s $API/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"<your password>","roles":["COACH"]}'

# Log in as a native client to get the refresh token in the body
curl -s $API/auth/login -H 'Content-Type: application/json' -H 'X-Client-Type: mobile' \
  -d '{"email":"ada@example.com","password":"<your password>"}'

curl -s $API/auth/me -H "Authorization: Bearer <accessToken>"

curl -s $API/auth/refresh -H 'Content-Type: application/json' -d '{"refreshToken":"<refreshToken>"}'

curl -s -o /dev/null -w '%{http_code}\n' $API/auth/logout \
  -H 'Content-Type: application/json' -d '{"refreshToken":"<refreshToken>"}'
```
