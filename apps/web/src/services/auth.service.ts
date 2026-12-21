import type { AuthSession, LoginInput, RegisterInput, UserProfile } from '@athletehub/shared';
import { apiRequest, postJson, setAccessToken } from './api-client';

export const authService = {
  register: (input: RegisterInput) => postJson<{ user: UserProfile }>('/auth/register', input),

  async login(input: LoginInput): Promise<UserProfile> {
    const session = await postJson<AuthSession>('/auth/login', input);
    setAccessToken(session.accessToken);
    return session.user;
  },

  async logout(): Promise<void> {
    try {
      await postJson<void>('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  getProfile: async () => (await apiRequest<{ user: UserProfile }>('/auth/me')).user,
};
