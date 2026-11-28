import { SESSION_COOKIE, STATE_COOKIE, checkRateLimit, cookieHeader, getCookie, isAuthConfigured, json, signToken, type Env, type SessionUser } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const limited = checkRateLimit(request, 20);
  if (limited) return limited;
  if (!isAuthConfigured(env)) return json({ error: 'Google login is not configured.' }, 503);

  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = getCookie(request, STATE_COOKIE);
  if (!code || !state || !expectedState || state !== expectedState) {
    return Response.redirect(`${url.origin}/?auth_error=invalid_state`, 302);
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${url.origin}/api/auth/callback`,
      grant_type: 'authorization_code',
    }),
  });
  if (!tokenRes.ok) return Response.redirect(`${url.origin}/?auth_error=token`, 302);
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) return Response.redirect(`${url.origin}/?auth_error=token`, 302);

  const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!infoRes.ok) return Response.redirect(`${url.origin}/?auth_error=userinfo`, 302);
  const profile = (await infoRes.json()) as { sub: string; email: string; name?: string; picture?: string };

  const session: SessionUser = {
    sub: profile.sub,
    email: profile.email,
    name: profile.name || profile.email,
    picture: profile.picture,
    exp: Date.now() + 7 * 86_400_000,
  };
  const signed = await signToken(session, env.SESSION_SECRET!);
  const secure = url.protocol === 'https:';
  const headers = new Headers({ Location: `${url.origin}/` });
  headers.append('Set-Cookie', cookieHeader(SESSION_COOKIE, signed, 7 * 86400, secure));
  headers.append('Set-Cookie', cookieHeader(STATE_COOKIE, '', 0, secure));
  return new Response(null, { status: 302, headers });
};
