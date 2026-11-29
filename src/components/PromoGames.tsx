import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, Sparkles } from 'lucide-react';
import { useStore } from '../store';
import { cx, fmtNum } from '../lib/format';
import { Badge, Button } from './ui';

export const PROMO_GAMES = [
  {
    id: 'wheel',
    name: 'Prize Wheel',
    domain: 'wheel.chiprojects.com',
    url: 'https://wheel.chiprojects.com/',
    tag: 'Spin & Win',
    tagline: 'Full-screen customizable spin wheel with sound & confetti for live streams, raffles, and classrooms.',
    cta: 'Open Wheel',
    gradient: 'from-rose-500/15 via-amber-500/10 to-violet-500/15 dark:from-rose-500/20 dark:via-amber-500/10 dark:to-violet-500/20',
    border: 'border-amber-300/70 hover:border-amber-400 dark:border-amber-700/50 dark:hover:border-amber-500/80',
    accentText: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'ducks',
    name: 'Duck Race',
    domain: 'ducks.chiprojects.com',
    url: 'https://ducks.chiprojects.com/',
    tag: 'Crowd Favorite',
    tagline: 'Drop dozens of racing ducks into the water and cheer as they sprint to the finish line!',
    cta: 'Race Ducks',
    gradient: 'from-sky-500/15 via-cyan-500/10 to-emerald-500/15 dark:from-sky-500/20 dark:via-cyan-500/10 dark:to-emerald-500/20',
    border: 'border-sky-300/70 hover:border-sky-400 dark:border-sky-700/50 dark:hover:border-sky-500/80',
    accentText: 'text-sky-700 dark:text-sky-300',
  },
] as const;

function GameArtwork({ id, className }: { id: 'wheel' | 'ducks'; className?: string }) {
  if (id === 'wheel') {
    return (
      <svg viewBox="0 0 56 56" className={cx('size-12 shrink-0 drop-shadow-sm transition-transform duration-500 group-hover:rotate-45', className)} aria-hidden>
        <circle cx="28" cy="28" r="25" fill="#18181b" stroke="#fbbf24" strokeWidth="2.5" />
        <path d="M28 28 L28 5 A23 23 0 0 1 47.9 16.5 Z" fill="#f43f5e" />
        <path d="M28 28 L47.9 16.5 A23 23 0 0 1 47.9 39.5 Z" fill="#f59e0b" />
        <path d="M28 28 L47.9 39.5 A23 23 0 0 1 28 51 Z" fill="#10b981" />
        <path d="M28 28 L28 51 A23 23 0 0 1 8.1 39.5 Z" fill="#3b82f6" />
        <path d="M28 28 L8.1 39.5 A23 23 0 0 1 8.1 16.5 Z" fill="#8b5cf6" />
        <path d="M28 28 L8.1 16.5 A23 23 0 0 1 28 5 Z" fill="#ec4899" />
        <circle cx="28" cy="28" r="6" fill="#18181b" stroke="#fbbf24" strokeWidth="2" />
        <polygon points="28,9 24,1 32,1" fill="#fbbf24" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 56 56" className={cx('size-12 shrink-0 drop-shadow-sm transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5', className)} aria-hidden>
      <rect width="56" height="56" rx="16" fill="#0284c7" />
      <path d="M4 42 Q14 38 24 42 T44 42 T56 42 L56 56 L4 56 Z" fill="#38bdf8" opacity="0.65" />
      {/* Rubber duck */}
      <ellipse cx="27" cy="34" rx="13" ry="9" fill="#facc15" />
      <circle cx="34" cy="22" r="8" fill="#fde047" />
      <polygon points="41,21 48,23 41,25" fill="#f97316" />
      <circle cx="36" cy="20.5" r="1.5" fill="#18181b" />
      <path d="M20 33 Q25 29 30 34" stroke="#eab308" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Header top-bar "More Games" dropdown pill */
export function MoreGamesMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-50 to-rose-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition-all hover:border-amber-400 dark:border-amber-700/50 dark:from-amber-950/40 dark:to-rose-950/40 dark:text-amber-200"
      >
        <Sparkles className="size-3.5 text-amber-500" />
        <span className="hidden sm:inline">More Games</span>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-zinc-200/90 bg-white p-3 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold tracking-wider text-zinc-500 uppercase">More Games by ChiProjects</span>
            <Badge tone="amber">Free</Badge>
          </div>
          <div className="space-y-2">
            {PROMO_GAMES.map((g) => (
              <a
                key={g.id}
                href={g.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={cx('group flex items-center gap-3 rounded-xl border bg-gradient-to-br p-2.5 transition-all', g.gradient, g.border)}
              >
                <GameArtwork id={g.id} className="size-10" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-white">
                    {g.name}
                    <ExternalLink className="size-3 opacity-60 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <p className="line-clamp-2 text-[11px] leading-snug text-zinc-600 dark:text-zinc-300">{g.tagline}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Rich promotional showcase banner/cards for DrawView & KeyView */
export function PromoGamesShowcase({ eligibleNames, compact }: { eligibleNames?: string[]; compact?: boolean }) {
  const toast = useStore((s) => s.toast);

  const uniqueNames = eligibleNames ? [...new Set(eligibleNames.map((n) => n.trim()).filter(Boolean))] : [];

  const copyNames = () => {
    if (!uniqueNames.length) return;
    navigator.clipboard?.writeText(uniqueNames.join('\n')).then(() => {
      toast('success', `Copied ${fmtNum(uniqueNames.length)} names! Paste them straight into Prize Wheel or Duck Race.`);
    });
  };

  return (
    <section
      aria-label="More games by ChiProjects"
      className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/90 p-4 shadow-2xs sm:p-5 dark:border-zinc-800/80 dark:bg-zinc-900/80"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="amber">
            <Sparkles className="size-3" /> ChiProjects Arcade
          </Badge>
          <h3 className="text-sm font-bold tracking-tight">Want a Full-Screen Wheel or Live Duck Race?</h3>
        </div>
        {uniqueNames.length > 0 && (
          <Button size="sm" variant="subtle" icon={<Copy className="size-3.5" />} onClick={copyNames}>
            Copy {fmtNum(uniqueNames.length)} names for games
          </Button>
        )}
      </div>

      <div className={cx('grid gap-3', compact ? 'grid-cols-1' : 'sm:grid-cols-2')}>
        {PROMO_GAMES.map((g) => (
          <a
            key={g.id}
            href={g.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cx(
              'group relative flex items-center gap-3.5 rounded-2xl border bg-gradient-to-br p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
              g.gradient,
              g.border,
            )}
          >
            <GameArtwork id={g.id} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight text-zinc-900 dark:text-white">{g.name}</span>
                <span className={cx('rounded-full bg-white/80 px-2 py-0.2 text-[10px] font-bold dark:bg-zinc-900/80', g.accentText)}>{g.tag}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">{g.tagline}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-600 group-hover:underline dark:text-brand-400">
                {g.cta} ({g.domain}) <ExternalLink className="size-3" />
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
