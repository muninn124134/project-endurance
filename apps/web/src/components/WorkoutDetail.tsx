import type { Workout } from '@endurance/shared';
import { useState } from 'react';
import { SPORT_LABELS, SPORT_PILL } from '../lib/workout-format';
import { Button } from './Button';
import { CoachMessage, CompletionForm, CompletionSummary, WorkoutBody } from './workout-parts';

export function WorkoutDetail({
  workout,
  onEdit,
  onClose,
  canComplete = true,
}: {
  workout: Workout;
  onEdit: () => void;
  onClose: () => void;
  /** False when a coach is viewing: only the athlete completes a workout. */
  canComplete?: boolean;
}) {
  const [completing, setCompleting] = useState(false);
  const done = workout.status === 'DONE';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="mt-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SPORT_PILL[workout.sport]}`}
          >
            {SPORT_LABELS[workout.sport]}
          </span>
          {done && <span className="text-xs font-medium text-emerald-700">✓ Completed</span>}
          {workout.createdByCoach && (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
              From your coach
            </span>
          )}
        </div>
        <h2 className="mt-2 text-lg font-semibold">{workout.title}</h2>
        <p className="text-sm text-slate-500">
          {workout.date}
          {workout.durationMinutes != null && ` · ${workout.durationMinutes} min`}
        </p>

        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Workout</h3>
          <WorkoutBody workout={workout} />
        </div>

        <div className="mt-5">
          <CoachMessage message={workout.coachMessage} />
        </div>

        {done && (
          <div className="mt-5">
            <CompletionSummary workout={workout} />
          </div>
        )}

        {canComplete && !done && completing && (
          <CompletionForm workoutId={workout.id} onDone={onClose} />
        )}

        <div className="mt-6 flex items-center justify-between">
          <div>
            {canComplete && !done && !completing && (
              <Button onClick={() => setCompleting(true)}>Complete workout</Button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
