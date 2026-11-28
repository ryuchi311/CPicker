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
import { ChartColumn, Download, KeyRound, Trophy, Video } from 'lucide-react';
import { cx } from './lib/format';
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
  const steps: { id: View; label: string; icon: typeof KeyRound; meta?: string; done?: boolean }[] = [
    { id: 'key', label: 'API key', icon: KeyRound, done: !!apiKey },
    { id: 'videos', label: 'Videos', icon: Video, meta: videos ? `${videos}` : undefined, done: entries > 0 },
    { id: 'analyze', label: 'Filter & analyze', icon: ChartColumn, meta: entries ? `${eligible.length}/${entries}` : undefined },
    { id: 'draw', label: 'Draw', icon: Trophy, meta: winners ? `${winners}` : undefined, done: winners > 0 },
    { id: 'export', label: 'Export', icon: Download },
  ];
  return (
    <nav aria-label="Steps" className="sticky top-14 z-30 border-b border-zinc-200 bg-zinc-50/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
      <ol className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 py-2 sm:px-6">
        {steps.map((s, i) => {
          const Icon = s.icon;
          const active = view === s.id;
          return (
            <li key={s.id}>
              <button
                onClick={() => setView(s.id)}
                aria-current={active ? 'step' : undefined}
                className={cx(
                  'flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition-colors',
                  active ? 'bg-white font-semibold text-zinc-900 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-white dark:ring-zinc-800' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900',
                )}
              >
                <span className={cx('flex size-5 items-center justify-center rounded-full text-[10px] font-bold', s.done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-600 text-white' : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400')}>
                  {i + 1}
                </span>
                <Icon className="hidden size-4 sm:block" />
                {s.label}
                {s.meta && <span className="rounded-full bg-zinc-200 px-1.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{s.meta}</span>}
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
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-8">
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
