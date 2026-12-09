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
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3.5 py-2 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-2.5 sm:px-6 sm:py-2.5 lg:px-8">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <MailWarning
              className="h-4 w-4 shrink-0 text-amber-400"
              aria-hidden="true"
            />
            <div className="min-w-0 break-words leading-snug sm:leading-relaxed">
              <span className="font-medium text-amber-200">
                Verify your email
              </span>{' '}
              <span className="text-slate-300">
                ({user.email ?? 'your account'})
                <span className="hidden sm:inline">
                  {' '}to secure your StreamWorld profile. You can keep browsing streams and games anytime.
                </span>
              </span>
              {feedback && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-emerald-300 sm:mt-0 sm:ml-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {feedback}
                </span>
              )}
              {errorMsg && <span className="mt-0.5 block text-rose-300 sm:mt-0 sm:ml-2 sm:inline">{errorMsg}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss verification notice"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white sm:hidden"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleResend}
            disabled={sending}
            className="inline-flex min-h-[34px] items-center rounded-md border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25 disabled:opacity-50 sm:min-h-[30px]"
          >
            {sending ? 'Sending...' : 'Resend email'}
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.1] disabled:opacity-50 sm:min-h-[30px]"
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
            className="inline-flex min-h-[34px] items-center rounded-md px-2 py-1 text-xs font-medium text-slate-300 underline-offset-2 hover:text-white hover:underline sm:min-h-[30px]"
          >
            Account
          </a>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss verification notice"
            className="hidden h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white sm:flex"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
