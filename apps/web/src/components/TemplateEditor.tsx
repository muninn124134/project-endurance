import {
  totalWorkoutMinutes,
  type PrimarySport,
  type WorkoutItem,
  type WorkoutTemplate,
} from '@endurance/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../services/api-client';
import { templatesService } from '../services/templates.service';
import { Alert } from './Alert';
import { Button } from './Button';
import { Modal } from './Modal';
import { SPORTS, StructureEditor } from './structure-builder';

export function TemplateEditor({
  initial,
  onClose,
}: {
  initial?: WorkoutTemplate;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [sport, setSport] = useState<PrimarySport>(initial?.sport ?? 'RUNNING');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [structure, setStructure] = useState<WorkoutItem[]>(initial?.structure ?? []);
  const [duration, setDuration] = useState(
    initial && !initial.structure && initial.durationMinutes ? String(initial.durationMinutes) : '',
  );
  const [coachMessage, setCoachMessage] = useState(initial?.coachMessage ?? '');
  const [error, setError] = useState<string | null>(null);

  const total = totalWorkoutMinutes(structure);

  const save = useMutation({
    mutationFn: () => {
      const input = {
        title: title.trim(),
        sport,
        ...(structure.length
          ? { structure }
          : duration
            ? { durationMinutes: Math.max(1, Math.round(Number(duration))) }
            : {}),
        ...(coachMessage.trim() ? { coachMessage: coachMessage.trim() } : {}),
      };
      return initial ? templatesService.update(initial.id, input) : templatesService.create(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      onClose();
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Add a title');
    save.mutate();
  };

  const saveError = save.error instanceof ApiError ? save.error.message : null;

  return (
    <Modal onClose={onClose}>
      <h2 className="text-lg font-semibold">{initial ? 'Edit template' : 'New template'}</h2>

      <form onSubmit={submit} className="mt-4 space-y-4">
        {error && <Alert>{error}</Alert>}
        {saveError && <Alert>{saveError}</Alert>}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="te-sport">
              Sport
            </label>
            <select
              id="te-sport"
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
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="te-title">
              Title
            </label>
            <input
              id="te-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Easy ride"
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
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="te-duration">
              Duration (min, optional)
            </label>
            <input
              id="te-duration"
              type="number"
              min="1"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="block w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="te-message">
            Coach message (optional)
          </label>
          <textarea
            id="te-message"
            value={coachMessage}
            onChange={(e) => setCoachMessage(e.target.value)}
            rows={2}
            placeholder="A default note that comes with this template"
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <Button type="submit" loading={save.isPending}>
            Save template
          </Button>
        </div>
      </form>
    </Modal>
  );
}
