import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyAndSyncMercadoPagoPayment } from '../../server/mercadopagoService.js';

export default async function handler(
  req: IncomingMessage & { query?: Record<string, any> },
  res: ServerResponse
) {
  const query = req.query || {};
  const paymentId = String(query.payment_id || query.collection_id || '');
  const orderId = query.order_id ? String(query.order_id) : undefined;

  const result = await verifyAndSyncMercadoPagoPayment(paymentId, orderId);
  res.statusCode = result.ok ? 200 : result.statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result));
}
