import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { ArrowLeft, Lock, ShieldAlert, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  auth,
  firebaseProjectInfo,
  googleProvider,
  verifyAdminAccess,
} from '../lib/firebase';
import { BrandSettings } from '../types';

interface AdminLoginPageProps {
  brandSettings: BrandSettings;
  unauthorizedReason?: string | null;
  onLoginSuccess: () => void;
  onReturnStorefront: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  brandSettings,
  unauthorizedReason,
  onLoginSuccess,
  onReturnStorefront,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(unauthorizedReason || null);

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const check = await verifyAdminAccess(cred.user);
      if (!check.isAdmin) {
        await signOut(auth);
        setErrorMsg(
          check.reason ||
            'Access denied. This account does not have administrator permissions.'
        );
        return;
      }
      onLoginSuccess();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          `Email/Password sign-in is not enabled yet in Firebase Console (${firebaseProjectInfo.projectId} → Authentication → Sign-in method). Use Google Sign-In below or enable Email/Password in Firebase Console.`
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('Invalid administrator email or password.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many sign-in attempts. Please wait a few minutes before retrying.');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to complete administrator sign-in.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const check = await verifyAdminAccess(cred.user);
      if (!check.isAdmin) {
        await signOut(auth);
        setErrorMsg(
          check.reason ||
            'Access denied. Only explicitly authorised administrator accounts may enter.'
        );
        return;
      }
      onLoginSuccess();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg(
          err instanceof Error ? err.message : 'Google sign-in failed. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-black flex flex-col justify-between">
      <header className="h-16 bg-white border-b border-[#E5E5E5] px-6 lg:px-10 flex items-center justify-between">
        <button
          type="button"
          onClick={onReturnStorefront}
          className="cursor-pointer"
        >
          <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="sm" />
        </button>
        <button
          type="button"
          onClick={onReturnStorefront}
          className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 hover:text-black cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Storefront</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-black/15 p-8 sm:p-10 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-neutral-500">
            <Lock className="w-3.5 h-3.5 text-black" />
            <span>Owner &amp; Admin Portal · /admin/login</span>
          </div>

          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-black">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
            Protected console for managing Choudhary &amp; Sons products, categories, orders, enquiries, and storefront content. Public registration is disabled.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 p-4 border border-red-200 bg-red-50 text-red-900 text-xs leading-relaxed flex items-start gap-2.5"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={handleEmailPasswordLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-black mb-1.5"
              >
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter authorised admin email"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-black mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loading ? 'Verifying Permissions...' : 'Sign In with Email'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 h-px bg-[#E5E5E5]" />
            <span className="text-[11px] font-mono uppercase text-neutral-400">Or</span>
            <div className="flex-1 h-px bg-[#E5E5E5]" />
          </div>

          {/* Authorised Owner Google Sign-In (pre-configured in Firebase Auth) */}
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full py-3 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F8F8F8] disabled:opacity-50 transition-colors cursor-pointer"
          >
            Continue with Authorised Google Account
          </button>

          <p className="mt-6 pt-5 border-t border-[#EFEFEF] text-[11px] text-neutral-500 leading-relaxed">
            Permissions are enforced server-side by Cloud Firestore Security Rules and verified admin Cloudinary signing. Unauthorised accounts are automatically signed out and denied access.
          </p>
        </div>
      </main>

      <footer className="py-4 px-6 text-center text-[11px] font-mono text-neutral-400">
        CHOUDHARY &amp; SONS · PROTECTED ADMIN ACCESS
      </footer>
    </div>
  );
};
