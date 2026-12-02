import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  verifyAndSyncMercadoPagoPayment,
  verifyMercadoPagoWebhookSignature
} from '../../server/mercadopagoService.js';

export default async function handler(
  req: IncomingMessage & { body?: any; query?: Record<string, any> },
  res: ServerResponse
) {
  if (req.method === 'GET') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, service: 'lumesa-mercadopago-webhook' }));
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
    return;
  }

  try {
    const query = req.query || {};
    const body = req.body || {};
    const eventType = String(body?.type || query?.topic || query?.type || '');
    const rawDataId = String(body?.data?.id || query?.['data.id'] || query?.id || '').trim();

    if (!rawDataId) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ received: true, ignored: true }));
      return;
    }

    const isValidSig = verifyMercadoPagoWebhookSignature(
      req.headers['x-signature'] as string | undefined,
      req.headers['x-request-id'] as string | undefined,
      rawDataId
    );

    if (!isValidSig) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'Firma de webhook inválida.' }));
      return;
    }

    if (!eventType || eventType.includes('payment')) {
      await verifyAndSyncMercadoPagoPayment(rawDataId);
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ received: true }));
  } catch {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ received: true }));
  }
}
