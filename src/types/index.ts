export type AppSection = 
  | 'inicio'
  | 'nosotros'
  | 'renta_venta'
  | 'hardware'
  | 'software'
  | 'tienda'
  | 'contacto'
  | 'mi_cuenta'
  | 'admin';

export type ProductCategory = 
  | 'todos'
  | 'multifuncionales-a3'
  | 'multifuncionales-a4'
  | 'impresoras'
  | 'produccion'
  | 'consumibles'
  | 'polizas'
  | string;

export interface StoreCategory {
  id: string;
  slug: string;
  name: string;
  description?: string;
  icon?: string;
  order: number;
  active: boolean;
}

export interface ProductSpec {
  velocidad: string;
  formato: string;
  resolucion: string;
  cicloMensual: string;
  volumenRecomendado?: string;
  pantalla?: string;
  memoria?: string;
  funcionesPrincipales?: string;
  consumiblesPrincipales?: string;
  tipoImpresion?: string;
  capacidadPapel: string;
  tipoTinta: string;
  conectividad: string[];
  duplex: boolean;
  red: boolean;
  color: boolean;
  peso?: string;
  dimensiones?: string;
}

export type ProductListingType = 'venta' | 'renta' | 'ambos';

export interface Product {
  id: string;
  name: string;
  code: string;
  category: ProductCategory;
  categoryLabel: string;
  listingType?: ProductListingType;
  price: number;
  rentalPriceMonthly?: number;
  badge?: string;
  shortDescription: string;
  description: string;
  image: string;
  gallery?: string[];
  specs: ProductSpec;
  features: string[];
  active?: boolean;
  inStock: boolean;
  stockQuantity?: number;
  minStockAlert?: number;
  datasheetUrl?: string;
  rating: number;
  reviewsCount: number;
  originalRef?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  acquisitionType: 'compra' | 'renta';
}

export type OrderStatus = 
  | 'pendiente' 
  | 'confirmado' 
  | 'en_proceso' 
  | 'enviado' 
  | 'entregado' 
  | 'cancelado';

export interface OrderDetails {
  orderId: string;
  customerId?: string;
  customerName: string;
  companyName: string;
  rfc: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  paymentMethod: 'contra_entrega' | 'spei' | 'tarjeta' | 'paypal' | 'credito-empresarial' | 'mercadopago' | string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  discountAmount?: number;
  discountCoupon?: string;
  total: number;
  date: string;
  status: OrderStatus;
  trackingNumber?: string;
  notes?: string;
  internalNotes?: string;
  invoiceStatus?: 'pendiente' | 'emitida' | 'cancelada' | 'no_requerida';
  invoicePdfUrl?: string;
  invoiceXmlUrl?: string;
  cfdiUuid?: string;
  invoicePacId?: string;
  billingEmail?: string;
  billingPostalCode?: string;
  invoiceSentAt?: string;
  cfdiUse?: string;
  taxRegime?: string;
  mpPreferenceId?: string;
  mpPaymentId?: string;
  mpStatus?: string;
}

export type BillingProvider = 'facturapi' | 'facturama' | 'manual';
export type BillingMode = 'sandbox' | 'production';

export interface BillingConfig {
  provider: BillingProvider;
  mode: BillingMode;
  emitterRfc: string;
  emitterName: string;
  emitterTaxRegime: string;
  emitterPostalCode: string;
  series: string;
  defaultProductKey: string;
  defaultUnitKey: string;
  defaultUnitName: string;
  defaultPaymentMethod: 'PUE' | 'PPD';
  defaultPaymentForm: string;
  autoEmailOnStamp: boolean;
  accountantEmail?: string;
  updatedAt?: string;
}

export interface CfdiInvoiceRecord {
  id: string;
  orderId: string;
  provider: BillingProvider;
  mode: BillingMode;
  pacInvoiceId: string;
  uuid: string;
  series?: string;
  folioNumber?: string;
  status: 'timbrada' | 'cancelada' | 'error';
  customerRfc: string;
  customerName: string;
  customerTaxRegime: string;
  customerPostalCode: string;
  cfdiUse: string;
  recipientEmail: string;
  paymentForm: string;
  paymentMethod: string;
  subtotal: number;
  tax: number;
  total: number;
  pdfUrl?: string;
  xmlUrl?: string;
  sentToEmail?: string;
  sentAt?: string;
  cancellationMotive?: string;
  cancelledAt?: string;
  createdAt: string;
}

export type ContactLeadStatus = 'nuevo' | 'en_seguimiento' | 'atendido';

export interface ContactLead {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone: string;
  interest: string;
  message: string;
  status: ContactLeadStatus;
  createdAt: string;
}

export interface DiscountCoupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed' | 'porcentaje' | 'monto_fijo';
  discountValue: number;
  minPurchase?: number;
  active: boolean;
  expiryDate?: string;
  usesCount: number;
  maxUses?: number;
}

export interface PaymentConfig {
  mercadoPago: {
    enabled: boolean;
    publicKey: string;
    accessToken?: string;
    sandboxMode: boolean;
    acceptedMethods: {
      creditCard: boolean;
      debitCard: boolean;
      ticketOxxo: boolean;
      spei: boolean;
    };
  };
  bankTransfer: {
    enabled: boolean;
    bankName: string;
    accountHolder: string;
    clabe: string;
    accountNumber?: string;
    rfc: string;
  };
  cashOnDelivery?: {
    enabled: boolean;
    instructions?: string;
  };
  shippingConfig: {
    freeShippingThreshold: number;
    standardShippingCost: number;
    localCityFreeShipping: boolean;
    estimatedDays: string;
  };
}

export interface HeroSlide {
  id: number;
  tag: string;
  title: string;
  highlightText?: string;
  subtitle: string;
  ctaPrimaryText: string;
  ctaPrimaryAction: string;
  ctaSecondaryText: string;
  ctaSecondaryAction: string;
  badgeText: string;
  imageUrl: string;
  features: string[];
}

export type AdminRole = 'super_admin' | 'admin_web' | 'admin_tienda';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  roleLabel: string;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  companyName?: string;
  rfc?: string;
  taxRegime?: string;
  cfdiUse?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  createdAt?: string;
}

export interface AdminCustomerSummary extends CustomerProfile {
  ordersCount: number;
  totalSpent: number;
  lastOrderDate?: string;
}

export interface ContentVisibility {
  showTrustMetrics?: boolean;
  showQuickPortals?: boolean;
  showQueHacemos?: boolean;
  showSobreNosotros?: boolean;
  showAboutStats?: boolean;
  showSlideImages?: boolean;
  showCoverageMap?: boolean;
  showSoftwareHighlights?: boolean;
  showSoftwareSection?: boolean;
  showCustomerPortal?: boolean;
}

export interface PillarItem {
  id: string;
  title: string;
  description: string;
  icon?: string;
}

export interface AboutModalityItem {
  id: string;
  title: string;
  description: string;
  icon?: 'renta' | 'venta' | string;
}

export interface SoftwareModuleItem {
  id: string;
  title: string;
  tagline: string;
  activeModule?: string;
  description: string;
  icon: string;
  benefits: string[];
}

export interface HardwareCategoryInfo {
  id: 'a3' | 'a4' | 'impresoras' | 'produccion' | string;
  name: string;
  subtitle: string;
  description: string;
}

export interface WhatsAppButtonConfig {
  label?: string;
  phone?: string;
  defaultMessage?: string;
  enabled?: boolean;
}

export interface FooterLinkItem {
  id: string;
  label: string;
  target: AppSection | string;
}

export interface FooterConfig {
  showBanner?: boolean;
  showBrandColumn?: boolean;
  showSectionsColumn?: boolean;
  showEquiposColumn?: boolean;
  showEmpresaColumn?: boolean;
  showCopyrightBar?: boolean;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerPhone: string;
  bannerWhatsAppText: string;
  bannerWhatsAppUrl?: string;
  description: string;
  address: string;
  schedule: string;
  email: string;
  sectionsTitle: string;
  sectionsLinks?: FooterLinkItem[];
  equiposTitle: string;
  equiposLinks: FooterLinkItem[];
  empresaTitle: string;
  empresaLinks: FooterLinkItem[];
  copyrightText: string;
}

export interface CoverageConfig {
  tag?: string;
  title?: string;
  text?: string;
  ctaText?: string;
}

export interface RentalBenefitItem {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface RentalBenefitsConfig {
  title: string;
  subtitle: string;
  items: RentalBenefitItem[];
}

export interface KnowLumesaCardItem {
  id: string;
  title: string;
  description: string;
  target: AppSection;
}

export interface KnowLumesaConfig {
  title: string;
  cards: KnowLumesaCardItem[];
}

export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface SiteContent {
  _lastUpdated?: number;
  brandLogoUrl?: string;
  splashLogoUrl?: string;
  brandLogoSize?: BrandLogoSize;
  slides: HeroSlide[];
  showTrustMetrics?: boolean;
  visibility?: ContentVisibility;
  trustMetrics: {
    value?: string;
    label: string;
    description: string;
  }[];
  about: {
    badgeText?: string;
    headline: string;
    subheadline: string;
    queHacemosTitle: string;
    queHacemosText: string;
    queHacemosModalities?: AboutModalityItem[];
    queHacemosBullets?: string[];
    queHacemosChips?: string[];
    comoTrabajamosTitle?: string;
    comoTrabajamosText?: string;
    sobreNosotrosTitle: string;
    sobreNosotrosText1: string;
    sobreNosotrosText2: string;
    clientsCount: string;
    experienceYears: string;
    pillars?: PillarItem[];
  };
  rentalBenefits?: RentalBenefitsConfig;
  knowLumesa?: KnowLumesaConfig;
  coverage?: CoverageConfig;
  hardwareSection?: {
    tag?: string;
    title?: string;
    subtitle?: string;
    categories?: HardwareCategoryInfo[];
  };
  softwareSection?: {
    tag?: string;
    title?: string;
    subtitle?: string;
    solutions?: SoftwareModuleItem[];
  };
  whatsappButton?: WhatsAppButtonConfig;
  contact: {
    tag?: string;
    title?: string;
    subtitle?: string;
    whatsappCtaText?: string;
    whatsappMessage?: string;
    emailSectionTitle?: string;
    emailSectionSubtitle?: string;
    contactReasons?: string[];
    messageMaxLength?: number;
    privacyNoticeTitle?: string;
    privacyNoticeContent?: string;
    successTitle?: string;
    successMessage?: string;
    errorMessage?: string;
    cardTitle?: string;
    cardSubtitle?: string;
    phone: string;
    tollFree: string;
    salesEmail: string;
    supportEmail: string;
    address: string;
    schedule: string;
    whatsapp: string;
    formButtonText?: string;
  };
  support: {
    annualPolicyPrice: number;
    responseTime: string;
    modalitySchedule: string;
  };
  storeCategories?: StoreCategory[];
  paymentConfig?: PaymentConfig;
  coupons?: DiscountCoupon[];
  footer?: FooterConfig;
}
