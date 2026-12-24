import type { WorkoutIntensity } from '@endurance/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { addZones, emptyZones, hasUncountedTime, zoneMinutes } from '../lib/zone-time';
import { workoutsService } from '../services/workouts.service';
import { Alert } from './Alert';
import { Button } from './Button';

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

const ZONES: { key: WorkoutIntensity; label: string; pill: string }[] = [
  { key: 'EASY', label: 'Easy', pill: 'bg-emerald-50 text-emerald-800' },
  { key: 'MODERATE', label: 'Moderate', pill: 'bg-amber-50 text-amber-800' },
  { key: 'HARD', label: 'Hard', pill: 'bg-red-50 text-red-800' },
];

const CHART_HEIGHT = 180;

/** Weekly time-per-zone chart (proposed vs done). Self by default, or a specific athlete for a coach. */
export function ZoneMetrics({ athleteId }: { athleteId?: string }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const from = fmt(weekStart);
  const to = fmt(addDays(weekStart, 6));

  const workouts = useQuery({
    queryKey: ['workouts', athleteId ?? 'me', from, to],
    queryFn: () => workoutsService.list(from, to, athleteId),
  });

  const { proposed, done, uncounted, max } = useMemo(() => {
    const prop = emptyZones();
    const dn = emptyZones();
    let unc = 0;
    for (const w of workouts.data ?? []) {
      const zm = zoneMinutes(w);
      addZones(prop, zm);
      if (w.status === 'DONE') addZones(dn, zm);
      if (hasUncountedTime(w)) unc += 1;
    }
    const m = Math.max(0, ...ZONES.flatMap((z) => [prop[z.key], dn[z.key]]));
    return { proposed: prop, done: dn, uncounted: unc, max: m };
  }, [workouts.data]);

  const rangeLabel = `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${addDays(weekStart, 6).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const barHeight = (v: number) => (max > 0 ? Math.round((v / max) * CHART_HEIGHT) : 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">{rangeLabel}</p>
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

      {workouts.isError && <Alert>Could not load this week's metrics. Try again.</Alert>}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Time per zone (minutes)</h2>
          <div className="flex gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-slate-400" /> Proposed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-emerald-600" /> Done
            </span>
          </div>
        </div>

        {max === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No zone time logged this week.</p>
        ) : (
          <div
            className="flex items-end justify-around border-b border-l border-slate-200 pt-2"
            style={{ height: `${CHART_HEIGHT + 24}px` }}
          >
            {ZONES.map((z) => (
              <div key={z.key} className="flex h-full flex-col items-center justify-end">
                <div className="flex items-end gap-2">
                  <div className="flex flex-col items-center">
                    <span className="text-[11px] text-slate-500">{proposed[z.key]}</span>
                    <div
                      className="w-8 rounded-t bg-slate-400"
                      style={{ height: `${barHeight(proposed[z.key])}px` }}
                      title={`${z.label} proposed: ${proposed[z.key]} min`}
                    />
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[11px] text-slate-500">{done[z.key]}</span>
                    <div
                      className="w-8 rounded-t bg-emerald-600"
                      style={{ height: `${barHeight(done[z.key])}px` }}
                      title={`${z.label} done: ${done[z.key]} min`}
                    />
                  </div>
                </div>
                <span className={`mt-2 rounded-full px-2 py-0.5 text-xs font-medium ${z.pill}`}>
                  {z.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {uncounted > 0 && (
          <p className="mt-4 text-xs text-slate-500">
            {uncounted} workout{uncounted > 1 ? 's' : ''} not counted here (distance-based or
            without steps).
          </p>
        )}
      </div>
    </div>
  );
}
