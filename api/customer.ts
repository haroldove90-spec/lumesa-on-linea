import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';

const DEFAULT_SUPABASE_URL = 'https://mzxmiwvesflacxxerlxl.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_pvTWBDSQh30B6D-yBxUlnQ_RBEymjgM';
const CUSTOMER_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  rfc: string;
  taxRegime: string;
  cfdiUse: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  createdAt?: string;
}

function getSharedSessionSecret(): string {
  const configured = (
    process.env.CUSTOMER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    ''
  ).trim();
  if (configured.length >= 16) return configured;

  const envMaterial = [
    process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY,
    'lumesa-session-v1'
  ].join('|');

  return crypto.createHash('sha256').update(envMaterial).digest('hex');
}

function getAdminSessionSecret(): string {
  const configured = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (configured.length >= 16) return configured;

  const envMaterial = [
    process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY,
    'lumesa-admin-session-v1'
  ].join('|');

  return crypto.createHash('sha256').update(envMaterial).digest('hex');
}

function getSupabaseServerConfig(): { url: string; key: string } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();
  return { url, key };
}

function buildSupabaseHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json'
  };
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function callSupabaseRpc(
  rpcName: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const primary = getSupabaseServerConfig();
  let response = await fetch(`${primary.url}/rest/v1/rpc/${rpcName}`, {
    method: 'POST',
    headers: buildSupabaseHeaders(primary.key),
    body: JSON.stringify(payload)
  });

  if (
    !response.ok &&
    (primary.url !== DEFAULT_SUPABASE_URL || primary.key !== DEFAULT_SUPABASE_ANON_KEY)
  ) {
    const fallbackRes = await fetch(`${DEFAULT_SUPABASE_URL}/rest/v1/rpc/${rpcName}`, {
      method: 'POST',
      headers: buildSupabaseHeaders(DEFAULT_SUPABASE_ANON_KEY),
      body: JSON.stringify(payload)
    });
    if (fallbackRes.ok) {
      response = fallbackRes;
    }
  }

  return response;
}

function signCustomerToken(customer: CustomerRecord): string {
  const payloadObj = {
    type: 'customer',
    sub: customer.id,
    email: customer.email,
    fullName: customer.fullName,
    exp: Date.now() + CUSTOMER_SESSION_TTL_MS
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSharedSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyCustomerToken(
  authHeader?: string
): { id: string; email: string; fullName: string } | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  if (!match) return null;

  const [payloadB64, providedSig] = match[1].split('.');
  const expectedSig = crypto
    .createHmac('sha256', getSharedSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || parsed.type !== 'customer' || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      id: String(parsed.sub || ''),
      email: String(parsed.email || ''),
      fullName: String(parsed.fullName || '')
    };
  } catch {
    return null;
  }
}

function verifyAdminToken(authHeader?: string): { id: string; role: string } | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  if (!match) return null;

  const [payloadB64, providedSig] = match[1].split('.');
  const expectedSig = crypto
    .createHmac('sha256', getAdminSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    const role = String(parsed.role || '');
    if (role !== 'super_admin' && role !== 'admin_tienda' && role !== 'admin_web') {
      return null;
    }
    return {
      id: String(parsed.sub || ''),
      role
    };
  } catch {
    return null;
  }
}

function mapCustomerRow(row: Record<string, unknown>): CustomerRecord {
  return {
    id: String(row.id || ''),
    fullName: String(row.full_name || ''),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    companyName: String(row.company_name || ''),
    rfc: String(row.rfc || ''),
    taxRegime: String(row.tax_regime || ''),
    cfdiUse: String(row.cfdi_use || ''),
    address: String(row.address || ''),
    city: String(row.city || ''),
    state: String(row.state || ''),
    postalCode: String(row.postal_code || ''),
    createdAt: row.created_at ? String(row.created_at) : undefined
  };
}

function mapOrderRow(item: Record<string, unknown>) {
  let parsedItems: unknown = [];
  if (typeof item.items === 'string') {
    try {
      parsedItems = JSON.parse(item.items);
    } catch {
      parsedItems = [];
    }
  } else if (Array.isArray(item.items)) {
    parsedItems = item.items;
  }

  return {
    orderId: String(item.order_id || item.id || ''),
    customerId: item.customer_id ? String(item.customer_id) : undefined,
    customerName: String(item.customer_name || ''),
    companyName: String(item.company_name || ''),
    rfc: String(item.rfc || ''),
    cfdiUse: item.cfdi_use ? String(item.cfdi_use) : undefined,
    taxRegime: item.tax_regime ? String(item.tax_regime) : undefined,
    email: String(item.email || ''),
    phone: String(item.phone || ''),
    address: String(item.address || ''),
    city: String(item.city || ''),
    state: String(item.state || ''),
    postalCode: String(item.postal_code || ''),
    paymentMethod: String(item.payment_method || ''),
    items: parsedItems,
    subtotal: Number(item.subtotal || 0),
    tax: Number(item.tax || 0),
    shipping: Number(item.shipping || 0),
    discountCoupon: item.discount_coupon ? String(item.discount_coupon) : undefined,
    discountAmount: item.discount_amount ? Number(item.discount_amount) : undefined,
    total: Number(item.total || 0),
    date: item.date
      ? String(item.date)
      : item.created_at
      ? new Date(String(item.created_at)).toLocaleString('es-MX')
      : '',
    status: String(item.status || 'pendiente'),
    trackingNumber: item.tracking_number ? String(item.tracking_number) : undefined,
    invoiceStatus: String(item.invoice_status || 'pendiente'),
    invoicePdfUrl: item.invoice_pdf_url ? String(item.invoice_pdf_url) : undefined,
    invoiceXmlUrl: item.invoice_xml_url ? String(item.invoice_xml_url) : undefined,
    notes: item.notes ? String(item.notes) : undefined,
    mpStatus: item.mp_status ? String(item.mp_status) : undefined
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 140;
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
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
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function handleSqlMissingResponse(res: ServerResponse, errText: string): boolean {
  if (errText.includes('PGRST202') || errText.includes('does not exist') || errText.includes('Could not find the function')) {
    sendJson(res, 503, {
      ok: false,
      code: 'CUSTOMER_SQL_PENDING',
      error: 'Aún falta ejecutar el script SQL del módulo de clientes en Supabase SQL Editor.'
    });
    return true;
  }
  return false;
}

export default async function handler(
  req: IncomingMessage & { method?: string; url?: string; body?: unknown; headers: Record<string, string | string[] | undefined> },
  res: ServerResponse
) {
  try {
    const parsedUrl = new URL(req.url || '/api/customer', 'http://localhost');
    const queryAction = (parsedUrl.searchParams.get('action') || '').trim().toLowerCase();
    const body = req.method === 'POST' || req.method === 'PUT' ? await readJsonBody(req) : {};
    const action = queryAction || String(body.action || '').trim().toLowerCase();
    const rawAuth = req.headers.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;

    // 1. REGISTER
    if (req.method === 'POST' && action === 'register') {
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim();
      const companyName = String(body.companyName || '').trim();

      if (fullName.length < 2 || fullName.length > 120) {
        return sendJson(res, 400, { ok: false, error: 'Ingresa tu nombre completo (mínimo 2 caracteres).' });
      }
      if (!isValidEmail(email)) {
        return sendJson(res, 400, { ok: false, error: 'Ingresa un correo electrónico válido.' });
      }
      if (password.length < 6 || password.length > 128) {
        return sendJson(res, 400, { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' });
      }
      if (phone.length < 8 || phone.length > 30) {
        return sendJson(res, 400, { ok: false, error: 'Ingresa un número de teléfono o WhatsApp válido.' });
      }

      const rpcRes = await callSupabaseRpc('register_customer', {
        p_full_name: fullName,
        p_email: email,
        p_password: password,
        p_phone: phone,
        p_company_name: companyName
      });

      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        if (errText.includes('EMAIL_ALREADY_EXISTS') || errText.includes('23505')) {
          return sendJson(res, 409, {
            ok: false,
            error: 'Ya existe una cuenta registrada con este correo. Inicia sesión para continuar.'
          });
        }
        return sendJson(res, 502, {
          ok: false,
          error: 'No se pudo completar el registro en Supabase. Intenta nuevamente.'
        });
      }

      const rows = (await rpcRes.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) {
        return sendJson(res, 500, { ok: false, error: 'No se pudo crear la cuenta de cliente.' });
      }

      const customer = mapCustomerRow(rows[0]);
      const token = signCustomerToken(customer);
      return sendJson(res, 201, { ok: true, customer, token });
    }

    // 2. LOGIN
    if (req.method === 'POST' && action === 'login') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!isValidEmail(email)) {
        return sendJson(res, 400, { ok: false, error: 'Ingresa un correo electrónico válido.' });
      }
      if (password.length < 4 || password.length > 128) {
        return sendJson(res, 400, { ok: false, error: 'Ingresa tu contraseña.' });
      }

      const rpcRes = await callSupabaseRpc('verify_customer_login', {
        p_email: email,
        p_password: password
      });

      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        return sendJson(res, 502, {
          ok: false,
          error: 'No se pudo validar tu acceso con Supabase. Intenta nuevamente.'
        });
      }

      const rows = (await rpcRes.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) {
        return sendJson(res, 401, {
          ok: false,
          error: 'Correo o contraseña incorrectos. Verifica tus datos.'
        });
      }

      const customer = mapCustomerRow(rows[0]);
      const token = signCustomerToken(customer);
      return sendJson(res, 200, { ok: true, customer, token });
    }

    // 3. GET PROFILE (Authenticated Customer)
    if (req.method === 'GET' && action === 'profile') {
      const session = verifyCustomerToken(authHeader);
      if (!session) {
        return sendJson(res, 401, { ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
      }

      const rpcRes = await callSupabaseRpc('get_customer_profile', {
        p_customer_id: session.id
      });
      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        return sendJson(res, 502, { ok: false, error: 'No se pudo cargar tu perfil.' });
      }

      const rows = (await rpcRes.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) {
        return sendJson(res, 404, { ok: false, error: 'Cuenta de cliente no encontrada.' });
      }

      return sendJson(res, 200, { ok: true, customer: mapCustomerRow(rows[0]) });
    }

    // 4. UPDATE PROFILE (Authenticated Customer)
    if ((req.method === 'POST' || req.method === 'PUT') && action === 'update_profile') {
      const session = verifyCustomerToken(authHeader);
      if (!session) {
        return sendJson(res, 401, { ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
      }

      const fullName = String(body.fullName || '').trim();
      const phone = String(body.phone || '').trim();
      if (fullName.length < 2 || fullName.length > 120) {
        return sendJson(res, 400, { ok: false, error: 'Ingresa un nombre válido.' });
      }

      const rpcRes = await callSupabaseRpc('update_customer_profile', {
        p_customer_id: session.id,
        p_full_name: fullName,
        p_phone: phone.slice(0, 30),
        p_company_name: String(body.companyName || '').trim().slice(0, 140),
        p_rfc: String(body.rfc || '').trim().toUpperCase().slice(0, 20),
        p_tax_regime: String(body.taxRegime || '').trim().slice(0, 140),
        p_cfdi_use: String(body.cfdiUse || '').trim().slice(0, 140),
        p_address: String(body.address || '').trim().slice(0, 240),
        p_city: String(body.city || '').trim().slice(0, 100),
        p_state: String(body.state || '').trim().slice(0, 100),
        p_postal_code: String(body.postalCode || '').trim().slice(0, 15)
      });

      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        return sendJson(res, 502, { ok: false, error: 'No se pudo actualizar tu perfil.' });
      }

      const rows = (await rpcRes.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) {
        return sendJson(res, 404, { ok: false, error: 'No se encontró tu perfil.' });
      }

      return sendJson(res, 200, { ok: true, customer: mapCustomerRow(rows[0]) });
    }

    // 5. CHANGE PASSWORD (Authenticated Customer)
    if (req.method === 'POST' && action === 'change_password') {
      const session = verifyCustomerToken(authHeader);
      if (!session) {
        return sendJson(res, 401, { ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
      }

      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (currentPassword.length < 4 || newPassword.length < 6 || newPassword.length > 128) {
        return sendJson(res, 400, {
          ok: false,
          error: 'La nueva contraseña debe tener al menos 6 caracteres.'
        });
      }

      const rpcRes = await callSupabaseRpc('change_customer_password', {
        p_customer_id: session.id,
        p_current_password: currentPassword,
        p_new_password: newPassword
      });

      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        return sendJson(res, 502, { ok: false, error: 'No se pudo cambiar la contraseña.' });
      }

      const changed = await rpcRes.json();
      if (changed !== true) {
        return sendJson(res, 401, { ok: false, error: 'La contraseña actual es incorrecta.' });
      }

      return sendJson(res, 200, { ok: true, message: 'Contraseña actualizada correctamente.' });
    }

    // 6. GET OWN ORDERS (Authenticated Customer — strictly scoped to token identity)
    if (req.method === 'GET' && action === 'orders') {
      const session = verifyCustomerToken(authHeader);
      if (!session) {
        return sendJson(res, 401, { ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
      }

      const rpcRes = await callSupabaseRpc('get_customer_orders', {
        p_customer_id: session.id,
        p_email: session.email
      });

      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        return sendJson(res, 502, { ok: false, error: 'No se pudo consultar tu historial de pedidos.' });
      }

      const rows = (await rpcRes.json()) as Array<Record<string, unknown>>;
      const orders = Array.isArray(rows) ? rows.map(mapOrderRow) : [];
      return sendJson(res, 200, { ok: true, orders });
    }

    // 7. ADMIN LIST REGISTERED CUSTOMERS (Authenticated Admin ONLY)
    if (req.method === 'GET' && action === 'admin_list') {
      const admin = verifyAdminToken(authHeader);
      if (!admin || (admin.role !== 'super_admin' && admin.role !== 'admin_tienda')) {
        return sendJson(res, 403, {
          ok: false,
          error: 'Se requiere sesión administrativa autorizada para ver clientes registrados.'
        });
      }

      const rpcRes = await callSupabaseRpc('list_customers_admin', {});
      if (!rpcRes.ok) {
        const errText = await rpcRes.text().catch(() => '');
        if (handleSqlMissingResponse(res, errText)) return;
        return sendJson(res, 502, { ok: false, error: 'No se pudo cargar el directorio de clientes.' });
      }

      const rows = (await rpcRes.json()) as Array<Record<string, unknown>>;
      const customers = Array.isArray(rows)
        ? rows.map((row) => ({
            ...mapCustomerRow(row),
            ordersCount: Number(row.orders_count || 0),
            totalSpent: Number(row.total_spent || 0),
            lastOrderDate: row.last_order_date ? String(row.last_order_date) : undefined
          }))
        : [];

      return sendJson(res, 200, { ok: true, customers });
    }

    return sendJson(res, 400, { ok: false, error: 'Acción no válida.' });
  } catch {
    return sendJson(res, 500, {
      ok: false,
      error: 'Error interno en el servicio de clientes.'
    });
  }
}
