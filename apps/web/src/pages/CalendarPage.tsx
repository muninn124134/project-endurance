import type { CreateWorkoutInput, PrimarySport, Workout } from '@endurance/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { ApiError } from '../services/api-client';
import { workoutsService } from '../services/workouts.service';

const SPORTS: { value: PrimarySport; label: string }[] = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'CYCLING', label: 'Cycling' },
  { value: 'SWIMMING', label: 'Swimming' },
  { value: 'OTHER', label: 'Other' },
];

const SPORT_PILL: Record<PrimarySport, string> = {
  RUNNING: 'bg-orange-50 text-orange-800',
  CYCLING: 'bg-blue-50 text-blue-800',
  SWIMMING: 'bg-teal-50 text-teal-800',
  OTHER: 'bg-slate-100 text-slate-700',
};

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Local calendar day as YYYY-MM-DD (no UTC shift). */
const fmt = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function mondayOf(ref: Date): Date {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

const addDays = (d: Date, n: number) => {
  const next = new Date(d);
  next.setDate(next.getDate() + n);
  return next;
};

export function CalendarPage() {
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [addingFor, setAddingFor] = useState<string | null>(null);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const from = fmt(days[0]!);
  const to = fmt(days[6]!);
  const today = fmt(new Date());

  const workouts = useQuery({
    queryKey: ['workouts', from, to],
    queryFn: () => workoutsService.list(from, to),
  });

  const byDay = useMemo(() => {
    const map = new Map<string, Workout[]>();
    for (const w of workouts.data ?? []) {
      const list = map.get(w.date) ?? [];
      list.push(w);
      map.set(w.date, list);
    }
    return map;
  }, [workouts.data]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['workouts'] });

  const createMutation = useMutation({
    mutationFn: workoutsService.create,
    onSuccess: () => {
      invalidate();
      setAddingFor(null);
    },
  });
  const removeMutation = useMutation({ mutationFn: workoutsService.remove, onSuccess: invalidate });

  const rangeLabel = `${days[0]!.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${days[6]!.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Training week</h1>
          <p className="text-sm text-slate-600">{rangeLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setWeekStart(mondayOf(new Date()))}>
            This week
          </Button>
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            className="grid size-9 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            className="grid size-9 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
          >
            ›
          </button>
        </div>
      </div>

      {workouts.isError && <Alert>Could not load your training week. Try again.</Alert>}
      {createMutation.isError && (
        <Alert>
          {createMutation.error instanceof ApiError
            ? createMutation.error.message
            : 'Could not save the workout.'}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
        {days.map((day) => {
          const key = fmt(day);
          const items = byDay.get(key) ?? [];
          const isToday = key === today;
          return (
            <div
              key={key}
              className={`min-h-40 rounded-xl border bg-white p-2 ${isToday ? 'border-2 border-emerald-600' : 'border-slate-200'}`}
            >
              <div className="mb-2 text-center">
                <div
                  className={`text-xs uppercase tracking-wide ${isToday ? 'font-medium text-emerald-700' : 'text-slate-500'}`}
                >
                  {DAY_NAMES[(day.getDay() + 6) % 7]}
                  {isToday && ' · today'}
                </div>
                <div className="text-sm font-medium">{day.getDate()}</div>
              </div>

              <div className="space-y-1.5">
                {items.map((w) => (
                  <div key={w.id} className="group rounded-lg border border-slate-200 p-2">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${SPORT_PILL[w.sport]}`}
                      >
                        {SPORTS.find((s) => s.value === w.sport)?.label}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete workout"
                        onClick={() => removeMutation.mutate(w.id)}
                        className="text-slate-300 hover:text-red-600"
                      >
                        ×
                      </button>
                    </div>
                    <div className="mt-1 text-xs leading-tight">{w.title}</div>
                    {w.durationMinutes != null && (
                      <div className="text-[11px] text-slate-500">{w.durationMinutes} min</div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAddingFor(addingFor === key ? null : key)}
                className="mt-1.5 w-full rounded-lg border border-dashed border-slate-300 py-1 text-xs text-slate-500 hover:border-emerald-500 hover:text-emerald-700"
              >
                + Add
              </button>

              {addingFor === key && (
                <AddWorkoutForm
                  date={key}
                  submitting={createMutation.isPending}
                  onCancel={() => setAddingFor(null)}
                  onSubmit={(input) => createMutation.mutate(input)}
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function AddWorkoutForm({
  date,
  submitting,
  onSubmit,
  onCancel,
}: {
  date: string;
  submitting: boolean;
  onSubmit: (input: CreateWorkoutInput) => void;
  onCancel: () => void;
}) {
  const [sport, setSport] = useState<PrimarySport>('RUNNING');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Add a title');
      return;
    }
    const parsed = duration ? Number(duration) : undefined;
    onSubmit({
      date,
      sport,
      title: title.trim(),
      ...(parsed && parsed > 0 ? { durationMinutes: Math.round(parsed) } : {}),
    });
  };

  return (
    <form onSubmit={submit} className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
      <select
        aria-label="Sport"
        value={sport}
        onChange={(e) => setSport(e.target.value as PrimarySport)}
        className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
      >
        {SPORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <input
        aria-label="Workout title"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setError(null);
        }}
        placeholder="Title"
        className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
      />
      <input
        aria-label="Duration in minutes"
        type="number"
        min="1"
        value={duration}
        onChange={(e) => setDuration(e.target.value)}
        placeholder="Min"
        className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
      />
      {error && (
        <p role="alert" className="text-[11px] text-red-600">
          {error}
        </p>
      )}
      <div className="flex gap-1.5">
        <Button type="submit" loading={submitting} className="flex-1 !px-2 !py-1 text-xs">
          Save
        </Button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
