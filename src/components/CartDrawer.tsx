import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  X,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { auth, googleProvider } from '../lib/firebase';
import { CartItem, PageRoute, SavedAddress } from '../types';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  signedInUser: { uid: string; email: string; displayName: string } | null;
  savedAddresses?: SavedAddress[];
  onClose: () => void;
  onUpdateQuantity: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onNavigate: (route: PageRoute) => void;
  onSubmitOrder: (
    customerName: string,
    organization: string,
    phone: string,
    deliveryAddress: string
  ) => Promise<string>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  signedInUser,
  savedAddresses = [],
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onNavigate,
  onSubmitOrder,
}) => {
  const [step, setStep] = useState<'bag' | 'summary' | 'confirmed'>('bag');
  const [customerName, setCustomerName] = useState(signedInUser?.displayName || '');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (signedInUser?.displayName && !customerName) {
      setCustomerName(signedInUser.displayName);
    }
  }, [signedInUser, customerName]);

  useEffect(() => {
    if (!deliveryAddress && savedAddresses.length > 0) {
      const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      if (def) {
        setDeliveryAddress(
          `${def.recipientName}, ${def.line1}${def.line2 ? ', ' + def.line2 : ''}, ${def.city}, ${def.state} - ${def.postalCode}`
        );
      }
    }
  }, [savedAddresses, deliveryAddress]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrderId(null);
    }
    setErrorMsg(null);
    onClose();
  };

  const handleCustomerSignIn = async () => {
    setErrorMsg(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setErrorMsg('Sign-in was cancelled or blocked. You can also submit a Bulk Quotation without signing in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signedInUser) {
      setErrorMsg('Please sign in first to submit an order request.');
      return;
    }
    if (!customerName.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const orderId = await onSubmitOrder(
        customerName.trim(),
        organization.trim() || 'Direct Order',
        phone.trim(),
        deliveryAddress.trim()
      );
      setConfirmedOrderId(orderId);
      onClearCart();
      setOrganization('');
      setPhone('');
      setStep('confirmed');
    } catch {
      setErrorMsg('Unable to save your order right now. Please try again or use the Bulk Orders form.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div className="cs-backdrop-fade fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={handleClose} aria-hidden="true" />
      <aside className="cs-drawer-right relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Top Bar */}
        <div className="px-6 h-16 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 stroke-[1.75]" />
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Shopping Bag
            </h2>
            <span className="text-xs font-mono text-neutral-500 tabular-nums">
              ({totalUnits})
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 inline-flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 'confirmed' ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10">
              <CheckCircle2 className="w-12 h-12 text-black stroke-[1.4]" />
              <h3 className="mt-4 font-display text-xl font-semibold text-black">
                Order Request Saved
              </h3>
              {confirmedOrderId && (
                <p className="mt-2 text-xs font-mono text-neutral-500">
                  Reference: {confirmedOrderId}
                </p>
              )}
              <p className="mt-2 text-sm text-neutral-600 max-w-xs leading-relaxed">
                Your order request has been stored in Firestore with Pending status. Payment gateway integration is scheduled for a later phase; our team will confirm fulfilment directly.
              </p>
              <div className="mt-6 flex flex-col w-full gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setStep('bag');
                    onClose();
                    onNavigate('products');
                  }}
                  className="w-full py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
                >
                  Continue Browsing
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-neutral-300 stroke-[1.25]" />
              <p className="mt-4 font-display text-base font-medium text-black">
                Your shopping bag is empty
              </p>
              <p className="mt-1.5 text-sm text-neutral-500 max-w-xs">
                Explore formal, corporate, industrial, hospitality, and healthcare uniform styles.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('products');
                }}
                className="mt-6 px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Explore Products
              </button>
            </div>
          ) : step === 'summary' ? (
            <form id="order-request-form" onSubmit={handlePlaceOrder} className="space-y-5">
              <div>
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="text-xs text-neutral-500 hover:text-black underline underline-offset-4 cursor-pointer"
                >
                  &larr; Back to bag items
                </button>
                <h3 className="mt-3 font-display text-lg font-semibold text-black">
                  Order Request Summary
                </h3>
                <p className="mt-1 text-xs text-neutral-500 leading-relaxed">
                  Orders are saved directly to CHOUDHARY &amp; SONS with Pending status. Payment confirmation is coordinated after specification review.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 border border-black bg-[#F8F8F8] text-xs text-black">
                  {errorMsg}
                </div>
              )}

              {!signedInUser ? (
                <div className="p-5 border border-[#E5E5E5] bg-[#FAFAFA] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-black">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign In to Place Direct Order</span>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Sign in to your customer account or create one to track orders and save delivery addresses.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('login');
                      }}
                      className="py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
                    >
                      Customer Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('register');
                      }}
                      className="py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-white cursor-pointer"
                    >
                      Register
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleCustomerSignIn}
                    className="w-full py-2.5 border border-neutral-300 bg-white text-neutral-800 text-xs font-medium uppercase tracking-[0.12em] hover:border-black disabled:opacity-50 cursor-pointer"
                  >
                    {authLoading ? 'Signing in...' : 'Quick Sign In with Google'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('bulk-orders');
                    }}
                    className="w-full py-2 text-[11px] text-neutral-600 hover:text-black underline underline-offset-4 cursor-pointer"
                  >
                    Or submit a Guest Bulk Enquiry
                  </button>
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  <div className="px-3 py-2 bg-[#F8F8F8] border border-[#E5E5E5] text-xs text-neutral-600">
                    Signed in as <span className="font-mono text-black">{signedInUser.email}</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Enter buyer name"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Company / Organisation (Optional)
                    </label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="For institutional billing"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Phone Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Direct contact number"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-black">
                        Delivery Address *
                      </label>
                      {savedAddresses.length > 0 && (
                        <select
                          aria-label="Choose saved delivery address"
                          onChange={(e) => {
                            if (e.target.value) setDeliveryAddress(e.target.value);
                          }}
                          defaultValue=""
                          className="text-[11px] border border-neutral-300 px-2 py-0.5 bg-white"
                        >
                          <option value="">Saved addresses...</option>
                          {savedAddresses.map((addr) => {
                            const formatted = `${addr.recipientName}, ${addr.line1}${addr.line2 ? ', ' + addr.line2 : ''}, ${addr.city}, ${addr.state} - ${addr.postalCode}`;
                            return (
                              <option key={addr.id} value={formatted}>
                                {addr.label} ({addr.city})
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Building, street, city, state & PIN code"
                      className="w-full px-3.5 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="p-4 bg-[#F8F8F8] border border-[#E5E5E5] space-y-2 text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>Items ({totalUnits} units)</span>
                  <span className="font-mono tabular-nums text-black">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Order Type</span>
                  <span className="text-black font-medium">
                    {totalUnits >= 20 ? 'B2B Bulk Order' : 'Standard Sample / Retail'}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#E5E5E5] flex justify-between font-medium text-sm text-black">
                  <span>Estimated Total</span>
                  <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
                </div>
              </div>
            </form>
          ) : (
            <ul className="divide-y divide-[#ECECEC]">
              {items.map((item) => (
                <li key={item.key} className="py-4 first:pt-0 flex gap-4">
                  <div className="w-20 h-28 bg-[#F8F8F8] shrink-0 border border-[#EFEFEF]">
                    <GarmentVisual
                      silhouette={item.silhouette}
                      colorHex={item.color.hex}
                      accentHex={item.color.accentHex}
                      imageUrl={item.imageUrl}
                      alt={item.name}
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-black leading-snug line-clamp-2">
                          {item.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`Remove ${item.name}`}
                          className="text-neutral-400 hover:text-black p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-neutral-500">
                        {item.color.name} · Size {item.size}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center border border-[#E0E0E0]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.key, -1)}
                          aria-label="Decrease quantity"
                          className="w-7 h-7 flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.key, 1)}
                          aria-label="Increase quantity"
                          className="w-7 h-7 flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-mono tabular-nums font-medium text-black">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && step !== 'confirmed' && (
          <div className="p-6 border-t border-[#E5E5E5] bg-[#FAFAFA] space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-600">Subtotal ({totalUnits} units)</span>
              <span className="font-mono font-semibold text-base tabular-nums text-black">
                {formatINR(subtotal)}
              </span>
            </div>
            <p className="text-[11px] text-neutral-500">
              Ordering 25+ sets with logo embroidery? Request tiered manufacturing rates via Bulk Orders.
            </p>
            {step === 'bag' ? (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep('summary')}
                  className="w-full py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Order Summary</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('bulk-orders');
                  }}
                  className="w-full py-3 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-white transition-colors cursor-pointer"
                >
                  Request Custom Bulk Quote
                </button>
              </div>
            ) : (
              signedInUser && (
                <button
                  type="submit"
                  form="order-request-form"
                  disabled={submitting}
                  className="w-full py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting Order...' : 'Submit Order Request'}
                </button>
              )
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
