import { CircleCheck, CircleExclamationPoint, Info, X } from 'lucide-react';
import { useStore } from '../store';
import { cx } from '../lib/format';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed right-3 bottom-3 z-[60] flex w-[min(24rem,calc(100vw-1.5rem))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.kind === 'success' ? CircleCheck : t.kind === 'error' ? CircleExclamationPoint : Info;
        return (
          <div
            key={t.id}
            className={cx(
              'pointer-events-auto flex items-start gap-2 rounded-xl border bg-white p-3 text-sm shadow-lg dark:bg-zinc-900',
              t.kind === 'error' ? 'border-red-300 dark:border-red-900' : t.kind === 'success' ? 'border-emerald-300 dark:border-emerald-900' : 'border-zinc-200 dark:border-zinc-800',
            )}
          >
            <Icon className={cx('mt-0.5 size-4 shrink-0', t.kind === 'error' ? 'text-red-600' : t.kind === 'success' ? 'text-emerald-600' : 'text-sky-600')} />
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-zinc-400 hover:text-zinc-700">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
