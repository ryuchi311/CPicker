/**
 * Shared helpers for the OPTIONAL Cloudflare Pages Functions backend.
 * Identity-only Google OAuth (openid email profile) + signed session cookie +
 * per-IP rate limiting. Never handles or stores any YouTube API key.
 */

export interface Env {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  YCP_DATA?: KVNamespace;
}

export interface SessionUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  exp: number;
}

export const SESSION_COOKIE = 'ycp_session';
export const STATE_COOKIE = 'ycp_oauth_state';

export function isAuthConfigured(env: Env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SESSION_SECRET);
}

/* ------------------------------------------------------------------ */
/* In-memory sliding-window rate limiter (per isolate + IP)            */
/* ------------------------------------------------------------------ */

const buckets = new Map<string, number[]>();

export function checkRateLimit(request: Request, limit = 60, windowMs = 60_000): Response | null {
  const ip = request.headers.get('CF-Connecting-IP') ?? request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ?? 'local';
  const now = Date.now();
  const hits = (buckets.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    return json({ error: 'Too many requests' }, 429, { 'Retry-After': '60' });
  }
  hits.push(now);
  buckets.set(ip, hits);
  return null;
}

/* ------------------------------------------------------------------ */
/* Cookie & HMAC-SHA256 signing                                        */
/* ------------------------------------------------------------------ */

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signToken(payload: object, secret: string): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)));
  return `${body}.${b64url(sig)}`;
}

export async function verifyToken<T>(token: string | undefined, secret: string): Promise<T | null> {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64url(sig), enc.encode(body));
    if (!ok) return null;
    return JSON.parse(new TextDecoder().decode(unb64url(body))) as T;
  } catch {
    return null;
  }
}

export function getCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.get('Cookie');
  if (!raw) return undefined;
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

export function cookieHeader(name: string, value: string, maxAge: number, secure: boolean): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export async function readSession(request: Request, env: Env): Promise<SessionUser | null> {
  if (!env.SESSION_SECRET) return null;
  const user = await verifyToken<SessionUser>(getCookie(request, SESSION_COOKIE), env.SESSION_SECRET);
  if (!user || user.exp < Date.now()) return null;
  if (env.YCP_DATA) {
    const banned = await env.YCP_DATA.get(`ban:${user.sub}`);
    if (banned) return null;
  }
  return user;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}
