import React, { useEffect, useState } from 'react';
import { sendEmailVerification, signOut, User } from 'firebase/auth';
import {
  CheckCircle2,
  Heart,
  LogOut,
  Mail,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  updateCustomerMarketingPreference,
  updateCustomerProfileInFirestore,
} from '../lib/firestoreService';
import {
  BrandSettings,
  CustomerProfile,
  Order,
  PageRoute,
  Product,
  SavedAddress,
} from '../types';
import { GarmentVisual } from '../components/GarmentVisual';

type AccountTab = 'profile' | 'orders' | 'addresses' | 'wishlist' | 'email-preferences';

interface CustomerAccountPageProps {
  firebaseUser: User | null;
  customerProfile: CustomerProfile | null;
  orders: Order[];
  products: Product[];
  brandSettings: BrandSettings;
  initialTab?: AccountTab;
  onNavigate: (route: PageRoute) => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

const ORDER_STEPS: Order['status'][] = ['Pending', 'In Production', 'Dispatched', 'Delivered'];

export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  firebaseUser,
  customerProfile,
  orders,
  products,
  brandSettings,
  initialTab = 'profile',
  onNavigate,
  onSelectProduct,
  onToggleWishlist,
}) => {
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [name, setName] = useState(customerProfile?.name || firebaseUser?.displayName || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [sendingVerify, setSendingVerify] = useState(false);
  const [updatingPref, setUpdatingPref] = useState(false);

  // New Address Form
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Office');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrLine2, setAddrLine2] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPostal, setAddrPostal] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (customerProfile) {
      setName(customerProfile.name || firebaseUser?.displayName || '');
      setPhone(customerProfile.phone || '');
    }
  }, [customerProfile, firebaseUser]);

  if (!firebaseUser) {
    return (
      <div className="min-h-[70vh] bg-white border-t border-neutral-200 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full border border-neutral-200 p-8 text-center space-y-5">
          <p className="text-[11px] uppercase tracking-[0.24em] text-neutral-500">
            Customer Account
          </p>
          <h1 className="text-2xl font-semibold text-neutral-950">Sign in to view your account</h1>
          <p className="text-sm text-neutral-600">
            Sign in or create a customer account to view your orders, saved addresses, wishlist, and
            email communication preferences.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="flex-1 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] font-medium hover:bg-neutral-800 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="flex-1 py-3 border border-neutral-950 text-neutral-950 text-xs uppercase tracking-[0.18em] font-medium hover:bg-neutral-50 cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const savedAddresses = customerProfile?.addresses || [];
  const wishlistIds = customerProfile?.wishlist || [];
  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));
  const isSubscribed =
    Boolean(customerProfile?.marketingConsent) && !Boolean(customerProfile?.unsubscribeStatus);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    if (!name.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateCustomerProfileInFirestore(firebaseUser.uid, {
        name: name.trim(),
        phone: phone.trim(),
      });
      setStatusMsg('Profile details saved.');
    } catch {
      setErrorMsg('Could not update profile right now. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setSendingVerify(true);
    try {
      await sendEmailVerification(firebaseUser);
      setStatusMsg(`Verification link sent to ${firebaseUser.email}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setSendingVerify(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (!addrLine1.trim() || !addrCity.trim() || !addrState.trim() || !addrPostal.trim()) {
      setErrorMsg('Please complete Address Line 1, City, State, and Postal Code.');
      return;
    }
    const newAddr: SavedAddress = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || 'Delivery',
      recipientName: addrRecipient.trim() || name || firebaseUser.displayName || 'Customer',
      phone: addrPhone.trim() || phone || '',
      line1: addrLine1.trim(),
      line2: addrLine2.trim() || undefined,
      city: addrCity.trim(),
      state: addrState.trim(),
      postalCode: addrPostal.trim(),
      country: 'India',
      isDefault: savedAddresses.length === 0,
    };
    try {
      await updateCustomerProfileInFirestore(firebaseUser.uid, {
        addresses: [...savedAddresses, newAddr],
      });
      setShowAddressForm(false);
      setAddrLine1('');
      setAddrLine2('');
      setAddrCity('');
      setAddrState('');
      setAddrPostal('');
      setStatusMsg('Delivery address saved.');
    } catch {
      setErrorMsg('Failed to save address.');
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    const next = savedAddresses.filter((a) => a.id !== addressId);
    if (next.length > 0 && !next.some((a) => a.isDefault)) {
      next[0] = { ...next[0], isDefault: true };
    }
    await updateCustomerProfileInFirestore(firebaseUser.uid, { addresses: next });
    setStatusMsg('Address removed.');
  };

  const handleSetDefaultAddress = async (addressId: string) => {
    const next = savedAddresses.map((a) => ({ ...a, isDefault: a.id === addressId }));
    await updateCustomerProfileInFirestore(firebaseUser.uid, { addresses: next });
    setStatusMsg('Default delivery address updated.');
  };

  const handleMarketingToggle = async (optIn: boolean) => {
    setErrorMsg('');
    setStatusMsg('');
    setUpdatingPref(true);
    try {
      await updateCustomerMarketingPreference(
        firebaseUser.uid,
        customerProfile?.email || firebaseUser.email || '',
        optIn,
        'account-preferences'
      );
      setStatusMsg(
        optIn
          ? 'You are now subscribed to CHOUDHARY & SONS product launches and offers.'
          : 'You have been unsubscribed from promotional emails. You will no longer receive marketing campaigns.'
      );
    } catch {
      setErrorMsg('Unable to update email preferences. Please try again.');
    } finally {
      setUpdatingPref(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onNavigate('home');
  };

  const navItems: { id: AccountTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'profile', label: 'Profile', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <Package className="w-4 h-4" />, count: orders.length },
    {
      id: 'addresses',
      label: 'Addresses',
      icon: <MapPin className="w-4 h-4" />,
      count: savedAddresses.length,
    },
    {
      id: 'wishlist',
      label: 'Wishlist',
      icon: <Heart className="w-4 h-4" />,
      count: wishlistProducts.length,
    },
    { id: 'email-preferences', label: 'Email Preferences', icon: <Mail className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-[82vh] bg-white border-t border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 pb-6 mb-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-neutral-500">
              Customer Account
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-neutral-950 mt-1">
              {customerProfile?.name || firebaseUser.displayName || 'Welcome'}
            </h1>
            <p className="text-xs text-neutral-500 mt-1">{firebaseUser.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-neutral-300 text-xs uppercase tracking-[0.16em] text-neutral-700 hover:border-neutral-950 hover:text-neutral-950 cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {statusMsg && (
          <div className="mb-6 border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mb-6 border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3">
            <nav className="border border-neutral-200 divide-y divide-neutral-200">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setErrorMsg('');
                    setActiveTab(item.id);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3.5 text-left text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-neutral-950 text-white font-medium'
                      : 'bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 ${
                        activeTab === item.id
                          ? 'bg-white/15 text-white'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </aside>

          {/* Main Tab Content */}
          <div className="lg:col-span-9">
            {activeTab === 'profile' && (
              <div className="border border-neutral-200 p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral-950">
                    Personal Information
                  </h2>
                  {firebaseUser.emailVerified ? (
                    <span className="text-[11px] uppercase tracking-[0.14em] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1">
                      Email Verified
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] uppercase tracking-[0.14em] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1">
                        Email Unverified
                      </span>
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={sendingVerify}
                        className="text-[11px] uppercase tracking-[0.14em] underline text-neutral-900 cursor-pointer disabled:opacity-50"
                      >
                        {sendingVerify ? 'Sending...' : 'Send Verification Link'}
                      </button>
                    </div>
                  )}
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-500 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-500 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      disabled
                      value={firebaseUser.email || ''}
                      className="w-full border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-500 mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-6 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] font-medium hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral-950">
                    Order History &amp; Tracking ({orders.length})
                  </h2>
                </div>
                {orders.length === 0 ? (
                  <div className="border border-neutral-200 p-10 text-center space-y-4">
                    <ShoppingBag className="w-8 h-8 text-neutral-300 mx-auto" />
                    <p className="text-sm font-medium text-neutral-900">No orders placed yet</p>
                    <p className="text-xs text-neutral-500">
                      Browse our uniform collections or submit a bulk institutional order request.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('products')}
                      className="px-6 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] cursor-pointer"
                    >
                      Explore Products
                    </button>
                  </div>
                ) : (
                  orders.map((order) => {
                    const stepIdx = ORDER_STEPS.indexOf(order.status);
                    return (
                      <div key={order.id} className="border border-neutral-200 p-6 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-100 pb-4">
                          <div>
                            <p className="text-xs font-mono font-semibold text-neutral-950">
                              {order.orderId}
                            </p>
                            <p className="text-xs text-neutral-500 mt-0.5">
                              Placed on {order.date} · {order.type} · {order.totalUnits} unit
                              {order.totalUnits === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-semibold text-neutral-950">
                              {brandSettings.currencySymbol}
                              {order.totalAmount.toLocaleString('en-IN')}
                            </p>
                            <div className="flex items-center gap-2 justify-end mt-1">
                              <span className="text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 border border-neutral-300 text-neutral-700">
                                {order.status}
                              </span>
                              <span className="text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 bg-neutral-100 text-neutral-700">
                                Payment: {order.paymentStatus}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-neutral-700 leading-relaxed">
                          <span className="font-semibold text-neutral-950">Items: </span>
                          {order.itemsSummary}
                        </p>
                        {order.deliveryAddress && (
                          <p className="text-xs text-neutral-600">
                            <span className="font-semibold text-neutral-950">Delivery: </span>
                            {order.deliveryAddress}
                          </p>
                        )}

                        {order.status !== 'Cancelled' && (
                          <div className="pt-2">
                            <div className="grid grid-cols-4 gap-2">
                              {ORDER_STEPS.map((step, idx) => {
                                const done = stepIdx >= idx;
                                return (
                                  <div key={step} className="space-y-1.5">
                                    <div
                                      className={`h-1 ${done ? 'bg-neutral-950' : 'bg-neutral-200'}`}
                                    />
                                    <p
                                      className={`text-[10px] uppercase tracking-[0.12em] ${
                                        done ? 'text-neutral-950 font-semibold' : 'text-neutral-400'
                                      }`}
                                    >
                                      {step}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'addresses' && (
              <div className="border border-neutral-200 p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral-950">
                    Saved Delivery Addresses
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAddressForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-neutral-950 text-white text-[11px] uppercase tracking-[0.16em] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Address
                  </button>
                </div>

                {showAddressForm && (
                  <form
                    onSubmit={handleAddAddress}
                    className="border border-neutral-200 bg-neutral-50 p-5 space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[10px] uppercase tracking-[0.14em] text-neutral-600 mb-1">
                          Label
                        </label>
                        <input
                          type="text"
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          placeholder="Office / Warehouse / Home"
                          className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-[0.14em] text-neutral-600 mb-1">
                          Recipient Name
                        </label>
                        <input
                          type="text"
                          value={addrRecipient}
                          onChange={(e) => setAddrRecipient(e.target.value)}
                          placeholder={name || 'Recipient'}
                          className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-[0.14em] text-neutral-600 mb-1">
                          Phone
                        </label>
                        <input
                          type="tel"
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          placeholder={phone || '+91 ...'}
                          className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="text"
                        required
                        value={addrLine1}
                        onChange={(e) => setAddrLine1(e.target.value)}
                        placeholder="Street Address / Building *"
                        className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={addrLine2}
                        onChange={(e) => setAddrLine2(e.target.value)}
                        placeholder="Area / Landmark (Optional)"
                        className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <input
                        type="text"
                        required
                        value={addrCity}
                        onChange={(e) => setAddrCity(e.target.value)}
                        placeholder="City *"
                        className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={addrState}
                        onChange={(e) => setAddrState(e.target.value)}
                        placeholder="State *"
                        className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={addrPostal}
                        onChange={(e) => setAddrPostal(e.target.value)}
                        placeholder="PIN / Postal Code *"
                        className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-neutral-950 text-white text-xs uppercase tracking-[0.16em] cursor-pointer"
                      >
                        Save Address
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddressForm(false)}
                        className="px-4 py-2.5 border border-neutral-300 text-xs uppercase tracking-[0.16em] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {savedAddresses.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No saved addresses yet. Add a delivery address for faster checkout.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedAddresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="border border-neutral-200 p-4 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold uppercase tracking-[0.14em] text-neutral-950">
                              {addr.label}
                            </span>
                            {addr.isDefault && (
                              <span className="text-[10px] uppercase tracking-[0.14em] bg-neutral-950 text-white px-2 py-0.5">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-neutral-800 font-medium">{addr.recipientName}</p>
                          <p className="text-neutral-600">
                            {addr.line1}
                            {addr.line2 ? `, ${addr.line2}` : ''}
                          </p>
                          <p className="text-neutral-600">
                            {addr.city}, {addr.state} — {addr.postalCode}
                          </p>
                          {addr.phone && <p className="text-neutral-500">{addr.phone}</p>}
                        </div>
                        <div className="flex items-center justify-between border-t border-neutral-100 pt-3">
                          {!addr.isDefault ? (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultAddress(addr.id)}
                              className="text-[11px] uppercase tracking-[0.14em] text-neutral-700 hover:text-neutral-950 underline cursor-pointer"
                            >
                              Set Default
                            </button>
                          ) : (
                            <span className="text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                              Primary Address
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(addr.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'wishlist' && (
              <div className="border border-neutral-200 p-6 sm:p-8 space-y-6">
                <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral-950 border-b border-neutral-200 pb-4">
                  Saved Uniform Wishlist ({wishlistProducts.length})
                </h2>
                {wishlistProducts.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <Heart className="w-8 h-8 text-neutral-300 mx-auto" />
                    <p className="text-xs text-neutral-500">
                      Save favourite uniforms while browsing to compare fabrics and pricing later.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('products')}
                      className="px-5 py-2.5 bg-neutral-950 text-white text-xs uppercase tracking-[0.16em] cursor-pointer"
                    >
                      Browse Catalogue
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {wishlistProducts.map((product) => (
                      <div key={product.id} className="border border-neutral-200 flex flex-col">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="aspect-[3/4] bg-neutral-100 overflow-hidden cursor-pointer"
                        >
                          <GarmentVisual
                            silhouette={product.silhouette}
                            colorHex={product.colours[0]?.hex || '#141414'}
                            accentHex={product.colours[0]?.accentHex}
                            imageUrl={product.images?.[0] || product.imageUrl}
                            alt={product.name}
                          />
                        </button>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                              {product.categoryName}
                            </p>
                            <p className="text-sm font-medium text-neutral-950 mt-0.5 line-clamp-1">
                              {product.name}
                            </p>
                            <p className="text-xs font-semibold text-neutral-900 mt-1">
                              {brandSettings.currencySymbol}
                              {product.price.toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(product)}
                              className="flex-1 py-2 bg-neutral-950 text-white text-[10px] uppercase tracking-[0.16em] cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleWishlist(product.id)}
                              className="px-3 py-2 border border-neutral-300 text-[10px] uppercase tracking-[0.14em] text-neutral-600 hover:border-neutral-950 cursor-pointer"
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

            {activeTab === 'email-preferences' && (
              <div className="border border-neutral-200 p-6 sm:p-8 space-y-6">
                <div className="border-b border-neutral-200 pb-4">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral-950">
                    Email Communication Preferences
                  </h2>
                  <p className="text-xs text-neutral-500 mt-1">
                    Manage whether CHOUDHARY &amp; SONS may send promotional launches, seasonal
                    catalogues, and bulk offer announcements to{' '}
                    <span className="font-medium text-neutral-800">{firebaseUser.email}</span>.
                  </p>
                </div>

                <div className="border border-neutral-200 bg-neutral-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                      Current Marketing Status
                    </p>
                    <p className="text-base font-semibold text-neutral-950">
                      {isSubscribed ? 'Subscribed to Promotional Emails' : 'Unsubscribed / Opted Out'}
                    </p>
                    {isSubscribed && customerProfile?.consentTimestamp && (
                      <p className="text-[11px] text-neutral-500">
                        Consent recorded: {customerProfile.consentTimestamp.slice(0, 10)}
                      </p>
                    )}
                    {!isSubscribed && customerProfile?.unsubscribedAt && (
                      <p className="text-[11px] text-neutral-500">
                        Unsubscribed on: {customerProfile.unsubscribedAt.slice(0, 10)}
                      </p>
                    )}
                  </div>

                  <div>
                    {isSubscribed ? (
                      <button
                        type="button"
                        disabled={updatingPref}
                        onClick={() => handleMarketingToggle(false)}
                        className="px-5 py-3 border border-neutral-950 bg-white text-neutral-950 text-xs uppercase tracking-[0.18em] font-medium hover:bg-neutral-950 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {updatingPref ? 'Updating...' : 'Unsubscribe from Marketing'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={updatingPref}
                        onClick={() => handleMarketingToggle(true)}
                        className="px-5 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] font-medium hover:bg-neutral-800 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {updatingPref ? 'Updating...' : 'Opt In to Marketing Emails'}
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-neutral-500 leading-relaxed">
                  Note: Essential transactional communications (such as order confirmations,
                  quotation replies, and password resets) are unaffected by marketing preferences.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
