import React, { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { NewsletterSignupSection } from './NewsletterSignupSection';
import { BrandSettings, Category, CategorySlug, PageRoute } from '../types';
import { normalizeHomepageLayoutConfig } from '../config/storefrontStudio';

interface FooterProps {
  categories: Category[];
  brandSettings: BrandSettings;
  onNavigate: (route: PageRoute) => void;
  onSelectCategory: (slug: CategorySlug) => void;
}

function safeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export const Footer: React.FC<FooterProps> = ({
  categories,
  brandSettings,
  onNavigate,
  onSelectCategory,
}) => {
  const [policyModal, setPolicyModal] = useState<
    'privacy' | 'shipping' | 'returns' | 'terms' | null
  >(null);

  const layoutConfig = useMemo(
    () => normalizeHomepageLayoutConfig(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );

  const footerExtras = layoutConfig.footerExtras!;

  const policyContent = {
    privacy: {
      title: 'Privacy & Marketing Consent Policy',
      body:
        brandSettings.privacyPolicy ||
        'CHOUDHARY & SONS collects customer contact and order information strictly to fulfil orders, prepare institutional quotations, and—only where explicitly opted in—send product launches and promotional emails. Customers may update preferences or unsubscribe with one click at any time without logging in.',
    },
    shipping: {
      title: 'Production & Dispatch Policy',
      body:
        brandSettings.shippingPolicy ||
        'Ready-stock sample orders are prepared after order confirmation. Institutional and customised bulk batches follow pre-production fit approval and scheduled pan-India dispatch timelines specified on your formal quotation.',
    },
    returns: {
      title: 'Sizing, Alterations & Returns Policy',
      body:
        brandSettings.returnsPolicy ||
        'Standard uncustomised retail samples may be inspected for sizing exchange in line with direct order confirmation. Custom-embroidered or bespoke bulk batches are manufactured against pre-approved physical samples and graded size sheets.',
    },
    terms: {
      title: 'Terms & Conditions',
      body:
        footerExtras.termsAndConditions ||
        'All institutional and sample orders are governed by pre-production fabric and fit approvals, agreed dispatch schedules, and formal written quotation terms issued by CHOUDHARY & SONS.',
    },
  };

  const socialLinks = [
    { label: 'Instagram', href: safeHref(footerExtras.instagramUrl) },
    { label: 'LinkedIn', href: safeHref(footerExtras.linkedinUrl) },
    { label: 'WhatsApp', href: safeHref(footerExtras.whatsappUrl) },
  ].filter((s): s is { label: string; href: string } => Boolean(s.href));

  return (
    <footer className="bg-black text-white border-t border-white/10">
      <div
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10"
        style={{
          paddingTop: 'var(--cs-footer-py, 56px)',
          paddingBottom: 'calc(var(--cs-footer-py, 56px) * 0.72)',
        }}
      >
        <NewsletterSignupSection
          variant="footer"
          brandSettings={brandSettings}
          onNavigate={onNavigate}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/15">
          {/* Brand & Verified Contact Column */}
          <div className="lg:col-span-4 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-left cursor-pointer"
            >
              <BrandLogo
                logoDataUrl={brandSettings.logoDataUrl}
                brandIdentity={brandSettings.brandIdentity}
                placement="footer"
                variant="light"
                size="md"
              />
            </button>
            <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
              {brandSettings.brandTagline ||
                'Your Trusted Uniform Manufacturer — tailored formal, corporate, industrial, technical, hospitality, and healthcare uniforms crafted for fit consistency and repeat-batch precision.'}
            </p>
            {brandSettings.footerNote && (
              <p className="text-xs text-neutral-400 leading-relaxed max-w-sm">
                {brandSettings.footerNote}
              </p>
            )}

            {footerExtras.showContact && (
              <div className="pt-1 space-y-1.5 text-xs text-neutral-400">
                <p className="text-white font-medium">Direct Contact</p>
                {brandSettings.contactEmail && (
                  <p>
                    Email:{' '}
                    <a
                      href={`mailto:${brandSettings.contactEmail}`}
                      className="text-neutral-300 hover:text-white underline-offset-4 hover:underline"
                    >
                      {brandSettings.contactEmail}
                    </a>
                  </p>
                )}
                {brandSettings.contactPhone && (
                  <p>
                    Phone:{' '}
                    <span className="text-neutral-300">{brandSettings.contactPhone}</span>
                  </p>
                )}
                {brandSettings.officeAddress && (
                  <p>
                    Address: <span className="text-neutral-300">{brandSettings.officeAddress}</span>
                  </p>
                )}
                {!brandSettings.contactEmail && !brandSettings.contactPhone && (
                  <p className="text-neutral-400">
                    Reach our factory desk directly via Contact &amp; Bulk Enquiry.
                  </p>
                )}
              </div>
            )}

            {socialLinks.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {socialLinks.map((soc) => (
                  <a
                    key={soc.label}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 border border-white/20 text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-300 hover:text-white hover:border-white transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>{soc.label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Categories Column */}
          {footerExtras.showCategories && (
            <div className="lg:col-span-3">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-400 mb-4">
                Uniform Categories
              </h3>
              <ul className="space-y-2.5 text-sm text-neutral-300">
                {[...categories]
                  .filter((c) => c.visible && c.active !== false)
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((cat) => (
                    <li key={cat.id}>
                      <button
                        type="button"
                        onClick={() => onSelectCategory(cat.slug)}
                        className="hover:text-white transition-colors cursor-pointer text-left"
                      >
                        {cat.name}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {/* Company & B2B Navigation Column */}
          {footerExtras.showNavigation && (
            <div className="lg:col-span-2">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-400 mb-4">
                Navigation
              </h3>
              <ul className="space-y-2.5 text-sm text-neutral-300">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    All Products
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('custom-uniforms')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Custom Uniforms
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('industries')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Industries Served
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('bulk-orders')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    B2B Bulk Orders
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('journal')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Uniform Journal &amp; Insights
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('about')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    About CHOUDHARY &amp; SONS
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('contact')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Contact
                  </button>
                </li>
                <li className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => onNavigate('admin-login')}
                    className="text-neutral-500 hover:text-neutral-200 transition-colors cursor-pointer text-[11px] font-mono uppercase tracking-[0.1em]"
                  >
                    Owner Portal
                  </button>
                </li>
              </ul>
            </div>
          )}

          {/* Customer Account & Releases Column */}
          {footerExtras.showAccountColumn && (
            <div className="lg:col-span-3 space-y-3.5">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-400">
                Customer Account &amp; Releases
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Register a customer account to track orders, save delivery addresses, and opt in to
                seasonal uniform catalogues and product launches.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="w-full py-2.5 px-4 bg-white text-black text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-200 transition-colors inline-flex items-center justify-between cursor-pointer"
                >
                  <span>Create Customer Account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('email-preferences')}
                  className="w-full py-2.5 px-4 border border-white/25 text-neutral-200 text-xs uppercase tracking-[0.14em] hover:border-white hover:text-white transition-colors text-left cursor-pointer"
                >
                  Manage Email Preferences
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Copyright Row */}
        <div className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-neutral-500">
          <p>
            {footerExtras.copyrightText.trim() ||
              `© ${new Date().getFullYear()} CHOUDHARY & SONS. All rights reserved.`}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setPolicyModal('privacy')}
              className="hover:text-neutral-300 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('shipping')}
              className="hover:text-neutral-300 transition-colors cursor-pointer"
            >
              Shipping &amp; Dispatch
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('returns')}
              className="hover:text-neutral-300 transition-colors cursor-pointer"
            >
              Returns &amp; Alterations
            </button>
            {footerExtras.showTermsLink && (
              <button
                type="button"
                onClick={() => setPolicyModal('terms')}
                className="hover:text-neutral-300 transition-colors cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('unsubscribe')}
              className="hover:text-neutral-300 transition-colors cursor-pointer"
            >
              Unsubscribe
            </button>
          </div>
        </div>
      </div>

      {policyModal && (
        <div
          className="cs-backdrop-fade fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPolicyModal(null)}
        >
          <div
            className="cs-modal-pop bg-white text-black max-w-lg w-full p-6 sm:p-8 border border-black/20 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.16em]">
                {policyContent[policyModal].title}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close policy dialog"
                className="w-8 h-8 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
              {policyContent[policyModal].body}
            </p>
          </div>
        </div>
      )}
    </footer>
  );
};
