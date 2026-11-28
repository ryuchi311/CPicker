import { SESSION_COOKIE, checkRateLimit, cookieHeader, json, type Env } from '../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = async ({ request }) => {
  const limited = checkRateLimit(request, 30);
  if (limited) return limited;
  const secure = new URL(request.url).protocol === 'https:';
  return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader(SESSION_COOKIE, '', 0, secure) });
};
