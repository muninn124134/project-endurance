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

/** Login/registration pages: signed-in users are sent on to the app. */
export function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageLoader />;
  if (user) {
    const from: unknown = location.state?.from;
    return <Navigate to={typeof from === 'string' ? from : '/dashboard'} replace />;
  }
  return <Outlet />;
}
