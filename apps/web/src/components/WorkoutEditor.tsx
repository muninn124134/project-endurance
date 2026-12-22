import {
  totalWorkoutMinutes,
  WORKOUT_MAX_DEPTH,
  type CreateWorkoutInput,
  type PrimarySport,
  type Workout,
  type WorkoutIntensity,
  type WorkoutItem,
  type WorkoutLoop,
  type WorkoutStep,
} from '@endurance/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../services/api-client';
import { workoutsService } from '../services/workouts.service';
import { Alert } from './Alert';
import { Button } from './Button';

const SPORTS: { value: PrimarySport; label: string }[] = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'CYCLING', label: 'Cycling' },
  { value: 'SWIMMING', label: 'Swimming' },
  { value: 'OTHER', label: 'Other' },
];

const INTENSITIES: { value: WorkoutIntensity; label: string }[] = [
  { value: 'EASY', label: 'Easy' },
  { value: 'MODERATE', label: 'Moderate' },
  { value: 'HARD', label: 'Hard' },
];

const smallInput =
  'rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/30 outline-none';

const defaultStep = (): WorkoutStep => ({
  kind: 'STEP',
  intensity: 'EASY',
  target: { type: 'DURATION', minutes: 10 },
});
const defaultLoop = (): WorkoutLoop => ({ kind: 'LOOP', repeat: 4, items: [defaultStep()] });

function Controls({
  onUp,
  onDown,
  onRemove,
}: {
  onUp: () => void;
  onDown: () => void;
  onRemove?: () => void;
}) {
  const btn = 'px-1 text-slate-400 hover:text-slate-700 disabled:opacity-30';
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" aria-label="Move up" className={btn} onClick={onUp}>
        ↑
      </button>
      <button type="button" aria-label="Move down" className={btn} onClick={onDown}>
        ↓
      </button>
      <button
        type="button"
        aria-label="Remove"
        className="px-1 text-slate-300 hover:text-red-600 disabled:opacity-30"
        onClick={onRemove}
        disabled={!onRemove}
      >
        ✕
      </button>
    </div>
  );
}

function StepRow({ step, onChange }: { step: WorkoutStep; onChange: (s: WorkoutStep) => void }) {
  const isDistance = step.target.type === 'DISTANCE';
  const value = step.target.type === 'DISTANCE' ? step.target.meters : step.target.minutes;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Intensity"
        value={step.intensity}
        onChange={(e) => onChange({ ...step, intensity: e.target.value as WorkoutIntensity })}
        className={smallInput}
      >
        {INTENSITIES.map((i) => (
          <option key={i.value} value={i.value}>
            {i.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Target type"
        value={step.target.type}
        onChange={(e) =>
          onChange({
            ...step,
            target:
              e.target.value === 'DISTANCE'
                ? { type: 'DISTANCE', meters: 1000 }
                : { type: 'DURATION', minutes: 10 },
          })
        }
        className={smallInput}
      >
        <option value="DURATION">Duration</option>
        <option value="DISTANCE">Distance</option>
      </select>
      <input
        aria-label={isDistance ? 'Metres' : 'Minutes'}
        type="number"
        min="1"
        value={value}
        onChange={(e) => {
          const n = Math.max(1, Math.round(Number(e.target.value) || 0));
          onChange({
            ...step,
            target: isDistance ? { type: 'DISTANCE', meters: n } : { type: 'DURATION', minutes: n },
          });
        }}
        className={`${smallInput} w-20`}
      />
      <span className="text-xs text-slate-500">{isDistance ? 'm' : 'min'}</span>
      <input
        aria-label="Step label"
        value={step.label ?? ''}
        onChange={(e) => onChange({ ...step, label: e.target.value || undefined })}
        placeholder="Label (optional)"
        className={`${smallInput} flex-1`}
      />
    </div>
  );
}

function StructureEditor({
  items,
  depth,
  allowEmpty,
  onChange,
}: {
  items: WorkoutItem[];
  depth: number;
  allowEmpty: boolean;
  onChange: (items: WorkoutItem[]) => void;
}) {
  const set = (i: number, item: WorkoutItem) =>
    onChange(items.map((it, idx) => (idx === i ? item : it)));
  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));
  const move = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const canRemove = allowEmpty || items.length > 1;

  return (
    <div className="space-y-2">
      {items.map((item, i) => {
        const controls = (
          <Controls
            onUp={() => move(i, -1)}
            onDown={() => move(i, 1)}
            onRemove={canRemove ? () => remove(i) : undefined}
          />
        );
        if (item.kind === 'STEP') {
          return (
            <div key={i} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2">
              <div className="flex-1">
                <StepRow step={item} onChange={(s) => set(i, s)} />
              </div>
              {controls}
            </div>
          );
        }
        return (
          <div key={i} className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs font-medium text-emerald-800">Loop</span>
              <span className="text-xs text-slate-500">×</span>
              <input
                aria-label="Repeat count"
                type="number"
                min="2"
                value={item.repeat}
                onChange={(e) =>
                  set(i, { ...item, repeat: Math.max(2, Math.round(Number(e.target.value) || 2)) })
                }
                className={`${smallInput} w-16`}
              />
              <input
                aria-label="Loop label"
                value={item.label ?? ''}
                onChange={(e) => set(i, { ...item, label: e.target.value || undefined })}
                placeholder="Label (optional)"
                className={`${smallInput} flex-1`}
              />
              {controls}
            </div>
            <div className="pl-3">
              <StructureEditor
                items={item.items}
                depth={depth + 1}
                allowEmpty={false}
                onChange={(its) => set(i, { ...item, items: its })}
              />
            </div>
          </div>
        );
      })}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onChange([...items, defaultStep()])}
          className="rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-600 hover:border-emerald-500 hover:text-emerald-700"
        >
          + Step
        </button>
        {depth < WORKOUT_MAX_DEPTH && (
          <button
            type="button"
            onClick={() => onChange([...items, defaultLoop()])}
            className="rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-600 hover:border-emerald-500 hover:text-emerald-700"
          >
            + Loop
          </button>
        )}
      </div>
    </div>
  );
}

export function WorkoutEditor({
  date,
  initial,
  onClose,
}: {
  date: string;
  initial?: Workout;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [sport, setSport] = useState<PrimarySport>(initial?.sport ?? 'RUNNING');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [done, setDone] = useState(initial?.status === 'DONE');
  const [structure, setStructure] = useState<WorkoutItem[]>(initial?.structure ?? []);
  const [duration, setDuration] = useState(
    initial && !initial.structure && initial.durationMinutes ? String(initial.durationMinutes) : '',
  );
  const [coachMessage, setCoachMessage] = useState(initial?.coachMessage ?? '');
  const [error, setError] = useState<string | null>(null);

  const total = totalWorkoutMinutes(structure);
  const afterSave = () => {
    queryClient.invalidateQueries({ queryKey: ['workouts'] });
    onClose();
  };

  const save = useMutation({
    mutationFn: () => {
      const input: CreateWorkoutInput = {
        date: initial?.date ?? date,
        sport,
        title: title.trim(),
        status: done ? 'DONE' : 'PLANNED',
        ...(structure.length
          ? { structure }
          : duration
            ? { durationMinutes: Math.max(1, Math.round(Number(duration))) }
            : {}),
        ...(coachMessage.trim() ? { coachMessage: coachMessage.trim() } : {}),
      };
      return initial ? workoutsService.update(initial.id, input) : workoutsService.create(input);
    },
    onSuccess: afterSave,
  });

  const remove = useMutation({
    mutationFn: () => workoutsService.remove(initial!.id),
    onSuccess: afterSave,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Add a title');
      return;
    }
    save.mutate();
  };

  const saveError = save.error instanceof ApiError ? save.error.message : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="mt-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">{initial ? 'Edit workout' : 'New workout'}</h2>
        <p className="text-sm text-slate-500">{date}</p>

        <form onSubmit={submit} className="mt-4 space-y-4">
          {error && <Alert>{error}</Alert>}
          {saveError && <Alert>{saveError}</Alert>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="we-sport">
                Sport
              </label>
              <select
                id="we-sport"
                value={sport}
                onChange={(e) => setSport(e.target.value as PrimarySport)}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {SPORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="we-title">
                Title
              </label>
              <input
                id="we-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Intervals"
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Steps and loops</span>
              {structure.length > 0 && total > 0 && (
                <span className="text-xs text-slate-500">Total {total} min</span>
              )}
            </div>
            <StructureEditor items={structure} depth={1} allowEmpty onChange={setStructure} />
          </div>

          {structure.length === 0 && (
            <div>
              <label
                className="mb-1 block text-sm font-medium text-slate-700"
                htmlFor="we-duration"
              >
                Duration (min, optional)
              </label>
              <input
                id="we-duration"
                type="number"
                min="1"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="block w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-500">
                Add steps above for a structured workout.
              </p>
            </div>
          )}

          <div>
            <label
              className="mb-1 block text-sm font-medium text-slate-700"
              htmlFor="we-coach-message"
            >
              Coach message
            </label>
            <textarea
              id="we-coach-message"
              value={coachMessage}
              onChange={(e) => setCoachMessage(e.target.value)}
              rows={2}
              placeholder="A note for the athlete about this session"
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={done}
              onChange={(e) => setDone(e.target.checked)}
              className="size-4 accent-emerald-600"
            />
            Mark as completed
          </label>

          <div className="flex items-center justify-between pt-2">
            <div>
              {initial && (
                <button
                  type="button"
                  onClick={() => remove.mutate()}
                  className="text-sm font-medium text-red-600 hover:underline"
                >
                  Delete
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <Button type="submit" loading={save.isPending}>
                Save
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
