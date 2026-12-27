import type { OnboardingInput, Role, UserProfile } from '@endurance/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  authApi,
  clearSession,
  post,
  refreshSession,
  setSessionExpiredHandler,
} from '../services/api';

interface AuthContextValue {
  user: UserProfile | null;
  /** True while the stored session is being restored at app start. */
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    roles: Role[];
  }) => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    refreshSession()
      .then((session) => setUser(session?.user ?? null))
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      signIn: async (email, password) => setUser((await authApi.login(email, password)).user),
      register: async (input) => {
        await authApi.register(input);
        setUser((await authApi.login(input.email, input.password)).user);
      },
      completeOnboarding: async (input) =>
        setUser((await post<{ user: UserProfile }>('/onboarding', input)).user),
      signOut: async () => {
        await authApi.logout().catch(clearSession);
        // Another account must never see this one's cached data.
        queryClient.clear();
        setUser(null);
      },
    }),
    [user, isLoading, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
