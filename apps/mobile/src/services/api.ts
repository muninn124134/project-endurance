import {
  CLIENT_TYPE_HEADER,
  MOBILE_CLIENT_TYPE,
  type ApiErrorBody,
  type AuthSession,
} from '@endurance/shared';
import { tokenStore } from './token-store';

/** Set EXPO_PUBLIC_API_URL to reach the API from a phone (see the mobile README). */
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

// Passwords and tokens travel to this address: a release build must never send them in clear
// text. Plain http is accepted only in development (a phone reaching the computer's LAN IP).
if (!__DEV__ && !API_URL.startsWith('https://')) {
  throw new Error('EXPO_PUBLIC_API_URL must be an https:// address in a release build');
}

/** The access token is kept in memory only; the refresh token is in the keystore. */
let accessToken: string | null = null;
let onSessionExpired: () => void = () => {};

export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

async function send<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        // Tells the API to return the refresh token in the body instead of a cookie.
        [CLIENT_TYPE_HEADER]: MOBILE_CLIENT_TYPE,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection.');
  }
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as { data: T } | ApiErrorBody | null;
  if (response.ok && body && 'data' in body) return body.data;
  const error = body && 'error' in body ? body.error : null;
  throw new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN_ERROR',
    error?.message ?? 'Something went wrong. Try again.',
    error?.details,
  );
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

async function storeSession(session: AuthSession): Promise<AuthSession> {
  accessToken = session.accessToken;
  if (session.refreshToken) await tokenStore.set(session.refreshToken);
  return session;
}

export async function clearSession() {
  accessToken = null;
  await tokenStore.clear();
}

// One refresh at a time: refresh tokens rotate, so two parallel refreshes would look like
// token reuse and the API would revoke the whole session.
let refreshing: Promise<AuthSession | null> | null = null;

/** Exchanges the stored refresh token for a new session; null when there is none. */
export function refreshSession(): Promise<AuthSession | null> {
  refreshing ??= (async () => {
    const refreshToken = await tokenStore.get();
    if (!refreshToken) return null;
    try {
      return await storeSession(
        await send<AuthSession>('/auth/refresh', json('POST', { refreshToken })),
      );
    } catch (error) {
      // Offline is not "signed out": keep the token and let the caller retry later.
      if (error instanceof ApiError && error.code === 'NETWORK_ERROR') throw error;
      await clearSession();
      return null;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** An authenticated request that renews an expired access token once and retries. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await send<T>(path, init);
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'INVALID_ACCESS_TOKEN') throw error;
    if (!(await refreshSession())) {
      onSessionExpired();
      throw error;
    }
    return send<T>(path, init);
  }
}

export const authApi = {
  login: async (email: string, password: string) =>
    storeSession(await send<AuthSession>('/auth/login', json('POST', { email, password }))),

  register: (input: { name: string; email: string; password: string; roles: string[] }) =>
    send<unknown>('/auth/register', json('POST', input)),

  /** Every other session is revoked; this one continues with fresh, rotated tokens. */
  changePassword: async (input: { currentPassword: string; newPassword: string }) =>
    storeSession(await apiRequest<AuthSession>('/auth/change-password', json('POST', input))),

  logout: async () => {
    const refreshToken = await tokenStore.get();
    await clearSession();
    // Best effort: the local session is already gone even if the server is unreachable.
    if (refreshToken) await send('/auth/logout', json('POST', { refreshToken })).catch(() => {});
  },
};

export const post = <T>(path: string, body?: unknown) => apiRequest<T>(path, json('POST', body));
