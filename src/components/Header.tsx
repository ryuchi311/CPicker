import { useEffect, useRef, useState } from 'react';
import { Gauge, KeyRound, LogIn, Monitor, Moon, Sun, User } from 'lucide-react';
import { useStore } from '../store';
import { DAILY_QUOTA_DEFAULT, msUntilPacificMidnight } from '../lib/quota';
import { cx, fmtHm, fmtNum } from '../lib/format';
import { maskKey } from '../lib/keyStorage';
import { AccountPanel } from './AccountPanel';

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOut]);
}

export function QuotaMeter({ compact }: { compact?: boolean }) {
  const units = useStore((s) => s.quota.units);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const pct = Math.min(100, (units / DAILY_QUOTA_DEFAULT) * 100);
  const tone = pct > 80 ? 'bg-red-500' : pct > 50 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        aria-expanded={open}
        title="Estimated YouTube API quota used this session"
      >
        <Gauge className="size-4" />
        {!compact && (
          <span className="hidden flex-col items-start sm:flex">
            <span className="tabular-nums">{fmtNum(units)} units</span>
            <span className="h-1 w-20 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <span className={cx('block h-full', tone)} style={{ width: `${Math.max(2, pct)}%` }} />
            </span>
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-zinc-200 bg-white p-4 text-sm shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="font-semibold">Your API quota (estimate)</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums">{fmtNum(units)}</span>
            <span className="text-zinc-500">of {fmtNum(DAILY_QUOTA_DEFAULT)} units/day</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className={cx('h-full', tone)} style={{ width: `${pct}%` }} />
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            <li>• Quota is charged to <b>your own</b> Google Cloud project — this app has no shared key.</li>
            <li>• Default allowance: 10,000 units/day. Resets at midnight Pacific Time (in {fmtHm(msUntilPacificMidnight())}).</li>
            <li>• Each page of up to 100 comments costs 1 unit; video previews cost 1 unit per 50 videos.</li>
            <li>• This counter only tracks usage from this browser tab today. Exact numbers are in Google Cloud Console → APIs &amp; Services → Quotas.</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const theme = useStore((s) => s.settings.theme);
  const setTheme = useStore((s) => s.setTheme);
  const apiKey = useStore((s) => s.apiKey);
  const keyStatus = useStore((s) => s.keyStatus);
  const setView = useStore((s) => s.setView);
  const auth = useStore((s) => s.auth);
  const [account, setAccount] = useState(false);

  const nextTheme = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon;

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-2 px-3 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2 font-semibold" onClick={(e) => (e.preventDefault(), setView(apiKey ? 'videos' : 'key'))}>
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="truncate">
            Comment Picker <span className="hidden font-normal text-zinc-500 sm:inline">for YouTube</span>
          </span>
        </a>
        <div className="ml-auto flex items-center gap-1">
          <QuotaMeter />
          <button
            onClick={() => setView('key')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            title={apiKey ? 'Your API key' : 'Add your API key'}
          >
            <KeyRound className={cx('size-4', apiKey ? (keyStatus === 'valid' ? 'text-emerald-500' : keyStatus === 'invalid' || keyStatus === 'error' ? 'text-red-500' : 'text-amber-500') : '')} />
            <span className="hidden font-mono md:inline">{apiKey ? maskKey(apiKey) : 'No key'}</span>
          </button>
          <button
            onClick={() => setTheme(nextTheme)}
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            title={`Theme: ${theme} (click for ${nextTheme})`}
            aria-label={`Theme: ${theme}. Switch to ${nextTheme}`}
          >
            <ThemeIcon className="size-4" />
          </button>
          {auth.enabled &&
            (auth.user ? (
              <button onClick={() => setAccount(true)} className="flex items-center gap-2 rounded-lg p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" title={auth.user.email}>
                {auth.user.picture ? (
                  <img src={auth.user.picture} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <User className="size-5" />
                )}
              </button>
            ) : (
              <button onClick={() => setAccount(true)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <LogIn className="size-4" /> <span className="hidden sm:inline">Sign in</span>
              </button>
            ))}
        </div>
      </div>
      <AccountPanel open={account} onClose={() => setAccount(false)} />
    </header>
  );
}
