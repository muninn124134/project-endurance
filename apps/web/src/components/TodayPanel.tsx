import type { Workout } from '@endurance/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { SPORT_LABELS, SPORT_PILL } from '../lib/workout-format';
import { workoutsService } from '../services/workouts.service';
import { Button } from './Button';
import { WorkoutEditor } from './WorkoutEditor';
import { CoachMessage, CompletionForm, CompletionSummary, WorkoutBody } from './workout-parts';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function TodayWorkoutCard({ workout, onEdit }: { workout: Workout; onEdit: () => void }) {
  const [completing, setCompleting] = useState(false);
  const done = workout.status === 'DONE';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SPORT_PILL[workout.sport]}`}
            >
              {SPORT_LABELS[workout.sport]}
            </span>
            {done && <span className="text-xs font-medium text-emerald-700">✓ Completed</span>}
          </div>
          <h3 className="mt-2 text-lg font-semibold">{workout.title}</h3>
          {workout.durationMinutes != null && (
            <p className="text-sm text-slate-500">{workout.durationMinutes} min</p>
          )}
          <div className="mt-4">
            <h4 className="mb-2 text-xs font-medium text-slate-500">Workout</h4>
            <WorkoutBody workout={workout} />
          </div>
        </div>

        <div className="lg:border-l lg:border-slate-200 lg:pl-6">
          <CoachMessage message={workout.coachMessage} />
          <div className="mt-5">
            {done ? (
              <CompletionSummary workout={workout} />
            ) : completing ? (
              <CompletionForm workoutId={workout.id} onDone={() => setCompleting(false)} />
            ) : (
              <div className="flex gap-2">
                <Button onClick={() => setCompleting(true)}>Complete workout</Button>
                <button
                  type="button"
                  onClick={onEdit}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The athlete's own "today" panel below the week calendar. Self-scoped. */
export function TodayPanel() {
  const today = todayLocal();
  const [editor, setEditor] = useState<{ date: string; workout?: Workout } | null>(null);
  const query = useQuery({
    queryKey: ['workouts', 'me', today, today],
    queryFn: () => workoutsService.list(today, today),
  });
  const workouts = query.data ?? [];
  const label = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Today · {label}</h2>
        {workouts.length > 0 && (
          <span className="text-sm text-slate-500">
            {workouts.length} workout{workouts.length > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {workouts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <p className="text-sm text-slate-500">No workout planned for today.</p>
          <button
            type="button"
            onClick={() => setEditor({ date: today })}
            className="mt-3 text-sm font-medium text-emerald-700 hover:underline"
          >
            + Add workout
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {workouts.map((w) => (
            <TodayWorkoutCard
              key={w.id}
              workout={w}
              onEdit={() => setEditor({ date: w.date, workout: w })}
            />
          ))}
        </div>
      )}

      {editor && (
        <WorkoutEditor
          date={editor.date}
          initial={editor.workout}
          onClose={() => setEditor(null)}
        />
      )}
    </section>
  );
}
