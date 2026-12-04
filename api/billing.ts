import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyAdminSessionToken } from '../server/adminAuthService.js';
import {
  cancelCfdiInvoice,
  downloadInvoiceDocument,
  getBillingStatusAndConfig,
  listCfdiInvoices,
  saveBillingConfig,
  sendExistingInvoiceEmail,
  stampOrderCfdi,
  testPacConnection
} from '../server/billingService.js';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, any>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, any>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, any>) : {};
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, any>) : {};
  } catch {
    return {};
  }
}

function getQueryParam(req: IncomingMessage & { query?: Record<string, any> }, key: string): string {
  if (req.query && req.query[key] !== undefined) {
    return String(req.query[key]);
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return url.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

export default async function handler(
  req: IncomingMessage & { method?: string; body?: unknown; query?: Record<string, any> },
  res: ServerResponse
) {
  const authHeader =
    (req.headers.authorization as string | undefined) ||
    (req.headers.Authorization as string | undefined);
  const admin = verifyAdminSessionToken(authHeader);

  if (!admin) {
    sendJson(res, 401, {
      ok: false,
      error: 'Sesión administrativa requerida. Inicia sesión nuevamente para usar el módulo de Facturación.'
    });
    return;
  }

  if (admin.role !== 'super_admin' && admin.role !== 'admin_tienda') {
    sendJson(res, 403, {
      ok: false,
      error: 'Solo Super Administrador o Administrador de Tienda pueden acceder a Facturación CFDI 4.0.'
    });
    return;
  }

  const method = (req.method || 'GET').toUpperCase();

  try {
    if (method === 'GET') {
      const action = getQueryParam(req, 'action') || 'status';

      if (action === 'status') {
        const result = await getBillingStatusAndConfig();
        sendJson(res, result.statusCode, { ok: result.ok, ...result.data, error: result.error });
        return;
      }

      if (action === 'invoices') {
        const result = await listCfdiInvoices();
        sendJson(res, result.statusCode, { ok: result.ok, ...result.data, error: result.error });
        return;
      }

      if (action === 'download') {
        const invoiceId = getQueryParam(req, 'invoiceId');
        const format = getQueryParam(req, 'format') === 'xml' ? 'xml' : 'pdf';
        const doc = await downloadInvoiceDocument(invoiceId, format);
        if (!doc.ok) {
          sendJson(res, doc.statusCode, { ok: false, error: doc.error });
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', doc.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${doc.filename}"`);
        res.setHeader('Cache-Control', 'no-store');
        res.end(doc.buffer);
        return;
      }

      sendJson(res, 400, { ok: false, error: 'Acción GET no válida.' });
      return;
    }

    if (method === 'POST') {
      const body = await readJsonBody(req);
      const action = String(body.action || '').trim();

      if (action === 'save_config') {
        const result = await saveBillingConfig(body.config || body);
        sendJson(res, result.statusCode, {
          ok: result.ok,
          ...result.data,
          code: result.code,
          error: result.error
        });
        return;
      }

      if (action === 'test_connection') {
        const result = await testPacConnection({
          provider: body.provider,
          mode: body.mode
        });
        sendJson(res, result.statusCode, {
          ok: result.ok,
          ...result.data,
          code: result.code,
          error: result.error
        });
        return;
      }

      if (action === 'stamp_order') {
        const result = await stampOrderCfdi({
          orderId: body.orderId,
          customerRfc: body.customerRfc,
          customerName: body.customerName,
          customerTaxRegime: body.customerTaxRegime,
          customerPostalCode: body.customerPostalCode,
          cfdiUse: body.cfdiUse,
          recipientEmail: body.recipientEmail,
          paymentForm: body.paymentForm,
          paymentMethod: body.paymentMethod,
          series: body.series,
          sendEmailAfterStamp: body.sendEmailAfterStamp,
          items: body.items,
          shipping: body.shipping,
          discountAmount: body.discountAmount
        });
        sendJson(res, result.statusCode, {
          ok: result.ok,
          ...result.data,
          code: result.code,
          error: result.error
        });
        return;
      }

      if (action === 'send_email') {
        const result = await sendExistingInvoiceEmail(
          String(body.invoiceId || ''),
          body.email ? String(body.email) : undefined
        );
        sendJson(res, result.statusCode, {
          ok: result.ok,
          ...result.data,
          error: result.error
        });
        return;
      }

      if (action === 'cancel_invoice') {
        const result = await cancelCfdiInvoice(
          String(body.invoiceId || ''),
          String(body.motive || '02'),
          body.substitutionUuid ? String(body.substitutionUuid) : undefined
        );
        sendJson(res, result.statusCode, {
          ok: result.ok,
          ...result.data,
          error: result.error
        });
        return;
      }

      sendJson(res, 400, { ok: false, error: 'Acción POST no válida.' });
      return;
    }

    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch {
    sendJson(res, 500, { ok: false, error: 'Error interno procesando la operación de facturación CFDI.' });
  }
}
