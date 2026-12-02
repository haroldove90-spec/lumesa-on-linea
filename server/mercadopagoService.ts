import crypto from 'node:crypto';

export interface MercadoPagoAcceptedMethods {
  creditCard?: boolean;
  debitCard?: boolean;
  ticketOxxo?: boolean;
  spei?: boolean;
}

export interface CreatePreferenceInput {
  orderId: string;
  items: Array<{
    id?: string;
    title: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal?: number;
  tax?: number;
  shipping?: number;
  discountAmount?: number;
  total?: number;
  payer?: {
    name?: string;
    email?: string;
    phone?: string;
  };
  sandboxMode?: boolean;
  acceptedMethods?: MercadoPagoAcceptedMethods;
}

export interface MercadoPagoStatusResult {
  configured: boolean;
  mode: 'sandbox' | 'production' | 'unconfigured';
  webhookUrl: string;
  webhookSecretConfigured: boolean;
}

export interface VerifiedPaymentResult {
  paymentId: string;
  orderId: string;
  mpStatus: string;
  mpStatusDetail: string;
  orderStatus: 'pagado' | 'pendiente' | 'cancelado';
  amount: number;
  currencyId: string;
  paymentMethodId: string;
  syncedToSupabase: boolean;
}

const DEFAULT_SUPABASE_URL = 'https://mzxmiwvesflacxxerlxl.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_pvTWBDSQh30B6D-yBxUlnQ_RBEymjgM';

function getAccessToken(): string {
  return (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
}

function getWebhookSecret(): string {
  return (process.env.MERCADOPAGO_WEBHOOK_SECRET || '').trim();
}

function getSupabaseServerConfig(): { url: string; key: string } {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();
  return { url, key };
}

export function resolveSafeBaseUrl(reqHost?: string, reqProto?: string): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to host header
    }
  }

  const cleanHost = (reqHost || 'localhost:3000').replace(/[^a-zA-Z0-9.\-:]/g, '');
  const safeProto = reqProto === 'https' || !cleanHost.startsWith('localhost') ? 'https' : 'http';
  return `${safeProto}://${cleanHost}`;
}

export function detectTokenMode(token: string): 'sandbox' | 'production' | 'unconfigured' {
  if (!token) return 'unconfigured';
  if (token.startsWith('TEST-')) return 'sandbox';
  return 'production';
}

export function getMercadoPagoStatus(baseUrl: string): MercadoPagoStatusResult {
  const token = getAccessToken();
  return {
    configured: Boolean(token),
    mode: detectTokenMode(token),
    webhookUrl: `${baseUrl.replace(/\/+$/, '')}/api/mercadopago/webhook?source_news=webhooks`,
    webhookSecretConfigured: Boolean(getWebhookSecret())
  };
}

export function mapMercadoPagoStatusToOrderStatus(mpStatus: string): 'pagado' | 'pendiente' | 'cancelado' {
  switch ((mpStatus || '').toLowerCase()) {
    case 'approved':
      return 'pagado';
    case 'rejected':
    case 'cancelled':
    case 'refunded':
    case 'charged_back':
      return 'cancelado';
    default:
      return 'pendiente';
  }
}

export function verifyMercadoPagoWebhookSignature(
  xSignatureHeader: string | undefined,
  xRequestIdHeader: string | undefined,
  dataId: string
): boolean {
  const secret = getWebhookSecret();
  if (!secret) {
    // Signature secret is optional; when absent, payment authenticity is still enforced
    // by querying Mercado Pago's official API directly with the server's Access Token.
    return true;
  }

  if (!xSignatureHeader || !dataId) return false;

  const parts = xSignatureHeader.split(',').reduce<Record<string, string>>((acc, part) => {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k && v) acc[k] = v;
    return acc;
  }, {});

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${xRequestIdHeader || ''};ts:${ts};`;
  const computed = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const computedBuf = Buffer.from(computed, 'utf8');
  const receivedBuf = Buffer.from(v1, 'utf8');
  if (computedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(computedBuf, receivedBuf);
}

async function patchOrderInSupabase(
  orderId: string,
  fields: {
    status?: 'pagado' | 'pendiente' | 'cancelado';
    mpPreferenceId?: string;
    mpPaymentId?: string;
    mpStatus?: string;
    internalNoteAppend?: string;
  }
): Promise<boolean> {
  const { url, key } = getSupabaseServerConfig();
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal'
  };
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }

  const fullPayload: Record<string, unknown> = {
    updated_at: new Date().toISOString()
  };
  if (fields.status) fullPayload.status = fields.status;
  if (fields.mpPreferenceId) fullPayload.mp_preference_id = fields.mpPreferenceId;
  if (fields.mpPaymentId) fullPayload.mp_payment_id = fields.mpPaymentId;
  if (fields.mpStatus) fullPayload.mp_status = fields.mpStatus;

  const targetUrl = `${url}/rest/v1/orders?order_id=eq.${encodeURIComponent(orderId)}`;
  const res = await fetch(targetUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(fullPayload)
  });

  if (res.ok) return true;

  // Fallback if optional mp_* columns have not been migrated in Supabase yet
  const fallbackPayload: Record<string, unknown> = {
    updated_at: new Date().toISOString()
  };
  if (fields.status) fallbackPayload.status = fields.status;
  if (fields.internalNoteAppend) fallbackPayload.internal_notes = fields.internalNoteAppend;

  const fallbackRes = await fetch(targetUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(fallbackPayload)
  });

  return fallbackRes.ok;
}

export async function createMercadoPagoPreference(
  input: CreatePreferenceInput,
  baseUrl: string
): Promise<{
  ok: true;
  preferenceId: string;
  checkoutUrl: string;
  initPoint: string;
  sandboxInitPoint: string;
  mode: 'sandbox' | 'production';
} | {
  ok: false;
  statusCode: number;
  code: string;
  error: string;
}> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return {
      ok: false,
      statusCode: 503,
      code: 'MP_NOT_CONFIGURED',
      error:
        'Mercado Pago aún no tiene configurado MERCADOPAGO_ACCESS_TOKEN en las variables de entorno del servidor.'
    };
  }

  const orderId = String(input.orderId || '').trim();
  if (!orderId || orderId.length > 64) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_ORDER_ID',
      error: 'El identificador de pedido (orderId) no es válido.'
    };
  }

  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_ITEMS',
      error: 'El carrito debe contener entre 1 y 50 artículos.'
    };
  }

  // Validate items & compute authoritative amount
  let computedSubtotal = 0;
  const sanitizedItems: Array<{ title: string; quantity: number; unitPrice: number }> = [];

  for (const item of input.items) {
    const title = String(item?.title || '').trim().slice(0, 200);
    const quantity = Math.floor(Number(item?.quantity));
    const unitPrice = Number(item?.unitPrice);

    if (!title || !Number.isFinite(quantity) || quantity < 1 || quantity > 999) {
      return {
        ok: false,
        statusCode: 400,
        code: 'INVALID_ITEM_DATA',
        error: 'Uno o más artículos del pedido tienen datos inválidos.'
      };
    }

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return {
        ok: false,
        statusCode: 400,
        code: 'INVALID_ITEM_PRICE',
        error: 'El precio unitario de un artículo no es válido.'
      };
    }

    computedSubtotal += unitPrice * quantity;
    sanitizedItems.push({ title, quantity, unitPrice });
  }

  const discountAmount = Math.max(0, Number(input.discountAmount) || 0);
  const shippingCost = Math.max(0, Number(input.shipping) || 0);
  const netSubtotal = Math.max(0, computedSubtotal - discountAmount);
  const computedTax = Number((netSubtotal * 0.16).toFixed(2));
  const finalTotal = Number((netSubtotal + computedTax + shippingCost).toFixed(2));

  if (!Number.isFinite(finalTotal) || finalTotal <= 0) {
    return {
      ok: false,
      statusCode: 400,
      code: 'ZERO_AMOUNT',
      error:
        'El total del pedido es $0.00 MXN. Configura un precio mayor a $0 en tus productos desde el Panel Admin para cobrar con Mercado Pago.'
    };
  }

  // Build Mercado Pago line items so the sum ALWAYS matches finalTotal exactly
  const summaryDescription = sanitizedItems
    .map((it) => `${it.quantity}x ${it.title}`)
    .join(', ')
    .slice(0, 250);

  const mpItems = [
    {
      id: orderId,
      title: `Pedido LUMESA ${orderId}`,
      description: summaryDescription,
      quantity: 1,
      currency_id: 'MXN',
      unit_price: finalTotal
    }
  ];

  // Map excluded payment types according to admin payment settings
  const accepted = input.acceptedMethods || {};
  const excludedPaymentTypes: Array<{ id: string }> = [];
  if (accepted.creditCard === false) excludedPaymentTypes.push({ id: 'credit_card' });
  if (accepted.debitCard === false) excludedPaymentTypes.push({ id: 'debit_card' });
  if (accepted.ticketOxxo === false) excludedPaymentTypes.push({ id: 'ticket' });
  if (accepted.spei === false) excludedPaymentTypes.push({ id: 'bank_transfer' });

  const cleanBase = baseUrl.replace(/\/+$/, '');
  const isHttps = cleanBase.startsWith('https://');
  const encodedOrderId = encodeURIComponent(orderId);

  const preferencePayload: Record<string, unknown> = {
    items: mpItems,
    external_reference: orderId,
    statement_descriptor: 'LUMESA',
    payer: {
      name: String(input.payer?.name || '').trim().slice(0, 120) || undefined,
      email: String(input.payer?.email || '').trim().slice(0, 150) || undefined,
      phone: input.payer?.phone
        ? { number: String(input.payer.phone).replace(/[^\d+\-\s]/g, '').slice(0, 25) }
        : undefined
    },
    payment_methods:
      excludedPaymentTypes.length > 0
        ? { excluded_payment_types: excludedPaymentTypes }
        : undefined,
    back_urls: {
      success: `${cleanBase}/?mp_return=success&order_id=${encodedOrderId}`,
      pending: `${cleanBase}/?mp_return=pending&order_id=${encodedOrderId}`,
      failure: `${cleanBase}/?mp_return=failure&order_id=${encodedOrderId}`
    },
    ...(isHttps
      ? {
          auto_return: 'approved',
          notification_url: `${cleanBase}/api/mercadopago/webhook?source_news=webhooks`
        }
      : {})
  };

  try {
    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': `lumesa-${orderId}-${Date.now()}`
      },
      body: JSON.stringify(preferencePayload)
    });

    const mpData = (await mpResponse.json().catch(() => ({}))) as Record<string, any>;

    if (!mpResponse.ok || !mpData?.id) {
      const mpMessage =
        typeof mpData?.message === 'string'
          ? mpData.message
          : 'Mercado Pago rechazó la solicitud de preferencia de pago.';
      return {
        ok: false,
        statusCode: 502,
        code: 'MP_API_ERROR',
        error: `Error al conectar con Mercado Pago: ${mpMessage}`
      };
    }

    const tokenMode = detectTokenMode(accessToken) === 'sandbox' ? 'sandbox' : 'production';
    const useSandbox = input.sandboxMode === true || tokenMode === 'sandbox';
    const initPoint = String(mpData.init_point || '');
    const sandboxInitPoint = String(mpData.sandbox_init_point || '');
    const checkoutUrl = useSandbox && sandboxInitPoint ? sandboxInitPoint : initPoint;

    if (!checkoutUrl || !checkoutUrl.startsWith('https://')) {
      return {
        ok: false,
        statusCode: 502,
        code: 'MP_INVALID_REDIRECT',
        error: 'Mercado Pago no devolvió una URL válida de pago.'
      };
    }

    // Store mp_preference_id on the order in Supabase (best effort)
    await patchOrderInSupabase(orderId, {
      mpPreferenceId: String(mpData.id),
      mpStatus: 'preference_created'
    }).catch(() => false);

    return {
      ok: true,
      preferenceId: String(mpData.id),
      checkoutUrl,
      initPoint,
      sandboxInitPoint,
      mode: useSandbox ? 'sandbox' : 'production'
    };
  } catch (err) {
    console.error('Mercado Pago preference error:', err instanceof Error ? err.message : 'unknown');
    return {
      ok: false,
      statusCode: 502,
      code: 'MP_NETWORK_ERROR',
      error: 'No se pudo establecer conexión con los servidores de Mercado Pago. Intenta nuevamente.'
    };
  }
}

export async function verifyAndSyncMercadoPagoPayment(
  rawPaymentId: string,
  expectedOrderId?: string
): Promise<{
  ok: true;
  payment: VerifiedPaymentResult;
} | {
  ok: false;
  statusCode: number;
  error: string;
}> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return {
      ok: false,
      statusCode: 503,
      error: 'MERCADOPAGO_ACCESS_TOKEN no está configurado en el servidor.'
    };
  }

  const paymentId = String(rawPaymentId || '').trim();
  if (!/^\d{1,24}$/.test(paymentId)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El payment_id proporcionado no tiene un formato numérico válido.'
    };
  }

  try {
    const res = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || !data?.id) {
      return {
        ok: false,
        statusCode: 404,
        error: 'No se encontró el pago en Mercado Pago o aún no está disponible.'
      };
    }

    const orderId = String(data.external_reference || expectedOrderId || '').trim();
    if (!orderId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'El pago de Mercado Pago no tiene una referencia de pedido (external_reference).'
      };
    }

    if (expectedOrderId && data.external_reference && data.external_reference !== expectedOrderId) {
      return {
        ok: false,
        statusCode: 403,
        error: 'El pago no corresponde al pedido especificado.'
      };
    }

    const mpStatus = String(data.status || 'pending');
    const mpStatusDetail = String(data.status_detail || '');
    const orderStatus = mapMercadoPagoStatusToOrderStatus(mpStatus);
    const amount = Number(data.transaction_amount || 0);
    const currencyId = String(data.currency_id || 'MXN');
    const paymentMethodId = String(data.payment_method_id || 'mercadopago');

    const syncedToSupabase = await patchOrderInSupabase(orderId, {
      status: orderStatus,
      mpPaymentId: String(data.id),
      mpStatus,
      internalNoteAppend: `Mercado Pago #${data.id} · Estado: ${mpStatus} (${mpStatusDetail || 'verificado'})`
    }).catch(() => false);

    return {
      ok: true,
      payment: {
        paymentId: String(data.id),
        orderId,
        mpStatus,
        mpStatusDetail,
        orderStatus,
        amount,
        currencyId,
        paymentMethodId,
        syncedToSupabase
      }
    };
  } catch (err) {
    console.error('Mercado Pago verify error:', err instanceof Error ? err.message : 'unknown');
    return {
      ok: false,
      statusCode: 502,
      error: 'Error de red al verificar el pago con Mercado Pago.'
    };
  }
}
