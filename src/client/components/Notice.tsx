import { useEffect } from 'react';

const SHOW_MS = 1800;

/** A brief line saying why the explorer could not go somewhere. */
export const Notice = ({ text, onDone }: { text: string; onDone: () => void }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-20 flex justify-center px-6">
      <span className="rounded-full border border-ink-muted/30 bg-night/85 px-4 py-2 text-center text-sm text-ink-muted backdrop-blur">
        {text}
      </span>
    </div>
  );
};
