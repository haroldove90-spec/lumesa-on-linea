import type { IncomingMessage, ServerResponse } from 'node:http';
import { getMercadoPagoStatus, resolveSafeBaseUrl } from '../../server/mercadopagoService.js';

export default function handler(req: IncomingMessage & { query?: Record<string, any> }, res: ServerResponse & { status?: (code: number) => any; json?: (body: any) => void }) {
  const baseUrl = resolveSafeBaseUrl(req.headers.host, (req.headers['x-forwarded-proto'] as string) || 'https');
  const payload = getMercadoPagoStatus(baseUrl);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}
