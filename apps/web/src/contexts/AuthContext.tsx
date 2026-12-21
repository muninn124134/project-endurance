import type { LoginInput, RegisterInput, UserProfile } from '@athletehub/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { refreshSession, setSessionExpiredHandler } from '../services/api-client';
import { authService } from '../services/auth.service';

export interface AuthContextValue {
  /** null = signed out. */
  user: UserProfile | null;
  /** True while the initial session restore is in progress. */
  isLoading: boolean;
  /** True when the user was signed out because the session could not be renewed. */
  sessionExpired: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_KEY = ['auth', 'session'];

/** On page load there is no access token in memory: try to restore it from the refresh cookie. */
const restoreSession = (): Promise<UserProfile | null> =>
  refreshSession().then(
    (session) => session.user,
    () => null,
  );

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [sessionExpired, setSessionExpired] = useState(false);

  const { data: user = null, isLoading } = useQuery({
    queryKey: SESSION_KEY,
    queryFn: restoreSession,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const signOutLocally = useCallback(() => {
    queryClient.setQueryData(SESSION_KEY, null);
    // Drop every cached response belonging to the previous user. The session query itself
    // must survive: removing it would detach it from this provider's observer.
    queryClient.removeQueries({ predicate: (query) => query.queryKey !== SESSION_KEY });
  }, [queryClient]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setSessionExpired(true);
      signOutLocally();
    });
  }, [signOutLocally]);

  const value = useMemo<AuthContextValue>(() => {
    const login = async (input: LoginInput) => {
      const profile = await authService.login(input);
      setSessionExpired(false);
      queryClient.setQueryData(SESSION_KEY, profile);
    };
    return {
      user,
      isLoading,
      sessionExpired,
      login,
      register: async (input) => {
        await authService.register(input);
        await login({ email: input.email, password: input.password });
      },
      logout: async () => {
        try {
          await authService.logout();
        } finally {
          signOutLocally();
        }
      },
    };
  }, [user, isLoading, sessionExpired, queryClient, signOutLocally]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
