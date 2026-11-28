/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Content Security Policy.
 * - No third-party scripts at all: script-src is 'self' only.
 * - Network access only to our own origin (optional login backend) and the
 *   YouTube Data API. This is what protects a user's stored API key.
 * The same policy is sent as an HTTP header via public/_headers (Cloudflare
 * Pages / Netlify). The <meta> copy below is injected at build time only, so
 * Vite's dev server (which uses inline scripts for HMR) keeps working.
 */
const auth0Domain = process.env.VITE_AUTH0_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://i.ytimg.com https://yt3.ggpht.com https://lh3.googleusercontent.com https://s.gravatar.com https://cdn.auth0.com",
  `connect-src 'self' https://www.googleapis.com${auth0Domain ? ` https://${auth0Domain}` : ''}`,
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

function cspMeta(): Plugin {
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<!-- CSP -->',
        `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cspMeta()],
  build: { sourcemap: false },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
