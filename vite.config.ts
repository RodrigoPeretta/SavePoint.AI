import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { vercelApi } from './tools/vite-api';

// Background of the dark theme (--color-bg in src/ui/theme.css): the manifest
// colors must match it (S18).
const THEME_BACKGROUND = '#0b0e14';

// The app port comes from .env.local (APP_PORT, written by `npm run env:start`).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env.APP_PORT ?? '5173');

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Only what the functions read (api/_lib/env.ts): never the local admin key.
      vercelApi({
        SUPABASE_URL: env.SUPABASE_URL ?? '',
        SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY ?? '',
        // IGDB credentials (F03 S18): optional; without them the search is 503.
        TWITCH_CLIENT_ID: env.TWITCH_CLIENT_ID ?? '',
        TWITCH_CLIENT_SECRET: env.TWITCH_CLIENT_SECRET ?? '',
      }),
      // Installable PWA with a service worker for the shell only
      // (architecture/TD-03, S18, S19): no data is cached, the app needs internet.
      VitePWA({
        strategies: 'generateSW',
        registerType: 'autoUpdate',
        // External registerSW.js: no inline script (CSP script-src 'self').
        injectRegister: 'script',
        // The manifest is requested with credentials (protected Vercel previews).
        useCredentials: true,
        devOptions: { enabled: false },
        // public/ files (icons) are precached by the glob below, once.
        includeManifestIcons: false,
        manifest: {
          name: 'SavePoint',
          short_name: 'SavePoint',
          description:
            'Seus jogos: backlog, biblioteca, lançamentos e zerados.',
          lang: 'pt-BR',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          theme_color: THEME_BACKGROUND,
          background_color: THEME_BACKGROUND,
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Precache the shell: HTML, JS, CSS, the display font and the icons.
          globPatterns: ['**/*.{html,js,css,woff2,png,svg,ico}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
          // No runtime caching: nothing from /api or Supabase is ever cached.
          runtimeCaching: [],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    resolve: {
      alias: {
        '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          // Pages are already lazy (S6); the large libraries get chunks of their
          // own so no chunk crosses the 500 kB warning (TD-F01-01) and they stay
          // cached across app releases.
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
              },
              { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            ],
          },
        },
      },
    },
    server: { host: '127.0.0.1', port, strictPort: true },
    preview: { host: '127.0.0.1', port, strictPort: true },
  };
});
