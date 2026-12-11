import { defineConfig } from 'vite';

function localGenerateApi() {
  const respond = (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    if (path !== '/api/generate') return next();
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        ok: true,
        llmConfigured: false,
        note: 'Local Vite stub. The browser synthesizer builds the model. On Cloudflare Pages, set OPENAI_API_KEY or LLM_API_KEY to enhance /api/generate.',
      }));
      return;
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      source: 'client',
      assembly: null,
    }));
  };
  return {
    name: 'unfold-local-generate',
    configureServer(server) {
      server.middlewares.use(respond);
    },
    configurePreviewServer(server) {
      server.middlewares.use(respond);
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [localGenerateApi()],
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
