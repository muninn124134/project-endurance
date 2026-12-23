import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Modal } from './Modal';

export function AddAthleteModal({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const code = user?.coachCode ?? '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // clipboard unavailable: the code is shown for manual copying anyway
    }
  };

  return (
    <Modal onClose={onClose}>
      <h2 className="text-lg font-semibold">Add an athlete</h2>
      <p className="mt-1 text-sm text-slate-600">Share this code with your athlete.</p>

      <div className="mt-4 rounded-xl bg-slate-50 py-5 text-center font-mono text-3xl font-semibold tracking-[0.3em]">
        {code}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {copied ? 'Copied' : 'Copy code'}
        </button>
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
