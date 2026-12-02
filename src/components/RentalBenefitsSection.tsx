import React from 'react';
import {
  Printer,
  Wallet,
  BarChart3,
  Wrench,
  Headset,
  CalendarCheck2,
  Receipt,
  Layers
} from 'lucide-react';
import { RentalBenefitsConfig } from '../types';
import { DEFAULT_RENTAL_BENEFITS } from '../data/initialContent';

interface RentalBenefitsSectionProps {
  content?: RentalBenefitsConfig;
}

function renderBenefitIcon(iconName?: string) {
  const iconClass = 'w-5 h-5 text-[#F47B35] shrink-0';
  switch (iconName) {
    case 'printer':
      return <Printer className={iconClass} strokeWidth={1.75} />;
    case 'wallet':
      return <Wallet className={iconClass} strokeWidth={1.75} />;
    case 'chart':
      return <BarChart3 className={iconClass} strokeWidth={1.75} />;
    case 'wrench':
      return <Wrench className={iconClass} strokeWidth={1.75} />;
    case 'headset':
      return <Headset className={iconClass} strokeWidth={1.75} />;
    case 'calendar':
      return <CalendarCheck2 className={iconClass} strokeWidth={1.75} />;
    case 'receipt':
      return <Receipt className={iconClass} strokeWidth={1.75} />;
    case 'layers':
      return <Layers className={iconClass} strokeWidth={1.75} />;
    default:
      return <Printer className={iconClass} strokeWidth={1.75} />;
  }
}

export const RentalBenefitsSection: React.FC<RentalBenefitsSectionProps> = ({ content }) => {
  const title = content?.title?.trim() || DEFAULT_RENTAL_BENEFITS.title;
  const subtitle = content?.subtitle?.trim() || DEFAULT_RENTAL_BENEFITS.subtitle;
  const items =
    content?.items && content.items.length > 0 ? content.items : DEFAULT_RENTAL_BENEFITS.items;

  return (
    <section
      id="ventajas-renta"
      aria-labelledby="rental-benefits-heading"
      className="py-14 sm:py-20 bg-white font-['Plus_Jakarta_Sans',sans-serif] scroll-mt-20"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <h2
            id="rental-benefits-heading"
            className="text-2xl sm:text-3xl md:text-[32px] font-extrabold text-[#0B2344] tracking-tight leading-tight text-balance"
          >
            {title}
          </h2>
          <p className="text-sm sm:text-[15.5px] text-[#4A5B70] mt-3 leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Desktop: 4 columns x 2 rows | Mobile: 1 column with icon left & text right */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-[#F4F6F9] border border-slate-200/70 p-4 sm:p-5 flex flex-row sm:flex-col items-start gap-3.5 sm:gap-3"
            >
              <div className="mt-0.5 sm:mt-0">{renderBenefitIcon(item.icon)}</div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] sm:text-[15px] font-bold text-[#0B2344] leading-snug mb-1.5">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#4A5B70] leading-relaxed">
                  {item.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
