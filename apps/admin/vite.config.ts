import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import { themeBootScript } from '@mdt/ui/theme-boot';

const root = fileURLToPath(new URL('../..', import.meta.url));
const rootEnv = fileURLToPath(new URL('../../.env', import.meta.url));

export default defineConfig(({ mode }) => {
  // A .env at the repository root fills in anything apps/admin does not set.
  // Drop values copied by an earlier load so a restart reads the file again.
  for (const key of (process.env.MDT_ROOT_ENV ?? '').split(',').filter(Boolean)) delete process.env[key];
  const own = loadEnv(mode, process.cwd(), '');
  const shared = loadEnv(mode, root, '');
  const copied: string[] = [];
  for (const [key, value] of Object.entries(shared)) {
    if (!(key in own) && (key.startsWith('VITE_') || key === 'API_PROXY_TARGET')) {
      process.env[key] = value;
      copied.push(key);
    }
  }
  process.env.MDT_ROOT_ENV = copied.join(',');
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET;
  // Same-origin proxy for development so the refresh cookie is first-party.
  const proxy: Record<string, ProxyOptions> | undefined = target
    ? {
        '/api': {
          target,
          changeOrigin: true,
          xfwd: true,
          configure: (server) => {
            server.on('proxyRes', (res) => {
              const cookies = res.headers['set-cookie'];
              if (cookies) {
                res.headers['set-cookie'] = cookies.filter((c) => c.startsWith('mdt_'));
              }
            });
          },
        },
        '/health': { target, changeOrigin: true },
        '/ready': { target, changeOrigin: true },
      }
    : undefined;

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'mdt-root-env',
        apply: 'serve',
        configureServer(server) {
          server.watcher.add(rootEnv);
          server.watcher.on('change', (file) => {
            if (resolve(file) === resolve(rootEnv)) void server.restart();
          });
        },
      },
      {
        name: 'mdt-mock-worker',
        apply: 'serve',
        configureServer(server) {
          if (env.VITE_API_MOCKS !== 'true') return;
          const workerFile = fileURLToPath(import.meta.resolve('msw/mockServiceWorker.js'));
          server.middlewares.use('/mockServiceWorker.js', (_req, res) => {
            res.setHeader('Content-Type', 'text/javascript');
            res.end(readFileSync(workerFile));
          });
        },
      },
      { name: 'mdt-theme-boot', transformIndexHtml: () => [{ tag: 'script', children: themeBootScript.replace("n==='compact'?'compact':'comfortable'", "n==='comfortable'?'comfortable':'compact'"), injectTo: 'head-prepend' }] },
    ],
    server: { port: 5174, strictPort: true, proxy, headers: { 'X-Robots-Tag': 'noindex, nofollow' } },
    preview: { port: 4174, proxy, headers: { 'X-Robots-Tag': 'noindex, nofollow' } },
  };
});
