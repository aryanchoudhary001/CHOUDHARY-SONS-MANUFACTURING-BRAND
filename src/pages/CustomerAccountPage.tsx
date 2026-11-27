import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Edit3,
  FileText,
  Heart,
  Layers,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BrandSettings,
  CustomerProfile,
  Enquiry,
  MarketingPreferences,
  Order,
  PageRoute,
  Product,
  Quotation,
  SavedAddress,
  SavedUniformDesign,
} from '../types';
import { DEFAULT_MARKETING_PREFERENCES } from '../lib/emailTemplates';
import {
  deleteUniformDesignFromFirestore,
  saveUniformDesignToFirestore,
  updateCustomerMarketingPreference,
  updateCustomerProfileInFirestore,
} from '../lib/firestoreService';
import { GarmentVisual } from '../components/GarmentVisual';
import { formatINR } from '../data/mockData';

interface CustomerAccountPageProps {
  user: User | null;
  profile: CustomerProfile | null;
  orders: Order[];
  enquiries: Enquiry[];
  quotations: Quotation[];
  savedDesigns?: SavedUniformDesign[];
  products: Product[];
  brandSettings: BrandSettings;
  initialTab?: 'profile' | 'email-preferences';
  onNavigate: (route: PageRoute) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onEditSavedDesign?: (design: SavedUniformDesign) => void;
  onReorderSavedDesign?: (design: SavedUniformDesign) => void;
  onSignOut: () => Promise<void>;
}

type AccountSection =
  | 'profile'
  | 'saved-designs'
  | 'enquiries'
  | 'quotations'
  | 'orders'
  | 'wishlist'
  | 'addresses'
  | 'preferences';

export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  user,
  profile,
  orders,
  enquiries,
  quotations,
  savedDesigns = [],
  products,
  brandSettings,
  initialTab = 'profile',
  onNavigate,
  onSelectProduct,
  onQuickAdd,
  onEditSavedDesign,
  onReorderSavedDesign,
  onSignOut,
}) => {
  const [activeSection, setActiveSection] = useState<AccountSection>(
    initialTab === 'email-preferences' ? 'preferences' : 'profile'
  );

  // Saved Design inline rename & delete confirm state
  const [renamingDesignId, setRenamingDesignId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteDesignId, setConfirmDeleteDesignId] = useState<string | null>(null);

  // Profile editor state
  const [name, setName] = useState(profile?.name || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || user?.phoneNumber || '');
  const [emailInput, setEmailInput] = useState(profile?.email || user?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Address form state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Office / Factory');
  const [addrRecipient, setAddrRecipient] = useState(profile?.name || user?.displayName || '');
  const [addrPhone, setAddrPhone] = useState(profile?.phone || user?.phoneNumber || '');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrLine2, setAddrLine2] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  // Marketing preference state
  const [savingPref, setSavingPref] = useState(false);

  // Feedback banner
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialTab === 'email-preferences') {
      setActiveSection('preferences');
    }
  }, [initialTab]);

  useEffect(() => {
    if (profile) {
      setName(profile.name || user?.displayName || '');
      setPhone(profile.phone || user?.phoneNumber || '');
      setEmailInput(profile.email || user?.email || '');
      setAddrRecipient((prev) => prev || profile.name || user?.displayName || '');
      setAddrPhone((prev) => prev || profile.phone || user?.phoneNumber || '');
    }
  }, [profile, user?.displayName, user?.email, user?.phoneNumber]);

  if (!user) {
    return (
      <div className="min-h-[60vh] bg-white flex items-center justify-center px-6 py-20">
        <div className="max-w-md w-full border border-[#E5E5E5] p-8 text-center space-y-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
            Account Access
          </p>
          <h1 className="font-display text-2xl font-semibold text-black">
            Sign in to view your account
          </h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Access your profile, bulk enquiries, formal quotations, order history, and saved uniform styles.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-6 py-3 border border-black text-black text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showSuccess = (msg: string) => {
    setErrorMsg('');
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const wishlistIds = profile?.wishlist || [];
  const wishlistedProducts = products.filter((p) => wishlistIds.includes(p.id) && p.published);
  const savedAddresses = profile?.addresses || [];
  const canAddEmail = !(profile?.email || user.email);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingProfile(true);
    setErrorMsg('');
    try {
      await updateCustomerProfileInFirestore(user.uid, {
        name: name.trim(),
        phone: phone.trim(),
        ...(canAddEmail && emailInput.trim() ? { email: emailInput.trim() } : {}),
      });
      showSuccess('Your profile details have been updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile right now.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveWishlist = async (productId: string) => {
    try {
      const next = wishlistIds.filter((id) => id !== productId);
      await updateCustomerProfileInFirestore(user.uid, { wishlist: next });
      showSuccess('Removed item from saved products.');
    } catch {
      setErrorMsg('Unable to update saved products right now.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrRecipient.trim() || !addrLine1.trim() || !addrCity.trim() || !addrPin.trim()) return;
    setSavingAddr(true);
    setErrorMsg('');
    try {
      const newAddr: SavedAddress = {
        id: `addr-${Date.now()}`,
        label: addrLabel.trim() || 'Office',
        recipientName: addrRecipient.trim(),
        phone: addrPhone.trim(),
        line1: addrLine1.trim(),
        line2: addrLine2.trim() || undefined,
        city: addrCity.trim(),
        state: addrState.trim(),
        postalCode: addrPin.trim(),
        country: 'India',
        isDefault: savedAddresses.length === 0,
      };
      await updateCustomerProfileInFirestore(user.uid, {
        addresses: [...savedAddresses, newAddr],
      });
      setAddrLine1('');
      setAddrLine2('');
      setAddrCity('');
      setAddrState('');
      setAddrPin('');
      setShowAddressForm(false);
      showSuccess('Delivery address saved.');
    } catch {
      setErrorMsg('Unable to save address right now.');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    try {
      const next = savedAddresses.filter((a) => a.id !== addrId);
      await updateCustomerProfileInFirestore(user.uid, { addresses: next });
      showSuccess('Address removed.');
    } catch {
      setErrorMsg('Unable to delete address right now.');
    }
  };

  const activePreferences: MarketingPreferences = {
    ...DEFAULT_MARKETING_PREFERENCES,
    ...(profile?.marketingPreferences || {}),
  };

  const handleToggleMarketing = async (
    optIn: boolean,
    nextPreferences: MarketingPreferences = activePreferences
  ) => {
    setSavingPref(true);
    setErrorMsg('');
    try {
      await updateCustomerMarketingPreference(
        user.uid,
        profile?.email || user.email || '',
        optIn,
        'account-preferences',
        nextPreferences
      );
      showSuccess(
        optIn
          ? 'Email communication preferences saved.'
          : 'Unsubscribed from promotional emails.'
      );
    } catch {
      setErrorMsg('Unable to update communication preferences.');
    } finally {
      setSavingPref(false);
    }
  };

  const handleToggleTopicPreference = async (key: keyof MarketingPreferences) => {
    const updated: MarketingPreferences = {
      ...activePreferences,
      [key]: !activePreferences[key],
    };
    const isSubscribed = Boolean(profile?.marketingConsent && !profile?.unsubscribeStatus);
    await handleToggleMarketing(isSubscribed, updated);
  };

  const handleRenameDesign = async (design: SavedUniformDesign) => {
    const clean = renameDraft.trim();
    if (!clean) return;
    try {
      await saveUniformDesignToFirestore({
        designId: design.designId || design.id,
        customerUid: user.uid,
        title: clean,
        snapshot: design,
        isNew: false,
      });
      setRenamingDesignId(null);
      setRenameDraft('');
      showSuccess(`Renamed saved design to "${clean}".`);
    } catch {
      setErrorMsg('Unable to rename design right now.');
    }
  };

  const handleDuplicateDesign = async (design: SavedUniformDesign) => {
    try {
      await saveUniformDesignToFirestore({
        customerUid: user.uid,
        title: `${design.title} (Copy)`,
        snapshot: design,
        isNew: true,
      });
      showSuccess(`Duplicated "${design.title}".`);
    } catch {
      setErrorMsg('Unable to duplicate design right now.');
    }
  };

  const handleDeleteDesign = async (designId: string) => {
    try {
      await deleteUniformDesignFromFirestore(designId);
      setConfirmDeleteDesignId(null);
      showSuccess('Saved uniform design removed.');
    } catch {
      setErrorMsg('Unable to delete design right now.');
    }
  };

  const displayName =
    profile?.name || user.displayName || user.email?.split('@')[0] || user.phoneNumber || 'Customer';
  const displayIdentifier =
    profile?.email || user.email || profile?.phone || user.phoneNumber || '';

  const navItems: {
    id: AccountSection;
    label: string;
    subtitle: string;
    count?: number;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'profile',
      label: 'Profile Details',
      subtitle: 'Name, mobile number & account info',
      icon: UserIcon,
    },
    {
      id: 'saved-designs',
      label: 'Saved Uniform Designs',
      subtitle: 'Custom garment specs & repeat templates',
      count: savedDesigns.length,
      icon: Layers,
    },
    {
      id: 'enquiries',
      label: 'My Enquiries',
      subtitle: 'Bulk & custom uniform requests',
      count: enquiries.length,
      icon: MessageSquare,
    },
    {
      id: 'quotations',
      label: 'My Quotations',
      subtitle: 'Formal pricing proposals from factory',
      count: quotations.length,
      icon: FileText,
    },
    {
      id: 'orders',
      label: 'My Orders',
      subtitle: 'Retail & institutional order history',
      count: orders.length,
      icon: Package,
    },
    {
      id: 'wishlist',
      label: 'Saved Products',
      subtitle: 'Shortlisted garments for your team',
      count: wishlistedProducts.length,
      icon: Heart,
    },
    {
      id: 'addresses',
      label: 'Saved Addresses',
      subtitle: 'Company & delivery locations',
      count: savedAddresses.length,
      icon: MapPin,
    },
    {
      id: 'preferences',
      label: 'Email Preferences',
      subtitle: 'Catalog updates & consent',
      icon: Mail,
    },
  ];

  const cleanWaDigits = (brandSettings.contactPhone || '').replace(/\D/g, '');

  return (
    <div className="bg-white min-h-screen">
      {/* Editorial Account Banner */}
      <section className="bg-[#0A0A0A] text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400">
              My Account
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em]">
              {displayName}
            </h1>
            {displayIdentifier && (
              <p className="mt-1.5 text-xs font-mono text-neutral-400">{displayIdentifier}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="px-5 py-2.5 bg-white text-black text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Request Bulk Quote
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="px-4 py-2.5 border border-white/25 text-white hover:bg-white hover:text-black text-xs font-semibold uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Editorial Two-Column Workspace */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        {(toast || errorMsg) && (
          <div
            role={errorMsg ? 'alert' : 'status'}
            className={`mb-6 px-4 py-3 text-xs border ${
              errorMsg
                ? 'border-black bg-[#FAFAFA] text-black'
                : 'border-[#DCDCDC] bg-[#F8F8F8] text-black'
            }`}
          >
            {errorMsg || toast}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT ROW-BASED ACCOUNT NAVIGATION */}
          <aside className="lg:col-span-4 border border-[#E5E5E5] bg-white divide-y divide-[#EFEFEF]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isActive ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 stroke-[1.6] ${
                        isActive ? 'text-white' : 'text-neutral-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.label}</p>
                      <p
                        className={`text-[11px] truncate ${
                          isActive ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {typeof item.count === 'number' && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isActive ? 'text-neutral-200' : 'text-neutral-500'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                    <ChevronRight
                      className={`w-4 h-4 ${isActive ? 'text-white' : 'text-neutral-400'}`}
                    />
                  </div>
                </button>
              );
            })}
          </aside>

          {/* RIGHT ACTIVE SECTION CONTENT */}
          <div className="lg:col-span-8">
            {/* 1. PROFILE */}
            {activeSection === 'profile' && (
              <div className="border border-[#E5E5E5] bg-white p-6 sm:p-8">
                <div className="pb-5 border-b border-[#EFEFEF]">
                  <h2 className="font-display text-xl font-semibold text-black">
                    Profile Information
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Keep your contact name and mobile number updated for smooth quotation and dispatch coordination.
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="mt-6 space-y-5 max-w-xl">
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={emailInput}
                      disabled={!canAddEmail}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder={canAddEmail ? 'Add your email address (optional)' : ''}
                      className={`w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none ${
                        !canAddEmail ? 'bg-[#F8F8F8] text-neutral-500 cursor-not-allowed' : ''
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                    >
                      {savingProfile ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* 2. MY ENQUIRIES (Strictly Customer-Scoped) */}
            {activeSection === 'enquiries' && (
              <div className="border border-[#E5E5E5] bg-white">
                <div className="p-6 sm:p-8 border-b border-[#EFEFEF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-black">
                      My Bulk &amp; Contact Enquiries
                    </h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      Track enquiries submitted while signed into your account.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('bulk-orders')}
                    className="px-4 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    New Bulk Enquiry
                  </button>
                </div>

                {enquiries.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <MessageSquare className="w-8 h-8 text-neutral-300 mx-auto stroke-[1.4]" />
                    <p className="font-display text-base font-medium text-black">
                      No enquiries recorded yet
                    </p>
                    <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                      Submit a corporate or institutional uniform requirement to track status and receive direct factory quotations here.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('bulk-orders')}
                      className="mt-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                    >
                      Request a Bulk Quote
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEFEF]">
                    {enquiries.map((enq) => (
                      <div key={enq.id} className="p-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-500">
                          <span>
                            {enq.enquiryId} · {enq.source} · {enq.createdAt}
                          </span>
                          <span className="px-2.5 py-0.5 border border-black text-black uppercase tracking-[0.1em]">
                            {enq.status}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                          <h3 className="font-display text-base font-semibold text-black">
                            {enq.productRequirement}
                          </h3>
                          <span className="text-xs font-mono text-neutral-700 tabular-nums">
                            Qty: {enq.quantity}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-600">
                          {enq.companyName} · {enq.customisationDetails} · Timeline: {enq.timeline}
                        </p>
                        {enq.message && (
                          <p className="text-xs text-neutral-500 bg-[#FAFAFA] border border-[#EFEFEF] p-3">
                            {enq.message}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. MY QUOTATIONS (Strictly Customer-Scoped) */}
            {activeSection === 'quotations' && (
              <div className="border border-[#E5E5E5] bg-white">
                <div className="p-6 sm:p-8 border-b border-[#EFEFEF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-black">
                      My Quotations
                    </h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      Formal pricing proposals issued to your account by Choudhary &amp; Sons.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('bulk-orders')}
                    className="px-4 py-2.5 border border-black text-black hover:bg-black hover:text-white text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    Request Quotation
                  </button>
                </div>

                {quotations.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <FileText className="w-8 h-8 text-neutral-300 mx-auto stroke-[1.4]" />
                    <p className="font-display text-base font-medium text-black">
                      No quotations issued yet
                    </p>
                    <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                      Once our factory team prepares a formal quote for your enquiry, it will appear right here with line items and validity dates.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEFEF]">
                    {quotations.map((q) => (
                      <div key={q.id} className="p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-500">
                          <span>
                            {q.quoteNumber} · Valid until {q.validUntil || 'TBD'}
                          </span>
                          <span className="px-2.5 py-0.5 border border-black text-black uppercase tracking-[0.1em]">
                            {q.status}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-semibold text-black">
                              {q.companyName || q.customerName}
                            </h3>
                            <p className="text-xs text-neutral-500 mt-0.5">
                              {q.items.length} line {q.items.length === 1 ? 'item' : 'items'}
                            </p>
                          </div>
                          <p className="font-mono text-lg font-semibold text-black tabular-nums">
                            {formatINR(q.grandTotal, brandSettings.currencySymbol)}
                          </p>
                        </div>

                        {q.items.length > 0 && (
                          <div className="border-t border-[#F0F0F0] pt-3 space-y-1.5">
                            {q.items.map((item, idx) => (
                              <div
                                key={`${q.id}-${idx}`}
                                className="flex items-center justify-between text-xs text-neutral-700 gap-3"
                              >
                                <span className="truncate">
                                  {item.description} × {item.quantity}
                                </span>
                                <span className="font-mono tabular-nums shrink-0">
                                  {formatINR(
                                    item.quantity * item.unitPrice,
                                    brandSettings.currencySymbol
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {cleanWaDigits.length >= 10 && (
                          <div className="pt-2">
                            <a
                              href={`https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
                                `Hello Choudhary & Sons, I am following up on Quotation ${q.quoteNumber}.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-black underline underline-offset-4"
                            >
                              <span>Follow up via WhatsApp</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 4. MY ORDERS */}
            {activeSection === 'orders' && (
              <div className="border border-[#E5E5E5] bg-white">
                <div className="p-6 sm:p-8 border-b border-[#EFEFEF]">
                  <h2 className="font-display text-xl font-semibold text-black">My Orders</h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Complete history of your retail and institutional orders.
                  </p>
                </div>

                {orders.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <Package className="w-8 h-8 text-neutral-300 mx-auto stroke-[1.4]" />
                    <p className="font-display text-base font-medium text-black">
                      No orders placed yet
                    </p>
                    <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                      Browse our uniform collections to place a direct order or request institutional sizing.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('products')}
                      className="mt-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                    >
                      Explore Collections
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEFEF]">
                    {orders.map((ord) => (
                      <div key={ord.id} className="p-6 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-500">
                          <span>
                            {ord.orderId} · {ord.date} · {ord.type}
                          </span>
                          <span className="text-black font-semibold uppercase tracking-[0.1em]">
                            {ord.status} · {ord.paymentStatus}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-black">{ord.itemsSummary}</p>
                        <div className="flex items-center justify-between text-xs text-neutral-600 pt-1">
                          <span>{ord.totalUnits} units</span>
                          <span className="font-mono font-semibold text-black tabular-nums">
                            {formatINR(ord.totalAmount, brandSettings.currencySymbol)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 5. SAVED PRODUCTS (WISHLIST) */}
            {activeSection === 'wishlist' && (
              <div className="border border-[#E5E5E5] bg-white p-6 sm:p-8">
                <div className="pb-5 border-b border-[#EFEFEF]">
                  <h2 className="font-display text-xl font-semibold text-black">Saved Products</h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Your shortlisted uniform styles for quick review or ordering.
                  </p>
                </div>

                {wishlistedProducts.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <Heart className="w-8 h-8 text-neutral-300 mx-auto stroke-[1.4]" />
                    <p className="font-display text-base font-medium text-black">
                      Your saved list is empty
                    </p>
                    <p className="text-xs text-neutral-500">
                      Tap the heart icon on any garment while browsing to save it here.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('products')}
                      className="mt-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                    >
                      Browse Catalog
                    </button>
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {wishlistedProducts.map((prod) => (
                      <div
                        key={prod.id}
                        className="border border-[#E5E5E5] p-3.5 flex gap-4 items-center"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProduct(prod)}
                          className="w-20 h-24 bg-[#F5F5F5] shrink-0 overflow-hidden cursor-pointer"
                        >
                          <GarmentVisual
                            silhouette={prod.silhouette}
                            colorHex={prod.colors[0]?.hex}
                            imageUrl={prod.images?.[0] || prod.imageUrl}
                            alt={prod.name}
                          />
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-mono uppercase text-neutral-500">
                            {prod.categoryName}
                          </p>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(prod)}
                            className="mt-0.5 text-sm font-medium text-black truncate block hover:underline text-left w-full cursor-pointer"
                          >
                            {prod.name}
                          </button>
                          <p className="mt-1 text-xs font-mono tabular-nums text-black">
                            {formatINR(prod.price, brandSettings.currencySymbol)}
                          </p>
                          <div className="mt-3 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onQuickAdd(prod)}
                              className="px-3 py-1.5 bg-black text-white text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer"
                            >
                              Add to Bag
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemoveWishlist(prod.id)}
                              className="text-[11px] text-neutral-500 hover:text-black cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 6. SAVED ADDRESSES */}
            {activeSection === 'addresses' && (
              <div className="border border-[#E5E5E5] bg-white p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#EFEFEF]">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-black">
                      Saved Addresses
                    </h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      Store your office, plant, or branch delivery locations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddressForm((prev) => !prev)}
                    className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showAddressForm ? 'Cancel' : 'Add Address'}</span>
                  </button>
                </div>

                {showAddressForm && (
                  <form
                    onSubmit={handleAddAddress}
                    className="bg-[#FAFAFA] border border-[#E5E5E5] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <input
                      type="text"
                      required
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Label (e.g., Head Office, Plant 2)"
                      className="px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={addrRecipient}
                      onChange={(e) => setAddrRecipient(e.target.value)}
                      placeholder="Recipient Name *"
                      className="px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="Contact Phone"
                      className="px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={addrPin}
                      onChange={(e) => setAddrPin(e.target.value)}
                      placeholder="PIN / Postal Code *"
                      className="px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={addrLine1}
                      onChange={(e) => setAddrLine1(e.target.value)}
                      placeholder="Address Line 1 *"
                      className="sm:col-span-2 px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="text"
                      value={addrLine2}
                      onChange={(e) => setAddrLine2(e.target.value)}
                      placeholder="Landmark / Floor (Optional)"
                      className="sm:col-span-2 px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      placeholder="City *"
                      className="px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      placeholder="State *"
                      className="px-3 py-2.5 bg-white text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={savingAddr}
                        className="px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50"
                      >
                        {savingAddr ? 'Saving…' : 'Save Address'}
                      </button>
                    </div>
                  </form>
                )}

                {savedAddresses.length === 0 ? (
                  <p className="py-8 text-center text-xs text-neutral-500">
                    No delivery addresses saved yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {savedAddresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="border border-[#E5E5E5] p-5 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-black font-semibold">
                              {addr.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAddress(addr.id)}
                              aria-label="Delete address"
                              className="text-neutral-400 hover:text-black cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="mt-2 text-sm font-medium text-black">
                            {addr.recipientName}
                          </p>
                          <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                            {addr.line1}
                            {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state}{' '}
                            {addr.postalCode}
                          </p>
                          {addr.phone && (
                            <p className="mt-1 text-xs font-mono text-neutral-500">{addr.phone}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 1B. SAVED UNIFORM DESIGNS */}
            {activeSection === 'saved-designs' && (
              <div className="border border-[#E5E5E5] bg-white p-6 sm:p-8 space-y-5">
                <div className="pb-5 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-black">
                      Saved Uniform Designs ({savedDesigns.length})
                    </h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      Reopen custom uniforms in the Studio, duplicate variations, or raise repeat bulk quotation requests.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('custom-uniforms')}
                    className="px-4 py-2 bg-black text-white text-xs font-mono uppercase tracking-[0.12em] hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Custom Design</span>
                  </button>
                </div>

                {savedDesigns.length === 0 ? (
                  <div className="py-12 text-center space-y-4">
                    <p className="text-sm text-neutral-600">
                      You have not saved any custom uniform designs yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('custom-uniforms')}
                      className="px-5 py-2.5 bg-black text-white text-xs font-mono uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>Open Customise Uniforms Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {savedDesigns.map((design) => (
                      <div
                        key={design.id}
                        className="border border-[#E5E5E5] p-5 bg-white hover:border-black transition-colors space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-16 h-20 border border-[#E5E5E5] bg-[#FAFAFA] shrink-0 overflow-hidden flex items-center justify-center p-1">
                              <GarmentVisual
                                silhouette={design.silhouette}
                                colorHex={design.colors?.primary?.hex || '#1B2838'}
                                accentHex={design.colors?.trim?.hex || '#F5F5F3'}
                                alt={design.title || design.garmentName}
                                className="w-full h-full"
                              />
                            </div>
                            <div className="space-y-1">
                              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                                {design.designId} · {design.industryName}
                              </p>
                              {renamingDesignId === design.id ? (
                                <div className="flex items-center gap-1.5 pt-0.5">
                                  <input
                                    type="text"
                                    value={renameDraft}
                                    onChange={(e) => setRenameDraft(e.target.value)}
                                    className="px-2.5 py-1 text-xs border border-black bg-white focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleRenameDesign(design)}
                                    className="p-1.5 bg-black text-white cursor-pointer"
                                    aria-label="Save new design title"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRenamingDesignId(null)}
                                    className="p-1.5 border border-[#DCDCDC] text-neutral-600 cursor-pointer"
                                    aria-label="Cancel rename"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <h3 className="font-display text-base font-semibold text-black">
                                  {design.title}
                                </h3>
                              )}
                              <p className="text-xs text-neutral-600">
                                {design.garmentName} · {design.fabricName}
                                {design.fabricGsm ? ` (${design.fabricGsm})` : ''}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-neutral-600">
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className="w-3 h-3 border border-black/20"
                                    style={{ backgroundColor: design.colors?.primary?.hex || '#1B2838' }}
                                  />
                                  {design.colors?.primary?.name || 'Custom Shade'}
                                </span>
                                <span>·</span>
                                <span>{design.totalUnits > 0 ? `${design.totalUnits} pcs` : 'Custom fit'}</span>
                                <span>·</span>
                                <span>{design.placements?.length || 0} branding slot(s)</span>
                              </div>
                            </div>
                          </div>

                          {design.logoUrl && (
                            <div className="w-14 h-14 border border-[#E5E5E5] bg-[#FAFAFA] p-1 flex items-center justify-center shrink-0">
                              <img
                                src={design.logoUrl}
                                alt="Saved design logo"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-[#F0F0F0] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {onEditSavedDesign && (
                              <button
                                type="button"
                                onClick={() => onEditSavedDesign(design)}
                                className="px-3.5 py-1.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit in Studio</span>
                              </button>
                            )}
                            {onReorderSavedDesign && (
                              <button
                                type="button"
                                onClick={() => onReorderSavedDesign(design)}
                                className="px-3.5 py-1.5 border border-black text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Request Fresh Quote</span>
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDuplicateDesign(design)}
                              className="px-2.5 py-1.5 border border-[#DCDCDC] hover:border-black text-black text-[10px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Duplicate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingDesignId(design.id);
                                setRenameDraft(design.title);
                              }}
                              className="px-2.5 py-1.5 border border-[#DCDCDC] hover:border-black text-black text-[10px] font-mono uppercase tracking-[0.1em] cursor-pointer"
                            >
                              Rename
                            </button>
                            {confirmDeleteDesignId === design.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteDesign(design.id)}
                                  className="px-2.5 py-1.5 bg-red-700 text-white text-[10px] font-mono uppercase cursor-pointer"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteDesignId(null)}
                                  className="px-2 py-1.5 border border-[#DCDCDC] text-[10px] font-mono cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDesignId(design.id)}
                                className="p-1.5 border border-[#DCDCDC] hover:border-red-600 text-neutral-500 hover:text-red-700 cursor-pointer"
                                aria-label="Delete saved design"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 7. EMAIL PREFERENCES */}
            {activeSection === 'preferences' && (
              <div className="border border-[#E5E5E5] bg-white p-6 sm:p-8 space-y-5">
                <div className="pb-5 border-b border-[#EFEFEF]">
                  <h2 className="font-display text-xl font-semibold text-black">
                    Communication &amp; Email Preferences
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Control whether you receive new catalog launches, seasonal offers, and institutional manufacturing updates.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-[#FAFAFA] border border-[#EFEFEF]">
                  <div>
                    <p className="text-sm font-medium text-black">
                      Promotional &amp; Catalog Announcements
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Current status:{' '}
                      <span className="font-mono text-black font-medium">
                        {profile?.marketingConsent && !profile?.unsubscribeStatus
                          ? 'Subscribed'
                          : 'Unsubscribed'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPref}
                    onClick={() =>
                      void handleToggleMarketing(
                        !(profile?.marketingConsent && !profile?.unsubscribeStatus)
                      )
                    }
                    className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {savingPref
                      ? 'Updating…'
                      : profile?.marketingConsent && !profile?.unsubscribeStatus
                        ? 'Unsubscribe'
                        : 'Subscribe to Updates'}
                  </button>
                </div>

                {profile?.marketingConsent && !profile?.unsubscribeStatus && (
                  <div className="border border-[#EFEFEF] p-5 space-y-3">
                    <p className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-500">
                      Topic Preferences
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(
                        [
                          { key: 'newCollections', label: 'New Collections & Lookbooks' },
                          { key: 'productLaunches', label: 'Product Launches & Fabric Specs' },
                          { key: 'corporateUpdates', label: 'Corporate & Uniform Briefs' },
                          { key: 'exclusiveOffers', label: 'Seasonal & Bulk Offers' },
                        ] as const
                      ).map((pref) => (
                        <label
                          key={pref.key}
                          className="flex items-center gap-2.5 text-xs text-neutral-800 cursor-pointer border border-[#E5E5E5] px-3.5 py-2.5 hover:border-black transition-colors"
                        >
                          <input
                            type="checkbox"
                            disabled={savingPref}
                            checked={activePreferences[pref.key]}
                            onChange={() => void handleToggleTopicPreference(pref.key)}
                            className="accent-black"
                          />
                          <span>{pref.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
