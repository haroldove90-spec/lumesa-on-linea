import React from 'react';
import { CoverageConfig } from '../types';
import { DEFAULT_COVERAGE } from '../data/initialContent';

interface CoverageMapSectionProps {
  content?: CoverageConfig;
  onContact?: () => void;
}

const LEGACY_COVERAGE_TEXT_PREFIX = 'Atendemos en San Luis Potosí.';

export const CoverageMapSection: React.FC<CoverageMapSectionProps> = ({ content }) => {
  const tag = (content?.tag ?? DEFAULT_COVERAGE.tag ?? 'COBERTURA').trim();
  const rawTitle = (content?.title ?? '').trim();
  const title =
    rawTitle && rawTitle.toLowerCase() !== 'cobertura'
      ? rawTitle
      : DEFAULT_COVERAGE.title || '¿Tu empresa está fuera de San Luis Potosí?';

  const rawText = (content?.text ?? '').trim();
  const text =
    rawText && !rawText.startsWith(LEGACY_COVERAGE_TEXT_PREFIX)
      ? rawText
      : DEFAULT_COVERAGE.text ||
        'Escríbenos y con gusto revisamos las opciones de servicio para tu zona.';

  return (
    <section
      aria-label="Cobertura de servicio LUMESA"
      className="pt-4 pb-12 sm:pt-6 sm:pb-16 bg-white font-['Plus_Jakarta_Sans',sans-serif]"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#09203E] via-[#0D2A4F] to-[#0B2344] px-6 py-7 sm:px-10 sm:py-10 shadow-[0_14px_34px_-12px_rgba(9,32,62,0.45)]">
          {/* Franjas diagonales geométricas LUMESA en el costado derecho (fiel a referencia visual) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 900 220"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none select-none"
          >
            {/* Franja azul translúcida diagonal derecha */}
            <polygon
              points="710,220 845,0 900,0 900,220"
              fill="#153A6A"
              opacity="0.72"
            />
            {/* Sombra sutil diagonal intermedia */}
            <polygon
              points="745,220 875,20 900,20 900,220"
              fill="#0E2C54"
              opacity="0.6"
            />
            {/* Banda diagonal naranja LUMESA en esquina inferior derecha */}
            <polygon
              points="775,220 832,126 900,126 843,220"
              fill="#F27C36"
            />
            {/* Remate oscuro triangular derecho */}
            <polygon
              points="843,220 900,126 900,220"
              fill="#0A1F3D"
            />
          </svg>

          <div className="relative z-10 max-w-2xl space-y-2.5 sm:space-y-3 pr-10 sm:pr-28">
            {tag && (
              <div className="inline-flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-block w-6 sm:w-7 h-[4px] rounded-xs bg-[#F27C36]"
                />
                <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] text-[#F27C36]">
                  {tag}
                </span>
              </div>
            )}

            <h2 className="text-xl sm:text-2xl md:text-[30px] font-extrabold text-white tracking-tight leading-snug text-balance">
              {title}
            </h2>

            <p className="text-xs sm:text-sm md:text-[15.5px] text-slate-200/95 leading-relaxed font-normal max-w-xl">
              {text}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export const CoverageSection = CoverageMapSection;
