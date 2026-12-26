import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const isCapacitorBuild = process.env.CAPACITOR === 'true';

  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      ...(isCapacitorBuild
        ? [
            {
              name: 'pocketcode-capacitor-pwa-noop',
              resolveId(id: string) {
                if (id === 'virtual:pwa-register') {
                  return '\0virtual:pwa-register';
                }
                return null;
              },
              load(id: string) {
                if (id === '\0virtual:pwa-register') {
                  return 'export function registerSW() { return function () { return Promise.resolve(); }; }';
                }
                return null;
              },
            },
          ]
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: [
                'icon.svg',
                'apple-touch-icon.png',
                'pwa-192x192.png',
                'pwa-512x512.png',
                'pwa-maskable-512x512.png',
                'privacy.html',
                'runtimes-manifest.json',
                'runtimes/react/babel.min.js',
                'runtimes/react/react.production.min.js',
                'runtimes/react/react-dom.production.min.js',
              ],
              manifest: {
                id: '/',
                name: 'PocketCode',
                short_name: 'PocketCode',
                description:
                  'Offline mobile IDE for web, games, Python & React. Fast, private, and ad-free.',
                theme_color: '#0D1117',
                background_color: '#0D1117',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                categories: ['developer', 'education', 'utilities'],
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
                maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
                navigateFallbackDenylist: [/^\/privacy(\.html)?\/?$/],
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'google-fonts-cache',
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'gstatic-fonts-cache',
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                ],
              },
              devOptions: {
                enabled: true,
                type: 'module',
              },
            }),
          ]),
      // Dev-only convenience middleware: serves /privacy -> /privacy.html and silences
      // /@vite/client WebSocket reconnects when DISABLE_HMR=true in pure Vite dev mode.
      {
        name: 'pocketcode-dev-routes',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url === '/privacy' || req.url === '/privacy/') {
              const privacyFile = path.resolve(__dirname, 'public/privacy.html');
              if (fs.existsSync(privacyFile)) {
                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.end(fs.readFileSync(privacyFile, 'utf8'));
                return;
              }
            }
            if (process.env.DISABLE_HMR === 'true' && req.url?.startsWith('/@vite/client')) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
              res.end(`
                export function createHotContext() {
                  return {
                    data: {},
                    accept() {},
                    acceptExports() {},
                    dispose() {},
                    prune() {},
                    decline() {},
                    invalidate() {},
                    on() {},
                    off() {},
                    send() {},
                  };
                }
                export function updateStyle(id, content) {
                  let el = document.querySelector('style[data-vite-dev-id="' + id + '"]');
                  if (!el) {
                    el = document.createElement('style');
                    el.setAttribute('data-vite-dev-id', id);
                    document.head.appendChild(el);
                  }
                  el.textContent = content;
                }
                export function removeStyle(id) {
                  const el = document.querySelector('style[data-vite-dev-id="' + id + '"]');
                  if (el) el.remove();
                }
                export function injectQuery(url) { return url; }
                export const ErrorOverlay = class {};
              `);
              return;
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
