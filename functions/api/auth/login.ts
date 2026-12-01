import { STATE_COOKIE, checkRateLimit, cookieHeader, isAuthConfigured, json, type Env } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const limited = checkRateLimit(request, 20);
  if (limited) return limited;
  if (!isAuthConfigured(env)) return json({ error: 'Google login is not configured.' }, 503);

  const url = new URL(request.url);
  if (url.searchParams.get('age_verified') !== '1') {
    return json({ error: 'Age verification (13+) is required before signing in.' }, 403);
  }
  const state = crypto.randomUUID();
  const redirectUri = `${url.origin}/api/auth/callback`;
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID!);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  // Identity-only scopes — NO YouTube scopes.
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('prompt', 'select_account');

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': cookieHeader(STATE_COOKIE, state, 600, url.protocol === 'https:'),
    },
  });
};
