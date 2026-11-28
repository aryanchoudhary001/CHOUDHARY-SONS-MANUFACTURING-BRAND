import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Link2,
  ListOrdered,
  Quote,
  Share2,
  Tag,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { OFFICIAL_MONOGRAM_DARK_URL } from '../config/brandIdentity';
import { slugifyBlogSlug } from '../data/journalData';
import {
  BlogBlock,
  BlogPost,
  Category,
  PageRoute,
  Product,
} from '../types';

interface JournalArticlePageProps {
  post: BlogPost | null;
  allPublishedPosts: BlogPost[];
  products: Product[];
  categories: Category[];
  currencySymbol?: string;
  monogramUrl?: string;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onSelectPost: (slug: string) => void;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onNavigate: (route: PageRoute) => void;
  isPreview?: boolean;
}

function formatReadableDate(iso?: string | null): string {
  if (!iso) return 'CHOUDHARY & SONS Studio Archive';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const ArticleBlockImage: React.FC<{ src: string; alt: string; caption?: string }> = ({
  src,
  alt,
  caption,
}) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <figure className="my-8 border border-[#E5E5E5] bg-[#FAFAFA] overflow-hidden">
      <div className="relative aspect-[16/9] bg-[#F4F4F4] overflow-hidden">
        {!loaded && <div className="absolute inset-0 cs-skeleton-shimmer" aria-hidden="true" />}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          className={`w-full h-full object-cover transition-opacity duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
      {caption && (
        <figcaption className="px-4 py-2.5 text-xs text-neutral-500 border-t border-[#EAEAEA] bg-white">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

export const JournalArticlePage: React.FC<JournalArticlePageProps> = ({
  post,
  allPublishedPosts,
  products,
  categories,
  currencySymbol = '₹',
  monogramUrl,
  wishlistIds = [],
  onToggleWishlist,
  onSelectPost,
  onSelectCategory,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  onNavigate,
  isPreview = false,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [coverLoaded, setCoverLoaded] = useState(false);

  const tocHeadings = useMemo(() => {
    if (!post) return [];
    return post.blocks
      .filter((b) => b.type === 'heading' && b.text?.trim())
      .map((b, idx) => ({
        id: `sec-${slugifyBlogSlug(b.text || `section-${idx + 1}`)}-${idx + 1}`,
        text: b.text!.trim(),
        level: b.headingLevel === 'h3' ? 'h3' : 'h2',
        blockId: b.id,
      }));
  }, [post]);

  const relatedProducts = useMemo(() => {
    if (!post) return [];
    const publishedProducts = products.filter((p) => p.published);
    const explicit = post.relatedProductIds
      .map((id) => publishedProducts.find((p) => p.id === id || p.productId === id))
      .filter((p): p is Product => Boolean(p));

    if (explicit.length > 0) return explicit.slice(0, 4);

    if (post.relatedCategorySlugs.length > 0) {
      const catMatches = publishedProducts.filter((p) =>
        post.relatedCategorySlugs.includes(p.categorySlug)
      );
      if (catMatches.length > 0) return catMatches.slice(0, 4);
    }

    return publishedProducts.filter((p) => p.featured).slice(0, 4);
  }, [post, products]);

  const relatedCategories = useMemo(() => {
    if (!post) return [];
    if (post.relatedCategorySlugs.length > 0) {
      const matches = categories.filter(
        (c) => c.visible && post.relatedCategorySlugs.includes(c.slug)
      );
      if (matches.length > 0) return matches;
    }
    return categories.filter((c) => c.visible).slice(0, 4);
  }, [post, categories]);

  const relatedPosts = useMemo(() => {
    if (!post) return [];
    return allPublishedPosts
      .filter((other) => other.id !== post.id && other.status === 'published')
      .sort((a, b) => {
        const aSameCat = a.categorySlug === post.categorySlug ? 1 : 0;
        const bSameCat = b.categorySlug === post.categorySlug ? 1 : 0;
        if (aSameCat !== bSameCat) return bSameCat - aSameCat;
        const da = Date.parse(a.publishedAt || a.createdAt || '') || 0;
        const db = Date.parse(b.publishedAt || b.createdAt || '') || 0;
        return db - da;
      })
      .slice(0, 3);
  }, [post, allPublishedPosts]);

  if (!post) {
    return (
      <div className="bg-white text-black py-24 px-4 text-center max-w-xl mx-auto">
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
          Article Not Found
        </p>
        <h1 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-black">
          This Journal Entry Is Unavailable
        </h1>
        <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
          The article you requested may still be in editorial draft or was moved. Explore our full
          Uniform Journal archive below.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="mt-7 inline-flex items-center gap-2 px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Journal</span>
        </button>
      </div>
    );
  }

  const handleCopyShareLink = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/journal/${post.slug}`
        : `/journal/${post.slug}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2600);
      }
    } catch {
      // Clipboard denied gracefully
    }
  };

  const handleNativeShare = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/journal/${post.slug}`
        : `/journal/${post.slug}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: post.title,
          text: post.excerpt,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyShareLink();
  };

  const renderBlock = (block: BlogBlock) => {
    switch (block.type) {
      case 'heading': {
        const tocItem = tocHeadings.find((t) => t.blockId === block.id);
        if (block.headingLevel === 'h3') {
          return (
            <h3
              key={block.id}
              id={tocItem?.id}
              className="mt-8 mb-3 font-display text-xl font-semibold tracking-[-0.015em] text-black scroll-mt-24"
            >
              {block.text}
            </h3>
          );
        }
        return (
          <h2
            key={block.id}
            id={tocItem?.id}
            className="mt-10 mb-4 font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.02em] text-black border-b border-[#EFEFEF] pb-2.5 scroll-mt-24"
          >
            {block.text}
          </h2>
        );
      }

      case 'paragraph':
        return (
          <p
            key={block.id}
            className="my-4 text-[15px] sm:text-base text-neutral-700 leading-[1.8] whitespace-pre-line"
          >
            {block.text}
          </p>
        );

      case 'list':
        return (
          <ul key={block.id} className="my-6 space-y-2.5 border-l-2 border-black pl-5 py-1">
            {(block.items || []).filter(Boolean).map((item, idx) => (
              <li key={idx} className="text-[15px] text-neutral-700 leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        );

      case 'quote':
        return (
          <blockquote
            key={block.id}
            className="my-8 bg-[#FAFAFA] border border-[#E6E6E6] border-l-4 border-l-black p-6 sm:p-8"
          >
            <Quote className="w-5 h-5 text-neutral-400 mb-3" />
            <p className="font-display text-lg sm:text-xl font-medium text-black leading-relaxed">
              &ldquo;{block.text}&rdquo;
            </p>
            {block.attribution && (
              <footer className="mt-3 text-xs font-mono uppercase tracking-[0.14em] text-neutral-500">
                &mdash; {block.attribution}
              </footer>
            )}
          </blockquote>
        );

      case 'image':
        if (!block.imageUrl) return null;
        return (
          <ArticleBlockImage
            key={block.id}
            src={block.imageUrl}
            alt={block.imageAlt || post.title}
            caption={block.imageCaption}
          />
        );

      case 'cta':
        return (
          <div
            key={block.id}
            className="my-9 bg-[#0C0C0C] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
          >
            <p className="text-sm sm:text-base text-neutral-200 leading-relaxed max-w-xl">
              {block.text || 'Configure your institutional uniforms or request swatches from our team.'}
            </p>
            <button
              type="button"
              disabled={isPreview}
              onClick={() => onNavigate(block.ctaRoute || post.ctaRoute || 'bulk-orders')}
              className="px-6 py-3 bg-white text-black text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-200 transition-colors shrink-0 cursor-pointer disabled:opacity-60"
            >
              {block.ctaLabel || 'Explore Specifications'}
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <article className="bg-white text-black">
      {/* Breadcrumb & Header */}
      <header className="border-b border-[#E5E5E5] bg-[#FAFAFA] py-10 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-10">
          {isPreview && (
            <div className="mb-5 px-4 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.14em] inline-block">
              Live Admin Article Preview ({post.status})
            </div>
          )}

          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
            <button
              type="button"
              onClick={() => !isPreview && onNavigate('journal')}
              className="hover:text-black transition-colors cursor-pointer"
            >
              Journal
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-neutral-700">{post.categoryName}</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-black font-medium truncate max-w-[260px] sm:max-w-md">
              {post.title}
            </span>
          </nav>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
            <span className="px-2.5 py-1 bg-black text-white">{post.categoryName}</span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {formatReadableDate(post.publishedAt || post.createdAt)}
            </span>
            <span>&middot;</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {post.readingTimeMinutes} min read
            </span>
          </div>

          <h1 className="mt-5 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-black leading-[1.1]">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mt-4 text-base sm:text-lg text-neutral-600 leading-relaxed max-w-3xl">
              {post.excerpt}
            </p>
          )}

          <div className="mt-7 pt-5 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={monogramUrl || OFFICIAL_MONOGRAM_DARK_URL}
                alt="CS"
                className="w-8 h-8 object-contain"
              />
              <div>
                <p className="text-xs font-semibold text-black">{post.authorName}</p>
                <p className="text-[11px] text-neutral-500">CHOUDHARY &amp; SONS Uniform Manufacturing</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D4D4] bg-white text-xs font-medium text-black hover:border-black transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D4D4] bg-white text-xs font-medium text-black hover:border-black transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Cover Image */}
      {post.coverImageUrl && (
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-10">
          <div className="relative aspect-[16/9] max-h-[540px] w-full overflow-hidden border border-[#E5E5E5] bg-[#F4F4F4]">
            {!coverLoaded && (
              <div className="absolute inset-0 cs-skeleton-shimmer" aria-hidden="true" />
            )}
            <img
              src={post.coverImageUrl}
              alt={post.coverImageAlt || post.title}
              loading="eager"
              referrerPolicy="no-referrer"
              onLoad={() => setCoverLoaded(true)}
              className={`w-full h-full object-cover transition-opacity duration-500 ${
                coverLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>
        </div>
      )}

      {/* Main Content Body + Optional Table of Contents */}
      <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Sticky Table of Contents */}
          {tocHeadings.length >= 2 && (
            <aside className="lg:col-span-4 lg:sticky lg:top-24 border border-[#E5E5E5] bg-[#FAFAFA] p-5">
              <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-black font-semibold">
                <ListOrdered className="w-3.5 h-3.5" />
                <span>In This Article</span>
              </p>
              <nav className="mt-3.5 space-y-2" aria-label="Article table of contents">
                {tocHeadings.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className={`block text-xs leading-snug text-neutral-600 hover:text-black transition-colors ${
                      item.level === 'h3' ? 'pl-3' : 'font-medium text-neutral-800'
                    }`}
                  >
                    {item.text}
                  </a>
                ))}
              </nav>
            </aside>
          )}

          {/* Editorial Body */}
          <div className={tocHeadings.length >= 2 ? 'lg:col-span-8' : 'lg:col-span-10 lg:col-start-2'}>
            {post.introduction && (
              <p className="text-lg sm:text-[19px] text-black leading-[1.7] font-normal border-b border-[#EFEFEF] pb-7 mb-7">
                {post.introduction}
              </p>
            )}

            <div>{post.blocks.map((block) => renderBlock(block))}</div>

            {/* Tags & Related Uniform Categories */}
            {(post.tags.length > 0 || relatedCategories.length > 0) && (
              <div className="mt-12 pt-7 border-t border-[#E5E5E5] space-y-5">
                {post.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mr-1">
                      <Tag className="w-3 h-3" />
                      Topics:
                    </span>
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 bg-[#F5F5F4] text-[11px] font-mono text-neutral-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {relatedCategories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mr-1">
                      Uniform Divisions:
                    </span>
                    {relatedCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        disabled={isPreview}
                        onClick={() => onSelectCategory(cat.slug)}
                        className="px-3 py-1 border border-[#D4D4D4] hover:border-black text-xs text-black transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Final Conversion Callout */}
            <div className="mt-10 border border-black bg-[#FAFAFA] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                  CHOUDHARY &amp; SONS · Custom Manufacturing
                </p>
                <h3 className="mt-1.5 font-display text-lg sm:text-xl font-semibold text-black">
                  Looking to Specify Uniforms for Your Organisation?
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-neutral-600">
                  Request fabric swatches, embroidery mockups, or a structured B2B quotation.
                </p>
              </div>
              <button
                type="button"
                disabled={isPreview}
                onClick={() => onNavigate(post.ctaRoute || 'bulk-orders')}
                className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 shrink-0 cursor-pointer disabled:opacity-60"
              >
                {post.ctaLabel || 'Request Bulk Quotation'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Related Catalog Uniforms */}
      {relatedProducts.length > 0 && (
        <section className="py-12 sm:py-16 border-t border-[#EFEFEF] bg-[#FAFAFA]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                  Referenced Uniforms
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold text-black">
                  Featured Garments Related to This Guide
                </h2>
              </div>
              <button
                type="button"
                disabled={isPreview}
                onClick={() => onNavigate('products')}
                className="text-xs font-mono uppercase tracking-[0.14em] text-black border-b border-black pb-0.5 hover:opacity-70 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
              >
                <span>Browse All Uniforms</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedProducts.map((prod, idx) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  onSelect={(p) => !isPreview && onSelectProduct(p)}
                  onQuickView={(p) => !isPreview && onQuickView(p)}
                  onQuickAdd={(p) => !isPreview && onQuickAdd(p)}
                  currencySymbol={currencySymbol}
                  isWishlisted={wishlistIds.includes(prod.id)}
                  onToggleWishlist={onToggleWishlist}
                  staggerIndex={idx}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Related Journal Reads */}
      {relatedPosts.length > 0 && (
        <section className="py-12 sm:py-16 border-t border-[#EFEFEF] bg-white">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex items-center justify-between mb-7">
              <h2 className="font-display text-2xl font-semibold text-black">
                Continue Reading
              </h2>
              <button
                type="button"
                disabled={isPreview}
                onClick={() => onNavigate('journal')}
                className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-black border-b border-black pb-0.5 cursor-pointer"
              >
                <span>All Articles</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedPosts.map((rel) => (
                <article
                  key={rel.id}
                  onClick={() => !isPreview && onSelectPost(rel.slug)}
                  className="border border-[#E5E5E5] hover:border-black p-6 bg-white flex flex-col justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                      <span className="text-black font-semibold">{rel.categoryName}</span>
                      <span>{rel.readingTimeMinutes} min read</span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-semibold text-black leading-snug">
                      {rel.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-neutral-600 line-clamp-2">
                      {rel.excerpt}
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-[#F0F0F0] flex items-center justify-between text-xs">
                    <span className="text-neutral-500 font-mono text-[11px]">
                      {formatReadableDate(rel.publishedAt || rel.createdAt)}
                    </span>
                    <span className="font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1">
                      Read <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
};
