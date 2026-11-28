import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { OFFICIAL_MONOGRAM_DARK_URL } from '../config/brandIdentity';
import { DEFAULT_BLOG_CATEGORIES } from '../data/journalData';
import { BlogCategory, BlogPost, PageRoute } from '../types';

interface JournalPageProps {
  posts: BlogPost[];
  categories: BlogCategory[];
  monogramUrl?: string;
  onSelectPost: (slug: string) => void;
  onNavigate: (route: PageRoute) => void;
}

function formatReadableDate(iso?: string | null): string {
  if (!iso) return 'Editorial Archive';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const ArticleCoverVisual: React.FC<{
  src?: string;
  alt: string;
  monogramUrl?: string;
  aspectClass?: string;
  priority?: boolean;
}> = ({ src, alt, monogramUrl, aspectClass = 'aspect-[16/10]', priority = false }) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const showImage = Boolean(src && src.trim() && !errored);

  return (
    <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#F5F5F4] border-b border-[#EAEAEA]`}>
      {showImage ? (
        <>
          {!loaded && (
            <div className="absolute inset-0 cs-skeleton-shimmer" aria-hidden="true" />
          )}
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`w-full h-full object-cover transition-all duration-700 group-hover:scale-[1.03] ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F6F6F5] p-6 relative">
          <div className="absolute inset-4 border border-[#E5E5E5] pointer-events-none" />
          <img
            src={monogramUrl || OFFICIAL_MONOGRAM_DARK_URL}
            alt="CS Monogram"
            className="w-16 h-16 object-contain opacity-80"
          />
          <span className="mt-3 text-[10px] font-mono uppercase tracking-[0.22em] text-neutral-400">
            CHOUDHARY &amp; SONS JOURNAL
          </span>
        </div>
      )}
    </div>
  );
};

export const JournalPage: React.FC<JournalPageProps> = ({
  posts,
  categories,
  monogramUrl,
  onSelectPost,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(6);

  const effectiveCategories = useMemo(() => {
    const active = categories.filter((c) => c.active);
    const list = active.length > 0 ? active : DEFAULT_BLOG_CATEGORIES;
    return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [categories]);

  const publishedPosts = useMemo(() => {
    const nowMs = Date.now();
    return [...posts]
      .filter((p) => {
        if (p.status !== 'published') return false;
        if (p.publishedAt) {
          const ms = Date.parse(p.publishedAt);
          if (Number.isFinite(ms) && ms > nowMs) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = Date.parse(a.publishedAt || a.createdAt || '') || 0;
        const db = Date.parse(b.publishedAt || b.createdAt || '') || 0;
        return db - da;
      });
  }, [posts]);

  const featuredPost = useMemo(() => {
    return (
      publishedPosts.find((p) => p.featured) ||
      publishedPosts[0] ||
      null
    );
  }, [publishedPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedPosts.filter((post) => {
      if (activeCategorySlug !== 'all' && post.categorySlug !== activeCategorySlug) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.categoryName.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [publishedPosts, activeCategorySlug, searchQuery]);

  const showingDefaultHub = !searchQuery.trim() && activeCategorySlug === 'all' && featuredPost;
  const gridSourcePosts = showingDefaultHub
    ? filteredPosts.filter((p) => p.id !== featuredPost?.id)
    : filteredPosts;

  const visibleGridPosts = gridSourcePosts.slice(0, visibleCount);
  const hasMore = visibleGridPosts.length < gridSourcePosts.length;

  return (
    <div className="bg-white text-black min-h-screen">
      {/* Editorial Hero Header */}
      <section className="border-b border-[#E5E5E5] bg-[#FAFAFA] py-12 sm:py-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-neutral-500">
              <BookOpen className="w-3.5 h-3.5 text-black" />
              <span>CHOUDHARY &amp; SONS · EDITORIAL ARCHIVE</span>
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-black leading-[1.08]">
              Uniform Insights &amp; Industry News
            </h1>
            <p className="mt-4 text-sm sm:text-base text-neutral-600 leading-relaxed max-w-2xl">
              Technical specifications, textile GSM benchmarks, embroidery guides, and institutional
              uniform planning notes directly from our garment engineering and tailoring workshop.
            </p>
          </div>

          {/* Search & Category Filter Toolbar */}
          <div className="mt-8 pt-6 border-t border-[#E6E6E6] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative w-full lg:max-w-sm">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(6);
                }}
                placeholder="Search fabric guides, GSM, embroidery, sizing..."
                aria-label="Search journal articles"
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#D4D4D4] text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 cs-scrollbar-hide">
              <button
                type="button"
                onClick={() => {
                  setActiveCategorySlug('all');
                  setVisibleCount(6);
                }}
                className={`px-3.5 py-2 text-[11px] font-mono uppercase tracking-[0.14em] whitespace-nowrap border transition-colors cursor-pointer ${
                  activeCategorySlug === 'all'
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-neutral-700 border-[#DEDEDE] hover:border-black hover:text-black'
                }`}
              >
                All Topics ({publishedPosts.length})
              </button>
              {effectiveCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategorySlug(cat.slug);
                    setVisibleCount(6);
                  }}
                  className={`px-3.5 py-2 text-[11px] font-mono uppercase tracking-[0.12em] whitespace-nowrap border transition-colors cursor-pointer ${
                    activeCategorySlug === cat.slug
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-neutral-700 border-[#DEDEDE] hover:border-black hover:text-black'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Spotlight */}
      {showingDefaultHub && featuredPost && (
        <section className="py-10 sm:py-14 border-b border-[#EFEFEF]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex items-center justify-between mb-5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-black">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Featured Specification Guide</span>
              </span>
            </div>

            <article
              onClick={() => onSelectPost(featuredPost.slug)}
              className="group grid grid-cols-1 lg:grid-cols-12 border border-[#E5E5E5] hover:border-black bg-white transition-colors cursor-pointer"
            >
              <div className="lg:col-span-7 overflow-hidden">
                <ArticleCoverVisual
                  src={featuredPost.coverImageUrl}
                  alt={featuredPost.coverImageAlt || featuredPost.title}
                  monogramUrl={monogramUrl}
                  aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[380px]"
                  priority
                />
              </div>

              <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between bg-white">
                <div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                    <span className="text-black font-semibold">{featuredPost.categoryName}</span>
                    <span>&middot;</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatReadableDate(featuredPost.publishedAt || featuredPost.createdAt)}
                    </span>
                    <span>&middot;</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {featuredPost.readingTimeMinutes} min read
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-black group-hover:underline decoration-1 underline-offset-4">
                    {featuredPost.title}
                  </h2>

                  <p className="mt-4 text-sm text-neutral-600 leading-relaxed line-clamp-4">
                    {featuredPost.excerpt || featuredPost.introduction}
                  </p>

                  {featuredPost.tags.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-1.5">
                      {featuredPost.tags.slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-1 bg-[#F5F5F4] text-[10px] font-mono uppercase tracking-[0.1em] text-neutral-700"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-5 border-t border-[#EFEFEF] flex items-center justify-between">
                  <span className="text-xs text-neutral-500">{featuredPost.authorName}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-black">
                    Read Article
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </article>
          </div>
        </section>
      )}

      {/* Articles Grid */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          {gridSourcePosts.length === 0 && !showingDefaultHub ? (
            <div className="border border-dashed border-[#D4D4D4] py-16 px-6 text-center max-w-xl mx-auto">
              <Tag className="w-7 h-7 text-neutral-400 mx-auto" />
              <h2 className="mt-4 font-display text-xl font-semibold text-black">
                No Matching Articles Found
              </h2>
              <p className="mt-2 text-sm text-neutral-600">
                Try adjusting your search keywords or clear the category filter to view all uniform
                manufacturing guides.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategorySlug('all');
                }}
                className="mt-6 px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {gridSourcePosts.length > 0 && (
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-black">
                    {activeCategorySlug === 'all'
                      ? 'Latest Manufacturing Briefs & Buying Guides'
                      : effectiveCategories.find((c) => c.slug === activeCategorySlug)?.name ||
                        'Filtered Articles'}
                  </h2>
                  <span className="text-xs font-mono text-neutral-500">
                    {gridSourcePosts.length} {gridSourcePosts.length === 1 ? 'article' : 'articles'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {visibleGridPosts.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => onSelectPost(post.slug)}
                    className="group border border-[#E6E6E6] hover:border-black bg-white flex flex-col justify-between transition-colors cursor-pointer"
                  >
                    <div>
                      <ArticleCoverVisual
                        src={post.coverImageUrl}
                        alt={post.coverImageAlt || post.title}
                        monogramUrl={monogramUrl}
                      />

                      <div className="p-6">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                          <span className="text-black font-semibold truncate">
                            {post.categoryName}
                          </span>
                          <span className="shrink-0">{post.readingTimeMinutes} min read</span>
                        </div>

                        <h3 className="mt-3 font-display text-lg sm:text-xl font-semibold tracking-[-0.015em] text-black leading-snug group-hover:underline decoration-1 underline-offset-4">
                          {post.title}
                        </h3>

                        <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed line-clamp-3">
                          {post.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 py-4 border-t border-[#F0F0F0] flex items-center justify-between text-xs">
                      <span className="text-neutral-500 font-mono text-[11px]">
                        {formatReadableDate(post.publishedAt || post.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] text-black">
                        Read Article
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </article>
                ))}
              </div>

              {hasMore && (
                <div className="mt-10 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 6)}
                    className="px-8 py-3.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.16em] hover:bg-black hover:text-white transition-colors cursor-pointer"
                  >
                    Load More Articles
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Institutional CTA Band */}
      <section className="bg-[#0B0B0B] text-white py-14 sm:py-20 border-t border-black">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400">
              Direct Manufacturing Desk
            </p>
            <h2 className="mt-2.5 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
              Ready to Translate Textile Insights Into Your Team Wardrobe?
            </h2>
            <p className="mt-2.5 text-sm text-neutral-300 leading-relaxed">
              Configure garments in our Customise Uniforms Studio or request fabric swatches and
              graded sizing quotations directly from our pattern desk.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('custom-uniforms')}
              className="px-6 py-3.5 bg-white text-black text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              Open Uniform Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="px-6 py-3.5 border border-white/35 text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-white hover:text-black transition-colors cursor-pointer"
            >
              Request Bulk Quotation
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
