import { CartItem, DiscountCoupon, PaymentConfig, Product, ProductListingType } from '../types';

export function getProductListingType(product: Product): ProductListingType {
  if (product.listingType === 'venta' || product.listingType === 'renta' || product.listingType === 'ambos') {
    return product.listingType;
  }
  const specListing = (product.specs as unknown as Record<string, unknown> | undefined)?.listingType;
  if (specListing === 'venta' || specListing === 'renta' || specListing === 'ambos') {
    return specListing;
  }
  const hasRentalPrice = Boolean(product.rentalPriceMonthly && product.rentalPriceMonthly > 0);
  const hasSalePrice = Boolean(product.price && product.price > 0);
  if (hasRentalPrice && !hasSalePrice) return 'renta';
  if (hasRentalPrice && hasSalePrice) return 'ambos';
  return 'venta';
}

export function allowsSale(product: Product): boolean {
  const mode = getProductListingType(product);
  return mode === 'venta' || mode === 'ambos';
}

export function allowsRent(product: Product): boolean {
  const mode = getProductListingType(product);
  return mode === 'renta' || mode === 'ambos';
}

export function getListingTypeLabel(mode: ProductListingType): string {
  if (mode === 'renta') return 'Solo Renta';
  if (mode === 'ambos') return 'Venta y Renta';
  return 'Solo Venta';
}

export function getProductBrandAndModel(product: Product): string {
  const rawName = (product.name || '').trim();
  if (!rawName) return 'Kyocera';
  if (/kyocera/i.test(rawName)) return rawName;
  return `Kyocera ${rawName}`;
}

export function formatWhatsAppPhone(phone = '524448123000'): string {
  const cleanDigits = (phone || '524448123000').replace(/\D/g, '') || '524448123000';
  if (cleanDigits.length === 10) return `52${cleanDigits}`;
  return cleanDigits;
}

export function buildRentalWhatsAppUrl(product: Product, whatsappPhone = '524448123000'): string {
  const normalizedPhone = formatWhatsAppPhone(whatsappPhone);
  const brandAndModel = getProductBrandAndModel(product);
  const message = `Hola, estoy interesado en la renta del equipo ${brandAndModel}. Me gustaría recibir más información.`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export function buildPurchaseWhatsAppUrl(product: Product, whatsappPhone = '524448123000'): string {
  const normalizedPhone = formatWhatsAppPhone(whatsappPhone);
  const brandAndModel = getProductBrandAndModel(product);
  const message = `Hola, estoy interesado en la compra del equipo ${brandAndModel}. Me gustaría recibir más información.`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: DiscountCoupon;
  discountAmount: number;
  message: string;
}

export function validateAndApplyCoupon(
  rawCode: string,
  coupons: DiscountCoupon[] = [],
  subtotal: number
): CouponValidationResult {
  const code = (rawCode || '').trim().toUpperCase();
  if (!code) {
    return { valid: false, discountAmount: 0, message: 'Ingresa un código de cupón.' };
  }

  const matched = coupons.find((c) => c.code.trim().toUpperCase() === code);
  if (!matched) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Cupón no válido o inexistente.'
    };
  }

  if (!matched.active) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Este cupón se encuentra desactivado.'
    };
  }

  if (matched.expiryDate) {
    const expiry = new Date(`${matched.expiryDate}T23:59:59`);
    if (!Number.isNaN(expiry.getTime()) && expiry.getTime() < Date.now()) {
      return {
        valid: false,
        discountAmount: 0,
        message: 'Este cupón ya venció.'
      };
    }
  }

  if (matched.maxUses && matched.maxUses > 0 && matched.usesCount >= matched.maxUses) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Este cupón alcanzó el límite máximo de usos.'
    };
  }

  if (matched.minPurchase && subtotal < matched.minPurchase) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Compra mínima de $${matched.minPurchase.toLocaleString('es-MX')} MXN para aplicar este cupón.`
    };
  }

  const isPercentage =
    matched.discountType === 'percentage' || matched.discountType === 'porcentaje';
  const rawDiscount = isPercentage
    ? (subtotal * matched.discountValue) / 100
    : matched.discountValue;
  const discountAmount = Math.min(subtotal, Math.max(0, Math.round(rawDiscount * 100) / 100));

  const label = isPercentage
    ? `${matched.discountValue}% de descuento`
    : `$${matched.discountValue.toLocaleString('es-MX')} MXN de descuento`;

  return {
    valid: true,
    coupon: matched,
    discountAmount,
    message: `Cupón ${matched.code} aplicado (${label}).`
  };
}

export interface CalculatedOrderTotals {
  rawSubtotal: number;
  discountAmount: number;
  subtotalAfterDiscount: number;
  tax: number;
  shipping: number;
  shippingFreeReason?: string;
  total: number;
  totalUnits: number;
}

export function calculateOrderTotals(
  items: CartItem[],
  paymentConfig?: PaymentConfig,
  appliedCoupon?: DiscountCoupon,
  shippingCity?: string
): CalculatedOrderTotals {
  const totalUnits = items.reduce((acc, it) => acc + it.quantity, 0);
  const rawSubtotal = items.reduce((sum, item) => {
    const unitPrice =
      item.acquisitionType === 'renta' && item.product.rentalPriceMonthly
        ? item.product.rentalPriceMonthly
        : item.product.price;
    return sum + unitPrice * item.quantity;
  }, 0);

  let discountAmount = 0;
  if (appliedCoupon && rawSubtotal > 0) {
    const res = validateAndApplyCoupon(appliedCoupon.code, [appliedCoupon], rawSubtotal);
    if (res.valid) {
      discountAmount = res.discountAmount;
    }
  }

  const subtotalAfterDiscount = Math.max(0, rawSubtotal - discountAmount);
  const tax = Math.round(subtotalAfterDiscount * 0.16 * 100) / 100;

  let shipping = 0;
  let shippingFreeReason: string | undefined;
  const shipCfg = paymentConfig?.shippingConfig;
  if (rawSubtotal > 0 && shipCfg) {
    const normalizedCity = (shippingCity || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const isLocalSLP =
      normalizedCity.includes('san luis potosi') ||
      normalizedCity === 'slp' ||
      normalizedCity.includes('soledad de graciano');

    if (shipCfg.localCityFreeShipping && isLocalSLP) {
      shipping = 0;
      shippingFreeReason = 'Envío local sin costo en San Luis Potosí';
    } else if (
      shipCfg.freeShippingThreshold > 0 &&
      subtotalAfterDiscount >= shipCfg.freeShippingThreshold
    ) {
      shipping = 0;
      shippingFreeReason = `Envío gratis en compras desde $${shipCfg.freeShippingThreshold.toLocaleString('es-MX')} MXN`;
    } else {
      shipping = Math.max(0, Number(shipCfg.standardShippingCost) || 0);
    }
  }

  const total = Math.round((subtotalAfterDiscount + tax + shipping) * 100) / 100;

  return {
    rawSubtotal,
    discountAmount,
    subtotalAfterDiscount,
    tax,
    shipping,
    shippingFreeReason,
    total,
    totalUnits
  };
}

const SUPABASE_DATASHEETS_BASE =
  'https://mzxmiwvesflacxxerlxl.supabase.co/storage/v1/object/public/fichas%20tecnicas/';

const OFFICIAL_KYOCERA_DATASHEETS: Record<string, string> = {
  'ecosysm2540dw': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('ECOSYS_M2540dw_Spec_Sheet_ES (2) (1).pdf')}`,
  'ecosysma3500cix': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS_MA3500cix_MX_V2_27062024 (1).pdf')}`,
  'ecosysma4000wifxl': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS-MA4000wifxL_MX_V2_21052025 (1).pdf')}`,
  'ecosysma4000xl': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS-MA4000xL_MX_19032025 (2) (1).pdf')}`,
  'ecosysma4500ix': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS MA4500ix_MX_V2_02102023 (1) (1).pdf')}`,
  'ecosysma5500ifx': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS_MA5500ifx_MX_V3.1_14112025 (1) (1).pdf')}`,
  'ecosyspa4000wx': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS_PA4000wx_MX_03012025 (1).pdf')}`,
  'ecosyspa5500x': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_ECOSYS_PA5500x_MX_20032025 (1) (1).pdf')}`,
  'taskalfa308ci': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_TASKalfa_308ci_MX_V2_24052021 (1).pdf')}`,
  'taskalfamz2501ci': `${SUPABASE_DATASHEETS_BASE}${encodeURIComponent('Especificaciones_TASKalfa_MZ2501ci_MX_V3.1_14112025 (1).pdf')}`
};

function normalizeModelKey(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/kyocera/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Normalizes a Supabase Storage URL. If a Supabase Dashboard preview URL is pasted by an admin
 * (e.g. https://supabase.com/dashboard/project/<ref>/storage/files/buckets/<bucket>?preview=<file>),
 * automatically converts it into its real public Supabase Storage object URL.
 */
export function normalizeSupabaseStorageUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    const dashboardMatch = parsed.pathname.match(
      /^\/dashboard\/project\/([^/]+)\/storage\/(?:files\/)?buckets\/([^/]+)\/?$/
    );
    const previewFile = parsed.searchParams.get('preview');
    if (
      (parsed.hostname === 'supabase.com' || parsed.hostname === 'app.supabase.com') &&
      dashboardMatch &&
      previewFile
    ) {
      const projectRef = dashboardMatch[1];
      const bucket = dashboardMatch[2];
      const cleanPath = previewFile
        .replace(/^\/+/, '')
        .split('/')
        .map((segment) => {
          try {
            return encodeURIComponent(decodeURIComponent(segment));
          } catch {
            return encodeURIComponent(segment);
          }
        })
        .join('/');
      return `https://${projectRef}.supabase.co/storage/v1/object/public/${bucket}/${cleanPath}`;
    }
  } catch {
    // Return raw string if URL parsing fails
  }

  return trimmed;
}

/**
 * Normalizes a datasheet URL. If a Supabase Dashboard preview URL is pasted by an admin,
 * automatically converts it into its corresponding public Supabase Storage URL.
 */
export function normalizeDatasheetUrl(rawUrl?: string): string | undefined {
  const normalized = normalizeSupabaseStorageUrl(rawUrl);
  return normalized || undefined;
}

export function resolveProductDatasheetUrl(
  product: Pick<Product, 'code' | 'name' | 'datasheetUrl'>
): string | undefined {
  const explicitUrl = normalizeDatasheetUrl(product.datasheetUrl);
  if (explicitUrl) return explicitUrl;

  const codeKey = normalizeModelKey(product.code);
  if (codeKey && OFFICIAL_KYOCERA_DATASHEETS[codeKey]) {
    return OFFICIAL_KYOCERA_DATASHEETS[codeKey];
  }

  const nameKey = normalizeModelKey(product.name);
  if (nameKey && OFFICIAL_KYOCERA_DATASHEETS[nameKey]) {
    return OFFICIAL_KYOCERA_DATASHEETS[nameKey];
  }

  for (const [modelKey, url] of Object.entries(OFFICIAL_KYOCERA_DATASHEETS)) {
    if ((codeKey && codeKey.includes(modelKey)) || (nameKey && nameKey.includes(modelKey))) {
      return url;
    }
  }

  return undefined;
}

export function getDatasheetDownloadFilename(product: Pick<Product, 'name' | 'code'>): string {
  const raw = (product.name || product.code || 'Equipo_Kyocera')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `Ficha_Tecnica_${raw || 'Equipo_Kyocera'}.pdf`;
}

export function buildDatasheetDownloadUrl(
  datasheetUrl: string,
  product: Pick<Product, 'name' | 'code'>
): string {
  const filename = getDatasheetDownloadFilename(product);
  try {
    const parsed = new URL(datasheetUrl);
    if (
      parsed.hostname.endsWith('.supabase.co') &&
      parsed.pathname.includes('/storage/v1/object/public/')
    ) {
      parsed.searchParams.set('download', filename);
      return parsed.toString();
    }
  } catch {
    // Fallback to original URL
  }
  return datasheetUrl;
}

