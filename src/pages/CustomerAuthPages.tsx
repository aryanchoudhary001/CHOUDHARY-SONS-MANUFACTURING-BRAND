import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, KeyRound, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { upsertCustomerProfileInFirestore } from '../lib/firestoreService';
import { PageRoute } from '../types';

interface CustomerAuthPagesProps {
  mode: 'login' | 'register';
  onNavigate: (route: PageRoute) => void;
  onSuccessRedirect?: () => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before completing authentication.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication Console. You can sign in with Google or enable Email/Password provider in Firebase Auth.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export const CustomerAuthPages: React.FC<CustomerAuthPagesProps> = ({
  mode,
  onNavigate,
  onSuccessRedirect,
}) => {
  const isRegister = mode === 'register';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  // Strictly unchecked by default per explicit marketing consent requirements
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSending, setResetSending] = useState(false);

  const finishAuth = () => {
    if (onSuccessRedirect) {
      onSuccessRedirect();
    } else {
      onNavigate('account');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (isRegister) {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await upsertCustomerProfileInFirestore({
          uid: cred.user.uid,
          name: fullName.trim(),
          email: trimmedEmail,
          phone: phone.trim(),
          marketingConsent,
        });
        // Send optional email verification non-blockingly
        sendEmailVerification(cred.user).catch(() => {});
        finishAuth();
      } else {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await upsertCustomerProfileInFirestore({
          uid: cred.user.uid,
          name: cred.user.displayName || trimmedEmail.split('@')[0],
          email: cred.user.email || trimmedEmail,
        });
        finishAuth();
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfoMessage('');
    setGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await upsertCustomerProfileInFirestore({
        uid: result.user.uid,
        name: result.user.displayName || result.user.email?.split('@')[0] || 'Customer',
        email: result.user.email || '',
        phone: phone.trim() || undefined,
        marketingConsent: isRegister ? marketingConsent : undefined,
      });
      finishAuth();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    const target = (resetEmail || email).trim().toLowerCase();
    if (!target || !target.includes('@')) {
      setError('Enter the email address registered with your account.');
      return;
    }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, target);
      setInfoMessage(`Password reset instructions have been sent to ${target}.`);
      setShowForgotPassword(false);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="min-h-[82vh] bg-white border-t border-neutral-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Brand Statement Column */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-neutral-500">
              CHOUDHARY &amp; SONS · CUSTOMER PORTAL
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 leading-[1.12]">
              {isRegister
                ? 'Create your Choudhary & Sons customer account.'
                : 'Sign in to manage your orders & preferences.'}
            </h1>
            <p className="text-sm text-neutral-600 leading-relaxed">
              {isRegister
                ? 'Track uniform orders, save delivery addresses for faster checkout, maintain your uniform wishlist, and control your email communication preferences at any time.'
                : 'Access your order status, saved institutional delivery addresses, wishlist items, and email subscription settings.'}
            </p>

            <div className="border-t border-neutral-200 pt-6 space-y-3 text-xs text-neutral-600">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-neutral-950 shrink-0 mt-0.5" />
                <span>
                  Secured with Firebase Authentication. Your password is never stored in our
                  database.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-neutral-950 shrink-0 mt-0.5" />
                <span>
                  Promotional emails are strictly opt-in. Unsubscribe anytime with one click.
                </span>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="lg:col-span-7">
            <div className="border border-neutral-200 bg-white p-6 sm:p-10">
              <div className="flex items-center justify-between border-b border-neutral-200 pb-4 mb-6">
                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setInfoMessage('');
                      onNavigate('login');
                    }}
                    className={`text-xs uppercase tracking-[0.2em] pb-1 border-b-2 transition-colors cursor-pointer ${
                      !isRegister
                        ? 'border-neutral-950 text-neutral-950 font-semibold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-700'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setInfoMessage('');
                      onNavigate('register');
                    }}
                    className={`text-xs uppercase tracking-[0.2em] pb-1 border-b-2 transition-colors cursor-pointer ${
                      isRegister
                        ? 'border-neutral-950 text-neutral-950 font-semibold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-700'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
                {isRegister ? (
                  <UserPlus className="w-4 h-4 text-neutral-400" />
                ) : (
                  <KeyRound className="w-4 h-4 text-neutral-400" />
                )}
              </div>

              {error && (
                <div className="mb-5 border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              {infoMessage && (
                <div className="mb-5 border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {showForgotPassword ? (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-neutral-950">
                      Reset Password
                    </h2>
                    <p className="text-xs text-neutral-500 mt-1">
                      Enter your account email and we will send a Firebase password reset link.
                    </p>
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-600 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={resetSending}
                      className="px-6 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] font-medium hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
                    >
                      {resetSending ? 'Sending...' : 'Send Reset Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowForgotPassword(false)}
                      className="px-4 py-3 border border-neutral-300 text-xs uppercase tracking-[0.16em] text-neutral-700 hover:border-neutral-950 cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {isRegister && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-600 mb-1.5">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Your full name"
                            className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-600 mb-1.5">
                            Phone Number (Optional)
                          </label>
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 ..."
                            className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-600 mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                      />
                    </div>

                    <div className={isRegister ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : ''}>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-600">
                            Password *
                          </label>
                          {!isRegister && (
                            <button
                              type="button"
                              onClick={() => {
                                setResetEmail(email);
                                setShowForgotPassword(true);
                              }}
                              className="text-[11px] text-neutral-500 hover:text-neutral-950 underline underline-offset-2 cursor-pointer"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <input
                          type="password"
                          required
                          autoComplete={isRegister ? 'new-password' : 'current-password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={isRegister ? 'Min. 8 characters' : 'Enter password'}
                          className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                        />
                      </div>

                      {isRegister && (
                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.16em] text-neutral-600 mb-1.5">
                            Confirm Password *
                          </label>
                          <input
                            type="password"
                            required
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                            className="w-full border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-neutral-950"
                          />
                        </div>
                      )}
                    </div>

                    {isRegister && (
                      <div className="border border-neutral-200 bg-neutral-50 p-4">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={marketingConsent}
                            onChange={(e) => setMarketingConsent(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-neutral-950 cursor-pointer"
                          />
                          <span className="text-xs text-neutral-700 leading-relaxed">
                            <span className="font-semibold text-neutral-950 block mb-0.5">
                              Optional Marketing Updates
                            </span>
                            I would like to receive new product launches, seasonal uniform
                            catalogues, and promotional offers from CHOUDHARY &amp; SONS by email.
                            This is completely optional and you can unsubscribe at any time.
                          </span>
                        </label>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading || googleLoading}
                      className="w-full py-3.5 bg-neutral-950 text-white text-xs uppercase tracking-[0.2em] font-medium hover:bg-neutral-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                    >
                      <span>
                        {loading
                          ? isRegister
                            ? 'Creating Account...'
                            : 'Signing In...'
                          : isRegister
                            ? 'Create Customer Account'
                            : 'Sign In'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>

                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-neutral-200" />
                    </div>
                    <div className="relative flex justify-center text-[10px] uppercase tracking-[0.2em]">
                      <span className="bg-white px-3 text-neutral-400">Or continue with</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading || googleLoading}
                    className="w-full py-3 border border-neutral-300 bg-white text-neutral-900 text-xs uppercase tracking-[0.18em] font-medium hover:border-neutral-950 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
                  >
                    <span>
                      {googleLoading
                        ? 'Connecting to Google...'
                        : isRegister
                          ? 'Sign Up with Google'
                          : 'Sign In with Google'}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
