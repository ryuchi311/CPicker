import { useEffect } from 'react';
import { useStore, type View } from './store';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { KeyView } from './components/KeyView';
import { VideosView } from './components/VideosView';
import { AnalyzeView } from './components/AnalyzeView';
import { DrawView } from './components/DrawView';
import { ExportView } from './components/ExportView';
import { Toasts } from './components/Toasts';
import { Check, Download, Funnel, KeyRound, Trophy, Video } from 'lucide-react';
import { cx, fmtNum } from './lib/format';
import { useFilterResult } from './hooks';

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

function Steps() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const apiKey = useStore((s) => s.apiKey);
  const videos = useStore((s) => s.videos.length);
  const entries = useStore((s) => s.entries.length);
  const winners = useStore((s) => s.draw?.winners.length ?? 0);
  const { eligible } = useFilterResult();

  const steps: { id: View; label: string; hint: string; icon: typeof KeyRound; meta?: string; done?: boolean }[] = [
    { id: 'key', label: 'Start / Key', hint: apiKey ? 'Connected' : 'Free setup', icon: KeyRound, done: !!apiKey || entries > 0 },
    { id: 'videos', label: 'Add Video', hint: entries ? `${fmtNum(entries)} loaded` : 'Paste link', icon: Video, meta: videos ? `${videos}` : undefined, done: entries > 0 },
    { id: 'analyze', label: 'Rules & Check', hint: entries ? `${fmtNum(eligible.length)} qualify` : 'Filters', icon: Funnel, done: entries > 0 && (view === 'draw' || view === 'export') },
    { id: 'draw', label: 'Pick Winner', hint: winners ? `${winners} picked` : 'Spin & draw', icon: Trophy, meta: winners ? `${winners}` : undefined, done: winners > 0 },
    { id: 'export', label: 'Export', hint: 'CSV, ZIP, JSON', icon: Download },
  ];

  return (
    <nav aria-label="Giveaway steps" className="sticky top-14 z-30 border-b border-zinc-200/80 bg-white/75 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/75">
      <ol className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-2 py-2 sm:grid sm:grid-cols-5 sm:gap-2 sm:px-6">
        {steps.map((s, i) => {
          const Icon = s.icon;
          const active = view === s.id;
          return (
            <li key={s.id} className="shrink-0 sm:min-w-0">
              <button
                onClick={() => setView(s.id)}
                aria-current={active ? 'step' : undefined}
                className={cx(
                  'group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all sm:px-3',
                  active
                    ? 'bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 hover:bg-zinc-100/90 dark:text-zinc-400 dark:hover:bg-zinc-900/80',
                )}
              >
                <span
                  className={cx(
                    'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors',
                    active
                      ? 'bg-brand-500 text-white'
                      : s.done
                        ? 'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
                  )}
                >
                  {s.done && !active ? <Check className="size-3.5 stroke-[2.5]" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="flex items-center gap-1.5 truncate text-xs font-semibold sm:text-[13px]">
                    <Icon className="hidden size-3.5 shrink-0 opacity-75 md:inline" />
                    <span className="truncate">{s.label}</span>
                    {s.meta && (
                      <span
                        className={cx(
                          'hidden rounded-full px-1.5 py-0.2 text-[10px] font-bold sm:inline',
                          active ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900' : 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
                        )}
                      >
                        {s.meta}
                      </span>
                    )}
                  </span>
                  <span className={cx('hidden truncate text-[11px] md:block', active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-500')}>
                    {s.hint}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function App() {
  useTheme();
  const view = useStore((s) => s.view);
  const initAuth = useStore((s) => s.initAuth);
  useEffect(() => {
    initAuth();
  }, [initAuth]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <Steps />
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-6 sm:px-6 sm:py-8">
        {view === 'key' && <KeyView />}
        {view === 'videos' && <VideosView />}
        {view === 'analyze' && <AnalyzeView />}
        {view === 'draw' && <DrawView />}
        {view === 'export' && <ExportView />}
      </main>
      <Footer />
      <Toasts />
    </div>
  );
}
