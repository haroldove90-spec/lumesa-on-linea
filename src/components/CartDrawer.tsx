import React, { useState, useEffect } from 'react';
import { 
  X, 
  Trash2, 
  Plus, 
  Minus, 
  ShoppingCart, 
  ArrowRight, 
  ShieldCheck, 
  Check, 
  Tag,
  Truck
} from 'lucide-react';
import { CartItem, DiscountCoupon, PaymentConfig } from '../types';
import { calculateOrderTotals, validateAndApplyCoupon } from '../utils/productHelpers';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number, acquisitionType: 'compra' | 'renta') => void;
  onRemoveItem: (productId: string, acquisitionType: 'compra' | 'renta') => void;
  onProceedToCheckout: () => void;
  coupons?: DiscountCoupon[];
  paymentConfig?: PaymentConfig;
  appliedCouponCode?: string;
  onApplyCoupon?: (code: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  coupons = [],
  paymentConfig,
  appliedCouponCode = '',
  onApplyCoupon
}) => {
  const [couponInput, setCouponInput] = useState(appliedCouponCode);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');

  useEffect(() => {
    setCouponInput(appliedCouponCode || '');
    if (!appliedCouponCode) {
      setCouponSuccess('');
    }
  }, [appliedCouponCode, isOpen]);

  if (!isOpen) return null;

  const rawSubtotal = items.reduce((sum, item) => {
    const unitPrice =
      item.acquisitionType === 'renta' && item.product.rentalPriceMonthly
        ? item.product.rentalPriceMonthly
        : item.product.price;
    return sum + unitPrice * item.quantity;
  }, 0);

  const activeCouponValidation = appliedCouponCode
    ? validateAndApplyCoupon(appliedCouponCode, coupons, rawSubtotal)
    : null;
  const activeCoupon = activeCouponValidation?.valid ? activeCouponValidation.coupon : undefined;

  const totals = calculateOrderTotals(items, paymentConfig, activeCoupon);

  const handleApplyCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    setCouponSuccess('');
    const result = validateAndApplyCoupon(couponInput, coupons, rawSubtotal);
    if (result.valid && result.coupon) {
      onApplyCoupon?.(result.coupon.code);
      setCouponSuccess(result.message);
    } else {
      setCouponError(result.message);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponInput('');
    setCouponError('');
    setCouponSuccess('');
    onApplyCoupon?.('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" 
      />

      {/* Floating Centered Cart Window */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[88vh] border border-slate-200 overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header - Fixed/Pinned */}
        <div className="shrink-0 p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="p-2 rounded-xl bg-blue-600 text-white shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold truncate">Carrito de Compras</h3>
              <span className="text-xs text-slate-400 block truncate">
                {items.length} {items.length === 1 ? 'producto' : 'productos'} seleccionados
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0 ml-2"
            aria-label="Cerrar carrito"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Content - Scrollable area */}
        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 p-4 sm:p-6 divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="text-center py-12 sm:py-16">
              <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-4 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                <ShoppingCart className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <h4 className="text-base font-bold text-slate-800 mb-1">Tu carrito está vacío</h4>
              <p className="text-xs text-slate-500 max-w-xs mx-auto mb-6">
                Explora nuestro catálogo de multifuncionales Kyocera, tóner original y pólizas de mantenimiento.
              </p>
              <button
                onClick={onClose}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition shadow-md"
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const unitPrice = item.acquisitionType === 'renta' && item.product.rentalPriceMonthly 
                  ? item.product.rentalPriceMonthly 
                  : item.product.price;
                const itemTotal = unitPrice * item.quantity;

                return (
                  <div 
                    key={`${item.product.id}-${item.acquisitionType}`}
                    className="pt-4 first:pt-0 flex space-x-3 sm:space-x-4"
                  >
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1 shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate pr-2" title={item.product.name}>
                          {item.product.name}
                        </h4>
                        <button
                          onClick={() => onRemoveItem(item.product.id, item.acquisitionType)}
                          className="text-slate-400 hover:text-red-500 transition p-1 shrink-0"
                          title="Eliminar producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between flex-wrap gap-2 mt-2">
                        {/* Quantity selector */}
                        <div className="flex items-center space-x-1.5 bg-slate-100 rounded-lg p-1">
                          <button
                            onClick={() => onUpdateQuantity(item.product.id, Math.max(1, item.quantity - 1), item.acquisitionType)}
                            className="p-1 rounded bg-white text-slate-700 hover:bg-slate-200 transition shadow-xs"
                            aria-label="Disminuir cantidad"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold px-1.5 text-slate-800">{item.quantity}</span>
                          <button
                            disabled={
                              item.product.stockQuantity !== undefined &&
                              item.product.stockQuantity > 0 &&
                              item.quantity >= item.product.stockQuantity
                            }
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1, item.acquisitionType)}
                            className="p-1 rounded bg-white text-slate-700 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-xs"
                            aria-label="Aumentar cantidad"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="text-right">
                          <div className="text-xs sm:text-sm font-black text-slate-900">
                            ${itemTotal.toLocaleString('es-MX')} MXN
                          </div>
                          {item.quantity > 1 && (
                            <div className="text-[10px] text-slate-400">
                              (${unitPrice.toLocaleString('es-MX')} c/u)
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer & Checkout Trigger - Fixed/Pinned at Bottom */}
        {items.length > 0 && (
          <div className="shrink-0 p-3.5 sm:p-5 bg-slate-50 border-t border-slate-200 space-y-3">
            {/* Coupon Form */}
            {activeCoupon ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 text-emerald-700 font-bold min-w-0">
                  <Tag className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono truncate">{activeCoupon.code}</span>
                  <span className="font-medium text-emerald-600 truncate">
                    (-${totals.discountAmount.toLocaleString('es-MX')} MXN)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="text-emerald-700 hover:text-red-600 font-bold text-[11px] shrink-0 cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCouponSubmit} className="flex space-x-2">
                <input
                  type="text"
                  placeholder="Código de cupón"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className="flex-1 text-xs bg-white border border-slate-300 rounded-xl px-3 py-2 uppercase placeholder:normal-case font-mono focus:outline-none focus:border-blue-600 min-w-0"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 cursor-pointer"
                >
                  Aplicar
                </button>
              </form>
            )}

            {couponSuccess && !activeCoupon && (
              <div className="text-xs text-emerald-600 font-semibold flex items-center space-x-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{couponSuccess}</span>
              </div>
            )}
            {couponError && (
              <div className="text-xs text-red-500 font-medium">
                {couponError}
              </div>
            )}

            {/* Price Breakdown */}
            <div className="space-y-1 text-xs text-slate-600 border-t border-slate-200 pt-2.5">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span className="font-semibold text-slate-800">${totals.rawSubtotal.toLocaleString('es-MX')} MXN</span>
              </div>
              {totals.discountAmount > 0 && activeCoupon && (
                <div className="flex justify-between text-emerald-600">
                  <span>Descuento ({activeCoupon.code}):</span>
                  <span className="font-semibold">-${totals.discountAmount.toLocaleString('es-MX')} MXN</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>IVA (16%):</span>
                <span className="font-semibold text-slate-800">${totals.tax.toLocaleString('es-MX')} MXN</span>
              </div>
              <div className="flex justify-between">
                <span>Envío estimado:</span>
                <span className={`font-semibold ${totals.shipping === 0 ? 'text-emerald-600' : 'text-slate-800'}`}>
                  {totals.shipping === 0 ? 'Gratis' : `$${totals.shipping.toLocaleString('es-MX')} MXN`}
                </span>
              </div>
              <div className="flex justify-between text-sm sm:text-base font-extrabold text-slate-900 border-t border-slate-200 pt-1.5">
                <span>Total:</span>
                <span className="text-blue-600">${totals.total.toLocaleString('es-MX')} MXN</span>
              </div>
            </div>

            {/* Checkout Button */}
            <button
              onClick={onProceedToCheckout}
              className="w-full py-3 sm:py-3.5 px-4 rounded-xl bg-black hover:bg-neutral-900 active:bg-neutral-950 text-white font-bold text-xs sm:text-sm tracking-wide border border-neutral-700 hover:border-blue-500 shadow-xl transition flex items-center justify-center space-x-2"
            >
              <span>Proceder al Checkout</span>
              <ArrowRight className="w-4 h-4 text-blue-500" />
            </button>

            <div className="flex flex-col items-center gap-1 text-[11px] text-slate-500">
              {paymentConfig?.cashOnDelivery?.enabled !== false && (
                <div className="inline-flex items-center space-x-1.5 text-emerald-700 font-semibold">
                  <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Pago contra entrega disponible · Paga al recibir</span>
                </div>
              )}
              <div className="flex items-center justify-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">Factura CFDI 4.0 al confirmar su compra</span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
