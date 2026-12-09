import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  hasUserReportedTarget,
  mapCommunityServiceError,
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  submitContentReport,
} from '../services/communityService';
import type { ContentReportReason, ContentReportTargetType } from '../types';

export interface ReportTargetPayload {
  targetType: ContentReportTargetType;
  targetId: string;
  parentId?: string;
  targetAuthorUid: string;
  targetAuthorName: string;
  targetPreview: string;
}

interface ReportContentModalProps {
  target: ReportTargetPayload | null;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReportContentModal({
  target,
  onClose,
  onSubmitted,
}: ReportContentModalProps) {
  const { user, profile } = useAuth();
  const [reason, setReason] = useState<ContentReportReason>('spam');
  const [details, setDetails] = useState('');
  const [checkingExisting, setCheckingExisting] = useState(false);
  const [alreadyReported, setAlreadyReported] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setReason('spam');
    setDetails('');
    setSubmitted(false);
    setError(null);
    setAlreadyReported(false);

    if (!user?.uid) return;

    let cancelled = false;
    setCheckingExisting(true);
    hasUserReportedTarget({
      targetType: target.targetType,
      targetId: target.targetId,
      uid: user.uid,
    })
      .then((exists) => {
        if (!cancelled) setAlreadyReported(exists);
      })
      .catch(() => {
        if (!cancelled) setAlreadyReported(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingExisting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target, user?.uid]);

  if (!target) return null;

  const targetLabel =
    target.targetType === 'post'
      ? 'discussion'
      : target.targetType === 'comment'
        ? 'comment'
        : 'game review';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please sign in to submit a report.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await submitContentReport({
        targetType: target.targetType,
        targetId: target.targetId,
        parentId: target.parentId,
        targetAuthorUid: target.targetAuthorUid,
        targetAuthorName: target.targetAuthorName,
        targetPreview: target.targetPreview,
        user,
        profile,
        reason,
        details,
      });
      setSubmitted(true);
      onSubmitted?.();
    } catch (err) {
      const msg = mapCommunityServiceError(err);
      if (msg.toLowerCase().includes('already reported')) {
        setAlreadyReported(true);
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-300">
              <Flag className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="report-modal-title"
                className="font-display text-base font-bold text-white"
              >
                Report {targetLabel}
              </h2>
              <p className="text-xs text-slate-400">
                Help keep StreamWorld safe and constructive
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#090B10]/80 p-3 text-xs">
          <p className="font-medium text-slate-300">
            Author: {target.targetAuthorName || 'Community Member'}
          </p>
          <p className="mt-1 line-clamp-2 break-words text-slate-400">{target.targetPreview}</p>
        </div>

        {checkingExisting ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Checking report status...</span>
          </div>
        ) : alreadyReported ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                You have already submitted a report for this {targetLabel}. Our moderation
                queue has your report on file.
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px] sm:w-auto"
              >
                Done
              </button>
            </div>
          </div>
        ) : submitted ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Report submitted. Thank you for helping keep the StreamWorld community
                safe.
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px] sm:w-auto"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-200">
                Select a reason
              </legend>
              <div className="space-y-2">
                {REPORT_REASONS.map((option) => (
                  <label
                    key={option.value}
                    className={`flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                      reason === option.value
                        ? 'border-violet-500/60 bg-violet-600/15 text-white'
                        : 'border-white/[0.08] bg-[#090B10]/70 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={option.value}
                      checked={reason === option.value}
                      onChange={() => setReason(option.value)}
                      className="mt-0.5 h-4 w-4 accent-violet-500"
                    />
                    <span>
                      <span className="block font-semibold">{option.label}</span>
                      <span className="block text-[11px] text-slate-400">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="report-details" className="font-semibold text-slate-200">
                  Additional details (optional)
                </label>
                <span className="tabular-nums text-[11px] text-slate-500">
                  {details.length}/{REPORT_DETAILS_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="report-details"
                rows={3}
                maxLength={REPORT_DETAILS_MAX_LENGTH}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Provide brief context for moderators..."
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:text-xs"
              />
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.08] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
