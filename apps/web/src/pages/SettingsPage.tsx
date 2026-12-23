import type { CoachAthleteCount, PrimarySport, Role, TrainingExperience } from '@endurance/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Alert } from '../components/Alert';
import { MyCoaches } from '../components/MyCoaches';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/auth.service';

const ROLE_LABELS: Record<Role, string> = { COACH: 'Coach', ATHLETE: 'Athlete' };
const EXPERIENCE_LABELS: Record<TrainingExperience, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};
const SPORT_LABELS: Record<PrimarySport, string> = {
  RUNNING: 'Running',
  CYCLING: 'Cycling',
  SWIMMING: 'Swimming',
  GYM: 'Gym',
  OTHER: 'Other',
};
const ATHLETE_COUNT_LABELS: Record<CoachAthleteCount, string> = {
  NONE: 'None yet',
  FEW: 'A few',
  MANY: 'Many',
};

export function SettingsPage() {
  const { user: sessionUser } = useAuth();
  const profile = useQuery({
    queryKey: ['auth', 'profile'],
    queryFn: authService.getProfile,
    initialData: sessionUser ?? undefined,
    staleTime: 0,
  });
  const user = profile.data;
  if (!user) return null;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Your account and personal data.</p>
      </div>

      {profile.isError && (
        <Alert>Could not refresh your profile. Showing the last known data.</Alert>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Your account</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Name</dt>
            <dd className="mt-1 font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="mt-1 font-medium break-all">{user.email}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Roles</dt>
            <dd className="mt-1 flex flex-wrap gap-2">
              {user.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-600/20 ring-inset"
                >
                  {ROLE_LABELS[role]}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </div>

      {user.athleteProfile && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Your training</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Experience</dt>
              <dd className="mt-1 font-medium">
                {EXPERIENCE_LABELS[user.athleteProfile.experience]}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Main sport</dt>
              <dd className="mt-1 font-medium">
                {user.athleteProfile.primarySport === 'OTHER'
                  ? user.athleteProfile.otherSport
                  : SPORT_LABELS[user.athleteProfile.primarySport]}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {user.roles.includes('ATHLETE') && <MyCoaches />}

      {user.coachProfile && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Coaching</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Athletes</dt>
              <dd className="mt-1 font-medium">
                {ATHLETE_COUNT_LABELS[user.coachProfile.athleteCount]}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Sports you coach</dt>
              <dd className="mt-1 font-medium">
                {user.coachProfile.sportsCoached.map((s) => SPORT_LABELS[s]).join(', ')}
              </dd>
            </div>
          </dl>
          {user.coachCode && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <dt className="text-sm text-slate-500">Your coach code</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tracking-wider">
                {user.coachCode}
              </dd>
              <p className="mt-1 text-xs text-slate-500">
                Share this with athletes so they can link to you.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Security</h2>
        <Link
          to="/account/password"
          className="mt-3 inline-block text-sm font-medium text-emerald-700 hover:underline"
        >
          Change password
        </Link>
      </div>
    </section>
  );
}
