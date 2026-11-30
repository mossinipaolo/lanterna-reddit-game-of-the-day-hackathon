import { useEffect } from 'react';
import type { HintId } from '../../shared/types.ts';
import { HINT_COPY } from '../game/hints.ts';

const SHOW_MS = 4000;
const GRACE_MS = 600;

export const Hint = ({ id, onDismiss }: { id: HintId; onDismiss: (id: HintId) => void }) => {
  useEffect(() => {
    let dismissed = false;
    const done = () => {
      if (dismissed) return;
      dismissed = true;
      onDismiss(id);
    };
    const timer = window.setTimeout(done, SHOW_MS);
    const arm = window.setTimeout(() => {
      window.addEventListener('keydown', done);
      window.addEventListener('pointerdown', done);
    }, GRACE_MS);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(arm);
      window.removeEventListener('keydown', done);
      window.removeEventListener('pointerdown', done);
    };
  }, [id, onDismiss]);

  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-20 flex justify-center px-6">
      <span className="rounded-full border border-lantern/40 bg-night/85 px-4 py-2 text-sm text-ink backdrop-blur">
        {HINT_COPY[id]}
      </span>
    </div>
  );
};
