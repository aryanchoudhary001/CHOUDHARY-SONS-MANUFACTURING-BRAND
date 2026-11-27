import React from 'react';
import { ArrowRight } from 'lucide-react';
import { GarmentVisual } from '../components/GarmentVisual';
import { Category, CategorySlug, PageRoute, Product } from '../types';

interface CategoriesPageProps {
  categories: Category[];
  products: Product[];
  onSelectCategory: (slug: CategorySlug) => void;
  onNavigate: (route: PageRoute) => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  categories,
  products,
  onSelectCategory,
  onNavigate,
}) => {
  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
            Uniform Architecture
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-black text-balance">
            Product Categories
          </h1>
          <p className="mt-4 text-base text-neutral-600 max-w-2xl leading-relaxed">
            Seven dedicated uniform manufacturing lines developed with role-specific fabrics, durable construction, and consistent monochrome tailoring.
          </p>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <div className="space-y-10">
          {[...categories]
            .filter((c) => c.visible && c.active !== false)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((category, idx) => {
              const catProducts = products.filter((p) => p.categorySlug === category.slug);
              return (
                <div
                  key={category.id}
                  data-cs-reveal="true"
                  data-cs-stagger="true"
                  className="group grid grid-cols-1 lg:grid-cols-12 border border-[#E5E5E5] bg-white hover:border-black transition-colors duration-300"
                >
                  <div className="lg:col-span-4 bg-[#F8F8F8] aspect-[4/3] lg:aspect-auto lg:min-h-[300px] border-b lg:border-b-0 lg:border-r border-[#E5E5E5] overflow-hidden">
                    <div className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.03]">
                      <GarmentVisual
                        silhouette={category.silhouette}
                        colorHex={category.swatchHex}
                        imageUrl={category.imageUrl}
                        alt={category.name}
                      />
                    </div>
                  </div>
                  <div className="lg:col-span-8 p-7 sm:p-10 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs font-mono text-neutral-400">
                        <span>0{idx + 1} · CATEGORY</span>
                        <span className="tabular-nums">{catProducts.length} Active Styles</span>
                      </div>
                      <h2 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-black">
                        {category.name}
                      </h2>
                      <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed max-w-2xl">
                        {category.shortDesc}
                      </p>

                      <div className="mt-6 pt-5 border-t border-[#EFEFEF] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="font-mono uppercase tracking-[0.1em] text-neutral-500">
                            Primary Fabrics
                          </span>
                          <p className="mt-1 text-sm font-medium text-black">
                            {category.fabricFocus}
                          </p>
                        </div>
                        <div>
                          <span className="font-mono uppercase tracking-[0.1em] text-neutral-500">
                            Ordering Structure
                          </span>
                          <p className="mt-1 text-sm font-medium text-black">{category.moqNote}</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectCategory(category.slug)}
                        className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>Explore {category.name}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('bulk-orders')}
                        className="px-6 py-3 border border-black/25 text-black text-xs font-semibold uppercase tracking-[0.12em] hover:border-black transition-colors cursor-pointer"
                      >
                        Request Bulk Quote
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
};
