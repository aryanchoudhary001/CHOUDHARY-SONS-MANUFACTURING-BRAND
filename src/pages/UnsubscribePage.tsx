import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, MailX, ShieldAlert } from 'lucide-react';
import {
  unsubscribeCustomerByToken,
  unsubscribeSubscriberByToken,
  updateCustomerMarketingPreference,
} from '../lib/firestoreService';
import { PageRoute } from '../types';

interface UnsubscribePageProps {
  firebaseUser: User | null;
  onNavigate: (route: PageRoute) => void;
}

export const UnsubscribePage: React.FC<UnsubscribePageProps> = ({ firebaseUser, onNavigate }) => {
  const params = useMemo(() => {
    const sp = new URLSearchParams(window.location.search);
    return {
      uid: sp.get('uid') || '',
      sub: sp.get('sub') || '',
      token: sp.get('token') || '',
    };
  }, []);

  const hasCustomerTokenLink = Boolean(params.uid && params.token);
  const hasSubscriberTokenLink = Boolean(params.sub && params.token);
  const hasTokenLink = hasCustomerTokenLink || hasSubscriberTokenLink;
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleConfirmUnsubscribe = async () => {
    setStatus('processing');
    setErrorMessage('');
    try {
      if (hasSubscriberTokenLink) {
        await unsubscribeSubscriberByToken(params.sub, params.token);
      } else if (hasCustomerTokenLink) {
        await unsubscribeCustomerByToken(params.uid, params.token);
      } else if (firebaseUser) {
        await updateCustomerMarketingPreference(
          firebaseUser.uid,
          firebaseUser.email || '',
          false,
          'unsubscribe-link' as 'account-preferences'
        );
      } else {
        throw new Error('Missing unsubscribe link parameters.');
      }
      setStatus('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setErrorMessage(
          'This unsubscribe link is either invalid, expired, or your email address has already been unsubscribed.'
        );
      } else {
        setErrorMessage(msg || 'Unable to process your unsubscribe request.');
      }
      setStatus('error');
    }
  };

  return (
    <div className="min-h-[76vh] bg-white border-t border-neutral-200 flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full border border-neutral-200 p-8 sm:p-10 space-y-6">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.26em] text-neutral-500">
            CHOUDHARY &amp; SONS · EMAIL PREFERENCES
          </p>
          <h1 className="text-2xl font-semibold text-neutral-950">
            Unsubscribe from Marketing Emails
          </h1>
        </div>

        {status === 'done' ? (
          <div className="space-y-5">
            <div className="border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900 leading-relaxed space-y-1">
                <p className="font-semibold text-sm">You have been unsubscribed.</p>
                <p>
                  Your marketing email preference has been updated immediately. You will no longer
                  receive promotional campaigns, new product announcements, or festival offers from
                  CHOUDHARY &amp; SONS.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="px-5 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Return to Storefront
              </button>
              <button
                type="button"
                onClick={() => onNavigate('email-preferences')}
                className="px-5 py-3 border border-neutral-300 text-neutral-800 text-xs uppercase tracking-[0.18em] hover:border-neutral-950 cursor-pointer"
              >
                Manage Email Preferences
              </button>
            </div>
          </div>
        ) : hasTokenLink || firebaseUser ? (
          <div className="space-y-5">
            <p className="text-sm text-neutral-600 leading-relaxed">
              Click the button below to immediately opt out of all promotional marketing emails from
              CHOUDHARY &amp; SONS. No login is required.
            </p>

            {status === 'error' && (
              <div className="border border-amber-200 bg-amber-50 p-4 flex items-start gap-2.5 text-xs text-amber-900">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="button"
              disabled={status === 'processing'}
              onClick={handleConfirmUnsubscribe}
              className="w-full py-3.5 bg-neutral-950 text-white text-xs uppercase tracking-[0.2em] font-medium hover:bg-neutral-800 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <MailX className="w-4 h-4" />
              {status === 'processing' ? 'Updating Preferences...' : 'Confirm Unsubscribe'}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="w-full py-2.5 text-xs uppercase tracking-[0.16em] text-neutral-500 hover:text-neutral-950 cursor-pointer"
            >
              Cancel &amp; Keep Receiving Updates
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-neutral-600 leading-relaxed">
              To unsubscribe without signing in, please open the personalised unsubscribe link at
              the bottom of any CHOUDHARY &amp; SONS email, or sign in to update your email
              preferences directly.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-5 py-3 bg-neutral-950 text-white text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Sign In to Manage Preferences
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="px-5 py-3 border border-neutral-300 text-neutral-700 text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Back to Storefront
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
