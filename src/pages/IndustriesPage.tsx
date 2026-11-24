import React from 'react';
import { ArrowRight } from 'lucide-react';
import { GarmentVisual } from '../components/GarmentVisual';
import { INDUSTRIES } from '../data/mockData';
import { CategorySlug, PageRoute } from '../types';

interface IndustriesPageProps {
  onSelectCategory: (slug: CategorySlug) => void;
  onNavigate: (route: PageRoute) => void;
}

export const IndustriesPage: React.FC<IndustriesPageProps> = ({
  onSelectCategory,
  onNavigate,
}) => {
  return (
    <div className="bg-white min-h-screen">
      <section className="bg-black text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-400">
            Sector Uniform Programs
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-balance max-w-3xl">
            Engineered Across Every Operational Environment
          </h1>
          <p className="mt-4 text-base text-neutral-400 max-w-2xl leading-relaxed">
            Each workplace demands distinct textile performance—from crease-resistant executive suiting and oil-release technician workwear to breathable clinical scrubs.
          </p>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {INDUSTRIES.map((sector, idx) => (
            <article
              key={sector.id}
              className="border border-[#E5E5E5] bg-white grid grid-cols-1 sm:grid-cols-12 overflow-hidden"
            >
              <div className="sm:col-span-4 bg-[#F8F8F8] min-h-[220px] border-b sm:border-b-0 sm:border-r border-[#E5E5E5]">
                <GarmentVisual
                  silhouette={sector.silhouette}
                  colorHex="#1A1A1A"
                  accentHex="#323232"
                  alt={sector.name}
                />
              </div>
              <div className="sm:col-span-8 p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-mono text-neutral-400">
                    SECTOR 0{idx + 1}
                  </span>
                  <h2 className="mt-2 font-display text-xl font-semibold text-black">
                    {sector.name}
                  </h2>
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    {sector.summary}
                  </p>
                  <div className="mt-4 pt-4 border-t border-[#EFEFEF]">
                    <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-2">
                      Core Program Garments
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-neutral-800">
                      {sector.garments.map((g) => (
                        <li key={g}>· {g}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="mt-6 pt-4 border-t border-[#F0F0F0] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(sector.recommendedCategory)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-black hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>Shop Collection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('bulk-orders')}
                    className="text-xs text-neutral-600 hover:text-black cursor-pointer"
                  >
                    Bulk Quote &rarr;
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
