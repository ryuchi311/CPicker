import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { useStore } from '../store';
import { cx, fmtNum } from '../lib/format';
import { Button } from './ui';

export const PROMO_GAMES = [
  {
    id: 'wheel',
    name: 'Prize Wheel',
    domain: 'wheel.chiprojects.com',
    url: 'https://wheel.chiprojects.com/',
    tagline: 'Full-screen customizable spin wheel with sound for live streams, raffles, and classrooms',
    cta: 'Open Prize Wheel',
  },
  {
    id: 'ducks',
    name: 'Duck Race',
    domain: 'ducks.chiprojects.com',
    url: 'https://ducks.chiprojects.com/',
    tagline: 'Drop contenders into the water and watch them race to the finish line',
    cta: 'Open Duck Race',
  },
] as const;

function GameArtwork({ id, className }: { id: 'wheel' | 'ducks'; className?: string }) {
  if (id === 'wheel') {
    return (
      <svg viewBox="0 0 48 48" className={cx('size-10 shrink-0', className)} aria-hidden>
        <circle cx="24" cy="24" r="21" fill="#141415" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
        <path d="M24 24 L24 4 A20 20 0 0 1 41.3 14 Z" fill="#c81e1e" />
        <path d="M24 24 L41.3 14 A20 20 0 0 1 41.3 34 Z" fill="#d97706" />
        <path d="M24 24 L41.3 34 A20 20 0 0 1 24 44 Z" fill="#15803d" />
        <path d="M24 24 L24 44 A20 20 0 0 1 6.7 34 Z" fill="#1d4ed8" />
        <path d="M24 24 L6.7 34 A20 20 0 0 1 6.7 14 Z" fill="#52525b" />
        <path d="M24 24 L6.7 14 A20 20 0 0 1 24 4 Z" fill="#b45309" />
        <circle cx="24" cy="24" r="5" fill="#141415" stroke="#ededed" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={cx('size-10 shrink-0', className)} aria-hidden>
      <rect width="48" height="48" rx="10" fill="#19191b" />
      <path d="M4 36 Q12 33 20 36 T36 36 T48 36 L48 48 L4 48 Z" fill="#1d4ed8" opacity="0.55" />
      <ellipse cx="23" cy="29" rx="11" ry="7.5" fill="#eab308" />
      <circle cx="29" cy="19" r="6.5" fill="#facc15" />
      <polygon points="34.5,18 40,19.5 34.5,21" fill="#ea580c" />
      <circle cx="30.5" cy="18" r="1.2" fill="#141415" />
    </svg>
  );
}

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
        className="flex h-8 items-center rounded-lg px-2.5 text-xs text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#232325] dark:hover:text-[#ededed]"
      >
        More games
      </button>

      {open && (
        <div className="animate-pop-in absolute right-0 z-50 mt-2 w-80 rounded-xl border border-black/[0.08] bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:border-white/[0.08] dark:bg-[#19191b] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <div className="mb-2 px-1 text-xs text-[#737373] dark:text-[#85858b]">More games by ChiProjects</div>
          <div className="space-y-2">
            {PROMO_GAMES.map((g) => (
              <a
                key={g.id}
                href={g.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-lg border border-black/[0.08] bg-[#fafafa] p-2.5 transition-colors duration-150 hover:bg-[#f4f4f5] dark:border-white/[0.08] dark:bg-[#141415] dark:hover:bg-[#232325]"
              >
                <GameArtwork id={g.id} className="size-9" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-[#171717] dark:text-[#ededed]">
                    <span>{g.name}</span>
                    <ExternalLink className="size-3.5 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                  </div>
                  <p className="line-clamp-2 text-xs leading-4 text-[#525252] dark:text-[#a1a1a6]">{g.tagline}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PromoGamesShowcase({ eligibleNames, compact }: { eligibleNames?: string[]; compact?: boolean }) {
  const toast = useStore((s) => s.toast);
  const uniqueNames = eligibleNames ? [...new Set(eligibleNames.map((n) => n.trim()).filter(Boolean))] : [];

  const copyNames = () => {
    if (!uniqueNames.length) return;
    navigator.clipboard?.writeText(uniqueNames.join('\n')).then(() => {
      toast('success', `Copied ${fmtNum(uniqueNames.length)} names for Prize Wheel or Duck Race`);
    });
  };

  return (
    <section
      aria-label="More games by ChiProjects"
      className="rounded-xl border border-black/[0.08] bg-white p-5 dark:border-white/[0.08] dark:bg-[#19191b]"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-medium text-[#171717] dark:text-[#ededed]">More giveaway games by ChiProjects</h3>
          <p className="mt-0.5 text-xs text-[#737373] dark:text-[#85858b]">Run a full-screen spin wheel or duck race with your commenters</p>
        </div>
        {uniqueNames.length > 0 && (
          <Button size="sm" variant="subtle" icon={<Copy className="size-4" strokeWidth={1.5} />} onClick={copyNames}>
            Copy {fmtNum(uniqueNames.length)} names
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
            className="flex items-start gap-3.5 rounded-lg border border-black/[0.08] bg-[#fafafa] p-3.5 transition-colors duration-150 hover:bg-[#f4f4f5] dark:border-white/[0.08] dark:bg-[#141415] dark:hover:bg-[#232325]"
          >
            <GameArtwork id={g.id} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#171717] dark:text-[#ededed]">{g.name}</span>
                <ExternalLink className="size-3.5 shrink-0 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">{g.tagline}</p>
              <span className="mt-1.5 block font-mono text-[11px] text-[#737373] dark:text-[#85858b]">{g.domain}</span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
