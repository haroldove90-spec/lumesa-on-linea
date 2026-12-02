import React from 'react';
import { ArrowRight } from 'lucide-react';
import { AppSection, KnowLumesaConfig } from '../types';
import { DEFAULT_KNOW_LUMESA } from '../data/initialContent';

interface KnowLumesaSectionProps {
  content?: KnowLumesaConfig;
  onNavigate: (section: AppSection) => void;
}

export const KnowLumesaSection: React.FC<KnowLumesaSectionProps> = ({
  content,
  onNavigate
}) => {
  const title = content?.title?.trim() || DEFAULT_KNOW_LUMESA.title;
  const cards =
    content?.cards && content.cards.length > 0 ? content.cards : DEFAULT_KNOW_LUMESA.cards;

  return (
    <section
      aria-labelledby="know-lumesa-heading"
      className="py-12 sm:py-16 bg-[#DDE9F6] font-['Plus_Jakarta_Sans',sans-serif]"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2
          id="know-lumesa-heading"
          className="text-2xl sm:text-3xl font-extrabold text-[#0B2344] text-center tracking-tight mb-7 sm:mb-9"
        >
          {title}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="w-full text-left bg-white rounded-2xl border border-[#C7D9EC]/80 hover:border-[#F47B35]/70 px-6 py-5 sm:px-7 sm:py-6 flex items-center justify-between gap-4 transition hover:shadow-md cursor-pointer group"
            >
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-[#0B2344] group-hover:text-[#F47B35] transition leading-snug">
                  {card.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5B70] mt-1 leading-relaxed">
                  {card.description}
                </p>
              </div>
              <ArrowRight
                className="w-4 h-4 text-[#F47B35] shrink-0 group-hover:translate-x-1 transition-transform"
                strokeWidth={2.25}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
