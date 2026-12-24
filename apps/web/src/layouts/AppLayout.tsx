import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { AddAthleteModal } from '../components/AddAthleteModal';
import { AddCoachModal } from '../components/AddCoachModal';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { useAuth } from '../hooks/useAuth';

const addButtonClass =
  'inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-50'
  }`;

export function AppLayout() {
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [modal, setModal] = useState<'coach' | 'athlete' | null>(null);
  const isAthlete = user?.roles.includes('ATHLETE') ?? false;
  const isCoach = user?.roles.includes('COACH') ?? false;

  const handleLogout = async () => {
    setSigningOut(true);
    // The route guard redirects to /login as soon as the session is cleared.
    await logout().catch(() => undefined);
  };

  return (
    <div className="min-h-dvh">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="Home">
              <Logo />
            </Link>
            <nav className="flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Calendar
              </NavLink>
              {isCoach && (
                <NavLink to="/athletes" className={navLinkClass}>
                  Athletes
                </NavLink>
              )}
              {isCoach && (
                <NavLink to="/templates" className={navLinkClass}>
                  Workout Templates
                </NavLink>
              )}
              {isAthlete && (
                <NavLink to="/plan" className={navLinkClass}>
                  AI Plan
                </NavLink>
              )}
              <NavLink to="/metrics" className={navLinkClass}>
                Metrics
              </NavLink>
              <NavLink to="/settings" className={navLinkClass}>
                Settings
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {isCoach && (
              <button type="button" className={addButtonClass} onClick={() => setModal('athlete')}>
                <span aria-hidden="true">+</span> Add athlete
              </button>
            )}
            {isAthlete && (
              <button type="button" className={addButtonClass} onClick={() => setModal('coach')}>
                <span aria-hidden="true">+</span> Add coach
              </button>
            )}
            <span className="hidden text-sm text-slate-600 sm:inline">{user?.email}</span>
            <Button variant="secondary" loading={signingOut} onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>

      {modal === 'coach' && <AddCoachModal onClose={() => setModal(null)} />}
      {modal === 'athlete' && <AddAthleteModal onClose={() => setModal(null)} />}
    </div>
  );
}
