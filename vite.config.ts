import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function evolutionProxyPlugin(): Plugin {
  const handler = async (req: any, res: any) => {
    if (req.method === 'POST' && req.url === '/api/meta/oauth/exchange') {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c);
        const bodyRaw = Buffer.concat(chunks).toString('utf-8') || '{}';
        const body = JSON.parse(bodyRaw);

        const code = String(body.code || '');
        const appId = process.env.META_APP_ID || '';
        const appSecret = process.env.META_APP_SECRET || '';
        const redirectUri = process.env.META_REDIRECT_URI || '';

        if (!code) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Missing OAuth code' }));
          return true;
        }

        if (!appId || !appSecret) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Missing META_APP_ID or META_APP_SECRET in env' }));
          return true;
        }

        const tokenUrl = new URL('https://graph.facebook.com/v22.0/oauth/access_token');
        tokenUrl.searchParams.set('client_id', appId);
        tokenUrl.searchParams.set('client_secret', appSecret);
        tokenUrl.searchParams.set('code', code);
        if (redirectUri) tokenUrl.searchParams.set('redirect_uri', redirectUri);

        const tokenResp = await fetch(tokenUrl.toString(), { method: 'GET' });
        const tokenData = await tokenResp.json().catch(() => ({}));

        if (!tokenResp.ok || !tokenData?.access_token) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: tokenData?.error?.message || 'Token exchange failed', raw: tokenData }));
          return true;
        }

        const accessToken = tokenData.access_token as string;

        // Try fetching WhatsApp business accounts attached to the token user/business context
        const wabaResp = await fetch('https://graph.facebook.com/v22.0/me?fields=id,name,whatsapp_business_management', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const wabaData = await wabaResp.json().catch(() => ({}));

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          ok: true,
          message: 'OAuth exchange real completado',
          tokenLast4: accessToken.slice(-4),
          raw: wabaData,
        }));
        return true;
      } catch (e: any) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: e?.message || 'exchange error' }));
        return true;
      }
    }

    if (req.method === 'POST' && req.url === '/api/channels/whatsapp/create') {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c);
        const bodyRaw = Buffer.concat(chunks).toString('utf-8') || '{}';
        const body = JSON.parse(bodyRaw);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          ok: true,
          mode: 'scaffold',
          channel: {
            provider: 'whatsapp_cloud',
            businessId: body.businessId || null,
            wabaId: body.wabaId || null,
            phoneNumberId: body.phoneNumberId || null,
            status: 'pending',
          },
        }));
        return true;
      } catch (e: any) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: e?.message || 'bad request' }));
        return true;
      }
    }

    if (req.method === 'GET' && req.url?.startsWith('/api/webhooks/meta')) {
      const url = new URL(req.url, 'http://localhost');
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');

      // dev scaffold: echo challenge when present
      if (mode && token && challenge) {
        res.statusCode = 200;
        res.end(challenge);
      } else {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true, mode: 'scaffold' }));
      }
      return true;
    }

    if (req.method === 'POST' && req.url === '/api/webhooks/meta') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, received: true, mode: 'scaffold' }));
      return true;
    }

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
