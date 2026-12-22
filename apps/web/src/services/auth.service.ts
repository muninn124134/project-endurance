import type {
  AuthSession,
  ChangePasswordInput,
  LoginInput,
  OnboardingInput,
  RegisterInput,
  UserProfile,
} from '@endurance/shared';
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

  /** Every other session of the account is revoked; this one continues with fresh tokens. */
  async changePassword(input: ChangePasswordInput): Promise<void> {
    const session = await apiRequest<AuthSession>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setAccessToken(session.accessToken);
  },

  getProfile: async () => (await apiRequest<{ user: UserProfile }>('/auth/me')).user,

  completeOnboarding: async (input: OnboardingInput): Promise<UserProfile> =>
    (
      await apiRequest<{ user: UserProfile }>('/athlete/onboarding', {
        method: 'POST',
        body: JSON.stringify(input),
      })
    ).user,
};
