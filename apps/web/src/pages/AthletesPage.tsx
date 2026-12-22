import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Alert } from '../components/Alert';
import { coachingService } from '../services/coaching.service';

export function AthletesPage() {
  const athletes = useQuery({
    queryKey: ['coaching', 'athletes'],
    queryFn: coachingService.listAthletes,
  });

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Your athletes</h1>
        <p className="mt-1 text-sm text-slate-600">Open an athlete to plan their training.</p>
      </div>

      {athletes.isError && <Alert>Could not load your athletes. Try again.</Alert>}

      {athletes.data && athletes.data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          No athletes yet. Share your coach code (in{' '}
          <Link to="/settings" className="font-medium text-emerald-700 hover:underline">
            Settings
          </Link>
          ) so athletes can link to you.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {athletes.data?.map((athlete) => (
            <li key={athlete.id}>
              <Link
                to={`/athletes/${athlete.id}`}
                className="flex items-center justify-between px-5 py-4 hover:bg-slate-50"
              >
                <div>
                  <div className="text-sm font-medium">{athlete.name}</div>
                  <div className="text-xs text-slate-500">{athlete.email}</div>
                </div>
                <span className="text-slate-400">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
