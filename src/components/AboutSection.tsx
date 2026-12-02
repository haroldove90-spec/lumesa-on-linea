import React from 'react';
import {
  RefreshCw,
  ShoppingCart,
  MessageCircleMore,
  Printer,
  FileText
} from 'lucide-react';

import { SiteContent, AppSection, ContentVisibility, AboutModalityItem, PillarItem } from '../types';
import { FormattedText } from './FormattedText';

interface AboutSectionProps {
  content?: SiteContent['about'];
  visibility?: ContentVisibility;
  onNavigate?: (section: AppSection) => void;
}

const DEFAULT_HEADLINE = 'Somos LUMESA';
const DEFAULT_SUBHEADLINE =
  'Una empresa potosina dedicada a la comercialización de equipos de impresión para el sector empresarial.';
const DEFAULT_QUE_HACEMOS_TITLE = 'Qué hacemos';
const DEFAULT_QUE_HACEMOS_TEXT =
  'Ofrecemos opciones de renta y venta de impresoras y equipos multifuncionales. Te orientamos para identificar el equipo que mejor se adapte a tus necesidades.';

const DEFAULT_MODALITIES: AboutModalityItem[] = [
  {
    id: 'renta-equipos',
    title: 'Renta de equipos',
    description:
      'Una alternativa para empresas que buscan una modalidad flexible para contar con equipos de impresión.',
    icon: 'renta'
  },
  {
    id: 'venta-equipos',
    title: 'Venta de equipos',
    description:
      'Una opción para empresas que buscan adquirir equipos de impresión para sus operaciones.',
    icon: 'venta'
  }
];

const DEFAULT_COMO_TRABAJAMOS_TITLE = 'Cómo trabajamos';
const DEFAULT_COMO_TRABAJAMOS_TEXT =
  'En LUMESA buscamos mantener una comunicación cercana y directa con nuestros clientes.';

const DEFAULT_PILLARS: PillarItem[] = [
  {
    id: 'atencion-directa',
    title: 'Atención directa',
    description: 'Hablas con nosotros, no con un conmutador.',
    icon: 'MessageCircleMore'
  },
  {
    id: 'equipos-confiables',
    title: 'Equipos confiables',
    description: 'Multifuncionales e impresoras láser diseñados para el trabajo diario de oficina.',
    icon: 'Printer'
  },
  {
    id: 'cotizacion-medida',
    title: 'Cotización a tu medida',
    description: 'Te orientamos para elegir el equipo de acuerdo con tu volumen y necesidades de impresión.',
    icon: 'FileText'
  }
];

const LEGACY_HEADLINES = ['una empresa potosina de soluciones de impresión'];
const LEGACY_SUBHEADLINES = [
  'respaldando el éxito y la productividad de tu empresa con soluciones documentales.'
];
const LEGACY_QUE_HACEMOS_PREFIX = 'En LUMESA rentamos y vendemos multifuncionales';
const LEGACY_SOBRE_NOSOTROS_PREFIX = 'LUMESA nace en San Luis Potosí';

export const AboutSection: React.FC<AboutSectionProps> = ({ content, visibility }) => {
  const rawHeadline = (content?.headline || '').trim();
  const headline =
    rawHeadline && !LEGACY_HEADLINES.includes(rawHeadline.toLowerCase())
      ? rawHeadline
      : DEFAULT_HEADLINE;

  const rawSubheadline = (content?.subheadline || '').trim();
  const subheadline =
    rawSubheadline && !LEGACY_SUBHEADLINES.includes(rawSubheadline.toLowerCase())
      ? rawSubheadline
      : DEFAULT_SUBHEADLINE;

  const rawQueHacemosTitle = (content?.queHacemosTitle || '').trim();
  const queHacemosTitle =
    rawQueHacemosTitle && rawQueHacemosTitle !== 'Qué Hacemos'
      ? rawQueHacemosTitle
      : DEFAULT_QUE_HACEMOS_TITLE;

  const rawQueHacemosText = (content?.queHacemosText || '').trim();
  const queHacemosText =
    rawQueHacemosText && !rawQueHacemosText.startsWith(LEGACY_QUE_HACEMOS_PREFIX)
      ? rawQueHacemosText
      : DEFAULT_QUE_HACEMOS_TEXT;

  const modalities: AboutModalityItem[] =
    content?.queHacemosModalities && content.queHacemosModalities.length > 0
      ? content.queHacemosModalities.slice(0, 2)
      : DEFAULT_MODALITIES;

  const rawComoTitle = (content?.comoTrabajamosTitle || content?.sobreNosotrosTitle || '').trim();
  const comoTrabajamosTitle =
    rawComoTitle && rawComoTitle.toLowerCase() !== 'sobre nosotros'
      ? rawComoTitle
      : DEFAULT_COMO_TRABAJAMOS_TITLE;

  const rawComoText = (content?.comoTrabajamosText || content?.sobreNosotrosText1 || '').trim();
  const comoTrabajamosText =
    rawComoText && !rawComoText.startsWith(LEGACY_SOBRE_NOSOTROS_PREFIX)
      ? rawComoText
      : DEFAULT_COMO_TRABAJAMOS_TEXT;

  const rawPillars = content?.pillars && content.pillars.length > 0 ? content.pillars : DEFAULT_PILLARS;
  const pillars: PillarItem[] = rawPillars.slice(0, 3).map((pillar, idx) => {
    const fallback = DEFAULT_PILLARS[idx] || DEFAULT_PILLARS[0];
    const isLegacyThird =
      idx === 2 &&
      pillar.description?.trim().toLowerCase().startsWith('te proponemos el equipo que de verdad necesitas');
    const isLegacySecond =
      idx === 1 &&
      pillar.description?.trim().toLowerCase() ===
        'multifuncionales e impresoras láser diseñados para trabajo de oficina diario.';
    return {
      ...pillar,
      title: pillar.title || fallback.title,
      description: isLegacyThird || isLegacySecond ? fallback.description : pillar.description || fallback.description,
      icon: pillar.icon || fallback.icon
    };
  });

  const showQueHacemos = visibility?.showQueHacemos !== false;
  const showComoTrabajamos = visibility?.showSobreNosotros !== false;

  const renderModalityIcon = (modality: AboutModalityItem, index: number) => {
    const iconKey = (modality.icon || '').toLowerCase();
    if (iconKey === 'venta' || iconKey === 'cart' || iconKey === 'shoppingcart' || (index === 1 && iconKey !== 'renta')) {
      return <ShoppingCart className="w-7 h-7 text-[#0B2241] stroke-[1.85] shrink-0" aria-hidden="true" />;
    }
    return <RefreshCw className="w-7 h-7 text-[#0B2241] stroke-[1.85] shrink-0" aria-hidden="true" />;
  };

  const renderPillarIcon = (pillar: PillarItem, index: number) => {
    const iconKey = (pillar.icon || '').toLowerCase();
    if (iconKey === 'printer') {
      return <Printer className="w-7 h-7 sm:w-8 sm:h-8 text-[#F27C36] stroke-[1.75] shrink-0" aria-hidden="true" />;
    }
    if (iconKey === 'filetext' || iconKey === 'file-text') {
      return <FileText className="w-7 h-7 sm:w-8 sm:h-8 text-[#F27C36] stroke-[1.75] shrink-0" aria-hidden="true" />;
    }
    if (iconKey === 'messagecirclemore' || iconKey === 'message-circle') {
      return (
        <MessageCircleMore className="w-7 h-7 sm:w-8 sm:h-8 text-[#F27C36] stroke-[1.75] shrink-0" aria-hidden="true" />
      );
    }
    // Map legacy icon keys cleanly to the uniform brand icons from the approved design
    if (index === 0) {
      return (
        <MessageCircleMore className="w-7 h-7 sm:w-8 sm:h-8 text-[#F27C36] stroke-[1.75] shrink-0" aria-hidden="true" />
      );
    }
    if (index === 1) {
      return <Printer className="w-7 h-7 sm:w-8 sm:h-8 text-[#F27C36] stroke-[1.75] shrink-0" aria-hidden="true" />;
    }
    return <FileText className="w-7 h-7 sm:w-8 sm:h-8 text-[#F27C36] stroke-[1.75] shrink-0" aria-hidden="true" />;
  };

  return (
    <section
      id="nosotros"
      className="pt-8 pb-4 sm:pt-12 sm:pb-6 bg-white text-slate-900 font-['Plus_Jakarta_Sans',sans-serif] overflow-hidden"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 1. ENCABEZADO PRINCIPAL: Somos LUMESA */}
        <div className="relative text-center max-w-2xl mx-auto pt-2 pb-8 sm:pb-10">
          {/* Acento diagonal azul muy sutil en el costado derecho (fiel a la referencia visual) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 220 140"
            className="hidden sm:block absolute -right-24 top-0 w-48 h-32 pointer-events-none select-none opacity-65"
          >
            <polygon points="70,140 145,0 220,0 145,140" fill="#E8F0F8" />
            <polygon points="145,140 220,0 220,140" fill="#DDE8F4" />
          </svg>

          <h1 className="relative z-10 text-3xl sm:text-4xl md:text-[42px] font-extrabold text-[#0B2241] tracking-tight leading-tight text-balance">
            <FormattedText text={headline} />
          </h1>
          <p className="relative z-10 mt-3 text-sm sm:text-base md:text-[17px] text-slate-600 leading-relaxed font-normal max-w-xl mx-auto text-balance">
            <FormattedText text={subheadline} />
          </p>
        </div>

        {/* 2. QUÉ HACEMOS (2 columnas en escritorio, apilado en móvil) */}
        {showQueHacemos && (
          <div className="rounded-2xl bg-[#EEF3F8] border border-slate-200/80 px-5 py-6 sm:px-9 sm:py-8 mb-5 sm:mb-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-0 items-center">
              {/* Columna izquierda: Encabezado + Texto introductorio */}
              <div className="md:col-span-5 md:pr-8 md:border-r md:border-slate-300/75">
                <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#0B2241] tracking-tight leading-tight mb-3">
                  <FormattedText text={queHacemosTitle} />
                </h2>
                <div className="text-sm sm:text-[14.5px] text-slate-700 leading-relaxed font-normal">
                  <FormattedText text={queHacemosText} />
                </div>
              </div>

              {/* Columna derecha: Renta de equipos y Venta de equipos */}
              <div className="md:col-span-7 md:pl-8 divide-y divide-slate-300/70">
                {modalities.map((modality, idx) => (
                  <div
                    key={modality.id || idx}
                    className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="pt-0.5 shrink-0">{renderModalityIcon(modality, idx)}</div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-[17px] font-extrabold text-[#F27C36] leading-snug mb-1">
                        <FormattedText text={modality.title} />
                      </h3>
                      <div className="text-xs sm:text-[13.5px] text-slate-700 leading-relaxed font-normal">
                        <FormattedText text={modality.description} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. CÓMO TRABAJAMOS (Reemplaza bloque Sobre nosotros) */}
        {showComoTrabajamos && (
          <div className="rounded-2xl bg-[#EEF3F8] border border-slate-200/80 px-5 py-6 sm:px-8 sm:py-8">
            <div className="text-center max-w-2xl mx-auto mb-5 sm:mb-6">
              <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#0B2241] tracking-tight leading-tight">
                <FormattedText text={comoTrabajamosTitle} />
              </h2>
              <p className="mt-2 text-xs sm:text-[14.5px] text-slate-700 leading-relaxed font-normal text-balance">
                <FormattedText text={comoTrabajamosText} />
              </p>
            </div>

            {/* 3 Tarjetas azul marino oscuro con iconos naranjas uniformes */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
              {pillars.map((pillar, pIdx) => (
                <div
                  key={pillar.id || pIdx}
                  className="rounded-xl bg-[#0B2241] text-white px-5 py-5 sm:px-5 sm:py-6 flex flex-row md:flex-col items-center text-left md:text-center gap-4 md:gap-2.5 shadow-sm"
                >
                  <div className="shrink-0">{renderPillarIcon(pillar, pIdx)}</div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-[15.5px] font-bold text-white leading-snug">
                      <FormattedText text={pillar.title} />
                    </h3>
                    <div className="text-xs sm:text-[12.5px] text-slate-200/90 mt-1 leading-relaxed font-normal">
                      <FormattedText text={pillar.description} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
