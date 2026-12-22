import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useParams } from 'react-router';
import { WorkoutCalendar } from '../components/WorkoutCalendar';
import { coachingService } from '../services/coaching.service';

export function AthleteCalendarPage() {
  const { athleteId } = useParams();
  const athletes = useQuery({
    queryKey: ['coaching', 'athletes'],
    queryFn: coachingService.listAthletes,
  });

  if (!athleteId) return <Navigate to="/athletes" replace />;
  const athlete = athletes.data?.find((a) => a.id === athleteId);

  return (
    <div className="space-y-4">
      <div>
        <Link to="/athletes" className="text-sm font-medium text-emerald-700 hover:underline">
          ‹ Athletes
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{athlete?.name ?? 'Athlete'}</h1>
        {athlete && <p className="text-sm text-slate-600">{athlete.email}</p>}
      </div>

      <WorkoutCalendar athleteId={athleteId} />
    </div>
  );
}
