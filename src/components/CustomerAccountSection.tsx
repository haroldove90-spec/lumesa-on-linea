import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  ShoppingBag,
  Lock,
  LogOut,
  RefreshCw,
  CheckCircle2,
  Clock,
  Truck,
  Package,
  XCircle,
  FileText,
  ExternalLink,
  MessageCircle,
  Save,
  AlertCircle,
  Eye,
  EyeOff,
  Store,
  Loader2,
  MapPin,
  Building2
} from 'lucide-react';
import { AppSection, CustomerProfile, OrderDetails, OrderStatus } from '../types';
import { formatWhatsAppPhone } from '../utils/productHelpers';

interface CustomerAccountSectionProps {
  customer: CustomerProfile | null;
  token: string | null;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onProfileUpdated: (updated: CustomerProfile) => void;
  onLogout: () => void;
  onNavigate: (section: AppSection) => void;
  whatsappPhone?: string;
}

const TAX_REGIMES = [
  '601 - General de Ley Personas Morales',
  '603 - Personas Morales con Fines no Lucrativos',
  '605 - Sueldos y Salarios e Ingresos Asimilados a Salarios',
  '612 - Personas Físicas con Actividades Empresariales y Profesionales',
  '621 - Incorporación Fiscal',
  '626 - Régimen Simplificado de Confianza (RESICO)'
];

const CFDI_USES = [
  'G01 - Adquisición de mercancías',
  'G03 - Gastos en general',
  'I04 - Equipo de cómputo y accesorios',
  'I08 - Otra maquinaria y equipo',
  'S01 - Sin efectos fiscales'
];

const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pendiente', label: 'Pendiente' },
  { key: 'confirmado', label: 'Confirmado' },
  { key: 'en_proceso', label: 'En proceso' },
  { key: 'enviado', label: 'Enviado' },
  { key: 'entregado', label: 'Entregado' }
];

function getStepIndex(status: OrderStatus): number {
  const idx = ORDER_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function formatOrderFolio(orderId: string): string {
  const clean = String(orderId || '').trim().replace(/^#+/, '');
  return clean ? `#${clean}` : '#LUMESA';
}

function formatPaymentMethodLabel(method: string): string {
  switch ((method || '').toLowerCase()) {
    case 'contra_entrega':
      return 'Pago contra entrega';
    case 'mercadopago':
      return 'Mercado Pago';
    case 'spei':
      return 'Transferencia SPEI';
    case 'tarjeta':
      return 'Tarjeta';
    case 'paypal':
      return 'PayPal';
    case 'credito-empresarial':
      return 'Orden de Compra / Crédito';
    default:
      return method || 'Por definir';
  }
}

function getStatusBadge(status: OrderStatus) {
  switch (status) {
    case 'confirmado':
      return {
        label: 'Confirmado',
        classes: 'bg-blue-50 text-blue-700 border-blue-200',
        icon: CheckCircle2
      };
    case 'en_proceso':
      return {
        label: 'En proceso',
        classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: Package
      };
    case 'enviado':
      return {
        label: 'Enviado',
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: Truck
      };
    case 'entregado':
      return {
        label: 'Entregado',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: CheckCircle2
      };
    case 'cancelado':
      return {
        label: 'Cancelado',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: XCircle
      };
    default:
      return {
        label: 'Pendiente',
        classes: 'bg-slate-100 text-slate-700 border-slate-200',
        icon: Clock
      };
  }
}

export const CustomerAccountSection: React.FC<CustomerAccountSectionProps> = ({
  customer,
  token,
  onOpenAuth,
  onProfileUpdated,
  onLogout,
  onNavigate,
  whatsappPhone = '524448123000'
}) => {
  const [activeTab, setActiveTab] = useState<'pedidos' | 'perfil' | 'seguridad'>('pedidos');
  const [orders, setOrders] = useState<OrderDetails[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    fullName: customer?.fullName || '',
    phone: customer?.phone || '',
    companyName: customer?.companyName || '',
    rfc: customer?.rfc || '',
    taxRegime: customer?.taxRegime || '',
    cfdiUse: customer?.cfdiUse || '',
    address: customer?.address || '',
    city: customer?.city || 'San Luis Potosí',
    state: customer?.state || 'San Luis Potosí',
    postalCode: customer?.postalCode || ''
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (customer) {
      setProfileForm({
        fullName: customer.fullName || '',
        phone: customer.phone || '',
        companyName: customer.companyName || '',
        rfc: customer.rfc || '',
        taxRegime: customer.taxRegime || '',
        cfdiUse: customer.cfdiUse || '',
        address: customer.address || '',
        city: customer.city || 'San Luis Potosí',
        state: customer.state || 'San Luis Potosí',
        postalCode: customer.postalCode || ''
      });
    }
  }, [customer]);

  const fetchMyOrders = useCallback(async () => {
    if (!token) return;
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await fetch('/api/customer?action=orders', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setOrdersError(data?.error || 'No se pudo consultar tu historial de pedidos.');
        setLoadingOrders(false);
        return;
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setOrdersError('Error de conexión al consultar tus pedidos.');
    } finally {
      setLoadingOrders(false);
    }
  }, [token]);

  useEffect(() => {
    if (customer && token) {
      fetchMyOrders();
    }
  }, [customer, token, fetchMyOrders]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      const res = await fetch('/api/customer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'update_profile',
          ...profileForm
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.customer) {
        setProfileMessage({
          type: 'err',
          text: data?.error || 'No se pudieron guardar los cambios.'
        });
        setSavingProfile(false);
        return;
      }
      onProfileUpdated(data.customer as CustomerProfile);
      setProfileMessage({
        type: 'ok',
        text: 'Perfil, dirección y datos fiscales actualizados correctamente.'
      });
    } catch {
      setProfileMessage({ type: 'err', text: 'Error de red al guardar tu perfil.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPasswordMessage(null);
    if (newPassword.length < 6) {
      setPasswordMessage({
        type: 'err',
        text: 'La nueva contraseña debe tener al menos 6 caracteres.'
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordMessage({ type: 'err', text: 'Las nuevas contraseñas no coinciden.' });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/customer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'change_password',
          currentPassword,
          newPassword
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setPasswordMessage({
          type: 'err',
          text: data?.error || 'No se pudo actualizar tu contraseña.'
        });
        setSavingPassword(false);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage({ type: 'ok', text: 'Contraseña actualizada correctamente.' });
    } catch {
      setPasswordMessage({ type: 'err', text: 'Error de red al cambiar la contraseña.' });
    } finally {
      setSavingPassword(false);
    }
  };

  // Unauthenticated Guest State
  if (!customer || !token) {
    return (
      <section className="py-16 sm:py-24 bg-[#F7F9FC] font-['Plus_Jakarta_Sans',sans-serif]">
        <div className="max-w-lg mx-auto px-4 text-center">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-[#102540] text-[#F47B35] flex items-center justify-center mx-auto">
              <User className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#0B2344]">Mi Cuenta LUMESA</h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Inicia sesión o crea tu cuenta para consultar el estatus de tus pedidos, descargar tus facturas CFDI y guardar tus datos de envío y facturación.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-6 py-3 rounded-full bg-[#F47B35] hover:bg-[#df6822] text-white text-sm font-bold transition shadow-md cursor-pointer"
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-6 py-3 rounded-full bg-[#102540] hover:bg-[#183559] text-white text-sm font-bold transition cursor-pointer"
              >
                Crear Cuenta Gratis
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'entregado' && o.status !== 'cancelado'
  ).length;
  const totalSpent = orders
    .filter((o) => o.status !== 'cancelado')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  return (
    <section className="py-10 sm:py-14 bg-[#F7F9FC] min-h-[70vh] font-['Plus_Jakarta_Sans',sans-serif]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Account Banner Header */}
        <div className="bg-[#102540] text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-md">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-[#1B3A63] border border-[#2D5282] flex items-center justify-center text-[#F47B35] font-extrabold text-xl shrink-0">
              {customer.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#F47B35]">
                Portal de Cliente LUMESA
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold truncate">{customer.fullName}</h1>
              <p className="text-xs sm:text-sm text-slate-300 truncate">{customer.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('tienda')}
              className="px-4 py-2.5 rounded-full bg-[#F47B35] hover:bg-[#df6822] text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>Ir a la Tienda</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('pedidos')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'pedidos'
                ? 'bg-[#102540] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:text-[#102540] border border-slate-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4 text-[#F47B35]" />
            <span>Mis Pedidos ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('perfil')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'perfil'
                ? 'bg-[#102540] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:text-[#102540] border border-slate-200'
            }`}
          >
            <User className="w-4 h-4 text-[#F47B35]" />
            <span>Mi Perfil, Envío y Facturación</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('seguridad')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'seguridad'
                ? 'bg-[#102540] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:text-[#102540] border border-slate-200'
            }`}
          >
            <Lock className="w-4 h-4 text-[#F47B35]" />
            <span>Seguridad</span>
          </button>
        </div>

        {/* TAB 1: MIS PEDIDOS */}
        {activeTab === 'pedidos' && (
          <div className="space-y-6">
            {/* KPI Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total de Pedidos
                </p>
                <p className="text-2xl font-extrabold text-[#0B2344] mt-1 tabular-nums">
                  {orders.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Pedidos en Seguimiento
                </p>
                <p className="text-2xl font-extrabold text-[#F47B35] mt-1 tabular-nums">
                  {activeOrdersCount}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Comprado
                </p>
                <p className="text-2xl font-extrabold text-[#0B2344] mt-1 tabular-nums">
                  ${totalSpent.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#0B2344]">Historial y Estatus de Pedidos</h2>
              <button
                type="button"
                onClick={fetchMyOrders}
                disabled={loadingOrders}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#F47B35] text-xs font-bold text-[#102540] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#F47B35] ${loadingOrders ? 'animate-spin' : ''}`} />
                <span>Actualizar Estatus</span>
              </button>
            </div>

            {ordersError && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                <span>{ordersError}</span>
              </div>
            )}

            {loadingOrders ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#F47B35] mx-auto mb-3" />
                <p className="text-sm text-slate-500">Consultando tus pedidos en tiempo real...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
                <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                <div>
                  <h3 className="text-base font-bold text-[#0B2344]">Aún no tienes pedidos registrados</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Explora nuestro catálogo de equipos de impresión y consumibles para realizar tu primera compra.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('tienda')}
                  className="px-6 py-2.5 rounded-full bg-[#F47B35] hover:bg-[#df6822] text-white text-sm font-bold transition cursor-pointer"
                >
                  Explorar Equipos
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {orders.map((order) => {
                  const badge = getStatusBadge(order.status);
                  const BadgeIcon = badge.icon;
                  const stepIdx = getStepIndex(order.status);
                  const cleanPhone = formatWhatsAppPhone(whatsappPhone);
                  const folioDisplay = formatOrderFolio(order.orderId);
                  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                    `Hola LUMESA, quiero consultar el seguimiento de mi pedido ${folioDisplay}.`
                  )}`;

                  return (
                    <article
                      key={order.orderId}
                      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
                    >
                      {/* Top Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-base font-extrabold text-[#0B2344] font-mono">
                              {folioDisplay}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${badge.classes}`}
                            >
                              <BadgeIcon className="w-3.5 h-3.5" />
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Fecha: {order.date} · Pago:{' '}
                            <span className="font-semibold text-[#0B2344]">
                              {formatPaymentMethodLabel(order.paymentMethod)}
                            </span>
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-xs text-slate-500">Total del Pedido</p>
                          <p className="text-lg font-extrabold text-[#0B2344] tabular-nums">
                            ${Number(order.total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                          </p>
                        </div>
                      </div>

                      {/* 5-Step Status Timeline (Hidden if cancelled) */}
                      {order.status !== 'cancelado' && (
                        <div className="py-2">
                          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                            {ORDER_STEPS.map((step, idx) => {
                              const completed = idx <= stepIdx;
                              const isCurrent = idx === stepIdx;
                              return (
                                <div key={step.key} className="flex flex-col items-center text-center">
                                  <div className="w-full flex items-center">
                                    <div
                                      className={`h-1.5 flex-1 rounded-full ${
                                        idx === 0
                                          ? 'bg-transparent'
                                          : completed
                                          ? 'bg-[#F47B35]'
                                          : 'bg-slate-200'
                                      }`}
                                    />
                                    <div
                                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                        isCurrent
                                          ? 'bg-[#F47B35] text-white ring-4 ring-[#F47B35]/20'
                                          : completed
                                          ? 'bg-[#102540] text-white'
                                          : 'bg-slate-200 text-slate-500'
                                      }`}
                                    >
                                      {idx + 1}
                                    </div>
                                    <div
                                      className={`h-1.5 flex-1 rounded-full ${
                                        idx === ORDER_STEPS.length - 1
                                          ? 'bg-transparent'
                                          : idx < stepIdx
                                          ? 'bg-[#F47B35]'
                                          : 'bg-slate-200'
                                      }`}
                                    />
                                  </div>
                                  <span
                                    className={`text-[10px] sm:text-xs mt-1.5 font-semibold leading-tight ${
                                      isCurrent
                                        ? 'text-[#F47B35] font-bold'
                                        : completed
                                        ? 'text-[#0B2344]'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {step.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Ordered Items */}
                      <div className="bg-[#F8FAFC] rounded-2xl p-4 space-y-2.5 border border-slate-100">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Productos incluidos
                        </p>
                        {Array.isArray(order.items) && order.items.length > 0 ? (
                          order.items.map((item, idx) => (
                            <div
                              key={`${order.orderId}-item-${idx}`}
                              className="flex items-center justify-between gap-3 text-xs sm:text-sm"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-[#0B2344]">
                                  {item.quantity}x {item.product?.name || 'Equipo'}
                                </span>
                                <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold uppercase">
                                  {item.acquisitionType === 'renta' ? 'Renta' : 'Compra'}
                                </span>
                              </div>
                              <span className="font-semibold text-slate-700 shrink-0 tabular-nums">
                                $
                                {(
                                  (item.acquisitionType === 'renta' && item.product?.rentalPriceMonthly
                                    ? item.product.rentalPriceMonthly
                                    : item.product?.price || 0) * item.quantity
                                ).toLocaleString('es-MX')}
                              </span>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-slate-500">Detalle de artículos registrado en el pedido.</p>
                        )}
                      </div>

                      {/* Tracking + Invoices + WhatsApp Action Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {order.trackingNumber && (
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                              <Truck className="w-4 h-4 text-[#F47B35]" />
                              <span>Guía de envío: {order.trackingNumber}</span>
                            </div>
                          )}

                          {order.invoicePdfUrl && (
                            <a
                              href={order.invoicePdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF5FC] border border-[#C7D9EC] text-[#102540] hover:border-[#F47B35] text-xs font-bold transition"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#F47B35]" />
                              <span>Factura PDF</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}

                          {order.invoiceXmlUrl && (
                            <a
                              href={order.invoiceXmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 hover:border-[#F47B35] text-xs font-bold transition"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#102540]" />
                              <span>Factura XML</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shrink-0"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Ayuda sobre este pedido</span>
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MI PERFIL, ENVÍO Y FACTURACIÓN */}
        {activeTab === 'perfil' && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6"
          >
            <div>
              <h2 className="text-lg font-extrabold text-[#0B2344]">
                Datos de Contacto, Envío y Facturación CFDI
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Esta información se autocompletará automáticamente cada vez que realices una compra en LUMESA.
              </p>
            </div>

            {/* Datos personales */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B35]">
                <User className="w-4 h-4" />
                <span>Información de Contacto</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre completo *</label>
                  <input
                    type="text"
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Correo electrónico</label>
                  <input
                    type="email"
                    disabled
                    value={customer.email}
                    className="w-full text-sm bg-slate-100 text-slate-500 px-3.5 py-2.5 rounded-xl border border-slate-200 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Dirección de entrega */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B35]">
                <MapPin className="w-4 h-4" />
                <span>Dirección de Entrega Predeterminada</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Calle, número y colonia
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Av. Venustiano Carranza #1234, Col. Tequisquiapan"
                    value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ciudad</label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Estado</label>
                    <input
                      type="text"
                      value={profileForm.state}
                      onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                      className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Código Postal</label>
                    <input
                      type="text"
                      maxLength={10}
                      placeholder="78000"
                      value={profileForm.postalCode}
                      onChange={(e) => setProfileForm({ ...profileForm, postalCode: e.target.value })}
                      className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Datos fiscales */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B35]">
                <Building2 className="w-4 h-4" />
                <span>Datos Fiscales (CFDI 4.0 — Opcional)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Razón Social o Empresa
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Comercializadora Potosina S.A. de C.V."
                    value={profileForm.companyName}
                    onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">RFC</label>
                  <input
                    type="text"
                    maxLength={13}
                    placeholder="XAXX010101000"
                    value={profileForm.rfc}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, rfc: e.target.value.toUpperCase() })
                    }
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Régimen Fiscal</label>
                  <select
                    value={profileForm.taxRegime}
                    onChange={(e) => setProfileForm({ ...profileForm, taxRegime: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  >
                    <option value="">Seleccionar régimen...</option>
                    {TAX_REGIMES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Uso de CFDI</label>
                  <select
                    value={profileForm.cfdiUse}
                    onChange={(e) => setProfileForm({ ...profileForm, cfdiUse: e.target.value })}
                    className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                  >
                    <option value="">Seleccionar uso de CFDI...</option>
                    {CFDI_USES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {profileMessage && (
              <div
                className={`p-3.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
                  profileMessage.type === 'ok'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                {profileMessage.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                )}
                <span>{profileMessage.text}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-3 rounded-full bg-[#F47B35] hover:bg-[#df6822] text-white text-sm font-bold flex items-center gap-2 shadow-md transition cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Guardar Cambios del Perfil</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: SEGURIDAD */}
        {activeTab === 'seguridad' && (
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs max-w-xl space-y-5"
          >
            <div>
              <h2 className="text-lg font-extrabold text-[#0B2344]">Cambiar Contraseña</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Tu contraseña se almacena cifrada en nuestros servidores.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Contraseña actual *</label>
              <div className="relative">
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full text-sm bg-slate-50 pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd((p) => !p)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nueva contraseña *</label>
              <div className="relative">
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Mínimo 6 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full text-sm bg-slate-50 pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((p) => !p)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Confirmar nueva contraseña *
              </label>
              <input
                type={showNewPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full text-sm bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white"
              />
            </div>

            {passwordMessage && (
              <div
                className={`p-3.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
                  passwordMessage.type === 'ok'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                {passwordMessage.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                )}
                <span>{passwordMessage.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="px-6 py-2.5 rounded-full bg-[#102540] hover:bg-[#1a3960] text-white text-sm font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {savingPassword ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Actualizando...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-[#F47B35]" />
                  <span>Actualizar Contraseña</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};
