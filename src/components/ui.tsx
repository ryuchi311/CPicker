import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CircleCheck, CircleExclamationPoint, CircleQuestionMark, Info, LoaderCircle, TriangleExclamationPoint, X } from 'lucide-react';
import { cx } from '../lib/format';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';

export function Button({
  variant = 'secondary',
  size = 'md',
  loading,
  icon,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }) {
  const styles: Record<Variant, string> = {
    primary:
      'bg-[#c81e1e] text-white hover:bg-[#b01a1a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    secondary:
      'bg-white text-[#171717] border border-black/[0.08] hover:bg-[#f4f4f5] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-[#232325] dark:text-[#ededed] dark:border-white/[0.08] dark:hover:bg-[#2b2b2e] dark:shadow-none',
    ghost: 'text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]',
    danger: 'bg-white text-[#dc2626] border border-black/[0.08] hover:bg-red-50/60 dark:bg-[#232325] dark:text-[#e5484d] dark:border-white/[0.08] dark:hover:bg-[#2b2b2e]',
    subtle: 'bg-[#f4f4f5] text-[#171717] hover:bg-zinc-200/70 dark:bg-[#232325] dark:text-[#ededed] dark:hover:bg-[#2b2b2e]',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs gap-2 rounded-[6px]',
    md: 'h-9 px-4 text-sm gap-2 rounded-lg',
    lg: 'h-11 px-5 text-sm gap-2 rounded-lg',
  };
  return (
    <button
      type="button"
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-medium transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45',
        styles[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} /> : icon}
      {children}
    </button>
  );
}

export function Card({ className, children, title, actions, subtitle }: { className?: string; children: ReactNode; title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <section
      className={cx(
        'rounded-xl border border-black/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-none',
        className,
      )}
    >
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-[15px] font-medium text-[#171717] dark:text-[#ededed]">{title}</h2>}
            {subtitle && <p className="mt-1 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Badge({ children, tone = 'zinc', className }: { children: ReactNode; tone?: 'zinc' | 'red' | 'green' | 'amber' | 'blue' | 'violet'; className?: string }) {
  const tones = {
    zinc: 'bg-[#f4f4f5] text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]',
    red: 'bg-[#dc2626]/10 text-[#dc2626] dark:bg-[#e5484d]/15 dark:text-[#e5484d]',
    green: 'bg-[#16a34a]/10 text-[#16a34a] dark:bg-[#4cc38a]/15 dark:text-[#4cc38a]',
    amber: 'bg-amber-500/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
    blue: 'bg-[#f4f4f5] text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]',
    violet: 'bg-[#f4f4f5] text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]',
  };
  return <span className={cx('inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-xs font-normal tabular-nums', tones[tone], className)}>{children}</span>;
}

export function HelpTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
        onBlur={() => setOpen(false)}
        aria-label="More information"
        className="ml-1.5 inline-flex rounded text-[#737373] transition-colors duration-150 hover:text-[#171717] dark:text-[#85858b] dark:hover:text-[#ededed]"
      >
        <CircleQuestionMark className="size-4" strokeWidth={1.5} />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 z-40 mb-2 w-60 -translate-x-1/2 rounded-lg border border-white/[0.08] bg-[#19191b] p-3 text-left text-xs font-normal leading-5 text-[#ededed] shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
          {text}
        </span>
      )}
    </span>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('-mx-2 flex items-start gap-3 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-[#f4f4f5]/70 dark:hover:bg-[#232325]/60', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
          checked ? 'bg-[#c81e1e] dark:bg-[#e5484d]' : 'bg-zinc-300 dark:bg-[#232325] dark:ring-1 dark:ring-inset dark:ring-white/[0.12]',
        )}
      >
        <span className={cx('absolute top-0.5 size-4 rounded-full bg-white transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]', checked ? 'translate-x-4.5' : 'translate-x-0.5')} />
      </button>
      <span className="text-sm">
        <span className="font-normal text-[#171717] dark:text-[#ededed]">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">{description}</span>}
      </span>
    </label>
  );
}

export const inputCls =
  'w-full rounded-lg border border-black/[0.08] bg-[#f4f4f5]/60 px-3 py-2 text-sm text-[#171717] transition-colors duration-150 placeholder:text-[#737373] focus:border-[#c81e1e] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed] dark:placeholder:text-[#85858b] dark:focus:border-[#e5484d] dark:focus:bg-[#19191b]';

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-xs font-normal text-[#525252] dark:text-[#a1a1a6]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[#737373] dark:text-[#85858b]">{hint}</span>}
    </label>
  );
}

export function NumberInput({
  value,
  onChange,
  min = 0,
  max = 1_000_000,
  className,
  ...rest
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  className?: string;
  id?: string;
  'aria-label'?: string;
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      className={cx(inputCls, 'tabular-nums', className)}
      value={Number.isFinite(value) ? value : ''}
      min={min}
      max={max}
      onChange={(e) => {
        const n = Math.floor(Number(e.target.value));
        onChange(Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min);
      }}
      {...rest}
    />
  );
}

export function Alert({ tone = 'info', title, children, className }: { tone?: 'info' | 'warn' | 'error' | 'success'; title?: ReactNode; children?: ReactNode; className?: string }) {
  const map = {
    info: ['border-black/[0.08] bg-[#f4f4f5] text-[#171717] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed]', Info],
    warn: ['border-amber-500/25 bg-amber-500/[0.06] text-[#171717] dark:border-amber-400/20 dark:bg-amber-400/[0.08] dark:text-[#ededed]', TriangleExclamationPoint],
    error: ['border-[#dc2626]/25 bg-[#dc2626]/[0.06] text-[#171717] dark:border-[#e5484d]/25 dark:bg-[#e5484d]/[0.08] dark:text-[#ededed]', CircleExclamationPoint],
    success: ['border-[#16a34a]/25 bg-[#16a34a]/[0.06] text-[#171717] dark:border-[#4cc38a]/25 dark:bg-[#4cc38a]/[0.08] dark:text-[#ededed]', CircleCheck],
  } as const;
  const [cls, Icon] = map[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-lg border p-3 text-sm', cls, className)}>
      <Icon className="mt-0.5 size-4 shrink-0 text-[#525252] dark:text-[#a1a1a6]" strokeWidth={1.5} />
      <div className="min-w-0 leading-5">
        {title && <div className="font-medium">{title}</div>}
        {children && <div className={cx(Boolean(title) && 'mt-0.5', 'text-[13px] text-[#525252] dark:text-[#a1a1a6]')}>{children}</div>}
      </div>
    </div>
  );
}

export function Progress({ value, max, className }: { value: number; max: number; className?: string }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      className={cx('h-1.5 w-full overflow-hidden rounded-full bg-[#f4f4f5] dark:bg-[#232325]', className)}
      role="progressbar"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full w-full origin-left bg-[#c81e1e] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#e5484d]"
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#737373] dark:text-[#85858b]">
      <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} /> {label}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-black/[0.12] bg-white/40 px-6 py-12 text-center dark:border-white/[0.1] dark:bg-[#19191b]/40">
      <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-[#525252] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#a1a1a6]">
        {icon}
      </div>
      <h3 className="text-[15px] font-medium text-[#171717] dark:text-[#ededed]">{title}</h3>
      {children && <p className="mt-1 max-w-md text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className={cx(
          'animate-pop-in flex max-h-[92vh] w-full flex-col rounded-t-2xl border border-black/[0.08] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.12)] outline-none sm:rounded-2xl dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]',
          wide ? 'sm:max-w-4xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-black/[0.08] px-6 py-4 dark:border-white/[0.08]">
          <h2 className="text-[15px] font-medium text-[#171717] dark:text-[#ededed]">{title}</h2>
          <button className="rounded-lg p-1.5 text-[#737373] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#85858b] dark:hover:bg-[#232325] dark:hover:text-[#ededed]" onClick={onClose} aria-label="Close">
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-black/[0.08] px-6 py-4 dark:border-white/[0.08]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex flex-wrap rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-1 dark:border-white/[0.08] dark:bg-[#0f0f10]" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-[6px] font-normal transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            value === o.value
              ? 'bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:bg-[#232325] dark:text-[#ededed] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
              : 'text-[#525252] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ checked, indeterminate, onChange, label, className }: { checked: boolean; indeterminate?: boolean; onChange: (v: boolean) => void; label?: ReactNode; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);
  return (
    <label className={cx('inline-flex cursor-pointer items-center gap-2 text-sm text-[#171717] dark:text-[#ededed]', className)}>
      <input ref={ref} type="checkbox" className="size-4 rounded accent-[#c81e1e] dark:accent-[#e5484d]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
