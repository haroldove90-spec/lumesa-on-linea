import { createClient } from '@supabase/supabase-js';
import { SiteContent, Product, OrderDetails, OrderStatus, ContactLead, ContactLeadStatus } from '../types';
import { normalizeDatasheetUrl, normalizeSupabaseStorageUrl, resolveProductDatasheetUrl } from '../utils/productHelpers';

export const SUPABASE_URL = 'https://mzxmiwvesflacxxerlxl.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_pvTWBDSQh30B6D-yBxUlnQ_RBEymjgM';
export const SUPABASE_PROJECT_ID = 'mzxmiwvesflacxxerlxl';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  }
});

// Test connection across all 4 required tables
export async function testSupabaseConnection(): Promise<{ success: boolean; message: string; tables: string[] }> {
  const requiredTables = ['site_content', 'products', 'orders', 'contact_leads'];
  try {
    const checks = await Promise.all(
      requiredTables.map(async (table) => {
        const { error } = await supabase.from(table).select('id').limit(1);
        return { table, error };
      })
    );

    const activeTables = checks.filter((c) => !c.error).map((c) => c.table);
    const missingTables = checks
      .filter((c) => c.error && (c.error.code === '42P01' || c.error.message.includes('does not exist')))
      .map((c) => c.table);
    const otherError = checks.find(
      (c) => c.error && !(c.error.code === '42P01' || c.error.message.includes('does not exist'))
    );

    if (missingTables.length > 0) {
      return {
        success: false,
        message: `Conexión a Supabase exitosa, pero faltan tablas (${missingTables.join(', ')}). Ejecuta el script SQL actualizado en Supabase.`,
        tables: activeTables
      };
    }

    if (otherError?.error) {
      return {
        success: false,
        message: `Error de Supabase en ${otherError.table}: ${otherError.error.message} (Código ${otherError.error.code})`,
        tables: activeTables
      };
    }

    return {
      success: true,
      message: `Conexión a Supabase establecida correctamente. Las 4 tablas (${activeTables.join(', ')}) están activas.`,
      tables: activeTables
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: `No se pudo conectar a Supabase: ${errorMsg}`,
      tables: []
    };
  }
}

// ==========================================
// SITE CONTENT API
// ==========================================
export async function fetchSiteContentFromSupabase(): Promise<SiteContent | null> {
  try {
    const { data, error } = await supabase
      .from('site_content')
      .select('content')
      .eq('id', 'lumesa_main')
      .single();

    if (error) {
      console.warn('Supabase site_content fetch error (using local fallback):', error.message);
      return null;
    }

    if (data && data.content) {
      return data.content as SiteContent;
    }
    return null;
  } catch (err) {
    console.warn('Supabase site_content network error:', err);
    return null;
  }
}

export async function saveSiteContentToSupabase(content: SiteContent): Promise<boolean> {
  try {
    const normalizedSlides = Array.isArray(content.slides)
      ? content.slides.map((slide) => ({
          ...slide,
          imageUrl: normalizeSupabaseStorageUrl(slide.imageUrl)
        }))
      : content.slides;

    const contentWithCleanUrls: SiteContent = {
      ...content,
      slides: normalizedSlides
    };

    // Defense-in-depth: never store private Mercado Pago access tokens in public site_content
    const sanitizedContent: SiteContent = contentWithCleanUrls.paymentConfig?.mercadoPago
      ? {
          ...contentWithCleanUrls,
          paymentConfig: {
            ...contentWithCleanUrls.paymentConfig,
            mercadoPago: {
              ...contentWithCleanUrls.paymentConfig.mercadoPago,
              accessToken: ''
            }
          }
        }
      : contentWithCleanUrls;

    const { error } = await supabase
      .from('site_content')
      .upsert({
        id: 'lumesa_main',
        content: sanitizedContent,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });

    if (error) {
      console.error('Supabase saveSiteContent error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase saveSiteContent exception:', err);
    return false;
  }
}

// ==========================================
// PRODUCTS API
// ==========================================
export const SUPABASE_PRODUCT_IMAGES_BUCKET = 'product-images';

export async function fetchProductsFromSupabase(): Promise<Product[] | null> {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase products fetch error:', error.message);
      return null;
    }

    if (Array.isArray(data)) {
      return data.map((item: any) => {
        const parsedSpecs = typeof item.specs === 'string' ? JSON.parse(item.specs) : (item.specs || {});
        const price = Number(item.price || 0);
        const rentalPriceMonthly = item.rental_price_monthly ? Number(item.rental_price_monthly) : undefined;
        const specListing = parsedSpecs?.listingType || item.listing_type;
        const listingType =
          specListing === 'venta' || specListing === 'renta' || specListing === 'ambos'
            ? specListing
            : (rentalPriceMonthly && rentalPriceMonthly > 0 && price <= 0
                ? 'renta'
                : rentalPriceMonthly && rentalPriceMonthly > 0
                ? 'ambos'
                : 'venta');

        return {
          id: item.id,
          name: item.name,
          code: item.code,
          category: item.category,
          categoryLabel: item.category_label || item.categoryLabel || '',
          listingType,
          price,
          rentalPriceMonthly,
          badge: item.badge || undefined,
          shortDescription: item.short_description || item.shortDescription || '',
          description: item.description || '',
          image: item.image || '',
          gallery:
            Array.isArray(item.gallery) && item.gallery.length > 0
              ? item.gallery.filter(Boolean)
              : Array.isArray(parsedSpecs?.gallery)
              ? parsedSpecs.gallery.filter(Boolean)
              : [],
          specs: parsedSpecs,
          features: Array.isArray(item.features) ? item.features : [],
          active: item.active !== undefined ? Boolean(item.active) : true,
          inStock: Boolean(item.in_stock ?? item.inStock ?? true),
          stockQuantity: item.stock_quantity !== undefined && item.stock_quantity !== null ? Number(item.stock_quantity) : item.stockQuantity,
          minStockAlert: item.min_stock_alert !== undefined && item.min_stock_alert !== null ? Number(item.min_stock_alert) : item.minStockAlert,
          datasheetUrl: resolveProductDatasheetUrl({
            code: item.code,
            name: item.name,
            datasheetUrl: item.datasheet_url || item.datasheetUrl || undefined
          }),
          rating: Number(item.rating || 5.0),
          reviewsCount: Number(item.reviews_count || item.reviewsCount || 0),
          originalRef: item.original_ref || item.originalRef || undefined
        };
      });
    }
    return [];
  } catch (err) {
    console.warn('Supabase products exception:', err);
    return null;
  }
}

function mapProductToDbRow(product: Product) {
  const listingType = product.listingType || (
    product.rentalPriceMonthly && product.rentalPriceMonthly > 0 && !(product.price > 0)
      ? 'renta'
      : product.rentalPriceMonthly && product.rentalPriceMonthly > 0
      ? 'ambos'
      : 'venta'
  );
  return {
    id: product.id,
    name: product.name,
    code: product.code,
    category: product.category,
    category_label: product.categoryLabel || '',
    price: Number(product.price) || 0,
    rental_price_monthly: product.rentalPriceMonthly ? Number(product.rentalPriceMonthly) : null,
    badge: product.badge || null,
    short_description: product.shortDescription || '',
    description: product.description || '',
    image: product.image || '',
    gallery: Array.isArray(product.gallery) ? product.gallery.filter(Boolean) : [],
    specs: {
      ...(product.specs || {}),
      listingType,
      ...(Array.isArray(product.gallery) ? { gallery: product.gallery.filter(Boolean) } : {})
    },
    features: product.features || [],
    active: product.active !== false,
    in_stock: product.inStock ?? true,
    stock_quantity: product.stockQuantity ?? (product.inStock ? 5 : 0),
    min_stock_alert: product.minStockAlert ?? 2,
    datasheet_url: normalizeDatasheetUrl(product.datasheetUrl) || null,
    rating: product.rating ?? 5.0,
    reviews_count: product.reviewsCount ?? 0,
    original_ref: product.originalRef || null,
    updated_at: new Date().toISOString()
  };
}

export async function saveProductToSupabase(product: Product): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('products')
      .upsert(mapProductToDbRow(product), { onConflict: 'id' });

    if (error) {
      console.error('Supabase saveProduct error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase saveProduct exception:', err);
    return false;
  }
}

export async function saveProductsBatchToSupabase(
  productsList: Product[]
): Promise<{ success: boolean; count: number; error?: string }> {
  if (!productsList.length) return { success: true, count: 0 };
  try {
    // Deduplicate by id so PostgreSQL ON CONFLICT DO UPDATE never fails on duplicate IDs
    const uniqueById = new Map<string, Product>();
    for (const p of productsList) {
      uniqueById.set(p.id, p);
    }
    const dedupedList = Array.from(uniqueById.values());

    const chunkSize = 50;
    let totalSaved = 0;
    for (let i = 0; i < dedupedList.length; i += chunkSize) {
      const chunk = dedupedList.slice(i, i + chunkSize).map(mapProductToDbRow);
      const { error } = await supabase
        .from('products')
        .upsert(chunk, { onConflict: 'id' });

      if (error) {
        return { success: false, count: totalSaved, error: error.message };
      }
      totalSaved += chunk.length;
    }
    return { success: true, count: totalSaved };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, count: 0, error: msg };
  }
}

export async function deleteProductFromSupabase(productId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId);

    if (error) {
      console.error('Supabase deleteProduct error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase deleteProduct exception:', err);
    return false;
  }
}

export async function deleteAllProductsFromSupabase(): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .neq('id', '');

    if (error) {
      console.error('Supabase deleteAllProducts error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase deleteAllProducts exception:', err);
    return false;
  }
}

export async function uploadProductImageToSupabase(
  file: File,
  skuOrCode?: string
): Promise<{ url?: string; error?: string }> {
  try {
    if (!file.type.startsWith('image/')) {
      return { error: 'Por favor selecciona un archivo de imagen válido (PNG, JPG, WEBP).' };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { error: 'La imagen supera el límite de 5 MB. Comprímela antes de subirla.' };
    }

    const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const cleanSku = (skuOrCode || 'producto')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'producto';
    const filePath = `productos/${cleanSku}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_PRODUCT_IMAGES_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type
      });

    if (uploadError) {
      if (uploadError.message.toLowerCase().includes('bucket') || uploadError.message.toLowerCase().includes('not found')) {
        return {
          error: `El bucket "${SUPABASE_PRODUCT_IMAGES_BUCKET}" aún no existe en Supabase Storage. Ejecuta el Script SQL actualizado en tu panel Supabase.`
        };
      }
      return { error: `Error al subir imagen a Supabase: ${uploadError.message}` };
    }

    const { data } = supabase.storage
      .from(SUPABASE_PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    if (!data?.publicUrl) {
      return { error: 'Se subió el archivo pero no se pudo obtener la URL pública.' };
    }

    return { url: data.publicUrl };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { error: `Error inesperado al subir imagen: ${msg}` };
  }
}

export async function uploadSliderImageToSupabase(
  file: File,
  slideIndex = 1
): Promise<{ url?: string; error?: string }> {
  try {
    if (!file.type.startsWith('image/')) {
      return { error: 'Por favor selecciona un archivo de imagen válido (PNG, JPG, WEBP).' };
    }
    if (file.size > 8 * 1024 * 1024) {
      return { error: 'La imagen supera el límite de 8 MB. Comprímela antes de subirla.' };
    }

    const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const filePath = `slider/slide-${slideIndex}-${Date.now()}.${ext}`;

    // Upload to product-images bucket (guaranteed public & writable via configured RLS policies)
    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_PRODUCT_IMAGES_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type
      });

    if (uploadError) {
      return { error: `Error al subir imagen del slider: ${uploadError.message}` };
    }

    const { data } = supabase.storage
      .from(SUPABASE_PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    if (!data?.publicUrl) {
      return { error: 'Se subió la imagen pero no se pudo generar la URL pública.' };
    }

    return { url: data.publicUrl };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { error: `Error inesperado al subir imagen del slider: ${msg}` };
  }
}

export const SUPABASE_BRAND_ASSETS_BUCKET = 'brand-assets';

const ALLOWED_LOGO_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml'
]);

export async function uploadBrandLogoToSupabase(
  file: File
): Promise<{ url?: string; error?: string; bucketUsed?: string }> {
  try {
    const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
    const isValidType =
      ALLOWED_LOGO_MIME_TYPES.has(file.type) ||
      ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext);

    if (!isValidType) {
      return {
        error: 'Formato no compatible. Sube tu logotipo en formato PNG, SVG, JPG o WEBP.'
      };
    }

    if (file.size > 5 * 1024 * 1024) {
      return {
        error: 'El archivo del logotipo supera el límite de 5 MB. Comprímelo antes de subirlo.'
      };
    }

    const safeExt = ext || (file.type === 'image/svg+xml' ? 'svg' : 'png');
    const contentType =
      file.type || (safeExt === 'svg' ? 'image/svg+xml' : `image/${safeExt === 'jpg' ? 'jpeg' : safeExt}`);
    const filePath = `logo/lumesa-logo-${Date.now()}.${safeExt}`;

    // Primary attempt: dedicated brand-assets bucket
    const primaryUpload = await supabase.storage
      .from(SUPABASE_BRAND_ASSETS_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType
      });

    if (!primaryUpload.error) {
      const { data } = supabase.storage
        .from(SUPABASE_BRAND_ASSETS_BUCKET)
        .getPublicUrl(filePath);
      if (data?.publicUrl) {
        return { url: data.publicUrl, bucketUsed: SUPABASE_BRAND_ASSETS_BUCKET };
      }
    }

    // Automatic fallback to product-images/brand/ if brand-assets bucket hasn't been created yet
    const fallbackPath = `brand/lumesa-logo-${Date.now()}.${safeExt}`;
    const fallbackUpload = await supabase.storage
      .from(SUPABASE_PRODUCT_IMAGES_BUCKET)
      .upload(fallbackPath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType
      });

    if (fallbackUpload.error) {
      return {
        error: `No se pudo subir el logotipo a Supabase Storage: ${primaryUpload.error?.message || fallbackUpload.error.message}`
      };
    }

    const { data: fallbackData } = supabase.storage
      .from(SUPABASE_PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(fallbackPath);

    if (!fallbackData?.publicUrl) {
      return { error: 'Se subió el logotipo pero no se pudo generar la URL pública.' };
    }

    return { url: fallbackData.publicUrl, bucketUsed: SUPABASE_PRODUCT_IMAGES_BUCKET };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { error: `Error inesperado al subir el logotipo: ${msg}` };
  }
}

// ==========================================
// ORDERS API
// ==========================================
export async function fetchOrdersFromSupabase(): Promise<OrderDetails[] | null> {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase orders fetch error:', error.message);
      return null;
    }

    if (Array.isArray(data)) {
      return data.map((item: any) => ({
        orderId: item.order_id || item.orderId || item.id,
        customerId: item.customer_id || item.customerId || undefined,
        customerName: item.customer_name || item.customerName,
        companyName: item.company_name || item.companyName,
        rfc: item.rfc,
        cfdiUse: item.cfdi_use || item.cfdiUse,
        taxRegime: item.tax_regime || item.taxRegime,
        email: item.email,
        phone: item.phone,
        address: item.address,
        city: item.city,
        state: item.state,
        postalCode: item.postal_code || item.postalCode,
        paymentMethod: item.payment_method || item.paymentMethod,
        items: typeof item.items === 'string' ? JSON.parse(item.items) : (item.items || []),
        subtotal: Number(item.subtotal),
        tax: Number(item.tax),
        shipping: Number(item.shipping || 0),
        discountCoupon: item.discount_coupon || item.discountCoupon,
        discountAmount: item.discount_amount ? Number(item.discount_amount) : item.discountAmount,
        total: Number(item.total),
        date: item.date || new Date(item.created_at).toLocaleString(),
        status: item.status as OrderStatus,
        trackingNumber: item.tracking_number || item.trackingNumber,
        invoiceStatus: item.invoice_status || item.invoiceStatus || 'pendiente',
        invoicePdfUrl: item.invoice_pdf_url || item.invoicePdfUrl,
        invoiceXmlUrl: item.invoice_xml_url || item.invoiceXmlUrl,
        cfdiUuid: item.cfdi_uuid || item.cfdiUuid || undefined,
        invoicePacId: item.invoice_pac_id || item.invoicePacId || undefined,
        billingEmail: item.billing_email || item.billingEmail || undefined,
        billingPostalCode: item.billing_postal_code || item.billingPostalCode || undefined,
        invoiceSentAt: item.invoice_sent_at || item.invoiceSentAt || undefined,
        internalNotes: item.internal_notes || item.internalNotes,
        notes: item.notes,
        mpPreferenceId: item.mp_preference_id || item.mpPreferenceId || undefined,
        mpPaymentId: item.mp_payment_id || item.mpPaymentId || undefined,
        mpStatus: item.mp_status || item.mpStatus || undefined
      }));
    }
    return [];
  } catch (err) {
    console.warn('Supabase orders exception:', err);
    return null;
  }
}

export async function saveOrderToSupabase(order: OrderDetails): Promise<boolean> {
  try {
    const baseRow = {
      order_id: order.orderId,
      customer_name: order.customerName,
      company_name: order.companyName,
      rfc: order.rfc,
      cfdi_use: order.cfdiUse || null,
      tax_regime: order.taxRegime || null,
      email: order.email,
      phone: order.phone,
      address: order.address,
      city: order.city,
      state: order.state,
      postal_code: order.postalCode,
      payment_method: order.paymentMethod,
      items: order.items,
      subtotal: order.subtotal,
      tax: order.tax,
      shipping: order.shipping,
      discount_coupon: order.discountCoupon || null,
      discount_amount: order.discountAmount || 0,
      total: order.total,
      date: order.date,
      status: order.status,
      tracking_number: order.trackingNumber || null,
      invoice_status: order.invoiceStatus || 'pendiente',
      invoice_pdf_url: order.invoicePdfUrl || null,
      invoice_xml_url: order.invoiceXmlUrl || null,
      internal_notes: order.internalNotes || null,
      notes: order.notes || null,
      created_at: new Date().toISOString()
    };

    const fullRow = {
      ...baseRow,
      customer_id: order.customerId || null,
      mp_preference_id: order.mpPreferenceId || null,
      mp_payment_id: order.mpPaymentId || null,
      mp_status: order.mpStatus || null,
      cfdi_uuid: order.cfdiUuid || null,
      invoice_pac_id: order.invoicePacId || null,
      billing_email: order.billingEmail || null,
      billing_postal_code: order.billingPostalCode || null,
      invoice_sent_at: order.invoiceSentAt || null
    };

    const { error } = await supabase
      .from('orders')
      .upsert(fullRow, { onConflict: 'order_id' });

    if (error) {
      // Graceful fallback if optional mp_* columns have not yet been migrated in Supabase
      if (error.message.toLowerCase().includes('mp_') || error.message.toLowerCase().includes('column')) {
        const retry = await supabase.from('orders').upsert(baseRow, { onConflict: 'order_id' });
        if (!retry.error) return true;
      }
      console.error('Supabase saveOrder error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase saveOrder exception:', err);
    return false;
  }
}

export async function updateOrderStatusInSupabase(
  orderId: string, 
  status: OrderStatus, 
  trackingNumber?: string,
  invoiceStatus?: 'pendiente' | 'emitida' | 'cancelada' | 'no_requerida',
  invoicePdfUrl?: string,
  invoiceXmlUrl?: string,
  internalNotes?: string
): Promise<boolean> {
  try {
    const updatePayload: Record<string, any> = {
      status,
      updated_at: new Date().toISOString()
    };
    if (trackingNumber !== undefined) updatePayload.tracking_number = trackingNumber;
    if (invoiceStatus !== undefined) updatePayload.invoice_status = invoiceStatus;
    if (invoicePdfUrl !== undefined) updatePayload.invoice_pdf_url = invoicePdfUrl;
    if (invoiceXmlUrl !== undefined) updatePayload.invoice_xml_url = invoiceXmlUrl;
    if (internalNotes !== undefined) updatePayload.internal_notes = internalNotes;

    const { error } = await supabase
      .from('orders')
      .update(updatePayload)
      .eq('order_id', orderId);

    if (error) {
      console.error('Supabase updateOrderStatus error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase updateOrderStatus exception:', err);
    return false;
  }
}

// ==========================================
// CONTACT LEADS API (Formulario de Contacto)
// ==========================================
export async function fetchContactLeadsFromSupabase(): Promise<ContactLead[] | null> {
  try {
    const { data, error } = await supabase
      .from('contact_leads')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase contact_leads fetch error:', error.message);
      return null;
    }

    if (Array.isArray(data)) {
      return data.map((item: any) => ({
        id: item.id,
        name: item.name || '',
        company: item.company || '',
        email: item.email || '',
        phone: item.phone || '',
        interest: item.interest || 'renta',
        message: item.message || '',
        status: (item.status || 'nuevo') as ContactLeadStatus,
        createdAt: item.created_at || new Date().toISOString()
      }));
    }
    return [];
  } catch (err) {
    console.warn('Supabase contact_leads exception:', err);
    return null;
  }
}

export async function saveContactLeadToSupabase(lead: ContactLead): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('contact_leads')
      .upsert(
        {
          id: lead.id,
          name: lead.name,
          company: lead.company || null,
          email: lead.email,
          phone: lead.phone,
          interest: lead.interest,
          message: lead.message || '',
          status: lead.status || 'nuevo',
          created_at: lead.createdAt || new Date().toISOString()
        },
        { onConflict: 'id' }
      );

    if (error) {
      console.warn('Supabase saveContactLead error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Supabase saveContactLead exception:', err);
    return false;
  }
}

export async function updateContactLeadStatusInSupabase(
  leadId: string,
  status: ContactLeadStatus
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('contact_leads')
      .update({ status })
      .eq('id', leadId);

    if (error) {
      console.warn('Supabase updateContactLeadStatus error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Supabase updateContactLeadStatus exception:', err);
    return false;
  }
}

