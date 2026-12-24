import type { Workout } from '@endurance/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { SPORT_LABELS, SPORT_PILL } from '../lib/workout-format';
import { workoutsService } from '../services/workouts.service';
import { Alert } from './Alert';
import { Button } from './Button';
import { WorkoutDetail } from './WorkoutDetail';
import { WorkoutEditor } from './WorkoutEditor';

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

type EditorState = { date: string; workout?: Workout };

/** The week grid. With an athleteId it is a coach viewing/editing that athlete; without, it's self. */
export function WorkoutCalendar({ athleteId }: { athleteId?: string }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [detail, setDetail] = useState<Workout | null>(null);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const from = fmt(days[0]!);
  const to = fmt(days[6]!);
  const today = fmt(new Date());

  const workouts = useQuery({
    queryKey: ['workouts', athleteId ?? 'me', from, to],
    queryFn: () => workoutsService.list(from, to, athleteId),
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

  const rangeLabel = `${days[0]!.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${days[6]!.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Training week</h2>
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

      {workouts.isError && <Alert>Could not load the training week. Try again.</Alert>}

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
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setDetail(w)}
                    className={`block w-full rounded-lg border p-2 text-left ${
                      key < today && w.status !== 'DONE'
                        ? 'border-red-300 bg-red-50 hover:bg-red-100'
                        : 'border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${SPORT_PILL[w.sport]}`}
                      >
                        {SPORT_LABELS[w.sport]}
                      </span>
                      {w.status === 'DONE' && (
                        <span className="text-[11px] font-medium text-emerald-700">✓</span>
                      )}
                    </div>
                    <div className="mt-1 text-xs leading-tight">{w.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {w.durationMinutes != null && `${w.durationMinutes} min`}
                      {w.structure && w.structure.length > 0 && (
                        <span className="ml-1 text-slate-400">· {w.structure.length} blocks</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setEditor({ date: key })}
                className="mt-1.5 w-full rounded-lg border border-dashed border-slate-300 py-1 text-xs text-slate-500 hover:border-emerald-500 hover:text-emerald-700"
              >
                + Add
              </button>
            </div>
          );
        })}
      </div>

      {detail && (
        <WorkoutDetail
          workout={detail}
          canComplete={!athleteId}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setEditor({ date: detail.date, workout: detail });
            setDetail(null);
          }}
        />
      )}

      {editor && (
        <WorkoutEditor
          date={editor.date}
          initial={editor.workout}
          athleteId={athleteId}
          onClose={() => setEditor(null)}
        />
      )}
    </section>
  );
}
