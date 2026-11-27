import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  MailCheck,
  MailX,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_MARKETING_PREFERENCES,
  evaluateMarketingContacts,
  UnifiedMarketingContact,
} from '../../lib/emailTemplates';
import {
  adminUpdateCustomerRecordInFirestore,
  deleteNewsletterSubscriberFromFirestore,
  importContactsCsvToFirestore,
  saveNewsletterSubscriberByAdmin,
  updateCustomerMarketingPreference,
} from '../../lib/firestoreService';
import {
  BrandSettings,
  CustomerProfile,
  Enquiry,
  MarketingPreferences,
  NewsletterSubscriber,
  Order,
  SubscriberStatus,
  UnsubscribeEvent,
} from '../../types';

interface CustomersMarketingPanelProps {
  customers: CustomerProfile[];
  newsletterSubscribers?: NewsletterSubscriber[];
  orders: Order[];
  enquiries?: Enquiry[];
  unsubscribeEvents?: UnsubscribeEvent[];
  brandSettings: BrandSettings;
}

type SourceTab = 'all' | 'customers' | 'newsletter_subscribers';
type StatusFilter =
  | 'all'
  | 'subscribed'
  | 'pending'
  | 'unsubscribed'
  | 'bounced'
  | 'blocklisted';

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export const CustomersMarketingPanel: React.FC<CustomersMarketingPanelProps> = ({
  customers,
  newsletterSubscribers = [],
  orders,
  enquiries = [],
  unsubscribeEvents = [],
  brandSettings,
}) => {
  const [sourceTab, setSourceTab] = useState<SourceTab>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [customerTypeFilter, setCustomerTypeFilter] = useState<string>('all');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [signupSourceFilter, setSignupSourceFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [selectedContact, setSelectedContact] = useState<UnifiedMarketingContact | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add Subscriber Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [addName, setAddName] = useState('');
  const [addCompany, setAddCompany] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addCustomerType, setAddCustomerType] = useState<
    'Retail' | 'Corporate' | 'Institutional' | 'Newsletter'
  >('Corporate');
  const [addIndustry, setAddIndustry] = useState('');
  const [addConsentSource, setAddConsentSource] = useState('admin-documented-consent');
  const [addConsentPurpose, setAddConsentPurpose] = useState(
    'Documented written/verbal opt-in for CHOUDHARY & SONS product launches & institutional offers'
  );
  const [addDocumentedConsent, setAddDocumentedConsent] = useState(false);
  const [addPrefs, setAddPrefs] = useState<MarketingPreferences>({
    ...DEFAULT_MARKETING_PREFERENCES,
  });
  const [addNotes, setAddNotes] = useState('');
  const [addingBusy, setAddingBusy] = useState(false);

  // Edit Contact Modal
  const [editingContact, setEditingContact] = useState<UnifiedMarketingContact | null>(null);
  const [editName, setEditName] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCustomerType, setEditCustomerType] = useState<
    'Retail' | 'Corporate' | 'Institutional' | 'Newsletter'
  >('Retail');
  const [editIndustry, setEditIndustry] = useState('');
  const [editConsentStatus, setEditConsentStatus] = useState(false);
  const [editUnsubscribed, setEditUnsubscribed] = useState(false);
  const [editBounced, setEditBounced] = useState(false);
  const [editBlocklisted, setEditBlocklisted] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  // CSV Import Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [importingBusy, setImportingBusy] = useState(false);
  const csvFileRef = useRef<HTMLInputElement | null>(null);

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

  const metrics = useMemo(() => {
    const totalRecords = contactEval.allContacts.length;
    const eligibleCount = contactEval.eligibleContacts.length;
    const excludedCount = contactEval.excludedContacts.length;
    const newsletterCount = newsletterSubscribers.length;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const last30 = contactEval.allContacts.filter((c) => (c.createdAt || '') >= cutoffStr).length;
    const optInRate = totalRecords > 0 ? Math.round((eligibleCount / totalRecords) * 100) : 0;
    return {
      totalRecords,
      eligibleCount,
      excludedCount,
      newsletterCount,
      last30,
      optInRate,
    };
  }, [contactEval, newsletterSubscribers.length]);

  const monthlyTrend = useMemo(() => {
    const months: { key: string; label: string; count: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      months.push({ key, label, count: 0 });
    }
    contactEval.allContacts.forEach((c) => {
      const ym = (c.createdAt || '').slice(0, 7);
      const bucket = months.find((m) => m.key === ym);
      if (bucket) bucket.count += 1;
    });
    const maxCount = Math.max(1, ...months.map((m) => m.count));
    return { months, maxCount };
  }, [contactEval.allContacts]);

  const uniqueIndustries = useMemo(
    () =>
      Array.from(
        new Set(contactEval.allContacts.map((c) => c.industry.trim()).filter(Boolean))
      ).sort(),
    [contactEval.allContacts]
  );

  const uniqueSources = useMemo(
    () =>
      Array.from(
        new Set(contactEval.allContacts.map((c) => c.signupSource.trim()).filter(Boolean))
      ).sort(),
    [contactEval.allContacts]
  );

  const contactStatusLabel = (c: UnifiedMarketingContact): SubscriberStatus => {
    if (c.blocklisted) return 'blocklisted';
    if (c.bounced) return 'bounced';
    if (c.unsubscribeStatus || c.exclusionReason === 'revoked-unsubscribe-event') {
      return 'unsubscribed';
    }
    if (c.eligible) return 'subscribed';
    return 'pending';
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contactEval.allContacts.filter((c) => {
      if (sourceTab !== 'all' && c.collectionType !== sourceTab) return false;
      const st = contactStatusLabel(c);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (customerTypeFilter !== 'all' && c.customerType !== customerTypeFilter) return false;
      if (industryFilter !== 'all' && c.industry !== industryFilter) return false;
      if (signupSourceFilter !== 'all' && c.signupSource !== signupSourceFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q)
      );
    });
  }, [
    contactEval.allContacts,
    sourceTab,
    statusFilter,
    customerTypeFilter,
    industryFilter,
    signupSourceFilter,
    search,
  ]);

  const handleExportCsv = (mode: 'filtered' | 'eligible-only') => {
    const list = mode === 'eligible-only' ? contactEval.eligibleContacts : filtered;
    const headers = [
      'Record ID',
      'Collection',
      'Name',
      'Company',
      'Email',
      'Phone',
      'Customer Type',
      'Industry',
      'Status',
      'Eligible For Email',
      'Exclusion Reason',
      'Consent Timestamp',
      'Signup Source',
      'Orders',
      'Created At',
    ];
    const rows = list.map((c) => {
      const custOrders =
        c.collectionType === 'customers'
          ? orders.filter((o) => o.customerId === c.id).length || c.orderCount
          : 0;
      return [
        c.id,
        c.collectionType,
        c.name,
        c.companyName || '',
        c.email,
        c.phone || '',
        c.customerType,
        c.industry || '',
        contactStatusLabel(c),
        c.eligible ? 'Yes' : 'No',
        c.exclusionReason || '',
        c.consentTimestamp || '',
        c.signupSource,
        custOrders,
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
    link.download = `choudhary-sons-contacts-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openEditModal = (c: UnifiedMarketingContact) => {
    const rawCust =
      c.collectionType === 'customers' ? customers.find((x) => x.uid === c.id) : undefined;
    const rawSub =
      c.collectionType === 'newsletter_subscribers'
        ? newsletterSubscribers.find((x) => x.subscriberId === c.id || x.id === c.id)
        : undefined;

    setEditingContact(c);
    setEditName(rawCust?.name || rawSub?.name || c.name);
    setEditCompany(rawSub?.companyName || c.companyName || '');
    setEditPhone(rawCust?.phone || rawSub?.phone || c.phone || '');
    setEditCustomerType(c.customerType);
    setEditIndustry(c.industry || '');
    setEditConsentStatus(c.hasConsent && !c.unsubscribeStatus);
    setEditUnsubscribed(c.unsubscribeStatus);
    setEditBounced(c.bounced);
    setEditBlocklisted(c.blocklisted);
    setEditNotes(rawCust?.notes || rawSub?.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact) return;
    setEditBusy(true);
    setFeedback(null);
    try {
      if (editingContact.collectionType === 'customers') {
        await adminUpdateCustomerRecordInFirestore(editingContact.id, {
          name: editName,
          phone: editPhone,
          customerType: editCustomerType,
          industry: editIndustry,
          marketingConsent: editUnsubscribed ? false : editConsentStatus,
          unsubscribeStatus: editUnsubscribed,
          bounced: editBounced,
          blocklisted: editBlocklisted,
          notes: editNotes,
        });
      } else {
        const existingSub = newsletterSubscribers.find(
          (s) => s.subscriberId === editingContact.id || s.id === editingContact.id
        );
        await saveNewsletterSubscriberByAdmin(
          {
            subscriberId: editingContact.id,
            email: editingContact.email,
            name: editName,
            companyName: editCompany,
            phone: editPhone,
            customerType: editCustomerType,
            industry: editIndustry,
            subscriptionStatus: editBlocklisted
              ? 'blocklisted'
              : editBounced
                ? 'bounced'
                : editUnsubscribed
                  ? 'unsubscribed'
                  : editConsentStatus
                    ? 'subscribed'
                    : 'pending',
            consentStatus: editUnsubscribed ? false : editConsentStatus,
            consentTimestamp: existingSub?.consentTimestamp || editingContact.consentTimestamp,
            consentSource: existingSub?.consentSource || editingContact.signupSource,
            consentPurpose:
              existingSub?.consentPurpose ||
              'Explicit opt-in for CHOUDHARY & SONS product launches & offers',
            preferences: existingSub?.preferences || editingContact.preferences,
            confirmationStatus: editConsentStatus ? 'confirmed' : 'pending',
            unsubscribeStatus: editUnsubscribed,
            bounced: editBounced,
            blocklisted: editBlocklisted,
            notes: editNotes,
          },
          false
        );
      }
      setFeedback({
        kind: 'success',
        text: `Updated contact record for ${editingContact.email}.`,
      });
      setEditingContact(null);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update contact.',
      });
    } finally {
      setEditBusy(false);
    }
  };

  const handleQuickOptOut = async (c: UnifiedMarketingContact) => {
    setUpdatingId(c.id);
    setFeedback(null);
    try {
      if (c.collectionType === 'customers') {
        await updateCustomerMarketingPreference(c.id, c.email, false, 'admin');
      } else {
        await saveNewsletterSubscriberByAdmin(
          {
            subscriberId: c.id,
            email: c.email,
            name: c.name,
            companyName: c.companyName,
            phone: c.phone,
            customerType: c.customerType,
            industry: c.industry,
            subscriptionStatus: 'unsubscribed',
            consentStatus: false,
            consentSource: c.signupSource,
            consentPurpose: 'Admin marked unsubscribed',
            preferences: c.preferences,
            confirmationStatus: c.confirmationStatus,
            unsubscribeStatus: true,
            bounced: c.bounced,
            blocklisted: c.blocklisted,
          },
          false
        );
      }
      setFeedback({ kind: 'success', text: `${c.email} marked as unsubscribed.` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to update opt-out status.',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteSubscriber = async (c: UnifiedMarketingContact) => {
    if (c.collectionType !== 'newsletter_subscribers') return;
    setUpdatingId(c.id);
    setFeedback(null);
    try {
      await deleteNewsletterSubscriberFromFirestore(c.id);
      if (selectedContact?.id === c.id) setSelectedContact(null);
      setFeedback({
        kind: 'success',
        text: `Removed newsletter subscriber ${c.email}.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete subscriber.',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleanEmail = addEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ kind: 'error', text: 'Please enter a valid subscriber email address.' });
      return;
    }
    if (!addDocumentedConsent) {
      setFeedback({
        kind: 'error',
        text: 'Confirm documented opt-in consent before marking this subscriber as active, or use CSV Import for pending contacts.',
      });
      return;
    }

    setAddingBusy(true);
    try {
      await saveNewsletterSubscriberByAdmin(
        {
          email: cleanEmail,
          name: addName.trim() || cleanEmail.split('@')[0],
          companyName: addCompany.trim(),
          phone: addPhone.trim(),
          customerType: addCustomerType,
          industry: addIndustry.trim(),
          subscriptionStatus: 'subscribed',
          consentStatus: true,
          consentTimestamp: new Date().toISOString(),
          consentSource: addConsentSource.trim() || 'admin-manual',
          consentPurpose:
            addConsentPurpose.trim() ||
            'Documented opt-in recorded by administrator',
          preferences: addPrefs,
          confirmationStatus: 'confirmed',
          unsubscribeStatus: false,
          notes: addNotes.trim(),
        },
        true
      );
      setAddModalOpen(false);
      setAddEmail('');
      setAddName('');
      setAddCompany('');
      setAddPhone('');
      setAddIndustry('');
      setAddNotes('');
      setAddDocumentedConsent(false);
      setFeedback({
        kind: 'success',
        text: `Subscriber ${cleanEmail} saved with documented consent.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to save subscriber.',
      });
    } finally {
      setAddingBusy(false);
    }
  };

  const parsedCsvPreview = useMemo(() => {
    const lines = csvRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];
    const firstCols = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const hasHeader = firstCols.some((h) => h.includes('email'));
    const headers = hasHeader
      ? firstCols
      : ['email', 'name', 'company', 'phone', 'type', 'industry'];
    const dataLines = hasHeader ? lines.slice(1) : lines;

    const colIndex = (names: string[]) => headers.findIndex((h) => names.includes(h));
    const idxEmail = colIndex(['email', 'emailaddress', 'email_address']);
    const idxName = colIndex(['name', 'fullname', 'full_name', 'contact']);
    const idxCompany = colIndex(['company', 'companyname', 'company_name', 'organization']);
    const idxPhone = colIndex(['phone', 'mobile', 'telephone']);
    const idxType = colIndex(['type', 'customertype', 'customer_type']);
    const idxIndustry = colIndex(['industry', 'sector']);
    const idxConsent = colIndex(['documentedconsent', 'documented_consent', 'consent']);
    const idxConsentTs = colIndex(['consenttimestamp', 'consent_timestamp', 'consent_date']);
    const idxSource = colIndex(['consentsource', 'consent_source', 'source']);

    return dataLines.map((line) => {
      const cells = parseCsvLine(line);
      const email = (idxEmail >= 0 ? cells[idxEmail] : cells[0]) || '';
      const rawConsent = (idxConsent >= 0 ? cells[idxConsent] : '').toLowerCase();
      const rawTs = idxConsentTs >= 0 ? cells[idxConsentTs] : '';
      const rawType = (idxType >= 0 ? cells[idxType] : '').trim();
      const normalizedType: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter' =
        rawType === 'Retail' ||
        rawType === 'Corporate' ||
        rawType === 'Institutional' ||
        rawType === 'Newsletter'
          ? rawType
          : 'Corporate';

      return {
        email,
        name: idxName >= 0 ? cells[idxName] : '',
        companyName: idxCompany >= 0 ? cells[idxCompany] : '',
        phone: idxPhone >= 0 ? cells[idxPhone] : '',
        customerType: normalizedType,
        industry: idxIndustry >= 0 ? cells[idxIndustry] : '',
        documentedConsent: rawConsent === 'true' || rawConsent === 'yes' || rawConsent === '1',
        consentTimestamp: rawTs || undefined,
        consentSource: (idxSource >= 0 ? cells[idxSource] : '') || 'csv-import',
      };
    });
  }, [csvRawText]);

  const handleImportCsv = async () => {
    if (parsedCsvPreview.length === 0) return;
    setImportingBusy(true);
    setFeedback(null);
    try {
      const existingEmails = new Set(
        contactEval.allContacts.map((c) => c.email.trim().toLowerCase())
      );
      const res = await importContactsCsvToFirestore(parsedCsvPreview, existingEmails);
      setImportModalOpen(false);
      setCsvRawText('');
      setFeedback({
        kind: 'success',
        text: `CSV import complete: ${res.imported} imported, ${res.skippedDuplicates} duplicates skipped, ${res.skippedInvalid} invalid emails skipped. Rows without documented consent & timestamp were strictly saved as pending (not subscribed).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to import CSV contacts.',
      });
    } finally {
      setImportingBusy(false);
    }
  };

  const selectedCustomerObj =
    selectedContact?.collectionType === 'customers'
      ? customers.find((c) => c.uid === selectedContact.id)
      : undefined;
  const selectedContactOrders = selectedCustomerObj
    ? orders.filter((o) => o.customerId === selectedCustomerObj.uid)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-black">
            Customers, Newsletter Subscribers &amp; Consent Compliance
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Unified Firestore customer accounts and storefront newsletter signups with strict opt-in
            enforcement, segmentation fields, and CSV management.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Subscriber
          </button>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-100 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('filtered')}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-[#D4D4D4] bg-white text-black text-xs font-semibold uppercase tracking-[0.12em] hover:border-black disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export View ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('eligible-only')}
            disabled={contactEval.eligibleContacts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-[#D4D4D4] bg-white text-neutral-700 text-xs font-mono uppercase tracking-[0.08em] hover:border-black disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Eligible CSV ({contactEval.eligibleContacts.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 border text-xs flex items-center gap-2.5 ${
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

      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              Unique Contacts
            </span>
            <Users className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.totalRecords}</p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              Eligible Opt-In
            </span>
            <MailCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">
            {metrics.eligibleCount}
          </p>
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
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              Excluded / Opt-Out
            </span>
            <MailX className="w-4 h-4 text-neutral-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">
            {metrics.excludedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              Newsletter Signups
            </span>
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">
            {metrics.newsletterCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E5] p-4">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
              New (30 Days)
            </span>
            <Users className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono text-black">{metrics.last30}</p>
        </div>
      </div>

      {/* Acquisition Trend */}
      <div className="bg-white border border-[#E5E5E5] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-600">
            Contacts &amp; Subscribers Acquired — Last 6 Months (Live Firestore)
          </h3>
          <span className="text-[11px] font-mono text-neutral-400">
            {customers.length} customers · {newsletterSubscribers.length} newsletter records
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

      {/* Filters */}
      <div className="bg-white border border-[#E5E5E5] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFEFEF]">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `All Contacts (${contactEval.allContacts.length})` },
                { id: 'customers', label: `Registered Customers (${customers.length})` },
                {
                  id: 'newsletter_subscribers',
                  label: `Newsletter Subscribers (${newsletterSubscribers.length})`,
                },
              ] as { id: SourceTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceTab(tab.id)}
                className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] border cursor-pointer ${
                  sourceTab === tab.id
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-neutral-700 border-[#D4D4D4] hover:border-black'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Statuses' },
                { id: 'subscribed', label: 'Subscribed' },
                { id: 'pending', label: 'Pending / No Consent' },
                { id: 'unsubscribed', label: 'Unsubscribed' },
                { id: 'bounced', label: 'Bounced' },
                { id: 'blocklisted', label: 'Blocklisted' },
              ] as { id: StatusFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.08em] border cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-neutral-600 border-[#E5E5E5] hover:border-black'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, company, phone..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
            />
          </div>

          <select
            value={customerTypeFilter}
            onChange={(e) => setCustomerTypeFilter(e.target.value)}
            aria-label="Filter by buyer type"
            className="border border-[#D4D4D4] px-3 py-2 text-xs bg-white focus:border-black focus:outline-none"
          >
            <option value="all">All Customer Types</option>
            <option value="Corporate">Corporate</option>
            <option value="Institutional">Institutional</option>
            <option value="Retail">Retail</option>
            <option value="Newsletter">Newsletter</option>
          </select>

          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            aria-label="Filter by industry"
            className="border border-[#D4D4D4] px-3 py-2 text-xs bg-white focus:border-black focus:outline-none"
          >
            <option value="all">All Industries</option>
            {uniqueIndustries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          <select
            value={signupSourceFilter}
            onChange={(e) => setSignupSourceFilter(e.target.value)}
            aria-label="Filter by signup source"
            className="border border-[#D4D4D4] px-3 py-2 text-xs bg-white focus:border-black focus:outline-none"
          >
            <option value="all">All Signup Sources</option>
            {uniqueSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Contacts Table */}
      <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral-500">
            No contacts match the active filters.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Type &amp; Industry</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Consent &amp; Send Eligibility</th>
                <th className="py-3 px-4">Recorded</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {filtered.map((c) => {
                const st = contactStatusLabel(c);
                return (
                  <tr key={`${c.collectionType}-${c.id}`} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-medium text-black">{c.name || 'Contact'}</p>
                      <p className="text-[11px] font-mono text-neutral-500">{c.email}</p>
                      {c.companyName && (
                        <p className="text-[10px] text-neutral-500 mt-0.5">{c.companyName}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 border border-neutral-200 text-[10px] font-mono uppercase text-neutral-700">
                        {c.customerType}
                      </span>
                      {c.industry && (
                        <p className="text-[11px] text-neutral-500 mt-1">{c.industry}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[11px] font-mono text-neutral-700">{c.signupSource}</p>
                      <p className="text-[10px] text-neutral-400 uppercase">
                        {c.collectionType === 'customers' ? 'Account' : 'Newsletter'}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      {st === 'subscribed' ? (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.08em] bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Subscribed &amp; Eligible
                        </span>
                      ) : st === 'unsubscribed' ? (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.08em] bg-neutral-100 text-neutral-700 border border-neutral-300">
                          Unsubscribed
                        </span>
                      ) : st === 'bounced' || st === 'blocklisted' ? (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.08em] bg-red-50 text-red-700 border border-red-200">
                          {st}
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.08em] bg-amber-50 text-amber-800 border border-amber-200">
                          Excluded ({c.exclusionReason || 'pending'})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-neutral-500">
                      {(c.createdAt || '').slice(0, 10) || '—'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-neutral-300 hover:border-black text-[11px] text-black cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedContact(c)}
                        className="px-2.5 py-1 border border-neutral-300 hover:border-black text-[11px] text-black cursor-pointer"
                      >
                        Inspect
                      </button>
                      {c.collectionType === 'newsletter_subscribers' && (
                        <button
                          type="button"
                          disabled={updatingId === c.id}
                          onClick={() => void handleDeleteSubscriber(c)}
                          aria-label={`Delete ${c.email}`}
                          className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Contact Inspect Drawer */}
      {selectedContact && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex justify-end"
          onClick={() => setSelectedContact(null)}
        >
          <div
            className="bg-white w-full max-w-lg h-full overflow-y-auto p-6 space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  {selectedContact.collectionType === 'customers'
                    ? 'Customer Account Profile'
                    : 'Newsletter Subscriber Record'}
                </p>
                <h3 className="text-lg font-semibold text-black mt-0.5">{selectedContact.name}</h3>
                <p className="text-xs font-mono text-neutral-600">{selectedContact.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedContact(null)}
                aria-label="Close contact inspector"
                className="w-8 h-8 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="border border-neutral-200 p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Phone</p>
                <p className="mt-1 font-medium text-black">{selectedContact.phone || 'Not set'}</p>
              </div>
              <div className="border border-neutral-200 p-3">
                <p className="text-[10px] font-mono uppercase text-neutral-500">Buyer Profile</p>
                <p className="mt-1 font-medium text-black">
                  {selectedContact.customerType}
                  {selectedContact.industry ? ` · ${selectedContact.industry}` : ''}
                </p>
              </div>
              <div className="border border-neutral-200 p-3 col-span-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono uppercase text-neutral-500">
                    Marketing Eligibility
                  </p>
                  <p className="mt-1 font-medium text-black">
                    {selectedContact.eligible
                      ? `Opted In (${(selectedContact.consentTimestamp || '').slice(0, 10) || 'Recorded'})`
                      : `Excluded: ${selectedContact.exclusionReason || 'not subscribed'}`}
                  </p>
                </div>
                {selectedContact.eligible && (
                  <button
                    type="button"
                    disabled={updatingId === selectedContact.id}
                    onClick={() => void handleQuickOptOut(selectedContact)}
                    className="px-3 py-1.5 border border-neutral-300 text-[11px] hover:border-black cursor-pointer"
                  >
                    {updatingId === selectedContact.id ? 'Updating...' : 'Mark Unsubscribed'}
                  </button>
                )}
              </div>
            </div>

            <div className="border border-neutral-200 p-4 space-y-2 text-xs">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Email Topic Preferences
              </p>
              <div className="grid grid-cols-2 gap-2">
                <span>
                  New Collections: {selectedContact.preferences.newCollections ? 'Yes' : 'No'}
                </span>
                <span>
                  Product Launches: {selectedContact.preferences.productLaunches ? 'Yes' : 'No'}
                </span>
                <span>
                  Corporate Updates: {selectedContact.preferences.corporateUpdates ? 'Yes' : 'No'}
                </span>
                <span>
                  Exclusive Offers: {selectedContact.preferences.exclusiveOffers ? 'Yes' : 'No'}
                </span>
              </div>
            </div>

            {selectedCustomerObj?.addresses && selectedCustomerObj.addresses.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                  Saved Addresses ({selectedCustomerObj.addresses.length})
                </h4>
                {selectedCustomerObj.addresses.map((addr) => (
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

            {selectedContact.collectionType === 'customers' && (
              <div className="space-y-2">
                <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                  Orders ({selectedContactOrders.length})
                </h4>
                {selectedContactOrders.length === 0 ? (
                  <p className="text-xs text-neutral-500 border border-neutral-200 p-4">
                    No orders placed by this customer yet.
                  </p>
                ) : (
                  selectedContactOrders.map((ord) => (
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
            )}
          </div>
        </div>
      )}

      {/* Add Subscriber Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddSubscriber}
            className="bg-white max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-black space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-black">
                Add Opted-In Subscriber Manually
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="w-7 h-7 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Contact Name
                </label>
                <input
                  type="text"
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={addCompany}
                  onChange={(e) => setAddCompany(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={addPhone}
                  onChange={(e) => setAddPhone(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Customer Type
                </label>
                <select
                  value={addCustomerType}
                  onChange={(e) =>
                    setAddCustomerType(
                      e.target.value as 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter'
                    )
                  }
                  className="w-full border border-neutral-300 px-3 py-2 bg-white focus:border-black focus:outline-none"
                >
                  <option value="Corporate">Corporate</option>
                  <option value="Institutional">Institutional</option>
                  <option value="Retail">Retail</option>
                  <option value="Newsletter">Newsletter</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Industry / Sector
                </label>
                <input
                  type="text"
                  value={addIndustry}
                  onChange={(e) => setAddIndustry(e.target.value)}
                  placeholder="e.g., Healthcare, Hospitality"
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Consent Source
                </label>
                <input
                  type="text"
                  value={addConsentSource}
                  onChange={(e) => setAddConsentSource(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={addNotes}
                  onChange={(e) => setAddNotes(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
            </div>

            <div className="border border-neutral-200 p-3 space-y-2 text-xs">
              <p className="text-[10px] font-mono uppercase text-neutral-500">Topic Preferences</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: 'newCollections', label: 'New Collections' },
                    { key: 'productLaunches', label: 'Product Launches' },
                    { key: 'corporateUpdates', label: 'Corporate Updates' },
                    { key: 'exclusiveOffers', label: 'Exclusive Offers' },
                  ] as const
                ).map((item) => (
                  <label key={item.key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addPrefs[item.key]}
                      onChange={() =>
                        setAddPrefs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      className="accent-black"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="border border-amber-200 bg-amber-50 p-3 space-y-2 text-xs">
              <label className="block text-[10px] font-mono uppercase text-amber-900">
                Consent Purpose Record
              </label>
              <input
                type="text"
                value={addConsentPurpose}
                onChange={(e) => setAddConsentPurpose(e.target.value)}
                className="w-full border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <label className="flex items-start gap-2 pt-1 cursor-pointer text-amber-950">
                <input
                  type="checkbox"
                  checked={addDocumentedConsent}
                  onChange={(e) => setAddDocumentedConsent(e.target.checked)}
                  className="mt-0.5 accent-black"
                />
                <span>
                  I confirm this recipient explicitly provided documented consent to receive
                  CHOUDHARY &amp; SONS marketing communications.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-4 py-2 border border-neutral-300 text-xs uppercase tracking-[0.12em] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingBusy}
                className="px-5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {addingBusy ? 'Saving...' : 'Save Subscriber'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Contact Modal */}
      {editingContact && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="bg-white max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-black space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-black">
                  Edit Contact Record
                </h3>
                <p className="text-[11px] font-mono text-neutral-500">{editingContact.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingContact(null)}
                className="w-7 h-7 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              {editingContact.collectionType === 'newsletter_subscribers' && (
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    value={editCompany}
                    onChange={(e) => setEditCompany(e.target.value)}
                    className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Customer Type
                </label>
                <select
                  value={editCustomerType}
                  onChange={(e) =>
                    setEditCustomerType(
                      e.target.value as 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter'
                    )
                  }
                  className="w-full border border-neutral-300 px-3 py-2 bg-white focus:border-black focus:outline-none"
                >
                  <option value="Corporate">Corporate</option>
                  <option value="Institutional">Institutional</option>
                  <option value="Retail">Retail</option>
                  <option value="Newsletter">Newsletter</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Industry
                </label>
                <input
                  type="text"
                  value={editIndustry}
                  onChange={(e) => setEditIndustry(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Admin Notes
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full border border-neutral-300 px-3 py-2 focus:border-black focus:outline-none"
                />
              </div>
            </div>

            <div className="border border-neutral-200 p-3 space-y-2 text-xs">
              <p className="text-[10px] font-mono uppercase text-neutral-500">
                Consent &amp; Suppression Flags
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editConsentStatus && !editUnsubscribed}
                  onChange={(e) => {
                    setEditConsentStatus(e.target.checked);
                    if (e.target.checked) setEditUnsubscribed(false);
                  }}
                  className="accent-black"
                />
                <span>Verified Marketing Opt-In Consent</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editUnsubscribed}
                  onChange={(e) => {
                    setEditUnsubscribed(e.target.checked);
                    if (e.target.checked) setEditConsentStatus(false);
                  }}
                  className="accent-black"
                />
                <span>Unsubscribed (Strictly Excluded)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editBounced}
                  onChange={(e) => setEditBounced(e.target.checked)}
                  className="accent-black"
                />
                <span>Hard Bounced Address (Strictly Excluded)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editBlocklisted}
                  onChange={(e) => setEditBlocklisted(e.target.checked)}
                  className="accent-black"
                />
                <span>Blocklisted / Do Not Contact (Strictly Excluded)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingContact(null)}
                className="px-4 py-2 border border-neutral-300 text-xs uppercase tracking-[0.12em] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editBusy}
                className="px-5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {editBusy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Import Modal */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-black space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-black">
                Compliance-Strict CSV Contact Import
              </h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="w-7 h-7 inline-flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 border border-amber-300 bg-amber-50 text-amber-950 text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Opt-In Compliance Enforcement</p>
                <p>
                  Imported contacts are NEVER automatically subscribed. Every row defaults strictly
                  to <code className="font-mono">consentStatus: false</code> and{' '}
                  <code className="font-mono">pending</code> unless your CSV includes both{' '}
                  <code className="font-mono">documentedConsent=true</code> and a valid ISO{' '}
                  <code className="font-mono">consentTimestamp</code>.
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-mono uppercase text-neutral-600">
                  Upload .csv file or paste rows
                </label>
                <button
                  type="button"
                  onClick={() => csvFileRef.current?.click()}
                  className="px-3 py-1.5 border border-neutral-300 hover:border-black text-xs cursor-pointer"
                >
                  Choose CSV File
                </button>
                <input
                  ref={csvFileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => setCsvRawText(String(reader.result || ''));
                    reader.readAsText(f);
                  }}
                />
              </div>
              <textarea
                rows={7}
                value={csvRawText}
                onChange={(e) => setCsvRawText(e.target.value)}
                placeholder={
                  'email,name,company,phone,type,industry,documentedConsent,consentTimestamp\nprocurement@apexgroup.in,Rohan Mehta,Apex Infra,+91 98110...,Corporate,Industrial,false,'
                }
                className="w-full border border-neutral-300 p-3 font-mono text-[11px] focus:border-black focus:outline-none"
              />
              <p className="text-[11px] text-neutral-500">
                Detected rows ready for validation: <strong>{parsedCsvPreview.length}</strong> (
                {
                  parsedCsvPreview.filter(
                    (r) =>
                      r.documentedConsent &&
                      r.consentTimestamp &&
                      !Number.isNaN(Date.parse(r.consentTimestamp))
                  ).length
                }{' '}
                with documented consent timestamp,{' '}
                {
                  parsedCsvPreview.filter(
                    (r) =>
                      !(
                        r.documentedConsent &&
                        r.consentTimestamp &&
                        !Number.isNaN(Date.parse(r.consentTimestamp))
                      )
                  ).length
                }{' '}
                saved as pending).
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 border border-neutral-300 text-xs uppercase tracking-[0.12em] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importingBusy || parsedCsvPreview.length === 0}
                onClick={() => void handleImportCsv()}
                className="px-5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                {importingBusy ? 'Importing...' : `Import ${parsedCsvPreview.length} Rows`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
