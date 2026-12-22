import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../services/api-client';
import { coachingService } from '../services/coaching.service';
import { Alert } from './Alert';
import { Button } from './Button';

export function MyCoaches() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const coaches = useQuery({
    queryKey: ['coaching', 'coaches'],
    queryFn: coachingService.listCoaches,
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['coaching', 'coaches'] });

  const linkMutation = useMutation({
    mutationFn: () => coachingService.link(code.trim()),
    onSuccess: () => {
      setCode('');
      invalidate();
    },
  });
  const removeMutation = useMutation({
    mutationFn: coachingService.unlinkCoach,
    onSuccess: invalidate,
  });

  const linkError = linkMutation.error instanceof ApiError ? linkMutation.error.message : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-900">Your coaches</h2>
      <p className="mt-1 text-sm text-slate-500">
        Enter a coach's code to let them plan your training.
      </p>

      {linkError && (
        <div className="mt-3">
          <Alert>{linkError}</Alert>
        </div>
      )}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) linkMutation.mutate();
        }}
      >
        <input
          aria-label="Coach code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Coach code"
          className="w-40 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-wider uppercase"
        />
        <Button type="submit" loading={linkMutation.isPending}>
          Link
        </Button>
      </form>

      {coaches.data && coaches.data.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100">
          {coaches.data.map((coach) => (
            <li key={coach.id} className="flex items-center justify-between py-2">
              <div>
                <div className="text-sm font-medium">{coach.name}</div>
                <div className="text-xs text-slate-500">{coach.email}</div>
              </div>
              <button
                type="button"
                onClick={() => removeMutation.mutate(coach.id)}
                className="text-sm font-medium text-red-600 hover:underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
