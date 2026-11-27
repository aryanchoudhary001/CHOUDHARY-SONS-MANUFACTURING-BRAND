import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { upsertCustomerProfileInFirestore } from '../lib/firestoreService';
import { BrandSettings, PageRoute } from '../types';
import { BrandLogo } from '../components/BrandLogo';

interface CustomerAuthPagesProps {
  mode: 'login' | 'register';
  brandSettings: BrandSettings;
  onNavigate: (route: PageRoute) => void;
  onAuthSuccess: () => void;
}

type AuthMethod = 'phone' | 'email';

// Disabled while Firebase project remains on Starter tier (Phone Auth requires Blaze billing).
const PHONE_OTP_AUTH_ENABLED = false;

declare global {
  interface Window {
    csRecaptchaVerifier?: RecaptchaVerifier | null;
  }
}

function getFriendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Incorrect email or password. Please verify your credentials and try again.';
  }
  if (code === 'auth/user-not-found') {
    return 'No customer account was found for this email address.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Mobile OTP (Firebase Phone Auth) is not yet enabled in Firebase Console. Please enable Phone Sign-In in Firebase Authentication, or sign in with Email or Google below.';
  }
  if (code === 'auth/billing-not-enabled') {
    return 'Live SMS OTP requires upgrading the Firebase project to the Blaze plan in Firebase Console (or configuring Firebase test phone numbers). You can sign in immediately using Email or Google.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Please enter a valid mobile number (10 digits for India +91).';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Invalid 6-digit OTP code. Please check the SMS and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'This OTP has expired. Please request a fresh verification code.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many OTP attempts from this device. Please wait a few minutes or sign in using Email or Google.';
  }
  if (code === 'auth/captcha-check-failed') {
    return 'Security verification failed. Please refresh and try requesting the OTP again.';
  }
  return err instanceof Error ? err.message : 'Authentication could not be completed. Please try again.';
}

export const CustomerAuthPages: React.FC<CustomerAuthPagesProps> = ({
  mode,
  brandSettings,
  onNavigate,
  onAuthSuccess,
}) => {
  const isRegister = mode === 'register';
  const [authMethod, setAuthMethod] = useState<AuthMethod>(
    PHONE_OTP_AUTH_ENABLED && !isRegister ? 'phone' : 'email'
  );

  // Email / Password state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  // Genuine Firebase Phone OTP state
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpStep, setOtpStep] = useState<'enter-phone' | 'enter-otp'>('enter-phone');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const recaptchaContainerRef = useRef<HTMLDivElement>(null);

  // Shared status
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setError('');
    setInfo('');
    setResetMode(false);
    if (mode === 'register') {
      setAuthMethod('email');
    }
  }, [mode]);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendTimer]);

  // Clean up invisible RecaptchaVerifier on unmount
  useEffect(() => {
    return () => {
      if (window.csRecaptchaVerifier) {
        try {
          window.csRecaptchaVerifier.clear();
        } catch {
          // Ignore cleanup errors
        }
        window.csRecaptchaVerifier = null;
      }
    };
  }, []);

  const getOrCreateRecaptcha = (): RecaptchaVerifier => {
    if (window.csRecaptchaVerifier) {
      try {
        window.csRecaptchaVerifier.clear();
      } catch {
        // Ignore stale verifier clear error
      }
      window.csRecaptchaVerifier = null;
    }
    const container = recaptchaContainerRef.current;
    if (!container) {
      throw new Error('Verification container not ready. Please try again.');
    }
    const verifier = new RecaptchaVerifier(auth, container, {
      size: 'invisible',
    });
    window.csRecaptchaVerifier = verifier;
    return verifier;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const digitsOnly = mobileNumber.replace(/\D/g, '');
    if (countryCode === '+91' && digitsOnly.length !== 10) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      setError('Please enter a valid mobile number.');
      return;
    }

    const fullE164 = `${countryCode}${digitsOnly}`;
    setBusy(true);
    try {
      const verifier = getOrCreateRecaptcha();
      const confirmation = await signInWithPhoneNumber(auth, fullE164, verifier);
      setConfirmationResult(confirmation);
      setOtpStep('enter-otp');
      setOtpCode('');
      setResendTimer(30);
      setInfo(`A 6-digit verification code has been sent to ${fullE164}.`);
    } catch (err) {
      setError(getFriendlyAuthError(err));
      if (window.csRecaptchaVerifier) {
        try {
          window.csRecaptchaVerifier.clear();
        } catch {
          // Ignore
        }
        window.csRecaptchaVerifier = null;
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit OTP sent to your mobile number.');
      return;
    }
    if (!confirmationResult) {
      setError('OTP session expired. Please request a new code.');
      setOtpStep('enter-phone');
      return;
    }
    setBusy(true);
    try {
      const cred = await confirmationResult.confirm(cleanOtp);
      const user = cred.user;
      await upsertCustomerProfileInFirestore({
        uid: user.uid,
        name: user.displayName || 'Customer',
        email: user.email || '',
        phone: user.phoneNumber || `${countryCode}${mobileNumber.replace(/\D/g, '')}`,
        marketingConsent: false,
      });
      onAuthSuccess();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (resetMode) {
        if (!email.trim()) {
          setError('Please enter your account email address.');
          return;
        }
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('Password reset link sent to your email. Please check your inbox.');
        return;
      }

      if (isRegister) {
        if (!fullName.trim()) {
          setError('Please enter your full name.');
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await upsertCustomerProfileInFirestore({
          uid: cred.user.uid,
          name: fullName.trim(),
          email: cred.user.email || email.trim(),
          phone: phone.trim(),
          marketingConsent,
          signupSource: 'account-registration',
        });
        onAuthSuccess();
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await upsertCustomerProfileInFirestore({
          uid: cred.user.uid,
          name: cred.user.displayName || cred.user.email?.split('@')[0] || 'Customer',
          email: cred.user.email || email.trim(),
          phone: cred.user.phoneNumber || '',
        });
        onAuthSuccess();
      }
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await upsertCustomerProfileInFirestore({
        uid: cred.user.uid,
        name: cred.user.displayName || cred.user.email?.split('@')[0] || 'Customer',
        email: cred.user.email || '',
        phone: cred.user.phoneNumber || '',
        marketingConsent: isRegister ? marketingConsent : undefined,
      });
      onAuthSuccess();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT DARK EDITORIAL BRAND PANEL (Desktop Split Screen) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#0A0A0A] text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden border-r border-white/10">
        <div className="absolute inset-0 bg-atelier-grid-dark opacity-70 pointer-events-none" />

        <div className="relative z-10">
          <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="light" size="md" />
          <p className="mt-4 text-[11px] font-mono uppercase tracking-[0.22em] text-neutral-400">
            Client &amp; Institutional Portal
          </p>
        </div>

        <div className="relative z-10 max-w-lg space-y-6 my-auto">
          <h1 className="font-display text-4xl xl:text-5xl font-semibold tracking-[-0.03em] leading-[1.06] text-balance">
            Uniforms That Define Your Identity.
          </h1>
          <p className="text-sm xl:text-base text-neutral-400 leading-relaxed">
            Sign in to track your bulk quotation enquiries, review formal factory quotes, manage saved uniform kits, and place repeat orders effortlessly.
          </p>

          <ul className="pt-4 border-t border-white/15 space-y-3 text-xs text-neutral-300">
            {[
              'Real-time status on your corporate enquiries and formal quotations',
              'Saved delivery addresses and wishlisted garment styles',
              'Secure Firebase authentication with strict account privacy',
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-white shrink-0 mt-0.5 stroke-[1.6]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
          <span>CHOUDHARY &amp; SONS</span>
          <span>Direct Manufacturing</span>
        </div>
      </div>

      {/* RIGHT CRISP AUTHENTICATION FORM PANEL */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center px-5 py-12 sm:px-10 sm:py-16 bg-white">
        <div className="w-full max-w-[440px]">
          {/* Mobile Brand Mark */}
          <div className="lg:hidden mb-8">
            <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="sm" />
          </div>

          <div className="mb-7">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              {resetMode
                ? 'Account Recovery'
                : isRegister
                  ? 'New Customer Account'
                  : 'Customer Sign In'}
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-black">
              {resetMode
                ? 'Reset your password'
                : isRegister
                  ? 'Create your account'
                  : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-neutral-500">
              {resetMode
                ? 'Enter your registered email to receive a secure password reset link.'
                : isRegister
                  ? 'Register once to manage orders, saved uniform styles, and institutional enquiries.'
                  : PHONE_OTP_AUTH_ENABLED
                    ? 'Verify with your mobile number (OTP), email & password, or Google account.'
                    : 'Sign in with your email & password or continue with your Google account.'}
            </p>
          </div>

          {/* Auth Method Switcher (Mobile OTP vs Email & Password) */}
          {PHONE_OTP_AUTH_ENABLED && !resetMode && mode === 'login' && (
            <div className="grid grid-cols-2 border border-[#E5E5E5] p-1 mb-6 bg-[#FAFAFA]">
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('phone');
                  setError('');
                  setInfo('');
                }}
                className={`py-2.5 px-3 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  authMethod === 'phone'
                    ? 'bg-black text-white'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile OTP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('email');
                  setError('');
                  setInfo('');
                }}
                className={`py-2.5 px-3 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  authMethod === 'email'
                    ? 'bg-black text-white'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email &amp; Password</span>
              </button>
            </div>
          )}

          {/* Feedback Banners */}
          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 border border-black bg-[#FAFAFA] text-xs text-black leading-relaxed"
            >
              {error}
            </div>
          )}
          {info && (
            <div
              role="status"
              className="mb-5 p-3.5 border border-[#DCDCDC] bg-[#F8F8F8] text-xs text-black leading-relaxed"
            >
              {info}
            </div>
          )}

          {/* Invisible reCAPTCHA mount node for genuine Firebase Phone Auth */}
          {PHONE_OTP_AUTH_ENABLED && <div ref={recaptchaContainerRef} id="cs-phone-recaptcha" />}

          {/* METHOD 1: GENUINE FIREBASE MOBILE OTP */}
          {PHONE_OTP_AUTH_ENABLED && !resetMode && mode === 'login' && authMethod === 'phone' ? (
            otpStep === 'enter-phone' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Mobile Number
                  </label>
                  <div className="flex border border-[#D4D4D4] focus-within:border-black bg-white">
                    <select
                      aria-label="Country code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="px-3 py-3 text-sm font-mono bg-[#FAFAFA] border-r border-[#E5E5E5] text-black focus:outline-none cursor-pointer"
                    >
                      <option value="+91">+91 (IN)</option>
                      <option value="+971">+971 (AE)</option>
                      <option value="+44">+44 (UK)</option>
                      <option value="+1">+1 (US)</option>
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      required
                      maxLength={15}
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value.replace(/[^\d\s-]/g, ''))}
                      placeholder={countryCode === '+91' ? '98765 43210' : 'Mobile number'}
                      className="flex-1 px-3.5 py-3 text-sm font-mono tracking-wide text-black placeholder:text-neutral-400 focus:outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-neutral-500">
                    Secured via Firebase Phone Authentication. Standard carrier SMS rates may apply.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{busy ? 'Sending OTP…' : 'Send Verification Code'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="flex items-center justify-between text-xs text-neutral-600 pb-1">
                  <span className="font-mono">
                    {countryCode} {mobileNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('enter-phone');
                      setOtpCode('');
                      setError('');
                      setInfo('');
                    }}
                    className="inline-flex items-center gap-1 text-black underline underline-offset-4 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Change number</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Enter 6-Digit OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="• • • • • •"
                    className="w-full px-4 py-3.5 text-center text-lg font-mono tracking-[0.45em] border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || otpCode.length < 6}
                  className="w-full py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{busy ? 'Verifying…' : 'Verify & Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="text-center pt-1">
                  {resendTimer > 0 ? (
                    <p className="text-xs font-mono text-neutral-500 tabular-nums">
                      Resend OTP in {resendTimer}s
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(e) => void handleSendOtp(e)}
                      className="text-xs text-black underline underline-offset-4 cursor-pointer disabled:opacity-50"
                    >
                      Resend verification code
                    </button>
                  )}
                </div>
              </form>
            )
          ) : (
            /* METHOD 2: EMAIL & PASSWORD / SIGNUP / PASSWORD RESET */
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {isRegister && !resetMode && (
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-3 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-black mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full px-3.5 py-3 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>

              {isRegister && !resetMode && (
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Mobile Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-3 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
              )}

              {!resetMode && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-black">Password *</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setResetMode(true);
                          setError('');
                          setInfo('');
                        }}
                        className="text-[11px] text-neutral-500 hover:text-black underline underline-offset-4 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-3 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
              )}

              {isRegister && !resetMode && (
                <label className="flex items-start gap-2.5 pt-1 text-xs text-neutral-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="mt-0.5 accent-black"
                  />
                  <span>
                    Optional: Send me seasonal uniform catalogs, bulk institutional offers, and new launch announcements. Unsubscribe anytime with one click.
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.16em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {busy
                    ? 'Please wait…'
                    : resetMode
                      ? 'Send Reset Link'
                      : isRegister
                        ? 'Create Account'
                        : 'Sign In'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {resetMode && (
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false);
                    setError('');
                    setInfo('');
                  }}
                  className="w-full text-center text-xs text-neutral-600 hover:text-black underline underline-offset-4 cursor-pointer"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          )}

          {/* Divider + Google Sign-In */}
          {!resetMode && (
            <>
              <div className="my-6 flex items-center gap-3">
                <div className="flex-1 h-px bg-[#E5E5E5]" />
                <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-400">
                  Or continue with
                </span>
                <div className="flex-1 h-px bg-[#E5E5E5]" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleAuth()}
                className="w-full py-3 border border-[#D4D4D4] hover:border-black bg-white text-black text-xs font-semibold uppercase tracking-[0.14em] transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.44-1.69 4.22-5.27 4.22-3.17 0-5.76-2.63-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 3.98 14.69 3 12.17 3 7.1 3 3 7.1 3 12.18s4.1 9.18 9.17 9.18c5.3 0 8.81-3.72 8.81-8.96 0-.6-.06-1.06-.13-1.3z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          )}

          {/* Switch Login / Signup */}
          <div className="mt-7 pt-5 border-t border-[#EFEFEF] flex items-center justify-between text-xs text-neutral-600">
            <span>
              {isRegister ? 'Already have an account?' : 'New to Choudhary & Sons?'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate(isRegister ? 'login' : 'register')}
              className="font-semibold text-black underline underline-offset-4 cursor-pointer"
            >
              {isRegister ? 'Sign In' : 'Create Account'}
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2 text-[11px] text-neutral-400">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Protected by Firebase Authentication. Passwords are never stored in plain text.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
