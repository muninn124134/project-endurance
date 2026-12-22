import type { Workout, WorkoutItem } from '@endurance/shared';
import { Button } from './Button';
import {
  formatTarget,
  INTENSITY_BADGE,
  INTENSITY_LABELS,
  SPORT_LABELS,
  SPORT_PILL,
} from '../lib/workout-format';

function StructureView({ items }: { items: WorkoutItem[] }) {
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

export function WorkoutDetail({
  workout,
  onEdit,
  onClose,
}: {
  workout: Workout;
  onEdit: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="mt-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SPORT_PILL[workout.sport]}`}
              >
                {SPORT_LABELS[workout.sport]}
              </span>
              {workout.status === 'DONE' && (
                <span className="text-xs font-medium text-emerald-700">✓ Completed</span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-semibold">{workout.title}</h2>
            <p className="text-sm text-slate-500">
              {workout.date}
              {workout.durationMinutes != null && ` · ${workout.durationMinutes} min`}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Workout</h3>
          {workout.structure && workout.structure.length > 0 ? (
            <StructureView items={workout.structure} />
          ) : (
            <p className="text-sm text-slate-500">
              {workout.durationMinutes != null
                ? `${workout.durationMinutes} min`
                : 'No steps for this workout.'}
            </p>
          )}
        </div>

        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Message from your coach</h3>
          {workout.coachMessage ? (
            <p className="rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">
              {workout.coachMessage}
            </p>
          ) : (
            <p className="text-sm text-slate-400">No message from your coach yet.</p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
          <Button onClick={onEdit}>Modify workout</Button>
        </div>
      </div>
    </div>
  );
}
