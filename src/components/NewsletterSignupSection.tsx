import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, X } from 'lucide-react';
import {
  BrandSettings,
  MarketingPreferences,
  NewsletterConfig,
  PageRoute,
} from '../types';
import {
  DEFAULT_MARKETING_PREFERENCES,
  DEFAULT_NEWSLETTER_CONFIG,
} from '../lib/emailTemplates';
import { subscribeToNewsletterInFirestore } from '../lib/firestoreService';

interface NewsletterSignupSectionProps {
  variant: 'footer' | 'homepage' | 'popup';
  brandSettings: BrandSettings;
  onNavigate?: (route: PageRoute) => void;
  onClosePopup?: () => void;
}

export const NewsletterSignupSection: React.FC<NewsletterSignupSectionProps> = ({
  variant,
  brandSettings,
  onNavigate,
  onClosePopup,
}) => {
  const config: NewsletterConfig = {
    ...DEFAULT_NEWSLETTER_CONFIG,
    ...(brandSettings.newsletterConfig || {}),
  };

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [customerType, setCustomerType] = useState<'Retail' | 'Corporate' | 'Institutional' | 'Newsletter'>('Corporate');
  const [preferences, setPreferences] = useState<MarketingPreferences>({
    ...DEFAULT_MARKETING_PREFERENCES,
  });
  // Compliance Rule: Consent checkbox MUST be unchecked by default.
  const [consentChecked, setConsentChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showPrefs, setShowPrefs] = useState(variant !== 'footer');

  if (!config.enabled) return null;

  const isDark = variant === 'footer';

  const handleTogglePref = (key: keyof MarketingPreferences) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!consentChecked) {
      setError(
        'Please tick the consent box above to confirm you wish to receive email updates from CHOUDHARY & SONS.'
      );
      return;
    }

    const hasAnyPref =
      preferences.productLaunches ||
      preferences.corporateUpdates ||
      preferences.exclusiveOffers ||
      preferences.newCollections;
    if (!hasAnyPref) {
      setError('Select at least one update preference.');
      return;
    }

    setBusy(true);
    try {
      const res = await subscribeToNewsletterInFirestore({
        email: cleanEmail,
        name: name.trim() || undefined,
        customerType,
        consentSource:
          variant === 'popup'
            ? 'storefront-popup'
            : variant === 'homepage'
              ? 'homepage-newsletter'
              : 'footer-newsletter',
        consentPurpose:
          'Explicit storefront newsletter opt-in for CHOUDHARY & SONS updates & seasonal offers',
        preferences,
        doubleOptIn: config.doubleOptInEnabled,
      });

      setSuccessMsg(
        res.status === 'pending'
          ? 'Your subscription request has been recorded as pending confirmation. Thank you for opting in.'
          : 'You are subscribed to CHOUDHARY & SONS email updates. You can update preferences or unsubscribe anytime.'
      );
      setEmail('');
      setName('');
      setConsentChecked(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save subscription right now.'
      );
    } finally {
      setBusy(false);
    }
  };

  const prefItems: Array<{ key: keyof MarketingPreferences; label: string }> = [
    { key: 'newCollections', label: 'New Collections' },
    { key: 'productLaunches', label: 'Product Launches' },
    { key: 'corporateUpdates', label: 'Corporate & Uniform Briefs' },
    { key: 'exclusiveOffers', label: 'Seasonal Bulk Offers' },
  ];

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className={variant === 'footer' ? 'sm:col-span-5' : 'sm:col-span-5'}>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Work or personal email *"
            aria-label="Email address for newsletter"
            className={`w-full px-3.5 py-2.5 text-xs focus:outline-none ${
              isDark
                ? 'bg-neutral-950 border border-white/25 text-white placeholder:text-neutral-500 focus:border-white'
                : 'bg-white border border-neutral-300 text-black placeholder:text-neutral-400 focus:border-black'
            }`}
          />
        </div>
        <div className={variant === 'footer' ? 'sm:col-span-4' : 'sm:col-span-4'}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name / Company (optional)"
            aria-label="Name or Company"
            className={`w-full px-3.5 py-2.5 text-xs focus:outline-none ${
              isDark
                ? 'bg-neutral-950 border border-white/25 text-white placeholder:text-neutral-500 focus:border-white'
                : 'bg-white border border-neutral-300 text-black placeholder:text-neutral-400 focus:border-black'
            }`}
          />
        </div>
        <div className={variant === 'footer' ? 'sm:col-span-3' : 'sm:col-span-3'}>
          <button
            type="submit"
            disabled={busy}
            className={`w-full h-full px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'bg-white text-black hover:bg-neutral-200'
                : 'bg-black text-white hover:bg-neutral-800'
            }`}
          >
            <span>{busy ? 'Saving…' : 'Subscribe'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Update Preference Checkboxes */}
      <div className="space-y-2">
        {variant === 'footer' && (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowPrefs((p) => !p)}
              className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-400 hover:text-white underline underline-offset-4 cursor-pointer"
            >
              {showPrefs ? 'Hide topic & buyer type options' : 'Choose topics & buyer type'}
            </button>
          </div>
        )}

        {showPrefs && (
          <div
            className={`p-3 border space-y-2.5 ${
              isDark ? 'border-white/15 bg-white/[0.03]' : 'border-neutral-200 bg-[#FAFAFA]'
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {prefItems.map((item) => (
                <label
                  key={item.key}
                  className={`inline-flex items-center gap-2 text-[11px] cursor-pointer ${
                    isDark ? 'text-neutral-300' : 'text-neutral-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={preferences[item.key]}
                    onChange={() => handleTogglePref(item.key)}
                    className={isDark ? 'accent-white' : 'accent-black'}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className={`text-[10px] font-mono uppercase tracking-[0.12em] ${
                  isDark ? 'text-neutral-400' : 'text-neutral-500'
                }`}
              >
                Interest Profile:
              </span>
              {(['Corporate', 'Institutional', 'Retail', 'Newsletter'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCustomerType(t)}
                  className={`px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.08em] border cursor-pointer ${
                    customerType === t
                      ? isDark
                        ? 'bg-white text-black border-white'
                        : 'bg-black text-white border-black'
                      : isDark
                        ? 'border-white/20 text-neutral-400 hover:text-white'
                        : 'border-neutral-300 text-neutral-600 hover:border-black'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Explicit Unchecked-by-default Consent Checkbox */}
      <label
        className={`flex items-start gap-2.5 text-[11px] leading-relaxed cursor-pointer ${
          isDark ? 'text-neutral-400' : 'text-neutral-600'
        }`}
      >
        <input
          type="checkbox"
          checked={consentChecked}
          onChange={(e) => setConsentChecked(e.target.checked)}
          className={`mt-0.5 shrink-0 ${isDark ? 'accent-white' : 'accent-black'}`}
        />
        <span>
          Yes, I explicitly consent to receive email updates, collection lookbooks, and seasonal uniform offers from CHOUDHARY &amp; SONS. Unsubscribe anytime with one click.
        </span>
      </label>

      {error && (
        <p
          role="alert"
          className={`text-xs px-3 py-2 border ${
            isDark
              ? 'border-amber-400/50 bg-amber-950/40 text-amber-200'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {error}
        </p>
      )}

      {successMsg && (
        <div
          role="status"
          className={`text-xs px-3.5 py-2.5 border flex items-start gap-2 ${
            isDark
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-emerald-300 bg-emerald-50 text-emerald-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>{successMsg}</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('email-preferences')}
                className="underline underline-offset-4 text-[11px] cursor-pointer"
              >
                Manage preferences
              </button>
            )}
          </div>
        </div>
      )}
    </form>
  );

  if (variant === 'popup') {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="bg-white text-black max-w-lg w-full border border-black/20 shadow-2xl p-6 sm:p-8 space-y-5 relative">
          {onClosePopup && (
            <button
              type="button"
              onClick={onClosePopup}
              aria-label="Close newsletter signup"
              className="absolute top-4 right-4 w-8 h-8 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="space-y-2 pr-8">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500 inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              <span>CHOUDHARY &amp; SONS · PRIVATE DISPATCH</span>
            </p>
            <h3 className="font-display text-2xl font-semibold text-black">
              {config.heading}
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">{config.subheading}</p>
          </div>
          {formContent}
        </div>
      </div>
    );
  }

  if (variant === 'homepage') {
    return (
      <section className="py-12 sm:py-16 bg-[#FAFAFA] border-t border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              Official Collection &amp; Procurement Updates
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-black">
              {config.heading}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              {config.subheading}
            </p>
          </div>
          <div className="lg:col-span-7">{formContent}</div>
        </div>
      </section>
    );
  }

  // Footer variant
  return (
    <div className="pb-10 mb-10 border-b border-white/15 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-1.5">
        <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400">
          Direct Atelier Dispatch
        </p>
        <h3 className="font-display text-lg sm:text-xl font-semibold text-white">
          {config.heading}
        </h3>
        <p className="text-xs text-neutral-400 leading-relaxed max-w-md">
          {config.subheading}
        </p>
      </div>
      <div className="lg:col-span-7">{formContent}</div>
    </div>
  );
};
