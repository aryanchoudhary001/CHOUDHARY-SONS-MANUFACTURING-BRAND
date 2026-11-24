import React, { useMemo, useState } from 'react';
import {
  Download,
  MailCheck,
  MailX,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { updateCustomerMarketingPreference } from '../../lib/firestoreService';
import { BrandSettings, CustomerProfile, Order } from '../../types';

interface CustomersMarketingPanelProps {
  customers: CustomerProfile[];
  orders: Order[];
  brandSettings: BrandSettings;
}

type FilterMode = 'all' | 'subscribed' | 'non-subscribed' | 'unsubscribed';

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const CustomersMarketingPanel: React.FC<CustomersMarketingPanelProps> = ({
  customers,
  orders,
  brandSettings,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const total = customers.length;
    const subscribed = customers.filter(
      (c) => Boolean(c.marketingConsent) && !Boolean(c.unsubscribeStatus)
    ).length;
    const unsubscribed = customers.filter((c) => Boolean(c.unsubscribeStatus)).length;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const last30 = customers.filter((c) => (c.createdAt || '') >= cutoffStr).length;
    const optInRate = total > 0 ? Math.round((subscribed / total) * 100) : 0;
    return { total, subscribed, unsubscribed, last30, optInRate };
  }, [customers]);

  // Real monthly registration counts over the last 6 months (computed strictly from Firestore createdAt)
  const monthlyTrend = useMemo(() => {
    const months: { key: string; label: string; count: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      months.push({ key, label, count: 0 });
    }
    customers.forEach((c) => {
      const ym = (c.createdAt || '').slice(0, 7);
      const bucket = months.find((m) => m.key === ym);
      if (bucket) bucket.count += 1;
    });
    const maxCount = Math.max(1, ...months.map((m) => m.count));
    return { months, maxCount };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const isSub = Boolean(c.marketingConsent) && !Boolean(c.unsubscribeStatus);
      const isUnsub = Boolean(c.unsubscribeStatus);
      if (filterMode === 'subscribed' && !isSub) return false;
      if (filterMode === 'unsubscribed' && !isUnsub) return false;
      if (filterMode === 'non-subscribed' && (isSub || isUnsub)) return false;

      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, filterMode]);

  const handleExportCsv = () => {
    const headers = [
      'UID',
      'Full Name',
      'Email',
      'Phone',
      'Orders',
      'Marketing Subscribed',
      'Consent Timestamp',
      'Unsubscribed',
      'Unsubscribed At',
      'Registered Date',
    ];
    const rows = filtered.map((c) => {
      const customerOrderCount = orders.filter((o) => o.customerId === c.uid).length || c.orderCount;
      const isSub = Boolean(c.marketingConsent) && !Boolean(c.unsubscribeStatus);
      return [
        c.uid,
        c.name,
        c.email,
        c.phone || '',
        customerOrderCount,
        isSub ? 'Yes' : 'No',
        c.consentTimestamp || '',
        c.unsubscribeStatus ? 'Yes' : 'No',
        c.unsubscribedAt || '',
        c.createdAt || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csvContent = `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `choudhary-sons-customers-${filterMode}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAdminOptOut = async (customer: CustomerProfile) => {
    setUpdatingUid(customer.uid);
    try {
      await updateCustomerMarketingPreference(customer.uid, customer.email, false, 'admin');
    } finally {
      setUpdatingUid(null);
    }
  };

  const selectedCustomerOrders = selectedCustomer
    ? orders.filter((o) => o.customerId === selectedCustomer.uid)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-black">
            Customer Database &amp; Marketing Consent
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Live Firestore customer registry, opt-in subscriber metrics, order history, and CSV
            export.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-40 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV ({filtered.length})
        </button>
      </div>

      {/* Live Firestore Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              Total Customers
            </span>
            <Users className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.total}</p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              Email Subscribers
            </span>
            <MailCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.subscribed}</p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">Opt-In Rate</span>
            <UserCheck className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.optInRate}%</p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">Unsubscribed</span>
            <MailX className="w-4 h-4 text-neutral-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.unsubscribed}</p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">New (30 Days)</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.last30}</p>
        </div>
      </div>

      {/* Real Registration Trend (Last 6 Months) */}
      <div className="bg-white border border-[#E5E5E5] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-600">
            Customer Registrations — Last 6 Months (Live Firestore)
          </h3>
          <span className="text-[11px] font-mono text-neutral-400">
            {customers.length} total records
          </span>
        </div>
        <div className="grid grid-cols-6 gap-3 items-end h-28 pt-2">
          {monthlyTrend.months.map((m) => {
            const pct = Math.round((m.count / monthlyTrend.maxCount) * 100);
            return (
              <div key={m.key} className="flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[11px] font-mono text-neutral-700">{m.count}</span>
                <div className="w-full bg-neutral-100 h-16 flex items-end">
                  <div
                    className="w-full bg-neutral-950 transition-all"
                    style={{ height: `${m.count > 0 ? Math.max(12, pct) : 4}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-500">{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white border border-[#E5E5E5] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${customers.length})` },
              { id: 'subscribed', label: `Subscribed (${metrics.subscribed})` },
              { id: 'unsubscribed', label: `Unsubscribed (${metrics.unsubscribed})` },
              {
                id: 'non-subscribed',
                label: `Not Opted In (${Math.max(0, metrics.total - metrics.subscribed - metrics.unsubscribed)})`,
              },
            ] as { id: FilterMode; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] border cursor-pointer transition-colors ${
                filterMode === f.id
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-neutral-700 border-[#D4D4D4] hover:border-black'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral-500">
            No registered customer records match the current filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Marketing Status</th>
                <th className="py-3 px-4">Orders</th>
                <th className="py-3 px-4">Registered</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {filtered.map((c) => {
                const isSub = Boolean(c.marketingConsent) && !Boolean(c.unsubscribeStatus);
                const isUnsub = Boolean(c.unsubscribeStatus);
                const realOrderCount = orders.filter((o) => o.customerId === c.uid).length || c.orderCount;
                return (
                  <tr key={c.uid} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-medium text-black">{c.name || 'Customer'}</p>
                      <p className="text-[11px] font-mono text-neutral-500">{c.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-600">{c.phone || '—'}</td>
                    <td className="py-3 px-4">
                      {isSub ? (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.1em] bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Subscribed
                        </span>
                      ) : isUnsub ? (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.1em] bg-neutral-100 text-neutral-600 border border-neutral-300">
                          Unsubscribed
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.1em] bg-white text-neutral-500 border border-neutral-200">
                          Not Opted In
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-800">{realOrderCount}</td>
                    <td className="py-3 px-4 font-mono text-neutral-500">{c.createdAt || '—'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="px-3 py-1.5 border border-neutral-300 hover:border-black text-[11px] font-medium text-black cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Customer Detail Drawer */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex justify-end"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className="bg-white w-full max-w-lg h-full overflow-y-auto p-6 space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Customer Profile
                </p>
                <h3 className="text-lg font-semibold text-black mt-0.5">{selectedCustomer.name}</h3>
                <p className="text-xs font-mono text-neutral-600">{selectedCustomer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close customer profile"
                className="w-8 h-8 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="border border-neutral-200 p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Phone</p>
                <p className="mt-1 font-medium text-black">{selectedCustomer.phone || 'Not set'}</p>
              </div>
              <div className="border border-neutral-200 p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Registered</p>
                <p className="mt-1 font-mono text-black">{selectedCustomer.createdAt || '—'}</p>
              </div>
              <div className="border border-neutral-200 p-3 col-span-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono uppercase text-neutral-500">
                    Marketing Consent
                  </p>
                  <p className="mt-1 font-medium text-black">
                    {selectedCustomer.marketingConsent && !selectedCustomer.unsubscribeStatus
                      ? `Opted In (${(selectedCustomer.consentTimestamp || '').slice(0, 10) || 'Recorded'})`
                      : selectedCustomer.unsubscribeStatus
                        ? `Unsubscribed (${(selectedCustomer.unsubscribedAt || '').slice(0, 10) || 'Recorded'})`
                        : 'Not Subscribed'}
                  </p>
                </div>
                {selectedCustomer.marketingConsent && !selectedCustomer.unsubscribeStatus && (
                  <button
                    type="button"
                    disabled={updatingUid === selectedCustomer.uid}
                    onClick={() => handleAdminOptOut(selectedCustomer)}
                    className="px-3 py-1.5 border border-neutral-300 text-[11px] hover:border-black cursor-pointer"
                  >
                    {updatingUid === selectedCustomer.uid ? 'Updating...' : 'Mark Unsubscribed'}
                  </button>
                )}
              </div>
            </div>

            {selectedCustomer.addresses && selectedCustomer.addresses.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                  Saved Addresses ({selectedCustomer.addresses.length})
                </h4>
                {selectedCustomer.addresses.map((addr) => (
                  <div key={addr.id} className="border border-neutral-200 p-3 text-xs space-y-0.5">
                    <p className="font-semibold text-black">
                      {addr.label} — {addr.recipientName}
                    </p>
                    <p className="text-neutral-600">
                      {addr.line1}
                      {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} —{' '}
                      {addr.postalCode}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                Orders ({selectedCustomerOrders.length})
              </h4>
              {selectedCustomerOrders.length === 0 ? (
                <p className="text-xs text-neutral-500 border border-neutral-200 p-4">
                  No orders placed by this customer yet.
                </p>
              ) : (
                selectedCustomerOrders.map((ord) => (
                  <div key={ord.id} className="border border-neutral-200 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-black">{ord.orderId}</span>
                      <span>
                        {brandSettings.currencySymbol}
                        {ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-neutral-600">{ord.itemsSummary}</p>
                    <p className="text-[11px] text-neutral-500">
                      {ord.date} · {ord.status} · Payment: {ord.paymentStatus}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
