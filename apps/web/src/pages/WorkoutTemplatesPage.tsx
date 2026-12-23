import type { WorkoutTemplate } from '@endurance/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { TemplateEditor } from '../components/TemplateEditor';
import { SPORT_LABELS, SPORT_PILL } from '../lib/workout-format';
import { templatesService } from '../services/templates.service';

type EditorState = { template?: WorkoutTemplate };

export function WorkoutTemplatesPage() {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const templates = useQuery({ queryKey: ['templates'], queryFn: templatesService.list });
  const remove = useMutation({
    mutationFn: templatesService.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
  });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workout templates</h1>
          <p className="mt-1 text-sm text-slate-600">
            Reusable workouts you can drop onto any athlete's calendar.
          </p>
        </div>
        <Button onClick={() => setEditor({})}>+ New template</Button>
      </div>

      {templates.isError && <Alert>Could not load your templates. Try again.</Alert>}

      {templates.data && templates.data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          No templates yet. Create one, or use "Save as template" while building a workout.
        </div>
      ) : (
        <ul className="space-y-2">
          {templates.data?.map((t) => (
            <li
              key={t.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SPORT_PILL[t.sport]}`}
                >
                  {SPORT_LABELS[t.sport]}
                </span>
                <div>
                  <div className="text-sm font-medium">{t.title}</div>
                  <div className="text-xs text-slate-500">
                    {t.durationMinutes != null && `${t.durationMinutes} min`}
                    {t.structure && t.structure.length > 0 && (
                      <span className="ml-1 text-slate-400">· {t.structure.length} blocks</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-4 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setEditor({ template: t })}
                  className="text-emerald-700 hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove.mutate(t.id)}
                  className="text-red-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editor && <TemplateEditor initial={editor.template} onClose={() => setEditor(null)} />}
    </section>
  );
}
