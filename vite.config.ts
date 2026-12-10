import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { vercelApi } from './tools/vite-api';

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
