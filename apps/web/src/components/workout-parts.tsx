import { RPE_MAX, RPE_MIN, type Workout, type WorkoutItem } from '@endurance/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { formatTarget, INTENSITY_BADGE, INTENSITY_LABELS } from '../lib/workout-format';
import { ApiError } from '../services/api-client';
import { workoutsService } from '../services/workouts.service';
import { Alert } from './Alert';
import { Button } from './Button';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function StructureView({ items }: { items: WorkoutItem[] }) {
  return (
    <ol className="space-y-1.5">
      {items.map((item, i) =>
        item.kind === 'STEP' ? (
          <li
            key={i}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"
          >
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${INTENSITY_BADGE[item.intensity]}`}
            >
              {INTENSITY_LABELS[item.intensity]}
            </span>
            <span className="text-sm font-medium">{formatTarget(item.target)}</span>
            {item.label && <span className="text-sm text-slate-500">· {item.label}</span>}
          </li>
        ) : (
          <li key={i} className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2">
            <div className="mb-1.5 px-1 text-xs font-medium text-emerald-800">
              Repeat ×{item.repeat}
              {item.label && <span className="ml-1 text-slate-500">· {item.label}</span>}
            </div>
            <div className="pl-3">
              <StructureView items={item.items} />
            </div>
          </li>
        ),
      )}
    </ol>
  );
}

export function WorkoutBody({ workout }: { workout: Workout }) {
  if (workout.structure && workout.structure.length > 0) {
    return <StructureView items={workout.structure} />;
  }
  return (
    <p className="text-sm text-slate-500">
      {workout.durationMinutes != null
        ? `${workout.durationMinutes} min`
        : 'No steps for this workout.'}
    </p>
  );
}

export function CoachMessage({ message }: { message: string | null }) {
  return (
    <>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">Message from your coach</h3>
      {message ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">
          {message}
        </p>
      ) : (
        <p className="text-sm text-slate-400">No message from your coach yet.</p>
      )}
    </>
  );
}

export function CompletionSummary({ workout }: { workout: Workout }) {
  return (
    <>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">Your completion</h3>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-slate-500">Date</dt>
          <dd className="mt-0.5 font-medium">{workout.completedDate}</dd>
        </div>
        <div>
          <dt className="text-slate-500">RPE</dt>
          <dd className="mt-0.5 font-medium">{workout.rpe} / 10</dd>
        </div>
      </dl>
      {workout.athleteNote && (
        <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">
          {workout.athleteNote}
        </p>
      )}
    </>
  );
}

export function CompletionForm({ workoutId, onDone }: { workoutId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [completedDate, setCompletedDate] = useState(todayLocal());
  const [rpe, setRpe] = useState('');
  const [athleteNote, setAthleteNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const complete = useMutation({
    mutationFn: () =>
      workoutsService.complete(workoutId, {
        completedDate,
        rpe: Number(rpe),
        ...(athleteNote.trim() ? { athleteNote: athleteNote.trim() } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workouts'] });
      onDone();
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completedDate) return setError('Pick the date');
    const n = Number(rpe);
    if (rpe === '' || !Number.isInteger(n) || n < RPE_MIN || n > RPE_MAX) {
      return setError(`Enter an RPE from ${RPE_MIN} to ${RPE_MAX}`);
    }
    complete.mutate();
  };

  const saveError = complete.error instanceof ApiError ? complete.error.message : null;

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-slate-200 p-3">
      {error && <Alert>{error}</Alert>}
      {saveError && <Alert>{saveError}</Alert>}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            className="mb-1 block text-sm font-medium text-slate-700"
            htmlFor={`wc-date-${workoutId}`}
          >
            Workout date
          </label>
          <input
            id={`wc-date-${workoutId}`}
            type="date"
            value={completedDate}
            onChange={(e) => setCompletedDate(e.target.value)}
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label
            className="mb-1 block text-sm font-medium text-slate-700"
            htmlFor={`wc-rpe-${workoutId}`}
          >
            RPE (0–10)
          </label>
          <input
            id={`wc-rpe-${workoutId}`}
            type="number"
            min={RPE_MIN}
            max={RPE_MAX}
            value={rpe}
            onChange={(e) => {
              setRpe(e.target.value);
              setError(null);
            }}
            placeholder="0–10"
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div>
        <label
          className="mb-1 block text-sm font-medium text-slate-700"
          htmlFor={`wc-note-${workoutId}`}
        >
          Message to your coach (optional)
        </label>
        <textarea
          id={`wc-note-${workoutId}`}
          value={athleteNote}
          onChange={(e) => setAthleteNote(e.target.value)}
          rows={2}
          placeholder="How did it go?"
          className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={complete.isPending}>
          Save completion
        </Button>
      </div>
    </form>
  );
}
