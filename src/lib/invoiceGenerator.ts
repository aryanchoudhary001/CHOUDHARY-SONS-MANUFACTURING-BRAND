import { OFFICIAL_MONOGRAM_DARK_URL } from '../config/brandIdentity';
import { normalizePaymentSettingsConfig } from '../config/paymentConfig';
import type { BrandSettings, Order, OrderLineItem } from '../types';

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount: number, symbol = '₹'): string {
  return `${symbol}${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;
}

export function buildOrderInvoiceHtml(order: Order, brandSettings: BrandSettings): string {
  const sym = brandSettings.currencySymbol || '₹';
  const payCfg = normalizePaymentSettingsConfig(brandSettings.paymentSettings, brandSettings);
  const legalName = payCfg.legalBusinessName || 'CHOUDHARY & SONS';
  const invoiceNumber = order.invoiceNumber || `${payCfg.invoicePrefix}-${order.orderId}`;
  const invoiceDate = order.invoiceDate || order.paidAt?.slice(0, 10) || order.date;

  const lineItems: OrderLineItem[] =
    order.items && order.items.length > 0
      ? order.items
      : [
          {
            productId: order.orderId,
            name: order.itemsSummary || 'Uniform Order',
            sku: order.orderId,
            variant: order.type,
            quantity: Math.max(1, order.totalUnits || 1),
            unitPrice:
              order.totalUnits > 0
                ? Math.round((order.subtotal ?? order.totalAmount) / order.totalUnits)
                : order.totalAmount,
            lineTotal: order.subtotal ?? order.totalAmount,
            hsnCode: payCfg.defaultHsnCode || '6205',
          },
        ];

  const subtotal =
    typeof order.subtotal === 'number'
      ? order.subtotal
      : lineItems.reduce((s, it) => s + Number(it.lineTotal || 0), 0);
  const shippingFee = Number(order.shippingFee || 0);
  const codFee = Number(order.codFee || 0);
  const taxPercent = Number(order.taxPercent ?? payCfg.taxPercent ?? 0);
  const taxAmount = Number(order.taxAmount || 0);
  const taxLabel = order.taxLabel || payCfg.taxLabel || 'GST';
  const grandTotal = Number(order.totalAmount || subtotal + shippingFee + codFee + taxAmount);

  const shipState = (order.shippingAddress?.state || '').trim().toLowerCase();
  const bizState = (payCfg.businessState || '').trim().toLowerCase();
  const isIntraState = Boolean(shipState && bizState && shipState === bizState);

  const shipBlock = order.shippingAddress
    ? [
        order.shippingAddress.recipientName || order.customerName,
        order.shippingAddress.organization || order.organization,
        order.shippingAddress.line1,
        order.shippingAddress.line2,
        [
          order.shippingAddress.city,
          order.shippingAddress.state,
          order.shippingAddress.postalCode,
        ]
          .filter(Boolean)
          .join(', '),
        order.shippingAddress.phone ? `Tel: ${order.shippingAddress.phone}` : '',
      ]
        .filter(Boolean)
        .map((line) => `<div>${escapeHtml(line)}</div>`)
        .join('')
    : `<div>${escapeHtml(order.customerName)}</div>
       ${order.organization ? `<div>${escapeHtml(order.organization)}</div>` : ''}
       <div>${escapeHtml(order.deliveryAddress || 'Address on file')}</div>`;

  const billBlock = order.billingAddress
    ? [
        order.billingAddress.recipientName || order.customerName,
        order.billingAddress.organization || order.organization,
        order.billingAddress.gstin ? `Buyer GSTIN: ${order.billingAddress.gstin}` : '',
        order.billingAddress.line1,
        order.billingAddress.line2,
        [
          order.billingAddress.city,
          order.billingAddress.state,
          order.billingAddress.postalCode,
        ]
          .filter(Boolean)
          .join(', '),
      ]
        .filter(Boolean)
        .map((line) => `<div>${escapeHtml(line)}</div>`)
        .join('')
    : `${shipBlock}${order.billingAddress?.gstin ? `<div>GSTIN: ${escapeHtml(order.billingAddress.gstin)}</div>` : ''}`;

  const rowsHtml = lineItems
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;vertical-align:top;">${idx + 1}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;vertical-align:top;">
          <div style="font-weight:600;color:#000;">${escapeHtml(item.name)}</div>
          <div style="font-size:11px;color:#525252;margin-top:2px;">
            ${item.sku ? `SKU: ${escapeHtml(item.sku)}` : ''}
            ${item.variant ? ` · ${escapeHtml(item.variant)}` : ''}
          </div>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;vertical-align:top;font-family:monospace;">
          ${escapeHtml(item.hsnCode || payCfg.defaultHsnCode || '6205')}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;vertical-align:top;text-align:right;font-family:monospace;">
          ${item.quantity}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;vertical-align:top;text-align:right;font-family:monospace;">
          ${escapeHtml(formatMoney(item.unitPrice, sym))}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;vertical-align:top;text-align:right;font-family:monospace;font-weight:600;">
          ${escapeHtml(formatMoney(item.lineTotal, sym))}
        </td>
      </tr>`
    )
    .join('');

  const monogramAbsUrl = OFFICIAL_MONOGRAM_DARK_URL.startsWith('http')
    ? OFFICIAL_MONOGRAM_DARK_URL
    : `${typeof window !== 'undefined' ? window.location.origin : ''}${OFFICIAL_MONOGRAM_DARK_URL}`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escapeHtml(invoiceNumber)} — ${escapeHtml(legalName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #111111;
      margin: 24px;
      font-size: 12px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #000000;
      padding-bottom: 16px;
      margin-bottom: 18px;
      gap: 20px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 20px;
    }
    .box {
      border: 1px solid #E5E5E5;
      padding: 12px 14px;
      background: #FAFAFA;
    }
    .label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #666666;
      font-weight: 700;
      margin-bottom: 6px;
    }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      padding: 10px 8px;
      background: #F4F4F4;
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
    }
    .totals { width: 320px; margin-left: auto; margin-top: 18px; }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px solid #ECECEC;
    }
    .totals-grand {
      display: flex;
      justify-content: space-between;
      padding: 10px 0;
      border-top: 2px solid #000;
      border-bottom: 2px solid #000;
      font-size: 15px;
      font-weight: 700;
      margin-top: 4px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div style="display:flex;align-items:flex-start;gap:14px;">
      <img src="${escapeHtml(monogramAbsUrl)}" alt="CS" style="width:48px;height:48px;object-fit:contain;border:1px solid #E5E5E5;padding:4px;background:#FFF;" />
      <div>
        <div style="font-size:18px;font-weight:700;letter-spacing:0.2em;">${escapeHtml(legalName)}</div>
        <div style="font-size:11px;color:#525252;margin-top:2px;">${escapeHtml(brandSettings.brandTagline || 'Your Trusted Uniform Manufacturer')}</div>
        ${payCfg.businessAddress || brandSettings.officeAddress ? `<div style="font-size:11px;color:#525252;margin-top:4px;">${escapeHtml(payCfg.businessAddress || brandSettings.officeAddress)}</div>` : ''}
        ${payCfg.businessGstin ? `<div style="font-size:11px;font-family:monospace;color:#111;margin-top:2px;">GSTIN: ${escapeHtml(payCfg.businessGstin)}</div>` : ''}
        ${payCfg.businessPan ? `<div style="font-size:11px;font-family:monospace;color:#525252;">PAN: ${escapeHtml(payCfg.businessPan)}</div>` : ''}
        ${brandSettings.contactEmail || brandSettings.contactPhone ? `<div style="font-size:11px;color:#525252;">${escapeHtml([brandSettings.contactEmail, brandSettings.contactPhone].filter(Boolean).join(' · '))}</div>` : ''}
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.16em;color:#525252;">${taxAmount > 0 ? 'TAX INVOICE' : 'ORDER INVOICE'}</div>
      <div style="font-size:15px;font-weight:700;font-family:monospace;margin-top:3px;">${escapeHtml(invoiceNumber)}</div>
      <div style="font-size:11px;color:#404040;margin-top:4px;">Invoice Date: ${escapeHtml(invoiceDate)}</div>
      <div style="font-size:11px;color:#404040;">Order Ref: ${escapeHtml(order.orderId)}</div>
      <div style="font-size:11px;color:#404040;">Order Type: ${escapeHtml(order.type)}</div>
    </div>
  </div>

  <div class="grid-2">
    <div class="box">
      <div class="label">Billed To</div>
      ${billBlock}
      ${order.customerEmail ? `<div style="color:#525252;margin-top:4px;">${escapeHtml(order.customerEmail)}</div>` : ''}
    </div>
    <div class="box">
      <div class="label">Shipped To &amp; Payment Info</div>
      ${shipBlock}
      <div style="margin-top:8px;padding-top:6px;border-top:1px solid #E5E5E5;font-size:11px;">
        <div><strong>Method:</strong> ${escapeHtml(order.paymentMethod || 'Standard')} ${order.razorpayMethod ? `(${escapeHtml(order.razorpayMethod)})` : ''}</div>
        <div><strong>Payment Status:</strong> ${escapeHtml(order.paymentStatus)}</div>
        ${order.razorpayPaymentId ? `<div style="font-family:monospace;"><strong>Payment ID:</strong> ${escapeHtml(order.razorpayPaymentId)}</div>` : ''}
        ${order.bankTransferReference ? `<div style="font-family:monospace;"><strong>UTR / Ref:</strong> ${escapeHtml(order.bankTransferReference)}</div>` : ''}
      </div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>Item &amp; Specification</th>
        <th style="width:78px;">HSN/SAC</th>
        <th style="width:60px;text-align:right;">Qty</th>
        <th style="width:100px;text-align:right;">Rate</th>
        <th style="width:110px;text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>Taxable Subtotal</span><span style="font-family:monospace;">${escapeHtml(formatMoney(subtotal, sym))}</span></div>
    ${shippingFee > 0 ? `<div class="totals-row"><span>Shipping &amp; Handling</span><span style="font-family:monospace;">${escapeHtml(formatMoney(shippingFee, sym))}</span></div>` : ''}
    ${codFee > 0 ? `<div class="totals-row"><span>Cash on Delivery Charge</span><span style="font-family:monospace;">${escapeHtml(formatMoney(codFee, sym))}</span></div>` : ''}
    ${
      taxAmount > 0
        ? isIntraState
          ? `<div class="totals-row"><span>CGST (${(taxPercent / 2).toFixed(1)}%)</span><span style="font-family:monospace;">${escapeHtml(formatMoney(Math.round(taxAmount / 2), sym))}</span></div>
             <div class="totals-row"><span>SGST (${(taxPercent / 2).toFixed(1)}%)</span><span style="font-family:monospace;">${escapeHtml(formatMoney(taxAmount - Math.round(taxAmount / 2), sym))}</span></div>`
          : `<div class="totals-row"><span>${escapeHtml(taxLabel)} (${taxPercent}%)</span><span style="font-family:monospace;">${escapeHtml(formatMoney(taxAmount, sym))}</span></div>`
        : ''
    }
    <div class="totals-grand"><span>Grand Total (INR)</span><span style="font-family:monospace;">${escapeHtml(formatMoney(grandTotal, sym))}</span></div>
    ${
      Number(order.refundedAmount || 0) > 0
        ? `<div class="totals-row" style="color:#991B1B;"><span>Refunded Amount</span><span style="font-family:monospace;">-${escapeHtml(formatMoney(order.refundedAmount || 0, sym))}</span></div>`
        : ''
    }
  </div>

  <div style="margin-top:28px;padding-top:14px;border-top:1px solid #E5E5E5;display:flex;justify-content:space-between;align-items:flex-end;gap:24px;">
    <div style="max-width:440px;">
      <div class="label">Terms &amp; Declaration</div>
      <div style="font-size:11px;color:#525252;white-space:pre-line;">${escapeHtml(payCfg.invoiceTerms || 'Thank you for choosing CHOUDHARY & SONS.')}</div>
    </div>
    <div style="text-align:right;min-width:170px;">
      <div style="font-size:11px;font-weight:600;color:#111;">For ${escapeHtml(legalName)}</div>
      <div style="height:28px;"></div>
      <div style="border-top:1px solid #999;padding-top:4px;font-size:10px;color:#525252;">Authorized Signatory (Computer Generated)</div>
    </div>
  </div>
</body>
</html>`;
}

export function printOrderGstInvoice(order: Order, brandSettings: BrandSettings): void {
  const html = buildOrderInvoiceHtml(order, brandSettings);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.title = `Invoice-${order.orderId}`;
  document.body.appendChild(iframe);
  const docObj = iframe.contentDocument || iframe.contentWindow?.document;
  if (docObj) {
    docObj.open();
    docObj.write(html);
    docObj.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 120);
  }
  window.setTimeout(() => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }, 3000);
}
