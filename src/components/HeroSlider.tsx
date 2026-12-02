import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppSection, HeroSlide } from '../types';
import { HERO_SLIDES } from '../data/mockData';
import { normalizeSupabaseStorageUrl } from '../utils/productHelpers';

interface HeroSliderProps {
  onNavigate: (section: AppSection) => void;
  slides?: HeroSlide[];
  showImages?: boolean;
}

const AUTOPLAY_INTERVAL_MS = 6000;
const SWIPE_THRESHOLD_PX = 45;

/**
 * Renders the slide title highlighting the configured phrase in LUMESA orange (#F47B35).
 * Falls back to the approved default phrases if highlightText is omitted.
 */
function renderHighlightedTitle(title: string, highlightText?: string): React.ReactNode {
  const cleanTitle = (title || '').trim();
  if (!cleanTitle) return null;

  const candidates = [
    (highlightText || '').trim(),
    'parte de tu empresa.',
    'parte de tu empresa',
    'equipo adecuado',
    'rentar'
  ].filter(Boolean);

  for (const phrase of candidates) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'i');
    const match = cleanTitle.match(regex);
    if (match && match.index !== undefined) {
      const before = cleanTitle.slice(0, match.index);
      const matched = cleanTitle.slice(match.index, match.index + match[0].length);
      const after = cleanTitle.slice(match.index + match[0].length);
      return (
        <>
          {before}
          <span className="text-[#F47B35]" style={{ color: '#F47B35' }}>
            {matched}
          </span>
          {after}
        </>
      );
    }
  }

  return cleanTitle;
}

export const HeroSlider: React.FC<HeroSliderProps> = ({
  onNavigate,
  slides,
  showImages = true
}) => {
  const activeSlides = slides && slides.length > 0 ? slides : HERO_SLIDES;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [timerResetKey, setTimerResetKey] = useState(0);
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const goToSlide = useCallback(
    (index: number) => {
      const normalized = ((index % activeSlides.length) + activeSlides.length) % activeSlides.length;
      setCurrentSlide(normalized);
      setTimerResetKey((k) => k + 1);
    },
    [activeSlides.length]
  );

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % activeSlides.length);
    setTimerResetKey((k) => k + 1);
  }, [activeSlides.length]);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
    setTimerResetKey((k) => k + 1);
  }, [activeSlides.length]);

  // Automatic rotation every 6 seconds; resets whenever the user navigates manually
  useEffect(() => {
    if (activeSlides.length <= 1) return;
    const timeout = window.setTimeout(() => {
      setCurrentSlide((prev) => (prev + 1) % activeSlides.length);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearTimeout(timeout);
  }, [currentSlide, timerResetKey, activeSlides.length]);

  // Keep index valid if slide array shrinks
  useEffect(() => {
    if (currentSlide >= activeSlides.length) {
      setCurrentSlide(0);
    }
  }, [activeSlides.length, currentSlide]);

  // Touch swipe handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.changedTouches[0]?.clientX ?? null;
    touchEndXRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const deltaX = touchStartXRef.current - touchEndXRef.current;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      if (deltaX > 0) {
        nextSlide();
      } else {
        prevSlide();
      }
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  // Handle CTA actions including smooth scroll to in-page anchors (e.g. #ventajas-renta)
  const handleSlideAction = (action?: string, fallback: AppSection = 'renta_venta') => {
    const raw = (action || '').trim();
    const clean = raw.replace(/^#/, '').toLowerCase();

    if (
      clean === 'ventajas-renta' ||
      clean === 'por-que-rentar' ||
      clean === 'beneficios-renta'
    ) {
      const targetEl = document.getElementById('ventajas-renta');
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    const validSections: AppSection[] = [
      'inicio',
      'nosotros',
      'renta_venta',
      'hardware',
      'software',
      'tienda',
      'contacto',
      'admin'
    ];
    if (clean === 'equipos' || clean === 'renta' || clean === 'venta') {
      onNavigate('renta_venta');
      return;
    }
    if (validSections.includes(clean as AppSection)) {
      onNavigate(clean as AppSection);
      return;
    }
    onNavigate(fallback);
  };

  const current = activeSlides[currentSlide] || activeSlides[0] || HERO_SLIDES[0];

  return (
    <section
      aria-label="Carrusel principal LUMESA"
      className="relative bg-[#071A33] overflow-hidden text-white font-['Plus_Jakarta_Sans',sans-serif] select-none"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Desktop & Mobile Unified Adaptive Stage */}
      <div className="relative min-h-[560px] sm:min-h-[540px] md:min-h-[520px] lg:min-h-[560px] flex flex-col justify-end md:justify-center">
        {/* Background Slides Layer */}
        {activeSlides.map((slide: HeroSlide, index: number) => {
          const isActive = index === currentSlide;
          const resolvedImageUrl = normalizeSupabaseStorageUrl(slide.imageUrl);
          const canRenderImage =
            showImages && Boolean(resolvedImageUrl) && !failedImageUrls[resolvedImageUrl];

          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {canRenderImage ? (
                <>
                  {/* Mobile: photo framed at top so printer stays visible above text */}
                  <div className="md:hidden absolute inset-x-0 top-0 h-[54%] overflow-hidden">
                    <img
                      src={resolvedImageUrl}
                      alt={slide.title}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      fetchPriority={index === 0 ? 'high' : 'low'}
                      onError={() => {
                        setFailedImageUrls((prev) => ({ ...prev, [resolvedImageUrl]: true }));
                      }}
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-[#071A33]/15 via-[#071A33]/45 to-[#071A33]" />
                  </div>
                  <div className="md:hidden absolute inset-x-0 bottom-0 h-[48%] bg-[#071A33]" />

                  {/* Desktop: printer stays prominent on right with smooth deep navy gradient from left */}
                  <div className="hidden md:block absolute inset-0">
                    <img
                      src={resolvedImageUrl}
                      alt={slide.title}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      fetchPriority={index === 0 ? 'high' : 'low'}
                      onError={() => {
                        setFailedImageUrls((prev) => ({ ...prev, [resolvedImageUrl]: true }));
                      }}
                      className="w-full h-full object-cover object-right lg:object-[78%_center]"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(90deg, #071A33 0%, rgba(7, 26, 51, 0.96) 36%, rgba(10, 34, 68, 0.78) 54%, rgba(10, 34, 68, 0.22) 76%, rgba(10, 34, 68, 0.05) 100%)'
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#071A33] via-[#0F2A4D] to-[#08192F]" />
              )}
            </div>
          );
        })}

        {/* Slide Content */}
        <div className="relative z-20 max-w-7xl mx-auto px-5 sm:px-8 md:px-14 lg:px-16 pt-56 pb-16 sm:pt-60 sm:pb-16 md:py-20 w-full">
          <div className="max-w-xl lg:max-w-[600px]">
            <h1 className="text-[26px] sm:text-4xl lg:text-[46px] font-extrabold text-white tracking-tight leading-[1.15] mb-4 sm:mb-5 break-words">
              {renderHighlightedTitle(current.title, current.highlightText)}
            </h1>

            <p className="text-sm sm:text-base lg:text-[17px] text-slate-200/95 leading-relaxed font-normal mb-7 sm:mb-8 max-w-lg break-words">
              {current.subtitle}
            </p>

            {/* Two oval text-only buttons (no icons) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() =>
                  handleSlideAction(
                    current.ctaPrimaryAction,
                    currentSlide === 0 ? 'inicio' : 'renta_venta'
                  )
                }
                className="inline-flex items-center justify-center bg-[#F47B35] hover:bg-[#df6822] text-white px-7 py-3 rounded-full font-bold text-sm tracking-normal transition shadow-md active:scale-[0.98] cursor-pointer"
              >
                {current.ctaPrimaryText || 'Explora nuestros equipos'}
              </button>

              <button
                type="button"
                onClick={() => handleSlideAction(current.ctaSecondaryAction, 'contacto')}
                className="inline-flex items-center justify-center bg-transparent hover:bg-white/10 text-white border border-white/85 hover:border-white px-7 py-3 rounded-full font-semibold text-sm transition active:scale-[0.98] cursor-pointer"
              >
                {current.ctaSecondaryText || 'Contáctanos'}
              </button>
            </div>
          </div>
        </div>

        {/* Lateral Navigation Arrows */}
        {activeSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevSlide}
              className="absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/35 hover:bg-[#0D2A4F]/90 text-white/90 hover:text-white border border-white/20 hover:border-[#F47B35] transition hidden md:flex items-center justify-center backdrop-blur-xs cursor-pointer"
              aria-label="Diapositiva anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={nextSlide}
              className="absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/35 hover:bg-[#0D2A4F]/90 text-white/90 hover:text-white border border-white/20 hover:border-[#F47B35] transition hidden md:flex items-center justify-center backdrop-blur-xs cursor-pointer"
              aria-label="Siguiente diapositiva"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Bottom Indicators (3 clean dots/pills) */}
        <div
          className="absolute bottom-5 sm:bottom-6 left-0 right-0 z-30 flex justify-center items-center gap-2.5"
          role="tablist"
          aria-label="Seleccionar diapositiva"
        >
          {activeSlides.map((slide: HeroSlide, index: number) => {
            const isActive = index === currentSlide;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Ir a diapositiva ${index + 1}`}
                onClick={() => goToSlide(index)}
                className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'w-8 bg-[#F47B35]'
                    : 'w-2.5 bg-white/45 hover:bg-white/80'
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
};
