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
import { Check, Download, Funnel, Trophy, Video } from 'lucide-react';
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
  const videos = useStore((s) => s.videos.length);
  const entries = useStore((s) => s.entries.length);
  const winners = useStore((s) => s.draw?.winners.length ?? 0);
  const { eligible } = useFilterResult();

  const steps: { id: View; label: string; icon: typeof Video; meta?: string; done?: boolean }[] = [
    { id: 'videos', label: 'Videos', icon: Video, meta: videos ? fmtNum(videos) : undefined, done: entries > 0 },
    { id: 'analyze', label: 'Rules & comments', icon: Funnel, meta: entries ? `${fmtNum(eligible.length)}/${fmtNum(entries)}` : undefined, done: entries > 0 && (view === 'draw' || view === 'export') },
    { id: 'draw', label: 'Pick winner', icon: Trophy, meta: winners ? fmtNum(winners) : undefined, done: winners > 0 },
    { id: 'export', label: 'Export', icon: Download },
  ];

  return (
    <nav aria-label="Giveaway steps" className="sticky top-14 z-30 border-b border-black/[0.08] bg-[#fafafa]/90 backdrop-blur-sm dark:border-white/[0.08] dark:bg-[#141415]/90">
      <ol className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 py-2 sm:px-8">
        {steps.map((s, i) => {
          const Icon = s.icon;
          const active = view === s.id;
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setView(s.id)}
                aria-current={active ? 'step' : undefined}
                className={cx(
                  'flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors duration-150',
                  active
                    ? 'border-black/[0.08] bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-white/[0.08] dark:bg-[#232325] dark:text-[#ededed] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'border-transparent text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-[#a1a1a6] dark:hover:bg-[#19191b] dark:hover:text-[#ededed]',
                )}
              >
                <span className="flex w-4 items-center justify-center font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">
                  {s.done && !active ? <Check className="size-3.5 text-[#16a34a] dark:text-[#4cc38a]" strokeWidth={1.75} /> : i + 1}
                </span>
                <Icon className="size-4 shrink-0 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                <span>{s.label}</span>
                {s.meta && <span className="font-mono text-xs tabular-nums text-[#737373] dark:text-[#85858b]">{s.meta}</span>}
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
  const apiKey = useStore((s) => s.apiKey);
  const keyStatus = useStore((s) => s.keyStatus);
  const testKey = useStore((s) => s.testKey);
  const initAuth = useStore((s) => s.initAuth);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Verify any saved key on initial load, and re-verify when returning to the tab after 10+ minutes
  useEffect(() => {
    if (apiKey && keyStatus === 'untested') {
      void testKey();
    }
  }, [apiKey, keyStatus, testKey]);

  useEffect(() => {
    const RECHECK_MS = 10 * 60 * 1000;
    const onFocus = () => {
      const { apiKey: k, keyStatus: st, keyCheckedAt } = useStore.getState();
      if (k && st !== 'testing' && (!keyCheckedAt || Date.now() - keyCheckedAt > RECHECK_MS)) {
        void useStore.getState().testKey();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <Steps />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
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
