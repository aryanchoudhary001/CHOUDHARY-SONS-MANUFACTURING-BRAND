import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Mail,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  deleteCampaignFromFirestore,
  saveCampaignToFirestore,
} from '../../lib/firestoreService';
import {
  BrandSettings,
  CampaignType,
  CustomerProfile,
  EmailCampaign,
  Product,
  UnsubscribeEvent,
} from '../../types';

interface EmailMarketingPanelProps {
  adminEmail: string;
  customers: CustomerProfile[];
  products: Product[];
  campaigns: EmailCampaign[];
  unsubscribeEvents: UnsubscribeEvent[];
  brandSettings: BrandSettings;
}

interface EmailServiceStatus {
  configured: boolean;
  provider: 'brevo' | 'resend' | 'none';
  fromAddress: string;
  fromName: string;
  freeTierSummary: string;
}

const CAMPAIGN_TYPES: CampaignType[] = [
  'New Product Launch',
  'Festival Offer',
  'Seasonal Collection',
  'Exclusive Discount',
  'Bulk Institutional Offer',
  'Catalogue Announcement',
  'Brand Update',
];

export const EmailMarketingPanel: React.FC<EmailMarketingPanelProps> = ({
  adminEmail,
  customers,
  products,
  campaigns,
  unsubscribeEvents,
  brandSettings,
}) => {
  const [emailStatus, setEmailStatus] = useState<EmailServiceStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CampaignType>('New Product Launch');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [heading, setHeading] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore Collection');
  const [ctaUrl, setCtaUrl] = useState(() => `${window.location.origin}/products`);
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  const eligibleSubscribers = useMemo(
    () =>
      customers.filter(
        (c) => Boolean(c.marketingConsent) && !Boolean(c.unsubscribeStatus) && Boolean(c.email)
      ),
    [customers]
  );

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  const selectedProducts = useMemo(
    () => products.filter((p) => featuredProductIds.includes(p.id)).slice(0, 4),
    [products, featuredProductIds]
  );

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      setStatusLoading(true);
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const res = await fetch('/api/email/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as EmailServiceStatus;
          if (active) setEmailStatus(data);
        }
      } catch {
        // Leave null
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setType('New Product Launch');
    setSubject('');
    setPreviewText('');
    setHeading('');
    setBodyText('');
    setCtaLabel('Explore Collection');
    setCtaUrl(`${window.location.origin}/products`);
    setFeaturedProductIds([]);
  };

  const loadCampaignIntoEditor = (c: EmailCampaign) => {
    setEditingId(c.campaignId);
    setTitle(c.title);
    setType(c.type);
    setSubject(c.subject);
    setPreviewText(c.previewText);
    setHeading(c.heading);
    setBodyText(c.bodyText);
    setCtaLabel(c.ctaLabel || 'Explore Collection');
    setCtaUrl(c.ctaUrl || `${window.location.origin}/products`);
    setFeaturedProductIds(c.featuredProductIds || []);
    setFeedback(null);
  };

  const toggleFeaturedProduct = (id: string) => {
    setFeaturedProductIds((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const validateCampaign = (): string | null => {
    if (title.trim().length < 2) return 'Please enter an internal campaign title.';
    if (subject.trim().length < 2) return 'Please enter an email subject line.';
    if (bodyText.trim().length < 10) return 'Please write the email message body.';
    return null;
  };

  const handleSaveDraft = async () => {
    setFeedback(null);
    const err = validateCampaign();
    if (err) {
      setFeedback({ kind: 'error', text: err });
      return;
    }
    setSaving(true);
    try {
      const id = await saveCampaignToFirestore(
        {
          campaignId: editingId || undefined,
          title,
          type,
          subject,
          previewText,
          heading: heading || title,
          bodyText,
          ctaLabel: ctaLabel || 'Explore Collection',
          ctaUrl: ctaUrl || `${window.location.origin}/products`,
          featuredProductIds,
          status: 'Draft',
          recipientCount: eligibleSubscribers.length,
          deliveredCount: 0,
          failedCount: 0,
        },
        !editingId
      );
      setEditingId(id);
      setFeedback({ kind: 'success', text: 'Campaign draft saved to Firestore.' });
    } catch (e) {
      setFeedback({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Failed to save campaign draft.',
      });
    } finally {
      setSaving(false);
    }
  };

  const buildPayloadProducts = () =>
    selectedProducts.map((p) => ({
      name: p.name,
      categoryName: p.categoryName,
      priceFormatted: `${brandSettings.currencySymbol}${p.price.toLocaleString('en-IN')}`,
      imageUrl: p.images?.[0] || p.imageUrl || '',
      url: `${window.location.origin}/products`,
    }));

  const handleSendTest = async () => {
    setFeedback(null);
    const err = validateCampaign();
    if (err) {
      setFeedback({ kind: 'error', text: err });
      return;
    }
    setSendingTest(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Administrator session expired. Please sign in again.');

      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          testOnly: true,
          ownerEmail: adminEmail,
          subject: subject.trim(),
          previewText: previewText.trim(),
          heading: (heading || title).trim(),
          bodyText: bodyText.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          campaignType: type,
          siteOrigin: window.location.origin,
          products: buildPayloadProducts(),
          recipients: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Email API responded with HTTP ${res.status}`);
      }
      const savedId = await saveCampaignToFirestore(
        {
          campaignId: editingId || undefined,
          title,
          type,
          subject,
          previewText,
          heading: heading || title,
          bodyText,
          ctaLabel,
          ctaUrl,
          featuredProductIds,
          status: 'Test Sent',
          recipientCount: eligibleSubscribers.length,
          deliveredCount: data.deliveredCount || 1,
          failedCount: data.failedCount || 0,
          providerUsed: data.provider,
        },
        !editingId
      );
      setEditingId(savedId);
      setFeedback({
        kind: 'success',
        text: `Test email sent to ${adminEmail} via ${data.provider}.`,
      });
    } catch (e) {
      setFeedback({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Test email could not be sent.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleConfirmSendCampaign = async () => {
    setConfirmModalOpen(false);
    setFeedback(null);
    const err = validateCampaign();
    if (err) {
      setFeedback({ kind: 'error', text: err });
      return;
    }
    if (eligibleSubscribers.length === 0) {
      setFeedback({
        kind: 'error',
        text: 'There are 0 opted-in subscribers right now. No email was sent.',
      });
      return;
    }
    setSendingCampaign(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Administrator session expired. Please sign in again.');

      const recipients = eligibleSubscribers.map((c) => ({
        uid: c.uid,
        name: c.name,
        email: c.email,
        unsubscribeToken: c.unsubscribeToken || '',
      }));

      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          testOnly: false,
          confirmSend: true,
          subject: subject.trim(),
          previewText: previewText.trim(),
          heading: (heading || title).trim(),
          bodyText: bodyText.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          campaignType: type,
          siteOrigin: window.location.origin,
          products: buildPayloadProducts(),
          recipients,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        await saveCampaignToFirestore(
          {
            campaignId: editingId || undefined,
            title,
            type,
            subject,
            previewText,
            heading: heading || title,
            bodyText,
            ctaLabel,
            ctaUrl,
            featuredProductIds,
            status: 'Failed',
            recipientCount: recipients.length,
            deliveredCount: 0,
            failedCount: recipients.length,
            lastError: data.error || `HTTP ${res.status}`,
          },
          !editingId
        );
        throw new Error(data.error || `Campaign send failed with HTTP ${res.status}`);
      }

      const savedId = await saveCampaignToFirestore(
        {
          campaignId: editingId || undefined,
          title,
          type,
          subject,
          previewText,
          heading: heading || title,
          bodyText,
          ctaLabel,
          ctaUrl,
          featuredProductIds,
          status: data.deliveredCount > 0 ? 'Sent' : 'Failed',
          recipientCount: recipients.length,
          deliveredCount: data.deliveredCount || 0,
          failedCount: data.failedCount || 0,
          providerUsed: data.provider,
          lastError: data.errors?.[0] || undefined,
          sentAt: new Date().toISOString(),
        },
        !editingId
      );
      setEditingId(savedId);
      setFeedback({
        kind: 'success',
        text: `Campaign dispatched via ${data.provider}: ${data.deliveredCount} delivered, ${data.failedCount} failed.`,
      });
    } catch (e) {
      setFeedback({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Failed to send campaign.',
      });
    } finally {
      setSendingCampaign(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Provider Status Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-black">
            Email Marketing Campaigns
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Consent-verified campaigns with original Cloudinary product photography and mandatory
            one-click unsubscribe links.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1.5 border border-[#E5E5E5] bg-white">
            Eligible Subscribers: <strong className="text-black">{eligibleSubscribers.length}</strong>
          </span>
          <span className="px-3 py-1.5 border border-[#E5E5E5] bg-white">
            Excluded / Opted-Out:{' '}
            <strong className="text-black">
              {Math.max(0, customers.length - eligibleSubscribers.length)}
            </strong>
          </span>
        </div>
      </div>

      {/* Live Email Delivery Provider Status + Free-Tier Comparison */}
      <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {statusLoading ? (
              <Mail className="w-4 h-4 text-neutral-400" />
            ) : emailStatus?.configured ? (
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
                {statusLoading
                  ? 'Checking Email Provider Configuration...'
                  : emailStatus?.configured
                    ? `Live Email Provider Active: ${emailStatus.provider.toUpperCase()}`
                    : 'Email Sending Provider Not Configured Yet (Draft & Preview Mode Active)'}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                {emailStatus?.configured
                  ? `Sending from ${emailStatus.fromName} <${emailStatus.fromAddress}>. Server-side API key verified.`
                  : 'Add BREVO_API_KEY or RESEND_API_KEY (plus EMAIL_FROM_ADDRESS) in server environment secrets to send real emails. Delivery is never simulated.'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#EFEFEF] text-xs">
          <div className="border border-[#E5E5E5] p-3.5 bg-[#FAFAFA]">
            <p className="font-semibold text-black">
              Option A: Brevo (Recommended for Growing Lists)
            </p>
            <p className="text-neutral-600 mt-1">
              Free tier: up to <strong>300 emails/day</strong> (~9,000/month), unlimited contacts,
              REST API key stored strictly server-side as <code className="font-mono">BREVO_API_KEY</code>.
            </p>
          </div>
          <div className="border border-[#E5E5E5] p-3.5 bg-[#FAFAFA]">
            <p className="font-semibold text-black">
              Option B: Resend (Developer-Clean Free Tier)
            </p>
            <p className="text-neutral-600 mt-1">
              Free tier: up to <strong>3,000 emails/month</strong> (100/day), fast custom domain
              DKIM/SPF setup, API key stored server-side as <code className="font-mono">RESEND_API_KEY</code>.
            </p>
          </div>
        </div>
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
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Composer + Live Email Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-[#E5E5E5] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
              {editingId ? `Editing Campaign (${editingId})` : 'New Email Campaign'}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-600 hover:text-black cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {showPreview ? 'Hide Preview' : 'Show Preview'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] underline text-neutral-500 hover:text-black cursor-pointer"
                >
                  New Blank
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                Campaign Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Monsoon Corporate Collection Launch"
                className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                Campaign Type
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                Email Subject Line *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Introducing New Tailored Corporate Uniforms"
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
                placeholder="Short summary shown in recipient inbox..."
                className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
              Email Headline
            </label>
            <input
              type="text"
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              placeholder="Precision Tailoring for Modern Teams"
              className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
              Email Message Body *
            </label>
            <textarea
              rows={5}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Write your announcement, fabric highlights, offer validity, or institutional bulk order invitation..."
              className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                Primary Button Label
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Explore Collection"
                className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-neutral-600 mb-1">
                Button Destination URL
              </label>
              <input
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                className="w-full border border-[#D4D4D4] px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
            </div>
          </div>

          {/* Original Product Picker */}
          <div className="pt-2 border-t border-[#EFEFEF] space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-mono uppercase text-neutral-600">
                Feature Original Products ({featuredProductIds.length}/4 selected)
              </label>
              <span className="text-[10px] text-neutral-400">
                Uses exact uploaded Cloudinary photography
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1">
              {publishedProducts.map((p) => {
                const picked = featuredProductIds.includes(p.id);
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
                    <p className={`text-[10px] font-mono ${picked ? 'text-neutral-300' : 'text-neutral-500'}`}>
                      {brandSettings.currencySymbol}
                      {p.price.toLocaleString('en-IN')}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-[#EFEFEF] flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDraft}
              className="px-4 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F8F8F8] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              disabled={sendingTest || !emailStatus?.configured}
              onClick={handleSendTest}
              className="px-4 py-2.5 border border-neutral-400 text-neutral-800 text-xs font-semibold uppercase tracking-[0.12em] hover:border-black disabled:opacity-40 cursor-pointer"
            >
              {sendingTest ? 'Sending Test...' : `Send Test to ${adminEmail}`}
            </button>
            <button
              type="button"
              disabled={sendingCampaign || !emailStatus?.configured || eligibleSubscribers.length === 0}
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
              <Send className="w-3.5 h-3.5" />
              {sendingCampaign
                ? 'Dispatching...'
                : `Send to ${eligibleSubscribers.length} Subscribers`}
            </button>
          </div>
        </div>

        {/* Live Responsive Email Preview */}
        {showPreview && (
          <div className="xl:col-span-5 bg-[#F4F4F4] border border-[#E5E5E5] p-4">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-3">
              Live Brand Email Preview
            </p>
            <div className="bg-white border border-[#E5E5E5] overflow-hidden">
              <div className="bg-[#0A0A0A] text-white px-6 py-5 text-center">
                <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-neutral-400">
                  {type}
                </p>
                <p className="text-base font-semibold tracking-[0.28em] mt-1">
                  CHOUDHARY &amp; SONS
                </p>
              </div>
              <div className="p-6 space-y-4">
                <h4 className="text-lg font-semibold text-black leading-snug">
                  {heading || title || 'Your Campaign Headline'}
                </h4>
                <p className="text-xs text-neutral-700 leading-relaxed whitespace-pre-line">
                  {bodyText ||
                    'Your campaign copy will appear here cleanly formatted for desktop and mobile inboxes.'}
                </p>
                {selectedProducts.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {selectedProducts.map((p) => (
                      <div key={p.id} className="border border-[#ECECEC]">
                        {p.images?.[0] && (
                          <img
                            src={p.images[0]}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-32 object-cover"
                          />
                        )}
                        <div className="p-2.5">
                          <p className="text-[10px] uppercase text-neutral-500">{p.categoryName}</p>
                          <p className="text-xs font-medium text-black truncate">{p.name}</p>
                          <p className="text-xs font-mono text-black mt-0.5">
                            {brandSettings.currencySymbol}
                            {p.price.toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {ctaLabel && (
                  <div className="pt-2">
                    <span className="inline-block px-5 py-2.5 bg-black text-white text-[11px] uppercase tracking-[0.16em]">
                      {ctaLabel}
                    </span>
                  </div>
                )}
              </div>
              <div className="bg-[#FAFAFA] border-t border-[#EFEFEF] px-6 py-4 text-[10px] text-neutral-500 space-y-1.5">
                <p className="font-semibold text-neutral-800">
                  CHOUDHARY &amp; SONS · Your Trusted Uniform Manufacturer
                </p>
                <p>
                  You received this email because you explicitly opted in to CHOUDHARY &amp; SONS marketing updates.
                </p>
                <p className="underline">Manage Email Preferences · Unsubscribe Immediately</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Campaign History & Unsubscribe Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E5E5E5]">
          <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex items-center justify-between">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
              Campaign History ({campaigns.length})
            </h3>
          </div>
          {campaigns.length === 0 ? (
            <p className="p-6 text-xs text-neutral-500">
              No campaigns saved yet. Save a draft or dispatch a campaign above.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#EFEFEF] bg-[#FAFAFA] text-[10px] font-mono uppercase text-neutral-500">
                    <th className="py-2.5 px-4">Campaign</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Delivery</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {campaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAFAFA]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-black">{c.title}</p>
                        <p className="text-[11px] text-neutral-500">
                          {c.type} · {c.subject}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 border border-neutral-300 text-[10px] font-mono uppercase">
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-neutral-600">
                        {c.deliveredCount}/{c.recipientCount}
                        {c.providerUsed ? ` (${c.providerUsed})` : ''}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => loadCampaignIntoEditor(c)}
                          className="text-[11px] underline text-black cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCampaignFromFirestore(c.campaignId)}
                          aria-label={`Delete campaign ${c.title}`}
                          className="text-neutral-400 hover:text-red-600 inline-flex align-middle cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E5E5E5]">
          <div className="px-5 py-3.5 border-b border-[#EFEFEF]">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
              Unsubscribe Audit Log ({unsubscribeEvents.length})
            </h3>
          </div>
          {unsubscribeEvents.length === 0 ? (
            <p className="p-6 text-xs text-neutral-500">No unsubscribe events recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFEFEF] max-h-72 overflow-y-auto">
              {unsubscribeEvents.map((ev) => (
                <li key={ev.id} className="px-4 py-3 text-xs space-y-0.5">
                  <p className="font-mono text-black truncate">{ev.email || ev.uid}</p>
                  <p className="text-[11px] text-neutral-500">
                    {ev.createdAt} · via {ev.source}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Explicit Send Confirmation Modal */}
      {confirmModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full p-6 border border-black space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-black">
                Confirm Campaign Send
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
                You are about to send <strong>&ldquo;{subject}&rdquo;</strong> to{' '}
                <strong>{eligibleSubscribers.length}</strong> opted-in subscribers via{' '}
                <strong>{emailStatus?.provider.toUpperCase()}</strong>.
              </p>
              <p className="text-neutral-500">
                Unsubscribed customers and non-opted-in accounts are strictly excluded. Every email
                automatically includes a personalised one-click unsubscribe link.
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
                onClick={handleConfirmSendCampaign}
                className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
              >
                Confirm &amp; Send Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
