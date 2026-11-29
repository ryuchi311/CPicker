import { useEffect, useRef, useState } from 'react';
import { Gauge, KeyRound, LogIn, Monitor, Moon, Sun, User } from 'lucide-react';
import { useStore } from '../store';
import { DAILY_QUOTA_DEFAULT, msUntilPacificMidnight } from '../lib/quota';
import { cx, fmtHm, fmtNum } from '../lib/format';
import { maskKey } from '../lib/keyStorage';
import { AccountPanel } from './AccountPanel';
import { MoreGamesMenu } from './PromoGames';
import { TipHeaderButton } from './SupportTip';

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
  const leftPct = Math.max(0, Math.round(100 - pct));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70"
        aria-expanded={open}
        title="Free daily YouTube limit"
      >
        <Gauge className="size-3.5 text-emerald-500" />
        {!compact && (
          <span className="hidden flex-col items-start sm:flex">
            <span className="font-medium tabular-nums">{leftPct}% free today</span>
            <span className="mt-0.5 h-1 w-16 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <span className={cx('block h-full transition-all', tone)} style={{ width: `${Math.max(2, pct)}%` }} />
            </span>
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-zinc-200/90 bg-white p-4 text-sm shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="font-semibold tracking-tight">Your free daily YouTube allowance</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight tabular-nums">{fmtNum(units)}</span>
            <span className="text-xs text-zinc-500">of {fmtNum(DAILY_QUOTA_DEFAULT)} free points used</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className={cx('h-full', tone)} style={{ width: `${pct}%` }} />
          </div>
          <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            <li>• Every free Google key gets <b>10,000 points/day</b> (enough for up to ~1,000,000 comments).</li>
            <li>• Refills automatically at midnight Pacific Time (in <b>{fmtHm(msUntilPacificMidnight())}</b>).</li>
            <li>• Loading 100 comments uses just 1 point.</li>
            <li>• Counted on your own Google project — never shared with anyone else.</li>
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
    <header className="sticky top-0 z-40 h-14 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-2 px-3 sm:px-6">
        <a
          href="/"
          className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight"
          onClick={(e) => (e.preventDefault(), setView(apiKey ? 'videos' : 'key'))}
        >
          <img src="/favicon.svg" alt="" className="size-7 drop-shadow-2xs" />
          <span className="truncate text-sm font-bold sm:text-base">Comment Picker</span>
          <span className="hidden rounded-full border border-zinc-200 bg-zinc-100/80 px-2 py-0.5 text-[11px] font-medium text-zinc-600 sm:inline dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            YouTube Studio
          </span>
        </a>
        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <TipHeaderButton />
          <MoreGamesMenu />
          <QuotaMeter />
          <button
            onClick={() => setView('key')}
            className={cx(
              'flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors',
              apiKey
                ? 'border-emerald-200/80 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100/60 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
            )}
            title={apiKey ? 'YouTube key connected' : 'Connect your free YouTube key'}
          >
            <KeyRound
              className={cx(
                'size-3.5',
                apiKey ? (keyStatus === 'invalid' || keyStatus === 'error' ? 'text-red-500' : 'text-emerald-500') : 'text-zinc-400',
              )}
            />
            <span className="hidden font-mono md:inline">{apiKey ? maskKey(apiKey) : 'Connect Key'}</span>
          </button>
          <button
            onClick={() => setTheme(nextTheme)}
            className="rounded-xl p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
            title={`Theme: ${theme} (click for ${nextTheme})`}
            aria-label={`Theme: ${theme}. Switch to ${nextTheme}`}
          >
            <ThemeIcon className="size-4" />
          </button>
          {auth.enabled &&
            (auth.user ? (
              <button onClick={() => setAccount(true)} className="flex items-center gap-2 rounded-xl p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" title={auth.user.email}>
                {auth.user.picture ? (
                  <img src={auth.user.picture} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <User className="size-5" />
                )}
              </button>
            ) : (
              <button onClick={() => setAccount(true)} className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <LogIn className="size-3.5" /> <span className="hidden sm:inline">Sign in</span>
              </button>
            ))}
        </div>
      </div>
      <AccountPanel open={account} onClose={() => setAccount(false)} />
    </header>
  );
}
