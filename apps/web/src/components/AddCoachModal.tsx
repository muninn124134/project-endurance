import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../services/api-client';
import { coachingService } from '../services/coaching.service';
import { Alert } from './Alert';
import { Button } from './Button';
import { Modal } from './Modal';

export function AddCoachModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');

  const link = useMutation({
    mutationFn: () => coachingService.link(code.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coaching', 'coaches'] });
      onClose();
    },
  });
  const error = link.error instanceof ApiError ? link.error.message : null;

  return (
    <Modal onClose={onClose}>
      <h2 className="text-lg font-semibold">Add a coach</h2>
      <p className="mt-1 text-sm text-slate-600">Enter your coach's code to link.</p>

      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) link.mutate();
        }}
      >
        <input
          aria-label="Coach code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Coach code"
          autoFocus
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-wider uppercase"
        />
        <Button type="submit" loading={link.isPending}>
          Link
        </Button>
      </form>

      <div className="mt-4 text-right">
        <button
          type="button"
          onClick={onClose}
          className="text-sm font-medium text-slate-600 hover:underline"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
