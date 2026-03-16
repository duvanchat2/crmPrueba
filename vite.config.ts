import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function evolutionProxyPlugin(): Plugin {
  const handler = async (req: any, res: any) => {
    if (req.method !== 'POST' || req.url !== '/api/evolution/qr') return false;

    try {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c);
      const bodyRaw = Buffer.concat(chunks).toString('utf-8') || '{}';
      const body = JSON.parse(bodyRaw);

      const baseUrl = String(body.baseUrl || '').replace(/\/$/, '');
      const apiKey = String(body.apiKey || '');
      const instanceName = String(body.instanceName || '');

      if (!baseUrl || !apiKey || !instanceName) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Missing baseUrl/apiKey/instanceName' }));
        return true;
      }

      const endpoints = [
        `${baseUrl}/instance/connect/${instanceName}`,
        `${baseUrl}/instance/qr/${instanceName}`,
        `${baseUrl}/instance/qrcode/${instanceName}`,
        `${baseUrl}/instance/getQrcode/${instanceName}`,
      ];

      let lastError: any = null;
      for (const url of endpoints) {
        try {
          const r = await fetch(url, {
            method: 'GET',
            headers: {
              apikey: apiKey,
              'Content-Type': 'application/json',
            },
          });

          if (!r.ok) {
            lastError = `HTTP ${r.status} at ${url}`;
            continue;
          }

          const data = await r.json().catch(() => ({}));
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ data }));
          return true;
        } catch (e: any) {
          lastError = e?.message || String(e);
        }
      }

      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: lastError || 'Could not fetch QR from Evolution' }));
      return true;
    } catch (e: any) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: e?.message || 'Proxy error' }));
      return true;
    }
  };

  return {
    name: 'evolution-qr-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handler(req, res);
        if (!handled) next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), evolutionProxyPlugin()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
