import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChartColumn,
  ChevronDown,
  Clock,
  Download,
  Hash,
  MessageSquare,
  Search,
  Trophy,
  Users,
} from 'lucide-react';
import { useStore, type View } from '../store';
import { cx } from '../lib/format';

const FEATURES = [
  {
    icon: Users,
    title: 'Unique authors',
    description:
      'Select a random winner from unique authors who commented on your YouTube video so duplicate users are removed. Ideal for giveaways, promotions, sweepstakes, and contests where each participant gets one entry.',
  },
  {
    icon: MessageSquare,
    title: 'Include replies',
    description:
      'Choose whether to keep top-level comments only or include nested replies so you can draw a random winner from every conversation thread on your YouTube video.',
  },
  {
    icon: Trophy,
    title: 'Number of winners',
    description:
      'Pick multiple winners and backup alternates in a single verifiable draw instead of running separate draws by hand. Select up to 100 winners and alternates at once.',
  },
  {
    icon: Search,
    title: 'Text search',
    description:
      'Filter entries to comments that contain a required word or phrase, or block unwanted terms. Supports hashtags, links, whole-word matching, and emojis.',
  },
  {
    icon: Calendar,
    title: 'After date',
    description:
      'Limit your giveaway to comments posted after a specific start date and time, so entries submitted before your contest announcement are excluded.',
  },
  {
    icon: Clock,
    title: 'Before date',
    description:
      'Limit your giveaway to comments posted before a specific cutoff date and time, making it easy to enforce an official contest deadline.',
  },
] as const;

const GIVEAWAY_TIPS = [
  'Start by defining clear rules, entry deadlines, and a relevant prize',
  'Promote your giveaway across Shorts, Community posts, and social channels to widen reach',
  'Run a transparent selection process with a verifiable random comment picker and SHA-256 audit log',
  'Reply and engage with viewers during the entry window to sustain momentum',
  'Publish a follow-up clip or pinned comment announcing winners to reinforce community trust',
] as const;

const CHEATING_FORMS = [
  'Using multiple accounts to submit extra entries in the same giveaway',
  'Using automated bots to post repeated entries or spam comments',
  'Creating disposable accounts solely to enter sweepstakes',
  'Coordinating with friends or family members to submit additional entries',
] as const;

export const FAQ_ITEMS = [
  {
    q: 'Is the YouTube comment picker free?',
    a: 'Yes. YouTube Comment Picker is free to use. There is no charge to connect your free Google Cloud API key, load video or Shorts comments, remove duplicate authors, apply keyword or date filters, or draw winners. No credit card and no sign-up are required.',
  },
  {
    q: 'Can I use the comment picker without signing up?',
    a: 'Yes. Everything runs in your browser without creating an account. Simply connect your own free YouTube Data API v3 key or upload a CSV or JSON comment file to start picking winners.',
  },
  {
    q: 'Does the Random Comment Picker support YouTube Shorts?',
    a: 'Yes. Paste any YouTube Short link (youtube.com/shorts/…), standard watch URL, youtu.be share link, or 11-character video ID. You can even combine a full-length video and a Short into one giveaway pool.',
  },
  {
    q: 'Can I filter out duplicate users?',
    a: 'Yes. The One entry per channel (Unique authors) rule is enabled by default in Standard giveaway mode, keeping only the earliest qualifying comment from each YouTube channel ID so repeat comments do not add extra odds.',
  },
  {
    q: 'Is it truly random?',
    a: 'Yes. Every draw uses your browser’s Web Crypto CSPRNG (crypto.getRandomValues) with rejection sampling to eliminate modulo bias and Fisher-Yates shuffling. Each draw also generates a downloadable JSON audit log with a SHA-256 fingerprint of the eligible pool.',
  },
  {
    q: 'Does it support comments with emojis?',
    a: 'Yes. Comments and author names are processed in full UTF-8 Unicode, so emojis work in comment text, required keyword filters, live draw animations, and Excel-compatible CSV exports.',
  },
  {
    q: 'Can I export all comments and winners for an audit record?',
    a: 'Yes. After loading comments or completing a draw, open the Export step to download winners, filtered comments, all loaded comments, the cryptographic JSON audit log, or a combined ZIP archive.',
  },
] as const;

export function LandingGuide() {
  const entriesCount = useStore((s) => s.entries.length);
  const setView = useStore((s) => s.setView);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const openTool = (targetView: View) => {
    setView(entriesCount > 0 ? targetView : 'videos');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-12 border-t border-black/[0.08] pt-12 dark:border-white/[0.08]">
      {/* Features Grid */}
      <section aria-labelledby="features-heading" className="space-y-6">
        <div className="max-w-2xl">
          <h2 id="features-heading" className="text-[24px] leading-[1.2] font-medium tracking-[-0.015em] text-[#171717] sm:text-[28px] dark:text-[#ededed]">
            Features
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
            Granular comment rules for fair YouTube giveaways, promotions, sweepstakes, and live-stream draws.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-xl border border-black/[0.08] bg-white p-5 dark:border-white/[0.08] dark:bg-[#19191b]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-[#f4f4f5] text-[#525252] dark:bg-[#232325] dark:text-[#a1a1a6]">
                    <Icon className="size-4" strokeWidth={1.5} />
                  </span>
                  <h3 className="text-[15px] font-medium text-[#171717] dark:text-[#ededed]">{f.title}</h3>
                </div>
                <p className="mt-3 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Editorial Guides: Benefits, Giveaway Tips, and Preventing Cheating */}
      <section aria-label="YouTube giveaway guide" className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <article className="rounded-xl border border-black/[0.08] bg-white p-6 dark:border-white/[0.08] dark:bg-[#19191b]">
            <h2 className="text-[18px] leading-[1.3] font-medium text-[#171717] dark:text-[#ededed]">
              Benefits of using a YouTube Comment Picker
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
              Using a dedicated YouTube Comment Picker streamlines fair and impartial giveaways or contests, encourages genuine audience discussion, and rewards viewers who participate in your community. Automating winner selection saves hours of manual spreadsheet work while giving viewers cryptographic proof of fairness that builds long-term channel trust.
            </p>
          </article>

          <article className="rounded-xl border border-black/[0.08] bg-white p-6 dark:border-white/[0.08] dark:bg-[#19191b]">
            <h2 className="text-[18px] leading-[1.3] font-medium text-[#171717] dark:text-[#ededed]">
              Tips for conducting effective YouTube giveaways
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
              A well-structured YouTube giveaway can lift comment velocity and viewer retention. Keep these practices in mind when planning your next contest:
            </p>
            <ul className="mt-4 space-y-2.5 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              {GIVEAWAY_TIPS.map((tip) => (
                <li key={tip} className="flex gap-2.5">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-[#737373] dark:bg-[#85858b]" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              Asking viewers to include a specific word, hashtag, or emoji in their comment makes filtering effortless. Add that hashtag to the required word filter in the Rules &amp; comments step to draw exclusively from qualifying entries.
            </p>
          </article>
        </div>

        <article className="flex flex-col justify-between rounded-xl border border-black/[0.08] bg-white p-6 dark:border-white/[0.08] dark:bg-[#19191b]">
          <div>
            <h2 className="text-[18px] leading-[1.3] font-medium text-[#171717] dark:text-[#ededed]">
              How to prevent cheating in YouTube giveaways
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
              Contest manipulation is a common concern for creators and brands. Giveaway abuse on YouTube typically takes a few predictable forms:
            </p>
            <ul className="mt-4 space-y-2.5 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              {CHEATING_FORMS.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-[#c81e1e] dark:bg-[#e5484d]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
              While no platform can stop someone from owning a second account, combining entry rules cuts down spam dramatically. Enable <span className="font-medium text-[#171717] dark:text-[#ededed]">One entry per channel</span> so repeat comments from the same author count once, and pair it with a <span className="font-medium text-[#171717] dark:text-[#ededed]">Required word or hashtag</span> tied to a detail mentioned inside your video.
            </p>
            <p className="mt-3 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
              This workspace also includes blocked-word filtering, multi-video participation rules (requiring entrants to comment across all selected videos), minimum comment likes, and one-click manual row exclusions so you can inspect entrants and reward genuine community members.
            </p>
          </div>

          <div className="mt-6 rounded-lg border border-black/[0.08] bg-[#fafafa] p-4 dark:border-white/[0.08] dark:bg-[#141415]">
            <div className="text-xs font-medium text-[#171717] dark:text-[#ededed]">Built-in fairness safeguards</div>
            <div className="mt-1.5 font-mono text-xs leading-5 text-[#737373] dark:text-[#85858b]">
              Channel ID deduplication · Uploader auto-exclusion · Cutoff timestamps · SHA-256 pool verification
            </div>
          </div>
        </article>
      </section>

      {/* Frequently Asked Questions */}
      <section aria-labelledby="faq-heading" className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div>
          <h2 id="faq-heading" className="text-[24px] leading-[1.2] font-medium tracking-[-0.015em] text-[#171717] sm:text-[28px] dark:text-[#ededed]">
            Frequently asked questions
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#525252] dark:text-[#a1a1a6]">
            Common questions about pricing, YouTube Shorts support, duplicate filtering, and cryptographic randomness.
          </p>
        </div>

        <div className="divide-y divide-black/[0.08] rounded-xl border border-black/[0.08] bg-white dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#19191b]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-150 hover:bg-[#f4f4f5]/60 dark:hover:bg-[#232325]/50"
                >
                  <span className="text-sm font-medium text-[#171717] dark:text-[#ededed]">{item.q}</span>
                  <ChevronDown
                    className={cx(
                      'size-4 shrink-0 text-[#737373] transition-transform duration-150 dark:text-[#85858b]',
                      isOpen && 'rotate-180',
                    )}
                    strokeWidth={1.5}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-[13px] leading-6 text-[#525252] dark:text-[#a1a1a6]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* More Ways to Work with YouTube Videos (Internal Workspace Tools) */}
      <section aria-labelledby="more-tools-heading" className="rounded-xl border border-black/[0.08] bg-white p-6 dark:border-white/[0.08] dark:bg-[#19191b]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="more-tools-heading" className="text-[18px] leading-[1.3] font-medium text-[#171717] dark:text-[#ededed]">
              More ways to work with YouTube comments
            </h2>
            <p className="mt-1 text-[13px] leading-5 text-[#525252] dark:text-[#a1a1a6]">
              Every analytics and export tool is built directly into the workspace steps above.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              icon: Search,
              title: 'Comment finder',
              desc: 'Search conversations by keyword, phrase, or author handle',
              view: 'analyze' as View,
            },
            {
              icon: ChartColumn,
              title: 'Engagement timeline',
              desc: 'See when viewers comment and drag bars to filter time ranges',
              view: 'analyze' as View,
            },
            {
              icon: Hash,
              title: 'Top words & hashtags',
              desc: 'Inspect frequent topics and click any tag to filter entrants',
              view: 'analyze' as View,
            },
            {
              icon: Clock,
              title: 'First comment finder',
              desc: 'Sort comments oldest-first or filter to the first hour',
              view: 'analyze' as View,
            },
            {
              icon: Download,
              title: 'Comment exporter',
              desc: 'Keep an auditable CSV, JSON, or ZIP record of every entry',
              view: 'export' as View,
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                type="button"
                onClick={() => openTool(tool.view)}
                className="group flex flex-col justify-between rounded-lg border border-black/[0.08] bg-[#fafafa] p-4 text-left transition-colors duration-150 hover:border-black/20 hover:bg-[#f4f4f5] dark:border-white/[0.08] dark:bg-[#141415] dark:hover:border-white/20 dark:hover:bg-[#232325]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="size-4 text-[#737373] dark:text-[#85858b]" strokeWidth={1.5} />
                    <ArrowRight
                      className="size-3.5 text-[#737373] opacity-0 transition-opacity duration-150 group-hover:opacity-100 dark:text-[#85858b]"
                      strokeWidth={1.5}
                    />
                  </div>
                  <div className="mt-3 text-sm font-medium text-[#171717] dark:text-[#ededed]">{tool.title}</div>
                  <p className="mt-1 text-xs leading-5 text-[#525252] dark:text-[#a1a1a6]">{tool.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
