import {
  totalWorkoutMinutes,
  type CreateWorkoutInput,
  type PrimarySport,
  type Workout,
  type WorkoutItem,
  type WorkoutTemplate,
} from '@endurance/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../services/api-client';
import { templatesService } from '../services/templates.service';
import { workoutsService } from '../services/workouts.service';
import { Alert } from './Alert';
import { Button } from './Button';
import { SPORTS, StructureEditor } from './structure-builder';

export function WorkoutEditor({
  date,
  initial,
  athleteId,
  onClose,
}: {
  date: string;
  initial?: Workout;
  /** Present when a coach is editing one of their athletes: enables the coach message and templates. */
  athleteId?: string;
  onClose: () => void;
}) {
  const coachMode = Boolean(athleteId);
  const queryClient = useQueryClient();
  const [sport, setSport] = useState<PrimarySport>(initial?.sport ?? 'RUNNING');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [structure, setStructure] = useState<WorkoutItem[]>(initial?.structure ?? []);
  const [duration, setDuration] = useState(
    initial && !initial.structure && initial.durationMinutes ? String(initial.durationMinutes) : '',
  );
  const [coachMessage, setCoachMessage] = useState(initial?.coachMessage ?? '');
  const [error, setError] = useState<string | null>(null);

  const templates = useQuery({
    queryKey: ['templates'],
    queryFn: templatesService.list,
    enabled: coachMode,
  });

  const applyTemplate = (template: WorkoutTemplate) => {
    setSport(template.sport);
    setTitle(template.title);
    setStructure(template.structure ?? []);
    setDuration(
      template.structure ? '' : template.durationMinutes ? String(template.durationMinutes) : '',
    );
    setCoachMessage(template.coachMessage ?? '');
    setError(null);
  };

  const total = totalWorkoutMinutes(structure);
  const afterSave = () => {
    queryClient.invalidateQueries({ queryKey: ['workouts'] });
    onClose();
  };

  const currentFields = () => ({
    sport,
    title: title.trim(),
    ...(structure.length
      ? { structure }
      : duration
        ? { durationMinutes: Math.max(1, Math.round(Number(duration))) }
        : {}),
    ...(coachMessage.trim() ? { coachMessage: coachMessage.trim() } : {}),
  });

  const save = useMutation({
    mutationFn: () => {
      const input: CreateWorkoutInput = {
        date: initial?.date ?? date,
        // Completion is its own flow; editing preserves whatever status the workout has.
        status: initial?.status ?? 'PLANNED',
        ...currentFields(),
        ...(coachMode ? { athleteId } : {}),
      };
      return initial ? workoutsService.update(initial.id, input) : workoutsService.create(input);
    },
    onSuccess: afterSave,
  });

  const remove = useMutation({
    mutationFn: () => workoutsService.remove(initial!.id),
    onSuccess: afterSave,
  });

  const saveTemplate = useMutation({
    mutationFn: () => templatesService.create(currentFields()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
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

          {coachMode && templates.data && templates.data.length > 0 && (
            <div>
              <label
                className="mb-1 block text-sm font-medium text-slate-700"
                htmlFor="we-template"
              >
                Start from a template
              </label>
              <select
                id="we-template"
                defaultValue=""
                onChange={(e) => {
                  const t = templates.data?.find((x) => x.id === e.target.value);
                  if (t) applyTemplate(t);
                }}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Choose a template…</option>
                {templates.data.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} — {t.sport.toLowerCase()}
                    {t.durationMinutes ? ` · ${t.durationMinutes} min` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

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

          {coachMode && (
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
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex gap-4">
              {initial && (
                <button
                  type="button"
                  onClick={() => remove.mutate()}
                  className="text-sm font-medium text-red-600 hover:underline"
                >
                  Delete
                </button>
              )}
              {coachMode && (
                <button
                  type="button"
                  onClick={() => {
                    if (title.trim()) saveTemplate.mutate();
                    else setError('Add a title to save a template');
                  }}
                  className="text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50"
                  disabled={saveTemplate.isPending}
                >
                  {saveTemplate.isSuccess ? 'Saved to templates' : 'Save as template'}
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
