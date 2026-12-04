import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { SplashScreen } from './components/SplashScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PRODUCTS } from './data/mockData';
import { INITIAL_SITE_CONTENT, INITIAL_ADMIN_USERS, INITIAL_ORDERS, normalizeHeroSlides } from './data/initialContent';
import { 
  fetchSiteContentFromSupabase, 
  saveSiteContentToSupabase,
  fetchProductsFromSupabase,
  saveProductToSupabase,
  saveProductsBatchToSupabase,
  deleteProductFromSupabase,
  deleteAllProductsFromSupabase,
  fetchOrdersFromSupabase,
  saveOrderToSupabase,
  updateOrderStatusInSupabase,
  fetchContactLeadsFromSupabase,
  saveContactLeadToSupabase,
  updateContactLeadStatusInSupabase
} from './lib/supabase';
import { 
  AppSection, 
  CartItem, 
  Product, 
  SiteContent, 
  AdminUser, 
  AdminRole, 
  OrderDetails, 
  OrderStatus,
  ContentVisibility,
  FooterConfig,
  ContactLead,
  ContactLeadStatus,
  CustomerProfile
} from './types';
import { formatWhatsAppPhone } from './utils/productHelpers';
import { 
  MessageCircle, 
  Store, 
  Printer, 
  Cpu, 
  Building2, 
  ArrowRight, 
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  XCircle,
  X
} from 'lucide-react';

// Code-split sections and heavy modals so initial page loads stay fast and lightweight
const HeroSlider = lazy(() => import('./components/HeroSlider').then((m) => ({ default: m.HeroSlider })));
const RentalBenefitsSection = lazy(() => import('./components/RentalBenefitsSection').then((m) => ({ default: m.RentalBenefitsSection })));
const KnowLumesaSection = lazy(() => import('./components/KnowLumesaSection').then((m) => ({ default: m.KnowLumesaSection })));
const TrustStats = lazy(() => import('./components/TrustStats').then((m) => ({ default: m.TrustStats })));
const AboutSection = lazy(() => import('./components/AboutSection').then((m) => ({ default: m.AboutSection })));
const OnlineStoreSection = lazy(() => import('./components/OnlineStoreSection').then((m) => ({ default: m.OnlineStoreSection })));
const SoftwareSolutionsSection = lazy(() => import('./components/SoftwareSolutionsSection').then((m) => ({ default: m.SoftwareSolutionsSection })));
const CoverageMapSection = lazy(() => import('./components/CoverageMapSection').then((m) => ({ default: m.CoverageMapSection })));
const ContactSection = lazy(() => import('./components/ContactSection').then((m) => ({ default: m.ContactSection })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer })));
const CheckoutModal = lazy(() => import('./components/CheckoutModal').then((m) => ({ default: m.CheckoutModal })));
const ProductDetailModal = lazy(() => import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal })));
const ProductPurchaseModal = lazy(() => import('./components/ProductPurchaseModal').then((m) => ({ default: m.ProductPurchaseModal })));
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminLoginModal = lazy(() => import('./components/admin/AdminLoginModal').then((m) => ({ default: m.AdminLoginModal })));
const ProductFormModal = lazy(() => import('./components/admin/ProductFormModal').then((m) => ({ default: m.ProductFormModal })));
const OrderDetailModal = lazy(() => import('./components/admin/OrderDetailModal').then((m) => ({ default: m.OrderDetailModal })));
const CustomerAuthModal = lazy(() => import('./components/CustomerAuthModal').then((m) => ({ default: m.CustomerAuthModal })));
const CustomerAccountSection = lazy(() => import('./components/CustomerAccountSection').then((m) => ({ default: m.CustomerAccountSection })));

const SectionLoader: React.FC = () => (
  <div className="min-h-[45vh] flex items-center justify-center bg-white">
    <div className="w-8 h-8 rounded-full border-3 border-slate-200 border-t-[#F27C36] animate-spin" />
  </div>
);

export default function App() {
  // Navigation: root URL always lands on public Home ('inicio'); hash deep-links respected for public sections
  const [activeSection, setActiveSection] = useState<AppSection>(() => {
    const publicSections: AppSection[] = [
      'inicio', 
      'nosotros', 
      'renta_venta', 
      'hardware', 
      'software', 
      'tienda', 
      'contacto',
      'mi_cuenta'
    ];
    try {
      const hash = window.location.hash.replace('#', '') as AppSection;
      if (publicSections.includes(hash)) return hash;
    } catch {}
    return 'inicio';
  });

  // ==========================================
  // AUTO-ADMINISTRABLE PERSISTENT STATE
  // ==========================================
  const LEGACY_SAMPLE_PRODUCT_IDS = new Set([
    'kyocera-taskalfa-3554ci',
    'kyocera-taskalfa-5054ci',
    'kyocera-ecosys-m3655idn',
    'kyocera-ecosys-ma4000cix',
    'kyocera-ecosys-p3155dn',
    'kyocera-taskalfa-pro-15000c',
    'toner-kyocera-tk-8527k',
    'toner-kyocera-tk-3182',
    'poliza-anual-mantenimiento-pro'
  ]);

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('lumesa_products');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((p: Product) => !LEGACY_SAMPLE_PRODUCT_IDS.has(p.id));
        }
      }
    } catch {
      // fallback
    }
    return PRODUCTS;
  });

  const [orders, setOrders] = useState<OrderDetails[]>(() => {
    try {
      const saved = localStorage.getItem('lumesa_orders');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return INITIAL_ORDERS;
  });

  const [siteContent, setSiteContent] = useState<SiteContent>(() => {
    try {
      const saved = localStorage.getItem('lumesa_site_content');
      if (saved) {
        const parsed = JSON.parse(saved);
        const visibility: ContentVisibility = {
          ...INITIAL_SITE_CONTENT.visibility,
          ...(parsed.visibility || {}),
          showCustomerPortal: parsed.visibility?.showCustomerPortal ?? false
        };
        const updatedContent: SiteContent = {
          ...INITIAL_SITE_CONTENT,
          ...parsed,
          slides: normalizeHeroSlides(parsed.slides),
          trustMetrics: parsed.trustMetrics && Array.isArray(parsed.trustMetrics) && parsed.trustMetrics.length > 0 
            ? parsed.trustMetrics 
            : INITIAL_SITE_CONTENT.trustMetrics,
          about: {
            ...INITIAL_SITE_CONTENT.about,
            ...(parsed.about || {})
          },
          coverage: {
            ...INITIAL_SITE_CONTENT.coverage,
            ...(parsed.coverage || {})
          },
          hardwareSection: {
            ...INITIAL_SITE_CONTENT.hardwareSection,
            ...(parsed.hardwareSection || {})
          },
          softwareSection: {
            ...INITIAL_SITE_CONTENT.softwareSection,
            ...(parsed.softwareSection || {})
          },
          whatsappButton: {
            ...INITIAL_SITE_CONTENT.whatsappButton,
            ...(parsed.whatsappButton || {})
          },
          contact: {
            ...INITIAL_SITE_CONTENT.contact,
            ...(parsed.contact || {})
          },
          footer: {
            ...INITIAL_SITE_CONTENT.footer,
            ...(parsed.footer || {})
          } as FooterConfig,
          storeCategories: parsed.storeCategories || INITIAL_SITE_CONTENT.storeCategories,
          paymentConfig: {
            ...INITIAL_SITE_CONTENT.paymentConfig!,
            ...(parsed.paymentConfig || {}),
            cashOnDelivery: {
              ...INITIAL_SITE_CONTENT.paymentConfig!.cashOnDelivery!,
              ...(parsed.paymentConfig?.cashOnDelivery || {})
            }
          },
          coupons: parsed.coupons || INITIAL_SITE_CONTENT.coupons,
          showTrustMetrics: parsed.showTrustMetrics ?? visibility.showTrustMetrics ?? false,
          visibility,
          _lastUpdated: parsed._lastUpdated || 0
        };
        return updatedContent;
      }
    } catch {
      // fallback
    }
    return INITIAL_SITE_CONTENT;
  });

  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const currentUserRef = useRef<AdminUser | null>(null);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);

  // Customer Portal session (memory-only token for security)
  const [currentCustomer, setCurrentCustomer] = useState<CustomerProfile | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [isCustomerAuthOpen, setIsCustomerAuthOpen] = useState(false);
  const [customerAuthMode, setCustomerAuthMode] = useState<'login' | 'register'>('login');
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);

  const [contactLeads, setContactLeads] = useState<ContactLead[]>(() => {
    try {
      const saved = localStorage.getItem('lumesa_contact_leads');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const hasHydratedProductsRef = useRef(false);
  const hasHydratedOrdersRef = useRef(false);
  const hasHydratedContentRef = useRef(false);
  const hasHydratedLeadsRef = useRef(false);
  const ordersFetchedFromCloudRef = useRef(false);
  const leadsFetchedFromCloudRef = useRef(false);

  // Sync state changes to LocalStorage (skip redundant initial mount writes)
  useEffect(() => {
    if (!hasHydratedProductsRef.current) {
      hasHydratedProductsRef.current = true;
      return;
    }
    try {
      localStorage.setItem('lumesa_products', JSON.stringify(products));
    } catch {}
  }, [products]);

  useEffect(() => {
    if (!hasHydratedOrdersRef.current) {
      hasHydratedOrdersRef.current = true;
      return;
    }
    try {
      localStorage.setItem('lumesa_orders', JSON.stringify(orders));
    } catch {}
  }, [orders]);

  useEffect(() => {
    if (!hasHydratedContentRef.current) {
      hasHydratedContentRef.current = true;
      return;
    }
    try {
      localStorage.setItem('lumesa_site_content', JSON.stringify(siteContent));
    } catch {}
  }, [siteContent]);

  useEffect(() => {
    if (!hasHydratedLeadsRef.current) {
      hasHydratedLeadsRef.current = true;
      return;
    }
    try {
      localStorage.setItem('lumesa_contact_leads', JSON.stringify(contactLeads));
    } catch {}
  }, [contactLeads]);

  // Admin session lives strictly in memory (cleared on reload/logout)

  useEffect(() => {
    try {
      localStorage.setItem('lumesa_active_section', activeSection);
    } catch {}
  }, [activeSection]);

  // Initial Sync from Supabase Cloud (only public content + products on startup)
  useEffect(() => {
    let isMounted = true;
    async function loadCloudData() {
      try {
        const [cloudContent, cloudProducts] = await Promise.all([
          fetchSiteContentFromSupabase(),
          fetchProductsFromSupabase()
        ]);
        if (!isMounted) return;

        if (cloudContent) {
          const cloudTs = Number((cloudContent as any)._lastUpdated || 0);
          const mergedVisibility = {
            ...INITIAL_SITE_CONTENT.visibility,
            ...(cloudContent.visibility || {}),
            showTrustMetrics: cloudContent.showTrustMetrics ?? cloudContent.visibility?.showTrustMetrics ?? false,
            showCustomerPortal: cloudContent.visibility?.showCustomerPortal ?? false
          };
          const updatedContent: SiteContent = {
            ...INITIAL_SITE_CONTENT,
            ...cloudContent,
            slides: normalizeHeroSlides(cloudContent.slides),
            rentalBenefits: cloudContent.rentalBenefits?.items?.length
              ? cloudContent.rentalBenefits
              : INITIAL_SITE_CONTENT.rentalBenefits,
            knowLumesa: cloudContent.knowLumesa?.cards?.length
              ? cloudContent.knowLumesa
              : INITIAL_SITE_CONTENT.knowLumesa,
            trustMetrics: cloudContent.trustMetrics && cloudContent.trustMetrics.length > 0 ? cloudContent.trustMetrics : INITIAL_SITE_CONTENT.trustMetrics,
            about: {
              ...INITIAL_SITE_CONTENT.about,
              ...(cloudContent.about || {})
            },
            coverage: {
              ...INITIAL_SITE_CONTENT.coverage,
              ...(cloudContent.coverage || {})
            },
            hardwareSection: {
              ...INITIAL_SITE_CONTENT.hardwareSection,
              ...(cloudContent.hardwareSection || {})
            },
            softwareSection: {
              ...INITIAL_SITE_CONTENT.softwareSection,
              ...(cloudContent.softwareSection || {})
            },
            whatsappButton: {
              ...INITIAL_SITE_CONTENT.whatsappButton,
              ...(cloudContent.whatsappButton || {})
            },
            contact: {
              ...INITIAL_SITE_CONTENT.contact,
              ...(cloudContent.contact || {})
            },
            footer: {
              ...INITIAL_SITE_CONTENT.footer,
              ...(cloudContent.footer || {})
            } as FooterConfig,
            storeCategories: cloudContent.storeCategories || INITIAL_SITE_CONTENT.storeCategories,
            paymentConfig: {
              ...INITIAL_SITE_CONTENT.paymentConfig!,
              ...(cloudContent.paymentConfig || {}),
              cashOnDelivery: {
                ...INITIAL_SITE_CONTENT.paymentConfig!.cashOnDelivery!,
                ...(cloudContent.paymentConfig?.cashOnDelivery || {})
              }
            },
            coupons: cloudContent.coupons || INITIAL_SITE_CONTENT.coupons,
            showTrustMetrics: mergedVisibility.showTrustMetrics,
            visibility: mergedVisibility,
            _lastUpdated: cloudTs || Date.now()
          };
          setSiteContent(updatedContent);
          try {
            localStorage.setItem('lumesa_site_content', JSON.stringify(updatedContent));
          } catch {}
        }
        if (cloudProducts !== null) {
          const cleanedCloudProducts = cloudProducts.filter(
            (p) => !LEGACY_SAMPLE_PRODUCT_IDS.has(p.id)
          );
          setProducts(cleanedCloudProducts);
        }
      } catch (err) {
        console.warn('Supabase initial fetch skipped:', err);
      }
    }
    loadCloudData();
    return () => { isMounted = false; };
  }, []);

  const handleRefreshOrders = async () => {
    try {
      const cloudOrders = await fetchOrdersFromSupabase();
      if (cloudOrders !== null) {
        setOrders(cloudOrders);
      }
    } catch (err) {
      console.warn('Supabase orders refresh skipped:', err);
    }
  };

  const handleRefreshLeads = async () => {
    try {
      const cloudLeads = await fetchContactLeadsFromSupabase();
      if (cloudLeads) {
        setContactLeads(cloudLeads);
      }
    } catch (err) {
      console.warn('Supabase leads refresh skipped:', err);
    }
  };

  // Refresh Orders & Contact Leads from Supabase whenever entering the authenticated Admin Dashboard
  useEffect(() => {
    if (activeSection !== 'admin' || !currentUser) return;
    let isMounted = true;
    ordersFetchedFromCloudRef.current = true;
    leadsFetchedFromCloudRef.current = true;

    fetchOrdersFromSupabase()
      .then((cloudOrders) => {
        if (isMounted && cloudOrders !== null) {
          setOrders(cloudOrders);
        }
      })
      .catch((err) => {
        console.warn('Supabase orders fetch skipped:', err);
      });

    fetchContactLeadsFromSupabase()
      .then((cloudLeads) => {
        if (isMounted && cloudLeads !== null) {
          setContactLeads(cloudLeads);
        }
      })
      .catch((err) => {
        console.warn('Supabase leads fetch skipped:', err);
      });

    return () => { isMounted = false; };
  }, [activeSection, currentUser]);

  // Persistent Cart & Applied Coupon state
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('lumesa_cart_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>(() => {
    try {
      return localStorage.getItem('lumesa_cart_coupon') || '';
    } catch {}
    return '';
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('lumesa_cart_items', JSON.stringify(cartItems));
    } catch {}
  }, [cartItems]);

  useEffect(() => {
    try {
      if (appliedCouponCode) {
        localStorage.setItem('lumesa_cart_coupon', appliedCouponCode);
      } else {
        localStorage.removeItem('lumesa_cart_coupon');
      }
    } catch {}
  }, [appliedCouponCode]);

  // Keep persisted cart items synchronized with live catalog prices, stock, and active status
  useEffect(() => {
    if (products.length === 0) return;
    setCartItems((prevItems) => {
      if (prevItems.length === 0) return prevItems;
      const productMap = new Map<string, Product>(products.map((p) => [p.id, p]));
      let changed = false;
      const synced: CartItem[] = [];

      for (const item of prevItems) {
        const live = productMap.get(item.product.id);
        if (!live || live.active === false || !live.inStock) {
          changed = true;
          continue;
        }
        const liveUnitPrice =
          item.acquisitionType === 'renta' && live.rentalPriceMonthly
            ? live.rentalPriceMonthly
            : live.price;
        if (liveUnitPrice <= 0) {
          changed = true;
          continue;
        }
        const maxQty =
          live.stockQuantity !== undefined && live.stockQuantity > 0
            ? live.stockQuantity
            : item.quantity;
        const clampedQty = Math.max(1, Math.min(item.quantity, maxQty));

        if (
          clampedQty !== item.quantity ||
          live.price !== item.product.price ||
          live.rentalPriceMonthly !== item.product.rentalPriceMonthly ||
          live.stockQuantity !== item.product.stockQuantity ||
          live.name !== item.product.name ||
          live.image !== item.product.image
        ) {
          changed = true;
          synced.push({ ...item, product: live, quantity: clampedQty });
        } else {
          synced.push(item);
        }
      }

      return changed ? synced : prevItems;
    });
  }, [products]);

  // Public modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [purchaseProduct, setPurchaseProduct] = useState<Product | null>(null);

  // Admin modals
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [pendingAdminRole, setPendingAdminRole] = useState<AdminRole | undefined>(undefined);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [isOrderDetailOpen, setIsOrderDetailOpen] = useState(false);
  const [orderToInspect, setOrderToInspect] = useState<OrderDetails | null>(null);

  // Global search and prefill
  const [searchQuery, setSearchQuery] = useState('');
  const [prefilledContactSubject, setPrefilledContactSubject] = useState('');

  // Open Admin flow with real login gate
  const requestAdminAccess = (desiredRole?: AdminRole) => {
    if (currentUser) {
      if (desiredRole && currentUser.role !== desiredRole) {
        handleChangeAdminRole(desiredRole);
      }
      setActiveSection('admin');
      window.location.hash = 'admin';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setPendingAdminRole(desiredRole);
    setIsAdminLoginOpen(true);
  };

  // Sync section with browser history / hash
  const navigateToSection = (section: AppSection) => {
    if (section === 'admin' && !currentUser) {
      setPendingAdminRole(undefined);
      setIsAdminLoginOpen(true);
      return;
    }
    setActiveSection(section);
    window.location.hash = section;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    currentUserRef.current = currentUser;
    if (currentUser && isAdminLoginOpen) {
      setIsAdminLoginOpen(false);
    }
  }, [currentUser, isAdminLoginOpen]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '') as AppSection;
      const validSections: AppSection[] = [
        'inicio', 
        'nosotros', 
        'renta_venta', 
        'hardware', 
        'software', 
        'tienda', 
        'contacto',
        'mi_cuenta',
        'admin'
      ];
      if (validSections.includes(hash)) {
        if (hash === 'admin' && !currentUserRef.current) {
          setIsAdminLoginOpen(true);
          return;
        }
        setActiveSection(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Handle return from Mercado Pago Checkout Pro (?mp_return=success|pending|failure&order_id=...&payment_id=...)
  const [mpReturnBanner, setMpReturnBanner] = useState<{
    status: 'approved' | 'pending' | 'failure';
    orderId: string;
    paymentId?: string;
    verifying: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mpReturn = params.get('mp_return');
    const orderId = params.get('order_id') || params.get('external_reference') || '';
    const paymentId = params.get('payment_id') || params.get('collection_id') || '';

    if (!mpReturn) return;

    // Clean query params from browser URL cleanly
    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    window.history.replaceState({}, '', cleanUrl);

    const initialStatus: 'approved' | 'pending' | 'failure' =
      mpReturn === 'success' ? 'approved' : mpReturn === 'pending' ? 'pending' : 'failure';

    if (initialStatus === 'approved' || initialStatus === 'pending') {
      setCartItems([]);
      setAppliedCouponCode('');
    }

    setMpReturnBanner({
      status: initialStatus,
      orderId,
      paymentId: paymentId || undefined,
      verifying: Boolean(paymentId),
      message:
        initialStatus === 'approved'
          ? 'Tu pago fue recibido en Mercado Pago. Estamos confirmando el estatus con el servidor...'
          : initialStatus === 'pending'
            ? 'Tu pago se encuentra pendiente de acreditación (OXXO / SPEI). En cuanto se confirme, actualizaremos tu pedido automáticamente.'
            : 'El pago no fue completado en Mercado Pago. Puedes reintentarlo o elegir Transferencia SPEI.'
    });

    if (paymentId) {
      fetch(
        `/api/mercadopago/verify-payment?payment_id=${encodeURIComponent(paymentId)}${
          orderId ? `&order_id=${encodeURIComponent(orderId)}` : ''
        }`
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.ok && data.payment) {
            const verifiedStatus: 'approved' | 'pending' | 'failure' =
              data.payment.orderStatus === 'pagado'
                ? 'approved'
                : data.payment.orderStatus === 'cancelado'
                  ? 'failure'
                  : 'pending';

            setMpReturnBanner({
              status: verifiedStatus,
              orderId: data.payment.orderId || orderId,
              paymentId: data.payment.paymentId,
              verifying: false,
              message:
                verifiedStatus === 'approved'
                  ? '¡Pago verificado y aprobado! Tu pedido quedó marcado como pagado en LUMESA.'
                  : verifiedStatus === 'pending'
                    ? 'Pago registrado en espera de acreditación. Tu pedido se actualizará automáticamente al confirmarse.'
                    : 'El pago fue rechazado o cancelado por la pasarela. Puedes intentar nuevamente.'
            });
            fetchOrdersFromSupabase()
              .then((cloudOrders) => {
                if (cloudOrders) setOrders(cloudOrders);
              })
              .catch(() => {});
          } else {
            setMpReturnBanner((prev) =>
              prev ? { ...prev, verifying: false } : null
            );
          }
        })
        .catch(() => {
          setMpReturnBanner((prev) => (prev ? { ...prev, verifying: false } : null));
        });
    }
  }, []);

  // Cart Handlers (with stock ceiling enforcement)
  const handleAddToCart = (product: Product, acquisitionType: 'compra' | 'renta' = 'compra') => {
    const liveProduct = products.find((p) => p.id === product.id) || product;
    const maxStock =
      liveProduct.stockQuantity !== undefined && liveProduct.stockQuantity > 0
        ? liveProduct.stockQuantity
        : Infinity;

    setCartItems((prevItems) => {
      const existingIndex = prevItems.findIndex(
        (item) => item.product.id === liveProduct.id && item.acquisitionType === acquisitionType
      );

      if (existingIndex > -1) {
        const updated = [...prevItems];
        const nextQty = Math.min(maxStock, updated[existingIndex].quantity + 1);
        updated[existingIndex] = {
          ...updated[existingIndex],
          product: liveProduct,
          quantity: nextQty
        };
        return updated;
      } else {
        return [...prevItems, { product: liveProduct, quantity: 1, acquisitionType }];
      }
    });
  };

  const handleUpdateQuantity = (productId: string, quantity: number, acquisitionType: 'compra' | 'renta') => {
    const liveProduct = products.find((p) => p.id === productId);
    const maxStock =
      liveProduct?.stockQuantity !== undefined && liveProduct.stockQuantity > 0
        ? liveProduct.stockQuantity
        : Infinity;
    const clampedQty = Math.max(1, Math.min(quantity, maxStock));

    setCartItems((prevItems) =>
      prevItems.map((item) => {
        if (item.product.id === productId && item.acquisitionType === acquisitionType) {
          return { ...item, quantity: clampedQty };
        }
        return item;
      })
    );
  };

  const handleRemoveItem = (productId: string, acquisitionType: 'compra' | 'renta') => {
    setCartItems((prevItems) =>
      prevItems.filter(
        (item) => !(item.product.id === productId && item.acquisitionType === acquisitionType)
      )
    );
  };

  const handleClearCart = () => {
    setCartItems([]);
    setAppliedCouponCode('');
  };

  const isCustomerPortalEnabled = Boolean(siteContent.visibility?.showCustomerPortal);

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    if (isCustomerPortalEnabled && (!currentCustomer || !customerToken)) {
      setPendingCheckoutAfterAuth(true);
      setCustomerAuthMode('login');
      setIsCustomerAuthOpen(true);
      return;
    }
    setIsCheckoutOpen(true);
  };

  const handleBuyNow = (product: Product) => {
    setSelectedProduct(null);
    setIsCartOpen(false);
    setPurchaseProduct(product);
  };

  const handleAddFromPurchaseModal = (product: Product, acquisitionType: 'compra' | 'renta' = 'compra') => {
    handleAddToCart(product, acquisitionType);
    setPurchaseProduct(null);
    setIsCartOpen(true);
  };

  // When customer completes checkout, wait for real Supabase persistence before confirming, then deduct stock & increment coupon uses
  const handleOrderCreated = async (newOrder: OrderDetails): Promise<boolean> => {
    const savedToCloud = await saveOrderToSupabase(newOrder).catch((e) => {
      console.warn('Supabase saveOrder error:', e);
      return false;
    });
    if (!savedToCloud) {
      return false;
    }
    setOrders((prev) => [newOrder, ...prev]);

    // Auto-deduct inventory stock for ordered items synchronously so Supabase receives the exact updated rows
    const orderedQtyById = new Map<string, number>();
    for (const item of newOrder.items) {
      orderedQtyById.set(
        item.product.id,
        (orderedQtyById.get(item.product.id) || 0) + item.quantity
      );
    }
    if (orderedQtyById.size > 0) {
      const updatedProductsToSync: Product[] = [];
      const nextProducts = products.map((prod) => {
        const orderedQty = orderedQtyById.get(prod.id);
        if (!orderedQty) return prod;
        const currentStock = prod.stockQuantity ?? 5;
        const nextStock = Math.max(0, currentStock - orderedQty);
        const updatedProd: Product = {
          ...prod,
          stockQuantity: nextStock,
          inStock: nextStock > 0
        };
        updatedProductsToSync.push(updatedProd);
        return updatedProd;
      });
      setProducts(nextProducts);
      if (updatedProductsToSync.length > 0) {
        saveProductsBatchToSupabase(updatedProductsToSync).catch((e) =>
          console.warn('Supabase stock deduction error:', e)
        );
      }
    }

    // Increment coupon usage counter if a coupon was applied
    if (newOrder.discountCoupon && Array.isArray(siteContent.coupons)) {
      const codeUpper = newOrder.discountCoupon.trim().toUpperCase();
      const hasMatch = siteContent.coupons.some(
        (c) => c.code.trim().toUpperCase() === codeUpper
      );
      if (hasMatch) {
        const nextCoupons = siteContent.coupons.map((c) =>
          c.code.trim().toUpperCase() === codeUpper
            ? { ...c, usesCount: (c.usesCount || 0) + 1 }
            : c
        );
        handleSaveSiteContent({
          ...siteContent,
          coupons: nextCoupons
        }).catch((e) => console.warn('Supabase coupon usage update error:', e));
      }
    }
    return true;
  };

  // Contact leads handlers (persisted in state, localStorage, and Supabase contact_leads)
  const handleContactLeadSubmitted = async (lead: ContactLead): Promise<boolean> => {
    try {
      const ok = await saveContactLeadToSupabase(lead);
      if (ok) {
        setContactLeads((prev) => [lead, ...prev]);
      }
      return ok;
    } catch (e) {
      console.warn('Supabase saveContactLead error:', e);
      return false;
    }
  };

  const handleUpdateLeadStatus = (leadId: string, status: ContactLeadStatus) => {
    setContactLeads((prev) =>
      prev.map((lead) => (lead.id === leadId ? { ...lead, status } : lead))
    );
    updateContactLeadStatusInSupabase(leadId, status).catch((e) =>
      console.warn('Supabase updateContactLeadStatus error:', e)
    );
  };

  // Cross-navigation triggers
  const handleConsultation = (subject: string) => {
    setPrefilledContactSubject(subject);
    navigateToSection('contacto');
  };

  // ==========================================
  // ADMIN DASHBOARD CRUD ACTIONS (SYNCED TO LOCAL + SUPABASE)
  // ==========================================
  const handleSaveProduct = (product: Product) => {
    setProducts((prev) => {
      const existsIndex = prev.findIndex((p) => p.id === product.id);
      if (existsIndex > -1) {
        const copy = [...prev];
        copy[existsIndex] = product;
        return copy;
      }
      return [product, ...prev];
    });
    setIsProductFormOpen(false);
    setProductToEdit(null);
    saveProductToSupabase(product).catch((e) => console.warn('Supabase saveProduct error:', e));
  };

  const handleDeleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    deleteProductFromSupabase(productId).catch((e) => console.warn('Supabase deleteProduct error:', e));
  };

  const handleImportProducts = async (
    imported: Product[],
    mode: 'merge' | 'replace'
  ): Promise<{ supabaseSynced: boolean; supabaseError?: string }> => {
    let nextProducts: Product[];
    let itemsToUpsert: Product[];

    if (mode === 'replace') {
      await deleteAllProductsFromSupabase();
      const deduped = new Map<string, Product>();
      for (const item of imported) {
        deduped.set(item.id, item);
      }
      nextProducts = Array.from(deduped.values());
      itemsToUpsert = nextProducts;
    } else {
      const mapById = new Map<string, Product>();
      const idByCode = new Map<string, string>();
      for (const existing of products) {
        mapById.set(existing.id, existing);
        idByCode.set(existing.code.trim().toLowerCase(), existing.id);
      }
      const touchedById = new Map<string, Product>();
      for (const item of imported) {
        const matchedId = idByCode.get(item.code.trim().toLowerCase()) || item.id;
        const normalized = { ...item, id: matchedId };
        mapById.set(matchedId, normalized);
        touchedById.set(matchedId, normalized);
      }
      nextProducts = Array.from(mapById.values());
      itemsToUpsert = Array.from(touchedById.values());
    }

    setProducts(nextProducts);
    const res = await saveProductsBatchToSupabase(itemsToUpsert);
    if (!res.success && res.error) {
      console.warn('Supabase batch import warning:', res.error);
    }
    return { supabaseSynced: res.success, supabaseError: res.error };
  };

  const handleClearAllProducts = async () => {
    setProducts([]);
    localStorage.setItem('lumesa_products', JSON.stringify([]));
    await deleteAllProductsFromSupabase();
  };

  const activePublicProducts = products.filter((p) => p.active !== false);

  const handleUpdateOrderStatus = (
    orderId: string, 
    status: OrderStatus, 
    trackingNumber?: string,
    invoiceStatus?: 'pendiente' | 'emitida' | 'cancelada' | 'no_requerida',
    invoicePdfUrl?: string,
    invoiceXmlUrl?: string,
    internalNotes?: string
  ) => {
    const existingOrder = orders.find((o) => o.orderId === orderId);
    const previousStatus = existingOrder?.status;

    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.orderId === orderId) {
          return {
            ...ord,
            status,
            trackingNumber: trackingNumber !== undefined ? trackingNumber : ord.trackingNumber,
            invoiceStatus: invoiceStatus !== undefined ? invoiceStatus : ord.invoiceStatus,
            invoicePdfUrl: invoicePdfUrl !== undefined ? invoicePdfUrl : ord.invoicePdfUrl,
            invoiceXmlUrl: invoiceXmlUrl !== undefined ? invoiceXmlUrl : ord.invoiceXmlUrl,
            internalNotes: internalNotes !== undefined ? internalNotes : ord.internalNotes
          };
        }
        return ord;
      })
    );
    updateOrderStatusInSupabase(orderId, status, trackingNumber, invoiceStatus, invoicePdfUrl, invoiceXmlUrl, internalNotes).catch((e) => console.warn('Supabase updateOrderStatus error:', e));

    // Automatically restore inventory when cancelling an order (or re-deduct if reactivated from cancelled)
    if (existingOrder && previousStatus && previousStatus !== status) {
      const stockDeltaMultiplier =
        status === 'cancelado' && previousStatus !== 'cancelado'
          ? 1
          : previousStatus === 'cancelado' && status !== 'cancelado'
            ? -1
            : 0;

      if (stockDeltaMultiplier !== 0 && Array.isArray(existingOrder.items) && existingOrder.items.length > 0) {
        const qtyById = new Map<string, number>();
        for (const item of existingOrder.items) {
          if (item.product?.id) {
            qtyById.set(item.product.id, (qtyById.get(item.product.id) || 0) + item.quantity);
          }
        }
        if (qtyById.size > 0) {
          const updatedProductsToSync: Product[] = [];
          const nextProducts = products.map((prod) => {
            const qty = qtyById.get(prod.id);
            if (!qty) return prod;
            const currentStock = prod.stockQuantity ?? 0;
            const nextStock = Math.max(0, currentStock + qty * stockDeltaMultiplier);
            const updatedProd: Product = {
              ...prod,
              stockQuantity: nextStock,
              inStock: nextStock > 0
            };
            updatedProductsToSync.push(updatedProd);
            return updatedProd;
          });
          setProducts(nextProducts);
          if (updatedProductsToSync.length > 0) {
            saveProductsBatchToSupabase(updatedProductsToSync).catch((e) =>
              console.warn('Supabase stock adjustment on cancel error:', e)
            );
          }
        }
      }
    }
  };

  const handleSaveSiteContent = async (newContent: SiteContent): Promise<boolean> => {
    const withTimestamp: SiteContent = {
      ...newContent,
      _lastUpdated: Date.now()
    };
    setSiteContent(withTimestamp);
    try {
      localStorage.setItem('lumesa_site_content', JSON.stringify(withTimestamp));
    } catch (e) {
      console.warn('localStorage saveSiteContent error:', e);
    }
    try {
      const ok = await saveSiteContentToSupabase(withTimestamp);
      return ok;
    } catch (e) {
      console.warn('Supabase saveSiteContent error:', e);
      return false;
    }
  };

  const handleResetFactoryData = () => {
    setProducts(PRODUCTS);
    setOrders(INITIAL_ORDERS);
    setSiteContent(INITIAL_SITE_CONTENT);
    setContactLeads([]);
    localStorage.removeItem('lumesa_products');
    localStorage.removeItem('lumesa_orders');
    localStorage.removeItem('lumesa_site_content');
    localStorage.removeItem('lumesa_contact_leads');
  };

  const handleChangeAdminRole = (role: AdminRole) => {
    const userForRole = INITIAL_ADMIN_USERS.find((u) => u.role === role) || INITIAL_ADMIN_USERS[0];
    setCurrentUser(userForRole);
  };

  const sectionTitles: Record<AppSection, string> = {
    inicio: 'Inicio',
    nosotros: 'Nosotros',
    renta_venta: 'Equipos de Impresión',
    hardware: 'Equipos de Impresión',
    software: 'Software Kyocera',
    tienda: 'Equipos de Impresión',
    contacto: 'Contacto & Asesoría Directa',
    mi_cuenta: 'Mi Cuenta LUMESA',
    admin: 'Panel de Control (Admin Autoadministrable)'
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] selection:bg-[#F27C36] selection:text-white">
      {/* LUMESA Splash Screen with clean un-encapsulated logo */}
      <SplashScreen logoUrl={siteContent.splashLogoUrl} logoSize={siteContent.brandLogoSize} />

      {/* Header (LUMESA Corporate Navy with clean desktop/mobile layout) - Only visible on public site */}
      {activeSection !== 'admin' && (
        <Header
          activeSection={activeSection}
          onSelectSection={navigateToSection}
          cartItems={cartItems}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenQuickQuote={() => navigateToSection('contacto')}
          onOpenAdmin={() => requestAdminAccess()}
          onSelectRoleAndOpenAdmin={(role) => requestAdminAccess(role)}
          currentUser={currentUser}
          currentCustomer={currentCustomer}
          showCustomerPortal={isCustomerPortalEnabled}
          logoUrl={siteContent.brandLogoUrl}
          logoSize={siteContent.brandLogoSize}
          onOpenCustomerAccount={() => {
            if (!isCustomerPortalEnabled) return;
            if (currentCustomer) {
              navigateToSection('mi_cuenta');
            } else {
              setPendingCheckoutAfterAuth(false);
              setCustomerAuthMode('login');
              setIsCustomerAuthOpen(true);
            }
          }}
          showSoftware={siteContent.visibility?.showSoftwareSection ?? false}
          onSearchCatalog={(query) => {
            setSearchQuery(query);
            navigateToSection('tienda');
          }}
        />
      )}

      {/* Breadcrumb Navigation when viewing an internal separate section (hidden on Home / Equipos / Admin) */}
      {activeSection !== 'tienda' && activeSection !== 'renta_venta' && activeSection !== 'hardware' && activeSection !== 'inicio' && activeSection !== 'admin' && (
        <div className="bg-[#182F4F] text-white border-b border-[#394B61] py-2.5 sm:py-3 px-3 sm:px-6 lg:px-8 shadow-sm overflow-hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-xs gap-2 min-w-0">
            <div className="flex items-center space-x-1.5 sm:space-x-2 text-slate-300 min-w-0 truncate">
              <button 
                onClick={() => navigateToSection('tienda')}
                className="hover:text-white transition shrink-0"
              >
                Equipos
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#F27C36] shrink-0" />
              <span className="text-[#F27C36] font-bold truncate">
                {sectionTitles[activeSection]}
              </span>
            </div>

            <button
              onClick={() => navigateToSection('tienda')}
              className="text-slate-300 hover:text-white flex items-center space-x-1 shrink-0 text-[11px] sm:text-xs"
            >
              <span>← Volver</span>
            </button>
          </div>
        </div>
      )}

      {/* MAIN VIEW: RENDERS ONLY THE ACTIVE INDEPENDENT SECTION */}
      <main className="flex-1">
        <Suspense fallback={<SectionLoader />}>
        {/* ========================================================= */}
        {/* 1. SECCIÓN INDEPENDIENTE: INICIO CON SLIDER Y CMS VIVO */}
        {/* ========================================================= */}
        {activeSection === 'inicio' && (
          <div>
            {/* 1. Carrusel Principal con 3 diapositivas y swipe móvil */}
            <HeroSlider
              onNavigate={navigateToSection}
              slides={siteContent.slides}
              showImages={siteContent.visibility?.showSlideImages ?? true}
            />

            {/* 2. Sección: ¿Por qué muchas empresas eligen rentar? */}
            <RentalBenefitsSection content={siteContent.rentalBenefits} />

            {/* Métricas de Experiencia opcionales (activables/desactivables desde el CMS) */}
            {(siteContent.visibility?.showTrustMetrics ?? siteContent.showTrustMetrics ?? false) && (
              <TrustStats metrics={siteContent.trustMetrics} />
            )}

            {/* 3. Sección: Conoce LUMESA (3 tarjetas blancas sobre fondo azul claro) */}
            {(siteContent.visibility?.showQuickPortals ?? true) && (
              <KnowLumesaSection
                content={siteContent.knowLumesa}
                onNavigate={navigateToSection}
              />
            )}

            {/* 4. Sección: Banner Cobertura */}
            {(siteContent.visibility?.showCoverageMap ?? true) && (
              <div className="bg-white pt-6 sm:pt-8">
                <CoverageMapSection
                  content={siteContent.coverage}
                  onContact={() => navigateToSection('contacto')}
                />
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. SECCIÓN UNIFICADA: EQUIPOS (TIENDA EN LÍNEA / RENTA / VENTA) */}
        {/* ========================================================= */}
        {(activeSection === 'tienda' || activeSection === 'renta_venta' || activeSection === 'hardware') && (
          <OnlineStoreSection
            products={activePublicProducts}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onOpenProductDetail={(prod) => setSelectedProduct(prod)}
            initialSearchQuery={searchQuery}
            categories={siteContent.storeCategories}
            whatsappPhone={siteContent.whatsappButton?.phone || siteContent.contact.whatsapp}
          />
        )}

        {/* ========================================================= */}
        {/* 4. SECCIÓN INDEPENDIENTE: SOFTWARE KYOCERA */}
        {/* ========================================================= */}
        {activeSection === 'software' && (
          (siteContent.visibility?.showSoftwareSection ?? false) ? (
            <SoftwareSolutionsSection
              onOpenConsultation={handleConsultation}
              content={siteContent.softwareSection}
            />
          ) : (
            <div className="py-24 px-4 text-center max-w-xl mx-auto">
              <div className="w-16 h-16 rounded-3xl bg-[#182F4F] text-[#F27C36] flex items-center justify-center mx-auto mb-6 border border-[#394B61] shadow-xl">
                <Cpu className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-[#182F4F] mb-3">
                Módulo de Software Kyocera Temporalmente Inactivo
              </h3>
              <p className="text-sm text-slate-600 mb-8 leading-relaxed">
                Esta sección se encuentra temporalmente en pausa por la administración. Puede explorar nuestro catálogo de multifuncionales en renta/venta o visitar la tienda en línea.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => navigateToSection('tienda')}
                  className="px-6 py-3 bg-[#F27C36] hover:bg-[#d96726] text-white rounded-xl font-bold text-sm shadow-md transition"
                >
                  Ir a la Tienda en Línea
                </button>
                <button
                  onClick={() => navigateToSection('renta_venta')}
                  className="px-6 py-3 bg-[#182F4F] hover:bg-[#000000] text-white rounded-xl font-bold text-sm shadow-md transition"
                >
                  Ver Renta y Venta
                </button>
              </div>
            </div>
          )
        )}

        {/* ========================================================= */}
        {/* 7. SECCIÓN INDEPENDIENTE: SOBRE NOSOTROS & QUÉ HACEMOS */}
        {/* ========================================================= */}
        {activeSection === 'nosotros' && (
          <div>
            <AboutSection 
              content={siteContent.about} 
              visibility={siteContent.visibility}
              onNavigate={navigateToSection}
            />
            {(siteContent.visibility?.showCoverageMap ?? true) && (
              <CoverageMapSection 
                content={siteContent.coverage}
                onContact={() => navigateToSection('contacto')}
              />
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 8. SECCIÓN INDEPENDIENTE: CONTACTO & COTIZACIONES */}
        {/* ========================================================= */}
        {activeSection === 'contacto' && (
          <div>
            <ContactSection 
              prefilledSubject={prefilledContactSubject} 
              contactInfo={siteContent.contact}
              onLeadSubmitted={handleContactLeadSubmitted}
            />
            {(siteContent.visibility?.showCoverageMap ?? true) && (
              <CoverageMapSection 
                content={siteContent.coverage}
                onContact={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 8B. SECCIÓN INDEPENDIENTE: MI CUENTA (PORTAL DE CLIENTES) */}
        {/* ========================================================= */}
        {activeSection === 'mi_cuenta' && (
          isCustomerPortalEnabled ? (
            <CustomerAccountSection
              customer={currentCustomer}
              token={customerToken}
              onOpenAuth={(mode) => {
                setPendingCheckoutAfterAuth(false);
                setCustomerAuthMode(mode || 'login');
                setIsCustomerAuthOpen(true);
              }}
              onProfileUpdated={(updated) => setCurrentCustomer(updated)}
              onLogout={() => {
                setCurrentCustomer(null);
                setCustomerToken(null);
                navigateToSection('inicio');
              }}
              onNavigate={navigateToSection}
              whatsappPhone={siteContent.whatsappButton?.phone || siteContent.contact.whatsapp}
            />
          ) : (
            <div className="py-24 px-4 text-center max-w-xl mx-auto">
              <div className="w-16 h-16 rounded-3xl bg-[#182F4F] text-[#F27C36] flex items-center justify-center mx-auto mb-6 border border-[#394B61] shadow-xl">
                <Store className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-[#182F4F] mb-3">
                Portal «Mi Cuenta» Temporalmente Desactivado
              </h3>
              <p className="text-sm text-slate-600 mb-8 leading-relaxed">
                Por el momento puedes explorar nuestros equipos y realizar compras o cotizaciones directamente sin necesidad de iniciar sesión.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => navigateToSection('tienda')}
                  className="px-6 py-3 bg-[#F27C36] hover:bg-[#d96726] text-white rounded-xl font-bold text-sm shadow-md transition cursor-pointer"
                >
                  Ver Equipos Disponibles
                </button>
                <button
                  onClick={() => navigateToSection('inicio')}
                  className="px-6 py-3 bg-[#182F4F] hover:bg-[#000000] text-white rounded-xl font-bold text-sm shadow-md transition cursor-pointer"
                >
                  Ir al Inicio
                </button>
              </div>
            </div>
          )
        )}

        {/* ========================================================= */}
        {/* 9. SECCIÓN INDEPENDIENTE: PANEL DE CONTROL ADMINISTRATIVO */}
        {/* ========================================================= */}
        {activeSection === 'admin' && (
          currentUser ? (
            <AdminDashboard
              currentUser={currentUser}
              adminToken={adminSessionToken}
              onLogout={() => {
                currentUserRef.current = null;
                setCurrentUser(null);
                setAdminSessionToken(null);
                setIsAdminLoginOpen(false);
                setActiveSection('inicio');
                window.location.hash = 'inicio';
              }}
              onExitToPublicSite={() => navigateToSection('inicio')}
              products={products}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onImportProducts={handleImportProducts}
              onClearAllProducts={handleClearAllProducts}
              onViewProductModal={(prod) => setSelectedProduct(prod)}
              orders={orders}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              siteContent={siteContent}
              onSaveSiteContent={handleSaveSiteContent}
              onResetFactoryData={handleResetFactoryData}
              onOpenNewProductModal={() => {
                setProductToEdit(null);
                setIsProductFormOpen(true);
              }}
              onOpenEditProductModal={(prod) => {
                setProductToEdit(prod);
                setIsProductFormOpen(true);
              }}
              onOpenOrderDetailModal={(ord) => {
                setOrderToInspect(ord);
                setIsOrderDetailOpen(true);
              }}
              onChangeRole={handleChangeAdminRole}
              onRefreshOrders={handleRefreshOrders}
              contactLeads={contactLeads}
              onRefreshLeads={handleRefreshLeads}
              onUpdateLeadStatus={handleUpdateLeadStatus}
            />
          ) : (
            <div className="min-h-[70vh] bg-[#0B1526] text-white flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#102540] border border-[#1E3A5F] rounded-3xl p-8 text-center space-y-5 shadow-2xl">
                <div className="w-14 h-14 rounded-2xl bg-[#182F4F] border border-[#394B61] text-[#F27C36] flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-xl font-black text-white">Acceso Restringido</h2>
                  <p className="text-xs sm:text-sm text-slate-300">
                    Inicia sesión con tus credenciales administrativas para acceder al panel de LUMESA.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAdminLoginOpen(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white text-sm font-bold transition cursor-pointer"
                  >
                    Iniciar Sesión Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToSection('inicio')}
                    className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition cursor-pointer"
                  >
                    Volver al Sitio
                  </button>
                </div>
              </div>
            </div>
          )
        )}
        </Suspense>
      </main>

      {/* Footer Corporativo */}
      {activeSection !== 'admin' && (
        <Footer 
          onSelectSection={navigateToSection} 
          showSoftware={siteContent.visibility?.showSoftwareSection ?? false}
          footerContent={siteContent.footer}
          logoUrl={siteContent.brandLogoUrl}
          logoSize={siteContent.brandLogoSize}
        />
      )}

      {/* Lazy-Loaded Modals & Drawers (mounted only when opened) */}
      <Suspense fallback={null}>
        {isCartOpen && (
          <CartDrawer
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            items={cartItems}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onProceedToCheckout={handleProceedToCheckout}
            coupons={siteContent.coupons}
            paymentConfig={siteContent.paymentConfig}
            appliedCouponCode={appliedCouponCode}
            onApplyCoupon={setAppliedCouponCode}
          />
        )}

        {isCheckoutOpen && (
          <CheckoutModal
            isOpen={isCheckoutOpen}
            onClose={() => setIsCheckoutOpen(false)}
            onBackToCart={() => {
              setIsCheckoutOpen(false);
              setIsCartOpen(true);
            }}
            items={cartItems}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onOrderCreated={handleOrderCreated}
            onViewMyOrders={
              isCustomerPortalEnabled
                ? () => {
                    setIsCheckoutOpen(false);
                    navigateToSection('mi_cuenta');
                  }
                : undefined
            }
            paymentConfig={siteContent.paymentConfig}
            coupons={siteContent.coupons}
            whatsappPhone={siteContent.whatsappButton?.phone || siteContent.contact.whatsapp}
            appliedCouponCode={appliedCouponCode}
            onApplyCoupon={setAppliedCouponCode}
            customer={isCustomerPortalEnabled ? currentCustomer : null}
          />
        )}

        {isCustomerPortalEnabled && isCustomerAuthOpen && (
          <CustomerAuthModal
            isOpen={isCustomerAuthOpen}
            onClose={() => {
              setIsCustomerAuthOpen(false);
              setPendingCheckoutAfterAuth(false);
            }}
            initialMode={customerAuthMode}
            fromCheckout={pendingCheckoutAfterAuth}
            onAuthSuccess={(customer, token) => {
              setCurrentCustomer(customer);
              setCustomerToken(token);
              setIsCustomerAuthOpen(false);
              if (pendingCheckoutAfterAuth) {
                setPendingCheckoutAfterAuth(false);
                setIsCheckoutOpen(true);
              } else {
                navigateToSection('mi_cuenta');
              }
            }}
          />
        )}

        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            isOpen={!!selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            whatsappPhone={siteContent.whatsappButton?.phone || siteContent.contact.whatsapp}
          />
        )}

        {purchaseProduct && (
          <ProductPurchaseModal
            product={purchaseProduct}
            isOpen={!!purchaseProduct}
            onClose={() => setPurchaseProduct(null)}
            onAddToCart={handleAddFromPurchaseModal}
            whatsappPhone={siteContent.whatsappButton?.phone || siteContent.contact.whatsapp}
          />
        )}

        {/* Admin Specific Modals */}
        {isAdminLoginOpen && !currentUser && (
          <AdminLoginModal
            isOpen={isAdminLoginOpen}
            onClose={() => {
              setIsAdminLoginOpen(false);
              setPendingAdminRole(undefined);
            }}
            currentUser={currentUser}
            initialRole={pendingAdminRole}
            onLogin={(user, token) => {
              currentUserRef.current = user;
              setCurrentUser(user);
              setAdminSessionToken(token || null);
              setPendingAdminRole(undefined);
              setIsAdminLoginOpen(false);
              setActiveSection('admin');
              if (window.location.hash !== '#admin') {
                window.location.hash = 'admin';
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {isProductFormOpen && (
          <ProductFormModal
            isOpen={isProductFormOpen}
            onClose={() => {
              setIsProductFormOpen(false);
              setProductToEdit(null);
            }}
            productToEdit={productToEdit}
            onSave={handleSaveProduct}
            categories={siteContent.storeCategories}
          />
        )}

        {isOrderDetailOpen && (
          <OrderDetailModal
            isOpen={isOrderDetailOpen}
            onClose={() => {
              setIsOrderDetailOpen(false);
              setOrderToInspect(null);
            }}
            order={orderToInspect}
            onUpdateStatus={handleUpdateOrderStatus}
          />
        )}
      </Suspense>

      {/* Mercado Pago Checkout Pro Return Status Modal */}
      {mpReturnBanner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-7 text-center space-y-4">
            <button
              type="button"
              onClick={() => setMpReturnBanner(null)}
              aria-label="Cerrar notificación de pago"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center ${
                mpReturnBanner.status === 'approved'
                  ? 'bg-emerald-100 text-emerald-600'
                  : mpReturnBanner.status === 'pending'
                    ? 'bg-amber-100 text-amber-600'
                    : 'bg-red-100 text-red-600'
              }`}
            >
              {mpReturnBanner.status === 'approved' ? (
                <CheckCircle2 className="w-8 h-8" />
              ) : mpReturnBanner.status === 'pending' ? (
                <Clock className="w-8 h-8" />
              ) : (
                <XCircle className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold text-[#102540]">
                {mpReturnBanner.status === 'approved'
                  ? 'Pago aprobado en Mercado Pago'
                  : mpReturnBanner.status === 'pending'
                    ? 'Pago pendiente de acreditación'
                    : 'Pago no completado'}
              </h3>
              {mpReturnBanner.orderId && (
                <div className="inline-block px-3 py-1 rounded-full bg-slate-100 text-xs font-extrabold text-[#102540] tabular-nums">
                  Pedido: {mpReturnBanner.orderId}
                  {mpReturnBanner.paymentId ? ` · Pago #${mpReturnBanner.paymentId}` : ''}
                </div>
              )}
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                {mpReturnBanner.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMpReturnBanner(null)}
              className="w-full py-3 rounded-xl bg-[#102540] hover:bg-[#193860] text-white text-sm font-bold transition cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* Floating PWA Installation prompt on bottom-left for visitors */}
      {activeSection !== 'admin' && (
        <PWAInstallButton variant="floating" />
      )}

      {/* Floating WhatsApp Action Button */}
      {activeSection !== 'admin' && siteContent.whatsappButton?.enabled !== false && (
        <aside aria-label="Contacto rápido" className="fixed bottom-6 right-6 z-40">
          <a
            href={`https://wa.me/${formatWhatsAppPhone(siteContent.whatsappButton?.phone || siteContent.contact.whatsapp)}?text=${encodeURIComponent(siteContent.whatsappButton?.defaultMessage || 'Hola LUMESA, me comunico desde la página web para solicitar cotización y asesoría.')}`}
            target="_blank"
            rel="noreferrer"
            className="group flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white p-3.5 sm:px-4 sm:py-3 rounded-full shadow-2xl shadow-emerald-600/40 transition transform hover:scale-105 cursor-pointer"
            title="Atención directa por WhatsApp LUMESA"
          >
            <MessageCircle className="w-6 h-6 shrink-0" />
            <span className="hidden sm:inline text-xs font-bold tracking-wide">
              {siteContent.whatsappButton?.label || 'WhatsApp Asesor LUMESA'}
            </span>
          </a>
        </aside>
      )}
    </div>
  );
}
