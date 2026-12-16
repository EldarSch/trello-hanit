/**
 * Demo build: one self-contained HTML file with sample data and no Firebase.
 * `npm run build:demo` -> dist-demo/index.html
 */
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';

const src = path.resolve(__dirname, 'src');
const swap: Record<string, string> = {
  [path.join(src, 'data.ts')]: path.join(src, 'demo/data.ts'),
  [path.join(src, 'auth.tsx')]: path.join(src, 'demo/auth.tsx'),
  [path.join(src, 'firebase.ts')]: path.join(src, 'demo/firebase.ts'),
  [path.join(src, 'push.ts')]: path.join(src, 'demo/push.ts'),
  [path.join(src, 'activity.ts')]: path.join(src, 'demo/activity.ts'),
};

const demoSwap = (): Plugin => ({
  name: 'demo-swap',
  enforce: 'pre',
  async resolveId(id, importer, opts) {
    if (id === 'virtual:pwa-register') return path.join(src, 'demo/pwa-stub.ts');
    if (!importer || importer.includes('/src/demo/')) return null;
    const r = await this.resolve(id, importer, { ...opts, skipSelf: true });
    return r && swap[r.id] ? swap[r.id] : null;
  },
});

export default defineConfig({
  define: { 'import.meta.env.VITE_DEMO': JSON.stringify('true') },
  plugins: [demoSwap(), react(), viteSingleFile()],
  build: { outDir: 'dist-demo', assetsInlineLimit: 100_000_000 },
});
