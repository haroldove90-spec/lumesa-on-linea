import { HeroSlide, Product } from '../types';

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    tag: "Renta de equipos de impresión",
    title: "¿Conoces las ventajas de rentar tus equipos de impresión?",
    highlightText: "rentar",
    subtitle: "Una alternativa para contar con equipos de impresión en tu empresa, sin realizar una inversión de compra y con mantenimiento y atención durante el periodo de renta.",
    ctaPrimaryText: "Descubre por qué rentar",
    ctaPrimaryAction: "#ventajas-renta",
    ctaSecondaryText: "Contáctanos",
    ctaSecondaryAction: "contacto",
    badgeText: "LUMESA",
    imageUrl: "https://mzxmiwvesflacxxerlxl.supabase.co/storage/v1/object/public/slider/0022eabc-23b8-4a15-9e57-b84016386ab9.jpg",
    features: []
  },
  {
    id: 2,
    tag: "Asesoría personalizada",
    title: "¿Buscas el equipo adecuado para tu empresa?",
    highlightText: "equipo adecuado",
    subtitle: "Te orientamos para identificar una opción que se adapte a tu operación, volumen de impresión y presupuesto.",
    ctaPrimaryText: "Explora nuestros equipos",
    ctaPrimaryAction: "renta_venta",
    ctaSecondaryText: "Contáctanos",
    ctaSecondaryAction: "contacto",
    badgeText: "LUMESA",
    imageUrl: "https://mzxmiwvesflacxxerlxl.supabase.co/storage/v1/object/public/slider/c732497c-2703-4506-99ef-3046a72c877a.jpg",
    features: []
  },
  {
    id: 3,
    tag: "Venta de equipos de impresión",
    title: "Adquiere tu equipo de impresión y hazlo parte de tu empresa.",
    highlightText: "parte de tu empresa.",
    subtitle: "Conoce nuestras opciones de impresoras y equipos multifuncionales para comprar y mantenerlos como parte de los recursos de tu negocio.",
    ctaPrimaryText: "Explora nuestros equipos",
    ctaPrimaryAction: "renta_venta",
    ctaSecondaryText: "Contáctanos",
    ctaSecondaryAction: "contacto",
    badgeText: "LUMESA",
    imageUrl: "https://mzxmiwvesflacxxerlxl.supabase.co/storage/v1/object/public/slider/c1ee3487-cf3b-4f84-8ae8-9dd6fea85a80.jpg",
    features: []
  }
];

export const TRUST_METRICS = [
  {
    value: "",
    label: "Renta a tu medida",
    description: "pago mensual según cuánto imprimes"
  },
  {
    value: "",
    label: "Venta de equipos",
    description: "multifuncionales e impresoras para cada tamaño de oficina"
  },
  {
    value: "",
    label: "Servicio técnico",
    description: "mantenimiento y soporte para tu equipo"
  },
  {
    value: "",
    label: "Asesoría personalizada",
    description: "te ayudamos a elegir entre blanco y negro, color, carta o doble carta"
  }
];

export const PRODUCTS: Product[] = [];

export const SOFTWARE_SOLUTIONS = [
  {
    id: "software-impresion",
    title: "Software de Impresión",
    tagline: "Agilice flujos de trabajo personalizados",
    description: "Soluciones personalizables e integradas con su MFP Kyocera. Diseñe botones de un toque para escanear directamente a carpetas contables o correos específicos.",
    icon: "Printer",
    benefits: ["Integración nativa con HyPAS", "Menús personalizados por usuario", "Reducción de pasos operativos"]
  },
  {
    id: "seguridad-costos",
    title: "Seguridad y Control de Costos",
    tagline: "KYOCERA Net Manager y MyQ",
    description: "Reduzca recursos, evite fugas de datos y pague solo por el color que utiliza. Libere impresiones mediante tarjeta de proximidad RFID o PIN seguro.",
    icon: "ShieldCheck",
    benefits: ["Asignación de cuotas por departamento", "Impresión 'Follow-Me' segura", "Auditoría completa de documentos confidenciales"]
  },
  {
    id: "solucion-movil-nube",
    title: "Solución Móvil y Nube",
    tagline: "Conectividad total en entornos BYOD",
    description: "Imprima y escanee sin problemas desde dispositivos móviles iOS, Android o equipos remotos. Conexión directa a Google Workspace y OneDrive.",
    icon: "Cloud",
    benefits: ["Soporte para Apple AirPrint y Mopria", "Escaneo directo a la nube corporativa", "Acceso remoto seguro sin VPN compleja"]
  },
  {
    id: "gestion-dispositivos",
    title: "Gestión de Dispositivos de Red",
    tagline: "Kyocera Device Manager y Fleet Services",
    description: "Minimice tiempos de inactividad con monitoreo proactivo de tóner, alertas automáticas de fallas y actualización remota de firmware.",
    icon: "Server",
    benefits: ["Lectura automática de contadores para facturación", "Despacho automatizado de consumibles", "Diagnóstico preventivo de piezas"]
  },
  {
    id: "escanear-automatizar",
    title: "Escanear, Conectar y Automatización",
    tagline: "DMConnect y automatización con KCM",
    description: "Captura avanzada con DMConnect, conectores directos a Google / Microsoft y automatización inteligente con Kyocera Capture Manager (KCM).",
    icon: "Cpu",
    benefits: ["Reconocimiento óptico OCR de texto", "Enrutamiento automático por código de barras", "Indexación directa en sistemas ERP"]
  }
];

export const RENTAL_PERKS = [
  {
    title: "100% Deducible de Impuestos",
    description: "Conserve su capital de trabajo sin descapitalización ni depreciación de activos (gasto operativo 100% deducible exento de IETU).",
    icon: "BadgePercent"
  },
  {
    title: "Mantenimiento Preventivo y Correctivo",
    description: "Todas las visitas de ingenieros certificados, ajustes mecánicos y limpiezas preventivas están completamente cubiertas en la cuota.",
    icon: "Wrench"
  },
  {
    title: "Consumibles Originales Incluidos",
    description: "Suministro oportuno de cartuchos de tóner genuinos Kyocera para el volumen pactado (únicamente pone el papel).",
    icon: "Layers"
  },
  {
    title: "Tecnología Siempre Actualizada",
    description: "Opción de renovar sus equipos por modelos de última generación al término de su contrato para mantener la vanguardia.",
    icon: "RefreshCw"
  }
];

export const SERVICE_MODALITIES = [
  {
    title: "Servicio General en Taller",
    schedule: "09:00 a 18:00 hrs",
    description: "Laboratorio especializado en San Luis Potosí equipado con instrumental de precisión y bancos de prueba para diagnósticos mayores.",
    icon: "Store"
  },
  {
    title: "Asistencia Preventiva / Correctiva en Sitio",
    schedule: "Menos de 24 horas",
    description: "Ingenieros en campo acuden directamente a sus instalaciones con stock móvil de partes críticas para resolución inmediata.",
    icon: "Truck"
  },
  {
    title: "Esquemas Semestrales Programados",
    schedule: "Cada 60 a 90 días",
    description: "Planes periódicos de revisión para empresas con volumen medio, evitando que pequeñas anomalías se conviertan en paros de línea.",
    icon: "CalendarCheck"
  }
];
