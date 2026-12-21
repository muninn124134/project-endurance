import type { ApiErrorBody, AuthSession } from '@endurance/shared';

const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? '/api/v1';

/**
 * The access token lives only in this module's memory: no token is ever written to
 * localStorage, sessionStorage or a readable cookie. It is lost on reload and restored through the HttpOnly refresh cookie.
 */
let accessToken: string | null = null;
let onSessionExpired: () => void = () => {};

/**
 * A non-secret flag saying "this browser probably has a session". It only decides whether a
 * session restore is worth attempting on page load, so signed-out visitors do not trigger a
 * pointless (and failing) refresh request. It grants nothing: the HttpOnly cookie does.
 */
const SESSION_HINT_KEY = 'ep_has_session';

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) !== null;
  } catch {
    return true; // storage unavailable: fall back to always trying
  }
}

export const setAccessToken = (token: string | null) => {
  accessToken = token;
  try {
    if (token) localStorage.setItem(SESSION_HINT_KEY, '1');
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // storage unavailable: the hint is only an optimization
  }
};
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
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        // Required by the API's CSRF check for cookie-authenticated requests.
        'X-Requested-With': 'XMLHttpRequest',
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection.');
  }
  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? 'Something went wrong. Please try again.',
      error?.details,
    );
  }
  return (body as { data: T }).data;
}

let refreshInFlight: Promise<AuthSession> | null = null;

/**
 * Exchanges the refresh cookie for a new access token.
 * Refresh tokens are single-use, so concurrent refreshes must never happen: calls are
 * de-duplicated within the tab, and serialized across tabs with the Web Locks API
 * (otherwise two tabs would trip the server's reuse detection and end the session).
 */
export function refreshSession(): Promise<AuthSession> {
  const run = () => send<AuthSession>('/auth/refresh', { method: 'POST' });
  refreshInFlight ??= (
    navigator.locks ? navigator.locks.request('endurance-auth-refresh', run) : run()
  )
    .then((session) => {
      setAccessToken(session.accessToken);
      return session;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

/** Authenticated request: on an expired access token, refreshes once and retries. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await send<T>(path, init);
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'INVALID_ACCESS_TOKEN') throw error;
    try {
      await refreshSession();
    } catch {
      setAccessToken(null);
      onSessionExpired();
      throw error;
    }
    return send<T>(path, init);
  }
}

export const postJson = <T>(path: string, body?: unknown) =>
  send<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
