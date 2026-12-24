import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'favicon-v2-32.png', 'favicon-v2-48.png', 'apple-touch-icon-v2.png'],
      // Never answer Firebase's own pages (the Google sign-in helper under /__/) with the app.
      workbox: {
        navigateFallbackDenylist: [/^\/__\//],
        importScripts: ['push-sw.js'],
        // the redesign's pictures, fonts and emblem videos: downloaded once, then kept on the phone
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && /\/(assets|v19)\/.+\.(webp|ttf|svg|mp4)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'hanit-art', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 90 } },
          },
        ],
      },
      manifest: {
        name: 'חנית - לוח משימות',
        short_name: 'חנית',
        description: 'ניהול משימות צוות בלוחות, רשימות וכרטיסים',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: '/',
        background_color: '#061323',
        theme_color: '#061323',
        icons: [
          { src: 'icon-v2-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-v2-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-v2-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
