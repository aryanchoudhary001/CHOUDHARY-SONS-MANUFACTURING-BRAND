import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Plus, Printer, Trash2 } from 'lucide-react';
import {
  deleteQuotationFromFirestore,
  saveQuotationToFirestore,
} from '../../lib/firestoreService';
import {
  BrandSettings,
  Enquiry,
  Product,
  Quotation,
  QuotationItem,
  QuotationStatus,
} from '../../types';

interface QuotationsPanelProps {
  quotations: Quotation[];
  enquiries: Enquiry[];
  products: Product[];
  brandSettings: BrandSettings;
  prefillEnquiryId?: string | null;
  onClearPrefill?: () => void;
}

const QUOTE_STATUSES: QuotationStatus[] = [
  'Draft',
  'Sent',
  'Accepted',
  'Revised',
  'Expired',
  'Cancelled',
];

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function defaultValidityDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toISOString().slice(0, 10);
}

export const QuotationsPanel: React.FC<QuotationsPanelProps> = ({
  quotations,
  enquiries,
  products,
  brandSettings,
  prefillEnquiryId,
  onClearPrefill,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quoteNumber, setQuoteNumber] = useState(
    () => `CS-Q-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`
  );
  const [enquiryId, setEnquiryId] = useState('');
  const [customerUid, setCustomerUid] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [items, setItems] = useState<QuotationItem[]>([
    { description: '', specification: '', quantity: 25, unitPrice: 0 },
  ]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountNote, setDiscountNote] = useState('');
  // Tax is strictly owner-configured (defaults to blank / 0% — never invents a GST rate)
  const [taxLabel, setTaxLabel] = useState(brandSettings.defaultTaxLabel || '');
  const [taxPercent, setTaxPercent] = useState(brandSettings.defaultTaxPercent || 0);
  const [validUntil, setValidUntil] = useState(defaultValidityDate);
  const [notes, setNotes] = useState(
    'Pre-production size-set approval before bulk cutting. Delivery timeline confirmed upon order release.'
  );
  const [status, setStatus] = useState<QuotationStatus>('Draft');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.quantity) || 0) * Math.max(0, Number(it.unitPrice) || 0),
      0
    );
    const safeDiscount = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
    const taxable = Math.max(0, subtotal - safeDiscount);
    const safeTaxPct = Math.max(0, Math.min(100, Number(taxPercent) || 0));
    const taxAmount = Math.round((taxable * safeTaxPct) / 100);
    const grandTotal = taxable + taxAmount;
    return { subtotal, safeDiscount, taxAmount, grandTotal };
  }, [items, discountAmount, taxPercent]);

  const resetForm = () => {
    setEditingId(null);
    setQuoteNumber(`CS-Q-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
    setEnquiryId('');
    setCustomerUid(null);
    setCustomerName('');
    setCompanyName('');
    setCustomerEmail('');
    setCustomerPhone('');
    setItems([{ description: '', specification: '', quantity: 25, unitPrice: 0 }]);
    setDiscountAmount(0);
    setDiscountNote('');
    setTaxLabel(brandSettings.defaultTaxLabel || '');
    setTaxPercent(brandSettings.defaultTaxPercent || 0);
    setValidUntil(defaultValidityDate());
    setNotes(
      'Pre-production size-set approval before bulk cutting. Delivery timeline confirmed upon order release.'
    );
    setStatus('Draft');
    setMessage('');
    setError('');
  };

  const prefillFromEnquiry = (enqId: string) => {
    setEnquiryId(enqId);
    const enq = enquiries.find((e) => e.id === enqId);
    if (!enq) return;
    setCustomerUid(enq.customerUid || null);
    setCustomerName(enq.contactPerson || enq.contactName || '');
    setCompanyName(enq.companyName || '');
    setCustomerEmail(enq.email || '');
    setCustomerPhone(enq.phone || '');

    if (enq.customDesignSnapshot) {
      const snap = enq.customDesignSnapshot;
      const sizeStr = Object.entries(snap.standardSizes || {})
        .filter(([, q]) => q > 0)
        .map(([sz, q]) => `${sz}:${q}`)
        .join(', ');
      const customStr = Object.entries(snap.customMeasurements || {})
        .filter(([, val]) => String(val).trim())
        .map(([k, val]) => `${k}:${val}${snap.unit}`)
        .join(', ');
      const placementsStr = (snap.placements || [])
        .map((p) => (p.type === 'text' ? `${p.zone} (Text: ${p.textContent})` : `${p.zone} (Logo)`))
        .join(', ');
      const specLines = [
        `Industry: ${snap.otherIndustry ? `${snap.industryName} (${snap.otherIndustry})` : snap.industryName}`,
        `Fabric: ${snap.fabricName}${snap.fabricGsm ? ` (${snap.fabricGsm})` : ''}`,
        `Primary Shade: ${snap.colors?.primary?.name || 'Custom'}`,
        `Branding: ${snap.brandingMethod}${placementsStr ? ` — ${placementsStr}` : ''}`,
        sizeStr ? `Sizes: ${sizeStr}` : '',
        customStr ? `Custom Measurements (${snap.unit}): ${customStr}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      const qty =
        snap.totalUnits > 0
          ? snap.totalUnits
          : parseInt(String(enq.quantity || '').replace(/[^0-9]/g, ''), 10) || 25;
      setItems([
        {
          description: `Custom ${snap.garmentName} (${snap.fabricName})`,
          specification: specLines,
          quantity: qty,
          unitPrice: 0,
        },
      ]);
      return;
    }

    const parsedQty = parseInt(String(enq.quantity || '').replace(/[^0-9]/g, ''), 10) || 25;
    setItems([
      {
        description: enq.productRequirement || 'Custom Institutional Uniform',
        specification: enq.customisationDetails || enq.industry || '',
        quantity: parsedQty,
        unitPrice: 0,
      },
    ]);
  };

  useEffect(() => {
    if (!prefillEnquiryId) return;
    prefillFromEnquiry(prefillEnquiryId);
    onClearPrefill?.();
  }, [prefillEnquiryId]);

  const loadQuotation = (q: Quotation) => {
    setEditingId(q.quotationId);
    setQuoteNumber(q.quoteNumber);
    setEnquiryId(q.enquiryId || '');
    setCustomerUid(q.customerUid || null);
    setCustomerName(q.customerName);
    setCompanyName(q.companyName);
    setCustomerEmail(q.customerEmail);
    setCustomerPhone(q.customerPhone);
    setItems(q.items.length ? q.items : [{ description: '', quantity: 1, unitPrice: 0 }]);
    setDiscountAmount(q.discountAmount);
    setDiscountNote(q.discountNote || '');
    setTaxLabel(q.taxLabel || '');
    setTaxPercent(q.taxPercent || 0);
    setValidUntil(q.validUntil || defaultValidityDate());
    setNotes(q.notes || '');
    setStatus(q.status);
    setMessage('');
    setError('');
  };

  const updateItem = (idx: number, patch: Partial<QuotationItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    if (!customerName.trim() || !customerEmail.trim()) {
      setError('Customer name and email address are required.');
      return;
    }
    const cleanItems = items.filter((it) => it.description.trim() && it.quantity > 0);
    if (cleanItems.length === 0) {
      setError('Add at least one quotation line item.');
      return;
    }
    setSaving(true);
    try {
      const id = await saveQuotationToFirestore(
        {
          quotationId: editingId || undefined,
          quoteNumber,
          enquiryId: enquiryId || undefined,
          customerUid: customerUid || null,
          customerName,
          companyName,
          customerEmail,
          customerPhone,
          items: cleanItems,
          subtotal: totals.subtotal,
          discountAmount: totals.safeDiscount,
          discountNote: discountNote || undefined,
          taxLabel,
          taxPercent,
          taxAmount: totals.taxAmount,
          grandTotal: totals.grandTotal,
          validUntil,
          notes,
          status,
        },
        !editingId
      );
      setEditingId(id);
      setMessage(`Quotation ${quoteNumber} saved to Firestore.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quotation.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintPdf = (qData: {
    quoteNumber: string;
    customerName: string;
    companyName: string;
    customerEmail: string;
    customerPhone: string;
    items: QuotationItem[];
    subtotal: number;
    discountAmount: number;
    discountNote?: string;
    taxLabel: string;
    taxPercent: number;
    taxAmount: number;
    grandTotal: number;
    validUntil: string;
    notes: string;
  }) => {
    const sym = brandSettings.currencySymbol || '₹';
    const rowsHtml = qData.items
      .map(
        (it, i) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5e5e5;">${i + 1}</td>
        <td style="padding:10px;border-bottom:1px solid #e5e5e5;">
          <strong>${escapeHtml(it.description)}</strong>
          ${it.specification ? `<div style="font-size:11px;color:#525252;margin-top:2px;">${escapeHtml(it.specification)}</div>` : ''}
        </td>
        <td style="padding:10px;border-bottom:1px solid #e5e5e5;text-align:right;">${it.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #e5e5e5;text-align:right;">${sym}${Number(it.unitPrice).toLocaleString('en-IN')}</td>
        <td style="padding:10px;border-bottom:1px solid #e5e5e5;text-align:right;">${sym}${(Number(it.quantity) * Number(it.unitPrice)).toLocaleString('en-IN')}</td>
      </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Quotation ${escapeHtml(qData.quoteNumber)} - CHOUDHARY &amp; SONS</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111; margin: 36px; font-size: 13px; }
    .hdr { display:flex; justify-content:space-between; border-bottom: 2px solid #0a0a0a; padding-bottom: 16px; margin-bottom: 24px; }
    table { width:100%; border-collapse:collapse; margin-top: 16px; }
    th { text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:0.1em; padding:10px; background:#f5f5f5; border-bottom:1px solid #0a0a0a; }
    .totals { width: 300px; margin-left: auto; margin-top: 20px; }
    .totals div { display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #ececec; }
    .grand { font-size:16px; font-weight:700; border-top:2px solid #0a0a0a; border-bottom:2px solid #0a0a0a; padding:10px 0 !important; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div style="font-size:20px;font-weight:700;letter-spacing:0.24em;">CHOUDHARY &amp; SONS</div>
      <div style="font-size:11px;color:#525252;margin-top:4px;">${escapeHtml(brandSettings.brandTagline || 'Your Trusted Uniform Manufacturer')}</div>
      ${brandSettings.officeAddress ? `<div style="font-size:11px;color:#525252;margin-top:4px;">${escapeHtml(brandSettings.officeAddress)}</div>` : ''}
      ${brandSettings.contactEmail || brandSettings.contactPhone ? `<div style="font-size:11px;color:#525252;">${escapeHtml(brandSettings.contactEmail)} ${escapeHtml(brandSettings.contactPhone)}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:#525252;">FORMAL QUOTATION</div>
      <div style="font-size:16px;font-weight:700;margin-top:4px;">${escapeHtml(qData.quoteNumber)}</div>
      <div style="font-size:11px;color:#525252;margin-top:4px;">Date: ${new Date().toISOString().slice(0, 10)}</div>
      <div style="font-size:11px;color:#525252;">Valid Until: ${escapeHtml(qData.validUntil)}</div>
    </div>
  </div>
  <div style="margin-bottom:20px;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#525252;">Prepared For</div>
    <div style="font-weight:700;margin-top:4px;">${escapeHtml(qData.companyName || qData.customerName)}</div>
    <div>Attn: ${escapeHtml(qData.customerName)}</div>
    <div style="color:#525252;">${escapeHtml(qData.customerEmail)} ${qData.customerPhone ? ' · ' + escapeHtml(qData.customerPhone) : ''}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:40px;">#</th>
        <th>Item &amp; Specification</th>
        <th style="text-align:right;width:80px;">Qty</th>
        <th style="text-align:right;width:110px;">Unit Price</th>
        <th style="text-align:right;width:120px;">Line Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${sym}${qData.subtotal.toLocaleString('en-IN')}</span></div>
    ${qData.discountAmount > 0 ? `<div><span>Discount${qData.discountNote ? ' (' + escapeHtml(qData.discountNote) + ')' : ''}</span><span>-${sym}${qData.discountAmount.toLocaleString('en-IN')}</span></div>` : ''}
    ${qData.taxPercent > 0 ? `<div><span>${escapeHtml(qData.taxLabel || 'Tax')} (${qData.taxPercent}%)</span><span>${sym}${qData.taxAmount.toLocaleString('en-IN')}</span></div>` : ''}
    <div class="grand"><span>Grand Total</span><span>${sym}${qData.grandTotal.toLocaleString('en-IN')}</span></div>
  </div>
  ${qData.notes ? `<div style="margin-top:28px;padding-top:14px;border-top:1px solid #e5e5e5;"><div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#525252;margin-bottom:6px;">Terms &amp; Notes</div><div style="white-space:pre-line;color:#333;">${escapeHtml(qData.notes)}</div></div>` : ''}
</body>
</html>`;

    // Hidden iframe print (no window.open needed — compatible with iframe preview)
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const docObj = iframe.contentDocument || iframe.contentWindow?.document;
    if (docObj) {
      docObj.open();
      docObj.write(html);
      docObj.close();
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-black">
            B2B Quotations &amp; Proposal Builder
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Create institutional price quotes from bulk enquiries, apply authorised discounts or
            optional owner-configured tax, and print/save as PDF.
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 border border-black text-xs font-mono uppercase cursor-pointer self-start"
          >
            + New Blank Quotation
          </button>
        )}
      </div>

      {message && (
        <div className="p-3.5 border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3.5 border border-red-200 bg-red-50 text-xs text-red-800">{error}</div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-[#E5E5E5] p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Quotation Number
            </label>
            <input
              type="text"
              required
              value={quoteNumber}
              onChange={(e) => setQuoteNumber(e.target.value)}
              className="w-full border border-[#D4D4D4] px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Prefill From Enquiry (Optional)
            </label>
            <select
              value={enquiryId}
              onChange={(e) => prefillFromEnquiry(e.target.value)}
              className="w-full border border-[#D4D4D4] px-3 py-2 text-xs bg-white"
            >
              <option value="">Standalone Quotation</option>
              {enquiries.map((enq) => (
                <option key={enq.id} value={enq.id}>
                  {enq.companyName} ({enq.quantity})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Valid Until
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full border border-[#D4D4D4] px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as QuotationStatus)}
              className="w-full border border-[#D4D4D4] px-3 py-2 text-xs bg-white"
            >
              {QUOTE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Contact Person Name *"
            className="border border-[#D4D4D4] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company / Institution Name"
            className="border border-[#D4D4D4] px-3 py-2 text-xs"
          />
          <input
            type="email"
            required
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="Customer Email *"
            className="border border-[#D4D4D4] px-3 py-2 text-xs"
          />
          <input
            type="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="Phone Number"
            className="border border-[#D4D4D4] px-3 py-2 text-xs"
          />
        </div>

        {/* Line Items */}
        <div className="space-y-2.5 pt-2 border-t border-[#EFEFEF]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-black font-semibold">
              Line Items
            </p>
            <button
              type="button"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  { description: '', specification: '', quantity: 25, unitPrice: 0 },
                ])
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-black text-[11px] font-mono uppercase cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Item
            </button>
          </div>

          {items.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#FAFAFA] p-2.5 border border-[#ECECEC]"
            >
              <select
                aria-label="Pick product from catalogue"
                value={item.productId || ''}
                onChange={(e) => {
                  const found = products.find((p) => p.id === e.target.value);
                  if (found) {
                    updateItem(idx, {
                      productId: found.id,
                      description: found.name,
                      specification: `${found.fabric} (${found.gsm})`,
                      unitPrice: found.price,
                      quantity: Math.max(item.quantity, found.moq),
                    });
                  }
                }}
                className="md:col-span-3 border border-[#D4D4D4] bg-white px-2 py-1.5 text-xs"
              >
                <option value="">Catalogue product (optional)...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({brandSettings.currencySymbol}
                    {p.price})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={item.description}
                onChange={(e) => updateItem(idx, { description: e.target.value })}
                placeholder="Garment / item name *"
                className="md:col-span-3 border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={item.specification || ''}
                onChange={(e) => updateItem(idx, { specification: e.target.value })}
                placeholder="Fabric / embroidery note"
                className="md:col-span-2 border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={1}
                value={item.quantity}
                onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) || 1 })}
                placeholder="Qty"
                className="md:col-span-1 border border-[#D4D4D4] bg-white px-2 py-1.5 text-xs font-mono"
              />
              <input
                type="number"
                min={0}
                value={item.unitPrice}
                onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) || 0 })}
                placeholder="Unit ₹"
                className="md:col-span-2 border border-[#D4D4D4] bg-white px-2 py-1.5 text-xs font-mono"
              />
              <div className="md:col-span-1 flex items-center justify-end">
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Discount & Optional Owner-Configured Tax */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-[#EFEFEF]">
          <div className="md:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Authorised Discount ({brandSettings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Discount Reason (Optional)
                </label>
                <input
                  type="text"
                  value={discountNote}
                  onChange={(e) => setDiscountNote(e.target.value)}
                  placeholder="e.g., Institutional 100+ unit tier"
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Optional Tax Label (Owner-Set)
                </label>
                <input
                  type="text"
                  value={taxLabel}
                  onChange={(e) => setTaxLabel(e.target.value)}
                  placeholder="Leave blank or enter tax label"
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Optional Tax % (0 = Excluded)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(Number(e.target.value) || 0)}
                  className="w-full border border-[#D4D4D4] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Terms &amp; Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-[#D4D4D4] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="md:col-span-5 bg-[#FAFAFA] border border-[#E5E5E5] p-4 space-y-2 text-xs">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span className="font-mono text-black">
                {brandSettings.currencySymbol}
                {totals.subtotal.toLocaleString('en-IN')}
              </span>
            </div>
            {totals.safeDiscount > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>Discount</span>
                <span className="font-mono text-black">
                  -{brandSettings.currencySymbol}
                  {totals.safeDiscount.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            {taxPercent > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>
                  {taxLabel || 'Tax'} ({taxPercent}%)
                </span>
                <span className="font-mono text-black">
                  {brandSettings.currencySymbol}
                  {totals.taxAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-black flex justify-between text-sm font-semibold text-black">
              <span>Grand Total</span>
              <span className="font-mono">
                {brandSettings.currencySymbol}
                {totals.grandTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="pt-3 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update Quotation' : 'Save Quotation'}
              </button>
              <button
                type="button"
                onClick={() =>
                  handlePrintPdf({
                    quoteNumber,
                    customerName: customerName || 'Valued Client',
                    companyName,
                    customerEmail,
                    customerPhone,
                    items,
                    subtotal: totals.subtotal,
                    discountAmount: totals.safeDiscount,
                    discountNote,
                    taxLabel,
                    taxPercent,
                    taxAmount: totals.taxAmount,
                    grandTotal: totals.grandTotal,
                    validUntil,
                    notes,
                  })
                }
                className="px-3.5 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 hover:bg-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Saved Quotations Table */}
      <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex items-center gap-2">
          <FileText className="w-4 h-4 text-neutral-600" />
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-black font-semibold">
            Saved Quotations ({quotations.length})
          </h3>
        </div>
        {quotations.length === 0 ? (
          <p className="p-6 text-xs text-neutral-500">No quotations saved yet.</p>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#EFEFEF] bg-[#FAFAFA] text-[10px] font-mono uppercase text-neutral-500">
                <th className="py-2.5 px-4">Quote #</th>
                <th className="py-2.5 px-4">Client / Organisation</th>
                <th className="py-2.5 px-4">Total</th>
                <th className="py-2.5 px-4">Valid Until</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {quotations.map((q) => (
                <tr key={q.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3 px-4 font-mono font-semibold text-black">{q.quoteNumber}</td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-black">{q.companyName || q.customerName}</p>
                    <p className="text-[11px] text-neutral-500">{q.customerEmail}</p>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-black">
                    {brandSettings.currencySymbol}
                    {q.grandTotal.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 font-mono text-neutral-600">{q.validUntil}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 border border-neutral-300 text-[10px] font-mono uppercase">
                      {q.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => loadQuotation(q)}
                      className="text-[11px] underline text-black cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintPdf(q)}
                      className="text-[11px] underline text-neutral-600 hover:text-black cursor-pointer"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteQuotationFromFirestore(q.quotationId)}
                      aria-label={`Delete quotation ${q.quoteNumber}`}
                      className="text-neutral-400 hover:text-red-600 inline-flex align-middle cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
