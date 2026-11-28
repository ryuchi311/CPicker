import type { Entry, VideoInfo } from '../types';

/**
 * Built-in synthetic sample dataset (no API key needed). All names, channels
 * and comments are fictional and generated locally with a seeded PRNG.
 */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ADJ = ['Happy', 'Pixel', 'Lunar', 'Cosmic', 'Silent', 'Rapid', 'Golden', 'Mellow', 'Neon', 'Frosty', 'Crimson', 'Sunny', 'Witty', 'Brave', 'Cozy', 'Velvet', 'Turbo', 'Misty', 'Jolly', 'Zen'];
const NOUN = ['Panda', 'Gamer', 'Otter', 'Falcon', 'Baker', 'Coder', 'Fox', 'Nomad', 'Wizard', 'Pilot', 'Tiger', 'Maker', 'Sparrow', 'Robot', 'Koala', 'Rider', 'Owl', 'Chef', 'Comet', 'Bean'];

const TEMPLATES = [
  'Entering the giveaway! {tag} Love this channel',
  'This is so helpful, thanks for sharing {emoji}',
  'Giveaway entry from {place} {emoji}',
  'Been watching since day one. Would love to win! {tag}',
  'The editing on this one is next level',
  'First! {emoji}',
  'Who else is here from the community post? {tag}',
  'I need this setup in my life {emoji} #giveaway',
  'Great tutorial, the part at 3:12 finally made it click',
  'Subscribed and notifications on! {tag}',
  'Not entering, just here to say great video {emoji}',
  'Can you do a follow-up on the lighting setup?',
  'Count me in for the giveaway {emoji} {tag}',
  'This deserves way more views',
  'Hello from {place}! {emoji}',
  'The music in the background is a vibe',
  'Done! Liked, subscribed and commented {tag}',
  'Honest review: solid video, a bit long in the middle',
  'Spam bot link here www example com',
  'Pick me please {emoji} #giveaway #win',
];
const TAGS = ['#giveaway', '#ycpicker', '#win', '#contest', '#ad', ''];
const EMOJI = ['🎉', '🔥', '😍', '🙌', '✨', '💯', '👏', ''];
const PLACES = ['Brazil', 'Canada', 'Japan', 'Germany', 'India', 'Kenya', 'Spain', 'Australia', 'Mexico', 'Korea'];
const REPLIES = ['Good luck!', 'Same here {emoji}', 'Agreed!', 'Thanks for the tip', 'lol true', 'Me too {tag}', '+1', 'Where are you from?'];

export const SAMPLE_OWNER_CHANNEL = 'UCsampleOwnerChannel000';

const svgThumb = (label: string, a: string, b: string, short: boolean) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><text x="160" y="96" font-family="sans-serif" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">${label}</text>${
      short ? '<rect x="12" y="12" width="64" height="26" rx="6" fill="#000" opacity=".55"/><text x="44" y="30" font-family="sans-serif" font-size="14" fill="#fff" text-anchor="middle">Short</text>' : ''
    }</svg>`,
  );

export function buildSampleDataset(now = Date.now()): { videos: VideoInfo[]; entries: Entry[] } {
  const rnd = mulberry32(20261128);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const fill = (s: string) => s.replace('{tag}', pick(TAGS)).replace('{emoji}', pick(EMOJI)).replace('{place}', pick(PLACES)).replace(/\s+/g, ' ').trim();

  // Shared pool of 260 fictional commenters so some comment on both videos.
  const authors = Array.from({ length: 260 }, (_, i) => ({
    name: `@${pick(ADJ)}${pick(NOUN)}${Math.floor(rnd() * 900 + 100)}`,
    channelId: `UCsample${String(i).padStart(14, '0')}`,
  }));

  const day = 86_400_000;
  const videos: VideoInfo[] = [
    {
      id: 'SAMPLEvid01',
      title: 'Sample: Studio Setup Tour + Giveaway (demo data)',
      channelTitle: 'Demo Channel',
      channelId: SAMPLE_OWNER_CHANNEL,
      publishedAt: new Date(now - 6 * day).toISOString(),
      thumbnail: svgThumb('Studio Tour + Giveaway', '#7c3aed', '#db2777', false),
      isShort: false,
      durationSec: 754,
      commentCount: 0,
      viewCount: 48210,
      likeCount: 3120,
      source: 'sample',
    },
    {
      id: 'SAMPLEshrt1',
      title: 'Sample: 30-second giveaway reminder (demo Short)',
      channelTitle: 'Demo Channel',
      channelId: SAMPLE_OWNER_CHANNEL,
      publishedAt: new Date(now - 3 * day).toISOString(),
      thumbnail: svgThumb('Giveaway Reminder', '#0ea5e9', '#22c55e', true),
      isShort: true,
      durationSec: 31,
      commentCount: 0,
      viewCount: 19033,
      likeCount: 1588,
      source: 'sample',
    },
  ];

  const entries: Entry[] = [];
  const counts = [420, 180];
  videos.forEach((v, vi) => {
    const start = Date.parse(v.publishedAt);
    const span = now - start;
    for (let i = 0; i < counts[vi]; i++) {
      // Heavy clustering right after publish: exponential-ish distribution.
      const offset = Math.min(span - 60_000, Math.floor(Math.pow(rnd(), 3.2) * span));
      const author = vi === 1 && rnd() < 0.55 ? authors[Math.floor(rnd() * 120)] : pick(authors);
      const id = `Ugx${v.id.slice(6)}${String(i).padStart(5, '0')}`;
      const isOwner = rnd() < 0.015;
      const replyN = rnd() < 0.12 ? Math.floor(rnd() * 9) + 1 : 0;
      entries.push({
        id,
        videoId: v.id,
        type: 'comment',
        authorName: isOwner ? '@DemoChannel' : author.name,
        authorChannelId: isOwner ? SAMPLE_OWNER_CHANNEL : author.channelId,
        text: isOwner ? 'Thanks everyone! Winners announced Friday 🎉' : fill(pick(TEMPLATES)),
        publishedAt: new Date(start + offset).toISOString(),
        likeCount: Math.floor(Math.pow(rnd(), 4) * 250),
        replyCount: replyN,
        parentId: null,
        commentUrl: '',
      });
      for (let r = 0; r < replyN; r++) {
        const ra = pick(authors);
        entries.push({
          id: `${id}.r${r}`,
          videoId: v.id,
          type: 'reply',
          authorName: ra.name,
          authorChannelId: ra.channelId,
          text: fill(pick(REPLIES)),
          publishedAt: new Date(start + offset + Math.floor(rnd() * day)).toISOString(),
          likeCount: Math.floor(rnd() * 12),
          replyCount: 0,
          parentId: id,
          commentUrl: '',
        });
      }
    }
    v.commentCount = counts[vi];
  });
  return { videos, entries: entries.filter((e) => Date.parse(e.publishedAt) <= now) };
}
