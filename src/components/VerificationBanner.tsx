import { CheckCircle2, MailWarning, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { mapAuthErrorMessage } from '../services/authService';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

interface VerificationBannerProps {
  onNavigate: (route: PageRoute) => void;
}

export function VerificationBanner({ onNavigate }: VerificationBannerProps) {
  const {
    user,
    authLoading,
    emailVerified,
    resendVerification,
    refreshVerificationStatus,
  } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (authLoading || !user || emailVerified || dismissed) {
    return null;
  }

  const handleResend = async () => {
    setSending(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await resendVerification();
      setFeedback(`Verification link sent to ${user.email ?? 'your email'}.`);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const verified = await refreshVerificationStatus();
      if (!verified) {
        setFeedback('Not verified yet. Click the link in your inbox, then check again.');
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-500/20 bg-amber-500/[0.08] text-slate-100"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-start gap-2.5 sm:items-center">
          <MailWarning
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-400 sm:mt-0"
            aria-hidden="true"
          />
          <div>
            <span className="font-medium text-amber-200">
              Verify your email address
            </span>{' '}
            <span className="text-slate-300">
              ({user.email ?? 'your account'}) to secure your StreamWorld profile. You can keep browsing streams and games anytime.
            </span>
            {feedback && (
              <span className="ml-2 inline-flex items-center gap-1 text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {feedback}
              </span>
            )}
            {errorMsg && <span className="ml-2 text-rose-300">{errorMsg}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResend}
            disabled={sending}
            className="rounded-md border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25 disabled:opacity-50"
          >
            {sending ? 'Sending...' : 'Resend email'}
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.1] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {refreshing ? 'Checking...' : "I've verified"}
          </button>
          <a
            href={routeToPath({ page: 'account' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'account' });
            }}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-300 underline-offset-2 hover:text-white hover:underline"
          >
            Account
          </a>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss verification notice"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
