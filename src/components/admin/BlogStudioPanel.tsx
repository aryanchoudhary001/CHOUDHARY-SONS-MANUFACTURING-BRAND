import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Database,
  Edit3,
  Eye,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { JournalArticlePage } from '../../pages/JournalArticlePage';
import { OFFICIAL_MONOGRAM_DARK_URL } from '../../config/brandIdentity';
import {
  DEFAULT_BLOG_CATEGORIES,
  estimateReadingTimeMinutes,
  slugifyBlogSlug,
} from '../../data/journalData';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import {
  deleteBlogCategoryFromFirestore,
  deleteBlogPostFromFirestore,
  saveBlogCategoryToFirestore,
  saveBlogPostToFirestore,
  seedInitialJournalDataToFirestore,
} from '../../lib/firestoreService';
import {
  BlogBlock,
  BlogBlockType,
  BlogCategory,
  BlogPost,
  BlogPostStatus,
  BrandSettings,
  Category,
  PageRoute,
  Product,
} from '../../types';

interface BlogStudioPanelProps {
  posts: BlogPost[];
  blogCategories: BlogCategory[];
  products: Product[];
  catalogCategories: Category[];
  brandSettings: BrandSettings;
  onNotify: (msg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

interface ArticleDraftState {
  id?: string;
  isNew: boolean;
  title: string;
  slug: string;
  slugTouched: boolean;
  excerpt: string;
  introduction: string;
  categoryId: string;
  tagsInput: string;
  coverImageUrl: string;
  coverImagePublicId: string;
  coverImageAlt: string;
  authorName: string;
  status: BlogPostStatus;
  scheduledAt: string;
  publishedAt: string;
  featured: boolean;
  homepageOrder: number;
  blocks: BlogBlock[];
  relatedProductIds: string[];
  relatedCategorySlugs: string[];
  ctaLabel: string;
  ctaRoute: PageRoute;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
}

function makeBlock(type: BlogBlockType): BlogBlock {
  const id = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'heading':
      return { id, type: 'heading', headingLevel: 'h2', text: '' };
    case 'list':
      return { id, type: 'list', items: [''] };
    case 'image':
      return { id, type: 'image', imageUrl: '', imageAlt: '', imageCaption: '' };
    case 'quote':
      return { id, type: 'quote', text: '', attribution: '' };
    case 'cta':
      return {
        id,
        type: 'cta',
        text: 'Need tailored uniforms or fabric samples for your team?',
        ctaLabel: 'Request Bulk Quotation',
        ctaRoute: 'bulk-orders',
      };
    case 'paragraph':
    default:
      return { id, type: 'paragraph', text: '' };
  }
}

export const BlogStudioPanel: React.FC<BlogStudioPanelProps> = ({
  posts,
  blogCategories,
  products,
  catalogCategories,
  brandSettings,
  onNotify,
  onDirtyChange,
}) => {
  const [subTab, setSubTab] = useState<'articles' | 'categories'>('articles');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BlogPostStatus>('all');
  const [catFilter, setCatFilter] = useState<string>('all');

  const [editorDraft, setEditorDraft] = useState<ArticleDraftState | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [uploadingImageKey, setUploadingImageKey] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmDeletePost, setConfirmDeletePost] = useState<BlogPost | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Category CRUD modal state
  const [catModal, setCatModal] = useState<{
    isNew: boolean;
    id?: string;
    name: string;
    slug: string;
    description: string;
    sortOrder: number;
    active: boolean;
  } | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    onDirtyChange?.(editorDirty);
  }, [editorDirty, onDirtyChange]);

  const effectiveCategories = useMemo(
    () => (blogCategories.length > 0 ? blogCategories : DEFAULT_BLOG_CATEGORIES),
    [blogCategories]
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter !== 'all' && post.status !== statusFilter) return false;
      if (catFilter !== 'all' && post.categorySlug !== catFilter) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.categoryName.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q)
      );
    });
  }, [posts, searchQuery, statusFilter, catFilter]);

  const openNewArticle = () => {
    const defaultCat = effectiveCategories[0] || DEFAULT_BLOG_CATEGORIES[0];
    setEditorDirty(false);
    setEditorDraft({
      isNew: true,
      title: '',
      slug: '',
      slugTouched: false,
      excerpt: '',
      introduction: '',
      categoryId: defaultCat.id,
      tagsInput: '',
      coverImageUrl: '',
      coverImagePublicId: '',
      coverImageAlt: '',
      authorName: 'CHOUDHARY & SONS Editorial',
      status: 'draft',
      scheduledAt: '',
      publishedAt: '',
      featured: false,
      homepageOrder: posts.length + 1,
      blocks: [makeBlock('heading'), makeBlock('paragraph')],
      relatedProductIds: [],
      relatedCategorySlugs: [],
      ctaLabel: 'Request Bulk Quotation',
      ctaRoute: 'bulk-orders',
      seoTitle: '',
      seoDescription: '',
      canonicalUrl: '',
    });
  };

  const openEditArticle = (post: BlogPost) => {
    setEditorDirty(false);
    setEditorDraft({
      id: post.id,
      isNew: false,
      title: post.title,
      slug: post.slug,
      slugTouched: true,
      excerpt: post.excerpt,
      introduction: post.introduction,
      categoryId: post.categoryId,
      tagsInput: (post.tags || []).join(', '),
      coverImageUrl: post.coverImageUrl || '',
      coverImagePublicId: post.coverImagePublicId || '',
      coverImageAlt: post.coverImageAlt || '',
      authorName: post.authorName || 'CHOUDHARY & SONS Editorial',
      status: post.status,
      scheduledAt: post.scheduledAt || '',
      publishedAt: post.publishedAt || '',
      featured: post.featured,
      homepageOrder: post.homepageOrder || 99,
      blocks: post.blocks.length > 0 ? post.blocks.map((b) => ({ ...b })) : [makeBlock('paragraph')],
      relatedProductIds: [...(post.relatedProductIds || [])],
      relatedCategorySlugs: [...(post.relatedCategorySlugs || [])],
      ctaLabel: post.ctaLabel || 'Request Bulk Quotation',
      ctaRoute: post.ctaRoute || 'bulk-orders',
      seoTitle: post.seoTitle || '',
      seoDescription: post.seoDescription || '',
      canonicalUrl: post.canonicalUrl || '',
    });
  };

  const liveReadingMinutes = useMemo(() => {
    if (!editorDraft) return 1;
    return estimateReadingTimeMinutes(editorDraft.introduction, editorDraft.blocks);
  }, [editorDraft]);

  const buildPreviewPost = (draft: ArticleDraftState): BlogPost => {
    const matchedCat =
      effectiveCategories.find((c) => c.id === draft.categoryId) || effectiveCategories[0];
    return {
      id: draft.id || 'preview-article',
      postId: draft.id || 'preview-article',
      title: draft.title || 'Untitled Journal Article',
      slug: draft.slug || slugifyBlogSlug(draft.title || 'untitled'),
      excerpt: draft.excerpt,
      introduction: draft.introduction,
      categoryId: matchedCat.id,
      categoryName: matchedCat.name,
      categorySlug: matchedCat.slug,
      tags: draft.tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      coverImageUrl: draft.coverImageUrl,
      coverImagePublicId: draft.coverImagePublicId || undefined,
      coverImageAlt: draft.coverImageAlt || draft.title,
      authorName: draft.authorName || 'CHOUDHARY & SONS Editorial',
      status: draft.status,
      scheduledAt: draft.scheduledAt || null,
      publishedAt: draft.publishedAt || new Date().toISOString(),
      featured: draft.featured,
      homepageOrder: draft.homepageOrder,
      readingTimeMinutes: liveReadingMinutes,
      blocks: draft.blocks,
      relatedProductIds: draft.relatedProductIds,
      relatedCategorySlugs: draft.relatedCategorySlugs,
      ctaLabel: draft.ctaLabel,
      ctaRoute: draft.ctaRoute,
      seoTitle: draft.seoTitle || undefined,
      seoDescription: draft.seoDescription || undefined,
      canonicalUrl: draft.canonicalUrl || undefined,
    };
  };

  const handleSaveArticle = async (statusOverride?: BlogPostStatus) => {
    if (!editorDraft) return;
    if (!editorDraft.title.trim()) {
      onNotify('Article title is required before saving.');
      return;
    }
    const cleanSlug =
      slugifyBlogSlug(editorDraft.slug || editorDraft.title) ||
      `article-${Date.now().toString(36)}`;
    const matchedCat =
      effectiveCategories.find((c) => c.id === editorDraft.categoryId) || effectiveCategories[0];
    const nextStatus = statusOverride || editorDraft.status;

    setSavingPost(true);
    try {
      const resolvedPublishedAt =
        nextStatus === 'published'
          ? editorDraft.publishedAt || new Date().toISOString()
          : editorDraft.publishedAt || null;

      await saveBlogPostToFirestore(
        {
          id: editorDraft.id,
          postId: editorDraft.id,
          title: editorDraft.title.trim(),
          slug: cleanSlug,
          excerpt: editorDraft.excerpt.trim(),
          introduction: editorDraft.introduction.trim(),
          categoryId: matchedCat.id,
          categoryName: matchedCat.name,
          categorySlug: matchedCat.slug,
          tags: editorDraft.tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 16),
          coverImageUrl: editorDraft.coverImageUrl.trim(),
          coverImagePublicId: editorDraft.coverImagePublicId || undefined,
          coverImageAlt: (editorDraft.coverImageAlt || editorDraft.title).trim(),
          authorName: editorDraft.authorName.trim() || 'CHOUDHARY & SONS Editorial',
          status: nextStatus,
          scheduledAt: nextStatus === 'scheduled' ? editorDraft.scheduledAt || null : null,
          publishedAt: resolvedPublishedAt,
          featured: editorDraft.featured,
          homepageOrder: Math.max(1, Number(editorDraft.homepageOrder) || 99),
          readingTimeMinutes: liveReadingMinutes,
          blocks: editorDraft.blocks,
          relatedProductIds: editorDraft.relatedProductIds,
          relatedCategorySlugs: editorDraft.relatedCategorySlugs,
          ctaLabel: editorDraft.ctaLabel.trim() || undefined,
          ctaRoute: editorDraft.ctaRoute,
          seoTitle: editorDraft.seoTitle.trim() || undefined,
          seoDescription: editorDraft.seoDescription.trim() || undefined,
          canonicalUrl: editorDraft.canonicalUrl.trim() || undefined,
        },
        editorDraft.isNew
      );

      setEditorDirty(false);
      setEditorDraft(null);
      onNotify(
        nextStatus === 'published'
          ? `Published "${editorDraft.title.trim()}" to Uniform Journal.`
          : nextStatus === 'scheduled'
            ? `Scheduled "${editorDraft.title.trim()}" cleanly.`
            : `Saved "${editorDraft.title.trim()}" as Draft.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save journal article.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleQuickToggleStatus = async (post: BlogPost) => {
    const nextStatus: BlogPostStatus = post.status === 'published' ? 'draft' : 'published';
    try {
      await saveBlogPostToFirestore(
        {
          ...post,
          status: nextStatus,
          publishedAt:
            nextStatus === 'published'
              ? post.publishedAt || new Date().toISOString()
              : post.publishedAt,
        },
        false
      );
      onNotify(
        nextStatus === 'published'
          ? `Published "${post.title}".`
          : `Moved "${post.title}" back to Draft.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleToggleFeatured = async (post: BlogPost) => {
    try {
      await saveBlogPostToFirestore({ ...post, featured: !post.featured }, false);
      onNotify(post.featured ? 'Removed from featured slots.' : 'Marked as Featured article.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update featured flag.');
    }
  };

  const handleDuplicatePost = async (post: BlogPost) => {
    const suffix = Date.now().toString(36).slice(-4);
    try {
      await saveBlogPostToFirestore(
        {
          ...post,
          id: undefined,
          postId: undefined,
          title: `${post.title} (Copy)`,
          slug: slugifyBlogSlug(`${post.slug}-${suffix}`),
          status: 'draft',
          featured: false,
          publishedAt: null,
        },
        true
      );
      onNotify(`Duplicated "${post.title}" as Draft.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to duplicate article.');
    }
  };

  const handleConfirmDeletePost = async () => {
    if (!confirmDeletePost) return;
    try {
      if (confirmDeletePost.coverImagePublicId) {
        try {
          await deleteImageFromCloudinary(confirmDeletePost.coverImagePublicId);
        } catch {
          // non-fatal cleanup
        }
      }
      await deleteBlogPostFromFirestore(confirmDeletePost.id);
      onNotify(`Deleted "${confirmDeletePost.title}".`);
      setConfirmDeletePost(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSeedJournal = async () => {
    setSeeding(true);
    try {
      await seedInitialJournalDataToFirestore();
      onNotify('Seeded 10 Uniform Journal categories and 3 starter industry articles to Firestore.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Seeding journal failed.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catModal || !catModal.name.trim()) return;
    setSavingCat(true);
    try {
      await saveBlogCategoryToFirestore(
        {
          id: catModal.id,
          name: catModal.name.trim(),
          slug: slugifyBlogSlug(catModal.slug || catModal.name),
          description: catModal.description.trim(),
          sortOrder: catModal.sortOrder,
          active: catModal.active,
        },
        catModal.isNew
      );
      setCatModal(null);
      onNotify(catModal.isNew ? 'Journal category created.' : 'Journal category updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSavingCat(false);
    }
  };

  // ARTICLE COMPOSER VIEW
  if (editorDraft) {
    const seoTitleDisplay =
      editorDraft.seoTitle.trim() || `${editorDraft.title || 'Article Title'} | CHOUDHARY & SONS`;
    const seoDescDisplay =
      editorDraft.seoDescription.trim() ||
      editorDraft.excerpt.trim() ||
      'Industry uniform guide from CHOUDHARY & SONS.';
    const cleanSlugDisplay = slugifyBlogSlug(editorDraft.slug || editorDraft.title || 'article');

    return (
      <div className="space-y-6 max-w-6xl">
        {/* Top Editor Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setEditorDraft(null);
                setEditorDirty(false);
              }}
              className="px-3.5 py-2 border border-[#D4D4D4] text-xs font-medium hover:border-black cursor-pointer"
            >
              &larr; Back to Articles
            </button>
            <div>
              <h1 className="font-display text-xl font-semibold text-black">
                {editorDraft.isNew ? 'Write New Journal Article' : 'Edit Journal Article'}
              </h1>
              <p className="text-[11px] font-mono text-neutral-500">
                /journal/{cleanSlugDisplay} &middot; {liveReadingMinutes} min read
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D4D4] bg-white text-xs font-semibold uppercase tracking-[0.12em] hover:border-black cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Live Preview</span>
            </button>
            <button
              type="button"
              disabled={savingPost}
              onClick={() => void handleSaveArticle('draft')}
              className="px-4 py-2 border border-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={savingPost}
              onClick={() => void handleSaveArticle('published')}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingPost ? 'Saving...' : 'Publish Article'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLS: Title, Cover, Intro & Content Blocks */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-black mb-1">
                  Article Headline *
                </label>
                <input
                  type="text"
                  value={editorDraft.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setEditorDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            title: nextTitle,
                            slug: prev.slugTouched ? prev.slug : slugifyBlogSlug(nextTitle),
                          }
                        : prev
                    );
                    setEditorDirty(true);
                  }}
                  placeholder="e.g., How to Choose the Right GSM Fabric for Corporate Shirts"
                  className="w-full px-3.5 py-2.5 text-base font-medium border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-black mb-1">URL Slug</label>
                  <input
                    type="text"
                    value={editorDraft.slug}
                    onChange={(e) => {
                      setEditorDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              slug: slugifyBlogSlug(e.target.value),
                              slugTouched: true,
                            }
                          : prev
                      );
                      setEditorDirty(true);
                    }}
                    className="w-full px-3 py-2 text-xs font-mono border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">Author Byline</label>
                  <input
                    type="text"
                    value={editorDraft.authorName}
                    onChange={(e) => {
                      setEditorDraft((p) => (p ? { ...p, authorName: e.target.value } : p));
                      setEditorDirty(true);
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-black mb-1">
                  Summary Excerpt (Shown on Journal Grid &amp; Homepage)
                </label>
                <textarea
                  rows={2}
                  value={editorDraft.excerpt}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, excerpt: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  placeholder="Concise 1-2 sentence overview of what buyers will learn..."
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-black mb-1">
                  Lead Introduction Paragraph
                </label>
                <textarea
                  rows={3}
                  value={editorDraft.introduction}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, introduction: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>
            </div>

            {/* Cover Image Card */}
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-black">
                  Featured Cover Image (Cloudinary · choudhary-sons/journal/)
                </h2>
                {editorDraft.coverImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditorDraft((p) =>
                        p ? { ...p, coverImageUrl: '', coverImagePublicId: '' } : p
                      );
                      setEditorDirty(true);
                    }}
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remove Cover
                  </button>
                )}
              </div>

              {editorDraft.coverImageUrl && (
                <div className="aspect-[16/9] max-h-60 w-full overflow-hidden border border-[#E5E5E5] bg-[#FAFAFA]">
                  <img
                    src={editorDraft.coverImageUrl}
                    alt={editorDraft.coverImageAlt || editorDraft.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingImageKey === 'cover' ? 'Uploading...' : 'Upload Cover Image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setUploadingImageKey('cover');
                      try {
                        const asset = await uploadImageToCloudinary('journal', file);
                        setEditorDraft((p) =>
                          p
                            ? {
                                ...p,
                                coverImageUrl: asset.url,
                                coverImagePublicId: asset.publicId,
                              }
                            : p
                        );
                        setEditorDirty(true);
                        onNotify('Cover photograph uploaded to Cloudinary.');
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'Cover upload failed.');
                      } finally {
                        setUploadingImageKey(null);
                      }
                    }}
                  />
                </label>

                <input
                  type="url"
                  value={editorDraft.coverImageUrl}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, coverImageUrl: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  placeholder="Or paste HTTPS image URL..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D4D4D4]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-black mb-1">
                  Cover Image Alt Text (SEO &amp; Accessibility)
                </label>
                <input
                  type="text"
                  value={editorDraft.coverImageAlt}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, coverImageAlt: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  placeholder="Describe the garment or textile photograph..."
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4]"
                />
              </div>
            </div>

            {/* Structured Content Blocks Composer */}
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-black">
                    Article Content Blocks ({editorDraft.blocks.length})
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    Headings automatically build the reader&apos;s Table of Contents.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['heading', '+ Heading'],
                      ['paragraph', '+ Paragraph'],
                      ['list', '+ Bullet List'],
                      ['image', '+ Image'],
                      ['quote', '+ Quote'],
                      ['cta', '+ CTA Callout'],
                    ] as Array<[BlogBlockType, string]>
                  ).map(([bType, label]) => (
                    <button
                      key={bType}
                      type="button"
                      onClick={() => {
                        setEditorDraft((p) =>
                          p ? { ...p, blocks: [...p.blocks, makeBlock(bType)] } : p
                        );
                        setEditorDirty(true);
                      }}
                      className="px-2.5 py-1.5 border border-[#D4D4D4] bg-[#FAFAFA] text-[11px] font-mono hover:border-black cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {editorDraft.blocks.map((block, idx) => (
                  <div key={block.id} className="border border-[#E2E2E2] bg-[#FAFAFA] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] px-2 py-0.5 bg-black text-white">
                        {idx + 1} · {block.type}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...editorDraft.blocks];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx - 1, 0, moved);
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          className="p-1 border border-[#D4D4D4] bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === editorDraft.blocks.length - 1}
                          onClick={() => {
                            const next = [...editorDraft.blocks];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx + 1, 0, moved);
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          className="p-1 border border-[#D4D4D4] bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditorDraft((p) =>
                              p ? { ...p, blocks: p.blocks.filter((b) => b.id !== block.id) } : p
                            );
                            setEditorDirty(true);
                          }}
                          className="p-1 border border-[#D4D4D4] bg-white text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {block.type === 'heading' && (
                      <div className="flex gap-2">
                        <select
                          value={block.headingLevel || 'h2'}
                          onChange={(e) => {
                            const next = [...editorDraft.blocks];
                            next[idx] = { ...block, headingLevel: e.target.value as 'h2' | 'h3' };
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          className="px-2.5 py-2 text-xs font-mono border border-[#D4D4D4] bg-white"
                        >
                          <option value="h2">H2</option>
                          <option value="h3">H3</option>
                        </select>
                        <input
                          type="text"
                          value={block.text || ''}
                          onChange={(e) => {
                            const next = [...editorDraft.blocks];
                            next[idx] = { ...block, text: e.target.value };
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          placeholder="Section heading..."
                          className="flex-1 px-3 py-2 text-sm font-medium bg-white border border-[#D4D4D4]"
                        />
                      </div>
                    )}

                    {block.type === 'paragraph' && (
                      <textarea
                        rows={4}
                        value={block.text || ''}
                        onChange={(e) => {
                          const next = [...editorDraft.blocks];
                          next[idx] = { ...block, text: e.target.value };
                          setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                          setEditorDirty(true);
                        }}
                        placeholder="Write editorial body paragraph..."
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D4]"
                      />
                    )}

                    {block.type === 'list' && (
                      <textarea
                        rows={4}
                        value={(block.items || []).join('\n')}
                        onChange={(e) => {
                          const next = [...editorDraft.blocks];
                          next[idx] = { ...block, items: e.target.value.split('\n') };
                          setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                          setEditorDirty(true);
                        }}
                        placeholder="One bullet point per line..."
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D4]"
                      />
                    )}

                    {block.type === 'quote' && (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={block.text || ''}
                          onChange={(e) => {
                            const next = [...editorDraft.blocks];
                            next[idx] = { ...block, text: e.target.value };
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          placeholder="Highlight quote text..."
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D4]"
                        />
                        <input
                          type="text"
                          value={block.attribution || ''}
                          onChange={(e) => {
                            const next = [...editorDraft.blocks];
                            next[idx] = { ...block, attribution: e.target.value };
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          placeholder="Source / Workshop attribution"
                          className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                        />
                      </div>
                    )}

                    {block.type === 'image' && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.1em] cursor-pointer">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>
                              {uploadingImageKey === block.id ? 'Uploading...' : 'Upload Image'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                setUploadingImageKey(block.id);
                                try {
                                  const asset = await uploadImageToCloudinary('journal', file);
                                  const next = [...editorDraft.blocks];
                                  next[idx] = {
                                    ...block,
                                    imageUrl: asset.url,
                                    imagePublicId: asset.publicId,
                                  };
                                  setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                                  setEditorDirty(true);
                                } catch (err) {
                                  onNotify(
                                    err instanceof Error ? err.message : 'Block image upload failed.'
                                  );
                                } finally {
                                  setUploadingImageKey(null);
                                }
                              }}
                            />
                          </label>
                          <input
                            type="url"
                            value={block.imageUrl || ''}
                            onChange={(e) => {
                              const next = [...editorDraft.blocks];
                              next[idx] = { ...block, imageUrl: e.target.value };
                              setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                              setEditorDirty(true);
                            }}
                            placeholder="Image URL..."
                            className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={block.imageAlt || ''}
                            onChange={(e) => {
                              const next = [...editorDraft.blocks];
                              next[idx] = { ...block, imageAlt: e.target.value };
                              setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                              setEditorDirty(true);
                            }}
                            placeholder="Image alt text"
                            className="px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                          />
                          <input
                            type="text"
                            value={block.imageCaption || ''}
                            onChange={(e) => {
                              const next = [...editorDraft.blocks];
                              next[idx] = { ...block, imageCaption: e.target.value };
                              setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                              setEditorDirty(true);
                            }}
                            placeholder="Optional caption"
                            className="px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                          />
                        </div>
                      </div>
                    )}

                    {block.type === 'cta' && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={block.text || ''}
                          onChange={(e) => {
                            const next = [...editorDraft.blocks];
                            next[idx] = { ...block, text: e.target.value };
                            setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                            setEditorDirty(true);
                          }}
                          placeholder="Callout message..."
                          className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={block.ctaLabel || ''}
                            onChange={(e) => {
                              const next = [...editorDraft.blocks];
                              next[idx] = { ...block, ctaLabel: e.target.value };
                              setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                              setEditorDirty(true);
                            }}
                            placeholder="Button Label"
                            className="px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                          />
                          <select
                            value={block.ctaRoute || 'bulk-orders'}
                            onChange={(e) => {
                              const next = [...editorDraft.blocks];
                              next[idx] = { ...block, ctaRoute: e.target.value as PageRoute };
                              setEditorDraft((p) => (p ? { ...p, blocks: next } : p));
                              setEditorDirty(true);
                            }}
                            className="px-3 py-1.5 text-xs bg-white border border-[#D4D4D4]"
                          >
                            <option value="bulk-orders">Bulk Orders Page</option>
                            <option value="custom-uniforms">Custom Uniforms Studio</option>
                            <option value="products">Products Catalog</option>
                            <option value="contact">Contact Page</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS: Publishing, Categorization, Related Links & SEO */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-black">
                Publishing &amp; Homepage Slot
              </h2>

              <div>
                <label className="block text-xs font-medium text-black mb-1">Status</label>
                <select
                  value={editorDraft.status}
                  onChange={(e) => {
                    setEditorDraft((p) =>
                      p ? { ...p, status: e.target.value as BlogPostStatus } : p
                    );
                    setEditorDirty(true);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D4] bg-white"
                >
                  <option value="draft">Draft (Hidden)</option>
                  <option value="published">Published (Live &amp; Sitemap)</option>
                  <option value="scheduled">Scheduled (Private Until Published)</option>
                </select>
              </div>

              {editorDraft.status === 'scheduled' && (
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Scheduled Target Date
                  </label>
                  <input
                    type="datetime-local"
                    value={editorDraft.scheduledAt ? editorDraft.scheduledAt.slice(0, 16) : ''}
                    onChange={(e) => {
                      setEditorDraft((p) =>
                        p ? { ...p, scheduledAt: e.target.value } : p
                      );
                      setEditorDirty(true);
                    }}
                    className="w-full px-3 py-2 text-xs border border-[#D4D4D4]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-black mb-1">Category</label>
                <select
                  value={editorDraft.categoryId}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, categoryId: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D4] bg-white"
                >
                  {effectiveCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-black mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={editorDraft.tagsInput}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, tagsInput: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  placeholder="GSM, Corporate Shirt, Embroidery"
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorDraft.featured}
                    onChange={(e) => {
                      setEditorDraft((p) => (p ? { ...p, featured: e.target.checked } : p));
                      setEditorDirty(true);
                    }}
                    className="h-4 w-4 accent-black"
                  />
                  <span>Featured Article</span>
                </label>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500">
                    Homepage Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={editorDraft.homepageOrder}
                    onChange={(e) => {
                      setEditorDraft((p) =>
                        p ? { ...p, homepageOrder: Number(e.target.value) || 99 } : p
                      );
                      setEditorDirty(true);
                    }}
                    className="w-full px-2.5 py-1 text-xs font-mono border border-[#D4D4D4]"
                  />
                </div>
              </div>
            </div>

            {/* Related Products & Categories */}
            <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-black">
                Cross-Linked Products &amp; CTA
              </h2>

              <div>
                <label className="block text-xs font-medium text-black mb-1.5">
                  Related Uniform Divisions
                </label>
                <div className="max-h-32 overflow-y-auto border border-[#EAEAEA] p-2.5 space-y-1.5">
                  {catalogCategories.map((cat) => {
                    const checked = editorDraft.relatedCategorySlugs.includes(cat.slug);
                    return (
                      <label key={cat.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...editorDraft.relatedCategorySlugs, cat.slug]
                              : editorDraft.relatedCategorySlugs.filter((s) => s !== cat.slug);
                            setEditorDraft((p) => (p ? { ...p, relatedCategorySlugs: next } : p));
                            setEditorDirty(true);
                          }}
                          className="accent-black"
                        />
                        <span className="truncate">{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-black mb-1.5">
                  Related Products (up to 4 shown)
                </label>
                <div className="max-h-36 overflow-y-auto border border-[#EAEAEA] p-2.5 space-y-1.5">
                  {products.slice(0, 24).map((prod) => {
                    const checked = editorDraft.relatedProductIds.includes(prod.id);
                    return (
                      <label key={prod.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...editorDraft.relatedProductIds, prod.id].slice(0, 8)
                              : editorDraft.relatedProductIds.filter((id) => id !== prod.id);
                            setEditorDraft((p) => (p ? { ...p, relatedProductIds: next } : p));
                            setEditorDirty(true);
                          }}
                          className="accent-black"
                        />
                        <span className="truncate">{prod.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={editorDraft.ctaLabel}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, ctaLabel: e.target.value } : p));
                    setEditorDirty(true);
                  }}
                  placeholder="Bottom CTA Button Label"
                  className="px-3 py-2 text-xs border border-[#D4D4D4]"
                />
                <select
                  value={editorDraft.ctaRoute}
                  onChange={(e) => {
                    setEditorDraft((p) => (p ? { ...p, ctaRoute: e.target.value as PageRoute } : p));
                    setEditorDirty(true);
                  }}
                  className="px-3 py-2 text-xs border border-[#D4D4D4] bg-white"
                >
                  <option value="bulk-orders">Destination: Bulk Orders</option>
                  <option value="custom-uniforms">Destination: Custom Uniforms Studio</option>
                  <option value="products">Destination: Products Catalog</option>
                  <option value="contact">Destination: Contact Page</option>
                </select>
              </div>
            </div>

            {/* SEO & SERP Google Snippet Preview */}
            <div className="bg-white border border-[#E5E5E5] p-5 space-y-3.5">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-black inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>SEO &amp; Search Snippet</span>
              </h2>

              <input
                type="text"
                value={editorDraft.seoTitle}
                onChange={(e) => {
                  setEditorDraft((p) => (p ? { ...p, seoTitle: e.target.value } : p));
                  setEditorDirty(true);
                }}
                placeholder="Custom SEO Title (max 160 chars)"
                className="w-full px-3 py-2 text-xs border border-[#D4D4D4]"
              />

              <textarea
                rows={3}
                value={editorDraft.seoDescription}
                onChange={(e) => {
                  setEditorDraft((p) => (p ? { ...p, seoDescription: e.target.value } : p));
                  setEditorDirty(true);
                }}
                placeholder="Meta Description for Google Search (140–160 chars recommended)..."
                className="w-full px-3 py-2 text-xs border border-[#D4D4D4]"
              />

              <div className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA] space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-400">
                  Google SERP Preview
                </p>
                <p className="text-[11px] text-neutral-600 truncate">
                  choudharyandsons.co.in &rsaquo; journal &rsaquo; {cleanSlugDisplay}
                </p>
                <p className="text-sm font-medium text-[#1A0DAB] leading-snug line-clamp-1">
                  {seoTitleDisplay}
                </p>
                <p className="text-xs text-[#4D5156] line-clamp-2 leading-relaxed">
                  {seoDescDisplay}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Height Live Article Preview Modal */}
        {previewOpen && (
          <div className="fixed inset-0 z-[110] bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-5xl max-h-[92vh] overflow-y-auto relative border border-black shadow-2xl">
              <div className="sticky top-0 z-20 bg-black text-white px-5 py-3 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-[0.14em]">
                  Live Article Preview
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] cursor-pointer"
                >
                  <X className="w-4 h-4" /> Close
                </button>
              </div>
              <JournalArticlePage
                post={buildPreviewPost(editorDraft)}
                allPublishedPosts={posts.filter((p) => p.status === 'published')}
                products={products}
                categories={catalogCategories}
                currencySymbol={brandSettings.currencySymbol}
                monogramUrl={
                  brandSettings.brandIdentity?.monogramDarkUrl || OFFICIAL_MONOGRAM_DARK_URL
                }
                onSelectPost={() => {}}
                onSelectCategory={() => {}}
                onSelectProduct={() => {}}
                onQuickView={() => {}}
                onQuickAdd={() => {}}
                onNavigate={() => {}}
                isPreview
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // MAIN STUDIO LIST VIEW
  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-black">
            Blog &amp; Uniform Journal Studio
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Publish fabric guides, uniform standards, and industry briefs directly to /journal and /sitemap.xml.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {posts.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedJournal()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-black bg-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-100 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Seeding...' : 'Seed 10 Categories & 3 Starter Posts'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNewArticle}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Write New Article</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E5E5]">
        <button
          type="button"
          onClick={() => setSubTab('articles')}
          className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
            subTab === 'articles'
              ? 'border-black text-black'
              : 'border-transparent text-neutral-500 hover:text-black'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            Articles ({posts.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('categories')}
          className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
            subTab === 'categories'
              ? 'border-black text-black'
              : 'border-transparent text-neutral-500 hover:text-black'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            Journal Categories ({effectiveCategories.length})
          </span>
        </button>
      </div>

      {subTab === 'articles' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, slug, excerpt..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#D4D4D4] bg-white focus:border-black focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'published', 'draft', 'scheduled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border cursor-pointer ${
                    statusFilter === st
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-neutral-700 border-[#D4D4D4]'
                  }`}
                >
                  {st}
                </button>
              ))}
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#D4D4D4] bg-white"
              >
                <option value="all">All Categories</option>
                {effectiveCategories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="bg-white border border-[#E5E5E5] p-12 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-neutral-400 mx-auto" />
              <p className="font-display text-base font-semibold text-black">
                {posts.length === 0
                  ? 'No Journal Articles Stored in Firestore Yet'
                  : 'No Articles Match Current Filters'}
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Click &ldquo;Seed 10 Categories &amp; 3 Starter Posts&rdquo; above to load ready-to-edit industry articles, or write your own original article.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
              {filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="w-20 h-14 bg-[#F5F5F4] border border-[#E5E5E5] shrink-0 overflow-hidden flex items-center justify-center">
                      {post.coverImageUrl ? (
                        <img
                          src={post.coverImageUrl}
                          alt={post.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={OFFICIAL_MONOGRAM_DARK_URL}
                          alt="CS"
                          className="w-7 h-7 object-contain opacity-60"
                        />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-mono uppercase tracking-[0.12em] px-2 py-0.5 border ${
                            post.status === 'published'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : post.status === 'scheduled'
                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                : 'bg-neutral-100 border-neutral-300 text-neutral-700'
                          }`}
                        >
                          {post.status}
                        </span>
                        <span className="text-[11px] font-mono text-neutral-500">
                          {post.categoryName} &middot; {post.readingTimeMinutes} min
                        </span>
                        {post.featured && (
                          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-black text-white">
                            Featured #{post.homepageOrder}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-black truncate">
                        {post.title}
                      </h3>
                      <p className="text-[11px] font-mono text-neutral-400 truncate">
                        /journal/{post.slug}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleFeatured(post)}
                      title={post.featured ? 'Unfeature' : 'Feature'}
                      className={`p-2 border text-xs cursor-pointer ${
                        post.featured
                          ? 'border-black bg-black text-white'
                          : 'border-[#D4D4D4] text-neutral-500 hover:border-black'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickToggleStatus(post)}
                      className="px-3 py-1.5 border border-[#D4D4D4] text-xs hover:border-black cursor-pointer"
                    >
                      {post.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditArticle(post)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-black bg-black text-white text-xs cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicatePost(post)}
                      title="Duplicate as Draft"
                      className="p-2 border border-[#D4D4D4] hover:border-black cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePost(post)}
                      title="Delete article"
                      className="p-2 border border-[#D4D4D4] text-red-600 hover:border-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* CATEGORIES MANAGER SUB-TAB */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-neutral-600">
              Manage editorial categories displayed as filters on /journal.
            </p>
            <button
              type="button"
              onClick={() =>
                setCatModal({
                  isNew: true,
                  name: '',
                  slug: '',
                  description: '',
                  sortOrder: effectiveCategories.length + 1,
                  active: true,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </div>

          <div className="bg-white border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
            {effectiveCategories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-neutral-400">#{cat.sortOrder}</span>
                    <h3 className="text-sm font-semibold text-black">{cat.name}</h3>
                    <span className="text-[11px] font-mono text-neutral-500">/{cat.slug}</span>
                    {!cat.active && (
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-neutral-100 text-neutral-600">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-600 mt-0.5">{cat.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCatModal({
                        isNew: false,
                        id: cat.id,
                        name: cat.name,
                        slug: cat.slug,
                        description: cat.description,
                        sortOrder: cat.sortOrder,
                        active: cat.active,
                      })
                    }
                    className="px-3 py-1.5 border border-[#D4D4D4] text-xs hover:border-black cursor-pointer"
                  >
                    Edit
                  </button>
                  {blogCategories.some((live) => live.id === cat.id) && (
                    <button
                      type="button"
                      onClick={() =>
                        void deleteBlogCategoryFromFirestore(cat.id)
                          .then(() => onNotify(`Deleted category "${cat.name}".`))
                          .catch((err) =>
                            onNotify(err instanceof Error ? err.message : 'Delete failed.')
                          )
                      }
                      className="p-1.5 border border-[#D4D4D4] text-red-600 hover:border-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Delete Article Confirmation Modal */}
      {confirmDeletePost && (
        <div className="fixed inset-0 z-[110] bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white border border-black max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-black">Delete Article?</h3>
            <p className="text-sm text-neutral-600">
              Permanently remove &ldquo;{confirmDeletePost.title}&rdquo;? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePost(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeletePost()}
                className="px-4 py-2 bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModal && (
        <div className="fixed inset-0 z-[110] bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white border border-black max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-black">
                {catModal.isNew ? 'Add Journal Category' : 'Edit Journal Category'}
              </h3>
              <button
                type="button"
                onClick={() => setCatModal(null)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={catModal.name}
                onChange={(e) =>
                  setCatModal({
                    ...catModal,
                    name: e.target.value,
                    slug: catModal.isNew ? slugifyBlogSlug(e.target.value) : catModal.slug,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Slug *</label>
              <input
                type="text"
                required
                value={catModal.slug}
                onChange={(e) =>
                  setCatModal({ ...catModal, slug: slugifyBlogSlug(e.target.value) })
                }
                className="w-full px-3 py-2 text-xs font-mono border border-[#D4D4D4]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Description</label>
              <textarea
                rows={2}
                value={catModal.description}
                onChange={(e) => setCatModal({ ...catModal, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Sort Order</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={catModal.sortOrder}
                  onChange={(e) =>
                    setCatModal({ ...catModal, sortOrder: Number(e.target.value) || 1 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D4D4D4]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catModal.active}
                  onChange={(e) => setCatModal({ ...catModal, active: e.target.checked })}
                  className="h-4 w-4 accent-black"
                />
                <span>Active on /journal</span>
              </label>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCatModal(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCat}
                className="px-5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                {savingCat ? 'Saving...' : 'Save Category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
