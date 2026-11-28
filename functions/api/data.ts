import { checkRateLimit, json, readSession, type Env } from '../_lib/auth';

const MAX_BODY_BYTES = 256 * 1024;
const memStore = new Map<string, string>(); // dev fallback when YCP_DATA KV is not bound

async function load(env: Env, key: string): Promise<Record<string, unknown>> {
  const raw = env.YCP_DATA ? await env.YCP_DATA.get(key) : memStore.get(key) ?? null;
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function save(env: Env, key: string, data: Record<string, unknown>): Promise<void> {
  const raw = JSON.stringify(data);
  if (env.YCP_DATA) await env.YCP_DATA.put(key, raw);
  else memStore.set(key, raw);
}

async function del(env: Env, key: string): Promise<void> {
  if (env.YCP_DATA) await env.YCP_DATA.delete(key);
  else memStore.delete(key);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const limited = checkRateLimit(request, 60);
  if (limited) return limited;
  const user = await readSession(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);
  return json(await load(env, `user:${user.sub}`));
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const limited = checkRateLimit(request, 30);
  if (limited) return limited;
  if (request.headers.get('X-Requested-With') !== 'ycp') return json({ error: 'Forbidden' }, 403);
  const user = await readSession(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: 'Payload too large' }, 413);
  let patch: Record<string, unknown>;
  try {
    patch = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  const key = `user:${user.sub}`;
  const cur = await load(env, key);
  const next: Record<string, unknown> = { ...cur };
  if ('settings' in patch) next.settings = patch.settings;
  if ('projects' in patch) next.projects = patch.projects;
  if ('history' in patch) next.history = patch.history;
  await save(env, key, next);
  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const limited = checkRateLimit(request, 10);
  if (limited) return limited;
  if (request.headers.get('X-Requested-With') !== 'ycp') return json({ error: 'Forbidden' }, 403);
  const user = await readSession(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);
  await del(env, `user:${user.sub}`);
  return json({ ok: true });
};
