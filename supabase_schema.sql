-- ==============================================================================
-- LUMESA - SUPABASE SCHEMA & SEED DATA
-- Proyecto: lumesa@appdesign.appdesignproyectos.com's Project
-- Project ID: mzxmiwvesflacxxerlxl
-- ==============================================================================

-- 1. TABLA: site_content (Contenido autoadministrable de la web y tienda en línea)
CREATE TABLE IF NOT EXISTS public.site_content (
  id TEXT PRIMARY KEY DEFAULT 'lumesa_main',
  content JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. TABLA: products (Catálogo oficial de multifuncionales, impresoras y consumibles)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  category TEXT NOT NULL,
  category_label TEXT,
  price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  rental_price_monthly NUMERIC(12, 2),
  badge TEXT,
  short_description TEXT,
  description TEXT,
  image TEXT NOT NULL DEFAULT '',
  gallery JSONB DEFAULT '[]'::jsonb,
  specs JSONB DEFAULT '{}'::jsonb,
  features JSONB DEFAULT '[]'::jsonb,
  active BOOLEAN DEFAULT true,
  in_stock BOOLEAN DEFAULT true,
  stock_quantity INTEGER DEFAULT 5,
  min_stock_alert INTEGER DEFAULT 2,
  datasheet_url TEXT,
  rating NUMERIC(3, 2) DEFAULT 5.0,
  reviews_count INTEGER DEFAULT 0,
  original_ref TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Migraciones seguras para columnas añadidas
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_quantity INTEGER DEFAULT 5;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS min_stock_alert INTEGER DEFAULT 2;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS datasheet_url TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS gallery JSONB DEFAULT '[]'::jsonb;

-- Limpieza de productos de muestra antiguos (no afecta productos reales importados)
DELETE FROM public.products WHERE id IN (
  'kyocera-taskalfa-3554ci',
  'kyocera-taskalfa-5054ci',
  'kyocera-ecosys-m3655idn',
  'kyocera-ecosys-ma4000cix',
  'kyocera-ecosys-p3155dn',
  'kyocera-taskalfa-pro-15000c',
  'toner-kyocera-tk-8527k',
  'toner-kyocera-tk-3182',
  'poliza-anual-mantenimiento-pro'
);

-- 3. TABLA: orders (Pedidos y cotizaciones de clientes con desglose de factura CFDI 4.0)
CREATE TABLE IF NOT EXISTS public.orders (
  order_id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  company_name TEXT,
  rfc TEXT,
  cfdi_use TEXT,
  tax_regime TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  payment_method TEXT NOT NULL,
  items JSONB NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL,
  tax NUMERIC(12, 2) NOT NULL,
  shipping NUMERIC(12, 2) DEFAULT 0,
  discount_coupon TEXT,
  discount_amount NUMERIC(12, 2) DEFAULT 0,
  total NUMERIC(12, 2) NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente',
  tracking_number TEXT,
  invoice_status TEXT DEFAULT 'pendiente',
  invoice_pdf_url TEXT,
  invoice_xml_url TEXT,
  internal_notes TEXT,
  notes TEXT,
  mp_preference_id TEXT,
  mp_payment_id TEXT,
  mp_status TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Migraciones seguras para orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cfdi_use TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tax_regime TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS discount_coupon TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS invoice_status TEXT DEFAULT 'pendiente';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS invoice_pdf_url TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS invoice_xml_url TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS internal_notes TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS mp_preference_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS mp_payment_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS mp_status TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cfdi_uuid TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS invoice_pac_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS billing_email TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS billing_postal_code TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS invoice_sent_at TIMESTAMP WITH TIME ZONE;

-- 4. TABLA: contact_leads (Solicitudes del formulario de Contacto y cotizaciones)
CREATE TABLE IF NOT EXISTS public.contact_leads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  interest TEXT NOT NULL DEFAULT 'Cotización de renta',
  message TEXT,
  status TEXT NOT NULL DEFAULT 'nuevo',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Migración segura para contact_leads (permite guardar cualquier motivo editable desde el CMS)
ALTER TABLE public.contact_leads ALTER COLUMN interest SET DEFAULT 'Cotización de renta';

-- ==============================================================================
-- POLÍTICAS DE ACCESO (ROW LEVEL SECURITY - RLS)
-- Permitir lectura y escritura con la clave pública de Supabase
-- ==============================================================================

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_leads ENABLE ROW LEVEL SECURITY;

-- Políticas para site_content
DROP POLICY IF EXISTS "Permitir lectura publica de contenidos" ON public.site_content;
CREATE POLICY "Permitir lectura publica de contenidos" 
  ON public.site_content FOR SELECT USING (true);

DROP POLICY IF EXISTS "Permitir edicion de contenidos" ON public.site_content;
CREATE POLICY "Permitir edicion de contenidos" 
  ON public.site_content FOR ALL USING (true) WITH CHECK (true);

-- Políticas para products
DROP POLICY IF EXISTS "Permitir lectura publica de productos" ON public.products;
CREATE POLICY "Permitir lectura publica de productos" 
  ON public.products FOR SELECT USING (true);

DROP POLICY IF EXISTS "Permitir gestion de productos" ON public.products;
CREATE POLICY "Permitir gestion de productos" 
  ON public.products FOR ALL USING (true) WITH CHECK (true);

-- Políticas para orders
DROP POLICY IF EXISTS "Permitir lectura de pedidos" ON public.orders;
CREATE POLICY "Permitir lectura de pedidos" 
  ON public.orders FOR SELECT USING (true);

DROP POLICY IF EXISTS "Permitir creacion y actualizacion de pedidos" ON public.orders;
CREATE POLICY "Permitir creacion y actualizacion de pedidos" 
  ON public.orders FOR ALL USING (true) WITH CHECK (true);

-- Políticas para contact_leads
DROP POLICY IF EXISTS "Permitir lectura de solicitudes de contacto" ON public.contact_leads;
CREATE POLICY "Permitir lectura de solicitudes de contacto"
  ON public.contact_leads FOR SELECT USING (true);

DROP POLICY IF EXISTS "Permitir creacion y gestion de solicitudes de contacto" ON public.contact_leads;
CREATE POLICY "Permitir creacion y gestion de solicitudes de contacto"
  ON public.contact_leads FOR ALL USING (true) WITH CHECK (true);

-- ==============================================================================
-- 5. TABLA: admin_users (Credenciales administrativas con contraseñas cifradas)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.admin_users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin', 'admin_tienda', 'admin_web')),
  role_label TEXT NOT NULL DEFAULT 'Super Administrador',
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_users FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.verify_admin_login(
  p_identifier TEXT,
  p_password TEXT
)
RETURNS TABLE (
  id TEXT,
  username TEXT,
  email TEXT,
  full_name TEXT,
  role TEXT,
  role_label TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.id,
    u.username,
    u.email,
    u.full_name,
    u.role,
    u.role_label
  FROM public.admin_users u
  WHERE u.active = true
    AND (
      lower(u.username) = lower(trim(p_identifier))
      OR lower(COALESCE(u.email, '')) = lower(trim(p_identifier))
    )
    AND u.password_hash = extensions.crypt(p_password, u.password_hash)
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin_login(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_admin_login(TEXT, TEXT) TO anon, authenticated;

-- ==============================================================================
-- 6. STORAGE BUCKET: product-images (Subida directa de imágenes de productos)
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Lectura publica de imagenes de productos" ON storage.objects;
CREATE POLICY "Lectura publica de imagenes de productos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Subida y gestion de imagenes de productos" ON storage.objects;
CREATE POLICY "Subida y gestion de imagenes de productos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'product-images')
  WITH CHECK (bucket_id = 'product-images');

-- ==============================================================================
-- 5. STORAGE BUCKET: fichas tecnicas (Fichas técnicas oficiales en PDF)
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('fichas tecnicas', 'fichas tecnicas', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Lectura publica de fichas tecnicas" ON storage.objects;
CREATE POLICY "Lectura publica de fichas tecnicas"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'fichas tecnicas');

DROP POLICY IF EXISTS "Subida y gestion de fichas tecnicas" ON storage.objects;
CREATE POLICY "Subida y gestion de fichas tecnicas"
  ON storage.objects FOR ALL
  USING (bucket_id = 'fichas tecnicas')
  WITH CHECK (bucket_id = 'fichas tecnicas');

-- ==============================================================================
-- DATOS INICIALES: SEED DE CONTENIDO WEB OFICIAL LUMESA (SIN PRODUCTOS DE MUESTRA)
-- ==============================================================================

INSERT INTO public.site_content (id, content)
VALUES (
  'lumesa_main',
  '{
    "slides": [
      {
        "id": 1,
        "tag": "Presentación / Marca y Experiencia",
        "title": "Innovación y Tecnología Kyocera en México",
        "subtitle": "Respaldando el éxito y la productividad de tu empresa con soluciones documentales de vanguardia.",
        "ctaPrimaryText": "Explorar Soluciones",
        "ctaPrimaryAction": "hardware",
        "ctaSecondaryText": "Ir a Tienda en Línea",
        "ctaSecondaryAction": "tienda",
        "badgeText": "Distribuidor Oficial Autorizado",
        "imageUrl": "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1920&q=80",
        "features": [
          "Centro de distribución oficial de Kyocera Japón",
          "Sede en San Luis Potosí y cobertura en todo México",
          "+2,000 clientes corporativos satisfechos"
        ]
      },
      {
        "id": 2,
        "tag": "Hardware y Equipos Kyocera",
        "title": "Equipos de Impresión de Alto Rendimiento",
        "subtitle": "Venta de multifuncionales A3 y A4, tecnología ECOSYS y TASKalfa. Optimiza tu espacio de trabajo con tecnología eficiente y confiable.",
        "ctaPrimaryText": "Ver Catálogo de Equipos",
        "ctaPrimaryAction": "hardware",
        "ctaSecondaryText": "Calculadora de Renta",
        "ctaSecondaryAction": "contacto",
        "badgeText": "Tecnología ECOSYS y TASKalfa",
        "imageUrl": "https://images.unsplash.com/photo-1542744094-3a31f272c490?auto=format&fit=crop&w=1920&q=80",
        "features": [
          "Multifuncionales A3 (hasta 11\" x 17\") y A4 compactos",
          "Renta 100% deducible de impuestos",
          "Mantenimiento y tóner original incluidos"
        ]
      },
      {
        "id": 3,
        "tag": "Software y Productividad Documental",
        "title": "Gestión Inteligente y Control de Costos MyQ",
        "subtitle": "Automatiza flujos de trabajo, reduce costos de impresión y protege la información confidencial de tu empresa.",
        "ctaPrimaryText": "Explorar Software Kyocera",
        "ctaPrimaryAction": "software",
        "ctaSecondaryText": "Contactar Asesor",
        "ctaSecondaryAction": "contacto",
        "badgeText": "Soluciones de Gestión Digital",
        "imageUrl": "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1920&q=80",
        "features": [
          "Monitoreo centralizado con Kyocera Fleet Services",
          "Seguridad documental y auditoría de impresiones",
          "Integración fluida con sistemas ERP y servidores"
        ]
      }
    ],
    "showTrustMetrics": false,
    "visibility": {
      "showTrustMetrics": false,
      "showQuickPortals": true,
      "showQueHacemos": true,
      "showSobreNosotros": true,
      "showAboutStats": false,
      "showSlideImages": true,
      "showCoverageMap": true,
      "showSoftwareHighlights": false,
      "showSoftwareSection": false
    },
    "trustMetrics": [
      {
        "value": "",
        "label": "Renta a tu medida",
        "description": "pago mensual según cuánto imprimes"
      },
      {
        "value": "",
        "label": "Venta de equipos",
        "description": "multifuncionales e impresoras para cada tamaño de oficina"
      },
      {
        "value": "",
        "label": "Servicio técnico",
        "description": "mantenimiento y soporte para tu equipo"
      },
      {
        "value": "",
        "label": "Asesoría personalizada",
        "description": "te ayudamos a elegir entre blanco y negro, color, carta o doble carta"
      }
    ],
    "about": {
      "badgeText": "",
      "headline": "Somos LUMESA",
      "subheadline": "Una empresa potosina dedicada a la comercialización de equipos de impresión para el sector empresarial.",
      "queHacemosTitle": "Qué hacemos",
      "queHacemosText": "Ofrecemos opciones de renta y venta de impresoras y equipos multifuncionales. Te orientamos para identificar el equipo que mejor se adapte a tus necesidades.",
      "queHacemosModalities": [
        {
          "id": "renta-equipos",
          "icon": "renta",
          "title": "Renta de equipos",
          "description": "Una alternativa para empresas que buscan una modalidad flexible para contar con equipos de impresión."
        },
        {
          "id": "venta-equipos",
          "icon": "venta",
          "title": "Venta de equipos",
          "description": "Una opción para empresas que buscan adquirir equipos de impresión para sus operaciones."
        }
      ],
      "queHacemosBullets": [],
      "queHacemosChips": [],
      "comoTrabajamosTitle": "Cómo trabajamos",
      "comoTrabajamosText": "En LUMESA buscamos mantener una comunicación cercana y directa con nuestros clientes.",
      "sobreNosotrosTitle": "Cómo trabajamos",
      "sobreNosotrosText1": "En LUMESA buscamos mantener una comunicación cercana y directa con nuestros clientes.",
      "sobreNosotrosText2": "",
      "clientsCount": "",
      "experienceYears": "",
      "pillars": [
        {
          "id": "atencion-directa",
          "icon": "MessageCircleMore",
          "title": "Atención directa",
          "description": "Hablas con nosotros, no con un conmutador."
        },
        {
          "id": "equipos-confiables",
          "icon": "Printer",
          "title": "Equipos confiables",
          "description": "Multifuncionales e impresoras láser diseñados para el trabajo diario de oficina."
        },
        {
          "id": "cotizacion-medida",
          "icon": "FileText",
          "title": "Cotización a tu medida",
          "description": "Te orientamos para elegir el equipo de acuerdo con tu volumen y necesidades de impresión."
        }
      ]
    },
    "coverage": {
      "tag": "COBERTURA",
      "title": "¿Tu empresa está fuera de San Luis Potosí?",
      "text": "Escríbenos y con gusto revisamos las opciones de servicio para tu zona.",
      "ctaText": ""
    },
    "hardwareSection": {
      "tag": "Catálogo Oficial: Renta / Venta de Multifuncionales",
      "title": "Equipos Kyocera en Renta y Venta Directa",
      "subtitle": "Adquiera su multifuncional mediante compra definitiva o arrendamiento 100% deducible con tóner original y garantía directa LUMESA.",
      "categories": [
        {
          "id": "a3",
          "name": "Multifuncionales A3",
          "subtitle": "Carta, Oficio, Doble Carta | B&N y Color",
          "description": "Tecnología ECOSYS de larga duración y línea TASKalfa para bajo a alto volumen (hasta 11\" x 17\")."
        },
        {
          "id": "a4",
          "name": "Multifuncionales A4",
          "subtitle": "Carta y Oficio | B&N y Color",
          "description": "Potencia y confiabilidad en formato compacto (hasta 8.5\" x 14\") para espacios reducidos."
        },
        {
          "id": "impresoras",
          "name": "Impresoras de Alto Rendimiento",
          "subtitle": "Carta, Oficio, Doble Carta | B&N y Color",
          "description": "Gama galardonada de productos con innovación Kyocera. Costos operativos extraordinariamente bajos."
        },
        {
          "id": "produccion",
          "name": "Impresión de Producción",
          "subtitle": "Inyección de Tinta de Hoja Suelta",
          "description": "Impresoras de inyección de tinta de alta velocidad y gran volumen para aplicaciones transaccionales y correo directo."
        }
      ]
    },
    "softwareSection": {
      "tag": "Gestión Digital & Flujos Inteligentes",
      "title": "Software: Soluciones Inteligentes para tu Negocio",
      "subtitle": "Optimice y asegure cada etapa del ciclo de vida de sus documentos. Transforme sus equipos multifuncionales Kyocera en centros neurálgicos de digitalización y ahorro corporativo.",
      "solutions": [
        {
          "id": "impresion",
          "title": "Software de Impresión",
          "tagline": "Agilice flujos de trabajo personalizados",
          "activeModule": "KYOCERA Command Center RX & KX Driver",
          "description": "Facilite y agilice sus flujos de trabajo personalizados, al tiempo que controla e incrementa la productividad de sus procesos documentales esenciales.",
          "benefits": [
            "Configuración remota de perfiles de usuario por departamento",
            "Políticas de restricción de impresión a color para reducir costos hasta 40%",
            "Balanceo de cargas automático entre multifuncionales de la misma red",
            "Impresión de códigos de barras y fuentes especiales directamente en el hardware"
          ]
        },
        {
          "id": "seguridad",
          "title": "Seguridad y Control de Costos",
          "tagline": "KYOCERA Net Manager y MyQ",
          "activeModule": "KYOCERA Net Manager y MyQ",
          "description": "Reduzca recursos, evite fugas de datos y pague solo por el color que utiliza. Libere impresiones mediante tarjeta de proximidad RFID o PIN seguro.",
          "benefits": [
            "Liberación segura Follow-Me: recoja su trabajo en cualquier equipo de la empresa",
            "Auditoría y reportes detallados por usuario, centro de costos y departamento",
            "Autenticación mediante credenciales corporativas (Active Directory / LDAP)",
            "Cifrado AES de 256 bits en disco duro y sobreescritura de datos al terminar el ciclo"
          ]
        },
        {
          "id": "movil",
          "title": "Solución Móvil y Nube",
          "tagline": "Impresión desde smartphones y conectividad cloud",
          "activeModule": "Kyocera Cloud Print & Scan",
          "description": "Aproveche la movilidad de su equipo de trabajo. Imprima y digitalice directamente desde Google Drive, Microsoft OneDrive, Dropbox y teléfonos iOS / Android.",
          "benefits": [
            "Compatibilidad nativa con Apple AirPrint, Mopria y Kyocera Mobile Print",
            "Escaneo con reconocimiento de texto (OCR) directo a la nube corporativa",
            "Sin necesidad de instalar drivers en computadoras portátiles ni tablets",
            "Cero servidores locales requeridos para entornos de trabajo híbridos o remotos"
          ]
        },
        {
          "id": "gestion",
          "title": "Gestión de Dispositivos",
          "tagline": "KYOCERA Fleet Services (KFS)",
          "activeModule": "KYOCERA Fleet Services (KFS)",
          "description": "Supervisión proactiva en tiempo real de todo su parque de impresión. Lectura automática de contadores, solicitud anticipada de tóner y diagnóstico técnico remoto.",
          "benefits": [
            "Despacho preventivo de tóner original antes de que el equipo se detenga",
            "Monitoreo 24/7 de niveles de consumibles y vida útil de piezas cerámicas",
            "Actualización remota de firmware sin interrumpir las operaciones del usuario",
            "Reducción de hasta 65% en visitas técnicas presenciales por diagnósticos en la nube"
          ]
        },
        {
          "id": "captura",
          "title": "Captura y Distribución",
          "tagline": "DMConnect y KCM",
          "activeModule": "DMConnect y KCM",
          "description": "Convierta documentos impresos en archivos digitales inteligentes y editables (Word, Excel, PDF searchable). Enrute facturas y contratos a su sistema ERP en un toque.",
          "benefits": [
            "Extracción automatizada de datos vía código de barras y zonas OCR",
            "Indexación instantánea para archivo en sistemas SAP, Oracle o carpetas compartidas",
            "Eliminación de pasos manuales de escaneo y renombrado de expedientes",
            "Cumplimiento normativo y trazabilidad legal de cada documento digitalizado"
          ]
        }
      ]
    },
    "footer": {
      "showBanner": true,
      "showBrandColumn": true,
      "showSectionsColumn": false,
      "showEquiposColumn": true,
      "showEmpresaColumn": true,
      "showCopyrightBar": true,
      "bannerTitle": "¿Necesitas un equipo de impresión para tu empresa? Solicita tu cotización.",
      "bannerSubtitle": "Te asesoramos para elegir el equipo ideal y te enviamos una cotización a la medida.",
      "bannerPhone": "(444) 812-3000",
      "bannerWhatsAppText": "Solicitar Cotización por WhatsApp",
      "bannerWhatsAppUrl": "https://wa.me/524448123000?text=Hola,%20me%20comunico%20desde%20la%20p%C3%A1gina%20de%20LUMESA%20para%20solicitar%20una%20cotizaci%C3%B3n.",
      "description": "LUMESA · Renta y venta de equipos de impresión en San Luis Potosí.",
      "address": "San Luis Potosí, S.L.P., México",
      "schedule": "Lunes a viernes de 9:00 a 18:00 h",
      "email": "contacto@lumesa.com.mx",
      "sectionsTitle": "Secciones",
      "sectionsLinks": [
        { "id": "sec-1", "label": "Inicio", "target": "inicio" },
        { "id": "sec-2", "label": "Nosotros", "target": "nosotros" },
        { "id": "sec-3", "label": "Renta / Venta", "target": "renta_venta" },
        { "id": "sec-4", "label": "Tienda en Línea", "target": "tienda" },
        { "id": "sec-5", "label": "Contacto", "target": "contacto" }
      ],
      "equiposTitle": "Equipos & Servicios",
      "equiposLinks": [
        { "id": "eq-1", "label": "Multifuncionales A3 Color", "target": "renta_venta" },
        { "id": "eq-2", "label": "Multifuncionales A4 Compactos", "target": "renta_venta" },
        { "id": "eq-3", "label": "Impresoras Láser", "target": "renta_venta" },
        { "id": "eq-4", "label": "Tóner y Consumibles", "target": "tienda" },
        { "id": "eq-5", "label": "Planes de Renta a tu Medida", "target": "renta_venta" },
        { "id": "eq-6", "label": "Servicio Técnico y Soporte", "target": "contacto" }
      ],
      "empresaTitle": "Empresa y Atención",
      "empresaLinks": [
        { "id": "em-1", "label": "Sobre Nosotros", "target": "nosotros" },
        { "id": "em-2", "label": "Cobertura en San Luis Potosí", "target": "nosotros" },
        { "id": "em-3", "label": "Contacto Directo", "target": "contacto" },
        { "id": "em-4", "label": "Tienda en Línea", "target": "tienda" },
        { "id": "em-5", "label": "Aviso de privacidad", "target": "contacto" },
        { "id": "em-6", "label": "Acceso Admin Autoadministrable →", "target": "admin" }
      ],
      "copyrightText": "© 2026 LUMESA. Todos los derechos reservados. Kyocera, ECOSYS y TASKalfa son marcas registradas de sus respectivos titulares."
    },
    "whatsappButton": {
      "label": "WhatsApp Asesor LUMESA",
      "phone": "524448123000",
      "defaultMessage": "Hola, me comunico desde la página de LUMESA para solicitar una cotización.",
      "enabled": true
    },
    "contact": {
      "tag": "",
      "title": "¿En qué podemos ayudarte?",
      "subtitle": "Escríbenos para conocer tus necesidades y recibir asesoría sobre la renta o compra de equipos de impresión.",
      "cardTitle": "",
      "cardSubtitle": "",
      "phone": "(444) 812-3000",
      "tollFree": "01 800 KYOCERA",
      "salesEmail": "ventas@lumesa.mx",
      "supportEmail": "soporte@lumesa.mx",
      "address": "Av. Venustiano Carranza #1450, Col. Tequisquiapan, San Luis Potosí, S.L.P. C.P. 78230",
      "schedule": "Lunes a Viernes de 09:00 a 18:00 hrs",
      "whatsapp": "524448123000",
      "whatsappCtaText": "Contacta a un asesor vía WhatsApp",
      "whatsappMessage": "Hola LUMESA, me gustaría recibir asesoría sobre la renta o compra de equipos de impresión.",
      "emailSectionTitle": "Envíanos un correo electrónico",
      "emailSectionSubtitle": "Completa el siguiente formulario y envíanos tu solicitud.",
      "formButtonText": "Enviar solicitud",
      "contactReasons": [
        "Cotización de renta",
        "Cotización de compra",
        "Información sobre equipos",
        "Asesoría sobre un equipo que ya tengo",
        "Otra consulta"
      ],
      "messageMaxLength": 300,
      "privacyNoticeTitle": "Aviso de Privacidad",
      "privacyNoticeContent": "En LUMESA valoramos y protegemos la privacidad de tus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).\n\nLos datos proporcionados en este formulario (nombre completo, empresa o institución, correo electrónico, teléfono/WhatsApp y detalles de tu solicitud) serán utilizados exclusivamente para atender tu consulta, elaborar cotizaciones de renta o compra de equipos de impresión y brindarte seguimiento comercial o técnico.\n\nNo compartimos ni transferimos tu información a terceros sin tu consentimiento. Puedes solicitar en cualquier momento el acceso, rectificación, cancelación u oposición (derechos ARCO) respecto a tus datos personales escribiendo a nuestros canales oficiales de atención.\n\nEste es un texto provisional del Aviso de Privacidad; el administrador de LUMESA puede actualizarlo en cualquier momento desde el Panel de Administración (CMS Contenidos Web → Contacto).",
      "successTitle": "¡Solicitud enviada!",
      "successMessage": "Gracias por escribirnos. Hemos recibido tu mensaje y pronto nos pondremos en contacto contigo.",
      "errorMessage": "No pudimos enviar tu solicitud. Inténtalo nuevamente o contáctanos por WhatsApp."
    },
    "support": {
      "annualPolicyPrice": 14500,
      "responseTime": "Menos de 24 horas",
      "modalitySchedule": "09:00 a 18:00 hrs"
    }
  }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- ACTUALIZACIÓN SEGURA (IDEMPOTENTE) DE CONTACTO Y COBERTURA EN REGISTRO EXISTENTE
-- Agrega/actualiza los campos editables de Contacto, Aviso de Privacidad y
-- Cobertura en 'lumesa_main' SIN sobrescribir slides, cupones, pagos, footer
-- ni el catálogo de productos.
-- ==============================================================================
UPDATE public.site_content
SET
  content = jsonb_set(
    jsonb_set(
      content,
      '{coverage}',
      '{
        "tag": "COBERTURA",
        "title": "¿Tu empresa está fuera de San Luis Potosí?",
        "text": "Escríbenos y con gusto revisamos las opciones de servicio para tu zona.",
        "ctaText": ""
      }'::jsonb,
      true
    ),
    '{contact}',
    COALESCE(content->'contact', '{}'::jsonb) || '{
      "tag": "",
      "title": "¿En qué podemos ayudarte?",
      "subtitle": "Escríbenos para conocer tus necesidades y recibir asesoría sobre la renta o compra de equipos de impresión.",
      "whatsappCtaText": "Contacta a un asesor vía WhatsApp",
      "whatsappMessage": "Hola LUMESA, me gustaría recibir asesoría sobre la renta o compra de equipos de impresión.",
      "emailSectionTitle": "Envíanos un correo electrónico",
      "emailSectionSubtitle": "Completa el siguiente formulario y envíanos tu solicitud.",
      "formButtonText": "Enviar solicitud",
      "contactReasons": [
        "Cotización de renta",
        "Cotización de compra",
        "Información sobre equipos",
        "Asesoría sobre un equipo que ya tengo",
        "Otra consulta"
      ],
      "messageMaxLength": 300,
      "privacyNoticeTitle": "Aviso de Privacidad",
      "privacyNoticeContent": "En LUMESA valoramos y protegemos la privacidad de tus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).\n\nLos datos proporcionados en este formulario (nombre completo, empresa o institución, correo electrónico, teléfono/WhatsApp y detalles de tu solicitud) serán utilizados exclusivamente para atender tu consulta, elaborar cotizaciones de renta o compra de equipos de impresión y brindarte seguimiento comercial o técnico.\n\nNo compartimos ni transferimos tu información a terceros sin tu consentimiento. Puedes solicitar en cualquier momento el acceso, rectificación, cancelación u oposición (derechos ARCO) respecto a tus datos personales escribiendo a nuestros canales oficiales de atención.\n\nEste es un texto provisional del Aviso de Privacidad; el administrador de LUMESA puede actualizarlo en cualquier momento desde el Panel de Administración (CMS Contenidos Web → Contacto).",
      "successTitle": "¡Solicitud enviada!",
      "successMessage": "Gracias por escribirnos. Hemos recibido tu mensaje y pronto nos pondremos en contacto contigo.",
      "errorMessage": "No pudimos enviar tu solicitud. Inténtalo nuevamente o contáctanos por WhatsApp."
    }'::jsonb,
    true
  ),
  updated_at = timezone('utc'::text, now())
WHERE id = 'lumesa_main';

-- Limpiar cualquier accessToken antiguo en site_content (el token privado vive únicamente en el servidor)
UPDATE public.site_content
SET content = jsonb_set(content, '{paymentConfig,mercadoPago,accessToken}', '""'::jsonb, false)
WHERE id = 'lumesa_main' AND content #> '{paymentConfig,mercadoPago}' IS NOT NULL;

-- Asegurar modalidad Venta y Renta en TASKalfa MZ2501ci
UPDATE public.products
SET specs = jsonb_set(COALESCE(specs, '{}'::jsonb), '{listingType}', '"ambos"'::jsonb, true),
    updated_at = timezone('utc'::text, now())
WHERE code = 'TASKALFA-MZ2501CI';

-- ==============================================================================
-- STORAGE BUCKET: brand-assets (Logotipo corporativo editable desde el CMS)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('brand-assets', 'brand-assets', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Lectura publica de activos de marca" ON storage.objects;
CREATE POLICY "Lectura publica de activos de marca"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'brand-assets');

DROP POLICY IF EXISTS "Subida y gestion de activos de marca" ON storage.objects;
CREATE POLICY "Subida y gestion de activos de marca"
  ON storage.objects FOR ALL
  USING (bucket_id = 'brand-assets')
  WITH CHECK (bucket_id = 'brand-assets');

-- ==============================================================================
-- 7. MÓDULO DE FACTURACIÓN ELECTRÓNICA CFDI 4.0 (PAC / TIMBRADO SAT)
-- ==============================================================================
-- NOTA DE SEGURIDAD: Las llaves API del PAC (FACTURAPI_API_KEY o FACTURAMA_USER/
-- FACTURAMA_PASSWORD) viven ÚNICAMENTE en las variables de entorno del servidor
-- (Vercel / Hostinger). Estas tablas guardan únicamente datos fiscales del emisor
-- e historial de CFDI timbrados y solo son accesibles desde el servidor.

CREATE TABLE IF NOT EXISTS public.billing_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  provider TEXT NOT NULL DEFAULT 'facturapi' CHECK (provider IN ('facturapi', 'facturama', 'manual')),
  mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'production')),
  emitter_rfc TEXT NOT NULL DEFAULT '',
  emitter_name TEXT NOT NULL DEFAULT 'LUMESA',
  emitter_tax_regime TEXT NOT NULL DEFAULT '601',
  emitter_postal_code TEXT NOT NULL DEFAULT '78000',
  series TEXT NOT NULL DEFAULT 'F',
  default_product_key TEXT NOT NULL DEFAULT '43212100',
  default_unit_key TEXT NOT NULL DEFAULT 'H87',
  default_unit_name TEXT NOT NULL DEFAULT 'Pieza',
  default_payment_method TEXT NOT NULL DEFAULT 'PUE' CHECK (default_payment_method IN ('PUE', 'PPD')),
  default_payment_form TEXT NOT NULL DEFAULT '03',
  auto_email_on_stamp BOOLEAN NOT NULL DEFAULT true,
  accountant_email TEXT DEFAULT '',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

INSERT INTO public.billing_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.cfdi_invoices (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'facturapi' CHECK (provider IN ('facturapi', 'facturama', 'manual')),
  mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'production')),
  pac_invoice_id TEXT NOT NULL,
  uuid TEXT NOT NULL,
  series TEXT,
  folio_number TEXT,
  status TEXT NOT NULL DEFAULT 'timbrada' CHECK (status IN ('timbrada', 'cancelada', 'error')),
  customer_rfc TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_tax_regime TEXT NOT NULL DEFAULT '601',
  customer_postal_code TEXT NOT NULL DEFAULT '78000',
  cfdi_use TEXT NOT NULL DEFAULT 'G03',
  recipient_email TEXT NOT NULL,
  payment_form TEXT NOT NULL DEFAULT '03',
  payment_method TEXT NOT NULL DEFAULT 'PUE',
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  pdf_url TEXT,
  xml_url TEXT,
  sent_to_email TEXT,
  sent_at TIMESTAMP WITH TIME ZONE,
  cancellation_motive TEXT,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  raw_response JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cfdi_invoices_order_id ON public.cfdi_invoices (order_id);
CREATE INDEX IF NOT EXISTS idx_cfdi_invoices_uuid ON public.cfdi_invoices (uuid);
CREATE INDEX IF NOT EXISTS idx_cfdi_invoices_created_at ON public.cfdi_invoices (created_at DESC);

ALTER TABLE public.billing_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cfdi_invoices ENABLE ROW LEVEL SECURITY;

-- Bloquear acceso directo desde navegador (anon/authenticated); solo el backend con SERVICE_ROLE accede
REVOKE ALL ON TABLE public.billing_config FROM anon, authenticated;
REVOKE ALL ON TABLE public.cfdi_invoices FROM anon, authenticated;

-- ==============================================================================
-- VERIFICACIÓN FINAL DE TABLAS CREADAS EN SUPABASE
-- ==============================================================================
SELECT 'site_content' AS tabla, COUNT(*) AS registros FROM public.site_content
UNION ALL
SELECT 'products' AS tabla, COUNT(*) AS registros FROM public.products
UNION ALL
SELECT 'orders' AS tabla, COUNT(*) AS registros FROM public.orders
UNION ALL
SELECT 'contact_leads' AS tabla, COUNT(*) AS registros FROM public.contact_leads
UNION ALL
SELECT 'billing_config' AS tabla, COUNT(*) AS registros FROM public.billing_config
UNION ALL
SELECT 'cfdi_invoices' AS tabla, COUNT(*) AS registros FROM public.cfdi_invoices;
