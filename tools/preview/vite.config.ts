import { fileURLToPath } from 'node:url';
import { getRequestListener } from '@hono/node-server';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { createPreviewServer } from './previewServer.ts';

/**
 * Local preview of Lanterna outside Reddit: `npm run preview:local`, then open
 * http://localhost:5179/__preview. Never part of the Devvit build.
 */

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const previewServer = (): Plugin => ({
  name: 'lanterna-preview-server',
  configureServer(server) {
    const app = createPreviewServer((line) => server.config.logger.info(`[preview] ${line}`));
    const listener = getRequestListener(app.fetch);
    server.middlewares.use((req, res, next) => {
      const url = req.url ?? '';
      if (url.startsWith('/api/') || url.startsWith('/__preview')) {
        void listener(req, res);
        return;
      }
      next();
    });
  },
});

export default defineConfig({
  root: here('../../src/client'),
  plugins: [react(), tailwind(), previewServer()],
  resolve: {
    alias: { '@devvit/web/client': here('./devvitClient.ts') },
  },
  server: { port: 5179, strictPort: true, open: false },
});
