import { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Settings, Sun, User } from 'lucide-react';
import { useStore } from '../store';
import { DAILY_QUOTA_DEFAULT, msUntilPacificMidnight } from '../lib/quota';
import { cx, fmtHm, fmtNum } from '../lib/format';
import { maskKey } from '../lib/keyStorage';
import { hasExternalMediaConsent } from '../lib/compliance';
import { AccountPanel } from './AccountPanel';
import { MoreGamesMenu } from './PromoGames';
import { TipHeaderButton } from './SupportTip';
import { Progress } from './ui';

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
  const left = Math.max(0, DAILY_QUOTA_DEFAULT - units);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-2 rounded-lg px-2.5 font-mono text-xs tabular-nums text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]"
        aria-expanded={open}
        title="Daily YouTube API quota"
      >
        {!compact ? <span>{fmtNum(left)} left</span> : <span>{fmtNum(units)}</span>}
      </button>
      {open && (
        <div className="animate-pop-in absolute right-0 z-50 mt-2 w-80 rounded-xl border border-black/[0.08] bg-white p-4 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <div className="text-[14px] font-medium text-[#171717] dark:text-[#ededed]">Daily YouTube API quota</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-medium tabular-nums">{fmtNum(units)}</span>
            <span className="font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">of {fmtNum(DAILY_QUOTA_DEFAULT)} units</span>
          </div>
          <Progress value={units} max={DAILY_QUOTA_DEFAULT} className="mt-2.5" />
          <ul className="mt-3 space-y-1.5 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">
            <li>Default allowance is 10,000 units per day on your own Google Cloud project</li>
            <li>Resets at midnight Pacific Time ({fmtHm(msUntilPacificMidnight())} remaining)</li>
            <li>Loading 100 comments uses 1 unit</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const theme = useStore((s) => s.settings.theme);
  const setTheme = useStore((s) => s.setTheme);
  const view = useStore((s) => s.view);
  const apiKey = useStore((s) => s.apiKey);
  const keyStatus = useStore((s) => s.keyStatus);
  const keyCheckedAt = useStore((s) => s.keyCheckedAt);
  const setView = useStore((s) => s.setView);
  const auth = useStore((s) => s.auth);
  const [account, setAccount] = useState(false);

  const nextTheme = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon;

  const statusMeta = !apiKey
    ? { dot: 'bg-[#737373] dark:bg-[#85858b]', label: 'No key', text: 'text-[#737373] dark:text-[#85858b]' }
    : keyStatus === 'testing'
      ? { dot: 'bg-amber-500', label: 'Checking…', text: 'text-[#525252] dark:text-[#a1a1a6]' }
      : keyStatus === 'valid'
        ? { dot: 'bg-[#16a34a] dark:bg-[#4cc38a]', label: 'Alive', text: 'text-[#16a34a] dark:text-[#4cc38a]' }
        : keyStatus === 'quota'
          ? { dot: 'bg-amber-500', label: 'Quota full', text: 'text-amber-700 dark:text-amber-300' }
          : keyStatus === 'invalid' || keyStatus === 'error'
            ? { dot: 'bg-[#dc2626] dark:bg-[#e5484d]', label: 'Dead / invalid', text: 'text-[#dc2626] dark:text-[#e5484d]' }
            : { dot: 'bg-[#737373] dark:bg-[#85858b]', label: 'Saved', text: 'text-[#525252] dark:text-[#a1a1a6]' };

  const checkedTime = keyCheckedAt ? new Date(keyCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-black/[0.08] bg-[#fafafa]/90 backdrop-blur-sm dark:border-white/[0.08] dark:bg-[#141415]/90">
      <div className="mx-auto flex h-full max-w-[1440px] items-center gap-2 px-4 sm:px-8">
        <a
          href="/"
          className="flex min-w-0 items-center gap-2.5 text-[16px] font-medium text-[#171717] dark:text-[#ededed]"
          onClick={(e) => (e.preventDefault(), setView('videos'))}
        >
          <img src="/favicon.svg" alt="" className="size-5 shrink-0" />
          <span className="truncate">Comment Picker</span>
        </a>

        <div className="ml-auto flex items-center gap-1">
          <MoreGamesMenu />
          <TipHeaderButton />
          <QuotaMeter />
          <button
            type="button"
            onClick={() => setView('key')}
            aria-current={view === 'key' ? 'page' : undefined}
            className={cx(
              'flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs transition-colors duration-150',
              view === 'key'
                ? 'border-black/[0.08] bg-white font-medium text-[#171717] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed]'
                : 'border-transparent text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]',
            )}
            title={
              apiKey
                ? `API key ${statusMeta.label.toLowerCase()} (${maskKey(apiKey)})${checkedTime ? ` · Last checked ${checkedTime}` : ''}`
                : 'Settings · Connect YouTube API key'
            }
          >
            <Settings className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
            <span className="hidden sm:inline">Settings</span>
            <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[11px] dark:bg-[#232325]">
              <span className={cx('size-1.5 rounded-full', statusMeta.dot)} />
              <span className={statusMeta.text}>{statusMeta.label}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTheme(nextTheme)}
            className="flex size-8 items-center justify-center rounded-lg text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]"
            title={`Theme: ${theme}`}
            aria-label={`Switch theme to ${nextTheme}`}
          >
            <ThemeIcon className="size-4" strokeWidth={1.5} />
          </button>
          {auth.enabled &&
            (auth.user ? (
              <button
                type="button"
                onClick={() => setAccount(true)}
                className="flex size-8 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[#f4f4f5] dark:hover:bg-[#232325]"
                title={auth.user.email}
              >
                {auth.user.picture && hasExternalMediaConsent() ? (
                  <img src={auth.user.picture} alt="" className="size-6 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <User className="size-4 text-[#525252] dark:text-[#a1a1a6]" strokeWidth={1.5} />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAccount(true)}
                className="h-8 rounded-lg px-2.5 text-xs text-[#525252] transition-colors duration-150 hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:text-[#ededed]"
              >
                Sign in
              </button>
            ))}
        </div>
      </div>
      <AccountPanel open={account} onClose={() => setAccount(false)} />
    </header>
  );
}
