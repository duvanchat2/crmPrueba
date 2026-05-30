import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function whatsappProxyPlugin(): Plugin {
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

    if (req.method === 'GET' && req.url?.startsWith('/api/webhooks/meta')) {
      const url = new URL(req.url, 'http://localhost');
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');

      if (mode && token && challenge) {
        res.statusCode = 200;
        res.end(challenge);
      } else {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true, mode: 'ready' }));
      }
      return true;
    }

    if (req.method === 'POST' && req.url === '/api/webhooks/meta') {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c);
        const rawBody = Buffer.concat(chunks);
        const payload = JSON.parse(rawBody.toString('utf-8') || '{}');

        const messages: any[] = [];
        const statuses: any[] = [];
        for (const entry of payload?.entry || []) {
          for (const change of entry?.changes || []) {
            const value = change?.value || {};
            if (value.messages) messages.push(...value.messages);
            if (value.statuses) statuses.push(...value.statuses);
          }
        }

        console.log('[webhook] messages:', messages.length, 'statuses:', statuses.length);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          ok: true,
          received: true,
          messagesCount: messages.length,
          statusesCount: statuses.length,
        }));
        return true;
      } catch (e: any) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true, received: true }));
        return true;
      }
    }

    return false;
  };

  return {
    name: 'whatsapp-proxy',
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
    plugins: [react(), whatsappProxyPlugin()],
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
