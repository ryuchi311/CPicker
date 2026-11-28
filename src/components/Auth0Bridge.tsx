import { useEffect, type ReactNode } from 'react';
import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';
import { useStore } from '../store';

const domain = import.meta.env.VITE_AUTH0_DOMAIN as string | undefined;
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID as string | undefined;

export const isAuth0Enabled = Boolean(domain && clientId);

function SyncAuth0() {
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
  }, [isAuthenticated, isLoading, user, loginWithRedirect, logout, setAuth0]);

  return null;
}

/**
 * Wraps the app in Auth0Provider when VITE_AUTH0_DOMAIN and VITE_AUTH0_CLIENT_ID
 * are configured. Otherwise renders children directly so guest mode works with
 * zero configuration.
 */
export function OptionalAuth0Provider({ children }: { children: ReactNode }) {
  if (!domain || !clientId) return <>{children}</>;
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
      <SyncAuth0 />
      {children}
    </Auth0Provider>
  );
}
