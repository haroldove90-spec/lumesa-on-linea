import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Receipt,
  CheckCircle2,
  AlertCircle,
  Send,
  Download,
  FileCode2,
  FileText,
  Settings,
  RefreshCw,
  ShieldCheck,
  XCircle,
  Loader2,
  Mail,
  Zap,
  Building2,
  Search,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import type {
  BillingConfig,
  BillingMode,
  BillingProvider,
  CfdiInvoiceRecord,
  OrderDetails
} from '../../types';

interface PacCredentialsStatus {
  facturapiConfigured: boolean;
  facturapiKeyMode: BillingMode | null;
  facturapiMasked: string | null;
  facturamaConfigured: boolean;
  facturamaMasked: string | null;
  serviceRoleConfigured: boolean;
  activeProviderReady: boolean;
}

interface BillingModuleProps {
  adminToken: string | null;
  orders: OrderDetails[];
  onRefreshOrders?: () => Promise<void> | void;
}

const SAT_TAX_REGIMES = [
  { code: '601', label: '601 - General de Ley Personas Morales' },
  { code: '603', label: '603 - Personas Morales con Fines no Lucrativos' },
  { code: '605', label: '605 - Sueldos y Salarios e Ingresos Asimilados' },
  { code: '606', label: '606 - Arrendamiento' },
  { code: '612', label: '612 - Personas Físicas con Actividades Empresariales y Profesionales' },
  { code: '616', label: '616 - Sin obligaciones fiscales' },
  { code: '620', label: '620 - Sociedades Cooperativas de Producción' },
  { code: '621', label: '621 - Incorporación Fiscal' },
  { code: '625', label: '625 - Régimen de las Actividades Empresariales (Plataformas)' },
  { code: '626', label: '626 - Régimen Simplificado de Confianza (RESICO)' }
];

const SAT_CFDI_USES = [
  { code: 'G01', label: 'G01 - Adquisición de mercancías' },
  { code: 'G03', label: 'G03 - Gastos en general' },
  { code: 'I04', label: 'I04 - Equipo de cómputo y accesorios' },
  { code: 'I08', label: 'I08 - Otra maquinaria y equipo' },
  { code: 'S01', label: 'S01 - Sin efectos fiscales' },
  { code: 'CP01', label: 'CP01 - Pagos' }
];

const SAT_PAYMENT_FORMS = [
  { code: '01', label: '01 - Efectivo' },
  { code: '02', label: '02 - Cheque nominativo' },
  { code: '03', label: '03 - Transferencia electrónica de fondos (SPEI)' },
  { code: '04', label: '04 - Tarjeta de crédito' },
  { code: '28', label: '28 - Tarjeta de débito' },
  { code: '99', label: '99 - Por definir (usar con PPD)' }
];

const SAT_CANCEL_MOTIVES = [
  { code: '02', label: '02 - Comprobante emitido con errores sin relación' },
  { code: '01', label: '01 - Comprobante emitido con errores con relación (requiere UUID sustituto)' },
  { code: '03', label: '03 - No se llevó a cabo la operación' },
  { code: '04', label: '04 - Operación nominativa relacionada en una factura global' }
];

const DEFAULT_CONFIG: BillingConfig = {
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

function extractSatCode(raw: string | undefined, fallback: string, length: number): string {
  const clean = String(raw || '').trim().toUpperCase();
  const match = clean.match(new RegExp(`^([A-Z0-9]{${length}})`));
  return match ? match[1] : fallback;
}

function guessPaymentForm(orderMethod: string | undefined, fallback: string): string {
  const m = String(orderMethod || '').toLowerCase();
  if (m === 'contra_entrega') return '01';
  if (m === 'spei') return '03';
  if (m === 'tarjeta' || m === 'mercadopago' || m === 'paypal') return '04';
  if (m === 'credito-empresarial') return '99';
  return fallback || '03';
}

export const BillingModule: React.FC<BillingModuleProps> = ({
  adminToken,
  orders,
  onRefreshOrders
}) => {
  const [subTab, setSubTab] = useState<'emitir' | 'historial' | 'config'>('emitir');
  const [loading, setLoading] = useState(true);
  const [sqlPending, setSqlPending] = useState(false);
  const [config, setConfig] = useState<BillingConfig>(DEFAULT_CONFIG);
  const [credentials, setCredentials] = useState<PacCredentialsStatus | null>(null);
  const [invoices, setInvoices] = useState<CfdiInvoiceRecord[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Config actions state
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingPac, setTestingPac] = useState(false);

  // Order stamping state
  const [orderSearch, setOrderSearch] = useState('');
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetails | null>(null);
  const [stamping, setStamping] = useState(false);
  const [stampForm, setStampForm] = useState({
    customerRfc: '',
    customerName: '',
    customerTaxRegime: '601',
    customerPostalCode: '',
    cfdiUse: 'G03',
    recipientEmail: '',
    paymentForm: '03',
    paymentMethod: 'PUE' as 'PUE' | 'PPD',
    series: 'F',
    sendEmailAfterStamp: true
  });

  // Invoice actions state
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [copiedUuid, setCopiedUuid] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [emailModalInvoice, setEmailModalInvoice] = useState<CfdiInvoiceRecord | null>(null);
  const [emailRecipient, setEmailRecipient] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [cancelModalInvoice, setCancelModalInvoice] = useState<CfdiInvoiceRecord | null>(null);
  const [cancelMotive, setCancelMotive] = useState('02');
  const [cancelSubUuid, setCancelSubUuid] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadBillingData = useCallback(async () => {
    if (!adminToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [statusRes, invRes] = await Promise.all([
        fetch('/api/billing?action=status', {
          headers: { Authorization: `Bearer ${adminToken}` }
        }),
        fetch('/api/billing?action=invoices', {
          headers: { Authorization: `Bearer ${adminToken}` }
        })
      ]);

      const statusData = await statusRes.json().catch(() => ({}));
      const invData = await invRes.json().catch(() => ({}));

      if (statusRes.ok && statusData.config) {
        setConfig(statusData.config);
        setCredentials(statusData.credentials || null);
        setSqlPending(Boolean(statusData.sqlPending || invData.sqlPending));
      } else if (statusData.error) {
        setFeedback({ type: 'error', message: statusData.error });
      }

      if (invRes.ok && Array.isArray(invData.invoices)) {
        setInvoices(invData.invoices);
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'No se pudo cargar el estado del módulo de Facturación.'
      });
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  const handleSelectOrderToStamp = (order: OrderDetails) => {
    setSelectedOrder(order);
    setFeedback(null);
    const detectedForm = guessPaymentForm(order.paymentMethod, config.defaultPaymentForm);
    setStampForm({
      customerRfc: (order.rfc || '').trim().toUpperCase(),
      customerName: (order.companyName || order.customerName || '').trim(),
      customerTaxRegime: extractSatCode(order.taxRegime, '601', 3),
      customerPostalCode: (order.billingPostalCode || order.postalCode || '').replace(/\D/g, '').slice(0, 5),
      cfdiUse: extractSatCode(order.cfdiUse, 'G03', 3),
      recipientEmail: (order.billingEmail || order.email || '').trim(),
      paymentForm: detectedForm,
      paymentMethod: detectedForm === '99' ? 'PPD' : config.defaultPaymentMethod || 'PUE',
      series: config.series || 'F',
      sendEmailAfterStamp: config.autoEmailOnStamp
    });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({ action: 'save_config', config })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'Error guardando configuración.' });
        if (data.code === 'BILLING_SQL_PENDING') setSqlPending(true);
        return;
      }
      if (data.config) setConfig(data.config);
      if (data.credentials) setCredentials(data.credentials);
      setSqlPending(false);
      setFeedback({
        type: 'success',
        message: 'Configuración fiscal y de PAC guardada correctamente en Supabase.'
      });
    } catch {
      setFeedback({ type: 'error', message: 'Error de conexión al guardar la configuración.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestPac = async () => {
    if (!adminToken) return;
    setTestingPac(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          action: 'test_connection',
          provider: config.provider,
          mode: config.mode
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'La prueba de conexión PAC falló.' });
        return;
      }
      setFeedback({ type: 'success', message: data.message || 'Conexión PAC verificada correctamente.' });
    } catch {
      setFeedback({ type: 'error', message: 'Error de red probando conexión con el PAC.' });
    } finally {
      setTestingPac(false);
    }
  };

  const handleStampOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !selectedOrder) return;
    setStamping(true);
    setFeedback(null);

    const mappedItems = selectedOrder.items.map((item) => {
      const unitPrice =
        item.acquisitionType === 'renta' && item.product.rentalPriceMonthly
          ? item.product.rentalPriceMonthly
          : item.product.price;
      return {
        description: `${item.product.name}${item.acquisitionType === 'renta' ? ' (Renta Mensual)' : ''}`,
        productCode: item.product.code,
        satProductKey: config.defaultProductKey || '43212100',
        satUnitKey: config.defaultUnitKey || 'H87',
        satUnitName: config.defaultUnitName || 'Pieza',
        quantity: item.quantity,
        unitPrice
      };
    });

    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          action: 'stamp_order',
          orderId: selectedOrder.orderId,
          customerRfc: stampForm.customerRfc,
          customerName: stampForm.customerName,
          customerTaxRegime: stampForm.customerTaxRegime,
          customerPostalCode: stampForm.customerPostalCode,
          cfdiUse: stampForm.cfdiUse,
          recipientEmail: stampForm.recipientEmail,
          paymentForm: stampForm.paymentForm,
          paymentMethod: stampForm.paymentMethod,
          series: stampForm.series,
          sendEmailAfterStamp: stampForm.sendEmailAfterStamp,
          items: mappedItems,
          shipping: selectedOrder.shipping || 0,
          discountAmount: selectedOrder.discountAmount || 0
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'No se pudo timbrar la factura.' });
        return;
      }

      const inv: CfdiInvoiceRecord | undefined = data.invoice;
      if (inv) {
        setInvoices((prev) => [inv, ...prev]);
      }
      setSelectedOrder(null);
      setSubTab('historial');
      await onRefreshOrders?.();

      setFeedback({
        type: 'success',
        message: `¡CFDI 4.0 timbrado con éxito! UUID: ${inv?.uuid || 'Generado'}.${
          data.emailSent
            ? ` PDF y XML enviados automáticamente a ${stampForm.recipientEmail}.`
            : data.emailError
              ? ` Nota sobre correo: ${data.emailError}`
              : ''
        }`
      });
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al timbrar la factura CFDI 4.0.' });
    } finally {
      setStamping(false);
    }
  };

  const handleDownloadFile = async (invoice: CfdiInvoiceRecord, format: 'pdf' | 'xml') => {
    if (!adminToken) return;
    const key = `${invoice.id}-${format}`;
    setDownloadingKey(key);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/billing?action=download&invoiceId=${encodeURIComponent(invoice.id)}&format=${format}`,
        {
          headers: { Authorization: `Bearer ${adminToken}` }
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: err.error || `No se pudo descargar el ${format.toUpperCase()}.` });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LUMESA_${invoice.series || 'F'}-${invoice.folioNumber || invoice.orderId.replace(/[^A-Za-z0-9]/g, '')}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setFeedback({ type: 'error', message: `Error descargando archivo ${format.toUpperCase()}.` });
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleSendInvoiceEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !emailModalInvoice) return;
    setSendingEmail(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          action: 'send_email',
          invoiceId: emailModalInvoice.id,
          email: emailRecipient.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'No se pudo enviar la factura.' });
        return;
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === emailModalInvoice.id
            ? { ...inv, sentToEmail: data.sentTo, sentAt: data.sentAt }
            : inv
        )
      );
      setEmailModalInvoice(null);
      setFeedback({
        type: 'success',
        message: `PDF y XML enviados correctamente a ${data.sentTo}.`
      });
    } catch {
      setFeedback({ type: 'error', message: 'Error de red enviando la factura por correo.' });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCancelInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !cancelModalInvoice) return;
    setCancelling(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          action: 'cancel_invoice',
          invoiceId: cancelModalInvoice.id,
          motive: cancelMotive,
          substitutionUuid: cancelMotive === '01' ? cancelSubUuid.trim() : undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'No se pudo cancelar el CFDI.' });
        return;
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === cancelModalInvoice.id
            ? {
                ...inv,
                status: 'cancelada',
                cancellationMotive: data.motive,
                cancelledAt: data.cancelledAt
              }
            : inv
        )
      );
      setCancelModalInvoice(null);
      setCancelSubUuid('');
      await onRefreshOrders?.();
      setFeedback({
        type: 'success',
        message: `Factura ${cancelModalInvoice.uuid} cancelada ante el SAT (Motivo ${data.motive}).`
      });
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al cancelar la factura.' });
    } finally {
      setCancelling(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (!showAllOrders && (o.invoiceStatus === 'emitida' || o.invoiceStatus === 'no_requerida')) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.companyName || '').toLowerCase().includes(q) ||
        (o.rfc || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, showAllOrders]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (inv) =>
        inv.orderId.toLowerCase().includes(q) ||
        inv.uuid.toLowerCase().includes(q) ||
        inv.customerRfc.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q)
    );
  }, [invoices, invoiceSearch]);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.invoiceStatus !== 'emitida' && o.invoiceStatus !== 'no_requerida').length,
    [orders]
  );

  const stampedCount = useMemo(
    () => invoices.filter((i) => i.status === 'timbrada').length,
    [invoices]
  );

  const copyUuid = (uuid: string) => {
    navigator.clipboard?.writeText(uuid).catch(() => {});
    setCopiedUuid(uuid);
    setTimeout(() => setCopiedUuid(null), 1800);
  };

  if (!adminToken) {
    return (
      <div className="p-8 rounded-3xl bg-[#102540] border border-[#394B61] text-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-[#F27C36] mx-auto" />
        <h3 className="text-lg font-black text-white">Sesión Administrativa Requerida</h3>
        <p className="text-xs text-slate-300 max-w-md mx-auto">
          Cierra sesión y vuelve a entrar con tu usuario administrativo para operar el módulo protegido de Facturación CFDI 4.0.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & KPI strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-[#F27C36]" />
            <span>Facturación Electrónica CFDI 4.0</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Timbrado ante el SAT vía PAC (Facturapi o Facturama), descarga de PDF/XML, envío por correo y cancelación fiscal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
              credentials?.activeProviderReady && config.provider !== 'manual'
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                : 'bg-amber-950/60 text-amber-300 border-amber-700/60'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>
              PAC: {config.provider.toUpperCase()} •{' '}
              {config.provider === 'manual'
                ? 'Manual'
                : credentials?.activeProviderReady
                  ? (credentials.facturapiKeyMode || config.mode) === 'production'
                    ? 'Producción SAT'
                    : 'Pruebas (Sandbox)'
                  : 'Llave API pendiente'}
            </span>
          </span>

          <button
            type="button"
            onClick={loadBillingData}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-xl bg-[#182F4F] hover:bg-[#394B61] text-white border border-[#394B61] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#F27C36] ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* SQL Pending Notice */}
      {sqlPending && (
        <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-600/60 flex items-start gap-3 text-xs text-amber-100">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-amber-200">Falta ejecutar el SQL de Facturación en Supabase</p>
            <p className="mt-0.5 text-amber-100/90">
              Para guardar la configuración fiscal y el historial de CFDI timbrados, ejecuta el script actualizado en{' '}
              <strong>Supabase → SQL Editor</strong> (también disponible en la pestaña <strong>Supabase & Base de Datos</strong>).
            </p>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
              : feedback.type === 'error'
                ? 'bg-rose-950/60 border-rose-700 text-rose-200'
                : 'bg-blue-950/60 border-blue-700 text-blue-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-white/60 hover:text-white shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#394B61] pb-3">
        <button
          type="button"
          onClick={() => setSubTab('emitir')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            subTab === 'emitir'
              ? 'bg-[#F27C36] text-white shadow-lg shadow-[#F27C36]/20'
              : 'bg-[#102540] text-slate-300 border border-[#394B61] hover:text-white'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span>1. Timbrar Pedidos ({pendingOrdersCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('historial')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            subTab === 'historial'
              ? 'bg-[#F27C36] text-white shadow-lg shadow-[#F27C36]/20'
              : 'bg-[#102540] text-slate-300 border border-[#394B61] hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>2. Facturas Emitidas y Envíos ({stampedCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('config')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            subTab === 'config'
              ? 'bg-[#F27C36] text-white shadow-lg shadow-[#F27C36]/20'
              : 'bg-[#102540] text-slate-300 border border-[#394B61] hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>3. Configurar PAC y Emisor</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: EMITIR / TIMBRAR PEDIDOS                                   */}
      {/* ===================================================================== */}
      {subTab === 'emitir' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Orders list */}
          <div className="xl:col-span-5 space-y-3">
            <div className="p-4 rounded-2xl bg-[#102540] border border-[#394B61] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white">Pedidos por Facturar</h3>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllOrders}
                    onChange={(e) => setShowAllOrders(e.target.checked)}
                    className="rounded border-slate-500"
                  />
                  <span>Mostrar todos</span>
                </label>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por folio, cliente o RFC..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F27C36]"
                />
              </div>

              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {filteredOrders.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 bg-[#0B1B30] rounded-xl border border-[#394B61]/60">
                    No hay pedidos pendientes de factura con este filtro.
                  </div>
                ) : (
                  filteredOrders.map((order) => {
                    const isSelected = selectedOrder?.orderId === order.orderId;
                    return (
                      <button
                        key={order.orderId}
                        type="button"
                        onClick={() => handleSelectOrderToStamp(order)}
                        className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#182F4F] border-[#F27C36] ring-1 ring-[#F27C36]/40'
                            : 'bg-[#0B1B30] border-[#394B61]/70 hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-xs text-[#F27C36]">
                            {order.orderId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              order.invoiceStatus === 'emitida'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : order.invoiceStatus === 'cancelada'
                                  ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                  : 'bg-amber-950 text-amber-300 border border-amber-800'
                            }`}
                          >
                            {order.invoiceStatus === 'emitida'
                              ? 'Timbrada'
                              : order.invoiceStatus === 'cancelada'
                                ? 'Cancelada'
                                : 'Pendiente'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white mt-1 truncate">
                          {order.companyName || order.customerName}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                          <span className="font-mono">{order.rfc || 'Sin RFC capturado'}</span>
                          <span className="font-mono font-bold text-slate-200">
                            ${order.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right: Stamp Wizard */}
          <div className="xl:col-span-7">
            {!selectedOrder ? (
              <div className="p-10 rounded-2xl bg-[#102540] border border-[#394B61] text-center space-y-3">
                <Receipt className="w-10 h-10 text-slate-500 mx-auto" />
                <h3 className="text-base font-black text-white">
                  Selecciona un pedido para timbrar CFDI 4.0
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Al elegir un pedido de la izquierda, precargaremos sus datos fiscales y conceptos para timbrar ante el SAT en 1 clic y enviar PDF + XML por correo.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleStampOrder}
                className="p-5 sm:p-6 rounded-2xl bg-[#102540] border border-[#394B61] space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#394B61] pb-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider font-bold text-[#F27C36]">
                      Asistente de Timbrado CFDI 4.0
                    </span>
                    <h3 className="text-lg font-black text-white">
                      Pedido <span className="font-mono text-[#F27C36]">{selectedOrder.orderId}</span>
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block">Total con IVA</span>
                    <span className="text-lg font-black font-mono text-emerald-400">
                      ${selectedOrder.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                    </span>
                  </div>
                </div>

                {!credentials?.activeProviderReady && config.provider !== 'manual' && (
                  <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-700/70 text-xs text-amber-200 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      Aún falta agregar la llave API de <strong>{config.provider.toUpperCase()}</strong> en las variables de entorno del servidor. Ve a la pestaña{' '}
                      <button
                        type="button"
                        onClick={() => setSubTab('config')}
                        className="underline font-bold text-white cursor-pointer"
                      >
                        3. Configurar PAC y Emisor
                      </button>{' '}
                      para ver el paso a paso.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      RFC del Cliente Receptor *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={13}
                      value={stampForm.customerRfc}
                      onChange={(e) =>
                        setStampForm({ ...stampForm, customerRfc: e.target.value.toUpperCase() })
                      }
                      placeholder="Ej. XAXX010101000"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Razón Social (exacta sin régimen societario) *
                    </label>
                    <input
                      type="text"
                      required
                      value={stampForm.customerName}
                      onChange={(e) =>
                        setStampForm({ ...stampForm, customerName: e.target.value })
                      }
                      placeholder="Como aparece en Constancia SAT"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Régimen Fiscal Receptor (SAT) *
                    </label>
                    <select
                      value={stampForm.customerTaxRegime}
                      onChange={(e) =>
                        setStampForm({ ...stampForm, customerTaxRegime: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                    >
                      {SAT_TAX_REGIMES.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Código Postal Fiscal Receptor (5 dígitos) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={5}
                      value={stampForm.customerPostalCode}
                      onChange={(e) =>
                        setStampForm({
                          ...stampForm,
                          customerPostalCode: e.target.value.replace(/\D/g, '').slice(0, 5)
                        })
                      }
                      placeholder="Ej. 78000"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Uso de CFDI *
                    </label>
                    <select
                      value={stampForm.cfdiUse}
                      onChange={(e) => setStampForm({ ...stampForm, cfdiUse: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                    >
                      {SAT_CFDI_USES.map((u) => (
                        <option key={u.code} value={u.code}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Correo para enviar PDF y XML *
                    </label>
                    <input
                      type="email"
                      required
                      value={stampForm.recipientEmail}
                      onChange={(e) =>
                        setStampForm({ ...stampForm, recipientEmail: e.target.value })
                      }
                      placeholder="facturacion@cliente.com"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Forma de Pago SAT
                    </label>
                    <select
                      value={stampForm.paymentForm}
                      onChange={(e) => {
                        const nextForm = e.target.value;
                        setStampForm({
                          ...stampForm,
                          paymentForm: nextForm,
                          paymentMethod: nextForm === '99' ? 'PPD' : stampForm.paymentMethod
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                    >
                      {SAT_PAYMENT_FORMS.map((f) => (
                        <option key={f.code} value={f.code}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        Método Pago
                      </label>
                      <select
                        value={stampForm.paymentMethod}
                        onChange={(e) =>
                          setStampForm({
                            ...stampForm,
                            paymentMethod: e.target.value as 'PUE' | 'PPD'
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                      >
                        <option value="PUE">PUE (Una exhibición)</option>
                        <option value="PPD">PPD (Parcialidades)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        Serie
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        value={stampForm.series}
                        onChange={(e) =>
                          setStampForm({ ...stampForm, series: e.target.value.toUpperCase() })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>
                  </div>
                </div>

                {/* Conceptos preview */}
                <div className="rounded-xl bg-[#0B1B30] border border-[#394B61]/80 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Conceptos a Timbrar (IVA 16% trasladado)
                  </div>
                  <div className="divide-y divide-[#394B61]/40 text-xs">
                    {selectedOrder.items.map((item, idx) => {
                      const price =
                        item.acquisitionType === 'renta' && item.product.rentalPriceMonthly
                          ? item.product.rentalPriceMonthly
                          : item.product.price;
                      return (
                        <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="text-slate-200 truncate">
                            {item.quantity}x {item.product.name}
                          </span>
                          <span className="font-mono text-white shrink-0">
                            ${(price * item.quantity).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      );
                    })}
                    {(selectedOrder.shipping || 0) > 0 && (
                      <div className="py-1.5 flex items-center justify-between gap-2 text-slate-300">
                        <span>1x Servicio de envío y logística</span>
                        <span className="font-mono">
                          ${selectedOrder.shipping.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stampForm.sendEmailAfterStamp}
                    onChange={(e) =>
                      setStampForm({ ...stampForm, sendEmailAfterStamp: e.target.checked })
                    }
                    className="rounded border-slate-500"
                  />
                  <span>
                    Enviar automáticamente <strong>PDF y XML</strong> al correo del cliente al terminar el timbrado
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#394B61]">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2.5 rounded-xl bg-[#182F4F] text-slate-300 hover:text-white text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={stamping}
                    className="px-5 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-black shadow-lg shadow-[#F27C36]/25 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    {stamping ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Timbrando ante el SAT...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>Timbrar CFDI 4.0 Ahora</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: HISTORIAL DE FACTURAS TIMBRADAS Y ENVÍO                    */}
      {/* ===================================================================== */}
      {subTab === 'historial' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por folio, UUID SAT, RFC o razón social..."
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#102540] border border-[#394B61] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F27C36]"
            />
          </div>

          {filteredInvoices.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#102540] border border-[#394B61] text-center space-y-2">
              <FileText className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="text-sm font-bold text-white">Aún no hay facturas CFDI timbradas</h3>
              <p className="text-xs text-slate-400">
                Cuando timbres tu primer pedido desde la pestaña «1. Timbrar Pedidos», aparecerá aquí con su UUID del SAT, botones de descarga PDF/XML y envío por correo.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#102540] border border-[#394B61] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-xs text-[#F27C36]">
                        {inv.series || 'F'}-{inv.folioNumber || '—'}
                      </span>
                      <span className="text-xs font-mono text-slate-300 bg-[#0B1B30] px-2 py-0.5 rounded border border-[#394B61]">
                        Pedido {inv.orderId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          inv.status === 'timbrada'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                            : 'bg-rose-950 text-rose-300 border border-rose-700'
                        }`}
                      >
                        {inv.status === 'timbrada' ? 'Timbrada SAT' : 'Cancelada'}
                      </span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-[#182F4F] text-slate-300">
                        {inv.provider} • {inv.mode === 'production' ? 'Producción' : 'Sandbox'}
                      </span>
                    </div>

                    <div className="text-sm font-bold text-white">
                      {inv.customerName}{' '}
                      <span className="font-mono text-xs text-slate-300 font-normal">
                        ({inv.customerRfc})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <button
                        type="button"
                        onClick={() => copyUuid(inv.uuid)}
                        className="inline-flex items-center gap-1 font-mono text-slate-300 hover:text-white cursor-pointer"
                        title="Copiar Folio Fiscal UUID"
                      >
                        <span>UUID: {inv.uuid}</span>
                        {copiedUuid === inv.uuid ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span>• Total: ${inv.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</span>
                      {inv.sentToEmail && (
                        <span className="text-emerald-300">
                          • Enviada a {inv.sentToEmail}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={downloadingKey === `${inv.id}-pdf`}
                      onClick={() => handleDownloadFile(inv, 'pdf')}
                      className="px-3 py-2 rounded-xl bg-[#182F4F] hover:bg-[#394B61] text-white border border-[#394B61] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {downloadingKey === `${inv.id}-pdf` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-[#F27C36]" />
                      )}
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      disabled={downloadingKey === `${inv.id}-xml`}
                      onClick={() => handleDownloadFile(inv, 'xml')}
                      className="px-3 py-2 rounded-xl bg-[#182F4F] hover:bg-[#394B61] text-white border border-[#394B61] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {downloadingKey === `${inv.id}-xml` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileCode2 className="w-3.5 h-3.5 text-sky-400" />
                      )}
                      <span>XML</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEmailModalInvoice(inv);
                        setEmailRecipient(inv.sentToEmail || inv.recipientEmail || '');
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 text-emerald-200 border border-emerald-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Enviar Correo</span>
                    </button>

                    {inv.status === 'timbrada' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelModalInvoice(inv);
                          setCancelMotive('02');
                          setCancelSubUuid('');
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-200 border border-rose-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancelar SAT</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: CONFIGURACIÓN PAC Y DATOS FISCALES DEL EMISOR              */}
      {/* ===================================================================== */}
      {subTab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Form */}
          <form
            onSubmit={handleSaveConfig}
            className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-[#102540] border border-[#394B61] space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#394B61] pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#F27C36]" />
                <h3 className="text-base font-black text-white">
                  Configuración Fiscal del Emisor y PAC
                </h3>
              </div>
              <button
                type="button"
                onClick={handleTestPac}
                disabled={testingPac}
                className="px-3.5 py-2 rounded-xl bg-[#182F4F] hover:bg-[#394B61] text-white border border-[#394B61] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testingPac ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>Probar Conexión PAC</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Proveedor PAC de Timbrado
                </label>
                <select
                  value={config.provider}
                  onChange={(e) =>
                    setConfig({ ...config, provider: e.target.value as BillingProvider })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                >
                  <option value="facturapi">Facturapi (Recomendado — CFDI 4.0)</option>
                  <option value="facturama">Facturama (API CFDI 4.0)</option>
                  <option value="manual">Solo Registro Manual (sin PAC)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Ambiente de Timbrado
                </label>
                <select
                  value={config.mode}
                  onChange={(e) =>
                    setConfig({ ...config, mode: e.target.value as BillingMode })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                >
                  <option value="sandbox">Pruebas / Sandbox (sin validez fiscal)</option>
                  <option value="production">Producción (timbrado real ante el SAT)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  RFC Emisor (LUMESA)
                </label>
                <input
                  type="text"
                  maxLength={13}
                  value={config.emitterRfc}
                  onChange={(e) =>
                    setConfig({ ...config, emitterRfc: e.target.value.toUpperCase() })
                  }
                  placeholder="Ej. LUM010203ABC"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Razón Social Emisor
                </label>
                <input
                  type="text"
                  value={config.emitterName}
                  onChange={(e) => setConfig({ ...config, emitterName: e.target.value })}
                  placeholder="Nombre legal ante el SAT"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Régimen Fiscal Emisor
                </label>
                <select
                  value={config.emitterTaxRegime}
                  onChange={(e) =>
                    setConfig({ ...config, emitterTaxRegime: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                >
                  {SAT_TAX_REGIMES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    C.P. Expedición
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={config.emitterPostalCode}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        emitterPostalCode: e.target.value.replace(/\D/g, '').slice(0, 5)
                      })
                    }
                    placeholder="78000"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Serie CFDI
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={config.series}
                    onChange={(e) =>
                      setConfig({ ...config, series: e.target.value.toUpperCase() })
                    }
                    placeholder="F"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  ClaveProdServ SAT por Defecto (8 dígitos)
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={config.defaultProductKey}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      defaultProductKey: e.target.value.replace(/\D/g, '').slice(0, 8)
                    })
                  }
                  placeholder="43212100"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Sugeridas: 43212100 (Impresoras) · 44103103 (Tóner) · 81111812 (Mantenimiento)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    ClaveUnidad SAT
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={config.defaultUnitKey}
                    onChange={(e) =>
                      setConfig({ ...config, defaultUnitKey: e.target.value.toUpperCase() })
                    }
                    placeholder="H87"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-[#F27C36]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Unidad
                  </label>
                  <input
                    type="text"
                    value={config.defaultUnitName}
                    onChange={(e) =>
                      setConfig({ ...config, defaultUnitName: e.target.value })
                    }
                    placeholder="Pieza"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Forma de Pago por Defecto
                </label>
                <select
                  value={config.defaultPaymentForm}
                  onChange={(e) =>
                    setConfig({ ...config, defaultPaymentForm: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                >
                  {SAT_PAYMENT_FORMS.map((f) => (
                    <option key={f.code} value={f.code}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Correo Copia a Contabilidad (Opcional)
                </label>
                <input
                  type="email"
                  value={config.accountantEmail || ''}
                  onChange={(e) =>
                    setConfig({ ...config, accountantEmail: e.target.value })
                  }
                  placeholder="contadora@lumesa.com"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={config.autoEmailOnStamp}
                onChange={(e) =>
                  setConfig({ ...config, autoEmailOnStamp: e.target.checked })
                }
                className="rounded border-slate-500"
              />
              <span>Enviar PDF y XML automáticamente por correo al cliente al timbrar</span>
            </label>

            <div className="flex justify-end pt-2 border-t border-[#394B61]">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-black flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                {savingConfig ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Guardar Configuración Fiscal</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Right: Server-Side PAC Secrets Status & Setup Guide */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl bg-[#102540] border border-[#394B61] space-y-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h4 className="text-sm font-black text-white">
                  Estado de Llaves Seguras en Servidor
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Por seguridad fiscal, las llaves API de tu PAC y los Sellos Digitales (CSD) <strong>nunca</strong> se guardan en el navegador. Los CSD se suben directamente en el portal de tu PAC y la llave API se agrega como Variable de Entorno en Vercel o Hostinger.
              </p>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-[#0B1B30] border border-[#394B61] flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-white">FACTURAPI_API_KEY</div>
                    <div className="text-[11px] text-slate-400">
                      {credentials?.facturapiConfigured
                        ? `${credentials.facturapiMasked} (${credentials.facturapiKeyMode === 'production' ? 'Producción' : 'Pruebas'})`
                        : 'No configurada en el servidor'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      credentials?.facturapiConfigured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {credentials?.facturapiConfigured ? 'Activa' : 'Pendiente'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#0B1B30] border border-[#394B61] flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-white">FACTURAMA_USER / PASSWORD</div>
                    <div className="text-[11px] text-slate-400">
                      {credentials?.facturamaConfigured
                        ? `Usuario ${credentials.facturamaMasked}`
                        : 'No configuradas en el servidor'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      credentials?.facturamaConfigured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {credentials?.facturamaConfigured ? 'Activa' : 'Pendiente'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#102540] border border-[#394B61] space-y-2.5 text-xs text-slate-300">
              <h4 className="text-sm font-black text-white">
                Pasos rápidos para activar timbrado real
              </h4>
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>
                  Crea tu cuenta en{' '}
                  <a
                    href="https://www.facturapi.io"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#F27C36] underline inline-flex items-center gap-0.5"
                  >
                    Facturapi.io <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  o{' '}
                  <a
                    href="https://facturama.mx"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#F27C36] underline inline-flex items-center gap-0.5"
                  >
                    Facturama.mx <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  y sube tus Sellos Digitales CSD (<code>.cer</code>, <code>.key</code> y contraseña).
                </li>
                <li>
                  Copia tu <strong>Secret API Key</strong> (Facturapi) o tu <strong>Usuario y Contraseña API</strong> (Facturama) y agrégala en <strong>Vercel → Settings → Environment Variables</strong> (o en Hostinger).
                </li>
                <li>
                  Regresa aquí, guarda los datos fiscales de tu empresa y pulsa <strong>Probar Conexión PAC</strong>.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ENVIAR / REENVIAR FACTURA POR CORREO                           */}
      {/* ===================================================================== */}
      {emailModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEmailModalInvoice(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />
          <form
            onSubmit={handleSendInvoiceEmail}
            className="relative z-10 w-full max-w-md p-6 rounded-2xl bg-[#102540] border border-[#394B61] text-white space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-black flex items-center gap-2">
              <Send className="w-4 h-4 text-[#F27C36]" />
              <span>Enviar Factura (PDF + XML)</span>
            </h3>
            <p className="text-xs text-slate-300">
              Factura <strong>{emailModalInvoice.series}-{emailModalInvoice.folioNumber}</strong> (Pedido{' '}
              <span className="font-mono">{emailModalInvoice.orderId}</span>). El proveedor PAC enviará el PDF y el XML oficiales al correo indicado.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Correo electrónico destino
              </label>
              <input
                type="email"
                required
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                placeholder="cliente@empresa.com"
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-[#F27C36]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEmailModalInvoice(null)}
                className="px-4 py-2 rounded-xl bg-[#182F4F] text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={sendingEmail}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {sendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Enviar ahora</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CANCELAR CFDI ANTE EL SAT                                      */}
      {/* ===================================================================== */}
      {cancelModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setCancelModalInvoice(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />
          <form
            onSubmit={handleCancelInvoice}
            className="relative z-10 w-full max-w-md p-6 rounded-2xl bg-[#102540] border border-rose-800 text-white space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-black text-rose-300 flex items-center gap-2">
              <XCircle className="w-5 h-5" />
              <span>Cancelar CFDI 4.0 ante el SAT</span>
            </h3>
            <p className="text-xs text-slate-300">
              UUID: <span className="font-mono text-white">{cancelModalInvoice.uuid}</span>
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Motivo de Cancelación SAT
              </label>
              <select
                value={cancelMotive}
                onChange={(e) => setCancelMotive(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs text-white focus:outline-none focus:border-rose-500"
              >
                {SAT_CANCEL_MOTIVES.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            {cancelMotive === '01' && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  UUID de la Factura Sustituta *
                </label>
                <input
                  type="text"
                  required
                  value={cancelSubUuid}
                  onChange={(e) => setCancelSubUuid(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B1B30] border border-[#394B61] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalInvoice(null)}
                className="px-4 py-2 rounded-xl bg-[#182F4F] text-slate-300 text-xs font-bold cursor-pointer"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {cancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                <span>Confirmar Cancelación</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
