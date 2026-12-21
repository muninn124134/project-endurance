import { Outlet } from 'react-router';
import { Logo } from '../components/Logo';

export function AuthLayout() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Outlet />
      </div>
      <p className="mt-6 text-xs text-slate-500">Training management for coaches and athletes.</p>
    </main>
  );
}
