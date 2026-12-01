import { useEffect, useState, type ReactNode } from 'react';
import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';
import { useStore } from '../store';
import { grantAuth0Consent, hasAuth0Consent } from '../lib/compliance';

const domain = import.meta.env.VITE_AUTH0_DOMAIN as string | undefined;
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID as string | undefined;

export const isAuth0Enabled = Boolean(domain && clientId);

function SyncAuth0({ autoLogin }: { autoLogin: boolean }) {
  const { isAuthenticated, isLoading, user, loginWithRedirect, logout } = useAuth0();
  const setAuth0 = useStore((s) => s.setAuth0);

  useEffect(() => {
    if (isLoading) return;
    setAuth0({
      enabled: true,
      user:
        isAuthenticated && user?.sub
          ? {
              sub: user.sub,
              email: user.email ?? '',
              name: user.name ?? user.email ?? 'User',
              picture: user.picture,
            }
          : null,
      login: () => loginWithRedirect(),
      logout: () => logout({ logoutParams: { returnTo: window.location.origin } }),
    });
    if (autoLogin && !isAuthenticated) {
      void loginWithRedirect();
    }
  }, [autoLogin, isAuthenticated, isLoading, user, loginWithRedirect, logout, setAuth0]);

  return null;
}

/**
 * GDPR-compliant Auth0 wrapper:
 * Never contacts *.auth0.com on initial page load unless the user is returning
 * from an OAuth callback (`code` & `state` in URL) or explicitly consented to
 * sign in during this session.
 */
export function OptionalAuth0Provider({ children }: { children: ReactNode }) {
  const isOAuthCallback =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('code') &&
    new URLSearchParams(window.location.search).has('state');

  const [consented, setConsented] = useState(() => isOAuthCallback || hasAuth0Consent());
  const [pendingLogin, setPendingLogin] = useState(false);
  const setAuth0 = useStore((s) => s.setAuth0);

  useEffect(() => {
    if (!domain || !clientId || consented) return;
    setAuth0({
      enabled: true,
      user: null,
      login: () => {
        grantAuth0Consent();
        setPendingLogin(true);
        setConsented(true);
      },
      logout: () => undefined,
    });
  }, [consented, setAuth0]);

  if (!domain || !clientId || !consented) return <>{children}</>;

  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        scope: 'openid profile email',
      }}
      cacheLocation="memory"
    >
      <SyncAuth0 autoLogin={pendingLogin} />
      {children}
    </Auth0Provider>
  );
}
