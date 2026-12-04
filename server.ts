import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createMercadoPagoPreference,
  getMercadoPagoStatus,
  resolveSafeBaseUrl,
  verifyAndSyncMercadoPagoPayment,
  verifyMercadoPagoWebhookSignature
} from './server/mercadopagoService';
import {
  authenticateAdminUser,
  verifyAdminSessionToken
} from './server/adminAuthService';
import customerHandler from './api/customer';
import billingHandler from './api/billing';

const currentDir =
  typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  const rawPort = process.env.PORT;
  const isNamedSocket = Boolean(rawPort && Number.isNaN(Number(rawPort)));
  const PORT = isNamedSocket ? rawPort! : Number(rawPort) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const distCandidates = [
    path.resolve(process.cwd(), 'dist'),
    path.resolve(currentDir, 'dist'),
    path.resolve(currentDir, '..', 'dist'),
    path.resolve(currentDir, '..', '..', 'dist')
  ];
  const resolveDistPath = () =>
    distCandidates.find((candidate) => fs.existsSync(path.join(candidate, 'index.html'))) || null;

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      ok: true,
      service: 'lumesa-web',
      env: process.env.NODE_ENV || 'development',
      hasDist: Boolean(resolveDistPath())
    });
  });

  // ============================================================================
  // ADMIN AUTH API ROUTES (Server-Side Credential Verification via Supabase RPC)
  // ============================================================================

  app.post('/api/admin/login', async (req, res) => {
    const result = await authenticateAdminUser({
      identifier: req.body?.identifier,
      password: req.body?.password,
      requestedRole: req.body?.requestedRole
    });
    res.status(result.statusCode).json(result);
  });

  app.get('/api/admin/session', (req, res) => {
    const user = verifyAdminSessionToken(req.get('authorization'));
    if (!user) {
      res.status(401).json({ ok: false, authenticated: false });
      return;
    }
    res.json({ ok: true, authenticated: true, user });
  });

  // ============================================================================
  // CUSTOMER AUTH, PROFILE & PRIVATE ORDER TRACKING API
  // ============================================================================
  app.all('/api/customer', async (req, res) => {
    await customerHandler(req as any, res);
  });

  // ============================================================================
  // CFDI 4.0 ELECTRONIC BILLING & PAC TIMBRADO API (Admin-Authenticated Only)
  // ============================================================================
  app.all('/api/billing', async (req, res) => {
    await billingHandler(req as any, res);
  });

  // ============================================================================
  // MERCADO PAGO API ROUTES (Server-Side Only — Secrets Never Exposed to Browser)
  // ============================================================================

  app.get('/api/mercadopago/status', (req, res) => {
    const baseUrl = resolveSafeBaseUrl(req.get('host'), req.protocol);
    res.json(getMercadoPagoStatus(baseUrl));
  });

  app.post('/api/mercadopago/create-preference', async (req, res) => {
    const baseUrl = resolveSafeBaseUrl(req.get('host'), req.protocol);
    const result = await createMercadoPagoPreference(req.body || {}, baseUrl);

    if (!result.ok) {
      res.status(result.statusCode).json({
        ok: false,
        code: result.code,
        error: result.error
      });
      return;
    }

    res.json(result);
  });

  app.get('/api/mercadopago/verify-payment', async (req, res) => {
    const paymentId = String(req.query.payment_id || req.query.collection_id || '');
    const orderId = req.query.order_id ? String(req.query.order_id) : undefined;

    const result = await verifyAndSyncMercadoPagoPayment(paymentId, orderId);
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, error: result.error });
      return;
    }

    res.json(result);
  });

  app.get('/api/mercadopago/webhook', (_req, res) => {
    res.status(200).json({ ok: true, service: 'lumesa-mercadopago-webhook' });
  });

  app.post('/api/mercadopago/webhook', async (req, res) => {
    try {
      const eventType = String(req.body?.type || req.query?.topic || req.query?.type || '');
      const rawDataId = String(
        req.body?.data?.id ||
          req.query?.['data.id'] ||
          req.query?.id ||
          ''
      ).trim();

      if (!rawDataId) {
        res.status(200).json({ received: true, ignored: true });
        return;
      }

      // Verify optional HMAC signature when MERCADOPAGO_WEBHOOK_SECRET is configured
      const isValidSig = verifyMercadoPagoWebhookSignature(
        req.get('x-signature'),
        req.get('x-request-id'),
        rawDataId
      );

      if (!isValidSig) {
        res.status(401).json({ ok: false, error: 'Firma de webhook inválida.' });
        return;
      }

      if (!eventType || eventType.includes('payment')) {
        await verifyAndSyncMercadoPagoPayment(rawDataId);
      }

      res.status(200).json({ received: true });
    } catch (err) {
      console.error('Webhook processing error:', err instanceof Error ? err.message : 'unknown');
      res.status(200).json({ received: true });
    }
  });

  // ============================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // ============================================================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const distPath = resolveDistPath();
      if (!distPath) {
        next();
        return;
      }

      let decodedPath = '/';
      try {
        decodedPath = decodeURIComponent(req.path || '/');
      } catch {
        next();
        return;
      }

      const relativePath = decodedPath.replace(/^\/+/, '');
      if (!relativePath) {
        next();
        return;
      }

      const candidateFile = path.resolve(distPath, relativePath);
      const distPrefix = distPath.endsWith(path.sep) ? distPath : `${distPath}${path.sep}`;
      if (!candidateFile.startsWith(distPrefix)) {
        next();
        return;
      }

      try {
        const stat = await fs.promises.stat(candidateFile);
        if (!stat.isFile()) {
          next();
          return;
        }
        const ext = path.extname(candidateFile).toLowerCase();
        if (ext) {
          res.type(ext);
        }
        if (relativePath.startsWith('assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
        if (req.method === 'HEAD') {
          res.setHeader('Content-Length', String(stat.size));
          res.status(200).end();
          return;
        }
        const buffer = await fs.promises.readFile(candidateFile);
        res.status(200).send(buffer);
      } catch {
        next();
      }
    });

    app.get('*', async (_req, res) => {
      const distPath = resolveDistPath();
      if (!distPath) {
        res
          .status(500)
          .type('text/plain; charset=utf-8')
          .send('Build frontend faltante: ejecuta npm run build para generar dist/index.html.');
        return;
      }
      try {
        const html = await fs.promises.readFile(path.join(distPath, 'index.html'), 'utf8');
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).type('text/html; charset=utf-8').send(html);
      } catch {
        res
          .status(500)
          .type('text/plain; charset=utf-8')
          .send('No se pudo leer dist/index.html.');
      }
    });
  }

  if (isNamedSocket) {
    app.listen(PORT as string, () => {
      console.log(`LUMESA server listening on socket ${PORT}`);
    });
  } else if (process.env.NODE_ENV === 'production') {
    app.listen(PORT as number, () => {
      console.log(`LUMESA production server running on port ${PORT}`);
    });
  } else {
    app.listen(PORT as number, '0.0.0.0', () => {
      console.log(`LUMESA server running on http://0.0.0.0:${PORT}`);
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
