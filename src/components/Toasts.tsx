import { CircleCheck, CircleExclamationPoint, Info, X } from 'lucide-react';
import { useStore } from '../store';
import { cx } from '../lib/format';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.kind === 'success' ? CircleCheck : t.kind === 'error' ? CircleExclamationPoint : Info;
        return (
          <div
            key={t.id}
            className="animate-pop-in pointer-events-auto flex items-start gap-2.5 rounded-xl border border-black/[0.08] bg-white p-3.5 text-sm text-[#171717] shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:border-white/[0.08] dark:bg-[#19191b] dark:text-[#ededed] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
          >
            <Icon
              strokeWidth={1.5}
              className={cx(
                'mt-0.5 size-4 shrink-0',
                t.kind === 'error' ? 'text-[#dc2626] dark:text-[#e5484d]' : t.kind === 'success' ? 'text-[#16a34a] dark:text-[#4cc38a]' : 'text-[#737373] dark:text-[#85858b]',
              )}
            />
            <span className="flex-1 text-[13px] leading-5">{t.text}</span>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-[#737373] hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]">
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
