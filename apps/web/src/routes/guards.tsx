import { Navigate, Outlet, useLocation } from 'react-router';
import { Spinner } from '../components/Button';
import { useAuth } from '../hooks/useAuth';

function FullPageLoader() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center text-emerald-600">
      <Spinner className="size-8" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Only signed-in users. Remembers where the visitor was going. */
export function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** App pages: an athlete who has not answered the onboarding questions is sent there first. */
export function RequireOnboarding() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (user && !user.onboardingComplete) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

/** Coach-only pages: a non-coach is sent back to the home calendar. */
export function RequireCoach() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (!user?.roles.includes('COACH')) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Athlete-only pages: a coach-only account is sent back to the home calendar. */
export function RequireAthlete() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (!user?.roles.includes('ATHLETE')) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Login/registration pages: signed-in users are sent on to the app. */
export function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageLoader />;
  if (user) {
    const from: unknown = location.state?.from;
    return <Navigate to={typeof from === 'string' ? from : '/'} replace />;
  }
  return <Outlet />;
}
