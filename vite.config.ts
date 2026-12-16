import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png'],
      // Never answer Firebase's own pages (the Google sign-in helper under /__/) with the app.
      workbox: { navigateFallbackDenylist: [/^\/__\//], importScripts: ['push-sw.js'] },
      manifest: {
        name: 'חנית - לוח משימות',
        short_name: 'חנית',
        description: 'ניהול משימות צוות בלוחות, רשימות וכרטיסים',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: '/',
        background_color: '#0a1630',
        theme_color: '#0a1630',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
