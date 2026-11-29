import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { FactoryShowcaseSection } from '../components/FactoryShowcaseSection';
import { GarmentVisual } from '../components/GarmentVisual';
import { BrandSettings, PageRoute } from '../types';

interface AboutPageProps {
  brandSettings: BrandSettings;
  onNavigate: (route: PageRoute) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ brandSettings, onNavigate }) => {
  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
            About CHOUDHARY &amp; SONS
          </p>
          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-black text-balance max-w-3xl">
            {brandSettings.aboutTitle}
          </h1>
          <p className="mt-5 text-base sm:text-lg text-neutral-600 max-w-2xl leading-relaxed">
            {brandSettings.aboutLead}
          </p>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <div className="lg:col-span-5 bg-[#F8F8F8] border border-[#E5E5E5] min-h-[380px]">
          <GarmentVisual
            silhouette="formal-blazer"
            colorHex="#141414"
            accentHex="#2C2C2C"
            viewMode="detail"
            alt="CHOUDHARY & SONS textile construction detail"
          />
        </div>

        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-black">
            Our Approach to Modern Workwear
          </h2>
          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
            {brandSettings.aboutParagraph1}
          </p>
          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
            {brandSettings.aboutParagraph2}
          </p>

          <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#E5E5E5]">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                01. Material Discipline
              </p>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Curated poly-wool suiting, 2-ply cotton poplins, sanforized industrial drills, and clinical four-way stretch weaves.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                02. Repeatable Quality
              </p>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Standardised pattern blocks and documented dye lots so replenishment batches match initial deliveries cleanly.
              </p>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-7 py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Explore Collections</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="px-7 py-3.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F8F8F8] cursor-pointer"
            >
              Request Bulk Quotation
            </button>
          </div>
        </div>
      </section>

      <FactoryShowcaseSection config={brandSettings.factoryShowcase} variant="page" />
    </div>
  );
};

export interface PublicEnquiryPayload {
  source: 'Bulk Orders' | 'Contact';
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  industry: string;
  productRequirement: string;
  quantity: string;
  customisationDetails: string;
  timeline: string;
  message: string;
}

interface ContactPageProps {
  brandSettings: BrandSettings;
  onSubmitEnquiry: (enquiry: PublicEnquiryPayload) => Promise<void>;
  onNavigate: (route: PageRoute) => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  brandSettings,
  onSubmitEnquiry,
  onNavigate,
}) => {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('General Uniform Enquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmitEnquiry({
        source: 'Contact',
        companyName: company.trim() || 'Individual / Direct Contact',
        contactPerson: name.trim(),
        email: email.trim(),
        phone: phone.trim() || 'Not provided',
        industry: 'General Enquiry',
        productRequirement: subject,
        quantity: 'To be discussed',
        customisationDetails: 'To be discussed',
        timeline: 'Flexible',
        message: message.trim(),
      });

      setSent(true);
      setName('');
      setCompany('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch {
      setErrorMsg('Unable to submit your enquiry right now. Please verify your email and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
            Contact CHOUDHARY &amp; SONS
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-black">
            Start a Conversation
          </h1>
          <p className="mt-4 text-base text-neutral-600 max-w-2xl leading-relaxed">
            Reach out for catalog specifications, fabric swatch requests, sizing consultations, or partnership discussions.
          </p>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left Honest Contact Directory (No invented details) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="border border-[#E5E5E5] p-6 sm:p-7 bg-[#FAFAFA] space-y-5">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Official Contact Details
              </p>
              <p className="mt-1.5 text-xs text-neutral-500 leading-relaxed">
                Contact information can be updated live in the Admin Dashboard under Banners &amp; Brand.
              </p>
            </div>

            <div className="space-y-4 pt-3 border-t border-[#E5E5E5] text-sm">
              <div>
                <p className="text-xs font-mono uppercase text-neutral-500">Email</p>
                <p className="mt-1 font-medium text-black">
                  {brandSettings.contactEmail || 'To be added in Brand Settings'}
                </p>
              </div>
              <div>
                <p className="text-xs font-mono uppercase text-neutral-500">Phone</p>
                <p className="mt-1 font-medium text-black">
                  {brandSettings.contactPhone || 'To be added in Brand Settings'}
                </p>
              </div>
              <div>
                <p className="text-xs font-mono uppercase text-neutral-500">Office / Unit Address</p>
                <p className="mt-1 font-medium text-black">
                  {brandSettings.officeAddress || 'To be added in Brand Settings'}
                </p>
              </div>
              <div>
                <p className="text-xs font-mono uppercase text-neutral-500">Availability</p>
                <p className="mt-1 text-neutral-700">{brandSettings.workingHours}</p>
              </div>
            </div>
          </div>

          <div className="border border-black bg-black text-white p-6 sm:p-7">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-400">
              Bulk Requirements
            </p>
            <h2 className="mt-2 font-display text-lg font-semibold">
              Need a Formal Quotation?
            </h2>
            <p className="mt-2 text-xs text-neutral-400 leading-relaxed">
              Use our dedicated Bulk Orders form to specify garment categories, quantities, embroidery, and delivery schedules.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:underline underline-offset-4 cursor-pointer"
            >
              <span>Open Bulk Orders Form</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Direct Message Form */}
        <div className="lg:col-span-8 border border-[#E5E5E5] p-6 sm:p-10 bg-white">
          {sent ? (
            <div className="py-12 text-center max-w-md mx-auto">
              <CheckCircle2 className="w-12 h-12 text-black mx-auto stroke-[1.4]" />
              <h2 className="mt-4 font-display text-2xl font-semibold text-black">
                Message Logged
              </h2>
              <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                Your enquiry has been securely saved and routed to the CHOUDHARY &amp; SONS team for review.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-black pb-4 border-b border-[#EFEFEF]">
                Direct Enquiry Form
              </h2>
              {errorMsg && (
                <div className="p-3.5 border border-black bg-[#F8F8F8] text-xs text-black">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Company / Organisation
                  </label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-black mb-1.5">Topic</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none bg-white"
                  >
                    <option>General Uniform Enquiry</option>
                    <option>Fabric Swatch Request</option>
                    <option>Sizing &amp; Fit Consultation</option>
                    <option>Custom Institutional Program</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Message *
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your requirements..."
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none resize-y"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-8 py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{submitting ? 'Sending...' : 'Send Enquiry'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
