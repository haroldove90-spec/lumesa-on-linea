import React, { useState } from 'react';
import { 
  X, 
  Receipt, 
  Truck, 
  CheckCircle2, 
  Clock, 
  Send, 
  Printer, 
  Building2, 
  Save, 
  AlertCircle
} from 'lucide-react';
import { OrderDetails, OrderStatus } from '../../types';
import { formatWhatsAppPhone } from '../../utils/productHelpers';

interface OrderDetailModalProps {
  order: OrderDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus: (
    orderId: string, 
    status: OrderStatus, 
    trackingNumber?: string,
    invoiceStatus?: 'pendiente' | 'emitida' | 'cancelada' | 'no_requerida',
    invoicePdfUrl?: string,
    invoiceXmlUrl?: string,
    internalNotes?: string
  ) => void;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  isOpen,
  onClose,
  onUpdateStatus
}) => {
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus>(order?.status || 'pendiente');
  const [tracking, setTracking] = useState<string>(order?.trackingNumber || '');
  const [invoiceStatus, setInvoiceStatus] = useState<'pendiente' | 'emitida' | 'cancelada' | 'no_requerida'>(order?.invoiceStatus || 'pendiente');
  const [invoicePdfUrl, setInvoicePdfUrl] = useState<string>(order?.invoicePdfUrl || '');
  const [invoiceXmlUrl, setInvoiceXmlUrl] = useState<string>(order?.invoiceXmlUrl || '');
  const [internalNotes, setInternalNotes] = useState<string>(order?.internalNotes || '');

  React.useEffect(() => {
    if (order) {
      setSelectedStatus(order.status);
      setTracking(order.trackingNumber || '');
      setInvoiceStatus(order.invoiceStatus || 'pendiente');
      setInvoicePdfUrl(order.invoicePdfUrl || '');
      setInvoiceXmlUrl(order.invoiceXmlUrl || '');
      setInternalNotes(order.internalNotes || '');
    }
  }, [order]);

  if (!isOpen || !order) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStatus(order.orderId, selectedStatus, tracking, invoiceStatus, invoicePdfUrl, invoiceXmlUrl, internalNotes);
    onClose();
  };

  const getWhatsAppUpdateLink = () => {
    const statusTextMap: Record<OrderStatus, string> = {
      pendiente:
        order.paymentMethod === 'contra_entrega'
          ? 'ha sido registrado con modalidad de pago contra entrega.'
          : 'está pendiente de pago.',
      confirmado: 'ha sido confirmado.',
      en_proceso: 'está siendo preparado en nuestro almacén de San Luis Potosí.',
      enviado: `ha sido enviado con número de guía: ${tracking || 'Por asignar'}.`,
      entregado: 'ha sido entregado con éxito.',
      cancelado: 'ha sido cancelado.'
    };

    const text = `Hola ${order.customerName}, le informamos de LUMESA Kyocera México que su pedido con folio ${order.orderId} ${statusTextMap[selectedStatus]} Total: $${order.total.toLocaleString('es-MX')} MXN. Estamos a sus órdenes.`;
    return `https://wa.me/${formatWhatsAppPhone(order.phone)}?text=${encodeURIComponent(text)}`;
  };

  const statusColors: Record<OrderStatus, { bg: string; text: string; border: string }> = {
    pendiente: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
    confirmado: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
    en_proceso: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
    enviado: { bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/30' },
    entregado: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30' },
    cancelado: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity" 
      />

      {/* Centered Modal Window */}
      <div className="relative bg-black text-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[94vh] sm:max-h-[90vh] overflow-hidden border border-neutral-800 z-10 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header - Sticky */}
        <div className="shrink-0 bg-neutral-950 px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between border-b border-neutral-800">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-blue-500 shrink-0">
              <Receipt className="w-5 h-5 text-blue-500" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base md:text-lg font-bold text-white truncate">
                Gestión de Pedido: <span className="font-mono text-blue-400">{order.orderId}</span>
              </h3>
              <p className="text-[11px] sm:text-xs text-neutral-400 truncate">
                Registrado el {order.date}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-900 transition shrink-0 ml-2"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 p-4 sm:p-6 md:p-8 space-y-5">
          
          {/* Customer & Billing Info */}
          <div className="p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <span className="font-bold text-white uppercase tracking-wider text-[11px]">
                Datos del Cliente y Facturación (CFDI 4.0)
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusColors[order.status].bg} ${statusColors[order.status].text} ${statusColors[order.status].border}`}>
                Estado: {order.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-neutral-500 block">Cliente:</span>
                <span className="font-bold text-white">{order.customerName}</span>
                <div className="text-neutral-400">{order.companyName}</div>
              </div>

              <div>
                <span className="text-neutral-500 block">RFC / Fiscal:</span>
                <span className="font-mono text-white font-bold">{order.rfc || 'No capturado'}</span>
                {order.cfdiUse && <div className="text-[11px] text-neutral-400">Uso: {order.cfdiUse}</div>}
                {order.taxRegime && <div className="text-[11px] text-neutral-400">Régimen: {order.taxRegime}</div>}
                {order.billingEmail && <div className="text-[11px] text-neutral-400">Correo CFDI: {order.billingEmail}</div>}
                {order.cfdiUuid && (
                  <div className="text-[10px] font-mono text-emerald-400 mt-0.5 break-all">
                    UUID SAT: {order.cfdiUuid}
                  </div>
                )}
              </div>

              <div>
                <span className="text-neutral-500 block">Contacto:</span>
                <span className="text-neutral-300">{order.phone}</span>
                <div className="text-neutral-400">{order.email}</div>
              </div>

              <div>
                <span className="text-neutral-500 block">Dirección de Entrega:</span>
                <span className="text-neutral-300">{order.address}, {order.city}, {order.state} CP {order.postalCode}</span>
              </div>

              <div className="sm:col-span-2 pt-1 flex flex-wrap items-center gap-2">
                <span className="text-neutral-500">Método de Pago:</span>
                <span
                  className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] border ${
                    order.paymentMethod === 'contra_entrega'
                      ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                      : 'bg-neutral-950 border-neutral-700 text-blue-300'
                  }`}
                >
                  {order.paymentMethod === 'contra_entrega'
                    ? 'Pago contra entrega'
                    : order.paymentMethod === 'mercadopago'
                      ? 'Mercado Pago'
                      : order.paymentMethod === 'spei'
                        ? 'Transferencia SPEI'
                        : order.paymentMethod === 'tarjeta'
                          ? 'Tarjeta'
                          : order.paymentMethod === 'paypal'
                            ? 'PayPal'
                            : 'Orden de Compra / Crédito'}
                </span>
                {order.mpPaymentId && (
                  <span className="px-2 py-0.5 rounded bg-[#009EE3]/15 border border-[#009EE3]/40 text-[#5CC8FF] font-mono font-bold text-[10px]">
                    MP Pago #{order.mpPaymentId}
                  </span>
                )}
                {order.mpStatus && (
                  <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-700 text-neutral-200 font-semibold text-[10px] uppercase">
                    MP: {order.mpStatus}
                  </span>
                )}
              </div>
            </div>

            {order.discountCoupon && (
              <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-xs">
                <span className="text-emerald-400 font-bold">Cupón aplicado: <code className="bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/60 font-mono text-emerald-300">{order.discountCoupon}</code></span>
                <span className="text-emerald-400 font-mono font-bold">-${(order.discountAmount || 0).toLocaleString('es-MX')} MXN</span>
              </div>
            )}

            {order.notes && (
              <div className="pt-2 border-t border-neutral-800/80">
                <span className="text-neutral-500 block">Notas del cliente:</span>
                <p className="text-neutral-300 italic">{order.notes}</p>
              </div>
            )}
          </div>

          {/* Items List */}
          <div>
            <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">
              Artículos del Pedido
            </h4>
            <div className="divide-y divide-neutral-800 border border-neutral-800 rounded-2xl overflow-hidden bg-neutral-950">
              {order.items.map((item, index) => {
                const itemPrice = item.acquisitionType === 'renta' && item.product.rentalPriceMonthly 
                  ? item.product.rentalPriceMonthly 
                  : item.product.price;

                return (
                  <div key={index} className="p-3.5 flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-3">
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-10 h-10 object-contain rounded-lg bg-neutral-900 p-1 border border-neutral-800 shrink-0"
                      />
                      <div>
                        <span className="font-bold text-white block">{item.product.name}</span>
                        <span className="text-[11px] text-blue-400">
                          {item.acquisitionType === 'renta' ? 'Modalidad Renta Mensual' : 'Compra Venta'} • Cantidad: {item.quantity}
                        </span>
                      </div>
                    </div>

                    <div className="font-mono text-right font-bold text-white">
                      ${(itemPrice * item.quantity).toLocaleString('es-MX')} MXN
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 flex justify-between items-center text-sm font-black text-white">
              <span>Total Liquidación con IVA:</span>
              <span className="font-mono text-blue-400 text-lg">${order.total.toLocaleString('es-MX')} MXN</span>
            </div>
          </div>

          {/* Status & CFDI Facturación Form */}
          <form onSubmit={handleSave} className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
            <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Truck className="w-4 h-4 text-blue-500" />
              <span>Actualizar Estado de Envío & Facturación CFDI</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  Estado del Pedido:
                </label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as OrderStatus)}
                  className="w-full text-xs sm:text-sm bg-black text-white px-3 py-2.5 rounded-xl border border-neutral-700 focus:outline-none focus:border-blue-500"
                >
                  <option value="pendiente">Pendiente de Pago</option>
                  <option value="confirmado">Pago Confirmado</option>
                  <option value="en_proceso">En Almacén / Preparación</option>
                  <option value="enviado">Enviado con Guía</option>
                  <option value="entregado">Entregado al Cliente</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  Número de Guía / Paquetería:
                </label>
                <input
                  type="text"
                  placeholder="Ej. FEDEX-839210 o En Ruta Local SLP"
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black text-white px-3 py-2.5 rounded-xl border border-neutral-700 focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>
            </div>

            {/* Facturación CFDI 4.0 */}
            <div className="pt-3 border-t border-neutral-800">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-white flex items-center space-x-1.5">
                  <Receipt className="w-3.5 h-3.5 text-blue-400" />
                  <span>Emisión Factura CFDI 4.0:</span>
                </label>
                <select
                  value={invoiceStatus}
                  onChange={(e) => setInvoiceStatus(e.target.value as any)}
                  className="text-xs bg-black text-white px-2.5 py-1 rounded-lg border border-neutral-700 focus:outline-none focus:border-blue-500 font-bold"
                >
                  <option value="pendiente">⏳ Pendiente de Timbrar</option>
                  <option value="emitida">✅ Timbrada y Emitida</option>
                  <option value="cancelada">🚫 Cancelada ante el SAT</option>
                  <option value="no_requerida">❌ No requerida por cliente</option>
                </select>
              </div>
              <p className="text-[11px] text-neutral-400 mb-2.5">
                Para timbrar automáticamente ante el SAT, descargar PDF/XML oficiales o reenviar por correo, usa la pestaña <strong className="text-blue-400">Facturación CFDI 4.0</strong> del panel.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Enlace a Factura PDF:</label>
                  <input
                    type="url"
                    placeholder="https://.../factura.pdf"
                    value={invoicePdfUrl}
                    onChange={(e) => setInvoicePdfUrl(e.target.value)}
                    className="w-full text-xs bg-black text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Enlace a Factura XML:</label>
                  <input
                    type="url"
                    placeholder="https://.../factura.xml"
                    value={invoiceXmlUrl}
                    onChange={(e) => setInvoiceXmlUrl(e.target.value)}
                    className="w-full text-xs bg-black text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Internal Notes */}
            <div className="pt-3 border-t border-neutral-800">
              <label className="block text-xs font-bold text-neutral-300 mb-1">
                Notas Internas de Almacén / Logística (Privadas para LUMESA):
              </label>
              <textarea
                rows={2}
                placeholder="Ej. Equipo verificado con contador en ceros, toner precintado, entrega coordinada con Ing. López..."
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="w-full text-xs bg-black text-white p-2.5 rounded-xl border border-neutral-800 focus:border-blue-500 resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <a
                href={getWhatsAppUpdateLink()}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-emerald-950 text-emerald-300 hover:bg-emerald-900 border border-emerald-700 text-xs font-bold flex items-center space-x-1.5"
              >
                <Send className="w-3.5 h-3.5 text-emerald-400" />
                <span>Notificar al Cliente por WhatsApp</span>
              </a>

              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-700 hover:border-blue-500 text-xs font-bold transition flex items-center space-x-1.5 shadow-md"
              >
                <Save className="w-3.5 h-3.5 text-blue-500" />
                <span>Guardar Estado</span>
              </button>
            </div>
          </form>

        </div>

      </div>
    </div>
  );
};
