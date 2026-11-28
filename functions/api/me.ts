import { checkRateLimit, isAuthConfigured, json, readSession, type Env } from '../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const limited = checkRateLimit(request, 120);
  if (limited) return limited;
  if (!isAuthConfigured(env)) return json({ enabled: false, user: null });
  const user = await readSession(request, env);
  return json({
    enabled: true,
    user: user ? { sub: user.sub, email: user.email, name: user.name, picture: user.picture } : null,
  });
};
