import crypto from 'node:crypto';
import type { BillingConfig, BillingMode, BillingProvider, CfdiInvoiceRecord } from '../src/types/index.js';

const DEFAULT_SUPABASE_URL = 'https://mzxmiwvesflacxxerlxl.supabase.co';
const FACTURAPI_BASE_URL = 'https://www.facturapi.io/v2';
const FACTURAMA_SANDBOX_URL = 'https://apisandbox.facturama.mx';
const FACTURAMA_PROD_URL = 'https://api.facturama.mx';

const DEFAULT_BILLING_CONFIG: BillingConfig = {
  provider: 'facturapi',
  mode: 'sandbox',
  emitterRfc: '',
  emitterName: 'LUMESA',
  emitterTaxRegime: '601',
  emitterPostalCode: '78000',
  series: 'F',
  defaultProductKey: '43212100',
  defaultUnitKey: 'H87',
  defaultUnitName: 'Pieza',
  defaultPaymentMethod: 'PUE',
  defaultPaymentForm: '03',
  autoEmailOnStamp: true,
  accountantEmail: ''
};

export interface BillingServiceResult<T = Record<string, unknown>> {
  ok: boolean;
  statusCode: number;
  data?: T;
  error?: string;
  code?: string;
}

export interface PacCredentialsStatus {
  facturapiConfigured: boolean;
  facturapiKeyMode: BillingMode | null;
  facturapiMasked: string | null;
  facturamaConfigured: boolean;
  facturamaMasked: string | null;
  serviceRoleConfigured: boolean;
  activeProviderReady: boolean;
}

function getSupabaseAdminConfig(): { url: string; key: string; hasServiceRole: boolean } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    url,
    key: serviceKey,
    hasServiceRole: serviceKey.length > 16
  };
}

function buildSupabaseHeaders(key: string, prefer?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json'
  };
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  if (prefer) {
    headers.Prefer = prefer;
  }
  return headers;
}

function getFacturapiKey(): string {
  return (process.env.FACTURAPI_API_KEY || '').trim();
}

function getFacturamaCreds(): { user: string; password: string } {
  return {
    user: (process.env.FACTURAMA_USER || '').trim(),
    password: (process.env.FACTURAMA_PASSWORD || '').trim()
  };
}

export function getPacCredentialsStatus(config: BillingConfig): PacCredentialsStatus {
  const facturapiKey = getFacturapiKey();
  const facturapiConfigured = facturapiKey.length >= 12;
  const facturapiKeyMode: BillingMode | null = !facturapiConfigured
    ? null
    : facturapiKey.startsWith('sk_live_')
      ? 'production'
      : 'sandbox';
  const facturapiMasked = facturapiConfigured
    ? `${facturapiKey.slice(0, 8)}••••••••${facturapiKey.slice(-4)}`
    : null;

  const { user, password } = getFacturamaCreds();
  const facturamaConfigured = user.length >= 2 && password.length >= 4;
  const facturamaMasked = facturamaConfigured
    ? `${user.slice(0, 3)}••••`
    : null;

  const { hasServiceRole } = getSupabaseAdminConfig();

  const activeProviderReady =
    config.provider === 'facturapi'
      ? facturapiConfigured
      : config.provider === 'facturama'
        ? facturamaConfigured
        : true;

  return {
    facturapiConfigured,
    facturapiKeyMode,
    facturapiMasked,
    facturamaConfigured,
    facturamaMasked,
    serviceRoleConfigured: hasServiceRole,
    activeProviderReady
  };
}

function extractSatCode(value: string | undefined, fallback: string, length: number): string {
  const cleaned = String(value || '').trim().toUpperCase();
  const match = cleaned.match(new RegExp(`^([A-Z0-9]{${length}})`));
  return match ? match[1] : fallback;
}

function mapPaymentForm(paymentMethod: string | undefined, fallback: string): string {
  const normalized = String(paymentMethod || '').toLowerCase().trim();
  if (normalized === 'contra_entrega' || normalized === 'efectivo') return '01';
  if (normalized === 'spei' || normalized === 'transferencia') return '03';
  if (normalized === 'tarjeta' || normalized === 'mercadopago' || normalized === 'paypal') return '04';
  if (normalized === 'credito-empresarial') return '99';
  return extractSatCode(fallback, '03', 2);
}

function isValidRfc(rfc: string): boolean {
  return /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/i.test(rfc.trim());
}

function isValidPostalCode(cp: string): boolean {
  return /^\d{5}$/.test(cp.trim());
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function mapDbConfigRow(row: Record<string, any> | null | undefined): BillingConfig {
  const envProvider = (process.env.BILLING_PAC_PROVIDER || '').trim().toLowerCase();
  const envMode = (process.env.BILLING_PAC_MODE || '').trim().toLowerCase();

  const defaultProvider: BillingProvider =
    envProvider === 'facturama' || envProvider === 'manual' || envProvider === 'facturapi'
      ? envProvider
      : DEFAULT_BILLING_CONFIG.provider;
  const defaultMode: BillingMode =
    envMode === 'production' || envMode === 'sandbox' ? envMode : DEFAULT_BILLING_CONFIG.mode;

  if (!row) {
    return {
      ...DEFAULT_BILLING_CONFIG,
      provider: defaultProvider,
      mode: defaultMode
    };
  }

  return {
    provider:
      row.provider === 'facturama' || row.provider === 'manual' || row.provider === 'facturapi'
        ? row.provider
        : defaultProvider,
    mode: row.mode === 'production' || row.mode === 'sandbox' ? row.mode : defaultMode,
    emitterRfc: String(row.emitter_rfc || ''),
    emitterName: String(row.emitter_name || 'LUMESA'),
    emitterTaxRegime: String(row.emitter_tax_regime || '601'),
    emitterPostalCode: String(row.emitter_postal_code || '78000'),
    series: String(row.series || 'F'),
    defaultProductKey: String(row.default_product_key || '43212100'),
    defaultUnitKey: String(row.default_unit_key || 'H87'),
    defaultUnitName: String(row.default_unit_name || 'Pieza'),
    defaultPaymentMethod: row.default_payment_method === 'PPD' ? 'PPD' : 'PUE',
    defaultPaymentForm: String(row.default_payment_form || '03'),
    autoEmailOnStamp: row.auto_email_on_stamp !== false,
    accountantEmail: String(row.accountant_email || ''),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined
  };
}

function mapDbInvoiceRow(row: Record<string, any>): CfdiInvoiceRecord {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    provider: (row.provider || 'facturapi') as BillingProvider,
    mode: (row.mode || 'sandbox') as BillingMode,
    pacInvoiceId: String(row.pac_invoice_id || ''),
    uuid: String(row.uuid || ''),
    series: row.series ? String(row.series) : undefined,
    folioNumber: row.folio_number ? String(row.folio_number) : undefined,
    status: (row.status || 'timbrada') as CfdiInvoiceRecord['status'],
    customerRfc: String(row.customer_rfc || ''),
    customerName: String(row.customer_name || ''),
    customerTaxRegime: String(row.customer_tax_regime || '601'),
    customerPostalCode: String(row.customer_postal_code || '78000'),
    cfdiUse: String(row.cfdi_use || 'G03'),
    recipientEmail: String(row.recipient_email || ''),
    paymentForm: String(row.payment_form || '03'),
    paymentMethod: String(row.payment_method || 'PUE'),
    subtotal: Number(row.subtotal || 0),
    tax: Number(row.tax || 0),
    total: Number(row.total || 0),
    pdfUrl: row.pdf_url ? String(row.pdf_url) : undefined,
    xmlUrl: row.xml_url ? String(row.xml_url) : undefined,
    sentToEmail: row.sent_to_email ? String(row.sent_to_email) : undefined,
    sentAt: row.sent_at ? String(row.sent_at) : undefined,
    cancellationMotive: row.cancellation_motive ? String(row.cancellation_motive) : undefined,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : undefined,
    createdAt: String(row.created_at || new Date().toISOString())
  };
}

async function fetchBillingConfigFromDb(): Promise<{ config: BillingConfig; sqlPending: boolean }> {
  const sb = getSupabaseAdminConfig();
  if (!sb.hasServiceRole) {
    return { config: mapDbConfigRow(null), sqlPending: false };
  }

  try {
    const res = await fetch(`${sb.url}/rest/v1/billing_config?id=eq.default&select=*`, {
      method: 'GET',
      headers: buildSupabaseHeaders(sb.key)
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const missingTable =
        res.status === 404 ||
        text.includes('PGRST205') ||
        text.includes('42P01') ||
        text.includes('billing_config');
      return { config: mapDbConfigRow(null), sqlPending: missingTable };
    }

    const rows = (await res.json()) as Record<string, any>[];
    return { config: mapDbConfigRow(rows?.[0]), sqlPending: false };
  } catch {
    return { config: mapDbConfigRow(null), sqlPending: false };
  }
}

export async function getBillingStatusAndConfig(): Promise<
  BillingServiceResult<{
    config: BillingConfig;
    credentials: PacCredentialsStatus;
    sqlPending: boolean;
  }>
> {
  const { config, sqlPending } = await fetchBillingConfigFromDb();
  const credentials = getPacCredentialsStatus(config);

  return {
    ok: true,
    statusCode: 200,
    data: {
      config,
      credentials,
      sqlPending
    }
  };
}

export async function saveBillingConfig(
  input: Partial<BillingConfig>
): Promise<BillingServiceResult<{ config: BillingConfig; credentials: PacCredentialsStatus }>> {
  const sb = getSupabaseAdminConfig();
  if (!sb.hasServiceRole) {
    return {
      ok: false,
      statusCode: 503,
      code: 'SERVICE_ROLE_MISSING',
      error:
        'Falta configurar la variable de entorno SUPABASE_SERVICE_ROLE_KEY en el servidor (Vercel / Hostinger) para guardar la configuración fiscal.'
    };
  }

  const provider: BillingProvider =
    input.provider === 'facturama' || input.provider === 'manual' || input.provider === 'facturapi'
      ? input.provider
      : 'facturapi';
  const mode: BillingMode = input.mode === 'production' ? 'production' : 'sandbox';
  const emitterRfc = String(input.emitterRfc || '').trim().toUpperCase().slice(0, 13);
  const emitterName = String(input.emitterName || 'LUMESA').trim().slice(0, 200);
  const emitterTaxRegime = extractSatCode(input.emitterTaxRegime, '601', 3);
  const emitterPostalCode = String(input.emitterPostalCode || '78000').replace(/\D/g, '').slice(0, 5);
  const series = String(input.series || 'F').replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, 12) || 'F';
  const defaultProductKey = String(input.defaultProductKey || '43212100').replace(/\D/g, '').slice(0, 8) || '43212100';
  const defaultUnitKey = String(input.defaultUnitKey || 'H87').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'H87';
  const defaultUnitName = String(input.defaultUnitName || 'Pieza').trim().slice(0, 40) || 'Pieza';
  const defaultPaymentMethod = input.defaultPaymentMethod === 'PPD' ? 'PPD' : 'PUE';
  const defaultPaymentForm = extractSatCode(input.defaultPaymentForm, '03', 2);
  const autoEmailOnStamp = Boolean(input.autoEmailOnStamp);
  const accountantEmail = String(input.accountantEmail || '').trim().slice(0, 150);

  if (emitterRfc && !isValidRfc(emitterRfc)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El RFC del emisor no tiene un formato válido (12 caracteres para Persona Moral o 13 para Persona Física).'
    };
  }
  if (emitterPostalCode && !isValidPostalCode(emitterPostalCode)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El Código Postal fiscal de expedición debe contener exactamente 5 dígitos.'
    };
  }
  if (accountantEmail && !isValidEmail(accountantEmail)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El correo de copia para contabilidad no tiene un formato válido.'
    };
  }

  const row = {
    id: 'default',
    provider,
    mode,
    emitter_rfc: emitterRfc,
    emitter_name: emitterName,
    emitter_tax_regime: emitterTaxRegime,
    emitter_postal_code: emitterPostalCode || '78000',
    series,
    default_product_key: defaultProductKey,
    default_unit_key: defaultUnitKey,
    default_unit_name: defaultUnitName,
    default_payment_method: defaultPaymentMethod,
    default_payment_form: defaultPaymentForm,
    auto_email_on_stamp: autoEmailOnStamp,
    accountant_email: accountantEmail,
    updated_at: new Date().toISOString()
  };

  try {
    const res = await fetch(`${sb.url}/rest/v1/billing_config?on_conflict=id`, {
      method: 'POST',
      headers: buildSupabaseHeaders(sb.key, 'resolution=merge-duplicates,return=representation'),
      body: JSON.stringify(row)
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (errText.includes('PGRST205') || errText.includes('42P01') || errText.includes('billing_config')) {
        return {
          ok: false,
          statusCode: 503,
          code: 'BILLING_SQL_PENDING',
          error:
            'Aún falta ejecutar el script SQL actualizado en Supabase (tablas billing_config y cfdi_invoices).'
        };
      }
      return {
        ok: false,
        statusCode: 502,
        error: 'No se pudo guardar la configuración fiscal en Supabase.'
      };
    }

    const savedRows = (await res.json()) as Record<string, any>[];
    const savedConfig = mapDbConfigRow(savedRows?.[0] || row);
    return {
      ok: true,
      statusCode: 200,
      data: {
        config: savedConfig,
        credentials: getPacCredentialsStatus(savedConfig)
      }
    };
  } catch {
    return {
      ok: false,
      statusCode: 502,
      error: 'Error de red al guardar la configuración fiscal.'
    };
  }
}

export async function listCfdiInvoices(): Promise<
  BillingServiceResult<{ invoices: CfdiInvoiceRecord[]; sqlPending: boolean }>
> {
  const sb = getSupabaseAdminConfig();
  if (!sb.hasServiceRole) {
    return {
      ok: true,
      statusCode: 200,
      data: { invoices: [], sqlPending: false }
    };
  }

  try {
    const res = await fetch(
      `${sb.url}/rest/v1/cfdi_invoices?select=*&order=created_at.desc&limit=200`,
      {
        method: 'GET',
        headers: buildSupabaseHeaders(sb.key)
      }
    );

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const sqlPending =
        res.status === 404 ||
        text.includes('PGRST205') ||
        text.includes('42P01') ||
        text.includes('cfdi_invoices');
      return {
        ok: true,
        statusCode: 200,
        data: { invoices: [], sqlPending }
      };
    }

    const rows = (await res.json()) as Record<string, any>[];
    return {
      ok: true,
      statusCode: 200,
      data: {
        invoices: Array.isArray(rows) ? rows.map(mapDbInvoiceRow) : [],
        sqlPending: false
      }
    };
  } catch {
    return {
      ok: false,
      statusCode: 502,
      error: 'No se pudo consultar el historial de facturas CFDI.'
    };
  }
}

export async function testPacConnection(override?: {
  provider?: BillingProvider;
  mode?: BillingMode;
}): Promise<BillingServiceResult<{ provider: BillingProvider; mode: BillingMode; message: string }>> {
  const { config } = await fetchBillingConfigFromDb();
  const provider: BillingProvider = override?.provider || config.provider;
  const mode: BillingMode = override?.mode || config.mode;

  if (provider === 'manual') {
    return {
      ok: true,
      statusCode: 200,
      data: {
        provider,
        mode,
        message: 'Modo manual activo: podrás adjuntar tus enlaces PDF y XML emitidos desde el portal del SAT o tu contabilidad.'
      }
    };
  }

  if (provider === 'facturapi') {
    const apiKey = getFacturapiKey();
    if (!apiKey) {
      return {
        ok: false,
        statusCode: 400,
        code: 'PAC_KEY_MISSING',
        error:
          'Aún no se detecta la variable FACTURAPI_API_KEY en el servidor (Vercel / Hostinger). Agrégala y reinicia el despliegue.'
      };
    }

    try {
      const auth = Buffer.from(`${apiKey}:`).toString('base64');
      const res = await fetch(`${FACTURAPI_BASE_URL}/invoices?limit=1`, {
        method: 'GET',
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: 'application/json'
        }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        return {
          ok: false,
          statusCode: 400,
          error:
            body?.message ||
            `Facturapi rechazó la conexión (HTTP ${res.status}). Verifica que tu FACTURAPI_API_KEY sea correcta y esté vigente.`
        };
      }

      const detectedMode: BillingMode = apiKey.startsWith('sk_live_') ? 'production' : 'sandbox';
      return {
        ok: true,
        statusCode: 200,
        data: {
          provider: 'facturapi',
          mode: detectedMode,
          message:
            detectedMode === 'production'
              ? 'Conexión exitosa con Facturapi en modo PRODUCCIÓN (timbrado real ante el SAT).'
              : 'Conexión exitosa con Facturapi en modo PRUEBAS / SANDBOX (sin validez fiscal).'
        }
      };
    } catch {
      return {
        ok: false,
        statusCode: 502,
        error: 'No se pudo establecer comunicación con los servidores de Facturapi.'
      };
    }
  }

  // Facturama
  const { user, password } = getFacturamaCreds();
  if (!user || !password) {
    return {
      ok: false,
      statusCode: 400,
      code: 'PAC_KEY_MISSING',
      error:
        'Aún no se detectan FACTURAMA_USER y FACTURAMA_PASSWORD en el servidor (Vercel / Hostinger).'
    };
  }

  const baseUrl = mode === 'production' ? FACTURAMA_PROD_URL : FACTURAMA_SANDBOX_URL;
  try {
    const auth = Buffer.from(`${user}:${password}`).toString('base64');
    const res = await fetch(`${baseUrl}/BranchOffice`, {
      method: 'GET',
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: 'application/json'
      }
    });

    if (!res.ok) {
      return {
        ok: false,
        statusCode: 400,
        error: `Facturama rechazó las credenciales en modo ${mode === 'production' ? 'Producción' : 'Sandbox'} (HTTP ${res.status}).`
      };
    }

    return {
      ok: true,
      statusCode: 200,
      data: {
        provider: 'facturama',
        mode,
        message:
          mode === 'production'
            ? 'Conexión exitosa con Facturama en modo PRODUCCIÓN (timbrado real ante el SAT).'
            : 'Conexión exitosa con Facturama en modo PRUEBAS / SANDBOX.'
      }
    };
  } catch {
    return {
      ok: false,
      statusCode: 502,
      error: 'No se pudo establecer comunicación con los servidores de Facturama.'
    };
  }
}

export interface StampInvoiceInput {
  orderId: string;
  customerRfc: string;
  customerName: string;
  customerTaxRegime: string;
  customerPostalCode: string;
  cfdiUse: string;
  recipientEmail: string;
  paymentForm?: string;
  paymentMethod?: 'PUE' | 'PPD';
  series?: string;
  sendEmailAfterStamp?: boolean;
  items?: Array<{
    description: string;
    productCode?: string;
    satProductKey?: string;
    satUnitKey?: string;
    satUnitName?: string;
    quantity: number;
    unitPrice: number;
  }>;
  shipping?: number;
  discountAmount?: number;
}

async function fetchOrderFromDb(orderId: string): Promise<Record<string, any> | null> {
  const sb = getSupabaseAdminConfig();
  if (!sb.hasServiceRole) return null;

  try {
    const res = await fetch(
      `${sb.url}/rest/v1/orders?order_id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
      {
        method: 'GET',
        headers: buildSupabaseHeaders(sb.key)
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, any>[];
    return rows?.[0] || null;
  } catch {
    return null;
  }
}

export async function stampOrderCfdi(
  input: StampInvoiceInput
): Promise<BillingServiceResult<{ invoice: CfdiInvoiceRecord; emailSent: boolean; emailError?: string }>> {
  const { config } = await fetchBillingConfigFromDb();

  if (config.provider === 'manual') {
    return {
      ok: false,
      statusCode: 400,
      error:
        'El módulo está en modo Manual. Cambia el proveedor a Facturapi o Facturama en Configuración PAC para timbrar automáticamente.'
    };
  }

  const orderId = String(input.orderId || '').trim();
  if (!orderId) {
    return { ok: false, statusCode: 400, error: 'Falta el folio del pedido a facturar.' };
  }

  const customerRfc = String(input.customerRfc || '').trim().toUpperCase();
  const customerName = String(input.customerName || '').trim();
  const customerTaxRegime = extractSatCode(input.customerTaxRegime, '', 3);
  const customerPostalCode = String(input.customerPostalCode || '').replace(/\D/g, '').slice(0, 5);
  const cfdiUse = extractSatCode(input.cfdiUse, 'G03', 3);
  const recipientEmail = String(input.recipientEmail || '').trim();

  if (!isValidRfc(customerRfc)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El RFC del cliente receptor no es válido (12 caracteres Moral o 13 Física).'
    };
  }
  if (customerName.length < 2) {
    return {
      ok: false,
      statusCode: 400,
      error: 'La Razón Social o Nombre del receptor es obligatoria (exacta como aparece en su Constancia del SAT).'
    };
  }
  if (!/^\d{3}$/.test(customerTaxRegime)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Selecciona un Régimen Fiscal válido de 3 dígitos para el cliente (ej. 601, 612, 626).'
    };
  }
  if (!isValidPostalCode(customerPostalCode)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El Código Postal fiscal del cliente debe tener 5 dígitos (requisito obligatorio CFDI 4.0).'
    };
  }
  if (!isValidEmail(recipientEmail)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Ingresa un correo electrónico válido para enviar la factura.'
    };
  }

  // Load items from payload or directly from Supabase order
  const dbOrder = await fetchOrderFromDb(orderId);
  let normalizedItems: Array<{
    description: string;
    sku: string;
    satProductKey: string;
    satUnitKey: string;
    satUnitName: string;
    quantity: number;
    unitPrice: number;
  }> = [];

  if (Array.isArray(input.items) && input.items.length > 0) {
    normalizedItems = input.items
      .filter((it) => Number(it.quantity) > 0 && Number(it.unitPrice) > 0)
      .map((it) => ({
        description: String(it.description || 'Equipo / Servicio de Impresión').trim().slice(0, 250),
        sku: String(it.productCode || '').trim().slice(0, 40),
        satProductKey: String(it.satProductKey || config.defaultProductKey || '43212100').replace(/\D/g, '').slice(0, 8) || '43212100',
        satUnitKey: String(it.satUnitKey || config.defaultUnitKey || 'H87').trim().toUpperCase().slice(0, 6) || 'H87',
        satUnitName: String(it.satUnitName || config.defaultUnitName || 'Pieza').trim().slice(0, 40) || 'Pieza',
        quantity: Number(it.quantity),
        unitPrice: roundMoney(Number(it.unitPrice))
      }));
  } else if (dbOrder && Array.isArray(dbOrder.items)) {
    normalizedItems = dbOrder.items
      .map((item: any) => {
        const unitPrice =
          item.acquisitionType === 'renta' && item.product?.rentalPriceMonthly
            ? Number(item.product.rentalPriceMonthly)
            : Number(item.product?.price || 0);
        return {
          description: String(
            `${item.product?.name || 'Equipo Kyocera'}${item.acquisitionType === 'renta' ? ' (Renta Mensual)' : ''}`
          ).slice(0, 250),
          sku: String(item.product?.code || '').slice(0, 40),
          satProductKey: config.defaultProductKey || '43212100',
          satUnitKey: config.defaultUnitKey || 'H87',
          satUnitName: config.defaultUnitName || 'Pieza',
          quantity: Number(item.quantity || 1),
          unitPrice: roundMoney(unitPrice)
        };
      })
      .filter((it: any) => it.quantity > 0 && it.unitPrice > 0);
  }

  const shippingAmount = roundMoney(Number(input.shipping ?? dbOrder?.shipping ?? 0));
  if (shippingAmount > 0) {
    normalizedItems.push({
      description: 'Servicio de envío y entrega logística',
      sku: 'ENVIO',
      satProductKey: '78102200',
      satUnitKey: 'E48',
      satUnitName: 'Servicio',
      quantity: 1,
      unitPrice: shippingAmount
    });
  }

  if (normalizedItems.length === 0) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El pedido no tiene conceptos con importe mayor a $0.00 MXN para timbrar.'
    };
  }

  const paymentForm = extractSatCode(
    input.paymentForm || mapPaymentForm(dbOrder?.payment_method, config.defaultPaymentForm),
    config.defaultPaymentForm || '03',
    2
  );
  const paymentMethod: 'PUE' | 'PPD' =
    input.paymentMethod === 'PPD'
      ? 'PPD'
      : paymentForm === '99'
        ? 'PPD'
        : config.defaultPaymentMethod || 'PUE';
  const series = String(input.series || config.series || 'F').replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, 12) || 'F';

  const discountTotal = roundMoney(Number(input.discountAmount ?? dbOrder?.discount_amount ?? 0));
  const rawSubtotal = roundMoney(
    normalizedItems.reduce((sum, it) => sum + roundMoney(it.unitPrice * it.quantity), 0)
  );
  const effectiveSubtotal = roundMoney(Math.max(0.01, rawSubtotal - discountTotal));
  const effectiveTax = roundMoney(effectiveSubtotal * 0.16);
  const effectiveTotal = roundMoney(effectiveSubtotal + effectiveTax);

  let pacInvoiceId = '';
  let cfdiUuid = '';
  let folioNumber = '';
  let stampedSeries = series;
  let effectiveMode: BillingMode = config.mode;
  let rawPacResponse: Record<string, any> = {};

  if (config.provider === 'facturapi') {
    const apiKey = getFacturapiKey();
    if (!apiKey) {
      return {
        ok: false,
        statusCode: 400,
        code: 'PAC_KEY_MISSING',
        error:
          'Falta configurar FACTURAPI_API_KEY en las variables de entorno del servidor (Vercel / Hostinger) antes de timbrar.'
      };
    }

    effectiveMode = apiKey.startsWith('sk_live_') ? 'production' : 'sandbox';
    const auth = Buffer.from(`${apiKey}:`).toString('base64');

    // Distribute optional order discount proportionally across first eligible line item
    const facturapiItems = normalizedItems.map((it, idx) => ({
      quantity: it.quantity,
      discount: idx === 0 && discountTotal > 0 ? Math.min(discountTotal, roundMoney(it.unitPrice * it.quantity) - 0.01) : 0,
      product: {
        description: it.description,
        product_key: it.satProductKey,
        unit_key: it.satUnitKey,
        unit_name: it.satUnitName,
        price: it.unitPrice,
        tax_included: false,
        taxability: '02',
        taxes: [{ type: 'IVA', rate: 0.16 }],
        ...(it.sku ? { sku: it.sku } : {})
      }
    }));

    const facturapiBody = {
      type: 'I',
      customer: {
        legal_name: customerName,
        tax_id: customerRfc,
        tax_system: customerTaxRegime,
        email: recipientEmail,
        address: {
          zip: customerPostalCode
        }
      },
      items: facturapiItems,
      payment_form: paymentForm,
      payment_method: paymentMethod,
      use: cfdiUse,
      series,
      external_id: orderId
    };

    try {
      const res = await fetch(`${FACTURAPI_BASE_URL}/invoices`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(facturapiBody)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          statusCode: 400,
          error:
            data?.message ||
            `Facturapi devolvió error al timbrar (HTTP ${res.status}). Verifica los datos fiscales del emisor y receptor.`
        };
      }

      pacInvoiceId = String(data.id || '');
      cfdiUuid = String(data.uuid || '');
      folioNumber = data.folio_number !== undefined ? String(data.folio_number) : '';
      stampedSeries = String(data.series || series);
      rawPacResponse = data;
    } catch {
      return {
        ok: false,
        statusCode: 502,
        error: 'Error de red al conectar con Facturapi para timbrar la factura.'
      };
    }
  } else if (config.provider === 'facturama') {
    const { user, password } = getFacturamaCreds();
    if (!user || !password) {
      return {
        ok: false,
        statusCode: 400,
        code: 'PAC_KEY_MISSING',
        error:
          'Faltan FACTURAMA_USER y FACTURAMA_PASSWORD en las variables de entorno del servidor (Vercel / Hostinger).'
      };
    }

    const baseUrl = config.mode === 'production' ? FACTURAMA_PROD_URL : FACTURAMA_SANDBOX_URL;
    const auth = Buffer.from(`${user}:${password}`).toString('base64');

    const facturamaItems = normalizedItems.map((it, idx) => {
      const lineSubtotal = roundMoney(it.unitPrice * it.quantity);
      const lineDiscount =
        idx === 0 && discountTotal > 0 ? Math.min(discountTotal, lineSubtotal - 0.01) : 0;
      const taxBase = roundMoney(lineSubtotal - lineDiscount);
      const lineTax = roundMoney(taxBase * 0.16);
      const lineTotal = roundMoney(taxBase + lineTax);

      return {
        ProductCode: it.satProductKey,
        IdentificationNumber: it.sku || `ITEM-${idx + 1}`,
        Description: it.description,
        Unit: it.satUnitName,
        UnitCode: it.satUnitKey,
        UnitPrice: it.unitPrice,
        Quantity: it.quantity,
        Subtotal: lineSubtotal,
        Discount: lineDiscount,
        TaxObject: '02',
        Taxes: [
          {
            Total: lineTax,
            Name: 'IVA',
            Base: taxBase,
            Rate: 0.16,
            IsRetention: false
          }
        ],
        Total: lineTotal
      };
    });

    const facturamaBody = {
      CfdiType: 'I',
      Serie: series,
      Currency: 'MXN',
      ExpeditionPlace: config.emitterPostalCode || '78000',
      PaymentForm: paymentForm,
      PaymentMethod: paymentMethod,
      Receiver: {
        Rfc: customerRfc,
        Name: customerName,
        CfdiUse: cfdiUse,
        FiscalRegime: customerTaxRegime,
        TaxZipCode: customerPostalCode
      },
      Items: facturamaItems
    };

    try {
      const res = await fetch(`${baseUrl}/3/cfdis`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(facturamaBody)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const modelErrors = data?.ModelState
          ? Object.values(data.ModelState).flat().join(' · ')
          : '';
        return {
          ok: false,
          statusCode: 400,
          error:
            modelErrors ||
            data?.Message ||
            `Facturama devolvió error al timbrar (HTTP ${res.status}). Verifica tus sellos CSD y datos fiscales.`
        };
      }

      pacInvoiceId = String(data.Id || '');
      cfdiUuid = String(data?.Complement?.TaxStamp?.Uuid || data.Uuid || '');
      folioNumber = String(data.Folio || '');
      stampedSeries = String(data.Serie || series);
      rawPacResponse = data;
    } catch {
      return {
        ok: false,
        statusCode: 502,
        error: 'Error de red al conectar con Facturama para timbrar la factura.'
      };
    }
  }

  const invoiceId = `cfdi_${crypto.randomBytes(6).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const proxyPdfUrl = `/api/billing?action=download&invoiceId=${encodeURIComponent(invoiceId)}&format=pdf`;
  const proxyXmlUrl = `/api/billing?action=download&invoiceId=${encodeURIComponent(invoiceId)}&format=xml`;

  const invoiceRecord: CfdiInvoiceRecord = {
    id: invoiceId,
    orderId,
    provider: config.provider,
    mode: effectiveMode,
    pacInvoiceId,
    uuid: cfdiUuid,
    series: stampedSeries,
    folioNumber,
    status: 'timbrada',
    customerRfc,
    customerName,
    customerTaxRegime,
    customerPostalCode,
    cfdiUse,
    recipientEmail,
    paymentForm,
    paymentMethod,
    subtotal: effectiveSubtotal,
    tax: effectiveTax,
    total: effectiveTotal,
    pdfUrl: proxyPdfUrl,
    xmlUrl: proxyXmlUrl,
    createdAt: nowIso
  };

  // Persist to cfdi_invoices and sync public.orders
  const sb = getSupabaseAdminConfig();
  if (sb.hasServiceRole) {
    await fetch(`${sb.url}/rest/v1/cfdi_invoices`, {
      method: 'POST',
      headers: buildSupabaseHeaders(sb.key),
      body: JSON.stringify({
        id: invoiceRecord.id,
        order_id: invoiceRecord.orderId,
        provider: invoiceRecord.provider,
        mode: invoiceRecord.mode,
        pac_invoice_id: invoiceRecord.pacInvoiceId,
        uuid: invoiceRecord.uuid,
        series: invoiceRecord.series || null,
        folio_number: invoiceRecord.folioNumber || null,
        status: invoiceRecord.status,
        customer_rfc: invoiceRecord.customerRfc,
        customer_name: invoiceRecord.customerName,
        customer_tax_regime: invoiceRecord.customerTaxRegime,
        customer_postal_code: invoiceRecord.customerPostalCode,
        cfdi_use: invoiceRecord.cfdiUse,
        recipient_email: invoiceRecord.recipientEmail,
        payment_form: invoiceRecord.paymentForm,
        payment_method: invoiceRecord.paymentMethod,
        subtotal: invoiceRecord.subtotal,
        tax: invoiceRecord.tax,
        total: invoiceRecord.total,
        pdf_url: invoiceRecord.pdfUrl,
        xml_url: invoiceRecord.xmlUrl,
        raw_response: rawPacResponse,
        created_at: nowIso,
        updated_at: nowIso
      })
    }).catch(() => {});

    await fetch(`${sb.url}/rest/v1/orders?order_id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(sb.key),
      body: JSON.stringify({
        invoice_status: 'emitida',
        cfdi_uuid: cfdiUuid,
        invoice_pac_id: pacInvoiceId,
        invoice_pdf_url: proxyPdfUrl,
        invoice_xml_url: proxyXmlUrl,
        billing_email: recipientEmail,
        billing_postal_code: customerPostalCode,
        updated_at: nowIso
      })
    }).catch(() => {});
  }

  // Optional automatic email delivery through PAC
  let emailSent = false;
  let emailError: string | undefined;
  const shouldAutoSend = input.sendEmailAfterStamp ?? config.autoEmailOnStamp;
  if (shouldAutoSend && pacInvoiceId) {
    const emailRes = await deliverPacEmail(config.provider, effectiveMode, pacInvoiceId, recipientEmail);
    if (emailRes.ok) {
      emailSent = true;
      const sentIso = new Date().toISOString();
      invoiceRecord.sentToEmail = recipientEmail;
      invoiceRecord.sentAt = sentIso;
      if (sb.hasServiceRole) {
        await fetch(`${sb.url}/rest/v1/cfdi_invoices?id=eq.${encodeURIComponent(invoiceId)}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders(sb.key),
          body: JSON.stringify({ sent_to_email: recipientEmail, sent_at: sentIso, updated_at: sentIso })
        }).catch(() => {});
        await fetch(`${sb.url}/rest/v1/orders?order_id=eq.${encodeURIComponent(orderId)}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders(sb.key),
          body: JSON.stringify({ invoice_sent_at: sentIso, updated_at: sentIso })
        }).catch(() => {});
      }
      // Send silent copy to accountant if configured
      if (config.accountantEmail && isValidEmail(config.accountantEmail) && config.accountantEmail !== recipientEmail) {
        await deliverPacEmail(config.provider, effectiveMode, pacInvoiceId, config.accountantEmail).catch(() => {});
      }
    } else {
      emailError = emailRes.error;
    }
  }

  return {
    ok: true,
    statusCode: 200,
    data: {
      invoice: invoiceRecord,
      emailSent,
      emailError
    }
  };
}

async function deliverPacEmail(
  provider: BillingProvider,
  mode: BillingMode,
  pacInvoiceId: string,
  email: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Correo de destino inválido.' };
  }

  if (provider === 'facturapi') {
    const apiKey = getFacturapiKey();
    if (!apiKey) return { ok: false, error: 'Falta FACTURAPI_API_KEY en el servidor.' };
    const auth = Buffer.from(`${apiKey}:`).toString('base64');
    try {
      const res = await fetch(`${FACTURAPI_BASE_URL}/invoices/${encodeURIComponent(pacInvoiceId)}/email`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data?.message || `Error enviando correo en Facturapi (HTTP ${res.status}).` };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Error de red enviando correo vía Facturapi.' };
    }
  }

  if (provider === 'facturama') {
    const { user, password } = getFacturamaCreds();
    if (!user || !password) return { ok: false, error: 'Faltan credenciales de Facturama en el servidor.' };
    const baseUrl = mode === 'production' ? FACTURAMA_PROD_URL : FACTURAMA_SANDBOX_URL;
    const auth = Buffer.from(`${user}:${password}`).toString('base64');
    try {
      const res = await fetch(
        `${baseUrl}/cfdi?cfdiType=issued&cfdiId=${encodeURIComponent(pacInvoiceId)}&email=${encodeURIComponent(email)}`,
        {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}` }
        }
      );
      if (!res.ok) {
        return { ok: false, error: `Error enviando correo en Facturama (HTTP ${res.status}).` };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Error de red enviando correo vía Facturama.' };
    }
  }

  return { ok: false, error: 'El modo manual no cuenta con envío automático por PAC.' };
}

async function fetchInvoiceById(invoiceId: string): Promise<CfdiInvoiceRecord | null> {
  const sb = getSupabaseAdminConfig();
  if (!sb.hasServiceRole) return null;
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(invoiceId)) return null;

  try {
    const res = await fetch(
      `${sb.url}/rest/v1/cfdi_invoices?id=eq.${encodeURIComponent(invoiceId)}&select=*&limit=1`,
      {
        method: 'GET',
        headers: buildSupabaseHeaders(sb.key)
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, any>[];
    return rows?.[0] ? mapDbInvoiceRow(rows[0]) : null;
  } catch {
    return null;
  }
}

export async function sendExistingInvoiceEmail(
  invoiceId: string,
  targetEmail?: string
): Promise<BillingServiceResult<{ sentTo: string; sentAt: string }>> {
  const invoice = await fetchInvoiceById(invoiceId);
  if (!invoice) {
    return { ok: false, statusCode: 404, error: 'Factura no encontrada.' };
  }

  const email = String(targetEmail || invoice.recipientEmail || '').trim();
  if (!isValidEmail(email)) {
    return { ok: false, statusCode: 400, error: 'Ingresa un correo electrónico válido.' };
  }

  const sendRes = await deliverPacEmail(invoice.provider, invoice.mode, invoice.pacInvoiceId, email);
  if (!sendRes.ok) {
    return { ok: false, statusCode: 400, error: sendRes.error || 'No se pudo enviar la factura por correo.' };
  }

  const sentAt = new Date().toISOString();
  const sb = getSupabaseAdminConfig();
  if (sb.hasServiceRole) {
    await fetch(`${sb.url}/rest/v1/cfdi_invoices?id=eq.${encodeURIComponent(invoice.id)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(sb.key),
      body: JSON.stringify({ sent_to_email: email, sent_at: sentAt, updated_at: sentAt })
    }).catch(() => {});

    await fetch(`${sb.url}/rest/v1/orders?order_id=eq.${encodeURIComponent(invoice.orderId)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(sb.key),
      body: JSON.stringify({ invoice_sent_at: sentAt, updated_at: sentAt })
    }).catch(() => {});
  }

  return {
    ok: true,
    statusCode: 200,
    data: { sentTo: email, sentAt }
  };
}

export async function cancelCfdiInvoice(
  invoiceId: string,
  motive: string,
  substitutionUuid?: string
): Promise<BillingServiceResult<{ cancelledAt: string; motive: string }>> {
  const invoice = await fetchInvoiceById(invoiceId);
  if (!invoice) {
    return { ok: false, statusCode: 404, error: 'Factura no encontrada.' };
  }
  if (invoice.status === 'cancelada') {
    return { ok: false, statusCode: 400, error: 'Esta factura ya se encuentra cancelada.' };
  }

  const cleanMotive = ['01', '02', '03', '04'].includes(motive) ? motive : '02';
  const cleanSub = String(substitutionUuid || '').trim();
  if (cleanMotive === '01' && cleanSub.length < 10) {
    return {
      ok: false,
      statusCode: 400,
      error: 'El motivo 01 requiere el UUID de la factura sustituta.'
    };
  }

  if (invoice.provider === 'facturapi') {
    const apiKey = getFacturapiKey();
    if (!apiKey) {
      return { ok: false, statusCode: 400, error: 'Falta FACTURAPI_API_KEY en el servidor.' };
    }
    const auth = Buffer.from(`${apiKey}:`).toString('base64');
    const subQuery = cleanMotive === '01' ? `&substitution=${encodeURIComponent(cleanSub)}` : '';
    try {
      const res = await fetch(
        `${FACTURAPI_BASE_URL}/invoices/${encodeURIComponent(invoice.pacInvoiceId)}?motive=${cleanMotive}${subQuery}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' }
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, statusCode: 400, error: data?.message || `Error al cancelar en Facturapi (HTTP ${res.status}).` };
      }
    } catch {
      return { ok: false, statusCode: 502, error: 'Error de red al cancelar la factura en Facturapi.' };
    }
  } else if (invoice.provider === 'facturama') {
    const { user, password } = getFacturamaCreds();
    if (!user || !password) {
      return { ok: false, statusCode: 400, error: 'Faltan credenciales de Facturama en el servidor.' };
    }
    const baseUrl = invoice.mode === 'production' ? FACTURAMA_PROD_URL : FACTURAMA_SANDBOX_URL;
    const auth = Buffer.from(`${user}:${password}`).toString('base64');
    const subQuery = cleanMotive === '01' ? `&uuidReplacement=${encodeURIComponent(cleanSub)}` : '';
    try {
      const res = await fetch(
        `${baseUrl}/api/Cfdi/${encodeURIComponent(invoice.pacInvoiceId)}?type=issued&motive=${cleanMotive}${subQuery}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' }
        }
      );
      if (!res.ok) {
        return { ok: false, statusCode: 400, error: `Error al cancelar en Facturama (HTTP ${res.status}).` };
      }
    } catch {
      return { ok: false, statusCode: 502, error: 'Error de red al cancelar la factura en Facturama.' };
    }
  }

  const cancelledAt = new Date().toISOString();
  const sb = getSupabaseAdminConfig();
  if (sb.hasServiceRole) {
    await fetch(`${sb.url}/rest/v1/cfdi_invoices?id=eq.${encodeURIComponent(invoice.id)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(sb.key),
      body: JSON.stringify({
        status: 'cancelada',
        cancellation_motive: cleanMotive,
        cancelled_at: cancelledAt,
        updated_at: cancelledAt
      })
    }).catch(() => {});

    await fetch(`${sb.url}/rest/v1/orders?order_id=eq.${encodeURIComponent(invoice.orderId)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders(sb.key),
      body: JSON.stringify({
        invoice_status: 'cancelada',
        updated_at: cancelledAt
      })
    }).catch(() => {});
  }

  return {
    ok: true,
    statusCode: 200,
    data: { cancelledAt, motive: cleanMotive }
  };
}

export async function downloadInvoiceDocument(
  invoiceId: string,
  format: 'pdf' | 'xml'
): Promise<
  | { ok: true; buffer: Buffer; contentType: string; filename: string }
  | { ok: false; statusCode: number; error: string }
> {
  const invoice = await fetchInvoiceById(invoiceId);
  if (!invoice) {
    return { ok: false, statusCode: 404, error: 'Factura no encontrada.' };
  }

  const safeSlug = `${invoice.series || 'CFDI'}-${invoice.folioNumber || invoice.id}`.replace(/[^A-Za-z0-9_-]/g, '');
  const filename = `LUMESA_${safeSlug}.${format}`;
  const contentType = format === 'pdf' ? 'application/pdf' : 'application/xml; charset=utf-8';

  if (invoice.provider === 'facturapi') {
    const apiKey = getFacturapiKey();
    if (!apiKey) return { ok: false, statusCode: 400, error: 'Falta FACTURAPI_API_KEY en el servidor.' };
    const auth = Buffer.from(`${apiKey}:`).toString('base64');
    try {
      const res = await fetch(
        `${FACTURAPI_BASE_URL}/invoices/${encodeURIComponent(invoice.pacInvoiceId)}/${format}`,
        {
          method: 'GET',
          headers: { Authorization: `Basic ${auth}` }
        }
      );
      if (!res.ok) {
        return { ok: false, statusCode: 502, error: `No se pudo descargar el ${format.toUpperCase()} desde Facturapi.` };
      }
      const arrayBuf = await res.arrayBuffer();
      return { ok: true, buffer: Buffer.from(arrayBuf), contentType, filename };
    } catch {
      return { ok: false, statusCode: 502, error: 'Error de red descargando archivo desde Facturapi.' };
    }
  }

  if (invoice.provider === 'facturama') {
    const { user, password } = getFacturamaCreds();
    if (!user || !password) return { ok: false, statusCode: 400, error: 'Faltan credenciales de Facturama.' };
    const baseUrl = invoice.mode === 'production' ? FACTURAMA_PROD_URL : FACTURAMA_SANDBOX_URL;
    const auth = Buffer.from(`${user}:${password}`).toString('base64');
    try {
      const res = await fetch(
        `${baseUrl}/Cfdi/${format}/issued/${encodeURIComponent(invoice.pacInvoiceId)}`,
        {
          method: 'GET',
          headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' }
        }
      );
      if (!res.ok) {
        return { ok: false, statusCode: 502, error: `No se pudo descargar el ${format.toUpperCase()} desde Facturama.` };
      }
      const data = await res.json().catch(() => ({}));
      if (!data?.Content) {
        return { ok: false, statusCode: 502, error: 'Respuesta vacía de Facturama.' };
      }
      return {
        ok: true,
        buffer: Buffer.from(String(data.Content), 'base64'),
        contentType,
        filename
      };
    } catch {
      return { ok: false, statusCode: 502, error: 'Error de red descargando archivo desde Facturama.' };
    }
  }

  return { ok: false, statusCode: 400, error: 'Esta factura fue registrada manualmente sin PAC.' };
}
