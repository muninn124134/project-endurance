import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ZoneMetrics } from '../components/ZoneMetrics';
import { useAuth } from '../hooks/useAuth';
import { coachingService } from '../services/coaching.service';

export function MetricsPage() {
  const { user } = useAuth();
  const isCoach = user?.roles.includes('COACH') ?? false;
  const isAthlete = user?.roles.includes('ATHLETE') ?? false;

  // For a coach, 'me' means their own training (only offered when they are also an athlete).
  const [selected, setSelected] = useState<string>(isAthlete ? 'me' : '');
  const athletes = useQuery({
    queryKey: ['coaching', 'athletes'],
    queryFn: coachingService.listAthletes,
    enabled: isCoach,
  });

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Metrics</h1>

      {isCoach ? (
        <>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="metrics-who">
              Whose metrics
            </label>
            <select
              id="metrics-who"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="block w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {!isAthlete && <option value="">Choose an athlete…</option>}
              {isAthlete && <option value="me">Myself</option>}
              {athletes.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {selected === '' ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Pick an athlete to see their weekly metrics.
            </p>
          ) : (
            <ZoneMetrics key={selected} athleteId={selected === 'me' ? undefined : selected} />
          )}
        </>
      ) : (
        <ZoneMetrics />
      )}
    </section>
  );
}
