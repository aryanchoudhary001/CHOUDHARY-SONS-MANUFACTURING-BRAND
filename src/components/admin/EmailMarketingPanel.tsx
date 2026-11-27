import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  Mail,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  BUILTIN_EMAIL_TEMPLATES,
  CUSTOMER_ATTRACTION_PRESETS,
  DEFAULT_NEWSLETTER_CONFIG,
  EMAIL_SEGMENTS,
  evaluateMarketingContacts,
  filterContactsBySegment,
  generateCampaignPreviewHtml,
} from '../../lib/emailTemplates';
import {
  deleteCampaignFromFirestore,
  isStrictEmailAddress,
  normalizeAudienceType,
  normalizeCampaignType,
  saveCampaignToFirestore,
  saveEmailTemplatesConfigToFirestore,
  saveNewsletterConfigToFirestore,
} from '../../lib/firestoreService';
import {
  BrandSettings,
  CampaignStatus,
  CampaignType,
  Category,
  CustomerProfile,
  EmailAudienceType,
  EmailBlockType,
  EmailCampaign,
  EmailContentBlock,
  EmailSegmentId,
  EmailTemplateItem,
  Enquiry,
  HeroBanner,
  NewsletterConfig,
  NewsletterSubscriber,
  Product,
  UnsubscribeEvent,
} from '../../types';
import { CloudinaryImagePickerModal } from './CloudinaryImagePickerModal';

interface EmailMarketingPanelProps {
  adminEmail: string;
  customers: CustomerProfile[];
  newsletterSubscribers?: NewsletterSubscriber[];
  enquiries?: Enquiry[];
  products: Product[];
  categories?: Category[];
  banners?: HeroBanner[];
  campaigns: EmailCampaign[];
  unsubscribeEvents: UnsubscribeEvent[];
  brandSettings: BrandSettings;
}

const DEFAULT_SENDER_NAME = 'CHOUDHARY & SONS';
const DEFAULT_SENDER_EMAIL = 'choudharyandsons.co@gmail.com';
const DEFAULT_REPLY_TO_EMAIL = 'choudharyandsons.co@gmail.com';

function resolveValidReplyTo(
  brandContactEmail?: string | null,
  statusReplyTo?: string | null
): string {
  if (isStrictEmailAddress(brandContactEmail)) return brandContactEmail.trim();
  if (isStrictEmailAddress(statusReplyTo)) return statusReplyTo.trim();
  return DEFAULT_REPLY_TO_EMAIL;
}

async function fetchWithClientTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 20_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out while waiting for email server response.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

interface EmailServiceStatus {
  reachable?: boolean;
  configured: boolean;
  connected?: boolean;
  providerReachable?: boolean;
  providerAuthenticated?: boolean;
  senderVerified?: boolean | null;
  statusMessage?: string;
  configWarnings?: string[];
  provider: 'Brevo' | 'Resend' | 'None' | string;
  hasApiKey?: boolean;
  fromEmailConfigured?: boolean;
  fromEmailValid?: boolean;
  fromAddress: string;
  fromName: string;
  replyToConfigured?: boolean;
  replyToValid?: boolean;
  replyToAddress?: string;
  missingEnvVars?: string[];
  freeTierSummary: string;
  capabilities?: {
    scheduling?: boolean;
    testMode?: boolean;
    openClickTracking?: string;
  };
  requestId?: string;
}

type EmailWorkspaceTab = 'builder' | 'templates' | 'audience' | 'history' | 'diagnostics';

const CAMPAIGN_TYPES: CampaignType[] = [
  'New Product Launch',
  'New Collection Launch',
  'Corporate Uniform Campaign',
  'New Customer Welcome',
  'Best Sellers',
  'Seasonal Offer',
  'Custom Uniform Enquiry',
  'Product Announcement',
  'Minimal Editorial',
  'Festival Offer',
  'Seasonal Collection',
  'Exclusive Discount',
  'Bulk Institutional Offer',
  'Catalogue Announcement',
  'Re-engagement',
  'Brand Update',
];

const BLOCK_TYPE_OPTIONS: Array<{ type: EmailBlockType; label: string }> = [
  { type: 'heading', label: 'Section Heading' },
  { type: 'paragraph', label: 'Editorial Text' },
  { type: 'image', label: 'Full-Width Image' },
  { type: 'image-text', label: 'Image + Text Feature' },
  { type: 'multi-image', label: 'Multi-Image Grid' },
  { type: 'promo-banner', label: 'Dark Promo Banner' },
  { type: 'coupon', label: 'Discount / Code Box' },
  { type: 'cta', label: 'Action Button' },
];

async function parseApiJsonResponse(
  res: Response
): Promise<{ parsed: Record<string, unknown> | null; rawText: string; parseError: string | null }> {
  const rawText = await res.text();
  if (!rawText) {
    return { parsed: {}, rawText: '', parseError: null };
  }
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    return { parsed, rawText, parseError: null };
  } catch {
    return {
      parsed: null,
      rawText,
      parseError: `Server returned non-JSON response (HTTP ${res.status}): ${rawText
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180)}`,
    };
  }
}

function formatCampaignSaveError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message.trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const info = JSON.parse(raw) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (info && typeof info.error === 'string') {
        const op = info.operationType || 'write';
        const path = info.path || 'campaigns';
        const permHint = /permission|insufficient/i.test(info.error)
          ? ' Ensure you are signed in with a verified administrator account and all campaign fields pass validation.'
          : '';
        return `${info.error} (operation: ${op}, path: ${path}).${permHint}`;
      }
    } catch {
      // Fall back to raw error message below
    }
  }
  return raw || fallback;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatStatusBadge(status: CampaignStatus): string {
  switch (status) {
    case 'Sent':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Partially Sent':
      return 'bg-amber-50 text-amber-800 border-amber-300';
    case 'Scheduled':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Test Sent':
      return 'bg-neutral-900 text-white border-neutral-900';
    case 'Sending':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Failed':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'Draft':
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-300';
  }
}

export const EmailMarketingPanel: React.FC<EmailMarketingPanelProps> = ({
  adminEmail,
  customers,
  newsletterSubscribers = [],
  enquiries = [],
  products,
  categories = [],
  banners = [],
  campaigns,
  unsubscribeEvents,
  brandSettings,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<EmailWorkspaceTab>('builder');

  const [emailStatus, setEmailStatus] = useState<EmailServiceStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Campaign Builder Fields
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CampaignType>('New Product Launch');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [senderName, setSenderName] = useState(DEFAULT_SENDER_NAME);
  const [replyTo, setReplyTo] = useState(() =>
    resolveValidReplyTo(brandSettings.contactEmail, null)
  );
  const replyToTouchedRef = useRef(false);
  const actionLockRef = useRef(false);
  const [heading, setHeading] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [bannerImagePublicId, setBannerImagePublicId] = useState('');
  const [offerDetails, setOfferDetails] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore Collection');
  const [ctaUrl, setCtaUrl] = useState(() => `${window.location.origin}/products`);
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<EmailContentBlock[]>([]);
  const [scheduledLocal, setScheduledLocal] = useState('');

  // Audience targeting
  const [audienceType, setAudienceType] = useState<EmailAudienceType>('all-eligible');
  const [segmentId, setSegmentId] = useState<EmailSegmentId>('all-eligible');
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [audienceSearch, setAudienceSearch] = useState('');

  // Test email state
  const [testRecipientMode, setTestRecipientMode] = useState<'admin' | 'custom'>('admin');
  const [customTestEmail, setCustomTestEmail] = useState('');
  const [lastLocalTest, setLastLocalTest] = useState<{
    at: string;
    recipient: string;
    provider: string;
  } | null>(null);

  // Preview & Pickers
  const [showPreview, setShowPreview] = useState(true);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [productSearch, setProductSearch] = useState('');
  const [pickerContext, setPickerContext] = useState<
    | null
    | { target: 'hero-banner' }
    | { target: 'block-image'; blockId: string }
    | { target: 'block-multi'; blockId: string }
  >(null);

  // Modals & Action states
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [inspectCampaign, setInspectCampaign] = useState<EmailCampaign | null>(null);
  const [templateSaveName, setTemplateSaveName] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  // Storefront Newsletter Settings state
  const [nlConfig, setNlConfig] = useState<NewsletterConfig>(() => ({
    ...DEFAULT_NEWSLETTER_CONFIG,
    ...(brandSettings.newsletterConfig || {}),
  }));
  const [savingNlConfig, setSavingNlConfig] = useState(false);

  useEffect(() => {
    setNlConfig({
      ...DEFAULT_NEWSLETTER_CONFIG,
      ...(brandSettings.newsletterConfig || {}),
    });
  }, [brandSettings.newsletterConfig]);

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setStatusError('Administrator session token unavailable.');
        return;
      }
      const res = await fetchWithClientTimeout(
        '/api/email/status',
        {
          headers: { Authorization: `Bearer ${token}` },
        },
        15_000
      );
      const { parsed, parseError } = await parseApiJsonResponse(res);
      if (parseError) {
        setStatusError(parseError);
        setEmailStatus(null);
        return;
      }
      if (!res.ok) {
        setStatusError(
          (parsed?.error as string) || `Status endpoint responded with HTTP ${res.status}`
        );
        setEmailStatus(null);
        return;
      }
      const statusData = parsed as unknown as EmailServiceStatus;
      setEmailStatus(statusData);
      if (!editingId && !replyToTouchedRef.current) {
        setReplyTo(resolveValidReplyTo(brandSettings.contactEmail, statusData.replyToAddress));
      }
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to reach /api/email/status endpoint.'
      );
      setEmailStatus(null);
    } finally {
      setStatusLoading(false);
    }
  }, [brandSettings.contactEmail, editingId]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  // Unified compliance-evaluated audience
  const contactEval = useMemo(
    () =>
      evaluateMarketingContacts({
        customers,
        newsletterSubscribers,
        enquiries,
        unsubscribeEvents,
      }),
    [customers, newsletterSubscribers, enquiries, unsubscribeEvents]
  );

  const segmentCounts = useMemo(() => {
    const map: Record<EmailSegmentId, number> = {
      'all-eligible': contactEval.eligibleContacts.length,
      'new-subscribers': 0,
      'existing-customers': 0,
      'corporate-enquiries': 0,
      'healthcare-enquiries': 0,
      'industrial-enquiries': 0,
      'formal-wear-interest': 0,
      'opted-in-offers': 0,
      'opted-in-product-updates': 0,
      'opted-in-new-collections': 0,
    };
    EMAIL_SEGMENTS.forEach((seg) => {
      map[seg.id] = filterContactsBySegment(contactEval.eligibleContacts, seg.id).length;
    });
    return map;
  }, [contactEval.eligibleContacts]);

  const targetRecipients = useMemo(() => {
    if (audienceType === 'all-eligible') {
      return contactEval.eligibleContacts;
    }
    if (audienceType === 'segment' || audienceType === 'opted-in-group') {
      return filterContactsBySegment(contactEval.eligibleContacts, segmentId);
    }
    const pickedSet = new Set(selectedEmails.map((e) => e.toLowerCase()));
    return contactEval.eligibleContacts.filter((c) => pickedSet.has(c.email.toLowerCase()));
  }, [audienceType, segmentId, selectedEmails, contactEval.eligibleContacts]);

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  const filteredPickerProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return publishedProducts;
    return publishedProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
    );
  }, [publishedProducts, productSearch]);

  const selectedProducts = useMemo(
    () =>
      featuredProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 8),
    [products, featuredProductIds]
  );

  const customTemplates = useMemo(
    () => (brandSettings.emailTemplates || []).filter((t) => !t.isBuiltIn),
    [brandSettings.emailTemplates]
  );
  const allTemplates = useMemo(
    () => [...BUILTIN_EMAIL_TEMPLATES, ...customTemplates],
    [customTemplates]
  );

  const latestRecordedTest = useMemo(() => {
    if (lastLocalTest) return lastLocalTest;
    const found = campaigns.find((c) => c.lastTestAt);
    if (!found || !found.lastTestAt) return null;
    return {
      at: found.lastTestAt,
      recipient: found.lastTestRecipient || adminEmail,
      provider: found.providerUsed || 'Unknown',
    };
  }, [lastLocalTest, campaigns, adminEmail]);

  const latestCampaignFailure = useMemo(
    () => campaigns.find((c) => c.status === 'Failed' || Boolean(c.lastError)) || null,
    [campaigns]
  );

  const previewHtml = useMemo(
    () =>
      generateCampaignPreviewHtml({
        campaign: {
          type,
          heading: heading || title || 'Your Campaign Headline',
          bodyText:
            bodyText ||
            'Write your campaign copy on the left to preview live inbox layout for CHOUDHARY & SONS.',
          bannerImageUrl,
          offerDetails,
          discountCode,
          featuredProductIds,
          blocks,
          ctaLabel,
          ctaUrl,
        },
        products,
        currencySymbol: brandSettings.currencySymbol || '₹',
        officeAddress: brandSettings.officeAddress,
        contactEmail: brandSettings.contactEmail,
        contactPhone: brandSettings.contactPhone,
      }),
    [
      type,
      heading,
      title,
      bodyText,
      bannerImageUrl,
      offerDetails,
      discountCode,
      featuredProductIds,
      blocks,
      ctaLabel,
      ctaUrl,
      products,
      brandSettings,
    ]
  );

  const resetForm = () => {
    replyToTouchedRef.current = false;
    setEditingId(null);
    setTitle('');
    setType('New Product Launch');
    setSubject('');
    setPreviewText('');
    setSenderName(emailStatus?.fromName || DEFAULT_SENDER_NAME);
    setReplyTo(resolveValidReplyTo(brandSettings.contactEmail, emailStatus?.replyToAddress));
    setHeading('');
    setBodyText('');
    setBannerImageUrl('');
    setBannerImagePublicId('');
    setOfferDetails('');
    setDiscountCode('');
    setCtaLabel('Explore Collection');
    setCtaUrl(`${window.location.origin}/products`);
    setFeaturedProductIds([]);
    setBlocks([]);
    setScheduledLocal('');
    setAudienceType('all-eligible');
    setSegmentId('all-eligible');
    setSelectedEmails([]);
  };

  const loadCampaignIntoEditor = (c: EmailCampaign, asDuplicate = false) => {
    replyToTouchedRef.current = false;
    const docId = c.id || c.campaignId;
    setEditingId(asDuplicate ? null : docId);
    setTitle(asDuplicate ? `${c.title} (Copy)` : c.title);
    setType(normalizeCampaignType(c.type));
    setSubject(c.subject);
    setPreviewText(c.previewText || '');
    setSenderName(c.senderName || emailStatus?.fromName || DEFAULT_SENDER_NAME);
    setReplyTo(
      isStrictEmailAddress(c.replyTo)
        ? c.replyTo.trim()
        : resolveValidReplyTo(brandSettings.contactEmail, emailStatus?.replyToAddress)
    );
    setHeading(c.heading || '');
    setBodyText(c.bodyText || '');
    setBannerImageUrl(c.bannerImageUrl || '');
    setBannerImagePublicId(c.bannerImagePublicId || '');
    setOfferDetails(c.offerDetails || '');
    setDiscountCode(c.discountCode || '');
    setCtaLabel(c.ctaLabel || 'Explore Collection');
    setCtaUrl(c.ctaUrl || `${window.location.origin}/products`);
    setFeaturedProductIds(c.featuredProductIds || []);
    setBlocks(Array.isArray(c.blocks) ? c.blocks : []);
    setScheduledLocal(toDatetimeLocalValue(c.scheduledAt));
    setAudienceType(normalizeAudienceType(c.audienceType));
    setSegmentId(c.segmentId || 'all-eligible');
    setSelectedEmails(c.selectedRecipientEmails || []);
    setWorkspaceTab('builder');
    setFeedback(null);
  };

  const applyTemplateToBuilder = (tpl: EmailTemplateItem, recommendedSegment?: EmailSegmentId) => {
    const origin = window.location.origin;
    const rewriteOrigin = (raw?: string) =>
      (raw || '').replace(/^https:\/\/choudharyandsons\.co\.in/i, origin);

    setEditingId(null);
    setTitle(tpl.name);
    setType(tpl.category);
    setSubject(tpl.subject);
    setPreviewText(tpl.previewText);
    setHeading(tpl.heading);
    setBodyText(tpl.bodyText);
    setBannerImageUrl(tpl.bannerImageUrl || '');
    setOfferDetails(tpl.offerDetails || '');
    setDiscountCode(tpl.discountCode || '');
    setCtaLabel(tpl.ctaLabel);
    setCtaUrl(rewriteOrigin(tpl.ctaUrl) || `${origin}/products`);
    setBlocks(
      (tpl.blocks || []).map((b, i) => ({
        ...b,
        id: `blk-${Date.now()}-${i}`,
        ctaUrl: b.ctaUrl ? rewriteOrigin(b.ctaUrl) : b.ctaUrl,
      }))
    );
    if (recommendedSegment) {
      setAudienceType(recommendedSegment === 'all-eligible' ? 'all-eligible' : 'segment');
      setSegmentId(recommendedSegment);
    }
    setWorkspaceTab('builder');
    setFeedback({
      kind: 'success',
      text: `Loaded "${tpl.name}" template into the campaign builder.${
        recommendedSegment ? ` Recommended segment selected: ${recommendedSegment}.` : ''
      }`,
    });
  };

  const toggleFeaturedProduct = (id: string) => {
    setFeaturedProductIds((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id);
      if (prev.length >= 8) return prev;
      return [...prev, id];
    });
  };

  const addBlock = (blockType: EmailBlockType) => {
    const newBlock: EmailContentBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: blockType,
      title:
        blockType === 'heading'
          ? 'New Section Title'
          : blockType === 'promo-banner'
            ? 'Custom Corporate Tailoring Highlight'
            : blockType === 'coupon'
              ? 'Privileged Offer Code'
              : blockType === 'image-text'
                ? 'Fabric & Stitching Craftsmanship'
                : '',
      text:
        blockType === 'paragraph'
          ? 'Add concise fabric details, ordering timelines, or institutional benefits here.'
          : blockType === 'coupon'
            ? 'Mention this code when requesting a quotation.'
            : '',
      couponCode: blockType === 'coupon' ? 'CS-BULK10' : undefined,
      ctaLabel:
        blockType === 'cta' || blockType === 'promo-banner' || blockType === 'image-text'
          ? 'Explore Uniforms'
          : undefined,
      ctaUrl:
        blockType === 'cta' || blockType === 'promo-banner' || blockType === 'image-text'
          ? `${window.location.origin}/products`
          : undefined,
      images: blockType === 'multi-image' ? [] : undefined,
      alignment: blockType === 'coupon' ? 'center' : 'left',
    };
    setBlocks((prev) => [...prev, newBlock]);
  };

  const updateBlock = (blockId: string, patch: Partial<EmailContentBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    setBlocks((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeBlock = (blockId: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
  };

  const replyToError = useMemo(() => {
    const clean = replyTo.trim();
    if (!clean) return null;
    if (!isStrictEmailAddress(clean)) {
      return `Invalid Reply-To email ("${clean}"). Enter a full address such as ${DEFAULT_REPLY_TO_EMAIL} or leave blank.`;
    }
    return null;
  }, [replyTo]);

  const editingCampaignRecord = useMemo(
    () =>
      editingId
        ? campaigns.find((c) => c.id === editingId || c.campaignId === editingId) || null
        : null,
    [campaigns, editingId]
  );

  const validateCampaign = (): string | null => {
    if (title.trim().length < 2) return 'Please enter an internal campaign title (min 2 characters).';
    if (subject.trim().length < 2) return 'Please enter an email subject line (min 2 characters).';
    if (bodyText.trim().length < 10) return 'Please write the campaign email message body (min 10 characters).';
    if (replyToError) return replyToError;
    if (ctaUrl.trim()) {
      try {
        const parsedCta = new URL(ctaUrl.trim());
        if (parsedCta.protocol !== 'https:' && parsedCta.protocol !== 'http:') {
          return 'Primary CTA URL must use https:// or http://.';
        }
      } catch {
        return 'Primary CTA URL must be a valid URL starting with https:// or http://.';
      }
    }
    if (scheduledLocal) {
      const d = new Date(scheduledLocal);
      if (Number.isNaN(d.getTime())) return 'Invalid scheduled date/time.';
      if (d.getTime() <= Date.now() + 90_000) {
        return 'Scheduled send time must be at least 2 minutes in the future.';
      }
    }
    return null;
  };

  const buildPayloadProducts = () =>
    selectedProducts.map((p) => {
      const effectivePrice =
        typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
          ? p.salePrice
          : p.price;
      return {
        name: p.name,
        categoryName: p.categoryName,
        priceFormatted: `${brandSettings.currencySymbol || '₹'}${effectivePrice.toLocaleString(
          'en-IN'
        )}`,
        imageUrl: p.images?.[0] || p.imageUrl || '',
        url: `${window.location.origin}/products`,
      };
    });

  const buildDraftPayload = (overrides?: Partial<EmailCampaign>) => {
    const cleanReplyTo = replyTo.trim();
    return {
      campaignId: editingId || undefined,
      title: title.trim() || 'Untitled Campaign',
      type: normalizeCampaignType(type),
      subject: subject.trim(),
      previewText: previewText.trim(),
      senderName: senderName.trim() || DEFAULT_SENDER_NAME,
      replyTo: isStrictEmailAddress(cleanReplyTo) ? cleanReplyTo : '',
      heading: (heading || title).trim(),
      bodyText: bodyText.trim(),
      bannerImageUrl: bannerImageUrl.trim(),
      bannerImagePublicId: bannerImagePublicId.trim(),
      offerDetails: offerDetails.trim(),
      discountCode: discountCode.trim(),
      ctaLabel: ctaLabel.trim() || 'Explore Collection',
      ctaUrl: ctaUrl.trim() || `${window.location.origin}/products`,
      featuredProductIds,
      blocks,
      audienceType: normalizeAudienceType(audienceType),
      segmentId,
      selectedRecipientEmails: selectedEmails,
      recipientCount: targetRecipients.length,
      eligibleCount: contactEval.eligibleContacts.length,
      excludedCount: contactEval.excludedContacts.length,
      deliveredCount: editingCampaignRecord?.deliveredCount ?? 0,
      failedCount: editingCampaignRecord?.failedCount ?? 0,
      bouncedCount: editingCampaignRecord?.bouncedCount ?? 0,
      openedCount: editingCampaignRecord?.openedCount ?? 0,
      clickedCount: editingCampaignRecord?.clickedCount ?? 0,
      unsubscribedCount: editingCampaignRecord?.unsubscribedCount ?? 0,
      lastTestAt: editingCampaignRecord?.lastTestAt ?? null,
      lastTestRecipient: editingCampaignRecord?.lastTestRecipient,
      scheduledAt: scheduledLocal ? new Date(scheduledLocal).toISOString() : null,
      status: (scheduledLocal ? 'Scheduled' : 'Draft') as CampaignStatus,
      ...overrides,
    };
  };

  const handleSaveDraft = async () => {
    if (actionLockRef.current) return;
    setFeedback(null);
    const err = validateCampaign();
    if (err) {
      setFeedback({ kind: 'error', text: err });
      return;
    }
    actionLockRef.current = true;
    setSaving(true);
    try {
      const id = await saveCampaignToFirestore(
        buildDraftPayload({ status: 'Draft', scheduledAt: null }),
        !editingId
      );
      setEditingId(id);
      setFeedback({ kind: 'success', text: `Campaign draft (${id}) saved to Firestore.` });
    } catch (e) {
      setFeedback({
        kind: 'error',
        text: `Failed to save campaign draft: ${formatCampaignSaveError(e, 'Unknown Firestore error.')}`,
      });
    } finally {
      setSaving(false);
      actionLockRef.current = false;
    }
  };

  const resolvedTestRecipient =
    testRecipientMode === 'custom' ? customTestEmail.trim().toLowerCase() : adminEmail.trim();

  const handleSendTest = async () => {
    if (actionLockRef.current) return;
    setFeedback(null);
    const err = validateCampaign();
    if (err) {
      setFeedback({ kind: 'error', text: err });
      return;
    }
    if (!emailStatus?.connected) {
      setFeedback({
        kind: 'error',
        text:
          emailStatus?.statusMessage ||
          'Email provider is not connected or verified yet. Check Diagnostics before sending.',
      });
      return;
    }
    if (!isStrictEmailAddress(resolvedTestRecipient)) {
      setFeedback({ kind: 'error', text: 'Please enter a valid test recipient email address.' });
      return;
    }

    actionLockRef.current = true;
    setSendingTest(true);
    try {
      const token = await auth.currentUser?.getIdToken(true);
      if (!token) throw new Error('Administrator session expired. Please sign in again.');

      const res = await fetchWithClientTimeout(
        '/api/email/send',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            testOnly: true,
            ownerEmail: adminEmail,
            testRecipientEmail: resolvedTestRecipient,
            senderName: senderName.trim() || undefined,
            replyTo: replyTo.trim() || undefined,
            subject: subject.trim(),
            previewText: previewText.trim(),
            heading: (heading || title).trim(),
            bodyText: bodyText.trim(),
            bannerImageUrl: bannerImageUrl.trim(),
            offerDetails: offerDetails.trim(),
            discountCode: discountCode.trim(),
            ctaLabel: ctaLabel.trim(),
            ctaUrl: ctaUrl.trim(),
            campaignType: type,
            siteOrigin: window.location.origin,
            officeAddress: brandSettings.officeAddress,
            contactEmail: resolveValidReplyTo(brandSettings.contactEmail, emailStatus?.replyToAddress),
            contactPhone: brandSettings.contactPhone,
            blocks,
            products: buildPayloadProducts(),
            recipients: [],
          }),
        },
        30_000
      );

      const { parsed, parseError } = await parseApiJsonResponse(res);
      if (parseError || !parsed) {
        throw new Error(parseError || `Unexpected server response (HTTP ${res.status}).`);
      }

      const accepted = Number(parsed.acceptedCount ?? parsed.sentCount ?? 0);
      const delivered = Number(parsed.deliveredCount ?? 0);
      const failed = Number(parsed.failedCount ?? 0);
      const providerUsed = String(parsed.provider || emailStatus?.provider || '');
      const statusNote = typeof parsed.providerStatusNote === 'string' ? parsed.providerStatusNote : undefined;
      const errMsg =
        (parsed.error as string) ||
        (Array.isArray(parsed.errors) ? String(parsed.errors[0] || '') : '') ||
        `Email API responded with HTTP ${res.status}`;

      if (!res.ok || accepted === 0) {
        const failedId = await saveCampaignToFirestore(
          buildDraftPayload({
            status: 'Failed',
            recipientCount: 1,
            attemptedCount: 1,
            acceptedCount: 0,
            deliveredCount: 0,
            failedCount: Math.max(1, failed),
            providerUsed,
            providerStatusNote: statusNote,
            lastError: errMsg,
          }),
          !editingId
        );
        setEditingId(failedId);
        throw new Error(errMsg);
      }

      const nowIso = String(parsed.timestamp || new Date().toISOString());
      const savedId = await saveCampaignToFirestore(
        buildDraftPayload({
          status: 'Test Sent',
          recipientCount: targetRecipients.length,
          attemptedCount: 1,
          acceptedCount: accepted,
          deliveredCount: delivered,
          failedCount: failed,
          providerUsed,
          providerMessageIds: Array.isArray(parsed.providerMessageIds)
            ? (parsed.providerMessageIds as string[])
            : undefined,
          providerStatusNote: statusNote,
          lastError: undefined,
          lastTestAt: nowIso,
          lastTestRecipient: resolvedTestRecipient,
        }),
        !editingId
      );
      setEditingId(savedId);
      setLastLocalTest({
        at: nowIso,
        recipient: resolvedTestRecipient,
        provider: providerUsed,
      });
      setFeedback({
        kind: 'success',
        text: `Test email accepted by ${providerUsed} for ${resolvedTestRecipient}. Check your inbox and Brevo logs to confirm final delivery.`,
      });
    } catch (e) {
      setFeedback({
        kind: 'error',
        text: formatCampaignSaveError(e, 'Test email failed.'),
      });
    } finally {
      setSendingTest(false);
      actionLockRef.current = false;
    }
  };

  const handleConfirmSendCampaign = async () => {
    if (actionLockRef.current) return;
    setConfirmModalOpen(false);
    setFeedback(null);

    const err = validateCampaign();
    if (err) {
      setFeedback({ kind: 'error', text: err });
      return;
    }
    if (!emailStatus?.connected) {
      setFeedback({
        kind: 'error',
        text:
          emailStatus?.statusMessage ||
          'Brevo / Email provider is not connected. Verify configuration in Diagnostics before sending.',
      });
      return;
    }
    if (editingCampaignRecord && editingCampaignRecord.status === 'Sent') {
      setFeedback({
        kind: 'error',
        text: `Campaign (${editingCampaignRecord.campaignId}) was already marked Sent. Use "Duplicate" in History to send a new campaign safely.`,
      });
      return;
    }
    if (targetRecipients.length === 0) {
      setFeedback({
        kind: 'error',
        text: '0 eligible opted-in recipients match the selected audience. No email was sent.',
      });
      return;
    }
    if (targetRecipients.length > 500) {
      setFeedback({
        kind: 'error',
        text: `Selected audience has ${targetRecipients.length} contacts (batch cap is 500 per dispatch). Narrow the audience using Segments or Select Contacts.`,
      });
      return;
    }

    const scheduledIso = scheduledLocal ? new Date(scheduledLocal).toISOString() : '';
    const preparedCampaignId =
      editingId || `CMP-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const idempotencyKey = `SEND-${preparedCampaignId}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    actionLockRef.current = true;
    setSendingCampaign(true);

    // Step 1: Persist Sending record to Firestore strictly BEFORE contacting Brevo.
    // Abort immediately if Firestore save/permissions fail so no ghost emails are ever dispatched.
    let workingId = preparedCampaignId;
    try {
      workingId = await saveCampaignToFirestore(
        buildDraftPayload({
          campaignId: preparedCampaignId,
          idempotencyKey,
          status: 'Sending',
          recipientCount: targetRecipients.length,
          eligibleCount: targetRecipients.length,
          excludedCount: contactEval.excludedContacts.length,
          attemptedCount: targetRecipients.length,
          acceptedCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          lastError: undefined,
        }),
        !editingId
      );
      setEditingId(workingId);
    } catch (saveErr) {
      setFeedback({
        kind: 'error',
        text: `Campaign could not be saved before sending: ${formatCampaignSaveError(
          saveErr,
          'Permission or validation error while writing campaign to Firestore. Aborted without sending emails.'
        )}`,
      });
      setSendingCampaign(false);
      actionLockRef.current = false;
      return;
    }

    try {
      const token = await auth.currentUser?.getIdToken(true);
      if (!token) throw new Error('Administrator session expired. Please sign in again.');

      const recipientsPayload = targetRecipients.map((c) => ({
        uid: c.id,
        name: c.name,
        email: c.email,
        unsubscribeToken: c.unsubscribeToken || '',
        collectionType: c.collectionType,
        unsubscribed: c.unsubscribeStatus,
        bounced: c.bounced,
        blocklisted: c.blocklisted,
        marketingConsent: c.hasConsent,
        confirmationStatus: c.confirmationStatus,
      }));

      const res = await fetchWithClientTimeout(
        '/api/email/send',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            testOnly: false,
            confirmSend: true,
            campaignId: workingId,
            idempotencyKey,
            senderName: senderName.trim() || undefined,
            replyTo: replyTo.trim() || undefined,
            subject: subject.trim(),
            previewText: previewText.trim(),
            heading: (heading || title).trim(),
            bodyText: bodyText.trim(),
            bannerImageUrl: bannerImageUrl.trim(),
            offerDetails: offerDetails.trim(),
            discountCode: discountCode.trim(),
            ctaLabel: ctaLabel.trim(),
            ctaUrl: ctaUrl.trim(),
            campaignType: type,
            siteOrigin: window.location.origin,
            officeAddress: brandSettings.officeAddress,
            contactEmail: resolveValidReplyTo(brandSettings.contactEmail, emailStatus?.replyToAddress),
            contactPhone: brandSettings.contactPhone,
            scheduledAt: scheduledIso || undefined,
            blocks,
            products: buildPayloadProducts(),
            recipients: recipientsPayload,
          }),
        },
        60_000
      );

      const { parsed, parseError } = await parseApiJsonResponse(res);
      if (parseError || !parsed) {
        const msg = parseError || `Server returned HTTP ${res.status} without JSON.`;
        try {
          await saveCampaignToFirestore(
            buildDraftPayload({
              campaignId: workingId,
              idempotencyKey,
              status: 'Failed',
              recipientCount: recipientsPayload.length,
              attemptedCount: recipientsPayload.length,
              acceptedCount: 0,
              deliveredCount: 0,
              failedCount: recipientsPayload.length,
              lastError: msg,
            }),
            false
          );
        } catch (postSaveErr) {
          throw new Error(
            `${msg} (Also could not update campaign status in Firestore: ${formatCampaignSaveError(
              postSaveErr,
              'Firestore write error'
            )})`
          );
        }
        throw new Error(msg);
      }

      const attempted = Number(parsed.attemptedCount ?? recipientsPayload.length);
      const accepted = Number(parsed.acceptedCount ?? parsed.sentCount ?? 0);
      const delivered = Number(parsed.deliveredCount ?? 0);
      const failed = Number(parsed.failedCount ?? 0);
      const providerUsed = String(parsed.provider || emailStatus?.provider || '');
      const providerStatusNote =
        typeof parsed.providerStatusNote === 'string' ? parsed.providerStatusNote : undefined;
      const errDetail =
        (parsed.error as string) ||
        (Array.isArray(parsed.errors) && parsed.errors.length > 0
          ? String(parsed.errors[0])
          : undefined);

      const finalStatus: CampaignStatus =
        !res.ok || accepted === 0
          ? 'Failed'
          : failed > 0
            ? 'Partially Sent'
            : scheduledIso
              ? 'Scheduled'
              : 'Sent';

      try {
        await saveCampaignToFirestore(
          buildDraftPayload({
            campaignId: workingId,
            idempotencyKey,
            status: finalStatus,
            recipientCount: recipientsPayload.length,
            eligibleCount: Number(parsed.eligibleCount ?? recipientsPayload.length),
            excludedCount: Number(parsed.excludedCount ?? contactEval.excludedContacts.length),
            attemptedCount: attempted,
            acceptedCount: accepted,
            deliveredCount: delivered,
            failedCount: !res.ok && failed === 0 ? recipientsPayload.length : failed,
            bouncedCount: Number(parsed.bouncedCount ?? 0),
            providerUsed,
            providerMessageIds: Array.isArray(parsed.providerMessageIds)
              ? (parsed.providerMessageIds as string[])
              : undefined,
            providerStatusNote,
            lastError: errDetail || (!res.ok ? `HTTP ${res.status}` : undefined),
            scheduledAt: scheduledIso || null,
            sentAt: accepted > 0 && !scheduledIso ? new Date().toISOString() : null,
          }),
          false
        );
      } catch (postSaveErr) {
        const saveMsg = formatCampaignSaveError(postSaveErr, 'Firestore update error');
        if (finalStatus === 'Failed') {
          throw new Error(
            `${errDetail || `Campaign send failed with HTTP ${res.status}.`} (Also failed to record result in Firestore: ${saveMsg})`
          );
        }
        setFeedback({
          kind: 'error',
          text: `Emails were queued with ${providerUsed} (${accepted}/${attempted} accepted), but updating campaign history failed: ${saveMsg}`,
        });
        return;
      }

      if (finalStatus === 'Failed') {
        throw new Error(errDetail || `Campaign send failed with HTTP ${res.status}.`);
      }

      if (finalStatus === 'Partially Sent') {
        setFeedback({
          kind: 'error',
          text: `Partially Sent via ${providerUsed}: ${accepted}/${attempted} accepted by provider queue, ${failed} failed. ${
            errDetail ? `First error: ${errDetail}` : ''
          }`,
        });
        return;
      }

      setFeedback({
        kind: 'success',
        text: scheduledIso
          ? `Campaign scheduled via ${providerUsed} for ${new Date(
              scheduledIso
            ).toLocaleString()} (${accepted}/${attempted} queued).`
          : `Campaign queued with ${providerUsed}: ${accepted}/${attempted} accepted. Confirmed inbox delivery updates separately via provider dashboard/webhooks.`,
      });
    } catch (e) {
      setFeedback({
        kind: 'error',
        text: formatCampaignSaveError(e, 'Campaign send failed.'),
      });
    } finally {
      setSendingCampaign(false);
      actionLockRef.current = false;
    }
  };

  const handleSaveAsTemplate = async () => {
    const cleanName = templateSaveName.trim() || title.trim();
    if (!cleanName || !subject.trim()) {
      setFeedback({
        kind: 'error',
        text: 'Give your template a name and subject line before saving.',
      });
      return;
    }
    setSavingTemplate(true);
    setFeedback(null);
    try {
      const nextTpl: EmailTemplateItem = {
        id: `tpl-custom-${Date.now()}`,
        name: cleanName,
        category: type,
        description: `Custom template saved ${new Date().toLocaleDateString('en-IN')}`,
        subject: subject.trim(),
        previewText: previewText.trim(),
        heading: (heading || cleanName).trim(),
        bodyText: bodyText.trim(),
        bannerImageUrl: bannerImageUrl.trim(),
        offerDetails: offerDetails.trim(),
        discountCode: discountCode.trim(),
        ctaLabel: ctaLabel.trim() || 'Explore Collection',
        ctaUrl: ctaUrl.trim() || `${window.location.origin}/products`,
        blocks,
        isBuiltIn: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveEmailTemplatesConfigToFirestore([...customTemplates, nextTpl]);
      setTemplateSaveName('');
      setFeedback({ kind: 'success', text: `Template "${cleanName}" saved to Firestore.` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save custom template.',
      });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteCustomTemplate = async (tplId: string) => {
    try {
      await saveEmailTemplatesConfigToFirestore(customTemplates.filter((t) => t.id !== tplId));
      setFeedback({ kind: 'success', text: 'Custom template deleted.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete template.',
      });
    }
  };

  const handleSaveNewsletterConfig = async () => {
    setSavingNlConfig(true);
    setFeedback(null);
    try {
      await saveNewsletterConfigToFirestore(nlConfig);
      setFeedback({ kind: 'success', text: 'Storefront newsletter & popup settings saved.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to save newsletter settings.',
      });
    } finally {
      setSavingNlConfig(false);
    }
  };

  const filteredAudienceContacts = useMemo(() => {
    const q = audienceSearch.trim().toLowerCase();
    if (!q) return contactEval.eligibleContacts;
    return contactEval.eligibleContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q)
    );
  }, [contactEval.eligibleContacts, audienceSearch]);

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-black">
            Email Marketing &amp; Customer Acquisition Studio
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Opt-in compliant campaigns with reusable templates, Cloudinary media blocks, real
            product cards, provider scheduling, and diagnostics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1.5 border border-[#E5E5E5] bg-white">
            Eligible Contacts:{' '}
            <strong className="text-black">{contactEval.eligibleContacts.length}</strong>
          </span>
          <span className="px-3 py-1.5 border border-[#E5E5E5] bg-white">
            Target Now: <strong className="text-black">{targetRecipients.length}</strong>
          </span>
          <span className="px-3 py-1.5 border border-[#E5E5E5] bg-white">
            Excluded:{' '}
            <strong className="text-black">{contactEval.excludedContacts.length}</strong>
          </span>
        </div>
      </div>

      {/* Live Email Provider Diagnostic Bar */}
      <div className="bg-white border border-[#E5E5E5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          {statusLoading ? (
            <Loader2 className="w-5 h-5 text-neutral-400 animate-spin shrink-0" />
          ) : emailStatus?.connected ? (
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
              {statusLoading
                ? 'Verifying Live Email Provider Connection...'
                : statusError
                  ? 'Email API Diagnostics Error'
                  : emailStatus?.connected
                    ? `Connected: ${emailStatus.provider} (${emailStatus.fromName} <${emailStatus.fromAddress}>)`
                    : emailStatus?.configured
                      ? `${emailStatus.provider} Not Connected — Live Verification Failed`
                      : 'Email Provider Not Configured (Draft, Preview & Compliance Active)'}
            </p>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              {statusError
                ? statusError
                : emailStatus?.connected
                  ? `${emailStatus.freeTierSummary}${
                      emailStatus.senderVerified === false
                        ? ' · Warning: Verify sender address in Brevo Senders.'
                        : ''
                    }${
                      latestRecordedTest
                        ? ` · Last verified test: ${latestRecordedTest.recipient} (${latestRecordedTest.at.slice(
                            0,
                            16
                          ).replace('T', ' ')})`
                        : ''
                    }`
                  : emailStatus?.statusMessage ||
                    `Missing env vars: ${
                      emailStatus?.missingEnvVars?.join(', ') ||
                      'BREVO_API_KEY (or RESEND_API_KEY)'
                    }. Add in deployment secrets to send real emails.`}
            </p>
            {!statusLoading &&
              !statusError &&
              !emailStatus?.connected &&
              emailStatus?.configWarnings &&
              emailStatus.configWarnings.length > 0 && (
                <p className="text-[11px] text-amber-900 mt-1 font-mono">
                  {emailStatus.configWarnings[0]}
                </p>
              )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchStatus()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4D4D4] text-[11px] font-mono uppercase hover:border-black cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 border text-xs flex items-center gap-2.5 ${
            feedback.kind === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-neutral-500 hover:text-black cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E5E5E5] pb-3">
        {(
          [
            { id: 'builder', label: 'Campaign Builder & Preview', icon: Mail },
            { id: 'templates', label: 'Templates, Presets & Newsletter', icon: Sparkles },
            { id: 'audience', label: `Audience & Segments (${targetRecipients.length})`, icon: Users },
            { id: 'history', label: `Campaign History (${campaigns.length})`, icon: FileText },
            { id: 'diagnostics', label: 'Diagnostics & Unsubscribes', icon: Info },
          ] as Array<{
            id: EmailWorkspaceTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setWorkspaceTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                workspaceTab === tab.id
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-neutral-700 border-[#D4D4D4] hover:border-black'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CAMPAIGN BUILDER & LIVE PREVIEW */}
      {workspaceTab === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-3">
              <div>
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                  {editingId ? `Editing Campaign (${editingId})` : 'New Campaign Draft'}
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Target: <strong>{targetRecipients.length}</strong> eligible contacts (
                  {audienceType === 'all-eligible'
                    ? 'All Eligible'
                    : audienceType === 'selected'
                      ? 'Manual Selection'
                      : EMAIL_SEGMENTS.find((s) => s.id === segmentId)?.label || segmentId}
                  )
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-mono uppercase text-neutral-600 hover:text-black cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showPreview ? 'Hide Preview' : 'Show Preview'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-[11px] underline text-neutral-600 hover:text-black cursor-pointer"
                  >
                    New Blank
                  </button>
                )}
              </div>
            </div>

            {/* Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Campaign Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Q2 Corporate Uniform Collection Launch"
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Category / Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as CampaignType)}
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs bg-white focus:border-black focus:outline-none"
                >
                  {CAMPAIGN_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Email Subject Line *
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Precision Tailored Uniforms for Your Organization"
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Inbox Preview Text
                </label>
                <input
                  type="text"
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                  placeholder="Short snippet next to the subject line..."
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Sender Display Name
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="CHOUDHARY & SONS"
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Reply-To Email
                </label>
                <input
                  type="email"
                  value={replyTo}
                  onChange={(e) => {
                    replyToTouchedRef.current = true;
                    setReplyTo(e.target.value);
                  }}
                  placeholder={emailStatus?.replyToAddress || DEFAULT_REPLY_TO_EMAIL}
                  className={`w-full border px-3 py-2 text-xs focus:outline-none ${
                    replyToError
                      ? 'border-red-500 focus:border-red-600 bg-red-50/40'
                      : 'border-[#D4D4D4] focus:border-black'
                  }`}
                />
                {replyToError && (
                  <p className="text-[11px] text-red-700 mt-1">{replyToError}</p>
                )}
              </div>
            </div>

            {/* Hero Banner Image & Headline */}
            <div className="space-y-3 border-t border-[#EFEFEF] pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-8">
                  <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                    Hero Banner Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={bannerImageUrl}
                    onChange={(e) => setBannerImageUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/..."
                    className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerContext({ target: 'hero-banner' })}
                    className="flex-1 px-3 py-2 border border-black text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-neutral-100 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Pick / Upload
                  </button>
                  {bannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setBannerImageUrl('');
                        setBannerImagePublicId('');
                      }}
                      className="px-2.5 py-2 border border-neutral-300 text-neutral-600 hover:text-red-600 cursor-pointer"
                      aria-label="Clear banner image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Main Email Headline
                </label>
                <input
                  type="text"
                  value={heading}
                  onChange={(e) => setHeading(e.target.value)}
                  placeholder="Architectural Tailoring for Modern Workforce Teams"
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Email Body Copy *
                </label>
                <textarea
                  rows={5}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Write your collection release notes, fabric specs, bulk turnaround highlight..."
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                    Highlight / Offer Callout (Optional)
                  </label>
                  <input
                    type="text"
                    value={offerDetails}
                    onChange={(e) => setOfferDetails(e.target.value)}
                    placeholder="Complimentary swatch folio on 50+ units..."
                    className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                    Discount / Reference Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    placeholder="SEASONAL15"
                    className="w-full border border-[#D4D4D4] px-3 py-2 text-xs font-mono focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                    Primary CTA Label
                  </label>
                  <input
                    type="text"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                    Primary CTA URL
                  </label>
                  <input
                    type="url"
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Dynamic Email Content Blocks */}
            <div className="border-t border-[#EFEFEF] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-mono uppercase text-neutral-600 font-semibold">
                  Rich Content Blocks ({blocks.length})
                </label>
                <div className="flex flex-wrap gap-1">
                  {BLOCK_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => addBlock(opt.type)}
                      className="px-2 py-1 border border-[#D4D4D4] text-[10px] font-mono uppercase hover:border-black bg-[#FAFAFA] cursor-pointer"
                    >
                      + {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {blocks.length > 0 && (
                <div className="space-y-2.5">
                  {blocks.map((blk, idx) => (
                    <div
                      key={blk.id}
                      className="border border-[#E5E5E5] bg-[#FAFAFA] p-3.5 space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-black font-semibold">
                          #{idx + 1} · {blk.type}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 border border-neutral-300 bg-white disabled:opacity-30 cursor-pointer"
                            aria-label="Move block up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 1)}
                            disabled={idx === blocks.length - 1}
                            className="p-1 border border-neutral-300 bg-white disabled:opacity-30 cursor-pointer"
                            aria-label="Move block down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBlock(blk.id)}
                            className="p-1 border border-neutral-300 bg-white text-red-600 cursor-pointer"
                            aria-label="Remove block"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {(blk.type === 'heading' ||
                        blk.type === 'image-text' ||
                        blk.type === 'promo-banner') && (
                        <input
                          type="text"
                          value={blk.badgeText || ''}
                          onChange={(e) => updateBlock(blk.id, { badgeText: e.target.value })}
                          placeholder="Small eyebrow label (optional)"
                          className="w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      )}

                      {blk.type !== 'paragraph' && blk.type !== 'cta' && blk.type !== 'multi-image' && (
                        <input
                          type="text"
                          value={blk.title || ''}
                          onChange={(e) => updateBlock(blk.id, { title: e.target.value })}
                          placeholder="Block heading / image alt title"
                          className="w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      )}

                      {blk.type === 'coupon' && (
                        <input
                          type="text"
                          value={blk.couponCode || ''}
                          onChange={(e) => updateBlock(blk.id, { couponCode: e.target.value })}
                          placeholder="Coupon / Reference code"
                          className="w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                        />
                      )}

                      {(blk.type === 'paragraph' ||
                        blk.type === 'image' ||
                        blk.type === 'image-text' ||
                        blk.type === 'promo-banner' ||
                        blk.type === 'coupon') && (
                        <textarea
                          rows={2}
                          value={blk.text || ''}
                          onChange={(e) => updateBlock(blk.id, { text: e.target.value })}
                          placeholder="Block text / caption..."
                          className="w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      )}

                      {(blk.type === 'image' || blk.type === 'image-text') && (
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={blk.imageUrl || ''}
                            onChange={(e) => updateBlock(blk.id, { imageUrl: e.target.value })}
                            placeholder="Image URL (Cloudinary)"
                            className="flex-1 border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPickerContext({ target: 'block-image', blockId: blk.id })
                            }
                            className="px-3 py-1.5 border border-black bg-white text-[11px] font-medium cursor-pointer"
                          >
                            Select Image
                          </button>
                        </div>
                      )}

                      {blk.type === 'multi-image' && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-neutral-600">
                              Gallery Images ({blk.images?.length || 0}/4)
                            </span>
                            {(blk.images?.length || 0) < 4 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerContext({ target: 'block-multi', blockId: blk.id })
                                }
                                className="px-2.5 py-1 border border-black bg-white text-[11px] cursor-pointer"
                              >
                                + Add Gallery Photo
                              </button>
                            )}
                          </div>
                          {(blk.images || []).map((imgItem, imgIdx) => (
                            <div key={`${blk.id}-img-${imgIdx}`} className="flex gap-2 items-center">
                              <input
                                type="text"
                                value={imgItem.caption || ''}
                                onChange={(e) => {
                                  const nextImgs = [...(blk.images || [])];
                                  nextImgs[imgIdx] = { ...imgItem, caption: e.target.value };
                                  updateBlock(blk.id, { images: nextImgs });
                                }}
                                placeholder={`Photo #${imgIdx + 1} caption`}
                                className="flex-1 border border-neutral-300 bg-white px-2.5 py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextImgs = (blk.images || []).filter(
                                    (_, j) => j !== imgIdx
                                  );
                                  updateBlock(blk.id, { images: nextImgs });
                                }}
                                className="text-xs text-red-600 px-2 cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {(blk.type === 'cta' ||
                        blk.type === 'promo-banner' ||
                        blk.type === 'image-text') && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={blk.ctaLabel || ''}
                            onChange={(e) => updateBlock(blk.id, { ctaLabel: e.target.value })}
                            placeholder="Button Label"
                            className="border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="url"
                            value={blk.ctaUrl || ''}
                            onChange={(e) => updateBlock(blk.id, { ctaUrl: e.target.value })}
                            placeholder="Button URL"
                            className="border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Catalog Products Selector */}
            <div className="pt-4 border-t border-[#EFEFEF] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-mono uppercase text-neutral-600 font-semibold">
                  Featured Catalog Products ({featuredProductIds.length}/8)
                </label>
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Filter catalog products..."
                  className="border border-[#D4D4D4] px-2.5 py-1 text-xs focus:border-black focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1 border border-[#EFEFEF]">
                {filteredPickerProducts.map((p) => {
                  const picked = featuredProductIds.includes(p.id);
                  const effPrice =
                    typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
                      ? p.salePrice
                      : p.price;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleFeaturedProduct(p.id)}
                      className={`text-left p-2 border text-[11px] transition-colors cursor-pointer ${
                        picked
                          ? 'border-black bg-neutral-950 text-white'
                          : 'border-[#E5E5E5] bg-white text-neutral-800 hover:border-black'
                      }`}
                    >
                      <p className="font-medium truncate">{p.name}</p>
                      <p
                        className={`text-[10px] font-mono ${
                          picked ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        {brandSettings.currencySymbol}
                        {effPrice.toLocaleString('en-IN')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Provider Scheduling + Save Reusable Template */}
            <div className="pt-4 border-t border-[#EFEFEF] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Optional Scheduled Send Time (Provider Queue)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="datetime-local"
                    value={scheduledLocal}
                    onChange={(e) => setScheduledLocal(e.target.value)}
                    className="flex-1 border border-[#D4D4D4] px-3 py-1.5 text-xs focus:border-black focus:outline-none"
                  />
                  {scheduledLocal && (
                    <button
                      type="button"
                      onClick={() => setScheduledLocal('')}
                      className="px-2 py-1.5 border border-neutral-300 text-[11px] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                  Save Current Design as Reusable Template
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={templateSaveName}
                    onChange={(e) => setTemplateSaveName(e.target.value)}
                    placeholder="Template name..."
                    className="flex-1 border border-[#D4D4D4] px-2.5 py-1.5 text-xs focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingTemplate}
                    onClick={() => void handleSaveAsTemplate()}
                    className="px-3 py-1.5 border border-black text-xs font-medium hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                  >
                    {savingTemplate ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </div>

            {/* Independent Test Email Verification Box */}
            <div className="p-4 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-black font-semibold">
                Independent Test Email Verification (Works With Zero Subscribers)
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="testRecipientMode"
                    checked={testRecipientMode === 'admin'}
                    onChange={() => setTestRecipientMode('admin')}
                    className="accent-black"
                  />
                  <span>Verified Admin ({adminEmail})</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="testRecipientMode"
                    checked={testRecipientMode === 'custom'}
                    onChange={() => setTestRecipientMode('custom')}
                    className="accent-black"
                  />
                  <span>Custom Test Email</span>
                </label>
              </div>
              {testRecipientMode === 'custom' && (
                <input
                  type="email"
                  value={customTestEmail}
                  onChange={(e) => setCustomTestEmail(e.target.value)}
                  placeholder="Enter any inbox address for test delivery..."
                  className="w-full border border-[#D4D4D4] bg-white px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              )}
            </div>

            {/* Primary Action Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={saving || sendingCampaign}
                onClick={() => void handleSaveDraft()}
                className="px-4 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F8F8F8] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={sendingTest || sendingCampaign || !emailStatus?.connected || Boolean(replyToError)}
                onClick={() => void handleSendTest()}
                className="px-4 py-2.5 border border-neutral-400 text-neutral-800 text-xs font-semibold uppercase tracking-[0.12em] hover:border-black disabled:opacity-40 cursor-pointer"
              >
                {sendingTest ? 'Sending Test...' : 'Send Test Email'}
              </button>
              <button
                type="button"
                disabled={
                  sendingCampaign ||
                  sendingTest ||
                  !emailStatus?.connected ||
                  Boolean(replyToError) ||
                  targetRecipients.length === 0 ||
                  editingCampaignRecord?.status === 'Sent'
                }
                onClick={() => {
                  const err = validateCampaign();
                  if (err) {
                    setFeedback({ kind: 'error', text: err });
                    return;
                  }
                  setConfirmModalOpen(true);
                }}
                className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                {scheduledLocal ? (
                  <CalendarClock className="w-3.5 h-3.5" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {sendingCampaign
                    ? 'Dispatching...'
                    : editingCampaignRecord?.status === 'Sent'
                      ? 'Already Sent (Duplicate to Resend)'
                      : scheduledLocal
                        ? `Schedule for ${targetRecipients.length} Recipients`
                        : `Send to ${targetRecipients.length} Eligible Contacts`}
                </span>
              </button>
            </div>
          </div>

          {/* Live Desktop/Mobile Preview Pane */}
          {showPreview && (
            <div className="xl:col-span-5 bg-[#F4F4F4] border border-[#E5E5E5] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-600">
                  Live Brand Email Preview
                </span>
                <div className="inline-flex border border-[#D4D4D4] bg-white">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('desktop')}
                    className={`px-2.5 py-1 text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                      previewViewport === 'desktop'
                        ? 'bg-black text-white'
                        : 'text-neutral-600'
                    }`}
                  >
                    <Monitor className="w-3 h-3" />
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('mobile')}
                    className={`px-2.5 py-1 text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                      previewViewport === 'mobile'
                        ? 'bg-black text-white'
                        : 'text-neutral-600'
                    }`}
                  >
                    <Smartphone className="w-3 h-3" />
                    Mobile
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-3 text-[11px] space-y-1">
                <p className="text-neutral-600">
                  <strong className="text-black">From:</strong>{' '}
                  {senderName || emailStatus?.fromName || DEFAULT_SENDER_NAME} &lt;
                  {emailStatus?.fromAddress || DEFAULT_SENDER_EMAIL}&gt;
                </p>
                <p className={replyToError ? 'text-red-700' : 'text-neutral-600'}>
                  <strong className="text-black">Reply-To:</strong>{' '}
                  {replyTo.trim() || emailStatus?.replyToAddress || DEFAULT_REPLY_TO_EMAIL}
                  {replyToError ? ' (Invalid email format)' : ''}
                </p>
                <p className="text-neutral-600">
                  <strong className="text-black">Subject:</strong>{' '}
                  {subject || '(Enter subject line)'}
                </p>
                {previewText && (
                  <p className="text-neutral-500 truncate">
                    <strong>Preview:</strong> {previewText}
                  </p>
                )}
              </div>

              <div className="flex justify-center overflow-x-auto">
                <iframe
                  sandbox=""
                  title="Live Email Preview"
                  srcDoc={previewHtml}
                  style={{
                    width: previewViewport === 'mobile' ? '360px' : '100%',
                    height: '660px',
                    border: '1px solid #E5E5E5',
                    backgroundColor: '#F5F5F5',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TEMPLATES, ATTRACTION PRESETS & NEWSLETTER CONFIG */}
      {workspaceTab === 'templates' && (
        <div className="space-y-6">
          {/* 7 Customer Attraction Campaign Presets */}
          <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                Customer Attraction Presets (One-Click Template + Target Segment)
              </h3>
              <p className="text-xs text-neutral-500 mt-1">
                Load ready-to-customise B2B &amp; collection emails paired with the matching
                consent-verified segment.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {CUSTOMER_ATTRACTION_PRESETS.map((preset) => {
                const tpl = allTemplates.find((t) => t.id === preset.templateId);
                return (
                  <div
                    key={preset.id}
                    className="border border-[#E5E5E5] p-4 flex flex-col justify-between gap-3 hover:border-black transition-colors"
                  >
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                        Recommended Segment: {preset.recommendedSegment} (
                        {segmentCounts[preset.recommendedSegment] || 0})
                      </p>
                      <h4 className="text-sm font-semibold text-black">{preset.label}</h4>
                      <p className="text-xs text-neutral-600">{preset.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!tpl}
                      onClick={() =>
                        tpl && applyTemplateToBuilder(tpl, preset.recommendedSegment)
                      }
                      className="w-full px-3 py-2 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
                    >
                      Load Flow in Builder
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 8 Built-in + Custom Saved Email Templates */}
          <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                  Reusable Email Templates ({allTemplates.length})
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  Built-in CHOUDHARY &amp; SONS templates plus any custom designs saved from the
                  builder.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="border border-[#E5E5E5] p-4 flex flex-col justify-between gap-3 bg-[#FAFAFA]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-neutral-500">
                        {tpl.category} · {tpl.isBuiltIn ? 'Built-In' : 'Saved Custom'}
                      </span>
                      {!tpl.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustomTemplate(tpl.id)}
                          className="text-neutral-400 hover:text-red-600 cursor-pointer"
                          aria-label={`Delete ${tpl.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-black">{tpl.name}</h4>
                    <p className="text-xs text-neutral-600">{tpl.description}</p>
                    <p className="text-[11px] text-neutral-500 pt-1 truncate">
                      <strong>Subject:</strong> {tpl.subject}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyTemplateToBuilder(tpl)}
                    className="px-3.5 py-2 border border-black bg-white text-black text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-black hover:text-white transition-colors cursor-pointer"
                  >
                    Use This Template
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Storefront Newsletter Acquisition Settings */}
          <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <div>
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                  Storefront Newsletter &amp; Controlled Acquisition Settings
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Configure the footer newsletter form, optional confirmation mode, and optional
                  storefront popup.
                </p>
              </div>
              <button
                type="button"
                disabled={savingNlConfig}
                onClick={() => void handleSaveNewsletterConfig()}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {savingNlConfig ? 'Saving...' : 'Save Newsletter Settings'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <label className="border border-[#E5E5E5] p-3 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nlConfig.enabled}
                  onChange={(e) =>
                    setNlConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="mt-0.5 accent-black"
                />
                <div>
                  <p className="font-semibold text-black">Enable Newsletter Signup</p>
                  <p className="text-neutral-500 mt-0.5">
                    Show consent-verified signup form in website footer.
                  </p>
                </div>
              </label>
              <label className="border border-[#E5E5E5] p-3 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nlConfig.doubleOptInEnabled}
                  onChange={(e) =>
                    setNlConfig((prev) => ({ ...prev, doubleOptInEnabled: e.target.checked }))
                  }
                  className="mt-0.5 accent-black"
                />
                <div>
                  <p className="font-semibold text-black">Double Opt-In Pending Mode</p>
                  <p className="text-neutral-500 mt-0.5">
                    Save new signups as pending until verified by administrator/confirmation.
                  </p>
                </div>
              </label>
              <label className="border border-[#E5E5E5] p-3 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nlConfig.popupEnabled}
                  onChange={(e) =>
                    setNlConfig((prev) => ({ ...prev, popupEnabled: e.target.checked }))
                  }
                  className="mt-0.5 accent-black"
                />
                <div>
                  <p className="font-semibold text-black">Controlled Storefront Popup</p>
                  <p className="text-neutral-500 mt-0.5">
                    Display once per session after browsing delay (never intrusive).
                  </p>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Signup Heading
                </label>
                <input
                  type="text"
                  value={nlConfig.heading}
                  onChange={(e) =>
                    setNlConfig((prev) => ({ ...prev, heading: e.target.value }))
                  }
                  className="w-full border border-[#D4D4D4] px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Signup Subheading
                </label>
                <input
                  type="text"
                  value={nlConfig.subheading}
                  onChange={(e) =>
                    setNlConfig((prev) => ({ ...prev, subheading: e.target.value }))
                  }
                  className="w-full border border-[#D4D4D4] px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIENCE SELECTOR, SEGMENTS & COMPLIANCE EXCLUSIONS */}
      {workspaceTab === 'audience' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E5E5E5] p-5 space-y-5">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                Select Campaign Audience (Consent-Verified Only)
              </h3>
              <p className="text-xs text-neutral-500 mt-1">
                Only contacts who explicitly opted in and have not unsubscribed, bounced, or been
                blocklisted can be targeted.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {(
                [
                  { id: 'all-eligible', label: `All Eligible (${contactEval.eligibleContacts.length})` },
                  { id: 'segment', label: 'Dynamic Segment' },
                  { id: 'selected', label: `Select Contacts (${selectedEmails.length})` },
                ] as Array<{ id: EmailAudienceType; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAudienceType(m.id)}
                  className={`px-3 py-2.5 border text-left font-medium cursor-pointer ${
                    audienceType === m.id
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-neutral-800 border-[#D4D4D4] hover:border-black'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {(audienceType === 'segment' || audienceType === 'opted-in-group') && (
              <div className="space-y-2.5">
                <label className="block text-[11px] font-mono uppercase text-neutral-600">
                  Customer Segment
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {EMAIL_SEGMENTS.map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setSegmentId(seg.id)}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        segmentId === seg.id
                          ? 'border-black bg-neutral-950 text-white'
                          : 'border-[#E5E5E5] bg-white hover:border-black'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{seg.label}</span>
                        <span className="text-xs font-mono">({segmentCounts[seg.id] || 0})</span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          segmentId === seg.id ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        {seg.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {audienceType === 'selected' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={audienceSearch}
                    onChange={(e) => setAudienceSearch(e.target.value)}
                    placeholder="Search eligible contacts..."
                    className="flex-1 border border-[#D4D4D4] px-3 py-1.5 text-xs focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedEmails(contactEval.eligibleContacts.map((c) => c.email))
                    }
                    className="px-2.5 py-1.5 border border-neutral-300 text-[11px] cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEmails([])}
                    className="px-2.5 py-1.5 border border-neutral-300 text-[11px] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
                  {filteredAudienceContacts.map((c) => {
                    const checked = selectedEmails.includes(c.email);
                    return (
                      <label
                        key={c.key}
                        className="flex items-center justify-between px-3 py-2 text-xs hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedEmails((prev) =>
                                prev.includes(c.email)
                                  ? prev.filter((e) => e !== c.email)
                                  : [...prev, c.email]
                              )
                            }
                            className="accent-black"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-black truncate">{c.name}</p>
                            <p className="text-[11px] font-mono text-neutral-500 truncate">
                              {c.email}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono uppercase text-neutral-400">
                          {c.customerType}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Target Preview */}
            <div className="pt-3 border-t border-[#EFEFEF] space-y-2">
              <p className="text-[11px] font-mono uppercase text-neutral-500">
                Active Target Recipients ({targetRecipients.length})
              </p>
              {targetRecipients.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No eligible opted-in contacts match this selection yet.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto border border-[#EFEFEF] divide-y divide-[#EFEFEF] text-xs">
                  {targetRecipients.map((r) => (
                    <div key={r.key} className="px-3 py-2 flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-black">
                        {r.name}{' '}
                        <span className="font-mono font-normal text-neutral-500">
                          &lt;{r.email}&gt;
                        </span>
                      </span>
                      <span className="text-[10px] font-mono uppercase text-neutral-500 shrink-0">
                        {r.collectionType === 'customers' ? 'Customer' : 'Newsletter'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Compliance Exclusion Breakdown */}
          <div className="lg:col-span-5 bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                Strict Consent &amp; Exclusion Breakdown
              </h3>
              <p className="text-xs text-neutral-500 mt-1">
                {contactEval.excludedContacts.length} contact(s) automatically blocked from
                campaign dispatch:
              </p>
            </div>
            <div className="space-y-2 text-xs">
              {[
                {
                  key: 'unsubscribed',
                  label: 'Unsubscribed',
                  count: contactEval.exclusionCounts['unsubscribed'] || 0,
                },
                {
                  key: 'revoked-unsubscribe-event',
                  label: 'Revoked via Unsubscribe Audit Event',
                  count: contactEval.exclusionCounts['revoked-unsubscribe-event'] || 0,
                },
                {
                  key: 'no-consent',
                  label: 'No Explicit Consent Recorded',
                  count: contactEval.exclusionCounts['no-consent'] || 0,
                },
                {
                  key: 'pending-confirmation',
                  label: 'Pending Double Opt-In / CSV Verification',
                  count: contactEval.exclusionCounts['pending-confirmation'] || 0,
                },
                {
                  key: 'bounced',
                  label: 'Hard Bounced',
                  count: contactEval.exclusionCounts['bounced'] || 0,
                },
                {
                  key: 'blocklisted',
                  label: 'Blocklisted / Suppressed',
                  count: contactEval.exclusionCounts['blocklisted'] || 0,
                },
                {
                  key: 'invalid-email',
                  label: 'Invalid Email Format',
                  count: contactEval.exclusionCounts['invalid-email'] || 0,
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between px-3 py-2 border border-[#EFEFEF] bg-[#FAFAFA]"
                >
                  <span className="text-neutral-700">{item.label}</span>
                  <span className="font-mono font-semibold text-black">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CAMPAIGN HISTORY & HONEST METRICS */}
      {workspaceTab === 'history' && (
        <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                Campaign History ({campaigns.length})
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                Metrics reflect real provider responses only. Open/click tracking stays 0 unless a
                live provider webhook records events.
              </p>
            </div>
          </div>
          {campaigns.length === 0 ? (
            <p className="p-8 text-center text-xs text-neutral-500">
              No campaigns recorded yet. Create a draft or send a verified test email in the
              Builder tab.
            </p>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#EFEFEF] bg-[#FAFAFA] text-[10px] font-mono uppercase text-neutral-500">
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Accepted / Target</th>
                  <th className="py-3 px-4">Failed / Bounced</th>
                  <th className="py-3 px-4">Opens / Clicks / Unsubs</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                {campaigns.map((c) => {
                  const acceptedVal = c.acceptedCount ?? c.deliveredCount ?? 0;
                  const attemptedVal = c.attemptedCount ?? c.recipientCount ?? 0;
                  return (
                  <tr key={c.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-medium text-black truncate">{c.title}</p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {c.type} · {c.subject}
                      </p>
                      {c.lastError && (
                        <p className="text-[11px] text-red-700 mt-1 break-words">{c.lastError}</p>
                      )}
                      {c.providerStatusNote && !c.lastError && (
                        <p className="text-[10px] text-neutral-500 mt-0.5 break-words">{c.providerStatusNote}</p>
                      )}
                      {c.scheduledAt && c.status === 'Scheduled' && (
                        <p className="text-[10px] font-mono text-sky-700 mt-0.5">
                          Scheduled: {new Date(c.scheduledAt).toLocaleString()}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 border text-[10px] font-mono uppercase ${formatStatusBadge(
                          c.status
                        )}`}
                      >
                        {c.status}
                      </span>
                      {c.providerUsed && (
                        <p className="text-[10px] font-mono text-neutral-400 mt-1">
                          via {c.providerUsed}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-neutral-800 whitespace-nowrap">
                      <span>{acceptedVal}/{attemptedVal} accepted</span>
                      {c.excludedCount !== undefined && c.excludedCount > 0 && (
                        <p className="text-[10px] text-neutral-500">{c.excludedCount} excluded</p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                      {c.failedCount} failed · {c.bouncedCount || 0} bounced · {c.deliveredCount} confirmed
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                      {c.openedCount || 0} / {c.clickedCount || 0} / {c.unsubscribedCount || 0}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setInspectCampaign(c)}
                        className="px-2 py-1 border border-neutral-300 hover:border-black text-[11px] cursor-pointer"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => loadCampaignIntoEditor(c, false)}
                        className="px-2 py-1 border border-neutral-300 hover:border-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => loadCampaignIntoEditor(c, true)}
                        className="px-2 py-1 border border-neutral-300 hover:border-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Duplicate
                      </button>
                      {(c.status === 'Failed' || c.status === 'Partially Sent') && (
                        <button
                          type="button"
                          onClick={() => {
                            loadCampaignIntoEditor(c, false);
                            setConfirmModalOpen(true);
                          }}
                          className="px-2 py-1 bg-black text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Retry
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={sendingCampaign}
                        onClick={() => {
                          void deleteCampaignFromFirestore(c.id || c.campaignId).catch((delErr) => {
                            setFeedback({
                              kind: 'error',
                              text: formatCampaignSaveError(delErr, 'Failed to delete campaign.'),
                            });
                          });
                        }}
                        aria-label={`Delete campaign ${c.title}`}
                        className="p-1 text-neutral-400 hover:text-red-600 inline-flex align-middle cursor-pointer disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 5: PROVIDER DIAGNOSTICS & UNSUBSCRIBE AUDIT LOG */}
      {workspaceTab === 'diagnostics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                Email Backend &amp; Provider Diagnostics
              </h3>
              <button
                type="button"
                onClick={() => void fetchStatus()}
                className="px-3 py-1 border border-[#D4D4D4] text-[11px] font-mono cursor-pointer hover:border-black"
              >
                Re-check /api/email/status
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="border border-[#E5E5E5] p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">
                  API Route Reachable
                </p>
                <p className="mt-1 font-semibold text-black">
                  {statusError ? 'No' : emailStatus?.reachable ? 'Yes (/api/email/status)' : 'Checking...'}
                </p>
              </div>
              <div className="border border-[#E5E5E5] p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">
                  Live Provider Connection
                </p>
                <p
                  className={`mt-1 font-semibold ${
                    emailStatus?.connected ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {statusLoading
                    ? 'Checking...'
                    : emailStatus?.connected
                      ? `Connected (${emailStatus.provider})`
                      : emailStatus?.providerReachable === false
                        ? 'Unreachable'
                        : emailStatus?.providerAuthenticated === false
                          ? 'Auth Rejected'
                          : 'Disconnected'}
                </p>
              </div>
              <div className="border border-[#E5E5E5] p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">API Key Present</p>
                <p className="mt-1 font-semibold text-black">
                  {emailStatus?.hasApiKey
                    ? emailStatus?.providerAuthenticated
                      ? 'Configured & Verified (Hidden)'
                      : 'Present (Not Verified / Rejected)'
                    : 'Not Configured'}
                </p>
              </div>
              <div className="border border-[#E5E5E5] p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Sender Identity</p>
                <p className="mt-1 font-mono text-black truncate">
                  {emailStatus?.fromAddress
                    ? `${emailStatus.fromName} <${emailStatus.fromAddress}>`
                    : DEFAULT_SENDER_EMAIL}
                </p>
              </div>
              <div className="border border-[#E5E5E5] p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">
                  Reply-To Address
                </p>
                <p className="mt-1 font-mono text-black truncate">
                  {emailStatus?.replyToAddress || DEFAULT_REPLY_TO_EMAIL}
                </p>
              </div>
              <div className="border border-[#E5E5E5] p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">
                  Last Verified Test Email
                </p>
                <p className="mt-1 text-black">
                  {latestRecordedTest
                    ? `${latestRecordedTest.recipient} (${latestRecordedTest.at.slice(0, 10)})`
                    : 'No verified test sent yet'}
                </p>
              </div>
            </div>

            {emailStatus?.statusMessage && (
              <div
                className={`p-3.5 border text-xs ${
                  emailStatus.connected
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <p className="font-semibold">Live Provider Check</p>
                <p className="mt-0.5">{emailStatus.statusMessage}</p>
              </div>
            )}

            {emailStatus?.configWarnings && emailStatus.configWarnings.length > 0 && (
              <div className="p-3.5 border border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-1">
                <p className="font-semibold">Sender &amp; Configuration Warnings</p>
                {emailStatus.configWarnings.map((w, idx) => (
                  <p key={idx} className="font-mono text-[11px]">
                    {w}
                  </p>
                ))}
              </div>
            )}

            {emailStatus?.missingEnvVars && emailStatus.missingEnvVars.length > 0 && (
              <div className="p-3.5 border border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-1">
                <p className="font-semibold">Missing Server Environment Variables</p>
                <p className="font-mono text-[11px]">{emailStatus.missingEnvVars.join(' · ')}</p>
              </div>
            )}

            {latestCampaignFailure && (
              <div className="p-3.5 border border-red-200 bg-red-50 text-red-900 text-xs space-y-1">
                <p className="font-semibold">
                  Most Recent Campaign Failure ({latestCampaignFailure.title})
                </p>
                <p className="font-mono text-[11px] break-words">
                  {latestCampaignFailure.lastError || 'Provider did not accept delivery.'}
                </p>
              </div>
            )}

            <div className="border-t border-[#EFEFEF] pt-3 text-xs text-neutral-600 space-y-2">
              <p className="font-semibold text-black">
                Environment Setup Checklist (Zero Hardcoded Secrets)
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Set either <code className="font-mono">BREVO_API_KEY</code> (up to 300 emails/day
                  free) or <code className="font-mono">RESEND_API_KEY</code> (up to 3,000/month
                  free) in Vercel / server secrets.
                </li>
                <li>
                  Set <code className="font-mono">EMAIL_FROM_ADDRESS</code> to your verified sender
                  email (and <code className="font-mono">EMAIL_FROM_NAME=CHOUDHARY &amp; SONS</code>
                  , optional <code className="font-mono">EMAIL_REPLY_TO</code>).
                </li>
                <li>
                  Never mark email sending ready until you click{' '}
                  <strong>Send Test Email</strong> and verify arrival in a real inbox.
                </li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5E5E5]">
            <div className="px-5 py-3.5 border-b border-[#EFEFEF]">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
                Unsubscribe Audit Log ({unsubscribeEvents.length})
              </h3>
            </div>
            {unsubscribeEvents.length === 0 ? (
              <p className="p-6 text-xs text-neutral-500">No unsubscribe events recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[#EFEFEF] max-h-96 overflow-y-auto">
                {unsubscribeEvents.map((ev) => (
                  <li key={ev.id} className="px-4 py-3 text-xs space-y-0.5">
                    <p className="font-mono text-black truncate">{ev.email || ev.uid}</p>
                    <p className="text-[11px] text-neutral-500">
                      {ev.createdAt} · via {ev.source}
                      {ev.collectionType ? ` (${ev.collectionType})` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal Before Live Dispatch */}
      {confirmModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full p-6 border border-black space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-black">
                {scheduledLocal ? 'Confirm Scheduled Campaign' : 'Confirm Campaign Send'}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="w-7 h-7 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-neutral-700 space-y-2 leading-relaxed">
              <p>
                <strong>Campaign:</strong> {title}
              </p>
              <p>
                <strong>Subject:</strong> &ldquo;{subject}&rdquo;
              </p>
              <p>
                <strong>Sender:</strong> {senderName || DEFAULT_SENDER_NAME} &lt;
                {emailStatus?.fromAddress || DEFAULT_SENDER_EMAIL}&gt;
              </p>
              <p>
                <strong>Reply-To:</strong>{' '}
                {replyTo.trim() || emailStatus?.replyToAddress || DEFAULT_REPLY_TO_EMAIL}
              </p>
              <p>
                <strong>Timing:</strong>{' '}
                {scheduledLocal
                  ? `Scheduled for ${new Date(scheduledLocal).toLocaleString()}`
                  : 'Immediate send'}
              </p>
              <p>
                <strong>Eligible Recipients:</strong> {targetRecipients.length} opted-in contact(s)
                via <strong>{emailStatus?.provider || 'None'}</strong>
              </p>
              <p className="text-neutral-500 pt-1">
                Unsubscribed, unverified CSV imports, bounced, blocklisted, and non-consented
                contacts are strictly excluded. Every email includes a personalised one-click
                unsubscribe URL.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2.5 border border-neutral-300 text-xs uppercase tracking-[0.12em] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSendCampaign()}
                className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
              >
                {scheduledLocal ? 'Confirm & Schedule' : 'Confirm & Send Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Campaign History Inspector Modal */}
      {inspectCampaign && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 border border-black space-y-4 shadow-2xl">
            <div className="flex items-start justify-between border-b border-neutral-200 pb-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Campaign Record · {inspectCampaign.campaignId}
                </p>
                <h3 className="text-base font-semibold text-black mt-0.5">
                  {inspectCampaign.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectCampaign(null)}
                className="w-7 h-7 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-neutral-200 p-2.5">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Status</p>
                <p className="font-semibold text-black mt-0.5">{inspectCampaign.status}</p>
              </div>
              <div className="border border-neutral-200 p-2.5">
                <p className="text-[10px] font-mono uppercase text-neutral-500">
                  Accepted / Confirmed
                </p>
                <p className="font-mono text-black mt-0.5">
                  {inspectCampaign.acceptedCount ?? inspectCampaign.deliveredCount}/
                  {inspectCampaign.attemptedCount ?? inspectCampaign.recipientCount} accepted ·{' '}
                  {inspectCampaign.failedCount} failed · {inspectCampaign.deliveredCount} confirmed
                </p>
              </div>
              <div className="border border-neutral-200 p-2.5">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Provider</p>
                <p className="font-mono text-black mt-0.5">
                  {inspectCampaign.providerUsed || '—'}
                </p>
              </div>
              <div className="border border-neutral-200 p-2.5">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Sent / Sched</p>
                <p className="font-mono text-black mt-0.5">
                  {(
                    inspectCampaign.sentAt ||
                    inspectCampaign.scheduledAt ||
                    inspectCampaign.createdAt ||
                    ''
                  ).slice(0, 16) || '—'}
                </p>
              </div>
            </div>

            {inspectCampaign.providerStatusNote && (
              <div className="p-3 border border-neutral-200 bg-neutral-50 text-neutral-700 text-xs">
                <strong>Provider Note:</strong> {inspectCampaign.providerStatusNote}
              </div>
            )}

            {inspectCampaign.lastError && (
              <div className="p-3 border border-red-200 bg-red-50 text-red-800 text-xs">
                <strong>Provider Error:</strong> {inspectCampaign.lastError}
              </div>
            )}

            <iframe
              sandbox=""
              title="Campaign HTML Snapshot"
              srcDoc={generateCampaignPreviewHtml({
                campaign: inspectCampaign,
                products,
                currencySymbol: brandSettings.currencySymbol || '₹',
                officeAddress: brandSettings.officeAddress,
                contactEmail: brandSettings.contactEmail,
                contactPhone: brandSettings.contactPhone,
              })}
              style={{
                width: '100%',
                height: '440px',
                border: '1px solid #E5E5E5',
                backgroundColor: '#F5F5F5',
              }}
            />
          </div>
        </div>
      )}

      {/* Cloudinary Image Picker Modal */}
      <CloudinaryImagePickerModal
        open={Boolean(pickerContext)}
        onClose={() => setPickerContext(null)}
        defaultFolder="banners"
        banners={banners}
        products={products}
        categories={categories}
        brandSettings={brandSettings}
        onSelect={({ url, publicId }) => {
          if (!pickerContext) return;
          if (pickerContext.target === 'hero-banner') {
            setBannerImageUrl(url);
            setBannerImagePublicId(publicId);
          } else if (pickerContext.target === 'block-image') {
            updateBlock(pickerContext.blockId, { imageUrl: url, imagePublicId: publicId });
          } else if (pickerContext.target === 'block-multi') {
            const targetBlk = blocks.find((b) => b.id === pickerContext.blockId);
            const current = targetBlk?.images || [];
            if (current.length < 4) {
              updateBlock(pickerContext.blockId, {
                images: [...current, { url, publicId, caption: '' }],
              });
            }
          }
          setPickerContext(null);
        }}
      />
    </div>
  );
};
