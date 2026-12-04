import React, { useState } from 'react';
import { 
  Store, 
  Globe, 
  Package, 
  ShoppingBag, 
  Settings, 
  Plus, 
  Minus,
  Edit3, 
  Trash2, 
  Copy, 
  Eye, 
  EyeOff,
  Search, 
  TrendingUp, 
  Users, 
  Clock, 
  ShieldCheck, 
  Check, 
  Save, 
  ArrowLeft, 
  LogOut, 
  FileText, 
  Image as ImageIcon,
  KeyRound,
  RotateCcw,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Database,
  Code2,
  Download,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  ListPlus,
  Sliders,
  Award,
  Layers,
  LayoutGrid,
  Printer,
  Cpu,
  MessageCircle,
  MessageSquare,
  Tag,
  Laptop,
  Zap,
  CreditCard,
  Percent,
  Truck,
  ToggleLeft,
  ToggleRight,
  FileSpreadsheet,
  Building2,
  Upload,
  Power,
  Loader2,
  Receipt
} from 'lucide-react';
import { BillingModule } from './BillingModule';
import { LUMESA_SUPABASE_SQL } from '../../data/supabaseSql';
import { 
  testSupabaseConnection, 
  saveSiteContentToSupabase, 
  saveProductsBatchToSupabase, 
  saveOrderToSupabase, 
  saveContactLeadToSupabase,
  uploadSliderImageToSupabase,
  uploadBrandLogoToSupabase,
  SUPABASE_PROJECT_ID, 
  SUPABASE_URL, 
  SUPABASE_ANON_KEY 
} from '../../lib/supabase';
import {
  parseProductFile,
  exportProductsToCsv,
  exportProductsToXlsx,
  ParsedImportResult
} from '../../utils/productImportExport';
import { 
  AdminUser, 
  AdminRole, 
  Product, 
  OrderDetails, 
  SiteContent, 
  OrderStatus,
  ContentVisibility,
  StoreCategory,
  PaymentConfig,
  DiscountCoupon,
  FooterConfig,
  FooterLinkItem,
  AppSection,
  CoverageConfig,
  ProductListingType,
  BrandLogoSize,
  ContactLead,
  ContactLeadStatus,
  AdminCustomerSummary
} from '../../types';
import { getProductListingType, getListingTypeLabel, formatWhatsAppPhone, normalizeSupabaseStorageUrl } from '../../utils/productHelpers';
import {
  DEFAULT_VISIBILITY,
  INITIAL_SITE_CONTENT,
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_COVERAGE,
  DEFAULT_CONTACT_REASONS,
  DEFAULT_PRIVACY_NOTICE,
  DEFAULT_SPLASH_LOGO_URL,
  normalizeHeroSlides
} from '../../data/initialContent';
import { FormattedText } from '../FormattedText';

interface AdminDashboardProps {
  currentUser: AdminUser;
  adminToken?: string | null;
  onLogout: () => void;
  onExitToPublicSite: () => void;
  products: Product[];
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onImportProducts: (imported: Product[], mode: 'merge' | 'replace') => Promise<{ supabaseSynced?: boolean; supabaseError?: string } | void> | void;
  onClearAllProducts: () => Promise<void> | void;
  onViewProductModal: (product: Product) => void;
  orders: OrderDetails[];
  onUpdateOrderStatus: (
    orderId: string, 
    status: OrderStatus, 
    trackingNumber?: string,
    invoiceStatus?: 'pendiente' | 'emitida' | 'cancelada' | 'no_requerida',
    invoicePdfUrl?: string,
    invoiceXmlUrl?: string,
    internalNotes?: string
  ) => void;
  siteContent: SiteContent;
  onSaveSiteContent: (content: SiteContent) => Promise<boolean> | void;
  onResetFactoryData: () => void;
  onOpenNewProductModal: () => void;
  onOpenEditProductModal: (product: Product) => void;
  onOpenOrderDetailModal: (order: OrderDetails) => void;
  onChangeRole: (role: AdminRole) => void;
  onRefreshOrders?: () => Promise<void> | void;
  contactLeads?: ContactLead[];
  onRefreshLeads?: () => Promise<void> | void;
  onUpdateLeadStatus?: (leadId: string, status: ContactLeadStatus) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  adminToken = null,
  onLogout,
  onExitToPublicSite,
  products,
  onSaveProduct,
  onDeleteProduct,
  onImportProducts,
  onClearAllProducts,
  onViewProductModal,
  orders,
  onUpdateOrderStatus,
  siteContent,
  onSaveSiteContent,
  onResetFactoryData,
  onOpenNewProductModal,
  onOpenEditProductModal,
  onOpenOrderDetailModal,
  onChangeRole,
  onRefreshOrders,
  contactLeads = [],
  onRefreshLeads,
  onUpdateLeadStatus
}) => {
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [refreshingLeads, setRefreshingLeads] = useState(false);

  // Navigation tabs within Admin based on role
  const allowedTabs: { id: string; label: string; icon: React.ElementType }[] = [
    { id: 'resumen', label: 'Resumen & KPIs', icon: TrendingUp },
    ...(currentUser.role === 'super_admin' || currentUser.role === 'admin_tienda'
      ? [
          { id: 'productos', label: 'Catálogo de Productos', icon: Package },
          { id: 'categorias', label: 'Categorías Tienda', icon: Tag },
          { id: 'pedidos', label: 'Pedidos Recibidos', icon: ShoppingBag },
          { id: 'facturacion', label: 'Facturación CFDI 4.0', icon: Receipt },
          ...(siteContent.visibility?.showCustomerPortal
            ? [{ id: 'clientes', label: 'Clientes Registrados', icon: Users }]
            : []),
          { id: 'pagos', label: 'Mercado Pago & Cobros', icon: CreditCard }
        ]
      : []),
    { id: 'leads', label: `Solicitudes Contacto (${contactLeads.filter((l) => l.status === 'nuevo').length})`, icon: MessageSquare },
    ...(currentUser.role === 'super_admin' || currentUser.role === 'admin_web'
      ? [
          { id: 'cms', label: 'Editor Web (CMS)', icon: Globe }
        ]
      : []),
    ...(currentUser.role === 'super_admin'
      ? [
          { id: 'supabase', label: 'Supabase & Base de Datos', icon: Database }
        ]
      : []),
    { id: 'roles', label: 'Roles y Configuración', icon: KeyRound }
  ];

  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      const savedTab = localStorage.getItem('lumesa_admin_active_tab');
      if (savedTab && allowedTabs.some((t) => t.id === savedTab)) {
        return savedTab;
      }
    } catch {}
    return allowedTabs[0]?.id || 'resumen';
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('lumesa_admin_active_tab', activeTab);
    } catch {}
  }, [activeTab]);

  const [productSearch, setProductSearch] = useState('');

  // Registered Customers directory state (server-verified admin endpoint)
  const [registeredCustomers, setRegisteredCustomers] = useState<AdminCustomerSummary[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customersError, setCustomersError] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');

  const fetchRegisteredCustomers = React.useCallback(async () => {
    if (!adminToken) {
      setCustomersError(
        'Vuelve a iniciar sesión como administrador para consultar la lista protegida de clientes.'
      );
      return;
    }
    setLoadingCustomers(true);
    setCustomersError(null);
    try {
      const res = await fetch('/api/customer?action=admin_list', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${adminToken}`
        }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCustomersError(
          data.error || 'No se pudo cargar el directorio de clientes registrados.'
        );
        return;
      }
      setRegisteredCustomers(Array.isArray(data.customers) ? data.customers : []);
    } catch {
      setCustomersError('Error de conexión al consultar clientes registrados.');
    } finally {
      setLoadingCustomers(false);
    }
  }, [adminToken]);

  React.useEffect(() => {
    if (activeTab === 'clientes') {
      fetchRegisteredCustomers();
    }
  }, [activeTab, fetchRegisteredCustomers]);
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('todos');
  const [productStatusFilter, setProductStatusFilter] = useState<'todos' | 'activos' | 'desactivados'>('todos');
  const [productModalityFilter, setProductModalityFilter] = useState<'todos' | ProductListingType>('todos');

  // Product Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importParseResult, setImportParseResult] = useState<ParsedImportResult | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importingToDb, setImportingToDb] = useState(false);
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);

  // CMS state for web editing
  const [editableContent, setEditableContent] = useState<SiteContent>(() => ({
    ...siteContent,
    slides: normalizeHeroSlides(siteContent?.slides)
  }));
  const [cmsSaveNotice, setCmsSaveNotice] = useState(false);
  const [cmsSaving, setCmsSaving] = useState(false);

  React.useEffect(() => {
    if (cmsSaving) return;
    setEditableContent({
      ...siteContent,
      slides: normalizeHeroSlides(siteContent?.slides)
    });
  }, [siteContent._lastUpdated]);
  const [cmsSaveError, setCmsSaveError] = useState<string | null>(null);
  const [activeSlideEditor, setActiveSlideEditor] = useState<number>(0);
  const [uploadingSlideImage, setUploadingSlideImage] = useState(false);
  const [slideUploadError, setSlideUploadError] = useState<string | null>(null);
  const brandLogoInputRef = React.useRef<HTMLInputElement | null>(null);
  const splashLogoInputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploadingBrandLogo, setUploadingBrandLogo] = useState(false);
  const [uploadingSplashLogo, setUploadingSplashLogo] = useState(false);
  const [brandLogoNotice, setBrandLogoNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [newBulletInput, setNewBulletInput] = useState('');
  const [activeSoftwareIndex, setActiveSoftwareIndex] = useState<number>(0);
  const [newQueBulletInput, setNewQueBulletInput] = useState('');
  const [newChipInput, setNewChipInput] = useState('');
  const [newSoftwareBenefitInput, setNewSoftwareBenefitInput] = useState('');
  const [newEquiposLinkTitle, setNewEquiposLinkTitle] = useState('');
  const [newEquiposLinkTarget, setNewEquiposLinkTarget] = useState<AppSection>('renta_venta');
  const [newEmpresaLinkTitle, setNewEmpresaLinkTitle] = useState('');
  const [newEmpresaLinkTarget, setNewEmpresaLinkTarget] = useState<AppSection>('nosotros');
  const [newSectionsLinkTitle, setNewSectionsLinkTitle] = useState('');
  const [newSectionsLinkTarget, setNewSectionsLinkTarget] = useState<AppSection>('inicio');

  // Supabase state
  const [supabaseStatus, setSupabaseStatus] = useState<{
    tested: boolean;
    loading: boolean;
    success: boolean;
    message: string;
    tables: string[];
  }>({
    tested: false,
    loading: false,
    success: false,
    message: '',
    tables: []
  });
  const [syncingSupabase, setSyncingSupabase] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [copiedSQL, setCopiedSQL] = useState(false);

  // Sync if prop updates
  React.useEffect(() => {
    setEditableContent({
      ...siteContent,
      slides: normalizeHeroSlides(siteContent?.slides)
    });
  }, [siteContent]);

  const handleAddFeatureToSlide = () => {
    if (!newBulletInput.trim()) return;
    const currentNormalized = normalizeHeroSlides(editableContent.slides);
    const currentSlide = currentNormalized[activeSlideEditor] || currentNormalized[0];
    const currentFeatures = currentSlide.features || [];
    const updatedSlides = currentNormalized.map((s, idx) =>
      idx === activeSlideEditor ? { ...s, features: [...currentFeatures, newBulletInput.trim()] } : s
    );
    setEditableContent({ ...editableContent, slides: updatedSlides });
    setNewBulletInput('');
  };

  const handleRemoveFeatureFromSlide = (index: number) => {
    const currentNormalized = normalizeHeroSlides(editableContent.slides);
    const currentSlide = currentNormalized[activeSlideEditor] || currentNormalized[0];
    const updatedFeatures = (currentSlide.features || []).filter((_: string, i: number) => i !== index);
    const updatedSlides = currentNormalized.map((s, idx) =>
      idx === activeSlideEditor ? { ...s, features: updatedFeatures } : s
    );
    setEditableContent({ ...editableContent, slides: updatedSlides });
  };

  const handleSetImageFeaturesPreset = () => {
    const currentNormalized = normalizeHeroSlides(editableContent.slides);
    const updatedSlides = currentNormalized.map((s, idx) =>
      idx === activeSlideEditor
        ? {
            ...s,
            features: [
              'Multifuncionales A3 (hasta 11" x 17") y A4 compactos',
              'Renta 100% deducible de impuestos',
              'Mantenimiento y tóner original incluidos',
              'Servicio técnico certificado y soporte directo'
            ],
            ctaPrimaryText: 'Ver Catálogo de Equipos',
            ctaPrimaryAction: 'hardware',
            ctaSecondaryText: 'Calculadora de Renta',
            ctaSecondaryAction: 'contacto'
          }
        : s
    );
    setEditableContent({ ...editableContent, slides: updatedSlides });
  };

  const handleAddQueBullet = () => {
    if (!newQueBulletInput.trim()) return;
    const currentBullets = editableContent.about.queHacemosBullets || INITIAL_SITE_CONTENT.about.queHacemosBullets || [];
    setEditableContent({
      ...editableContent,
      about: {
        ...editableContent.about,
        queHacemosBullets: [...currentBullets, newQueBulletInput.trim()]
      }
    });
    setNewQueBulletInput('');
  };

  const handleRemoveQueBullet = (idx: number) => {
    const currentBullets = editableContent.about.queHacemosBullets || INITIAL_SITE_CONTENT.about.queHacemosBullets || [];
    setEditableContent({
      ...editableContent,
      about: {
        ...editableContent.about,
        queHacemosBullets: currentBullets.filter((_, i) => i !== idx)
      }
    });
  };

  const handleAddChip = () => {
    if (!newChipInput.trim()) return;
    const currentChips = editableContent.about.queHacemosChips || INITIAL_SITE_CONTENT.about.queHacemosChips || [];
    setEditableContent({
      ...editableContent,
      about: {
        ...editableContent.about,
        queHacemosChips: [...currentChips, newChipInput.trim()]
      }
    });
    setNewChipInput('');
  };

  const handleRemoveChip = (idx: number) => {
    const currentChips = editableContent.about.queHacemosChips || INITIAL_SITE_CONTENT.about.queHacemosChips || [];
    setEditableContent({
      ...editableContent,
      about: {
        ...editableContent.about,
        queHacemosChips: currentChips.filter((_, i) => i !== idx)
      }
    });
  };

  const handleAddSoftwareBenefit = (solIndex: number) => {
    if (!newSoftwareBenefitInput.trim()) return;
    const currentSection = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
    const currentSolutions = [...(currentSection.solutions || INITIAL_SITE_CONTENT.softwareSection!.solutions || [])];
    const targetSol = currentSolutions[solIndex];
    if (targetSol) {
      currentSolutions[solIndex] = {
        ...targetSol,
        benefits: [...targetSol.benefits, newSoftwareBenefitInput.trim()]
      };
      setEditableContent({
        ...editableContent,
        softwareSection: {
          ...currentSection,
          solutions: currentSolutions
        }
      });
      setNewSoftwareBenefitInput('');
    }
  };

  const handleRemoveSoftwareBenefit = (solIndex: number, benefitIndex: number) => {
    const currentSection = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
    const currentSolutions = [...(currentSection.solutions || INITIAL_SITE_CONTENT.softwareSection!.solutions || [])];
    const targetSol = currentSolutions[solIndex];
    if (targetSol) {
      currentSolutions[solIndex] = {
        ...targetSol,
        benefits: targetSol.benefits.filter((_, i) => i !== benefitIndex)
      };
      setEditableContent({
        ...editableContent,
        softwareSection: {
          ...currentSection,
          solutions: currentSolutions
        }
      });
    }
  };

  // Footer helpers
  const currentFooter: FooterConfig = {
    ...DEFAULT_FOOTER_CONFIG,
    ...(editableContent.footer || {})
  };

  const handleUpdateFooter = (patch: Partial<FooterConfig>) => {
    setEditableContent({
      ...editableContent,
      footer: {
        ...currentFooter,
        ...patch
      }
    });
  };

  const handleToggleFooterCard = async (
    key: 'showBanner' | 'showBrandColumn' | 'showSectionsColumn' | 'showEquiposColumn' | 'showEmpresaColumn' | 'showCopyrightBar'
  ) => {
    const currentValue = key === 'showSectionsColumn'
      ? currentFooter.showSectionsColumn === true
      : currentFooter[key] !== false;
    const updatedFooter: FooterConfig = {
      ...currentFooter,
      [key]: !currentValue
    };
    const updatedContent: SiteContent = {
      ...editableContent,
      footer: updatedFooter,
      _lastUpdated: Date.now()
    };
    setEditableContent(updatedContent);
    try {
      await onSaveSiteContent(updatedContent);
    } catch {}
  };

  const handleAddSectionsLink = () => {
    if (!newSectionsLinkTitle.trim()) return;
    const newLink: FooterLinkItem = {
      id: `sec-${Date.now()}`,
      label: newSectionsLinkTitle.trim(),
      target: newSectionsLinkTarget
    };
    handleUpdateFooter({
      sectionsLinks: [...(currentFooter.sectionsLinks || DEFAULT_FOOTER_CONFIG.sectionsLinks || []), newLink]
    });
    setNewSectionsLinkTitle('');
  };

  const handleRemoveSectionsLink = (index: number) => {
    const updated = (currentFooter.sectionsLinks || DEFAULT_FOOTER_CONFIG.sectionsLinks || []).filter((_, i) => i !== index);
    handleUpdateFooter({ sectionsLinks: updated });
  };

  const handleAddEquiposLink = () => {
    if (!newEquiposLinkTitle.trim()) return;
    const newLink: FooterLinkItem = {
      id: `eq-${Date.now()}`,
      label: newEquiposLinkTitle.trim(),
      target: newEquiposLinkTarget
    };
    handleUpdateFooter({
      equiposLinks: [...(currentFooter.equiposLinks || []), newLink]
    });
    setNewEquiposLinkTitle('');
  };

  const handleRemoveEquiposLink = (index: number) => {
    const updated = (currentFooter.equiposLinks || []).filter((_, i) => i !== index);
    handleUpdateFooter({ equiposLinks: updated });
  };

  const handleAddEmpresaLink = () => {
    if (!newEmpresaLinkTitle.trim()) return;
    const newLink: FooterLinkItem = {
      id: `em-${Date.now()}`,
      label: newEmpresaLinkTitle.trim(),
      target: newEmpresaLinkTarget
    };
    handleUpdateFooter({
      empresaLinks: [...(currentFooter.empresaLinks || []), newLink]
    });
    setNewEmpresaLinkTitle('');
  };

  const handleRemoveEmpresaLink = (index: number) => {
    const updated = (currentFooter.empresaLinks || []).filter((_, i) => i !== index);
    handleUpdateFooter({ empresaLinks: updated });
  };

  const handleTestSupabase = async () => {
    setSupabaseStatus({ tested: true, loading: true, success: false, message: 'Probando conexión con Supabase Cloud...', tables: [] });
    const res = await testSupabaseConnection();
    setSupabaseStatus({ tested: true, loading: false, success: res.success, message: res.message, tables: res.tables });
  };

  const handleSyncAllToSupabase = async () => {
    setSyncingSupabase(true);
    setSyncNotice('Iniciando sincronización completa con Supabase Cloud...');
    try {
      const contentOk = await saveSiteContentToSupabase(editableContent);
      const productsBatchRes = await saveProductsBatchToSupabase(products);
      const productsCount = productsBatchRes.count;

      let ordersCount = 0;
      for (const ord of orders) {
        const ok = await saveOrderToSupabase(ord);
        if (ok) ordersCount++;
      }

      let leadsCount = 0;
      for (const lead of contactLeads) {
        const ok = await saveContactLeadToSupabase(lead);
        if (ok) leadsCount++;
      }

      if (contentOk || productsCount > 0 || ordersCount > 0 || leadsCount > 0) {
        setSyncNotice(
          `¡Sincronización exitosa! CMS, ${productsCount} productos, ${ordersCount} pedidos y ${leadsCount} solicitudes de contacto sincronizados a Supabase.`
        );
      } else {
        setSyncNotice('Las tablas aún no existen en Supabase. Primero copia el script SQL y córrelo en el editor SQL de Supabase.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setSyncNotice(`Error al sincronizar: ${msg}`);
    } finally {
      setSyncingSupabase(false);
      setTimeout(() => setSyncNotice(null), 6000);
    }
  };

  const handleCopySQL = () => {
    navigator.clipboard.writeText(LUMESA_SUPABASE_SQL);
    setCopiedSQL(true);
    setTimeout(() => setCopiedSQL(false), 3000);
  };

  // Statistics
  const totalSalesRevenue = orders.reduce((sum, o) => o.status !== 'cancelado' ? sum + o.total : sum, 0);
  const pendingOrdersCount = orders.filter((o) => o.status === 'pendiente' || o.status === 'en_proceso').length;
  const inStockProductsCount = products.filter((p) => p.inStock).length;

  const filteredProducts = products.filter((p) => {
    if (productCategoryFilter !== 'todos' && p.category !== productCategoryFilter) return false;
    if (productStatusFilter === 'activos' && p.active === false) return false;
    if (productStatusFilter === 'desactivados' && p.active !== false) return false;
    if (productModalityFilter !== 'todos' && getProductListingType(p) !== productModalityFilter) return false;
    if (productSearch.trim()) {
      const q = productSearch.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.specs?.consumiblesPrincipales || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const currentVisibility: ContentVisibility = {
    ...DEFAULT_VISIBILITY,
    ...(editableContent.visibility || {}),
    showTrustMetrics: editableContent.showTrustMetrics ?? editableContent.visibility?.showTrustMetrics ?? false
  };

  const handleToggleVisibility = async (key: keyof ContentVisibility) => {
    const updatedVal = !currentVisibility[key];
    const updatedVis: ContentVisibility = {
      ...currentVisibility,
      [key]: updatedVal
    };
    const updated: SiteContent = {
      ...editableContent,
      showTrustMetrics: key === 'showTrustMetrics' ? updatedVal : (editableContent.showTrustMetrics ?? false),
      visibility: updatedVis,
      _lastUpdated: Date.now()
    };
    setEditableContent(updated);
    try {
      await onSaveSiteContent(updated);
    } catch {}
  };

  const handleBrandLogoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBrandLogo(true);
    setBrandLogoNotice(null);

    try {
      const res = await uploadBrandLogoToSupabase(file);
      if (!res.url) {
        setBrandLogoNotice({
          type: 'error',
          message: res.error || 'No se pudo subir el logotipo a Supabase Storage.'
        });
        return;
      }

      const updatedContent: SiteContent = {
        ...editableContent,
        brandLogoUrl: res.url,
        _lastUpdated: Date.now()
      };
      setEditableContent(updatedContent);
      const saved = await onSaveSiteContent(updatedContent);
      if (saved === false) {
        setBrandLogoNotice({
          type: 'error',
          message: 'El logotipo se subió a Supabase Storage, pero no se pudo actualizar site_content. Pulsa «Guardar Cambios de la Web».'
        });
      } else {
        setBrandLogoNotice({
          type: 'success',
          message: '¡Logotipo actualizado en Supabase! Ya se muestra en el encabezado, pie de página, pantalla de bienvenida y panel administrativo.'
        });
      }
    } catch {
      setBrandLogoNotice({
        type: 'error',
        message: 'Error inesperado al subir el logotipo. Inténtalo nuevamente.'
      });
    } finally {
      setUploadingBrandLogo(false);
      if (brandLogoInputRef.current) {
        brandLogoInputRef.current.value = '';
      }
    }
  };

  const handleSplashLogoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSplashLogo(true);
    setBrandLogoNotice(null);

    try {
      const res = await uploadBrandLogoToSupabase(file);
      if (!res.url) {
        setBrandLogoNotice({
          type: 'error',
          message: res.error || 'No se pudo subir el logotipo de bienvenida a Supabase Storage.'
        });
        return;
      }

      const updatedContent: SiteContent = {
        ...editableContent,
        splashLogoUrl: res.url,
        _lastUpdated: Date.now()
      };
      setEditableContent(updatedContent);
      const saved = await onSaveSiteContent(updatedContent);
      if (saved === false) {
        setBrandLogoNotice({
          type: 'error',
          message: 'El logo de bienvenida se subió a Supabase Storage, pero no se pudo actualizar site_content. Pulsa «Guardar Cambios de la Web».'
        });
      } else {
        setBrandLogoNotice({
          type: 'success',
          message: '¡Logotipo de la pantalla de bienvenida (Splash) actualizado y guardado en Supabase!'
        });
      }
    } catch {
      setBrandLogoNotice({
        type: 'error',
        message: 'Error inesperado al subir el logotipo de bienvenida. Inténtalo nuevamente.'
      });
    } finally {
      setUploadingSplashLogo(false);
      if (splashLogoInputRef.current) {
        splashLogoInputRef.current.value = '';
      }
    }
  };

  const BRAND_LOGO_SIZE_OPTIONS: {
    value: BrandLogoSize;
    label: string;
    scaleLabel: string;
    previewClass: string;
    adminHeaderClass: string;
  }[] = [
    {
      value: 'sm',
      label: 'Compacto',
      scaleLabel: '90%',
      previewClass: 'h-9 max-w-[165px]',
      adminHeaderClass: 'h-9 sm:h-10 max-w-[160px]'
    },
    {
      value: 'md',
      label: 'Normal',
      scaleLabel: '100%',
      previewClass: 'h-11 max-w-[205px]',
      adminHeaderClass: 'h-10 sm:h-12 max-w-[185px]'
    },
    {
      value: 'lg',
      label: 'Grande',
      scaleLabel: '120%',
      previewClass: 'h-14 max-w-[245px]',
      adminHeaderClass: 'h-11 sm:h-13 max-w-[215px]'
    },
    {
      value: 'xl',
      label: 'Muy Grande',
      scaleLabel: '140%',
      previewClass: 'h-16 max-w-[285px]',
      adminHeaderClass: 'h-12 sm:h-14 max-w-[245px]'
    },
    {
      value: '2xl',
      label: 'Extra Grande',
      scaleLabel: '160%',
      previewClass: 'h-[74px] max-w-[330px]',
      adminHeaderClass: 'h-13 sm:h-15 max-w-[270px]'
    }
  ];

  const currentEditableLogoSize: BrandLogoSize =
    BRAND_LOGO_SIZE_OPTIONS.some((opt) => opt.value === editableContent.brandLogoSize)
      ? (editableContent.brandLogoSize as BrandLogoSize)
      : 'md';

  const currentLiveLogoSize: BrandLogoSize =
    BRAND_LOGO_SIZE_OPTIONS.some((opt) => opt.value === siteContent.brandLogoSize)
      ? (siteContent.brandLogoSize as BrandLogoSize)
      : 'md';

  const activePreviewSizeOption =
    BRAND_LOGO_SIZE_OPTIONS.find((opt) => opt.value === currentEditableLogoSize) || BRAND_LOGO_SIZE_OPTIONS[1];
  const activeAdminHeaderSizeOption =
    BRAND_LOGO_SIZE_OPTIONS.find((opt) => opt.value === currentLiveLogoSize) || BRAND_LOGO_SIZE_OPTIONS[1];

  const handleBrandLogoSizeChange = async (nextSize: BrandLogoSize) => {
    setBrandLogoNotice(null);
    const updatedContent: SiteContent = {
      ...editableContent,
      brandLogoSize: nextSize,
      _lastUpdated: Date.now()
    };
    setEditableContent(updatedContent);
    const saved = await onSaveSiteContent(updatedContent);
    const selectedOpt = BRAND_LOGO_SIZE_OPTIONS.find((o) => o.value === nextSize);
    if (saved === false) {
      setBrandLogoNotice({
        type: 'error',
        message: 'Se actualizó localmente, pero no se pudo guardar el tamaño en Supabase. Pulsa «Guardar Cambios de la Web».'
      });
    } else {
      setBrandLogoNotice({
        type: 'success',
        message: `Tamaño del logotipo actualizado a «${selectedOpt?.label || nextSize} (${selectedOpt?.scaleLabel || ''})» y sincronizado en Supabase.`
      });
    }
  };

  const handleStepBrandLogoSize = (delta: -1 | 1) => {
    const idx = BRAND_LOGO_SIZE_OPTIONS.findIndex((opt) => opt.value === currentEditableLogoSize);
    const nextIdx = Math.max(0, Math.min(BRAND_LOGO_SIZE_OPTIONS.length - 1, idx + delta));
    if (nextIdx !== idx) {
      void handleBrandLogoSizeChange(BRAND_LOGO_SIZE_OPTIONS[nextIdx].value);
    }
  };

  const handleResetBrandLogo = async () => {
    setUploadingBrandLogo(true);
    setBrandLogoNotice(null);
    try {
      const updatedContent: SiteContent = {
        ...editableContent,
        brandLogoUrl: '',
        brandLogoSize: 'md',
        _lastUpdated: Date.now()
      };
      setEditableContent(updatedContent);
      await onSaveSiteContent(updatedContent);
      setBrandLogoNotice({
        type: 'success',
        message: 'Se restauró el logotipo oficial predeterminado de LUMESA y su tamaño normal en todo el sitio.'
      });
    } catch {
      setBrandLogoNotice({
        type: 'error',
        message: 'No se pudo restaurar el logotipo predeterminado.'
      });
    } finally {
      setUploadingBrandLogo(false);
    }
  };

  const handleSaveCMS = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCmsSaving(true);
    setCmsSaveError(null);
    const finalVis: ContentVisibility = {
      ...DEFAULT_VISIBILITY,
      ...(editableContent.visibility || {}),
      showTrustMetrics: editableContent.showTrustMetrics ?? editableContent.visibility?.showTrustMetrics ?? false
    };
    const normalizedSlidesToSave = normalizeHeroSlides(editableContent.slides).map((slide) => ({
      ...slide,
      imageUrl: normalizeSupabaseStorageUrl(slide.imageUrl)
    }));
    const contentToSave: SiteContent = {
      ...editableContent,
      slides: normalizedSlidesToSave,
      showTrustMetrics: finalVis.showTrustMetrics,
      visibility: finalVis,
      about: {
        ...INITIAL_SITE_CONTENT.about,
        ...editableContent.about,
        pillars: editableContent.about.pillars || INITIAL_SITE_CONTENT.about.pillars,
        queHacemosBullets: editableContent.about.queHacemosBullets || INITIAL_SITE_CONTENT.about.queHacemosBullets,
        queHacemosChips: editableContent.about.queHacemosChips || INITIAL_SITE_CONTENT.about.queHacemosChips
      },
      coverage: editableContent.coverage || INITIAL_SITE_CONTENT.coverage || DEFAULT_COVERAGE,
      hardwareSection: editableContent.hardwareSection || INITIAL_SITE_CONTENT.hardwareSection,
      softwareSection: editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection,
      whatsappButton: editableContent.whatsappButton || INITIAL_SITE_CONTENT.whatsappButton,
      contact: {
        ...INITIAL_SITE_CONTENT.contact,
        ...editableContent.contact
      },
      footer: editableContent.footer || INITIAL_SITE_CONTENT.footer || DEFAULT_FOOTER_CONFIG,
      _lastUpdated: Date.now()
    };
    try {
      await onSaveSiteContent(contentToSave);
      setCmsSaveNotice(true);
      setTimeout(() => setCmsSaveNotice(false), 4000);
    } catch {
      setCmsSaveError('Error al contactar Supabase. Los datos se guardaron localmente.');
      setTimeout(() => setCmsSaveError(null), 4000);
    } finally {
      setCmsSaving(false);
    }
  };

  const handleToggleProductStock = (product: Product) => {
    onSaveProduct({
      ...product,
      inStock: !product.inStock
    });
  };

  const handleToggleProductActive = (product: Product) => {
    onSaveProduct({
      ...product,
      active: product.active === false
    });
  };

  const handleDuplicateProduct = (product: Product) => {
    const duplicated: Product = {
      ...product,
      id: `prod-copy-${Date.now()}`,
      name: `${product.name} (Copia)`,
      code: `${product.code}-COPY`,
      reviewsCount: 0
    };
    onSaveProduct(duplicated);
  };

  const handleChangeProductListingType = (product: Product, newType: ProductListingType) => {
    onSaveProduct({
      ...product,
      listingType: newType
    });
  };

  const handleSelectImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportParseResult(null);
    setImportFileName(file.name);
    try {
      const parsed = await parseProductFile(file, products, categoriesList);
      if (parsed.products.length === 0) {
        setImportError('No se encontraron productos válidos en el archivo.');
      } else {
        setImportParseResult(parsed);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setImportError(msg);
    }
  };

  const handleConfirmImport = async () => {
    if (!importParseResult || importParseResult.products.length === 0) return;
    setImportingToDb(true);
    try {
      const res = await onImportProducts(importParseResult.products, importMode);
      if (res && res.supabaseSynced === false && res.supabaseError) {
        setCatalogNotice(
          `Se importaron ${importParseResult.products.length} productos en la tienda local, pero hubo una advertencia al sincronizar con Supabase: ${res.supabaseError}`
        );
      } else {
        setCatalogNotice(
          `¡Base de datos importada! Se cargaron ${importParseResult.products.length} de ${importParseResult.totalRowsRead} filas leídas y se sincronizaron con Supabase.`
        );
      }
      setTimeout(() => setCatalogNotice(null), 8000);
      setIsImportModalOpen(false);
      setImportParseResult(null);
      setImportFileName('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setImportError(`Error al importar: ${msg}`);
    } finally {
      setImportingToDb(false);
    }
  };

  // Synchronize active tab when switching roles
  React.useEffect(() => {
    const isTabAllowed = allowedTabs.some((t) => t.id === activeTab);
    if (!isTabAllowed) {
      if (currentUser.role === 'admin_web') {
        setActiveTab('cms');
      } else if (currentUser.role === 'admin_tienda') {
        setActiveTab('productos');
      } else {
        setActiveTab('resumen');
      }
    }
  }, [currentUser.role, allowedTabs, activeTab]);

  // ==========================================
  // STORE CATEGORIES & PAYMENT / MERCADO PAGO / COUPONS
  // ==========================================
  const [categoriesList, setCategoriesList] = useState<StoreCategory[]>(
    siteContent.storeCategories || INITIAL_SITE_CONTENT.storeCategories || []
  );
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<StoreCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    slug: '',
    description: '',
    icon: 'Package',
    active: true,
    order: 10
  });

  const mergePaymentConfig = (cfg?: PaymentConfig): PaymentConfig => ({
    ...INITIAL_SITE_CONTENT.paymentConfig!,
    ...(cfg || {}),
    cashOnDelivery: {
      ...INITIAL_SITE_CONTENT.paymentConfig!.cashOnDelivery!,
      ...(cfg?.cashOnDelivery || {})
    }
  });

  const [paymentConfigState, setPaymentConfigState] = useState<PaymentConfig>(() =>
    mergePaymentConfig(siteContent.paymentConfig)
  );

  React.useEffect(() => {
    if (siteContent.paymentConfig) {
      setPaymentConfigState(mergePaymentConfig(siteContent.paymentConfig));
    }
  }, [siteContent.paymentConfig]);
  const [mpServerStatus, setMpServerStatus] = useState<{
    loading: boolean;
    configured: boolean;
    mode: 'sandbox' | 'production' | 'unconfigured';
    webhookUrl: string;
    webhookSecretConfigured: boolean;
  }>({
    loading: false,
    configured: false,
    mode: 'unconfigured',
    webhookUrl: '',
    webhookSecretConfigured: false
  });
  const [mpWebhookCopied, setMpWebhookCopied] = useState(false);
  const [paymentsSaveNotice, setPaymentsSaveNotice] = useState(false);

  const fetchMpServerStatus = React.useCallback(async () => {
    setMpServerStatus((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch('/api/mercadopago/status');
      if (res.ok) {
        const data = await res.json();
        setMpServerStatus({
          loading: false,
          configured: Boolean(data.configured),
          mode: data.mode || 'unconfigured',
          webhookUrl: data.webhookUrl || `${window.location.origin}/api/mercadopago/webhook?source_news=webhooks`,
          webhookSecretConfigured: Boolean(data.webhookSecretConfigured)
        });
        return;
      }
    } catch {
      // Fallback if API route unavailable
    }
    setMpServerStatus({
      loading: false,
      configured: false,
      mode: 'unconfigured',
      webhookUrl: `${window.location.origin}/api/mercadopago/webhook?source_news=webhooks`,
      webhookSecretConfigured: false
    });
  }, []);

  React.useEffect(() => {
    if (activeTab === 'pagos') {
      fetchMpServerStatus();
    } else if (activeTab === 'pedidos' || activeTab === 'resumen') {
      onRefreshOrders?.();
    } else if (activeTab === 'leads') {
      onRefreshLeads?.();
    }
  }, [activeTab, fetchMpServerStatus]);

  const [couponsList, setCouponsList] = useState<DiscountCoupon[]>(
    siteContent.coupons || INITIAL_SITE_CONTENT.coupons || []
  );
  const [isAddingCoupon, setIsAddingCoupon] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'porcentaje' as 'porcentaje' | 'monto_fijo',
    discountValue: 10,
    minPurchase: 1000,
    maxUses: 100,
    expiryDate: '2026-12-31'
  });

  const [ordersSearch, setOrdersSearch] = useState('');
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<string>('todos');
  const [ordersPaymentFilter, setOrdersPaymentFilter] = useState<string>('todos');

  // Keep state in sync with siteContent
  React.useEffect(() => {
    if (siteContent.storeCategories) setCategoriesList(siteContent.storeCategories);
    if (siteContent.paymentConfig) setPaymentConfigState(siteContent.paymentConfig);
    if (siteContent.coupons) setCouponsList(siteContent.coupons);
  }, [siteContent]);

  // Categories Handlers
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) return;

    let updatedList: StoreCategory[];
    if (editingCategory) {
      updatedList = categoriesList.map(c => c.id === editingCategory.id ? {
        ...c,
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim() || categoryForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: categoryForm.description.trim(),
        icon: categoryForm.icon,
        order: Number(categoryForm.order) || 10,
        active: categoryForm.active
      } : c);
    } else {
      const newCat: StoreCategory = {
        id: `cat-${Date.now()}`,
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim() || categoryForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: categoryForm.description.trim(),
        icon: categoryForm.icon || 'Package',
        order: Number(categoryForm.order) || (categoriesList.length + 1) * 10,
        active: categoryForm.active
      };
      updatedList = [...categoriesList, newCat];
    }

    setCategoriesList(updatedList);
    onSaveSiteContent({ ...editableContent, storeCategories: updatedList });
    setIsAddingCategory(false);
    setEditingCategory(null);
    setCategoryForm({ name: '', slug: '', description: '', icon: 'Package', active: true, order: 10 });
  };

  const handleToggleCategoryActive = (catId: string) => {
    const updated = categoriesList.map(c => c.id === catId ? { ...c, active: !c.active } : c);
    setCategoriesList(updated);
    onSaveSiteContent({ ...editableContent, storeCategories: updated });
  };

  const handleDeleteCategory = (catId: string) => {
    if (confirm('¿Eliminar esta categoría? Los productos asociados permanecerán pero ya no tendrán este filtro.')) {
      const updated = categoriesList.filter(c => c.id !== catId);
      setCategoriesList(updated);
      onSaveSiteContent({ ...editableContent, storeCategories: updated });
    }
  };

  // Payments / Mercado Pago Handlers
  const handleSavePaymentConfig = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onSaveSiteContent({
      ...editableContent,
      paymentConfig: paymentConfigState
    });
    setPaymentsSaveNotice(true);
    setTimeout(() => setPaymentsSaveNotice(false), 2500);
  };

  // Coupon Handlers
  const handleSaveCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponForm.code.trim()) return;

    const newCoupon: DiscountCoupon = {
      id: `cpn-${Date.now()}`,
      code: couponForm.code.trim().toUpperCase(),
      discountType: couponForm.discountType,
      discountValue: Number(couponForm.discountValue) || 10,
      minPurchase: Number(couponForm.minPurchase) || 0,
      maxUses: Number(couponForm.maxUses) || 50,
      usesCount: 0,
      active: true,
      expiryDate: couponForm.expiryDate || '2026-12-31'
    };

    const updated = [newCoupon, ...couponsList];
    setCouponsList(updated);
    onSaveSiteContent({ ...editableContent, coupons: updated });
    setIsAddingCoupon(false);
    setCouponForm({ code: '', discountType: 'porcentaje', discountValue: 10, minPurchase: 1000, maxUses: 100, expiryDate: '2026-12-31' });
  };

  const handleToggleCoupon = (id: string) => {
    const updated = couponsList.map(c => c.id === id ? { ...c, active: !c.active } : c);
    setCouponsList(updated);
    onSaveSiteContent({ ...editableContent, coupons: updated });
  };

  const handleDeleteCoupon = (id: string) => {
    if (confirm('¿Eliminar este cupón de descuento?')) {
      const updated = couponsList.filter(c => c.id !== id);
      setCouponsList(updated);
      onSaveSiteContent({ ...editableContent, coupons: updated });
    }
  };

  // CSV & Excel Exporters
  const handleExportProductsCsv = () => {
    exportProductsToCsv(products);
  };

  const handleExportProductsXlsx = () => {
    exportProductsToXlsx(products);
  };

  const handleExportOrdersCsv = () => {
    const headers = ['Folio Pedido', 'Fecha', 'Cliente', 'Empresa', 'RFC', 'Uso CFDI', 'Régimen Fiscal', 'Teléfono', 'Email', 'Ciudad', 'Estado', 'Método Pago', 'Estatus Factura', 'Estatus Pedido', 'Guía', 'Subtotal', 'Descuento Cupón', 'IVA', 'Envío', 'Total MXN'];
    const rows = orders.map(o => [
      `"${o.orderId}"`,
      `"${o.date}"`,
      `"${o.customerName.replace(/"/g, '""')}"`,
      `"${(o.companyName || '').replace(/"/g, '""')}"`,
      `"${o.rfc}"`,
      `"${o.cfdiUse || ''}"`,
      `"${o.taxRegime || ''}"`,
      `"${o.phone}"`,
      `"${o.email}"`,
      `"${o.city}"`,
      `"${o.state}"`,
      `"${o.paymentMethod}"`,
      `"${o.invoiceStatus || 'pendiente'}"`,
      `"${o.status}"`,
      `"${o.trackingNumber || ''}"`,
      o.subtotal,
      o.discountAmount || 0,
      o.tax,
      o.shipping,
      o.total
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `lumesa_pedidos_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleQuickAdjustStock = (product: Product, delta: number) => {
    const currentQty = product.stockQuantity ?? (product.inStock ? 5 : 0);
    const newQty = Math.max(0, currentQty + delta);
    onSaveProduct({
      ...product,
      stockQuantity: newQty,
      inStock: newQty > 0
    });
  };

  // Filtered Orders
  const filteredOrders = orders.filter(o => {
    if (ordersStatusFilter !== 'todos' && o.status !== ordersStatusFilter) return false;
    if (ordersPaymentFilter !== 'todos' && o.paymentMethod !== ordersPaymentFilter) return false;
    if (ordersSearch.trim()) {
      const q = ordersSearch.toLowerCase();
      const matchId = o.orderId.toLowerCase().includes(q);
      const matchClient = o.customerName.toLowerCase().includes(q);
      const matchRfc = o.rfc.toLowerCase().includes(q);
      const matchCompany = (o.companyName || '').toLowerCase().includes(q);
      if (!matchId && !matchClient && !matchRfc && !matchCompany) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top Admin Navigation Bar */}
      <div className="bg-[#182F4F] text-white border-b border-[#394B61] sticky top-0 z-40 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-4">
            
            {/* Left: Branding & Role badge (Clean, completely un-encapsulated logo) */}
            <div className="flex items-center space-x-4">
              <img
                src={siteContent.brandLogoUrl?.trim() || '/lumesalogo.png'}
                alt="LUMESA"
                className={`${activeAdminHeaderSizeOption.adminHeaderClass} w-auto object-contain cursor-pointer select-none transition-all duration-200`}
                onClick={onExitToPublicSite}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith('/lumesalogo.png')) {
                    e.currentTarget.src = '/lumesalogo.png';
                  }
                }}
              />
              <div className="hidden sm:block border-l border-[#394B61] pl-4">
                <div className="text-xs font-bold text-white flex items-center space-x-2">
                  <span>Panel LUMESA</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                    currentUser.role === 'super_admin' 
                      ? 'bg-[#F27C36]/20 text-[#F27C36] border border-[#F27C36]/40'
                      : currentUser.role === 'admin_tienda'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                  }`}>
                    {currentUser.roleLabel}
                  </span>
                </div>
                <span className="text-[11px] text-slate-300">{currentUser.name}</span>
              </div>
            </div>

            {/* Right: Manual PDF, Exit to Website and Logout */}
            <div className="flex items-center space-x-2.5 sm:space-x-3">
              <a
                href="/Manual_Administracion_LUMESA.pdf"
                download="Manual_Administracion_LUMESA.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-[#F27C36]/15 hover:bg-[#F27C36] text-[#F27C36] hover:text-white text-xs font-bold border border-[#F27C36]/40 transition flex items-center space-x-1.5 shadow-sm"
                title="Descargar Manual de Administración LUMESA en PDF"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Manual PDF</span>
              </a>

              <button
                onClick={onExitToPublicSite}
                className="px-3.5 py-2 rounded-xl bg-[#394B61] hover:bg-[#000000] text-white text-xs font-bold border border-[#394B61] transition flex items-center space-x-1.5 shadow-sm"
                title="Ver la tienda y el sitio web público"
              >
                <Eye className="w-3.5 h-3.5 text-[#F27C36]" />
                <span>Ver Sitio Web</span>
              </button>

              <button
                onClick={onLogout}
                className="p-2 rounded-xl bg-[#394B61] hover:bg-rose-900/60 text-slate-300 hover:text-white border border-[#394B61] transition"
                title="Cerrar Sesión Administrativa"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 1-Click Role Switcher Bar in #000000 */}
        <div className="bg-[#000000] border-t border-b border-[#394B61] px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
            <div className="flex items-center space-x-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-[#F27C36]">
                Cambiar Rol en 1 Clic:
              </span>
              <span className="text-slate-400 hidden lg:inline">
                (Prueba directamente el panel LUMESA con cada rol)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Rol 1: Admin Página Web */}
              <button
                onClick={() => {
                  onChangeRole('admin_web');
                  setActiveTab('cms');
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between sm:justify-center space-x-2 border ${
                  currentUser.role === 'admin_web'
                    ? 'bg-purple-950 text-purple-200 border-purple-500 shadow-md ring-1 ring-purple-500/50'
                    : 'bg-black hover:bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-purple-500/50'
                }`}
                title="Cambiar a Rol Administrador Página Web (CMS)"
              >
                <div className="flex items-center space-x-1.5">
                  <Globe className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span>Admin Página Web</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-mono">
                  CMS
                </span>
              </button>

              {/* Rol 2: Admin Tienda en Línea */}
              <button
                onClick={() => {
                  onChangeRole('admin_tienda');
                  setActiveTab('productos');
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between sm:justify-center space-x-2 border ${
                  currentUser.role === 'admin_tienda'
                    ? 'bg-emerald-950 text-emerald-200 border-emerald-500 shadow-md ring-1 ring-emerald-500/50'
                    : 'bg-black hover:bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-emerald-500/50'
                }`}
                title="Cambiar a Rol Administrador Tienda en Línea (Catálogo y Pedidos)"
              >
                <div className="flex items-center space-x-1.5">
                  <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Admin Tienda en Línea</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                  Tienda
                </span>
              </button>

              {/* Rol 3: Super Administrador */}
              <button
                onClick={() => {
                  onChangeRole('super_admin');
                  setActiveTab('resumen');
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between sm:justify-center space-x-2 border ${
                  currentUser.role === 'super_admin'
                    ? 'bg-[#F27C36] text-white border-[#F27C36] shadow-md ring-1 ring-[#F27C36]/50'
                    : 'bg-[#182F4F] hover:bg-[#394B61] text-slate-200 border-[#394B61] hover:border-[#F27C36]'
                }`}
                title="Cambiar a Super Administrador (Acceso Maestro Total)"
              >
                <div className="flex items-center space-x-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>Super Administrador</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/30 text-white font-mono">
                  Full
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Context Role Guidance Banner */}
        {currentUser.role === 'admin_web' && (
          <div className="bg-purple-950/40 border-b border-purple-900/50 py-2.5 px-4 text-xs text-purple-200 text-center flex items-center justify-center space-x-2">
            <Globe className="w-4 h-4 text-purple-400 shrink-0" />
            <span>
              <strong>Rol Activo: Administrador Página Web (CMS LUMESA)</strong> — Tienes permisos para cambiar el contenido de toda la web: slider de 3 imágenes, Qué Hacemos, Sobre Nosotros, teléfonos y WhatsApp de contacto.
            </span>
          </div>
        )}

        {currentUser.role === 'admin_tienda' && (
          <div className="bg-emerald-950/40 border-b border-emerald-900/50 py-2.5 px-4 text-xs text-emerald-200 text-center flex items-center justify-center space-x-2">
            <Store className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>Rol Activo: Administrador de Tienda en Línea LUMESA</strong> — Tienes permisos para subir y editar productos, actualizar precios de venta y renta, stock y gestionar pedidos de clientes con facturación CFDI 4.0.
            </span>
          </div>
        )}

        {currentUser.role === 'super_admin' && (
          <div className="bg-[#182F4F] border-b border-[#394B61] py-2.5 px-4 text-xs text-white text-center flex items-center justify-center space-x-2">
            <KeyRound className="w-4 h-4 text-[#F27C36] shrink-0" />
            <span>
              <strong>Rol Activo: Super Administrador Total LUMESA</strong> — Control total unificado sobre la Tienda en Línea (productos y pedidos), el Editor Web (CMS de contenidos) y la configuración de roles.
            </span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="bg-[#182F4F] border-t border-[#394B61]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-1 sm:space-x-2 overflow-x-auto py-2">
            {allowedTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center space-x-2 whitespace-nowrap transition ${
                    isActive
                      ? 'bg-[#F27C36] text-white shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-[#394B61]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#F27C36]'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Admin Content Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* ========================================================= */}
        {/* TAB 1: RESUMEN / KPIS */}
        {/* ========================================================= */}
        {activeTab === 'resumen' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-2xl font-black text-white">
                Dashboard General de Administración
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                Monitoreo de tienda en línea, estado de pedidos e inventario Kyocera México.
              </p>
            </div>

            {/* KPI Cards (Black background, blue icons) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 shadow-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Ventas Totales Tienda
                  </span>
                  <div className="text-2xl font-black text-white mt-1 font-mono">
                    ${totalSalesRevenue.toLocaleString('es-MX')} <span className="text-xs font-normal text-neutral-400">MXN</span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-semibold mt-1 inline-block">
                    ● Facturación CFDI 4.0
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-blue-500">
                  <TrendingUp className="w-6 h-6 text-blue-500" />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 shadow-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Pedidos Recibidos
                  </span>
                  <div className="text-2xl font-black text-white mt-1">
                    {orders.length} <span className="text-xs font-normal text-neutral-400">órdenes</span>
                  </div>
                  <span className="text-[10px] text-blue-400 font-semibold mt-1 inline-block">
                    {pendingOrdersCount} pendientes de envío
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-blue-500">
                  <ShoppingBag className="w-6 h-6 text-blue-500" />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 shadow-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Productos en Catálogo
                  </span>
                  <div className="text-2xl font-black text-white mt-1">
                    {products.length} <span className="text-xs font-normal text-neutral-400">modelos</span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-semibold mt-1 inline-block">
                    {inStockProductsCount} con stock activo en SLP
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-blue-500">
                  <Package className="w-6 h-6 text-blue-500" />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 shadow-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Rol Autenticado
                  </span>
                  <div className="text-lg font-black text-white mt-1 capitalize">
                    {currentUser.role.replace('_', ' ')}
                  </div>
                  <span className="text-[10px] text-blue-400 font-semibold mt-1 inline-block">
                    Modo Autoadministrable Activo
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-blue-500">
                  <KeyRound className="w-6 h-6 text-blue-500" />
                </div>
              </div>
            </div>

            {/* Quick Actions Portal */}
            <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400">
                Acciones Rápidas de Administración
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(currentUser.role === 'super_admin' || currentUser.role === 'admin_tienda') && (
                  <>
                    <button
                      onClick={onOpenNewProductModal}
                      className="p-4 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-800 hover:border-neutral-700 transition flex items-center space-x-3 text-left"
                    >
                      <div className="p-2.5 rounded-xl bg-black border border-neutral-800 text-blue-500">
                        <Plus className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">Subir Nuevo Producto</div>
                        <div className="text-[11px] text-neutral-400">Añadir multifuncional, tóner o póliza</div>
                      </div>
                    </button>

                    <button
                      onClick={() => setActiveTab('pedidos')}
                      className="p-4 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-800 hover:border-neutral-700 transition flex items-center space-x-3 text-left"
                    >
                      <div className="p-2.5 rounded-xl bg-black border border-neutral-800 text-blue-500">
                        <ShoppingBag className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">Revisar Pedidos ({pendingOrdersCount})</div>
                        <div className="text-[11px] text-neutral-400">Ver guías, comprobantes y clientes</div>
                      </div>
                    </button>
                  </>
                )}

                {(currentUser.role === 'super_admin' || currentUser.role === 'admin_web') && (
                  <button
                    onClick={() => setActiveTab('cms')}
                    className="p-4 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-800 hover:border-neutral-700 transition flex items-center space-x-3 text-left"
                  >
                    <div className="p-2.5 rounded-xl bg-black border border-neutral-800 text-blue-500">
                      <Globe className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Editar Contenido Web</div>
                      <div className="text-[11px] text-neutral-400">Modificar slider, textos y contacto</div>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Recent Orders Overview */}
            <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Últimos Pedidos Registrados
                  </h3>
                  <span className="text-xs text-neutral-400">Actualizado en tiempo real</span>
                </div>
                {(currentUser.role === 'super_admin' || currentUser.role === 'admin_tienda') && (
                  <button
                    onClick={() => setActiveTab('pedidos')}
                    className="text-xs font-bold text-blue-400 hover:text-white"
                  >
                    Ver todos los pedidos →
                  </button>
                )}
              </div>

              <div className="divide-y divide-neutral-800">
                {orders.slice(0, 3).map((o) => (
                  <div 
                    key={o.orderId}
                    onClick={() => onOpenOrderDetailModal(o)}
                    className="py-3 flex items-center justify-between cursor-pointer hover:bg-neutral-900/50 px-2 rounded-xl transition"
                  >
                    <div>
                      <div className="text-xs font-bold text-white flex items-center space-x-2">
                        <span className="font-mono text-blue-400">{o.orderId}</span>
                        <span>• {o.customerName}</span>
                        <span className="text-[10px] font-normal text-neutral-400">({o.companyName})</span>
                      </div>
                      <span className="text-[11px] text-neutral-400">{o.date} • {o.items.length} artículos</span>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-black text-white font-mono">
                        ${o.total.toLocaleString('es-MX')} MXN
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                        {o.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: CATÁLOGO DE PRODUCTOS (ADMIN TIENDA) */}
        {/* ========================================================= */}
        {activeTab === 'productos' && (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Catálogo de Productos de la Tienda en Línea
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Importa tu base de datos (CSV / Excel), exporta, visualiza, edita, sube imágenes a Supabase, activa/desactiva o elimina productos.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setImportError(null);
                    setImportParseResult(null);
                    setImportFileName('');
                    setIsImportModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer"
                  title="Importar base de datos de productos desde CSV o Excel"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importar Base de Datos</span>
                </button>

                <button
                  onClick={handleExportProductsCsv}
                  disabled={products.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-neutral-200 border border-neutral-700 hover:border-emerald-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer"
                  title="Descargar base de datos completa en formato CSV"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Exportar CSV</span>
                </button>

                <button
                  onClick={handleExportProductsXlsx}
                  disabled={products.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-neutral-200 border border-neutral-700 hover:border-emerald-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer"
                  title="Descargar base de datos completa en formato Excel (.xlsx)"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Exportar Excel</span>
                </button>

                <button
                  onClick={onOpenNewProductModal}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-black text-white border border-neutral-700 hover:border-blue-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-blue-500" />
                  <span>Nuevo Producto</span>
                </button>

                {products.length > 0 && (
                  <button
                    onClick={() => {
                      if (confirm(`¿Vaciar los ${products.length} productos del catálogo actual y de Supabase? Esta acción no se puede deshacer.`)) {
                        onClearAllProducts();
                      }
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-red-950 text-red-400 border border-neutral-800 hover:border-red-700 font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer"
                    title="Eliminar todos los productos del catálogo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Vaciar</span>
                  </button>
                )}
              </div>
            </div>

            {catalogNotice && (
              <div className="p-3.5 rounded-2xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs font-bold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{catalogNotice}</span>
              </div>
            )}

            {/* Filter Bar */}
            <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4 relative">
                <input
                  type="text"
                  placeholder="Filtrar por nombre, SKU o consumible..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full text-xs bg-neutral-900 text-white pl-8 pr-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                />
                <Search className="w-3.5 h-3.5 text-blue-500 absolute left-2.5 top-2.5" />
              </div>

              <div className="sm:col-span-3">
                <select
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                  className="w-full text-xs bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">Todas las Categorías ({products.length})</option>
                  {categoriesList.map(cat => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name} ({products.filter(p => p.category === cat.slug).length})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  value={productModalityFilter}
                  onChange={(e) => setProductModalityFilter(e.target.value as 'todos' | ProductListingType)}
                  className="w-full text-xs bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">Venta / Renta (Todos)</option>
                  <option value="venta">Solo Venta ({products.filter(p => getProductListingType(p) === 'venta').length})</option>
                  <option value="renta">Solo Renta ({products.filter(p => getProductListingType(p) === 'renta').length})</option>
                  <option value="ambos">Venta y Renta ({products.filter(p => getProductListingType(p) === 'ambos').length})</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <select
                  value={productStatusFilter}
                  onChange={(e) => setProductStatusFilter(e.target.value as 'todos' | 'activos' | 'desactivados')}
                  className="w-full text-xs bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">Todos ({products.length})</option>
                  <option value="activos">Activos ({products.filter(p => p.active !== false).length})</option>
                  <option value="desactivados">Ocultos ({products.filter(p => p.active === false).length})</option>
                </select>
              </div>
            </div>

            {/* Products Table or Empty State */}
            {products.length === 0 ? (
              <div className="p-10 rounded-3xl border border-dashed border-neutral-700 bg-neutral-950 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-blue-400">
                  <Database className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">Catálogo vacío y listo para tu base de datos</h3>
                  <p className="text-xs text-neutral-400 max-w-md mx-auto mt-1">
                    Se han eliminado todos los productos de muestra. Sube tu archivo CSV o Excel (.xlsx) para importar tus productos directamente a la tienda y a Supabase.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setImportError(null);
                      setImportParseResult(null);
                      setImportFileName('');
                      setIsImportModalOpen(true);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center space-x-2 shadow-lg transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Importar Archivo CSV / Excel</span>
                  </button>
                  <button
                    onClick={onOpenNewProductModal}
                    className="px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-700 font-bold text-xs sm:text-sm flex items-center space-x-2 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-blue-400" />
                    <span>Crear Producto Manualmente</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-neutral-800 overflow-hidden bg-neutral-950 shadow-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-black border-b border-neutral-800 text-neutral-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-3.5 px-4">Producto / SKU</th>
                        <th className="py-3.5 px-4">Categoría / Tipo</th>
                        <th className="py-3.5 px-4">Modalidad</th>
                        <th className="py-3.5 px-4">Precios</th>
                        <th className="py-3.5 px-4 text-center">Stock SLP</th>
                        <th className="py-3.5 px-4 text-center">Estado Tienda</th>
                        <th className="py-3.5 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/80">
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-neutral-500">
                            No hay productos que coincidan con el filtro seleccionado.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((p) => {
                          const stockCount = p.stockQuantity ?? (p.inStock ? 5 : 0);
                          const isLowStock = stockCount <= (p.minStockAlert ?? 2) && stockCount > 0;
                          const isOutOfStock = stockCount === 0 || !p.inStock;
                          const isActive = p.active !== false;
                          const listingType = getProductListingType(p);

                          return (
                            <tr key={p.id} className={`hover:bg-neutral-900/50 transition ${!isActive ? 'opacity-60' : ''}`}>
                              <td className="py-3 px-4">
                                <div className="flex items-center space-x-3">
                                  <div className="w-11 h-11 rounded-xl bg-black border border-neutral-800 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                    {p.image ? (
                                      <img
                                        src={p.image}
                                        alt={p.name}
                                        className="w-full h-full object-contain"
                                      />
                                    ) : (
                                      <ImageIcon className="w-5 h-5 text-neutral-600" />
                                    )}
                                  </div>
                                  <div>
                                    <div className="font-bold text-white flex items-center space-x-1.5">
                                      <span>{p.name}</span>
                                      {p.datasheetUrl && (
                                        <span className="text-[10px] text-sky-400 bg-sky-950 px-1.5 py-0.2 rounded border border-sky-800" title="Cuenta con ficha técnica PDF">
                                          PDF
                                        </span>
                                      )}
                                    </div>
                                    <div className="font-mono text-[10px] text-blue-400">{p.code}</div>
                                    {p.specs?.velocidad && (
                                      <div className="text-[10px] text-neutral-400 mt-0.5">
                                        {p.specs.velocidad} {p.specs?.resolucion ? `• ${p.specs.resolucion}` : ''}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-neutral-900 text-neutral-300 border border-neutral-800 inline-block">
                                  {p.categoryLabel || p.category}
                                </span>
                                <div className="text-[10px] text-neutral-400 mt-1">
                                  {p.specs?.tipoImpresion || (p.specs?.color ? 'Color' : 'Monocromo (B&N)')}
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <select
                                  value={listingType}
                                  onChange={(e) => handleChangeProductListingType(p, e.target.value as ProductListingType)}
                                  className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${
                                    listingType === 'renta'
                                      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                                      : listingType === 'ambos'
                                      ? 'bg-amber-950/70 text-amber-300 border-amber-700'
                                      : 'bg-blue-950/70 text-blue-300 border-blue-700'
                                  }`}
                                  title="Asignar modalidad en tienda (Venta, Renta o Ambos)"
                                >
                                  <option value="venta">Solo Venta</option>
                                  <option value="renta">Solo Renta (WhatsApp)</option>
                                  <option value="ambos">Venta y Renta</option>
                                </select>
                              </td>

                              <td className="py-3 px-4 font-mono font-bold text-white">
                                {listingType !== 'renta' && (
                                  p.price > 0 ? (
                                    <span>${p.price.toLocaleString('es-MX')} MXN</span>
                                  ) : (
                                    <div className="space-y-1">
                                      <button
                                        type="button"
                                        onClick={() => onOpenEditProductModal(p)}
                                        title="Asigna un precio mayor a $0 para habilitar el botón Agregar al carrito en la tienda"
                                        className="text-[10px] px-2 py-0.5 rounded bg-amber-950 hover:bg-amber-900 text-amber-300 border border-amber-700 inline-flex items-center gap-1 cursor-pointer transition"
                                      >
                                        <AlertCircle className="w-3 h-3 shrink-0" />
                                        <span>Sin precio ($0) · Asignar</span>
                                      </button>
                                      <div className="text-[10px] font-normal text-amber-400/80">
                                        Carrito desactivado sin precio
                                      </div>
                                    </div>
                                  )
                                )}
                                {(listingType === 'renta' || listingType === 'ambos') && (
                                  <div className="text-[10px] text-emerald-400 font-normal mt-0.5">
                                    {p.rentalPriceMonthly
                                      ? `Renta: $${p.rentalPriceMonthly.toLocaleString('es-MX')}/mes`
                                      : 'Renta: Informes WhatsApp'}
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-4 text-center">
                                <div className="inline-flex items-center space-x-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
                                  <button
                                    onClick={() => handleQuickAdjustStock(p, -1)}
                                    className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-xs flex items-center justify-center transition"
                                    title="Reducir stock (-1)"
                                  >
                                    -
                                  </button>
                                  <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-xs ${
                                    isOutOfStock 
                                      ? 'bg-red-950 text-red-400 border border-red-800' 
                                      : isLowStock 
                                        ? 'bg-amber-950 text-amber-300 border border-amber-700 animate-pulse' 
                                        : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                  }`}>
                                    {stockCount} pzas
                                  </span>
                                  <button
                                    onClick={() => handleQuickAdjustStock(p, 1)}
                                    className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-xs flex items-center justify-center transition"
                                    title="Aumentar stock (+1)"
                                  >
                                    +
                                  </button>
                                </div>
                              </td>

                              <td className="py-3 px-4 text-center">
                                <button
                                  onClick={() => handleToggleProductActive(p)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase inline-flex items-center space-x-1 border transition cursor-pointer ${
                                    isActive
                                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700 hover:bg-emerald-900'
                                      : 'bg-neutral-900 text-neutral-400 border-neutral-700 hover:text-white'
                                  }`}
                                  title={isActive ? 'Clic para desactivar (ocultar de la tienda)' : 'Clic para activar en tienda'}
                                >
                                  <Power className="w-3 h-3" />
                                  <span>{isActive ? 'Activo' : 'Desactivado'}</span>
                                </button>
                              </td>

                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end space-x-1.5">
                                  <button
                                    onClick={() => onViewProductModal(p)}
                                    className="p-1.5 rounded-lg bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800 hover:border-emerald-500 transition cursor-pointer"
                                    title="Ver ficha técnica completa"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                  </button>

                                  <button
                                    onClick={() => onOpenEditProductModal(p)}
                                    className="p-1.5 rounded-lg bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800 hover:border-blue-500 transition cursor-pointer"
                                    title="Editar producto y subir imagen"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                                  </button>

                                  <button
                                    onClick={() => handleDuplicateProduct(p)}
                                    className="p-1.5 rounded-lg bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800 transition cursor-pointer"
                                    title="Duplicar producto"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-blue-400" />
                                  </button>

                                  <button
                                    onClick={() => {
                                      if (confirm(`¿Eliminar definitivamente el producto ${p.name}?`)) {
                                        onDeleteProduct(p.id);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-neutral-900 text-neutral-400 hover:text-red-400 border border-neutral-800 transition cursor-pointer"
                                    title="Borrar producto"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal de Importación de Base de Datos (CSV / Excel) */}
            {isImportModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden">
                <div
                  onClick={() => !importingToDb && setIsImportModalOpen(false)}
                  className="fixed inset-0 bg-black/85 backdrop-blur-md"
                />
                <div className="relative bg-neutral-950 text-white rounded-3xl border border-neutral-800 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden z-10">
                  <div className="px-6 py-4 bg-black border-b border-neutral-800 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-400">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Importar Base de Datos de Productos</h3>
                        <p className="text-xs text-neutral-400">
                          Compatible con archivos CSV (.csv) y Excel (.xlsx, .xls) con tus columnas técnicas
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => !importingToDb && setIsImportModalOpen(false)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-900 transition"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                    {/* File Selector */}
                    <div className="p-5 rounded-2xl bg-black border border-dashed border-neutral-700 text-center space-y-3">
                      <FileSpreadsheet className="w-10 h-10 text-emerald-400 mx-auto" />
                      <div>
                        <p className="text-sm font-bold text-white">
                          {importFileName ? `Archivo seleccionado: ${importFileName}` : 'Selecciona tu archivo CSV o Excel'}
                        </p>
                        <p className="text-[11px] text-neutral-400 mt-1">
                          Detecta automáticamente las columnas SKU / Modelo, Nombre del Producto, Categoría, Tipo de Impresión, Velocidad, Resolución, Ciclo Máx., Volumen Rec., Pantalla, Memoria, Funciones, Conectividad, Consumibles, Dimensiones, Peso y precios/stock si existen.
                        </p>
                      </div>
                      <label className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer transition">
                        <Upload className="w-4 h-4" />
                        <span>Elegir Archivo (.csv, .xlsx, .xls)</span>
                        <input
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          onChange={handleSelectImportFile}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {importError && (
                      <div className="p-3.5 rounded-xl bg-red-950/70 border border-red-800 text-red-300 flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{importError}</span>
                      </div>
                    )}

                    {importParseResult && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className={`p-3.5 rounded-xl border cursor-pointer flex items-start space-x-2.5 ${
                            importMode === 'merge' ? 'bg-blue-950/40 border-blue-500' : 'bg-neutral-900 border-neutral-800'
                          }`}>
                            <input
                              type="radio"
                              name="importMode"
                              checked={importMode === 'merge'}
                              onChange={() => setImportMode('merge')}
                              className="mt-0.5"
                            />
                            <div>
                              <div className="font-bold text-white">Agregar y Actualizar por SKU (Recomendado)</div>
                              <div className="text-[11px] text-neutral-400">
                                Crea los productos nuevos y actualiza los existentes que coincidan por SKU sin borrar imágenes ni precios ya configurados.
                              </div>
                            </div>
                          </label>

                          <label className={`p-3.5 rounded-xl border cursor-pointer flex items-start space-x-2.5 ${
                            importMode === 'replace' ? 'bg-amber-950/40 border-amber-500' : 'bg-neutral-900 border-neutral-800'
                          }`}>
                            <input
                              type="radio"
                              name="importMode"
                              checked={importMode === 'replace'}
                              onChange={() => setImportMode('replace')}
                              className="mt-0.5"
                            />
                            <div>
                              <div className="font-bold text-white">Reemplazar Todo el Catálogo</div>
                              <div className="text-[11px] text-neutral-400">
                                Borra los productos anteriores y deja únicamente los {importParseResult.products.length} productos de este archivo.
                              </div>
                            </div>
                          </label>
                        </div>

                        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-800 text-emerald-300 font-semibold flex items-center justify-between">
                          <span>
                            ✓ Se leyeron {importParseResult.products.length} productos listos para importar.
                          </span>
                          <span className="text-[11px] text-emerald-400">
                            {importParseResult.detectedColumns.length} columnas detectadas
                          </span>
                        </div>

                        {importParseResult.warnings.length > 0 && (
                          <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-800 text-amber-300 space-y-1">
                            {importParseResult.warnings.map((w, idx) => (
                              <div key={idx}>• {w}</div>
                            ))}
                          </div>
                        )}

                        <div className="rounded-2xl border border-neutral-800 overflow-hidden max-h-64 overflow-y-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead className="bg-black text-neutral-400 sticky top-0">
                              <tr>
                                <th className="p-2.5">SKU / Modelo</th>
                                <th className="p-2.5">Nombre</th>
                                <th className="p-2.5">Categoría</th>
                                <th className="p-2.5">Modalidad</th>
                                <th className="p-2.5">Tipo</th>
                                <th className="p-2.5">Velocidad</th>
                                <th className="p-2.5">Consumibles</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-800 bg-neutral-900/40">
                              {importParseResult.products.map((item, idx) => (
                                <tr key={idx}>
                                  <td className="p-2.5 font-mono text-blue-400">{item.code}</td>
                                  <td className="p-2.5 font-bold text-white">{item.name}</td>
                                  <td className="p-2.5 text-neutral-300">{item.categoryLabel}</td>
                                  <td className="p-2.5 text-emerald-300 font-semibold">{getListingTypeLabel(getProductListingType(item))}</td>
                                  <td className="p-2.5 text-neutral-300">{item.specs.tipoImpresion}</td>
                                  <td className="p-2.5 text-neutral-300">{item.specs.velocidad}</td>
                                  <td className="p-2.5 text-neutral-400 truncate max-w-[180px]">{item.specs.consumiblesPrincipales}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-6 py-4 bg-black border-t border-neutral-800 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={importingToDb}
                      onClick={() => setIsImportModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-neutral-800 text-neutral-400 hover:text-white text-xs font-bold transition"
                    >
                      Cancelar
                    </button>

                    <button
                      type="button"
                      disabled={!importParseResult || importParseResult.products.length === 0 || importingToDb}
                      onClick={handleConfirmImport}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold flex items-center space-x-2 transition cursor-pointer"
                    >
                      {importingToDb ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Importando a Supabase...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Confirmar Importación ({importParseResult?.products.length || 0} productos)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: GESTIÓN DE CATEGORÍAS TIENDA (ADMIN TIENDA) */}
        {/* ========================================================= */}
        {activeTab === 'categorias' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Categorías de la Tienda en Línea
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Cree nuevas familias de productos (ej. Refacciones, Finisher, Consumibles), defina su slug URL y active o desactive su visibilidad.
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingCategory(null);
                  setCategoryForm({ name: '', slug: '', description: '', icon: 'Tag', active: true, order: (categoriesList.length + 1) * 10 });
                  setIsAddingCategory(true);
                }}
                className="px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-black text-white border border-neutral-700 hover:border-blue-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition"
              >
                <Plus className="w-4 h-4 text-blue-500" />
                <span>+ Nueva Categoría</span>
              </button>
            </div>

            {/* Create/Edit Category Form Modal */}
            {isAddingCategory && (
              <form onSubmit={handleSaveCategory} className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-2xl space-y-4">
                <h3 className="text-base font-bold text-white flex items-center space-x-2">
                  <Tag className="w-4 h-4 text-blue-400" />
                  <span>{editingCategory ? 'Editar Categoría' : 'Dar de Alta Nueva Categoría'}</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Nombre de la Categoría *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Refacciones & Kits de Mantenimiento"
                      value={categoryForm.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCategoryForm({
                          ...categoryForm,
                          name: val,
                          slug: editingCategory ? categoryForm.slug : val.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
                        });
                      }}
                      className="w-full text-xs bg-neutral-900 text-white p-2.5 rounded-xl border border-neutral-800 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Slug URL (Identificador) *</label>
                    <input
                      type="text"
                      required
                      placeholder="ej. refacciones-kits"
                      value={categoryForm.slug}
                      onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                      className="w-full text-xs bg-neutral-900 text-white p-2.5 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Orden de Presentación</label>
                    <input
                      type="number"
                      value={categoryForm.order}
                      onChange={(e) => setCategoryForm({ ...categoryForm, order: Number(e.target.value) })}
                      className="w-full text-xs bg-neutral-900 text-white p-2.5 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Estado de la Categoría</label>
                    <select
                      value={categoryForm.active ? 'true' : 'false'}
                      onChange={(e) => setCategoryForm({ ...categoryForm, active: e.target.value === 'true' })}
                      className="w-full text-xs bg-neutral-900 text-white p-2.5 rounded-xl border border-neutral-800 focus:border-blue-500"
                    >
                      <option value="true">Activa (Visible en tienda)</option>
                      <option value="false">Inactiva (Oculta)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="block text-xs text-neutral-400 mb-1">Descripción Breve</label>
                    <input
                      type="text"
                      placeholder="Breve reseña sobre los equipos o insumos de esta categoría..."
                      value={categoryForm.description}
                      onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                      className="w-full text-xs bg-neutral-900 text-white p-2.5 rounded-xl border border-neutral-800 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory(false);
                      setEditingCategory(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md"
                  >
                    {editingCategory ? 'Actualizar Categoría' : 'Guardar Categoría'}
                  </button>
                </div>
              </form>
            )}

            {/* Categories Table */}
            <div className="rounded-3xl border border-neutral-800 overflow-hidden bg-neutral-950 shadow-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-black border-b border-neutral-800 text-neutral-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3.5 px-4">Orden</th>
                    <th className="py-3.5 px-4">Nombre de Categoría</th>
                    <th className="py-3.5 px-4">Slug URL</th>
                    <th className="py-3.5 px-4">Productos Asociados</th>
                    <th className="py-3.5 px-4 text-center">Estado</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/80">
                  {categoriesList.sort((a, b) => a.order - b.order).map((cat) => {
                    const count = products.filter(p => p.category === cat.slug).length;
                    return (
                      <tr key={cat.id} className="hover:bg-neutral-900/50 transition">
                        <td className="py-3 px-4 font-mono text-neutral-500">
                          #{cat.order}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{cat.name}</div>
                          {cat.description && <div className="text-[11px] text-neutral-400">{cat.description}</div>}
                        </td>
                        <td className="py-3 px-4 font-mono text-blue-400 text-[11px]">
                          /{cat.slug}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-neutral-900 text-neutral-300 border border-neutral-800">
                            {count} {count === 1 ? 'producto' : 'productos'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => handleToggleCategoryActive(cat.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition ${
                              cat.active
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                                : 'bg-neutral-900 text-neutral-500 border border-neutral-800'
                            }`}
                          >
                            {cat.active ? 'Activa' : 'Oculta'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => {
                                setEditingCategory(cat);
                                setCategoryForm({
                                  name: cat.name,
                                  slug: cat.slug,
                                  description: cat.description || '',
                                  icon: cat.icon || 'Tag',
                                  active: cat.active,
                                  order: cat.order
                                });
                                setIsAddingCategory(true);
                              }}
                              className="p-1.5 rounded-lg bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800 hover:border-blue-500 transition"
                              title="Editar categoría"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(cat.id)}
                              className="p-1.5 rounded-lg bg-neutral-900 text-neutral-400 hover:text-red-400 border border-neutral-800 transition"
                              title="Eliminar categoría"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: GESTIÓN DE PEDIDOS RECIBIDOS (ADMIN TIENDA) */}
        {/* ========================================================= */}
        {activeTab === 'pedidos' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Bandeja de Pedidos de la Tienda en Línea
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Revise pedidos confirmados en checkout, asigne guías de paquetería, emita CFDI 4.0 y exporte reportes en CSV.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onRefreshOrders && (
                  <button
                    type="button"
                    disabled={refreshingOrders}
                    onClick={async () => {
                      setRefreshingOrders(true);
                      try {
                        await onRefreshOrders();
                      } finally {
                        setRefreshingOrders(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 hover:border-blue-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer disabled:opacity-50"
                    title="Actualizar pedidos desde Supabase"
                  >
                    <RefreshCw className={`w-4 h-4 text-blue-400 ${refreshingOrders ? 'animate-spin' : ''}`} />
                    <span>{refreshingOrders ? 'Actualizando...' : 'Refrescar Pedidos'}</span>
                  </button>
                )}

                <button
                  onClick={handleExportOrdersCsv}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 hover:border-emerald-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer"
                  title="Descargar pedidos en formato CSV para Excel"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Exportar Pedidos a CSV</span>
                </button>
              </div>
            </div>

            {/* Orders Filter Bar */}
            <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6 relative">
                <input
                  type="text"
                  placeholder="Buscar por folio, cliente, empresa o RFC..."
                  value={ordersSearch}
                  onChange={(e) => setOrdersSearch(e.target.value)}
                  className="w-full text-xs bg-neutral-900 text-white pl-8 pr-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                />
                <Search className="w-3.5 h-3.5 text-blue-500 absolute left-2.5 top-2.5" />
              </div>

              <div className="sm:col-span-3">
                <select
                  value={ordersStatusFilter}
                  onChange={(e) => setOrdersStatusFilter(e.target.value)}
                  className="w-full text-xs bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">Todos los Estados</option>
                  <option value="pendiente">Pendiente de Pago</option>
                  <option value="confirmado">Confirmado</option>
                  <option value="en_proceso">En Almacén / Preparación</option>
                  <option value="enviado">Enviado con Guía</option>
                  <option value="entregado">Entregado</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  value={ordersPaymentFilter}
                  onChange={(e) => setOrdersPaymentFilter(e.target.value)}
                  className="w-full text-xs bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">Todos los Métodos</option>
                  <option value="contra_entrega">Pago contra entrega</option>
                  <option value="mercadopago">Mercado Pago</option>
                  <option value="spei">Transferencia SPEI</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="paypal">PayPal</option>
                  <option value="credito-empresarial">Orden de Compra / Renta</option>
                </select>
              </div>
            </div>

            {/* Orders Table */}
            <div className="rounded-3xl border border-neutral-800 overflow-hidden bg-neutral-950 shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-black border-b border-neutral-800 text-neutral-400 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3.5 px-4">Folio / Fecha</th>
                      <th className="py-3.5 px-4">Cliente / Razón Social</th>
                      <th className="py-3.5 px-4">Método de Pago</th>
                      <th className="py-3.5 px-4">CFDI 4.0</th>
                      <th className="py-3.5 px-4">Artículos</th>
                      <th className="py-3.5 px-4">Total</th>
                      <th className="py-3.5 px-4 text-center">Estado</th>
                      <th className="py-3.5 px-4 text-right">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/80">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-neutral-500">
                          No se encontraron pedidos con los filtros especificados.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => (
                        <tr 
                          key={order.orderId}
                          className="hover:bg-neutral-900/50 transition cursor-pointer"
                          onClick={() => onOpenOrderDetailModal(order)}
                        >
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-blue-400 block">{order.orderId}</span>
                            <span className="text-[10px] text-neutral-500">{order.date}</span>
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-bold text-white">{order.customerName}</div>
                            <div className="text-[10px] text-neutral-400 font-mono">
                              RFC: {order.rfc} {order.companyName ? `• ${order.companyName}` : ''}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                              order.paymentMethod === 'contra_entrega'
                                ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                : order.paymentMethod === 'mercadopago'
                                  ? 'bg-sky-950 text-sky-300 border-sky-800'
                                  : order.paymentMethod === 'paypal'
                                    ? 'bg-indigo-950 text-indigo-300 border-indigo-800'
                                    : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                            }`}>
                              {order.paymentMethod === 'contra_entrega'
                                ? 'Contra Entrega'
                                : order.paymentMethod === 'mercadopago'
                                  ? 'Mercado Pago'
                                  : order.paymentMethod === 'spei'
                                    ? 'SPEI'
                                    : order.paymentMethod === 'tarjeta'
                                      ? 'Tarjeta'
                                      : order.paymentMethod === 'paypal'
                                        ? 'PayPal'
                                        : 'Crédito'}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              order.invoiceStatus === 'emitida'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : order.invoiceStatus === 'cancelada'
                                  ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                  : order.invoiceStatus === 'no_requerida'
                                    ? 'bg-neutral-900 text-neutral-500 border border-neutral-800'
                                    : 'bg-amber-950 text-amber-300 border border-amber-800'
                            }`}>
                              {order.invoiceStatus === 'emitida'
                                ? '✓ Emitida'
                                : order.invoiceStatus === 'cancelada'
                                  ? '✕ Cancelada'
                                  : order.invoiceStatus === 'no_requerida'
                                    ? 'No Requerida'
                                    : '⏳ Pendiente'}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-neutral-300">
                            {order.items.length} {order.items.length === 1 ? 'artículo' : 'artículos'}
                          </td>

                          <td className="py-3 px-4 font-mono font-black text-white">
                            ${order.total.toLocaleString('es-MX')} MXN
                          </td>

                          <td className="py-3 px-4 text-center">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-900 text-blue-400 border border-neutral-800">
                              {order.status}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenOrderDetailModal(order);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-800 hover:border-blue-500 text-[11px] font-bold transition"
                            >
                              Gestionar
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3A-BIS: FACTURACIÓN ELECTRÓNICA CFDI 4.0 (PAC / SAT)  */}
        {/* ========================================================= */}
        {activeTab === 'facturacion' && (
          <BillingModule
            adminToken={adminToken}
            orders={orders}
            onRefreshOrders={onRefreshOrders}
          />
        )}

        {/* ========================================================= */}
        {/* TAB 3B: BANDEJA DE SOLICITUDES DE CONTACTO (LEADS) */}
        {/* ========================================================= */}
        {activeTab === 'leads' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Solicitudes de Contacto y Cotizaciones (Leads)
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Mensajes enviados desde el formulario de Contacto del sitio web, sincronizados con Supabase.
                </p>
              </div>

              {onRefreshLeads && (
                <button
                  type="button"
                  disabled={refreshingLeads}
                  onClick={async () => {
                    setRefreshingLeads(true);
                    try {
                      await onRefreshLeads();
                    } finally {
                      setRefreshingLeads(false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 hover:border-blue-500 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 text-blue-400 ${refreshingLeads ? 'animate-spin' : ''}`} />
                  <span>{refreshingLeads ? 'Actualizando...' : 'Refrescar Solicitudes'}</span>
                </button>
              )}
            </div>

            {contactLeads.length === 0 ? (
              <div className="p-10 rounded-3xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
                <MessageSquare className="w-10 h-10 text-neutral-600 mx-auto" />
                <div className="text-sm font-bold text-neutral-300">
                  Aún no hay solicitudes de contacto registradas
                </div>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  Cada vez que un visitante envíe el formulario en la sección Contacto, aparecerá aquí con su información y enlace directo a WhatsApp.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {contactLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white text-sm">{lead.name}</span>
                        {lead.company && (
                          <span className="text-xs text-neutral-400">• {lead.company}</span>
                        )}
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-blue-950 text-blue-300 border border-blue-800">
                          {lead.interest}
                        </span>
                        <span className="text-[10px] text-neutral-500 font-mono">
                          {new Date(lead.createdAt).toLocaleString('es-MX')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-300">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-neutral-500" />
                          {lead.email}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-neutral-500" />
                          {lead.phone}
                        </span>
                      </div>

                      {lead.message && (
                        <p className="text-xs text-neutral-400 bg-black/60 border border-neutral-800/80 rounded-xl p-2.5 mt-1">
                          {lead.message}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={lead.status}
                        onChange={(e) =>
                          onUpdateLeadStatus?.(lead.id, e.target.value as ContactLeadStatus)
                        }
                        className="text-xs bg-black text-white px-3 py-2 rounded-xl border border-neutral-700 focus:outline-none focus:border-blue-500 font-bold"
                      >
                        <option value="nuevo">Nuevo</option>
                        <option value="en_seguimiento">En seguimiento</option>
                        <option value="atendido">Atendido</option>
                      </select>

                      <a
                        href={`https://wa.me/${formatWhatsAppPhone(lead.phone)}?text=${encodeURIComponent(
                          `Hola ${lead.name}, recibimos tu solicitud en LUMESA sobre "${lead.interest}". ¿En qué podemos ayudarte?`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 text-xs font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Responder WhatsApp</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: MERCADO PAGO, PAGOS & LOGÍSTICA (ADMIN TIENDA) */}
        {/* ========================================================= */}
        {activeTab === 'pagos' && (
          <form onSubmit={handleSavePaymentConfig} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Configuración de Pasarela de Pago & Logística
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Ingrese las claves de su cuenta de Mercado Pago México, datos de transferencia BBVA, reglas de flete y cupones de descuento.
                </p>
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-xl transition"
              >
                <Save className="w-4 h-4" />
                <span>Guardar Configuración</span>
              </button>
            </div>

            {paymentsSaveNotice && (
              <div className="p-3 bg-emerald-950 border border-emerald-700 rounded-2xl text-emerald-300 text-xs font-bold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>¡Configuración de pagos, logística y cupones guardada con éxito en LUMESA!</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Card 1: Mercado Pago Oficial México */}
              <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#009EE3]/20 border border-[#009EE3]/40 flex items-center justify-center text-[#009EE3]">
                      <CreditCard className="w-5 h-5 text-[#009EE3]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Mercado Pago Oficial México</h3>
                      <p className="text-[11px] text-neutral-400">Cobros con Tarjetas Visa, Mastercard, Amex, OXXO y SPEI</p>
                    </div>
                  </div>

                  <label className="flex items-center space-x-2 cursor-pointer">
                    <span className="text-xs text-neutral-400">{paymentConfigState.mercadoPago.enabled ? 'Habilitado' : 'Deshabilitado'}</span>
                    <input
                      type="checkbox"
                      checked={paymentConfigState.mercadoPago.enabled}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        mercadoPago: { ...paymentConfigState.mercadoPago, enabled: e.target.checked }
                      })}
                      className="w-4 h-4 text-blue-500 rounded"
                    />
                  </label>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-neutral-400 mb-1">Modo de Operación:</label>
                    <div className="flex items-center space-x-4 bg-neutral-900 p-2.5 rounded-xl border border-neutral-800">
                      <label className="flex items-center space-x-2 cursor-pointer text-white">
                        <input
                          type="radio"
                          name="mpSandboxMode"
                          checked={paymentConfigState.mercadoPago.sandboxMode}
                          onChange={() => setPaymentConfigState({
                            ...paymentConfigState,
                            mercadoPago: { ...paymentConfigState.mercadoPago, sandboxMode: true }
                          })}
                        />
                        <span>Modo Pruebas (Sandbox)</span>
                      </label>

                      <label className="flex items-center space-x-2 cursor-pointer text-white">
                        <input
                          type="radio"
                          name="mpSandboxMode"
                          checked={!paymentConfigState.mercadoPago.sandboxMode}
                          onChange={() => setPaymentConfigState({
                            ...paymentConfigState,
                            mercadoPago: { ...paymentConfigState.mercadoPago, sandboxMode: false }
                          })}
                        />
                        <span>Modo Producción (En Vivo)</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-neutral-400 mb-1">Clave Pública (Public Key):</label>
                    <input
                      type="text"
                      placeholder="TEST-xxxx-xxxx o APP_USR-xxxx-xxxx"
                      value={paymentConfigState.mercadoPago.publicKey}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        mercadoPago: { ...paymentConfigState.mercadoPago, publicKey: e.target.value.trim() }
                      })}
                      className="w-full bg-neutral-900 text-white px-3 py-2.5 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono text-xs"
                    />
                  </div>

                  {/* Estado seguro del servidor (Access Token vive únicamente en variables de entorno) */}
                  <div className="p-3.5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#009EE3]" />
                        <span>Credencial Privada en Servidor</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                            mpServerStatus.configured
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {mpServerStatus.loading
                            ? 'Verificando...'
                            : mpServerStatus.configured
                              ? `Conectado (${mpServerStatus.mode === 'sandbox' ? 'Sandbox' : 'Producción'})`
                              : 'Pendiente de configurar'}
                        </span>
                        <button
                          type="button"
                          onClick={fetchMpServerStatus}
                          className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
                        >
                          Verificar
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Por seguridad, el <strong className="text-neutral-200">Access Token privado</strong> nunca se guarda en la base pública ni en el navegador. Cuando tengas tu cuenta de Mercado Pago Developers, agrega la variable de entorno{' '}
                      <code className="px-1.5 py-0.5 rounded bg-black text-[#5CC8FF] font-mono">
                        MERCADOPAGO_ACCESS_TOKEN
                      </code>{' '}
                      (y opcionalmente{' '}
                      <code className="px-1.5 py-0.5 rounded bg-black text-[#5CC8FF] font-mono">
                        MERCADOPAGO_WEBHOOK_SECRET
                      </code>
                      ) en Vercel o en el servidor.
                    </p>

                    {mpServerStatus.webhookUrl && (
                      <div className="pt-1 space-y-1">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          URL de Webhook para Mercado Pago Developers:
                        </span>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 truncate px-2.5 py-1.5 rounded-lg bg-black border border-neutral-800 text-[11px] text-neutral-200 font-mono">
                            {mpServerStatus.webhookUrl}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(mpServerStatus.webhookUrl);
                              setMpWebhookCopied(true);
                              setTimeout(() => setMpWebhookCopied(false), 2000);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            {mpWebhookCopied ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-neutral-400 mb-1.5">Métodos de cobro aceptados en Checkout:</label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center space-x-2 bg-neutral-900 p-2 rounded-lg border border-neutral-800 cursor-pointer text-white">
                        <input
                          type="checkbox"
                          checked={paymentConfigState.mercadoPago.acceptedMethods.creditCard}
                          onChange={(e) => setPaymentConfigState({
                            ...paymentConfigState,
                            mercadoPago: {
                              ...paymentConfigState.mercadoPago,
                              acceptedMethods: {
                                ...paymentConfigState.mercadoPago.acceptedMethods,
                                creditCard: e.target.checked
                              }
                            }
                          })}
                          className="text-blue-500 rounded"
                        />
                        <span className="text-[11px]">Tarjeta de Crédito</span>
                      </label>

                      <label className="flex items-center space-x-2 bg-neutral-900 p-2 rounded-lg border border-neutral-800 cursor-pointer text-white">
                        <input
                          type="checkbox"
                          checked={paymentConfigState.mercadoPago.acceptedMethods.debitCard}
                          onChange={(e) => setPaymentConfigState({
                            ...paymentConfigState,
                            mercadoPago: {
                              ...paymentConfigState.mercadoPago,
                              acceptedMethods: {
                                ...paymentConfigState.mercadoPago.acceptedMethods,
                                debitCard: e.target.checked
                              }
                            }
                          })}
                          className="text-blue-500 rounded"
                        />
                        <span className="text-[11px]">Tarjeta de Débito</span>
                      </label>

                      <label className="flex items-center space-x-2 bg-neutral-900 p-2 rounded-lg border border-neutral-800 cursor-pointer text-white">
                        <input
                          type="checkbox"
                          checked={paymentConfigState.mercadoPago.acceptedMethods.ticketOxxo}
                          onChange={(e) => setPaymentConfigState({
                            ...paymentConfigState,
                            mercadoPago: {
                              ...paymentConfigState.mercadoPago,
                              acceptedMethods: {
                                ...paymentConfigState.mercadoPago.acceptedMethods,
                                ticketOxxo: e.target.checked
                              }
                            }
                          })}
                          className="text-blue-500 rounded"
                        />
                        <span className="text-[11px]">OXXO Pay en Efectivo</span>
                      </label>

                      <label className="flex items-center space-x-2 bg-neutral-900 p-2 rounded-lg border border-neutral-800 cursor-pointer text-white">
                        <input
                          type="checkbox"
                          checked={paymentConfigState.mercadoPago.acceptedMethods.spei}
                          onChange={(e) => setPaymentConfigState({
                            ...paymentConfigState,
                            mercadoPago: {
                              ...paymentConfigState.mercadoPago,
                              acceptedMethods: {
                                ...paymentConfigState.mercadoPago.acceptedMethods,
                                spei: e.target.checked
                              }
                            }
                          })}
                          className="text-blue-500 rounded"
                        />
                        <span className="text-[11px]">Transferencia SPEI</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Transferencia Bancaria Directa (SPEI BBVA) */}
              <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                      <Building2 className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Transferencia Bancaria Directa SPEI</h3>
                      <p className="text-[11px] text-neutral-400">Depósito interbancario a cuenta fiscal de LUMESA</p>
                    </div>
                  </div>

                  <label className="flex items-center space-x-2 cursor-pointer">
                    <span className="text-xs text-neutral-400">{paymentConfigState.bankTransfer.enabled ? 'Habilitado' : 'Deshabilitado'}</span>
                    <input
                      type="checkbox"
                      checked={paymentConfigState.bankTransfer.enabled}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        bankTransfer: { ...paymentConfigState.bankTransfer, enabled: e.target.checked }
                      })}
                      className="w-4 h-4 text-blue-500 rounded"
                    />
                  </label>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-neutral-400 mb-1">Institución Bancaria:</label>
                    <input
                      type="text"
                      placeholder="BBVA México"
                      value={paymentConfigState.bankTransfer.bankName}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        bankTransfer: { ...paymentConfigState.bankTransfer, bankName: e.target.value }
                      })}
                      className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-400 mb-1">Beneficiario / Razón Social:</label>
                    <input
                      type="text"
                      placeholder="LUMESA SOLUCIONES S.A. DE C.V."
                      value={paymentConfigState.bankTransfer.accountHolder}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        bankTransfer: { ...paymentConfigState.bankTransfer, accountHolder: e.target.value }
                      })}
                      className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-400 mb-1">CLABE Interbancaria (18 dígitos):</label>
                    <input
                      type="text"
                      placeholder="012 700 00123456789 4"
                      value={paymentConfigState.bankTransfer.clabe}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        bankTransfer: { ...paymentConfigState.bankTransfer, clabe: e.target.value }
                      })}
                      className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-neutral-400 mb-1">Número de Cuenta:</label>
                      <input
                        type="text"
                        placeholder="0123456789"
                        value={paymentConfigState.bankTransfer.accountNumber}
                        onChange={(e) => setPaymentConfigState({
                          ...paymentConfigState,
                          bankTransfer: { ...paymentConfigState.bankTransfer, accountNumber: e.target.value }
                        })}
                        className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-neutral-400 mb-1">RFC de la Empresa:</label>
                      <input
                        type="text"
                        placeholder="LUM850101XYZ"
                        value={paymentConfigState.bankTransfer.rfc}
                        onChange={(e) => setPaymentConfigState({
                          ...paymentConfigState,
                          bankTransfer: { ...paymentConfigState.bankTransfer, rfc: e.target.value }
                        })}
                        className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono uppercase"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2B: Pago Contra Entrega (Ideal para compras locales y pruebas) */}
              <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                      <Truck className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Pago contra entrega</h3>
                      <p className="text-[11px] text-neutral-400">El cliente paga al recibir su pedido (útil para entregas locales y compras de prueba)</p>
                    </div>
                  </div>

                  <label className="flex items-center space-x-2 cursor-pointer">
                    <span className="text-xs text-neutral-400">
                      {paymentConfigState.cashOnDelivery?.enabled !== false ? 'Habilitado' : 'Deshabilitado'}
                    </span>
                    <input
                      type="checkbox"
                      checked={paymentConfigState.cashOnDelivery?.enabled !== false}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        cashOnDelivery: {
                          ...paymentConfigState.cashOnDelivery,
                          enabled: e.target.checked
                        }
                      })}
                      className="w-4 h-4 text-emerald-500 rounded"
                    />
                  </label>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-neutral-400 mb-1">Instrucciones visibles en Checkout:</label>
                    <textarea
                      rows={3}
                      placeholder="Paga en efectivo, transferencia o terminal bancaria al momento de recibir tu equipo o consumible."
                      value={paymentConfigState.cashOnDelivery?.instructions || ''}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        cashOnDelivery: {
                          enabled: paymentConfigState.cashOnDelivery?.enabled !== false,
                          instructions: e.target.value
                        }
                      })}
                      className="w-full bg-neutral-900 text-white px-3 py-2.5 rounded-xl border border-neutral-800 focus:border-emerald-500 resize-none"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-400/90">
                    Cuando está activo, los clientes pueden completar pedidos directo en el checkout sin pasarela bancaria (ideal para entregas locales y pruebas del sistema).
                  </p>
                </div>
              </div>

              {/* Card 3: Reglas de Envío & Logística */}
              <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
                <div className="flex items-center space-x-2.5 border-b border-neutral-800 pb-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <Truck className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Reglas de Envío & Paquetería</h3>
                    <p className="text-[11px] text-neutral-400">Condiciones de flete gratis y entrega estimada en Checkout</p>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-neutral-400 mb-1">Compra Mínima para Flete Gratis ($ MXN):</label>
                      <input
                        type="number"
                        value={paymentConfigState.shippingConfig.freeShippingThreshold}
                        onChange={(e) => setPaymentConfigState({
                          ...paymentConfigState,
                          shippingConfig: { ...paymentConfigState.shippingConfig, freeShippingThreshold: Number(e.target.value) }
                        })}
                        className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-neutral-400 mb-1">Costo de Envío Estándar ($ MXN):</label>
                      <input
                        type="number"
                        value={paymentConfigState.shippingConfig.standardShippingCost}
                        onChange={(e) => setPaymentConfigState({
                          ...paymentConfigState,
                          shippingConfig: { ...paymentConfigState.shippingConfig, standardShippingCost: Number(e.target.value) }
                        })}
                        className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center space-x-2 cursor-pointer bg-neutral-900 p-2.5 rounded-xl border border-neutral-800 text-white">
                      <input
                        type="checkbox"
                        checked={paymentConfigState.shippingConfig.localCityFreeShipping}
                        onChange={(e) => setPaymentConfigState({
                          ...paymentConfigState,
                          shippingConfig: { ...paymentConfigState.shippingConfig, localCityFreeShipping: e.target.checked }
                        })}
                        className="text-blue-500 rounded"
                      />
                      <span>Envío local GRATIS siempre para San Luis Potosí y zona metropolitana</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-neutral-400 mb-1">Tiempo Estimado de Entrega a Mostrar:</label>
                    <input
                      type="text"
                      placeholder="24 a 48 horas hábiles"
                      value={paymentConfigState.shippingConfig.estimatedDays}
                      onChange={(e) => setPaymentConfigState({
                        ...paymentConfigState,
                        shippingConfig: { ...paymentConfigState.shippingConfig, estimatedDays: e.target.value }
                      })}
                      className="w-full bg-neutral-900 text-white px-3 py-2 rounded-xl border border-neutral-800 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Card 4: Cupones de Descuento Promocionales */}
              <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
                      <Percent className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Cupones de Descuento</h3>
                      <p className="text-[11px] text-neutral-400">Códigos promocionales válidos en el Checkout</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAddingCoupon(true)}
                    className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-purple-300 border border-purple-800/60 text-xs font-bold transition flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nuevo Cupón</span>
                  </button>
                </div>

                {isAddingCoupon && (
                  <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-neutral-400 mb-1">Código del Cupón:</label>
                        <input
                          type="text"
                          placeholder="KYOCERA10"
                          value={couponForm.code}
                          onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                          className="w-full bg-black text-white px-3 py-1.5 rounded-lg border border-neutral-700 font-mono uppercase"
                        />
                      </div>

                      <div>
                        <label className="block text-neutral-400 mb-1">Tipo de Descuento:</label>
                        <select
                          value={couponForm.discountType}
                          onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as any })}
                          className="w-full bg-black text-white px-3 py-1.5 rounded-lg border border-neutral-700"
                        >
                          <option value="porcentaje">Porcentaje (%)</option>
                          <option value="monto_fijo">Monto Fijo ($ MXN)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-neutral-400 mb-1">Valor:</label>
                        <input
                          type="number"
                          placeholder="10"
                          value={couponForm.discountValue}
                          onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })}
                          className="w-full bg-black text-white px-3 py-1.5 rounded-lg border border-neutral-700 font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-neutral-400 mb-1">Compra Mínima ($ MXN):</label>
                        <input
                          type="number"
                          placeholder="1000"
                          value={couponForm.minPurchase}
                          onChange={(e) => setCouponForm({ ...couponForm, minPurchase: Number(e.target.value) })}
                          className="w-full bg-black text-white px-3 py-1.5 rounded-lg border border-neutral-700 font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end space-x-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddingCoupon(false)}
                        className="px-3 py-1 text-neutral-400 text-xs font-bold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCoupon}
                        className="px-4 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold"
                      >
                        Crear Cupón
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {couponsList.map((cpn) => (
                    <div key={cpn.id} className="p-3 bg-neutral-900 rounded-xl border border-neutral-800 flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center space-x-2">
                          <code className="font-mono font-bold text-white bg-black px-2 py-0.5 rounded border border-neutral-700">{cpn.code}</code>
                          <span className="text-purple-400 font-bold">
                            {(cpn.discountType === 'percentage' || cpn.discountType === 'porcentaje') ? `${cpn.discountValue}% OFF` : `-$${cpn.discountValue.toLocaleString()} MXN`}
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          Mínimo: ${cpn.minPurchase?.toLocaleString() || 0} MXN • Usos: {cpn.usesCount}/{cpn.maxUses || '∞'}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => handleToggleCoupon(cpn.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            cpn.active
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : 'bg-neutral-800 text-neutral-500'
                          }`}
                        >
                          {cpn.active ? 'Activo' : 'Pausado'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCoupon(cpn.id)}
                          className="p-1 text-neutral-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </form>
        )}

        {/* ========================================================= */}
        {/* TAB 4: EDITOR DE CONTENIDO WEB / CMS (ADMIN WEB) */}
        {/* ========================================================= */}
        {activeTab === 'cms' && (
          <form onSubmit={handleSaveCMS} className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Editor de Contenido Web (CMS LUMESA)
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Modifique en tiempo real el slider principal de 3 imágenes, los textos corporativos y la información de contacto.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSaveCMS()}
                disabled={cmsSaving}
                className="px-6 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96726] text-white font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer disabled:opacity-50"
              >
                {cmsSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Guardando en Supabase...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-white" />
                    <span>Guardar Cambios de la Web</span>
                  </>
                )}
              </button>
            </div>

            {cmsSaveNotice && (
              <div className="p-4 rounded-2xl bg-emerald-950/80 border border-emerald-600 text-emerald-200 text-xs font-bold flex items-center space-x-2 shadow-lg animate-in fade-in">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>¡Contenido web guardado con éxito en la base de datos Supabase y en memoria local! Queda protegido permanentemente al refrescar el navegador.</span>
              </div>
            )}

            {cmsSaveError && (
              <div className="p-4 rounded-2xl bg-amber-950/80 border border-amber-600 text-amber-200 text-xs font-bold flex items-center space-x-2 shadow-lg animate-in fade-in">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <span>{cmsSaveError}</span>
              </div>
            )}

            {/* Control Maestro de Visibilidad de Secciones (Activar / Desactivar Contenido de Toda la Web) */}
            <div className="p-6 rounded-3xl bg-[#000000] border-2 border-[#394B61] shadow-2xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-4 gap-3">
                <div>
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#182F4F] text-[#F27C36] text-[10px] font-bold uppercase tracking-wider mb-2 border border-[#394B61]">
                    <Layers className="w-3.5 h-3.5 text-[#F27C36]" />
                    <span>Control Maestro de Secciones</span>
                  </div>
                  <h3 className="text-lg font-black text-white flex items-center space-x-2">
                    <span>Activar / Desactivar Secciones de la Página Web</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Encienda o apague bloques de contenido en tiempo real según las necesidades de la empresa (métricas, tarjetas, imágenes, mapas, etc.).
                  </p>
                </div>

                <div className="flex items-center space-x-2 text-xs bg-[#182F4F] px-3.5 py-2 rounded-xl border border-[#394B61] text-slate-300 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-white">Control en Tiempo Real</span>
                </div>
              </div>

              {/* Grid de Controles de Visibilidad */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 1. Tarjetas de Servicios y Beneficios (4 Recuadros) */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showTrustMetrics 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <Award className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Tarjetas de Servicios (4 Recuadros)</h4>
                        <span className="text-[10px] text-slate-400">Renta a tu medida, Venta, Soporte, Asesoría</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showTrustMetrics}
                      onClick={() => handleToggleVisibility('showTrustMetrics')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showTrustMetrics ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showTrustMetrics ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showTrustMetrics ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showTrustMetrics ? 'Visible en Inicio' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 2. Portales Rápidos en Inicio */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showQuickPortals 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <LayoutGrid className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Tarjetas Soluciones (Inicio)</h4>
                        <span className="text-[10px] text-slate-400">Portales a Tienda, Renta, Software</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showQuickPortals}
                      onClick={() => handleToggleVisibility('showQuickPortals')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showQuickPortals ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showQuickPortals ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showQuickPortals ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showQuickPortals ? 'Visible en Inicio' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 3. Tarjeta Qué Hacemos */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showQueHacemos 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <FileText className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Tarjeta "Qué Hacemos"</h4>
                        <span className="text-[10px] text-slate-400">Propuesta de valor y técnicos Kyocera</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showQueHacemos}
                      onClick={() => handleToggleVisibility('showQueHacemos')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showQueHacemos ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showQueHacemos ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showQueHacemos ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showQueHacemos ? 'Visible en Nosotros' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 4. Tarjeta Sobre Nosotros */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showSobreNosotros 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <Users className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Tarjeta "Sobre Nosotros"</h4>
                        <span className="text-[10px] text-slate-400">Trayectoria, sede y alcance</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showSobreNosotros}
                      onClick={() => handleToggleVisibility('showSobreNosotros')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showSobreNosotros ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showSobreNosotros ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showSobreNosotros ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showSobreNosotros ? 'Visible en Nosotros' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 5. Cifras y Estadísticas en Nosotros */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showAboutStats 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <TrendingUp className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Cifras (+2,000 Clientes)</h4>
                        <span className="text-[10px] text-slate-400">Bloques numéricos en Sobre Nosotros</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showAboutStats}
                      onClick={() => handleToggleVisibility('showAboutStats')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showAboutStats ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showAboutStats ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showAboutStats ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showAboutStats ? 'Visible en Tarjeta' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 6. Fotografías del Slider Principal */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showSlideImages 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <ImageIcon className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Imágenes de Fondo Slider</h4>
                        <span className="text-[10px] text-slate-400">Fotos de equipos vs fondo minimalista</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showSlideImages}
                      onClick={() => handleToggleVisibility('showSlideImages')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showSlideImages ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showSlideImages ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showSlideImages ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showSlideImages ? 'Fotos Activas' : 'Fondo Corporativo'}
                    </span>
                  </div>
                </div>

                {/* 7. Bloque de Cobertura */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showCoverageMap 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <MapPin className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Bloque de Cobertura</h4>
                        <span className="text-[10px] text-slate-400">San Luis Potosí y atención foránea</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showCoverageMap}
                      onClick={() => handleToggleVisibility('showCoverageMap')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showCoverageMap ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showCoverageMap ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showCoverageMap ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {currentVisibility.showCoverageMap ? 'Visible en Nosotros y Contacto' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 8. Módulo de Software Kyocera */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showSoftwareSection 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <Cpu className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Módulo Software Kyocera</h4>
                        <span className="text-[10px] text-slate-400">Menú, portal de inicio y soluciones</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentVisibility.showSoftwareSection}
                      onClick={() => handleToggleVisibility('showSoftwareSection')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showSoftwareSection ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showSoftwareSection ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showSoftwareSection ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {currentVisibility.showSoftwareSection ? 'Módulo Activo en Web' : 'Desactivado (Oculto)'}
                    </span>
                  </div>
                </div>

                {/* 9. Portal de Clientes (Mi Cuenta) */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  currentVisibility.showCustomerPortal 
                    ? 'bg-[#182F4F]/80 border-emerald-500/60 shadow-lg' 
                    : 'bg-[#182F4F]/30 border-slate-700/80'
                }`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 rounded-xl bg-[#000000] border border-[#394B61]">
                        <Users className="w-4 h-4 text-[#F27C36]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Portal Clientes («Mi Cuenta»)</h4>
                        <span className="text-[10px] text-slate-400">Registro, perfil y seguimiento de pedidos</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(currentVisibility.showCustomerPortal)}
                      onClick={() => handleToggleVisibility('showCustomerPortal')}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        currentVisibility.showCustomerPortal ? 'bg-[#F27C36]' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        currentVisibility.showCustomerPortal ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/5">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold ${currentVisibility.showCustomerPortal ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {currentVisibility.showCustomerPortal ? 'Activo en Web y Checkout' : 'Desactivado (Compra Directa)'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Logotipo Corporativo (Subida directa a Supabase Storage — Sin campo de link manual) */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-5 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-4 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <ImageIcon className="w-5 h-5 text-[#F27C36]" />
                    <span>Logotipo Corporativo (Subida Directa a Supabase)</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Sube directamente el archivo de tu logotipo desde tu computadora. Se almacena automáticamente en Supabase Storage y se actualiza en toda la página web (encabezado, pie de página, pantalla de bienvenida y panel administrativo).
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={brandLogoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleBrandLogoFileSelected}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={uploadingBrandLogo}
                    onClick={() => brandLogoInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96726] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 shadow-md transition cursor-pointer"
                  >
                    {uploadingBrandLogo ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Subiendo a Supabase...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        <span>Subir Nuevo Logotipo</span>
                      </>
                    )}
                  </button>

                  {editableContent.brandLogoUrl?.trim() && (
                    <button
                      type="button"
                      disabled={uploadingBrandLogo}
                      onClick={handleResetBrandLogo}
                      className="px-3.5 py-2.5 rounded-xl bg-[#0B1B30] hover:bg-[#081322] border border-[#394B61] text-slate-200 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      title="Volver al logotipo predeterminado de LUMESA"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#F27C36]" />
                      <span>Restaurar Original</span>
                    </button>
                  )}
                </div>
              </div>

              {brandLogoNotice && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                    brandLogoNotice.type === 'success'
                      ? 'bg-emerald-950/70 border-emerald-600 text-emerald-200'
                      : 'bg-red-950/70 border-red-700 text-red-200'
                  }`}
                >
                  {brandLogoNotice.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  )}
                  <span>{brandLogoNotice.message}</span>
                </div>
              )}

              {/* Control de Tamaño del Logotipo (5 niveles responsivos con guardado instantáneo en Supabase) */}
              <div className="p-4 rounded-2xl bg-[#102540] border border-[#2C4A70] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span>Tamaño del Logotipo en el Sitio Web</span>
                      <span className="px-2 py-0.5 rounded bg-[#F27C36]/20 border border-[#F27C36]/50 text-[#F27C36] text-[10px] font-extrabold uppercase tracking-wider">
                        {activePreviewSizeOption.label} · {activePreviewSizeOption.scaleLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Aumenta o reduce el tamaño del logotipo en el encabezado (escritorio y celular), pie de página y pantalla de bienvenida. Se guarda automáticamente en Supabase.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={currentEditableLogoSize === 'sm'}
                      onClick={() => handleStepBrandLogoSize(-1)}
                      className="p-2 rounded-lg bg-[#0B1B30] hover:bg-[#081322] border border-[#394B61] text-slate-200 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                      title="Reducir tamaño del logotipo"
                      aria-label="Reducir tamaño del logotipo"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={currentEditableLogoSize === '2xl'}
                      onClick={() => handleStepBrandLogoSize(1)}
                      className="p-2 rounded-lg bg-[#F27C36] hover:bg-[#d96726] text-white disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                      title="Aumentar tamaño del logotipo"
                      aria-label="Aumentar tamaño del logotipo"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {BRAND_LOGO_SIZE_OPTIONS.map((opt) => {
                    const isSelected = currentEditableLogoSize === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => void handleBrandLogoSizeChange(opt.value)}
                        className={`px-3 py-2 rounded-xl border text-center transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#F27C36] border-[#F27C36] text-white shadow-md'
                            : 'bg-[#0B1B30] border-[#2C4A70] text-slate-300 hover:text-white hover:border-[#F27C36]/60'
                        }`}
                      >
                        <div className="text-xs font-extrabold leading-tight">{opt.label}</div>
                        <div className={`text-[10px] mt-0.5 font-mono ${isSelected ? 'text-white/90' : 'text-slate-400'}`}>
                          {opt.scaleLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Preview on dark navy header */}
                <div className="p-4 rounded-2xl bg-[#102540] border border-[#2C4A70] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      Vista Previa · Encabezado y Pie de Página
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 font-semibold">
                      {editableContent.brandLogoUrl?.trim() ? 'Personalizado (Supabase)' : 'Predeterminado'}
                    </span>
                  </div>
                  <div className="h-28 rounded-xl bg-[#0B1B30] border border-[#1E3A5F] flex items-center justify-center px-4 overflow-hidden">
                    <img
                      src={editableContent.brandLogoUrl?.trim() || '/lumesalogo.png'}
                      alt="Vista previa logotipo sobre fondo oscuro"
                      className={`${activePreviewSizeOption.previewClass} w-auto object-contain transition-all duration-200 select-none`}
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith('/lumesalogo.png')) {
                          e.currentTarget.src = '/lumesalogo.png';
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Preview on white splash background */}
                <div className="p-4 rounded-2xl bg-[#102540] border border-[#2C4A70] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      Vista Previa · Pantalla de Bienvenida (Splash)
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        ref={splashLogoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleSplashLogoFileSelected}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingSplashLogo}
                        onClick={() => splashLogoInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-[#F27C36] hover:bg-[#d96726] disabled:opacity-50 text-white text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        {uploadingSplashLogo ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Upload className="w-3 h-3" />
                        )}
                        <span>{uploadingSplashLogo ? 'Subiendo...' : 'Cambiar Logo Splash'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="h-28 rounded-xl bg-white border border-slate-200 flex items-center justify-center px-4 overflow-hidden">
                    <img
                      src={editableContent.splashLogoUrl?.trim() || DEFAULT_SPLASH_LOGO_URL}
                      alt="Vista previa logotipo pantalla de bienvenida"
                      referrerPolicy="no-referrer"
                      className={`${activePreviewSizeOption.previewClass} w-auto object-contain transition-all duration-200 select-none`}
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith('/lumesalogo.png')) {
                          e.currentTarget.src = '/lumesalogo.png';
                        }
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Slider CMS Section */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-4 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <ImageIcon className="w-5 h-5 text-[#F27C36]" />
                    <span>Editor del Slider Principal (3 Diapositivas Oficiales)</span>
                  </h3>
                  <span className="text-xs text-slate-300">
                    Edite textos, títulos, viñetas con palomita y los botones de acción ("Ver catálogo", "Calculadora de renta", etc.)
                  </span>
                </div>

                <div className="flex space-x-2">
                  {[0, 1, 2].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const normalized = normalizeHeroSlides(editableContent.slides);
                        setEditableContent({ ...editableContent, slides: normalized });
                        setActiveSlideEditor(idx);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        activeSlideEditor === idx
                          ? 'bg-[#F27C36] text-white border-[#F27C36] shadow-sm'
                          : 'bg-[#000000] text-slate-300 border-[#394B61] hover:border-slate-300'
                      }`}
                    >
                      Diapositiva {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Slide Fields - 100% Protegido contra undefined y pantallas en blanco */}
              {(() => {
                const normalizedSlides = normalizeHeroSlides(editableContent.slides);
                const currentSlide = normalizedSlides[activeSlideEditor] || normalizedSlides[0];

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Etiqueta / Tag Superior
                      </label>
                      <input
                        type="text"
                        value={currentSlide.tag || ''}
                        onChange={(e) => {
                          const updatedSlides = normalizedSlides.map((s, idx) =>
                            idx === activeSlideEditor ? { ...s, tag: e.target.value } : s
                          );
                          setEditableContent({ ...editableContent, slides: updatedSlides });
                        }}
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Badge / Resaltado
                      </label>
                      <input
                        type="text"
                        value={currentSlide.badgeText || ''}
                        onChange={(e) => {
                          const updatedSlides = normalizedSlides.map((s, idx) =>
                            idx === activeSlideEditor ? { ...s, badgeText: e.target.value } : s
                          );
                          setEditableContent({ ...editableContent, slides: updatedSlides });
                        }}
                        placeholder="Ej: Tecnología ECOSYS y TASKalfa"
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Título Principal de la Diapositiva
                      </label>
                      <input
                        type="text"
                        value={currentSlide.title || ''}
                        onChange={(e) => {
                          const updatedSlides = normalizedSlides.map((s, idx) =>
                            idx === activeSlideEditor ? { ...s, title: e.target.value } : s
                          );
                          setEditableContent({ ...editableContent, slides: updatedSlides });
                        }}
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Palabra o Frase Resaltada en Naranja (#F47B35)
                      </label>
                      <input
                        type="text"
                        value={currentSlide.highlightText || ''}
                        onChange={(e) => {
                          const updatedSlides = normalizedSlides.map((s, idx) =>
                            idx === activeSlideEditor ? { ...s, highlightText: e.target.value } : s
                          );
                          setEditableContent({ ...editableContent, slides: updatedSlides });
                        }}
                        placeholder="Ej: rentar, equipo adecuado, parte de tu empresa."
                        className="w-full text-xs sm:text-sm bg-[#000000] text-[#F47B35] font-semibold px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Subtítulo / Descripción
                      </label>
                      <textarea
                        rows={2}
                        value={currentSlide.subtitle || ''}
                        onChange={(e) => {
                          const updatedSlides = normalizedSlides.map((s, idx) =>
                            idx === activeSlideEditor ? { ...s, subtitle: e.target.value } : s
                          );
                          setEditableContent({ ...editableContent, slides: updatedSlides });
                        }}
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    {/* BOTONES DE ACCIÓN (CTA 1 & CTA 2) */}
                    <div className="sm:col-span-2 p-4 rounded-2xl bg-[#000000]/70 border border-[#394B61] space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                          <Sliders className="w-4 h-4 text-[#F27C36]" />
                          <span>Configurar Botones del Slider (Acciones y Textos)</span>
                        </h4>
                        <span className="text-[11px] text-slate-400">Edite el texto y la sección a la que dirigen</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Botón 1 (Principal - Naranja) */}
                        <div className="space-y-2 p-3 rounded-xl bg-[#182F4F]/60 border border-[#394B61]">
                          <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#F27C36]" />
                            <span>Botón Principal (Ej. Ver Catálogo de Equipos)</span>
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-300 mb-1">Texto del Botón:</label>
                            <input
                              type="text"
                              value={currentSlide.ctaPrimaryText || ''}
                              onChange={(e) => {
                                const updatedSlides = normalizedSlides.map((s, idx) =>
                                  idx === activeSlideEditor ? { ...s, ctaPrimaryText: e.target.value } : s
                                );
                                setEditableContent({ ...editableContent, slides: updatedSlides });
                              }}
                              placeholder="Ver Catálogo de Equipos"
                              className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-300 mb-1">Destino al hacer clic:</label>
                            <select
                              value={currentSlide.ctaPrimaryAction || 'renta_venta'}
                              onChange={(e) => {
                                const updatedSlides = normalizedSlides.map((s, idx) =>
                                  idx === activeSlideEditor ? { ...s, ctaPrimaryAction: e.target.value } : s
                                );
                                setEditableContent({ ...editableContent, slides: updatedSlides });
                              }}
                              className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                            >
                              <option value="#ventajas-renta">Sección «¿Por qué muchas empresas eligen rentar?»</option>
                              <option value="renta_venta">Equipos (Renta / Venta)</option>
                              <option value="tienda">Tienda en Línea</option>
                              <option value="nosotros">Nosotros</option>
                              <option value="contacto">Contacto</option>
                            </select>
                          </div>
                        </div>

                        {/* Botón 2 (Secundario - Azul Marino) */}
                        <div className="space-y-2 p-3 rounded-xl bg-[#182F4F]/60 border border-[#394B61]">
                          <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                            <span>Botón Secundario (Ej. Calculadora de Renta)</span>
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-300 mb-1">Texto del Botón:</label>
                            <input
                              type="text"
                              value={currentSlide.ctaSecondaryText || ''}
                              onChange={(e) => {
                                const updatedSlides = normalizedSlides.map((s, idx) =>
                                  idx === activeSlideEditor ? { ...s, ctaSecondaryText: e.target.value } : s
                                );
                                setEditableContent({ ...editableContent, slides: updatedSlides });
                              }}
                              placeholder="Calculadora de Renta"
                              className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-300 mb-1">Destino al hacer clic:</label>
                            <select
                              value={currentSlide.ctaSecondaryAction || 'contacto'}
                              onChange={(e) => {
                                const updatedSlides = normalizedSlides.map((s, idx) =>
                                  idx === activeSlideEditor ? { ...s, ctaSecondaryAction: e.target.value } : s
                                );
                                setEditableContent({ ...editableContent, slides: updatedSlides });
                              }}
                              className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                            >
                              <option value="contacto">Contacto & Calculadora de Renta</option>
                              <option value="hardware">Renta / Venta de Equipos</option>
                              <option value="tienda">Tienda en Línea</option>
                              <option value="software">Software Kyocera</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* VIÑETAS / PUNTOS DESTACADOS (FEATURES CON PALOMITA) */}
                    <div className="sm:col-span-2 p-4 rounded-2xl bg-[#000000]/70 border border-[#394B61] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                            <CheckCircle2 className="w-4 h-4 text-[#F27C36]" />
                            <span>Puntos Destacados / Viñetas con Palomita (Features)</span>
                          </h4>
                          <p className="text-[11px] text-slate-300 mt-0.5">
                            Aquí puede editar o agregar viñetas como: "Multifuncionales A3", "Renta 100% deducible", "Mantenimiento y tóner original incluidos".
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleSetImageFeaturesPreset}
                          className="px-3 py-1.5 rounded-lg bg-[#394B61] hover:bg-[#F27C36] text-white text-[11px] font-bold transition flex items-center space-x-1.5 cursor-pointer shrink-0"
                          title="Cargar las viñetas oficiales de la imagen compartida"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#F27C36]" />
                          <span>Cargar Viñetas de la Imagen</span>
                        </button>
                      </div>

                      {/* List of existing features */}
                      <div className="space-y-2">
                        {currentSlide.features && currentSlide.features.length > 0 ? (
                          currentSlide.features.map((feature: string, fIdx: number) => (
                            <div key={fIdx} className="flex items-center space-x-2 bg-[#182F4F] p-2 rounded-xl border border-[#394B61]">
                              <CheckCircle2 className="w-4 h-4 text-[#F27C36] shrink-0" />
                              <input
                                type="text"
                                value={feature}
                                onChange={(e) => {
                                  const updatedFeatures = [...(currentSlide.features || [])];
                                  updatedFeatures[fIdx] = e.target.value;
                                  const updatedSlides = normalizedSlides.map((s, idx) =>
                                    idx === activeSlideEditor ? { ...s, features: updatedFeatures } : s
                                  );
                                  setEditableContent({ ...editableContent, slides: updatedSlides });
                                }}
                                className="flex-1 text-xs bg-transparent text-white focus:outline-none font-medium"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveFeatureFromSlide(fIdx)}
                                className="p-1 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950 transition cursor-pointer"
                                title="Eliminar esta viñeta"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-slate-400 italic">No hay viñetas registradas para esta diapositiva.</p>
                        )}
                      </div>

                      {/* Add new feature input */}
                      <div className="flex items-center space-x-2 pt-2">
                        <input
                          type="text"
                          value={newBulletInput}
                          onChange={(e) => setNewBulletInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddFeatureToSlide();
                            }
                          }}
                          placeholder="Escribir nueva viñeta (ej: Multifuncionales A3 compactos)..."
                          className="flex-1 text-xs bg-[#000000] text-white px-3 py-2 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                        />
                        <button
                          type="button"
                          onClick={handleAddFeatureToSlide}
                          className="px-3.5 py-2 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-bold transition flex items-center space-x-1 cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar Viñeta</span>
                        </button>
                      </div>
                    </div>

                    <div className="sm:col-span-2 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                          URL de la Imagen de Fondo
                        </label>
                        <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#394B61] hover:bg-[#F27C36] text-white text-xs font-bold transition cursor-pointer shrink-0">
                          {uploadingSlideImage ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Subiendo...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5" />
                              <span>Subir Imagen desde mi Equipo</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingSlideImage}
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingSlideImage(true);
                              setSlideUploadError(null);
                              const result = await uploadSliderImageToSupabase(file, activeSlideEditor + 1);
                              setUploadingSlideImage(false);
                              if (result.error || !result.url) {
                                setSlideUploadError(result.error || 'No se pudo subir la imagen.');
                                return;
                              }
                              const updatedSlides = normalizedSlides.map((s, idx) =>
                                idx === activeSlideEditor ? { ...s, imageUrl: result.url! } : s
                              );
                              setEditableContent({ ...editableContent, slides: updatedSlides });
                            }}
                          />
                        </label>
                      </div>

                      <input
                        type="url"
                        value={currentSlide.imageUrl || ''}
                        onChange={(e) => {
                          const cleanUrl = normalizeSupabaseStorageUrl(e.target.value);
                          setSlideUploadError(null);
                          const updatedSlides = normalizedSlides.map((s, idx) =>
                            idx === activeSlideEditor ? { ...s, imageUrl: cleanUrl } : s
                          );
                          setEditableContent({ ...editableContent, slides: updatedSlides });
                        }}
                        placeholder="https://... (o usa el botón Subir Imagen)"
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] font-mono"
                      />

                      {slideUploadError && (
                        <div className="p-2.5 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                          <span>{slideUploadError}</span>
                        </div>
                      )}

                      {normalizeSupabaseStorageUrl(currentSlide.imageUrl) && (
                        <div className="rounded-xl overflow-hidden border border-[#394B61] bg-[#000000] relative h-32 sm:h-40">
                          <img
                            src={normalizeSupabaseStorageUrl(currentSlide.imageUrl)}
                            alt={`Vista previa Slide ${activeSlideEditor + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-center"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-2.5">
                            <span className="text-[11px] font-semibold text-slate-200">
                              Vista previa activa — Slide {activeSlideEditor + 1}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* BOTÓN DIRECTO DE GUARDADO DEL SLIDER */}
                    <div className="sm:col-span-2 pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#0a1420] p-4 rounded-2xl border border-[#394B61]">
                      <div className="text-xs text-slate-300 flex items-center space-x-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Guarda los cambios de esta diapositiva directamente en Supabase y memoria local.</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSaveCMS()}
                        disabled={cmsSaving}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96726] text-white font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer disabled:opacity-50"
                      >
                        {cmsSaving ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin text-white" />
                            <span>Guardando...</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4 text-white" />
                            <span>Guardar Cambios del Slider</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Trust Metrics CMS Section (4 Recuadros de Servicios) - Con función de Activar / Desactivar */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#394B61] pb-4 gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Award className="w-5 h-5 text-[#F27C36]" />
                    <h3 className="text-base font-bold text-white">
                      Tarjetas de Servicios y Beneficios (4 Recuadros del Inicio)
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      editableContent.showTrustMetrics
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-700/60 text-slate-300 border-slate-600'
                    }`}>
                      {editableContent.showTrustMetrics ? 'Visibles en la Web' : 'Inactivas / Ocultas'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Edite los 4 recuadros principales del inicio (Renta a tu medida, Venta de equipos, Servicio técnico, Asesoría personalizada).
                  </p>
                </div>

                {/* Switch de Activación / Desactivación */}
                <div className="flex items-center space-x-3 bg-[#000000]/70 px-4 py-2.5 rounded-2xl border border-[#394B61] shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-bold text-white">
                      {editableContent.showTrustMetrics ? 'Tarjetas Activas' : 'Tarjetas Inactivas'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {editableContent.showTrustMetrics ? 'Mostrándose en el sitio' : 'Ocultas para los usuarios'}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(editableContent.showTrustMetrics)}
                    onClick={() => setEditableContent({
                      ...editableContent,
                      showTrustMetrics: !editableContent.showTrustMetrics
                    })}
                    className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      editableContent.showTrustMetrics ? 'bg-[#F27C36]' : 'bg-slate-700'
                    }`}
                    title={editableContent.showTrustMetrics ? 'Desactivar visualización de tarjetas' : 'Activar visualización de tarjetas'}
                  >
                    <span
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        editableContent.showTrustMetrics ? 'translate-x-7' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Banner Informativo cuando están Inactivas */}
              {!editableContent.showTrustMetrics && (
                <div className="p-4 rounded-2xl bg-[#000000]/80 border border-[#F27C36]/50 text-slate-200 text-xs flex items-center space-x-3 animate-in fade-in">
                  <EyeOff className="w-5 h-5 text-[#F27C36] shrink-0" />
                  <div>
                    <span className="font-bold text-white block">Tarjetas de servicios desactivadas en la página web</span>
                    <span className="text-slate-300">
                      Por el momento las tarjetas están ocultas en la página web pública. Puedes editar los valores aquí abajo y se guardarán para cuando decidas reactivarlas.
                    </span>
                  </div>
                </div>
              )}

              <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 transition-opacity ${
                !editableContent.showTrustMetrics ? 'opacity-70' : 'opacity-100'
              }`}>
                {editableContent.trustMetrics && editableContent.trustMetrics.map((metric, mIdx) => (
                  <div key={mIdx} className="p-3.5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#F27C36]">
                      Recuadro {mIdx + 1}
                    </span>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Cifra (Opcional):</label>
                      <input
                        type="text"
                        placeholder="Sin número por defecto"
                        value={metric.value || ''}
                        onChange={(e) => {
                          const updated = [...editableContent.trustMetrics];
                          updated[mIdx].value = e.target.value;
                          setEditableContent({ ...editableContent, trustMetrics: updated });
                        }}
                        className="w-full text-xs font-bold bg-[#000000] text-white px-2.5 py-1.5 rounded-lg border border-[#394B61]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Título / Servicio:</label>
                      <input
                        type="text"
                        value={metric.label}
                        onChange={(e) => {
                          const updated = [...editableContent.trustMetrics];
                          updated[mIdx].label = e.target.value;
                          setEditableContent({ ...editableContent, trustMetrics: updated });
                        }}
                        className="w-full text-xs bg-[#000000] text-white px-2.5 py-1.5 rounded-lg border border-[#394B61]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Descripción Breve:</label>
                      <textarea
                        rows={2}
                        value={metric.description}
                        onChange={(e) => {
                          const updated = [...editableContent.trustMetrics];
                          updated[mIdx].description = e.target.value;
                          setEditableContent({ ...editableContent, trustMetrics: updated });
                        }}
                        className="w-full text-[11px] bg-[#000000] text-slate-200 px-2.5 py-1.5 rounded-lg border border-[#394B61]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Nosotros CMS Section (Somos LUMESA, Qué hacemos, Cómo trabajamos) */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-3 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <FileText className="w-5 h-5 text-[#F27C36]" />
                    <span>Editor de Sección: Nosotros (Somos LUMESA · Qué hacemos · Cómo trabajamos)</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Edita el encabezado, las modalidades comerciales (Renta y Venta) y las 3 tarjetas de Cómo trabajamos.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleToggleVisibility('showQueHacemos')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer ${
                      currentVisibility.showQueHacemos
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                    title="Activar / Desactivar bloque Qué hacemos"
                  >
                    {currentVisibility.showQueHacemos ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>Qué hacemos: {currentVisibility.showQueHacemos ? 'Activo' : 'Oculto'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleVisibility('showSobreNosotros')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer ${
                      currentVisibility.showSobreNosotros
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                    title="Activar / Desactivar bloque Cómo trabajamos"
                  >
                    {currentVisibility.showSobreNosotros ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>Cómo trabajamos: {currentVisibility.showSobreNosotros ? 'Activo' : 'Oculto'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {/* 1. Encabezado Principal: Somos LUMESA */}
                <div className="p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                  <div className="flex items-center justify-between border-b border-[#394B61] pb-2">
                    <span className="text-xs font-bold text-[#F27C36] uppercase tracking-wider flex items-center space-x-2">
                      <Building2 className="w-4 h-4 text-[#F27C36]" />
                      <span>1. Encabezado Principal ("Somos LUMESA")</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Título Principal
                      </label>
                      <input
                        type="text"
                        value={editableContent.about.headline}
                        onChange={(e) =>
                          setEditableContent({
                            ...editableContent,
                            about: { ...editableContent.about, headline: e.target.value, badgeText: '' }
                          })
                        }
                        placeholder="Somos LUMESA"
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Texto Secundario / Descripción
                      </label>
                      <textarea
                        rows={2}
                        value={editableContent.about.subheadline}
                        onChange={(e) =>
                          setEditableContent({
                            ...editableContent,
                            about: { ...editableContent.about, subheadline: e.target.value }
                          })
                        }
                        placeholder="Una empresa potosina dedicada a la comercialización de equipos de impresión para el sector empresarial."
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Bloque "Qué hacemos" + Modalidades Renta y Venta */}
                <div className="p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                  <div className="flex items-center justify-between border-b border-[#394B61] pb-2">
                    <span className="text-xs font-bold text-[#F27C36] uppercase tracking-wider flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-[#F27C36]" />
                      <span>2. Subsección "Qué hacemos" (Renta y Venta de Equipos)</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Encabezado del Bloque
                      </label>
                      <input
                        type="text"
                        value={editableContent.about.queHacemosTitle}
                        onChange={(e) =>
                          setEditableContent({
                            ...editableContent,
                            about: { ...editableContent.about, queHacemosTitle: e.target.value }
                          })
                        }
                        placeholder="Qué hacemos"
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Texto Introductorio
                      </label>
                      <textarea
                        rows={3}
                        value={editableContent.about.queHacemosText}
                        onChange={(e) =>
                          setEditableContent({
                            ...editableContent,
                            about: { ...editableContent.about, queHacemosText: e.target.value }
                          })
                        }
                        placeholder="Ofrecemos opciones de renta y venta de impresoras y equipos multifuncionales. Te orientamos para identificar el equipo que mejor se adapte a tus necesidades."
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                      />
                    </div>
                  </div>

                  {/* Tarjetas Renta de equipos y Venta de equipos */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {(editableContent.about.queHacemosModalities &&
                    editableContent.about.queHacemosModalities.length > 0
                      ? editableContent.about.queHacemosModalities
                      : INITIAL_SITE_CONTENT.about.queHacemosModalities || []
                    )
                      .slice(0, 2)
                      .map((modality, mIdx) => (
                        <div
                          key={modality.id || mIdx}
                          className="p-3.5 rounded-2xl bg-[#182F4F] border border-[#394B61] space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F27C36]">
                              Modalidad {mIdx + 1}
                            </span>
                            <span className="text-[10px] text-slate-300 font-mono">
                              {mIdx === 0 ? 'Icono: Flechas circulares' : 'Icono: Carrito de compras'}
                            </span>
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-300 font-bold mb-1">
                              Título de Tarjeta:
                            </label>
                            <input
                              type="text"
                              value={modality.title}
                              onChange={(e) => {
                                const currentMods = [
                                  ...(editableContent.about.queHacemosModalities &&
                                  editableContent.about.queHacemosModalities.length > 0
                                    ? editableContent.about.queHacemosModalities
                                    : INITIAL_SITE_CONTENT.about.queHacemosModalities || [])
                                ];
                                currentMods[mIdx] = { ...currentMods[mIdx], title: e.target.value };
                                setEditableContent({
                                  ...editableContent,
                                  about: { ...editableContent.about, queHacemosModalities: currentMods }
                                });
                              }}
                              className="w-full text-xs font-bold bg-[#000000] text-white px-2.5 py-2 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-300 font-bold mb-1">
                              Descripción:
                            </label>
                            <textarea
                              rows={3}
                              value={modality.description}
                              onChange={(e) => {
                                const currentMods = [
                                  ...(editableContent.about.queHacemosModalities &&
                                  editableContent.about.queHacemosModalities.length > 0
                                    ? editableContent.about.queHacemosModalities
                                    : INITIAL_SITE_CONTENT.about.queHacemosModalities || [])
                                ];
                                currentMods[mIdx] = { ...currentMods[mIdx], description: e.target.value };
                                setEditableContent({
                                  ...editableContent,
                                  about: { ...editableContent.about, queHacemosModalities: currentMods }
                                });
                              }}
                              className="w-full text-xs bg-[#000000] text-slate-200 px-2.5 py-2 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* 3. Bloque "Cómo trabajamos" + 3 Tarjetas de Beneficios */}
                <div className="p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                  <div className="border-b border-[#394B61] pb-2">
                    <span className="text-xs font-bold text-[#F27C36] uppercase tracking-wider flex items-center space-x-2">
                      <ShieldCheck className="w-4 h-4 text-[#F27C36]" />
                      <span>3. Subsección "Cómo trabajamos" (3 Tarjetas de Atención)</span>
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Edita el encabezado, la introducción y las 3 tarjetas: Atención directa, Equipos confiables y Cotización a tu medida.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Encabezado del Bloque
                      </label>
                      <input
                        type="text"
                        value={
                          editableContent.about.comoTrabajamosTitle ??
                          editableContent.about.sobreNosotrosTitle ??
                          'Cómo trabajamos'
                        }
                        onChange={(e) =>
                          setEditableContent({
                            ...editableContent,
                            about: {
                              ...editableContent.about,
                              comoTrabajamosTitle: e.target.value,
                              sobreNosotrosTitle: e.target.value
                            }
                          })
                        }
                        placeholder="Cómo trabajamos"
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Texto Introductorio
                      </label>
                      <textarea
                        rows={2}
                        value={
                          editableContent.about.comoTrabajamosText ??
                          editableContent.about.sobreNosotrosText1 ??
                          ''
                        }
                        onChange={(e) =>
                          setEditableContent({
                            ...editableContent,
                            about: {
                              ...editableContent.about,
                              comoTrabajamosText: e.target.value,
                              sobreNosotrosText1: e.target.value
                            }
                          })
                        }
                        placeholder="En LUMESA buscamos mantener una comunicación cercana y directa con nuestros clientes."
                        className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                    {(editableContent.about.pillars || INITIAL_SITE_CONTENT.about.pillars || [])
                      .slice(0, 3)
                      .map((pillar, pIdx) => (
                        <div key={pillar.id || pIdx} className="p-3.5 rounded-2xl bg-[#182F4F] border border-[#394B61] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F27C36]">
                              Tarjeta {pIdx + 1}
                            </span>
                            <span className="text-[10px] text-slate-300 font-mono">
                              {pIdx === 0 ? 'Atención' : pIdx === 1 ? 'Equipos' : 'Cotización'}
                            </span>
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-300 font-bold mb-1">
                              Título:
                            </label>
                            <input
                              type="text"
                              value={pillar.title}
                              onChange={(e) => {
                                const currentPillars = [
                                  ...(editableContent.about.pillars || INITIAL_SITE_CONTENT.about.pillars || [])
                                ];
                                currentPillars[pIdx] = { ...currentPillars[pIdx], title: e.target.value };
                                setEditableContent({
                                  ...editableContent,
                                  about: { ...editableContent.about, pillars: currentPillars }
                                });
                              }}
                              className="w-full text-xs font-bold bg-[#000000] text-white px-2.5 py-2 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-300 font-bold mb-1">
                              Descripción:
                            </label>
                            <textarea
                              rows={3}
                              value={pillar.description}
                              onChange={(e) => {
                                const currentPillars = [
                                  ...(editableContent.about.pillars || INITIAL_SITE_CONTENT.about.pillars || [])
                                ];
                                currentPillars[pIdx] = { ...currentPillars[pIdx], description: e.target.value };
                                setEditableContent({
                                  ...editableContent,
                                  about: { ...editableContent.about, pillars: currentPillars }
                                });
                              }}
                              className="w-full text-xs bg-[#000000] text-slate-200 px-2.5 py-2 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>

            {/* ========================================================= */}
            {/* SECCIÓN CMS: COBERTURA (BANNER HORIZONTAL MINIMALISTA) */}
            {/* ========================================================= */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-3 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <MapPin className="w-5 h-5 text-[#F27C36]" />
                    <span>Editor de Sección: Cobertura (Banner Horizontal Minimalista)</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Edita la etiqueta superior, el encabezado y el texto del banner azul marino de cobertura.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditableContent({
                      ...editableContent,
                      coverage: { ...DEFAULT_COVERAGE }
                    });
                  }}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#000000]/60 border border-[#394B61] text-xs font-semibold text-slate-300 hover:text-white hover:border-[#F27C36] transition cursor-pointer self-start sm:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#F27C36]" />
                  <span>Restablecer texto sugerido</span>
                </button>
              </div>

              {/* Formulario de Cobertura */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Etiqueta Superior (Kicker)
                  </label>
                  <input
                    type="text"
                    value={editableContent.coverage?.tag ?? DEFAULT_COVERAGE.tag ?? 'COBERTURA'}
                    onChange={(e) => {
                      const cur = editableContent.coverage || DEFAULT_COVERAGE;
                      setEditableContent({
                        ...editableContent,
                        coverage: { ...cur, tag: e.target.value }
                      });
                    }}
                    placeholder="COBERTURA"
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Encabezado Principal
                  </label>
                  <input
                    type="text"
                    value={editableContent.coverage?.title ?? DEFAULT_COVERAGE.title ?? ''}
                    onChange={(e) => {
                      const cur = editableContent.coverage || DEFAULT_COVERAGE;
                      setEditableContent({
                        ...editableContent,
                        coverage: { ...cur, title: e.target.value }
                      });
                    }}
                    placeholder="¿Tu empresa está fuera de San Luis Potosí?"
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Texto Descriptivo de Cobertura
                  </label>
                  <textarea
                    rows={2}
                    value={editableContent.coverage?.text ?? DEFAULT_COVERAGE.text}
                    onChange={(e) => {
                      const cur = editableContent.coverage || DEFAULT_COVERAGE;
                      setEditableContent({
                        ...editableContent,
                        coverage: { ...cur, text: e.target.value }
                      });
                    }}
                    placeholder="Escríbenos y con gusto revisamos las opciones de servicio para tu zona."
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Este banner horizontal se muestra en las secciones «Nosotros» y «Contacto».
                  </p>
                </div>
              </div>

              {/* Vista previa en tiempo real */}
              <div className="p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-2">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-2">
                  <Eye className="w-4 h-4 text-[#F27C36]" />
                  <span>Vista Previa del Banner de Cobertura</span>
                </span>

                <div className="relative overflow-hidden p-5 sm:p-6 rounded-2xl bg-[#0F2744] border border-[#394B61]/80 text-white">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 260 150"
                    fill="none"
                    preserveAspectRatio="none"
                    className="pointer-events-none select-none absolute bottom-0 right-0 h-[105%] w-[160px] sm:w-[210px]"
                  >
                    <path d="M90 150C125 90 185 35 260 12V150H90Z" fill="#F27C36" />
                  </svg>
                  <div className="relative z-10 max-w-xl space-y-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="h-[2px] w-4 rounded-full bg-[#F27C36]" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F27C36]">
                        {editableContent.coverage?.tag || DEFAULT_COVERAGE.tag}
                      </span>
                    </div>
                    <h4 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                      {editableContent.coverage?.title && editableContent.coverage.title !== 'Cobertura'
                        ? editableContent.coverage.title
                        : DEFAULT_COVERAGE.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {editableContent.coverage?.text || DEFAULT_COVERAGE.text}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ========================================================= */}
            {/* SECCIÓN CMS: SOFTWARE KYOCERA & SOLUCIONES INTELIGENTES */}
            {/* ========================================================= */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-3 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <Cpu className="w-5 h-5 text-[#F27C36]" />
                    <span>Editor de Sección: Software Kyocera & Soluciones Inteligentes</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Edite el tag, título y el contenido detallado de los 5 módulos de software inteligente (MyQ, Fleet Services, etc.).
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center space-x-1.5 ${
                    currentVisibility.showSoftwareSection 
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700' 
                      : 'bg-amber-950 text-amber-300 border-amber-700'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${currentVisibility.showSoftwareSection ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                    <span>{currentVisibility.showSoftwareSection ? 'Módulo Activo en Web' : 'Módulo Desactivado por Admin'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleVisibility('showSoftwareSection')}
                    className="text-xs text-slate-300 hover:text-white underline underline-offset-2 ml-2"
                  >
                    {currentVisibility.showSoftwareSection ? 'Desactivar' : 'Activar Módulo'}
                  </button>
                </div>
              </div>

              {/* Cabecera general de la sección Software */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Tag / Etiqueta Superior
                  </label>
                  <input
                    type="text"
                    value={editableContent.softwareSection?.tag || INITIAL_SITE_CONTENT.softwareSection?.tag || ''}
                    onChange={(e) => {
                      const cur = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                      setEditableContent({
                        ...editableContent,
                        softwareSection: { ...cur, tag: e.target.value }
                      });
                    }}
                    placeholder="Gestión Digital & Flujos Inteligentes"
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Título Principal de Software
                  </label>
                  <input
                    type="text"
                    value={editableContent.softwareSection?.title || INITIAL_SITE_CONTENT.softwareSection?.title || ''}
                    onChange={(e) => {
                      const cur = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                      setEditableContent({
                        ...editableContent,
                        softwareSection: { ...cur, title: e.target.value }
                      });
                    }}
                    placeholder="Software: Soluciones Inteligentes para tu Negocio"
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Subtítulo / Descripción
                  </label>
                  <textarea
                    rows={2}
                    value={editableContent.softwareSection?.subtitle || INITIAL_SITE_CONTENT.softwareSection?.subtitle || ''}
                    onChange={(e) => {
                      const cur = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                      setEditableContent({
                        ...editableContent,
                        softwareSection: { ...cur, subtitle: e.target.value }
                      });
                    }}
                    placeholder="Optimice y asegure cada etapa del ciclo de vida de sus documentos..."
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>
              </div>

              {/* Selector de los 5 Módulos de Software */}
              <div className="p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#394B61] pb-2">
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
                    <Laptop className="w-4 h-4 text-[#F27C36]" />
                    <span>Seleccionar Módulo de Software para Editar:</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(editableContent.softwareSection?.solutions || INITIAL_SITE_CONTENT.softwareSection?.solutions || []).map((sol, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => setActiveSoftwareIndex(sIdx)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          activeSoftwareIndex === sIdx
                            ? 'bg-[#F27C36] text-white border-[#F27C36]'
                            : 'bg-[#182F4F] text-slate-300 border-[#394B61] hover:text-white'
                        }`}
                      >
                        {sol.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Formulario del módulo activo */}
                {(() => {
                  const solutions = editableContent.softwareSection?.solutions || INITIAL_SITE_CONTENT.softwareSection?.solutions || [];
                  const sol = solutions[activeSoftwareIndex];
                  if (!sol) return null;
                  return (
                    <div className="space-y-4 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-300 mb-1">
                            Título del Módulo:
                          </label>
                          <input
                            type="text"
                            value={sol.title}
                            onChange={(e) => {
                              const updated = [...solutions];
                              updated[activeSoftwareIndex] = { ...sol, title: e.target.value };
                              const curSec = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                              setEditableContent({
                                ...editableContent,
                                softwareSection: { ...curSec, solutions: updated }
                              });
                            }}
                            className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-300 mb-1">
                            Tagline / Subtítulo Breve:
                          </label>
                          <input
                            type="text"
                            value={sol.tagline}
                            onChange={(e) => {
                              const updated = [...solutions];
                              updated[activeSoftwareIndex] = { ...sol, tagline: e.target.value };
                              const curSec = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                              setEditableContent({
                                ...editableContent,
                                softwareSection: { ...curSec, solutions: updated }
                              });
                            }}
                            className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-300 mb-1">
                            Tecnología / Módulo Activo:
                          </label>
                          <input
                            type="text"
                            value={sol.activeModule}
                            onChange={(e) => {
                              const updated = [...solutions];
                              updated[activeSoftwareIndex] = { ...sol, activeModule: e.target.value };
                              const curSec = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                              setEditableContent({
                                ...editableContent,
                                softwareSection: { ...curSec, solutions: updated }
                              });
                            }}
                            placeholder="Ej: KYOCERA Net Manager y MyQ"
                            className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-xs font-bold text-slate-300 mb-1">
                            Descripción Completa del Software:
                          </label>
                          <textarea
                            rows={3}
                            value={sol.description}
                            onChange={(e) => {
                              const updated = [...solutions];
                              updated[activeSoftwareIndex] = { ...sol, description: e.target.value };
                              const curSec = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                              setEditableContent({
                                ...editableContent,
                                softwareSection: { ...curSec, solutions: updated }
                              });
                            }}
                            className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* Beneficios clave del módulo */}
                      <div className="space-y-2 pt-2 border-t border-[#394B61]">
                        <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                          Beneficios Clave del Módulo ({sol.benefits.length}):
                        </label>
                        <div className="space-y-1.5">
                          {sol.benefits.map((benefit, benIdx) => (
                            <div key={benIdx} className="flex items-center space-x-2 bg-[#182F4F] p-2 rounded-xl border border-[#394B61]">
                              <Zap className="w-3.5 h-3.5 text-[#F27C36] shrink-0" />
                              <input
                                type="text"
                                value={benefit}
                                onChange={(e) => {
                                  const updatedBenefits = [...sol.benefits];
                                  updatedBenefits[benIdx] = e.target.value;
                                  const updated = [...solutions];
                                  updated[activeSoftwareIndex] = { ...sol, benefits: updatedBenefits };
                                  const curSec = editableContent.softwareSection || INITIAL_SITE_CONTENT.softwareSection!;
                                  setEditableContent({
                                    ...editableContent,
                                    softwareSection: { ...curSec, solutions: updated }
                                  });
                                }}
                                className="flex-1 text-xs bg-transparent text-white focus:outline-none font-medium"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveSoftwareBenefit(activeSoftwareIndex, benIdx)}
                                className="p-1 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950 transition cursor-pointer"
                                title="Eliminar beneficio"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center space-x-2 pt-1">
                          <input
                            type="text"
                            value={newSoftwareBenefitInput}
                            onChange={(e) => setNewSoftwareBenefitInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddSoftwareBenefit(activeSoftwareIndex);
                              }
                            }}
                            placeholder="Nuevo beneficio clave..."
                            className="flex-1 text-xs bg-[#000000] text-white px-3 py-2 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddSoftwareBenefit(activeSoftwareIndex)}
                            className="px-3.5 py-2 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-bold transition flex items-center space-x-1 cursor-pointer shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Agregar Beneficio</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* ========================================================= */}
            {/* SECCIÓN CMS: BOTÓN FLOTANTE DE WHATSAPP */}
            {/* ========================================================= */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-3 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <MessageCircle className="w-5 h-5 text-emerald-400" />
                    <span>Editor del Botón Flotante de WhatsApp</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Personalice el botón verde flotante que acompaña al usuario en toda la navegación web.
                  </p>
                </div>

                {/* Switch de activación del botón de WhatsApp */}
                <div className="flex items-center space-x-3 bg-[#000000]/70 px-4 py-2 rounded-2xl border border-[#394B61] shrink-0">
                  <span className="text-xs font-bold text-white">
                    {editableContent.whatsappButton?.enabled !== false ? 'Botón Activo' : 'Botón Oculto'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editableContent.whatsappButton?.enabled !== false}
                    onClick={() => {
                      const cur = editableContent.whatsappButton || INITIAL_SITE_CONTENT.whatsappButton!;
                      setEditableContent({
                        ...editableContent,
                        whatsappButton: { ...cur, enabled: cur.enabled === false ? true : false }
                      });
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                      editableContent.whatsappButton?.enabled !== false ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        editableContent.whatsappButton?.enabled !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Texto / Etiqueta del Botón
                  </label>
                  <input
                    type="text"
                    value={editableContent.whatsappButton?.label || INITIAL_SITE_CONTENT.whatsappButton?.label || ''}
                    onChange={(e) => {
                      const cur = editableContent.whatsappButton || INITIAL_SITE_CONTENT.whatsappButton!;
                      setEditableContent({
                        ...editableContent,
                        whatsappButton: { ...cur, label: e.target.value }
                      });
                    }}
                    placeholder="WhatsApp Asesor LUMESA"
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Número WhatsApp (con código 52)
                  </label>
                  <input
                    type="text"
                    value={editableContent.whatsappButton?.phone || INITIAL_SITE_CONTENT.whatsappButton?.phone || ''}
                    onChange={(e) => {
                      const cur = editableContent.whatsappButton || INITIAL_SITE_CONTENT.whatsappButton!;
                      setEditableContent({
                        ...editableContent,
                        whatsappButton: { ...cur, phone: e.target.value }
                      });
                    }}
                    placeholder="524448123000"
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] font-mono"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Mensaje Predeterminado al Abrir Chat
                  </label>
                  <textarea
                    rows={2}
                    value={editableContent.whatsappButton?.defaultMessage || INITIAL_SITE_CONTENT.whatsappButton?.defaultMessage || ''}
                    onChange={(e) => {
                      const cur = editableContent.whatsappButton || INITIAL_SITE_CONTENT.whatsappButton!;
                      setEditableContent({
                        ...editableContent,
                        whatsappButton: { ...cur, defaultMessage: e.target.value }
                      });
                    }}
                    placeholder="Hola LUMESA, me comunico desde la página web para solicitar cotización y asesoría."
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                  />
                </div>
              </div>
            </div>

            {/* ========================================================= */}
            {/* SECCIÓN CMS: CONTACTO, WHATSAPP, FORMULARIO Y AVISO PRIVACIDAD */}
            {/* ========================================================= */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-3 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <Phone className="w-5 h-5 text-[#F27C36]" />
                    <span>Editor de Sección: Contacto, Formulario & Aviso de Privacidad</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Personaliza todos los textos visibles de la sección Contacto: encabezado, botón de WhatsApp, motivos de contacto, mensajes del sistema y Aviso de Privacidad.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditableContent({
                      ...editableContent,
                      contact: {
                        ...INITIAL_SITE_CONTENT.contact,
                        phone: editableContent.contact.phone || INITIAL_SITE_CONTENT.contact.phone,
                        whatsapp: editableContent.contact.whatsapp || INITIAL_SITE_CONTENT.contact.whatsapp,
                        salesEmail: editableContent.contact.salesEmail || INITIAL_SITE_CONTENT.contact.salesEmail,
                        supportEmail: editableContent.contact.supportEmail || INITIAL_SITE_CONTENT.contact.supportEmail,
                        address: editableContent.contact.address || INITIAL_SITE_CONTENT.contact.address
                      }
                    });
                  }}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#000000]/60 border border-[#394B61] text-xs font-semibold text-slate-300 hover:text-white hover:border-[#F27C36] transition cursor-pointer self-start sm:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#F27C36]" />
                  <span>Restablecer textos sugeridos</span>
                </button>
              </div>

              {/* 1. Encabezado Principal de Contacto */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <h4 className="text-xs font-bold text-[#F27C36] uppercase tracking-wider">
                  1. Encabezado Principal
                </h4>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Título Principal de Contacto
                    </label>
                    <input
                      type="text"
                      value={
                        editableContent.contact.title &&
                        editableContent.contact.title !== 'Contacto: ¿En qué podemos ayudarte?'
                          ? editableContent.contact.title
                          : INITIAL_SITE_CONTENT.contact.title || ''
                      }
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, title: e.target.value }
                      })}
                      placeholder="¿En qué podemos ayudarte?"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Subtítulo de Contacto
                    </label>
                    <textarea
                      rows={2}
                      value={editableContent.contact.subtitle ?? INITIAL_SITE_CONTENT.contact.subtitle ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, subtitle: e.target.value }
                      })}
                      placeholder="Escríbenos para conocer tus necesidades y recibir asesoría sobre la renta o compra de equipos de impresión."
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Botón Principal de WhatsApp */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <h4 className="text-xs font-bold text-[#25D366] uppercase tracking-wider">
                  2. Botón Principal de WhatsApp
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      WhatsApp Oficial (sin signos, con código 52)
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.whatsapp}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, whatsapp: e.target.value }
                      })}
                      placeholder="524448123000"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] font-mono focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Texto del Botón WhatsApp
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.whatsappCtaText ?? INITIAL_SITE_CONTENT.contact.whatsappCtaText ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, whatsappCtaText: e.target.value }
                      })}
                      placeholder="Contacta a un asesor vía WhatsApp"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Mensaje Prellenado al Abrir WhatsApp
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.whatsappMessage ?? INITIAL_SITE_CONTENT.contact.whatsappMessage ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, whatsappMessage: e.target.value }
                      })}
                      placeholder="Hola LUMESA, me gustaría recibir asesoría sobre la renta o compra de equipos de impresión."
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Formulario de Correo Electrónico y Motivos de Contacto */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <h4 className="text-xs font-bold text-[#F27C36] uppercase tracking-wider">
                  3. Formulario de Correo Electrónico
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Título del Bloque de Formulario
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.emailSectionTitle ?? INITIAL_SITE_CONTENT.contact.emailSectionTitle ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, emailSectionTitle: e.target.value }
                      })}
                      placeholder="Envíanos un correo electrónico"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Subtítulo del Formulario
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.emailSectionSubtitle ?? INITIAL_SITE_CONTENT.contact.emailSectionSubtitle ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, emailSectionSubtitle: e.target.value }
                      })}
                      placeholder="Completa el siguiente formulario y envíanos tu solicitud."
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Texto del Botón Enviar Solicitud
                    </label>
                    <input
                      type="text"
                      value={
                        editableContent.contact.formButtonText &&
                        editableContent.contact.formButtonText !== 'Enviar Solicitud a un Asesor LUMESA'
                          ? editableContent.contact.formButtonText
                          : INITIAL_SITE_CONTENT.contact.formButtonText || ''
                      }
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, formButtonText: e.target.value }
                      })}
                      placeholder="Enviar solicitud"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Máximo de Caracteres del Mensaje
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={2000}
                      step={50}
                      value={editableContent.contact.messageMaxLength ?? 300}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        setEditableContent({
                          ...editableContent,
                          contact: {
                            ...editableContent.contact,
                            messageMaxLength: Number.isFinite(parsed) && parsed >= 50 ? parsed : 300
                          }
                        });
                      }}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Opciones del Selector «Motivo de contacto» (una opción por línea)
                    </label>
                    <textarea
                      rows={5}
                      value={(editableContent.contact.contactReasons && editableContent.contact.contactReasons.length > 0
                        ? editableContent.contact.contactReasons
                        : DEFAULT_CONTACT_REASONS
                      ).join('\n')}
                      onChange={(e) => {
                        const lines = e.target.value.split('\n');
                        setEditableContent({
                          ...editableContent,
                          contact: {
                            ...editableContent.contact,
                            contactReasons: lines
                          }
                        });
                      }}
                      placeholder={DEFAULT_CONTACT_REASONS.join('\n')}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Cada línea aparece como una opción desplegable en el campo «Motivo de contacto *».
                    </p>
                  </div>
                </div>
              </div>

              {/* 4. Mensajes del Sistema (Éxito y Error Técnico) */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <h4 className="text-xs font-bold text-[#F27C36] uppercase tracking-wider">
                  4. Mensajes del Sistema (Confirmación y Error Técnico)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Título del Popup de Envío Exitoso
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.successTitle ?? INITIAL_SITE_CONTENT.contact.successTitle ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, successTitle: e.target.value }
                      })}
                      placeholder="¡Solicitud enviada!"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Mensaje de Error Técnico
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.errorMessage ?? INITIAL_SITE_CONTENT.contact.errorMessage ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, errorMessage: e.target.value }
                      })}
                      placeholder="No pudimos enviar tu solicitud. Inténtalo nuevamente o contáctanos por WhatsApp."
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Texto del Popup de Envío Exitoso
                    </label>
                    <textarea
                      rows={2}
                      value={editableContent.contact.successMessage ?? INITIAL_SITE_CONTENT.contact.successMessage ?? ''}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, successMessage: e.target.value }
                      })}
                      placeholder="Gracias por escribirnos. Hemos recibido tu mensaje y pronto nos pondremos en contacto contigo."
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Aviso de Privacidad (Ventana Emergente) */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                <h4 className="text-xs font-bold text-[#F27C36] uppercase tracking-wider">
                  5. Ventana Emergente: Aviso de Privacidad
                </h4>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Título de la Ventana Emergente
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.privacyNoticeTitle ?? INITIAL_SITE_CONTENT.contact.privacyNoticeTitle ?? 'Aviso de Privacidad'}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, privacyNoticeTitle: e.target.value }
                      })}
                      placeholder="Aviso de Privacidad"
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Contenido Completo del Aviso de Privacidad
                    </label>
                    <textarea
                      rows={6}
                      value={editableContent.contact.privacyNoticeContent ?? DEFAULT_PRIVACY_NOTICE}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, privacyNoticeContent: e.target.value }
                      })}
                      placeholder="Pega aquí el texto definitivo del Aviso de Privacidad..."
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] leading-relaxed"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Actualmente cuenta con un texto provisional. Puedes reemplazarlo aquí con el texto legal definitivo cuando esté listo; separa párrafos con un renglón en blanco.
                    </p>
                  </div>
                </div>
              </div>

              {/* 6. Datos Corporativos Complementarios */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#000000]/40 border border-[#394B61]/80">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  6. Datos Corporativos Complementarios (Referencia Interna / Enlaces)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Teléfono Local (SLP)
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.phone}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, phone: e.target.value }
                      })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Horario de Atención
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.schedule || 'Lunes a Viernes de 09:00 a 18:00 hrs'}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, schedule: e.target.value }
                      })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Correo de Ventas
                    </label>
                    <input
                      type="email"
                      value={editableContent.contact.salesEmail}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, salesEmail: e.target.value }
                      })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Correo de Soporte Técnico
                    </label>
                    <input
                      type="email"
                      value={editableContent.contact.supportEmail}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, supportEmail: e.target.value }
                      })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Dirección Física Sede Central
                    </label>
                    <input
                      type="text"
                      value={editableContent.contact.address}
                      onChange={(e) => setEditableContent({
                        ...editableContent,
                        contact: { ...editableContent.contact, address: e.target.value }
                      })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white font-bold text-xs sm:text-sm flex items-center space-x-2 shadow-lg transition cursor-pointer"
                >
                  <Save className="w-4 h-4 text-white" />
                  <span>Guardar y Aplicar Todos los Cambios</span>
                </button>
              </div>
            </div>

            {/* ========================================================= */}
            {/* SECCIÓN CMS: PIE DE PÁGINA (FOOTER COMPLETO) */}
            {/* ========================================================= */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border-2 border-[#394B61] shadow-2xl space-y-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-4 gap-3">
                <div>
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#000000] text-[#F27C36] text-[10px] font-bold uppercase tracking-wider mb-2 border border-[#394B61]">
                    <Layers className="w-3.5 h-3.5 text-[#F27C36]" />
                    <span>Autoadministración de Pie de Página</span>
                  </div>
                  <h3 className="text-xl font-black text-white flex items-center space-x-2">
                    <Building2 className="w-5 h-5 text-[#F27C36]" />
                    <span>Editor de Pie de Página Web (Footer)</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Personalice todos los textos, banner de soporte, datos de contacto, enlaces de columnas y derechos reservados del pie de página oficial.
                  </p>
                </div>

                <div className="flex items-center space-x-2 text-xs bg-[#000000] px-3.5 py-2 rounded-xl border border-[#394B61] text-slate-300 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-white">Reflejo en Vivo en Toda la Web</span>
                </div>
              </div>

              {/* Control Maestro de Visibilidad de Tarjetas del Pie de Página */}
              <div className="p-5 rounded-2xl bg-[#000000]/80 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                      <Eye className="w-4 h-4 text-[#F27C36]" />
                      <span>Activar / Desactivar Cada Tarjeta del Pie de Página</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Encienda o apague individualmente cada bloque o columna visible en el pie de página de la web.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {([
                    { key: 'showBanner', title: '1. Banner Superior Soporte', desc: 'Franja negra con botón WhatsApp y Teléfono' },
                    { key: 'showBrandColumn', title: '2. Tarjeta Marca y Contacto', desc: 'Logo, descripción, ciudad, horario y correo' },
                    { key: 'showSectionsColumn', title: '3. Tarjeta "Secciones"', desc: 'Desactivada por defecto para evitar duplicados' },
                    { key: 'showEquiposColumn', title: '4. Tarjeta "Equipos & Servicios"', desc: 'Multifuncionales, tóner, renta y soporte' },
                    { key: 'showEmpresaColumn', title: '5. Tarjeta "Empresa y Atención"', desc: 'Nosotros, cobertura, contacto y acceso admin' },
                    { key: 'showCopyrightBar', title: '6. Barra Inferior Copyright', desc: 'Derechos reservados y botón volver arriba' }
                  ] as const).map((card) => {
                    const isActive = card.key === 'showSectionsColumn'
                      ? currentFooter.showSectionsColumn === true
                      : currentFooter[card.key] !== false;
                    return (
                      <div
                        key={card.key}
                        className={`p-3.5 rounded-xl border transition flex items-start justify-between gap-2 ${
                          isActive
                            ? 'bg-[#182F4F]/80 border-emerald-500/50'
                            : 'bg-[#182F4F]/25 border-slate-700/70 opacity-85'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{card.title}</div>
                          <div className="text-[10px] text-slate-300 mt-0.5 leading-snug">{card.desc}</div>
                          <div className={`text-[10px] font-bold mt-1.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {isActive ? '● Activa en la Web' : '○ Desactivada (Oculta)'}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          onClick={() => handleToggleFooterCard(card.key)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                            isActive ? 'bg-[#F27C36]' : 'bg-slate-700'
                          }`}
                          title={isActive ? 'Desactivar esta tarjeta' : 'Activar esta tarjeta'}
                        >
                          <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            isActive ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 1. Banner Superior de Asesoría & Soporte */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                      <ShieldCheck className="w-4 h-4 text-[#F27C36]" />
                      <span>1. Banner Superior de Soporte Rápido</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Franja horizontal que aparece en la parte superior del pie de página con llamado a la acción.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFooterCard('showBanner')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer shrink-0 ${
                      currentFooter.showBanner !== false
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentFooter.showBanner !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{currentFooter.showBanner !== false ? 'Tarjeta Activa' : 'Oculta'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Título del Banner
                    </label>
                    <input
                      type="text"
                      value={currentFooter.bannerTitle}
                      onChange={(e) => handleUpdateFooter({ bannerTitle: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="¿Necesitas un equipo de impresión para tu empresa? Solicita tu cotización."
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Subtítulo / Mensaje Descriptivo
                    </label>
                    <textarea
                      rows={2}
                      value={currentFooter.bannerSubtitle}
                      onChange={(e) => handleUpdateFooter({ bannerSubtitle: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="Te asesoramos para elegir el equipo ideal y te enviamos una cotización a la medida."
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Teléfono de Contacto
                    </label>
                    <input
                      type="text"
                      value={currentFooter.bannerPhone}
                      onChange={(e) => handleUpdateFooter({ bannerPhone: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="(444) 812-3000"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Texto del Botón WhatsApp
                    </label>
                    <input
                      type="text"
                      value={currentFooter.bannerWhatsAppText}
                      onChange={(e) => handleUpdateFooter({ bannerWhatsAppText: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="Solicitar Cotización por WhatsApp"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Columna 1: Branding y Datos de Contacto Directo */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                      <Building2 className="w-4 h-4 text-[#F27C36]" />
                      <span>2. Tarjeta Identidad & Datos de Contacto (Bajo el Logo LUMESA)</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Párrafo corporativo, ubicación, horarios y correo oficial mostrados en la primera columna del pie de página.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFooterCard('showBrandColumn')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer shrink-0 ${
                      currentFooter.showBrandColumn !== false
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentFooter.showBrandColumn !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{currentFooter.showBrandColumn !== false ? 'Tarjeta Activa' : 'Oculta'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Descripción Corporativa
                    </label>
                    <textarea
                      rows={2}
                      value={currentFooter.description}
                      onChange={(e) => handleUpdateFooter({ description: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="LUMESA · Renta y venta de equipos de impresión en San Luis Potosí."
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Dirección / Ubicación
                    </label>
                    <input
                      type="text"
                      value={currentFooter.address}
                      onChange={(e) => handleUpdateFooter({ address: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="San Luis Potosí, S.L.P., México"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Horario de Atención
                    </label>
                    <input
                      type="text"
                      value={currentFooter.schedule}
                      onChange={(e) => handleUpdateFooter({ schedule: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="Lunes a viernes de 9:00 a 18:00 h"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Correo de Atención
                    </label>
                    <input
                      type="email"
                      value={currentFooter.email}
                      onChange={(e) => handleUpdateFooter({ email: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="contacto@lumesa.com.mx"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Títulos de Columnas de Enlaces */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="border-b border-[#394B61] pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                    <Tag className="w-4 h-4 text-[#F27C36]" />
                    <span>3. Títulos de las Columnas de Navegación</span>
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Encabezados con línea naranja visible para cada tarjeta de enlaces del pie de página.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Título Tarjeta Secciones
                    </label>
                    <input
                      type="text"
                      value={currentFooter.sectionsTitle}
                      onChange={(e) => handleUpdateFooter({ sectionsTitle: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="Secciones"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Título Tarjeta Equipos & Servicios
                    </label>
                    <input
                      type="text"
                      value={currentFooter.equiposTitle}
                      onChange={(e) => handleUpdateFooter({ equiposTitle: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="Equipos & Servicios"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Título Tarjeta Empresa y Atención
                    </label>
                    <input
                      type="text"
                      value={currentFooter.empresaTitle}
                      onChange={(e) => handleUpdateFooter({ empresaTitle: e.target.value })}
                      className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                      placeholder="Empresa y Atención"
                    />
                  </div>
                </div>
              </div>

              {/* Tarjeta 3B: Enlaces Editables de Tarjeta "Secciones" */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                      <Layers className="w-4 h-4 text-[#F27C36]" />
                      <span>4. Tarjeta "{currentFooter.sectionsTitle || 'Secciones'}"</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Esta tarjeta se encuentra desactivada por defecto para evitar repetir secciones. Actívela o edite sus enlaces si lo desea.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFooterCard('showSectionsColumn')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer shrink-0 ${
                      currentFooter.showSectionsColumn === true
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentFooter.showSectionsColumn === true ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{currentFooter.showSectionsColumn === true ? 'Tarjeta Activa' : 'Oculta (Desactivada)'}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(currentFooter.sectionsLinks || DEFAULT_FOOTER_CONFIG.sectionsLinks || []).map((link, idx) => (
                    <div key={link.id || idx} className="flex flex-col sm:flex-row sm:items-center gap-2 bg-[#182F4F] p-3 rounded-xl border border-[#394B61]">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) => {
                            const updated = [...(currentFooter.sectionsLinks || DEFAULT_FOOTER_CONFIG.sectionsLinks || [])];
                            updated[idx] = { ...updated[idx], label: e.target.value };
                            handleUpdateFooter({ sectionsLinks: updated });
                          }}
                          className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] font-semibold"
                          placeholder="Texto del enlace..."
                        />
                      </div>
                      <div className="w-full sm:w-48">
                        <select
                          value={link.target}
                          onChange={(e) => {
                            const updated = [...(currentFooter.sectionsLinks || DEFAULT_FOOTER_CONFIG.sectionsLinks || [])];
                            updated[idx] = { ...updated[idx], target: e.target.value as AppSection };
                            handleUpdateFooter({ sectionsLinks: updated });
                          }}
                          className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                        >
                          <option value="inicio">Inicio</option>
                          <option value="nosotros">Nosotros</option>
                          <option value="renta_venta">Renta / Venta</option>
                          <option value="tienda">Tienda en Línea</option>
                          <option value="contacto">Contacto</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSectionsLink(idx)}
                        className="p-2 rounded-lg text-rose-400 hover:text-white hover:bg-rose-900 transition cursor-pointer shrink-0 self-end sm:self-center"
                        title="Eliminar este enlace"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-xl bg-[#182F4F]/60 border border-dashed border-[#394B61] flex flex-col sm:flex-row items-center gap-2.5">
                  <input
                    type="text"
                    value={newSectionsLinkTitle}
                    onChange={(e) => setNewSectionsLinkTitle(e.target.value)}
                    placeholder="Nuevo enlace para Secciones..."
                    className="flex-1 text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] w-full"
                  />
                  <select
                    value={newSectionsLinkTarget}
                    onChange={(e) => setNewSectionsLinkTarget(e.target.value as AppSection)}
                    className="text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] w-full sm:w-48"
                  >
                    <option value="inicio">Inicio</option>
                    <option value="nosotros">Nosotros</option>
                    <option value="renta_venta">Renta / Venta</option>
                    <option value="tienda">Tienda en Línea</option>
                    <option value="contacto">Contacto</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddSectionsLink}
                    className="px-4 py-2 rounded-lg bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer shrink-0 w-full sm:w-auto justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Enlace</span>
                  </button>
                </div>
              </div>

              {/* 5. Enlaces Editables de Tarjeta Equipos & Servicios */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                      <Printer className="w-4 h-4 text-[#F27C36]" />
                      <span>5. Tarjeta "{currentFooter.equiposTitle || 'Equipos & Servicios'}"</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Modifique los enlaces de equipos y servicios, o active/desactive esta tarjeta.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFooterCard('showEquiposColumn')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer shrink-0 ${
                      currentFooter.showEquiposColumn !== false
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentFooter.showEquiposColumn !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{currentFooter.showEquiposColumn !== false ? 'Tarjeta Activa' : 'Oculta'}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(currentFooter.equiposLinks || []).map((link, idx) => (
                    <div key={link.id || idx} className="flex flex-col sm:flex-row sm:items-center gap-2 bg-[#182F4F] p-3 rounded-xl border border-[#394B61]">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) => {
                            const updated = [...(currentFooter.equiposLinks || [])];
                            updated[idx] = { ...updated[idx], label: e.target.value };
                            handleUpdateFooter({ equiposLinks: updated });
                          }}
                          className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] font-semibold"
                          placeholder="Texto del enlace..."
                        />
                      </div>
                      <div className="w-full sm:w-48">
                        <select
                          value={link.target}
                          onChange={(e) => {
                            const updated = [...(currentFooter.equiposLinks || [])];
                            updated[idx] = { ...updated[idx], target: e.target.value as AppSection };
                            handleUpdateFooter({ equiposLinks: updated });
                          }}
                          className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                        >
                          <option value="renta_venta">Renta / Venta</option>
                          <option value="hardware">Renta / Venta (Hardware)</option>
                          <option value="tienda">Tienda en Línea</option>
                          <option value="contacto">Contacto & Cotización</option>
                          <option value="nosotros">Nosotros</option>
                          <option value="software">Software</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEquiposLink(idx)}
                        className="p-2 rounded-lg text-rose-400 hover:text-white hover:bg-rose-900 transition cursor-pointer shrink-0 self-end sm:self-center"
                        title="Eliminar este enlace"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Formulario para agregar nuevo enlace a Equipos & Servicios */}
                <div className="p-3.5 rounded-xl bg-[#182F4F]/60 border border-dashed border-[#394B61] flex flex-col sm:flex-row items-center gap-2.5">
                  <input
                    type="text"
                    value={newEquiposLinkTitle}
                    onChange={(e) => setNewEquiposLinkTitle(e.target.value)}
                    placeholder="Nuevo enlace para Equipos & Servicios..."
                    className="flex-1 text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] w-full"
                  />
                  <select
                    value={newEquiposLinkTarget}
                    onChange={(e) => setNewEquiposLinkTarget(e.target.value as AppSection)}
                    className="text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] w-full sm:w-48"
                  >
                    <option value="renta_venta">Renta / Venta</option>
                    <option value="hardware">Renta / Venta (Hardware)</option>
                    <option value="tienda">Tienda en Línea</option>
                    <option value="contacto">Contacto</option>
                    <option value="nosotros">Nosotros</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddEquiposLink}
                    className="px-4 py-2 rounded-lg bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer shrink-0 w-full sm:w-auto justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Enlace</span>
                  </button>
                </div>
              </div>

              {/* 6. Enlaces Editables de Tarjeta Empresa y Atención */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                      <Users className="w-4 h-4 text-[#F27C36]" />
                      <span>6. Tarjeta "{currentFooter.empresaTitle || 'Empresa y Atención'}"</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Modifique los textos y la sección a la que apunta cada enlace, o active/desactive esta tarjeta.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFooterCard('showEmpresaColumn')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer shrink-0 ${
                      currentFooter.showEmpresaColumn !== false
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentFooter.showEmpresaColumn !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{currentFooter.showEmpresaColumn !== false ? 'Tarjeta Activa' : 'Oculta'}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(currentFooter.empresaLinks || []).map((link, idx) => (
                    <div key={link.id || idx} className="flex flex-col sm:flex-row sm:items-center gap-2 bg-[#182F4F] p-3 rounded-xl border border-[#394B61]">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) => {
                            const updated = [...(currentFooter.empresaLinks || [])];
                            updated[idx] = { ...updated[idx], label: e.target.value };
                            handleUpdateFooter({ empresaLinks: updated });
                          }}
                          className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] font-semibold"
                          placeholder="Texto del enlace..."
                        />
                      </div>
                      <div className="w-full sm:w-48">
                        <select
                          value={link.target}
                          onChange={(e) => {
                            const updated = [...(currentFooter.empresaLinks || [])];
                            updated[idx] = { ...updated[idx], target: e.target.value as AppSection };
                            handleUpdateFooter({ empresaLinks: updated });
                          }}
                          className="w-full text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61]"
                        >
                          <option value="nosotros">Nosotros</option>
                          <option value="contacto">Contacto</option>
                          <option value="tienda">Tienda en Línea</option>
                          <option value="renta_venta">Renta / Venta</option>
                          <option value="admin">Acceso Admin Autoadministrable</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEmpresaLink(idx)}
                        className="p-2 rounded-lg text-rose-400 hover:text-white hover:bg-rose-900 transition cursor-pointer shrink-0 self-end sm:self-center"
                        title="Eliminar este enlace"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Formulario para agregar nuevo enlace a Empresa y Atención */}
                <div className="p-3.5 rounded-xl bg-[#182F4F]/60 border border-dashed border-[#394B61] flex flex-col sm:flex-row items-center gap-2.5">
                  <input
                    type="text"
                    value={newEmpresaLinkTitle}
                    onChange={(e) => setNewEmpresaLinkTitle(e.target.value)}
                    placeholder="Nuevo enlace para Empresa y Atención..."
                    className="flex-1 text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] w-full"
                  />
                  <select
                    value={newEmpresaLinkTarget}
                    onChange={(e) => setNewEmpresaLinkTarget(e.target.value as AppSection)}
                    className="text-xs bg-[#000000] text-white px-3 py-2 rounded-lg border border-[#394B61] w-full sm:w-48"
                  >
                    <option value="nosotros">Nosotros</option>
                    <option value="contacto">Contacto</option>
                    <option value="tienda">Tienda en Línea</option>
                    <option value="renta_venta">Renta / Venta</option>
                    <option value="admin">Acceso Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddEmpresaLink}
                    className="px-4 py-2 rounded-lg bg-[#F27C36] hover:bg-[#d96624] text-white text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer shrink-0 w-full sm:w-auto justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Enlace</span>
                  </button>
                </div>
              </div>

              {/* 7. Barra Inferior de Derechos Reservados (Copyright) */}
              <div className="p-5 rounded-2xl bg-[#000000]/60 border border-[#394B61] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-2 gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#F27C36] flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-[#F27C36]" />
                    <span>7. Barra Inferior de Derechos Reservados (Copyright)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleToggleFooterCard('showCopyrightBar')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition cursor-pointer shrink-0 ${
                      currentFooter.showCopyrightBar !== false
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentFooter.showCopyrightBar !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{currentFooter.showCopyrightBar !== false ? 'Barra Activa' : 'Oculta'}</span>
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Texto de Derechos Reservados
                  </label>
                  <input
                    type="text"
                    value={currentFooter.copyrightText}
                    onChange={(e) => handleUpdateFooter({ copyrightText: e.target.value })}
                    className="w-full text-xs sm:text-sm bg-[#000000] text-white px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36]"
                    placeholder="© 2026 LUMESA. Todos los derechos reservados..."
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={cmsSaving}
                  className="px-6 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white font-bold text-xs sm:text-sm flex items-center space-x-2 shadow-lg transition cursor-pointer disabled:opacity-50"
                >
                  {cmsSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 text-white" />
                      <span>Guardar y Aplicar Todos los Cambios</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Barra Flotante Persistente para Guardar CMS */}
            <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 p-3 rounded-2xl bg-[#000000]/95 border border-[#394B61] shadow-2xl backdrop-blur-md">
              <div className="hidden sm:flex flex-col text-right pr-2">
                <span className="text-xs font-bold text-white flex items-center justify-end gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Editor CMS LUMESA
                </span>
                <span className="text-[10px] text-slate-400">Guarda en Supabase & LocalStorage</span>
              </div>
              <button
                type="button"
                onClick={() => handleSaveCMS()}
                disabled={cmsSaving}
                className="px-5 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96726] text-white font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer disabled:opacity-50"
              >
                {cmsSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-white" />
                    <span>Guardar Cambios</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* ========================================================= */}
        {/* TAB: SUPABASE & BASE DE DATOS EN LA NUBE */}
        {/* ========================================================= */}
        {activeTab === 'supabase' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white flex items-center space-x-2">
                  <Database className="w-6 h-6 text-[#F27C36]" />
                  <span>Configuración & Conexión Supabase</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Base de datos en la nube PostgreSQL para persistencia de contenidos del sitio web, productos, inventario y pedidos.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={handleTestSupabase}
                  disabled={supabaseStatus.loading}
                  className="px-4 py-2.5 rounded-xl bg-[#182F4F] hover:bg-[#000000] text-white border border-[#394B61] hover:border-[#F27C36] font-bold text-xs flex items-center space-x-2 transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#F27C36] ${supabaseStatus.loading ? 'animate-spin' : ''}`} />
                  <span>{supabaseStatus.loading ? 'Probando...' : 'Probar Conexión'}</span>
                </button>

                <button
                  onClick={handleSyncAllToSupabase}
                  disabled={syncingSupabase}
                  className="px-4 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white font-bold text-xs flex items-center space-x-2 transition shadow-md cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingSupabase ? 'animate-spin' : ''}`} />
                  <span>{syncingSupabase ? 'Sincronizando...' : 'Sincronizar a Supabase Ahora'}</span>
                </button>
              </div>
            </div>

            {syncNotice && (
              <div className="p-4 rounded-2xl bg-[#000000] border border-[#F27C36] text-white text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                <CheckCircle2 className="w-5 h-5 text-[#F27C36] shrink-0" />
                <span>{syncNotice}</span>
              </div>
            )}

            {/* Supabase Project Credentials Summary */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl text-white space-y-4">
              <div className="flex items-center justify-between border-b border-[#394B61] pb-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
                  Credenciales del Proyecto Supabase
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold">
                  API REST v1 Activa
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Nombre del Proyecto:</span>
                  <div className="font-mono text-white break-all">lumesa@appdesign.appdesignproyectos.com's Project</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Project ID:</span>
                  <div className="font-mono text-[#F27C36] font-bold">{SUPABASE_PROJECT_ID}</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">URL Endpoint:</span>
                  <div className="font-mono text-slate-200 break-all">{SUPABASE_URL}</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">API Publishable Key (Anon):</span>
                  <div className="font-mono text-slate-300 break-all">{SUPABASE_ANON_KEY.substring(0, 20)}...</div>
                </div>
              </div>

              {/* Status report */}
              {supabaseStatus.tested && (
                <div className={`p-4 rounded-2xl border text-xs font-semibold flex items-start space-x-2.5 ${
                  supabaseStatus.success 
                    ? 'bg-emerald-950/80 border-emerald-600 text-emerald-200'
                    : 'bg-amber-950/80 border-amber-600 text-amber-200'
                }`}>
                  {supabaseStatus.success ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p>{supabaseStatus.message}</p>
                    {!supabaseStatus.success && (
                      <p className="mt-1 text-[11px] text-amber-300">
                        Paso necesario: copia el código SQL de abajo y pégalo en el editor SQL de tu panel Supabase para crear las tablas con 1 clic.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* SQL Script Viewer and One-Click Copy */}
            <div className="p-6 rounded-3xl bg-[#182F4F] border border-[#394B61] shadow-xl text-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#394B61] pb-3 gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <Code2 className="w-5 h-5 text-[#F27C36]" />
                    <span>Script SQL Oficial para Supabase (Creación de Tablas & RLS)</span>
                  </h3>
                  <span className="text-xs text-slate-300">
                    Copia y ejecuta este script en el Editor SQL de Supabase para inicializar las tablas public.site_content, public.products, public.orders y public.contact_leads.
                  </span>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={handleCopySQL}
                    className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center space-x-1.5 transition cursor-pointer ${
                      copiedSQL 
                        ? 'bg-emerald-600 text-white' 
                        : 'bg-[#F27C36] hover:bg-[#d96624] text-white shadow-md'
                    }`}
                  >
                    {copiedSQL ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedSQL ? '¡Copiado al Portapapeles!' : 'Copiar Código SQL'}</span>
                  </button>

                  <a
                    href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/sql/new`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-[#000000] hover:bg-[#394B61] text-white border border-[#394B61] font-bold text-xs flex items-center space-x-1.5 transition"
                  >
                    <span>Abrir Supabase SQL Editor</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#F27C36]" />
                  </a>
                </div>
              </div>

              {/* Instructions steps */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="w-5 h-5 rounded-full bg-[#F27C36] text-white font-bold text-[10px] inline-flex items-center justify-center mr-1.5">1</span>
                  <span className="font-bold">Copia el SQL:</span> Presiona el botón naranja "Copiar Código SQL".
                </div>
                <div className="p-3 rounded-xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="w-5 h-5 rounded-full bg-[#F27C36] text-white font-bold text-[10px] inline-flex items-center justify-center mr-1.5">2</span>
                  <span className="font-bold">Ve al SQL Editor:</span> Abre tu panel en Supabase en la sección SQL Editor.
                </div>
                <div className="p-3 rounded-xl bg-[#000000]/60 border border-[#394B61]">
                  <span className="w-5 h-5 rounded-full bg-[#F27C36] text-white font-bold text-[10px] inline-flex items-center justify-center mr-1.5">3</span>
                  <span className="font-bold">Haz clic en Run:</span> Pega el código y presiona "Run" para crear las 3 tablas y políticas.
                </div>
              </div>

              {/* Code Pre Block */}
              <div className="relative">
                <pre className="p-4 rounded-2xl bg-[#000000] border border-[#394B61] text-emerald-400 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-96 select-all">
                  {LUMESA_SUPABASE_SQL}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4B: CLIENTES REGISTRADOS (PORTAL DE CLIENTES) */}
        {/* ========================================================= */}
        {activeTab === 'clientes' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
                  <Users className="w-6 h-6 text-[#F27C36]" />
                  <span>Clientes Registrados</span>
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                  Directorio de cuentas de clientes del portal «Mi Cuenta LUMESA», datos fiscales y volumen de compras.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchRegisteredCustomers}
                disabled={loadingCustomers}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#182F4F] hover:bg-[#1e3a5f] border border-[#394B61] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${loadingCustomers ? 'animate-spin' : ''}`} />
                <span>{loadingCustomers ? 'Actualizando...' : 'Actualizar Lista'}</span>
              </button>
            </div>

            {/* KPIs */}
            {(() => {
              const totalCustomers = registeredCustomers.length;
              const activeBuyers = registeredCustomers.filter((c) => c.ordersCount > 0).length;
              const totalRevenue = registeredCustomers.reduce((acc, c) => acc + (c.totalSpent || 0), 0);
              const q = customerSearch.trim().toLowerCase();
              const filtered = registeredCustomers.filter((c) => {
                if (!q) return true;
                return (
                  c.fullName.toLowerCase().includes(q) ||
                  c.email.toLowerCase().includes(q) ||
                  (c.phone || '').toLowerCase().includes(q) ||
                  (c.companyName || '').toLowerCase().includes(q) ||
                  (c.rfc || '').toLowerCase().includes(q) ||
                  (c.city || '').toLowerCase().includes(q)
                );
              });

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-5 rounded-2xl bg-[#111C2D] border border-[#243957]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Total Clientes Registrados
                      </p>
                      <p className="text-3xl font-black text-white mt-1.5">{totalCustomers}</p>
                    </div>
                    <div className="p-5 rounded-2xl bg-[#111C2D] border border-[#243957]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Clientes con Pedidos
                      </p>
                      <p className="text-3xl font-black text-[#F27C36] mt-1.5">{activeBuyers}</p>
                    </div>
                    <div className="p-5 rounded-2xl bg-[#111C2D] border border-[#243957]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Compras Acumuladas
                      </p>
                      <p className="text-3xl font-black text-emerald-400 mt-1.5">
                        ${totalRevenue.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>

                  {/* Buscador */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Buscar por nombre, correo, teléfono, empresa, RFC o ciudad..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0B1526] border border-[#243957] text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#F27C36]"
                    />
                  </div>

                  {customersError && (
                    <div className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs sm:text-sm flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Atención al consultar clientes</p>
                        <p className="mt-0.5 text-amber-100/90">{customersError}</p>
                      </div>
                    </div>
                  )}

                  {loadingCustomers ? (
                    <div className="p-12 rounded-3xl bg-[#111C2D] border border-[#243957] text-center space-y-3">
                      <Loader2 className="w-7 h-7 text-[#F27C36] animate-spin mx-auto" />
                      <p className="text-sm text-slate-300">Cargando clientes registrados desde Supabase...</p>
                    </div>
                  ) : filtered.length === 0 ? (
                    <div className="p-12 rounded-3xl bg-[#111C2D] border border-[#243957] text-center space-y-2">
                      <Users className="w-8 h-8 text-slate-500 mx-auto" />
                      <p className="text-sm font-bold text-white">
                        {registeredCustomers.length === 0
                          ? 'Aún no hay clientes registrados'
                          : 'No se encontraron clientes con esa búsqueda'}
                      </p>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        {registeredCustomers.length === 0
                          ? 'Cuando los compradores creen su cuenta desde «Mi Cuenta» o al iniciar un pedido, aparecerán aquí automáticamente.'
                          : 'Intenta con otro nombre, correo o RFC.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {filtered.map((cust) => {
                        const cleanPhone = cust.phone ? formatWhatsAppPhone(cust.phone) : '';
                        return (
                          <div
                            key={cust.id}
                            className="p-5 rounded-2xl bg-[#111C2D] border border-[#243957] hover:border-[#F27C36]/50 transition space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="text-base font-bold text-white truncate">
                                  {cust.fullName}
                                </h3>
                                {cust.companyName && (
                                  <p className="text-xs text-[#F27C36] font-semibold flex items-center gap-1.5 mt-0.5 truncate">
                                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{cust.companyName}</span>
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <span className="inline-block px-2.5 py-1 rounded-lg bg-[#182F4F] border border-[#394B61] text-[11px] font-bold text-white">
                                  {cust.ordersCount} {cust.ordersCount === 1 ? 'pedido' : 'pedidos'}
                                </span>
                                <p className="text-xs font-bold text-emerald-400 mt-1">
                                  ${(cust.totalSpent || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300 pt-2 border-t border-[#1E3352]">
                              <div className="flex items-center gap-2 min-w-0">
                                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">{cust.email}</span>
                              </div>
                              {cust.phone && (
                                <div className="flex items-center gap-2 min-w-0">
                                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate">{cust.phone}</span>
                                </div>
                              )}
                              {cust.rfc && (
                                <div className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="font-mono text-[11px] truncate">RFC: {cust.rfc}</span>
                                </div>
                              )}
                              {(cust.city || cust.state) && (
                                <div className="flex items-center gap-2 min-w-0">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate">
                                    {[cust.city, cust.state].filter(Boolean).join(', ')}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E3352] text-[11px] text-slate-400">
                              <span>
                                Registro:{' '}
                                {cust.createdAt
                                  ? new Date(cust.createdAt).toLocaleDateString('es-MX', {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric'
                                    })
                                  : '—'}
                              </span>
                              <div className="flex items-center gap-2">
                                <a
                                  href={`mailto:${cust.email}`}
                                  className="px-2.5 py-1 rounded-lg bg-[#0B1526] hover:bg-[#182F4F] border border-[#243957] text-slate-200 font-semibold transition"
                                >
                                  Correo
                                </a>
                                {cleanPhone && (
                                  <a
                                    href={`https://wa.me/${cleanPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-semibold transition"
                                  >
                                    WhatsApp
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: ROLES Y CONFIGURACIÓN */}
        {/* ========================================================= */}
        {activeTab === 'roles' && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h2 className="text-2xl font-black text-white">
                Roles y Permisos de Administración
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                Cambie al instante entre roles para probar permisos o delegar acceso a operadores.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Cambiar Rol Activo en Sesión:
              </h3>

              <div className="space-y-3">
                <button
                  onClick={() => onChangeRole('super_admin')}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition ${
                    currentUser.role === 'super_admin'
                      ? 'bg-neutral-900 border-blue-500 text-white shadow-md'
                      : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-700'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">Super Administrador</div>
                    <div className="text-xs text-neutral-400">Acceso integral a tienda, productos, pedidos y CMS de la web.</div>
                  </div>
                  {currentUser.role === 'super_admin' && <Check className="w-5 h-5 text-blue-500" />}
                </button>

                <button
                  onClick={() => onChangeRole('admin_tienda')}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition ${
                    currentUser.role === 'admin_tienda'
                      ? 'bg-neutral-900 border-blue-500 text-white shadow-md'
                      : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-700'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">Administrador de Tienda en Línea</div>
                    <div className="text-xs text-neutral-400">Gestión de productos, catálogo, precios e inventario, y control de pedidos.</div>
                  </div>
                  {currentUser.role === 'admin_tienda' && <Check className="w-5 h-5 text-blue-500" />}
                </button>

                <button
                  onClick={() => onChangeRole('admin_web')}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition ${
                    currentUser.role === 'admin_web'
                      ? 'bg-neutral-900 border-blue-500 text-white shadow-md'
                      : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-700'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">Administrador Web (CMS de Contenidos)</div>
                    <div className="text-xs text-neutral-400">Modificación del slider, textos institucionales y datos de contacto.</div>
                  </div>
                  {currentUser.role === 'admin_web' && <Check className="w-5 h-5 text-blue-500" />}
                </button>
              </div>
            </div>

            {/* Factory Reset */}
            <div className="p-6 rounded-3xl bg-neutral-950 border border-neutral-800 shadow-xl space-y-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Restablecer Datos de Demostración
              </h3>
              <p className="text-xs text-neutral-400">
                Si desea reiniciar todo el catálogo de productos y contenidos a los valores iniciales oficiales de Kyocera:
              </p>
              <button
                onClick={() => {
                  if (confirm('¿Restablecer todos los datos del sitio web y productos a los valores iniciales?')) {
                    onResetFactoryData();
                  }
                }}
                className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-red-950 text-neutral-300 hover:text-red-300 border border-neutral-800 hover:border-red-800 text-xs font-bold transition flex items-center space-x-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer Datos de Fábrica</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
