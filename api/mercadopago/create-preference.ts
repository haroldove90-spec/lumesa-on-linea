import type { IncomingMessage, ServerResponse } from 'node:http';
import { createMercadoPagoPreference, resolveSafeBaseUrl } from '../../server/mercadopagoService.js';

export default async function handler(
  req: IncomingMessage & { body?: any },
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
    return;
  }

  const baseUrl = resolveSafeBaseUrl(
    req.headers.host,
    (req.headers['x-forwarded-proto'] as string) || 'https'
  );
  const result = await createMercadoPagoPreference(req.body || {}, baseUrl);

  res.statusCode = result.ok ? 200 : result.statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result));
}
