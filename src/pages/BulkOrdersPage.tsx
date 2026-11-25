import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Category, PageRoute, Product } from '../types';
import { PublicEnquiryPayload } from './AboutContactPages';

interface BulkOrdersPageProps {
  categories: Category[];
  prefillProduct?: Product | null;
  onSubmitEnquiry: (enquiry: PublicEnquiryPayload) => Promise<void>;
  onNavigate: (route: PageRoute) => void;
}

const VOLUME_TIERS = [
  {
    tier: 'Tier 01',
    range: '25 – 99 Units',
    audience: 'Boutique Teams & Branch Rollouts',
    highlights: [
      'Core catalog silhouettes in stock monochrome fabrics',
      'Computerised chest or sleeve logo embroidery',
      'Graded XS–3XL size distribution',
      'Dedicated pre-production sample sign-off',
    ],
  },
  {
    tier: 'Tier 02',
    range: '100 – 499 Units',
    audience: 'Growing Enterprises & Multi-Site Ops',
    highlights: [
      'Tiered factory-direct volume pricing',
      'Custom woven neck labels & branded packaging',
      'Optional contrast piping, collar tipping, and trims',
      'Archived pattern & dye-lot specs for seamless reorders',
    ],
  },
  {
    tier: 'Tier 03',
    range: '500+ Units',
    audience: 'Large-Scale Institutional Programs',
    highlights: [
      'Custom Pantone fabric dyeing & exclusive textile runs',
      'Department-wise silhouette & kit architecture',
      'On-demand phased dispatch schedules',
      'Dedicated institutional account coordination',
    ],
  },
];

export const BulkOrdersPage: React.FC<BulkOrdersPageProps> = ({
  categories,
  prefillProduct,
  onSubmitEnquiry,
  onNavigate,
}) => {
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [industry, setIndustry] = useState('Corporate & Financial Services');
  const [category, setCategory] = useState(
    prefillProduct?.categoryName || categories[0]?.name || 'Formal Uniforms'
  );
  const [estimatedQuantity, setEstimatedQuantity] = useState('100 - 250 units');
  const [customisation, setCustomisation] = useState('Logo Embroidery');
  const [timeline, setTimeline] = useState('Within 4 weeks');
  const [notes, setNotes] = useState(
    prefillProduct
      ? `Requesting bulk quotation for ${prefillProduct.name} (${prefillProduct.sku}).`
      : ''
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (prefillProduct) {
      setCategory(prefillProduct.categoryName);
      setNotes(`Requesting bulk quotation for ${prefillProduct.name} (${prefillProduct.sku}).`);
    }
  }, [prefillProduct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim() || !email.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmitEnquiry({
        source: 'Bulk Orders',
        companyName: companyName.trim(),
        contactPerson: contactName.trim(),
        email: email.trim(),
        phone: phone.trim() || 'Not provided',
        industry,
        productRequirement: category,
        quantity: estimatedQuantity,
        customisationDetails: customisation,
        timeline,
        message: notes.trim() || 'Standard quotation request.',
      });

      setSubmitted(true);
      setCompanyName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setNotes('');
    } catch {
      setErrorMsg('Unable to submit your quotation request right now. Please check your details and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      {/* Dark Editorial B2B Hero */}
      <section className="bg-black text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-atelier-grid-dark">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-400">
            B2B Uniform Manufacturing
          </p>
          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] leading-tight text-balance max-w-3xl">
            Bulk Orders &amp; Institutional Quotations
          </h1>
          <p className="mt-4 text-base text-neutral-400 max-w-2xl leading-relaxed">
            Direct manufacturing for corporate rollouts, plant floors, technical service fleets, hospitality groups, and healthcare networks. Submit your program requirements below for tailored pricing and sampling timelines.
          </p>
        </div>
      </section>

      {/* Volume Manufacturing Tiers */}
      <section className="bg-[#F8F8F8] border-b border-[#E5E5E5] py-14 sm:py-18">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="mb-10">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
              Production Structure
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-black">
              Volume Tiers &amp; Customisation Scope
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {VOLUME_TIERS.map((item) => (
              <div
                key={item.tier}
                className="bg-white border border-[#E5E5E5] p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-neutral-500">
                    <span>{item.tier}</span>
                    <span>Factory Direct</span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-black font-mono tabular-nums">
                    {item.range}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">{item.audience}</p>
                  <ul className="mt-6 pt-5 border-t border-[#EFEFEF] space-y-2.5 text-sm text-neutral-700">
                    {item.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2.5">
                        <span className="text-black font-mono text-xs mt-0.5">—</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quotation Enquiry Form */}
      <section className="py-14 sm:py-20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Left Process Steps */}
          <div className="lg:col-span-4 space-y-6">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
                Quotation Workflow
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-black">
                How Bulk Manufacturing Works
              </h2>
            </div>
            <ol className="divide-y divide-[#EFEFEF] border-y border-[#EFEFEF]">
              {[
                {
                  step: '01',
                  title: 'Specification Review',
                  text: 'Share garment types, quantities, branding method, and desired delivery schedule.',
                },
                {
                  step: '02',
                  title: 'Fabric Swatches & Quotation',
                  text: 'Receive itemised tiered unit pricing along with fabric GSM options.',
                },
                {
                  step: '03',
                  title: 'Pre-Production Sample & Sizing',
                  text: 'Approve stitched embroidery proofs and graded size-trial sets prior to full cutting.',
                },
                {
                  step: '04',
                  title: 'Production, QC & Dispatch',
                  text: 'Piece-level inspection, size-sorted kit packing, and tracked institutional delivery.',
                },
              ].map((s) => (
                <li key={s.step} className="py-5 flex gap-4">
                  <span className="font-mono text-xs text-neutral-400 pt-0.5">{s.step}.</span>
                  <div>
                    <h3 className="text-sm font-semibold text-black">{s.title}</h3>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Right Form Container */}
          <div className="lg:col-span-8 bg-[#F8F8F8] border border-[#E5E5E5] p-6 sm:p-10">
            {submitted ? (
              <div className="py-12 text-center max-w-md mx-auto">
                <CheckCircle2 className="w-12 h-12 text-black mx-auto stroke-[1.4]" />
                <h3 className="mt-4 font-display text-2xl font-semibold text-black">
                  Quotation Enquiry Received
                </h3>
                <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                  Your bulk uniform requirement has been saved to our institutional quotation queue. Our team will respond with fabric options and tiered pricing.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                  >
                    Submit Another Enquiry
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="px-6 py-3 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-white cursor-pointer"
                  >
                    Browse Uniform Catalog
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="border-b border-[#E5E5E5] pb-4">
                  <h3 className="font-display text-xl font-semibold text-black">
                    Bulk Quotation Enquiry Form
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    All fields marked with * are required to prepare an accurate manufacturing quotation.
                  </p>
                </div>
                {errorMsg && (
                  <div className="p-3.5 border border-black bg-white text-xs text-black">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Company / Organisation Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g., Meridian Hospitality Pvt. Ltd."
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Contact Person *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name & designation"
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Work Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="procurement@company.com"
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Phone / Direct Contact
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Include country / area code"
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Industry Sector
                    </label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    >
                      <option>Corporate &amp; Financial Services</option>
                      <option>Manufacturing &amp; Plant Operations</option>
                      <option>Engineering &amp; Technical Services</option>
                      <option>Hospitality &amp; Fine Dining</option>
                      <option>Healthcare &amp; Diagnostics</option>
                      <option>Retail, Aviation &amp; Logistics</option>
                      <option>Education &amp; Institutions</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Uniform Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                      <option value="Multiple Categories">Multiple Categories</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Estimated Order Volume
                    </label>
                    <select
                      value={estimatedQuantity}
                      onChange={(e) => setEstimatedQuantity(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    >
                      <option>25 - 99 units</option>
                      <option>100 - 250 units</option>
                      <option>250 - 500 units</option>
                      <option>500 - 1,000 units</option>
                      <option>1,000+ units</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Branding &amp; Customisation
                    </label>
                    <select
                      value={customisation}
                      onChange={(e) => setCustomisation(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    >
                      <option>Logo Embroidery</option>
                      <option>Embroidery + Custom Woven Labels</option>
                      <option>Screen / DTF Logo Print</option>
                      <option>Custom Fabric Dye &amp; Bespoke Pattern</option>
                      <option>Unbranded Standard Uniforms</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Target Delivery Timeline
                    </label>
                    <select
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    >
                      <option>Urgent — Within 2 weeks</option>
                      <option>Standard — Within 4 weeks</option>
                      <option>Planned Rollout — 6 to 8 weeks</option>
                      <option>Flexible / Annual Contract Planning</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Garment Specifications, Sizes &amp; Notes
                    </label>
                    <textarea
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Specify garment mix, preferred fabric weight (GSM), colourways, size range, or logo placement requirements..."
                      className="w-full px-3.5 py-2.5 bg-white text-sm border border-[#D4D4D4] focus:border-black focus:outline-none resize-y"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-neutral-500">
                    Submitted enquiries are stored securely for direct factory quotation review.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto px-6 sm:px-8 py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer whitespace-normal sm:whitespace-nowrap"
                  >
                    <span>{submitting ? 'Submitting...' : 'Submit Quotation Request'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
