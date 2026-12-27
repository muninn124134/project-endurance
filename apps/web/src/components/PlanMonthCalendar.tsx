import type { PlanDraftWorkout } from '@endurance/shared';
import { useMemo, useState } from 'react';
import { SPORT_LABELS, SPORT_PILL } from '../lib/workout-format';
import { Button } from './Button';
import { Modal } from './Modal';
import { StructureView } from './workout-parts';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const navButton =
  'grid size-9 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50';

const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const addMonths = (date: Date, months: number) =>
  new Date(date.getFullYear(), date.getMonth() + months, 1);
const pad = (n: number) => String(n).padStart(2, '0');

/** Read-only month view of a generated plan. Opens on the current month. */
export function PlanMonthCalendar({ workouts }: { workouts: PlanDraftWorkout[] }) {
  const [month, setMonth] = useState(() => firstOfMonth(new Date()));
  const [open, setOpen] = useState<PlanDraftWorkout | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, PlanDraftWorkout[]>();
    for (const workout of workouts)
      map.set(workout.date, [...(map.get(workout.date) ?? []), workout]);
    return map;
  }, [workouts]);

  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  // Weeks start on Monday, like the home calendar.
  const leadingBlanks = (month.getDay() + 6) % 7;
  const dayKey = (day: number) => `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(day)}`;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold" aria-live="polite">
          {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setMonth(firstOfMonth(new Date()))}>
            This month
          </Button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth(addMonths(month, -1))}
            className={navButton}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonth(addMonths(month, 1))}
            className={navButton}
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {WEEKDAY_HEADERS.map((name) => (
          <div key={name} className="py-1 text-center text-xs text-slate-500">
            {name}
          </div>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
          <div key={day} className="min-h-16 rounded-lg border border-slate-200 p-1">
            <div className="mb-0.5 text-xs text-slate-500">{day}</div>
            <div className="space-y-0.5">
              {byDay.get(dayKey(day))?.map((workout, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setOpen(workout)}
                  className={`block w-full rounded px-1 py-0.5 text-left text-[11px] leading-tight hover:opacity-80 ${SPORT_PILL[workout.sport]}`}
                >
                  <span className="block truncate font-medium">{workout.title}</span>
                  <span className="block">{workout.durationMinutes} min</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {open && (
        <Modal onClose={() => setOpen(null)}>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SPORT_PILL[open.sport]}`}
          >
            {SPORT_LABELS[open.sport]}
          </span>
          <h2 className="mt-2 text-lg font-semibold">{open.title}</h2>
          <p className="text-sm text-slate-500">
            {new Date(`${open.date}T00:00:00`).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}{' '}
            · {open.durationMinutes} min
          </p>
          <div className="mt-4">
            {open.structure && open.structure.length > 0 ? (
              <StructureView items={open.structure} />
            ) : (
              <p className="text-sm text-slate-500">No step-by-step structure.</p>
            )}
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="secondary" onClick={() => setOpen(null)}>
              Close
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
