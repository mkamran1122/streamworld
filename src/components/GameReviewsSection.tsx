import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Flag,
  Loader2,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement } from '../contexts/EngagementContext';
import {
  deleteGameReview,
  fetchGameReviewsPage,
  fetchGameReviewSummary,
  fetchMyGameReview,
  fetchUserHelpfulVotes,
  mapCommunityServiceError,
  REVIEW_BODY_MAX_LENGTH,
  REVIEW_TITLE_MAX_LENGTH,
  toggleReviewHelpful,
  upsertGameReview,
} from '../services/communityService';
import type {
  GameCategory,
  GameReviewItem,
  GameReviewSortOption,
  GameReviewSummary,
  PageRoute,
} from '../types';
import { formatPublicDate, formatRelativeTimestamp } from '../utils/format';
import { routeToPath } from '../utils/routes';
import type { ReportTargetPayload } from './ReportContentModal';

const ReportContentModal = lazy(() =>
  import('./ReportContentModal').then((mod) => ({
    default: mod.ReportContentModal,
  }))
);

interface GameReviewsSectionProps {
  game: GameCategory;
  onNavigate: (route: PageRoute) => void;
  onSummaryChange?: (summary: GameReviewSummary) => void;
}

function StarRatingDisplay({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const iconCls = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconCls} ${
            star <= Math.round(rating)
              ? 'fill-amber-400 text-amber-400'
              : 'text-slate-600'
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function formatReviewDate(iso: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return formatRelativeTimestamp(date) || formatPublicDate(date);
}

type ReviewSummaryStatus = 'loading' | 'ready' | 'unavailable';

function dedupeReviews(items: GameReviewItem[]): GameReviewItem[] {
  const seen = new Set<string>();
  const unique: GameReviewItem[] = [];
  for (const item of items) {
    if (seen.has(item.reviewId)) continue;
    seen.add(item.reviewId);
    unique.push(item);
  }
  return unique;
}

export function GameReviewsSection({
  game,
  onNavigate,
  onSummaryChange,
}: GameReviewsSectionProps) {
  const { user, profile } = useAuth();
  const { requireAuthPrompt } = useEngagement();

  const [summary, setSummary] = useState<GameReviewSummary>({
    averageRating: 0,
    totalCount: 0,
  });
  const [summaryStatus, setSummaryStatus] = useState<ReviewSummaryStatus>('loading');
  const [sort, setSort] = useState<GameReviewSortOption>('newest');
  const [reviews, setReviews] = useState<GameReviewItem[]>([]);
  const [myReview, setMyReview] = useState<GameReviewItem | null>(null);
  const [helpfulReviewIds, setHelpfulReviewIds] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const listRequestIdRef = useRef(0);
  const summaryRequestIdRef = useRef(0);
  const myReviewRequestIdRef = useRef(0);
  const onSummaryChangeRef = useRef(onSummaryChange);

  useEffect(() => {
    onSummaryChangeRef.current = onSummaryChange;
  }, [onSummaryChange]);

  // Invalidate any in-flight requests when the component unmounts
  useEffect(() => {
    return () => {
      listRequestIdRef.current += 1;
      summaryRequestIdRef.current += 1;
      myReviewRequestIdRef.current += 1;
    };
  }, []);

  // Composer / editor state
  const [composerOpen, setComposerOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTargetPayload | null>(null);

  const refreshSummary = useCallback(async () => {
    const reqId = (summaryRequestIdRef.current += 1);
    try {
      const nextSummary = await fetchGameReviewSummary(game.slug);
      if (summaryRequestIdRef.current !== reqId) return;
      setSummary(nextSummary);
      setSummaryStatus('ready');
      onSummaryChangeRef.current?.(nextSummary);
    } catch {
      if (summaryRequestIdRef.current !== reqId) return;
      setSummaryStatus('unavailable');
    }
  }, [game.slug]);

  const loadMyReview = useCallback(async () => {
    const reqId = (myReviewRequestIdRef.current += 1);
    if (!user?.uid) {
      setMyReview(null);
      return;
    }
    try {
      const ownReview = await fetchMyGameReview(game.slug, user.uid);
      if (myReviewRequestIdRef.current !== reqId) return;
      setMyReview(ownReview);
    } catch {
      if (myReviewRequestIdRef.current !== reqId) return;
      // Non-fatal: own review lookup failure must not hide public reviews.
    }
  }, [game.slug, user?.uid]);

  const loadReviews = useCallback(
    async (append = false) => {
      const reqId = append
        ? listRequestIdRef.current
        : (listRequestIdRef.current += 1);

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const pageRes = await fetchGameReviewsPage({
          gameSlug: game.slug,
          sort,
          cursor: append ? cursor : null,
          pageSize: 6,
        });

        if (listRequestIdRef.current !== reqId) return;

        setReviews((prev) =>
          append ? dedupeReviews([...prev, ...pageRes.items]) : dedupeReviews(pageRes.items)
        );
        setCursor(pageRes.lastDoc);
        setHasMore(pageRes.hasMore);

        if (user?.uid && pageRes.items.length > 0) {
          try {
            const voted = await fetchUserHelpfulVotes(
              user.uid,
              pageRes.items.map((r) => r.reviewId)
            );
            if (listRequestIdRef.current !== reqId) return;
            setHelpfulReviewIds((prev) => {
              const merged = append ? new Set(prev) : new Set<string>();
              voted.forEach((id) => merged.add(id));
              return merged;
            });
          } catch {
            // Non-fatal: helpful vote lookup failure must not hide loaded reviews.
          }
        } else if (!append) {
          setHelpfulReviewIds(new Set());
        }
      } catch (err) {
        if (listRequestIdRef.current !== reqId) return;
        setError(mapCommunityServiceError(err));
      } finally {
        if (listRequestIdRef.current === reqId) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [cursor, game.slug, sort, user?.uid]
  );

  // Load summary independently when the game changes
  useEffect(() => {
    const emptySummary: GameReviewSummary = { averageRating: 0, totalCount: 0 };
    setSummary(emptySummary);
    setSummaryStatus('loading');
    onSummaryChangeRef.current?.(emptySummary);
    void refreshSummary();
  }, [game.slug, refreshSummary]);

  // Load current user's own review independently
  useEffect(() => {
    setMyReview(null);
    void loadMyReview();
  }, [loadMyReview]);

  // Load public review list independently on game/sort/auth change
  useEffect(() => {
    setComposerOpen(false);
    setReviews([]);
    setCursor(null);
    setHasMore(false);
    setHelpfulReviewIds(new Set());
    void loadReviews(false);
    // Reset cleanly on game/sort/auth change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.slug, sort, user?.uid]);

  const handleOpenComposer = () => {
    if (!user) {
      requireAuthPrompt(`review ${game.name}`);
      return;
    }
    if (myReview && myReview.status !== 'published') {
      setError('Your review for this game was moderated and cannot be edited.');
      return;
    }
    setFormError(null);
    setRating(myReview?.rating ?? 5);
    setTitle(myReview?.title ?? '');
    setBody(myReview?.body ?? '');
    setComposerOpen(true);
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setFormError(null);

    try {
      const saved = await upsertGameReview({
        gameSlug: game.slug,
        gameName: game.name,
        user,
        profile,
        rating,
        title,
        body,
      });
      setMyReview(saved);
      setReviews((prev) => {
        const exists = prev.some((r) => r.reviewId === saved.reviewId);
        if (exists) {
          return prev.map((r) => (r.reviewId === saved.reviewId ? saved : r));
        }
        return [saved, ...prev];
      });
      setComposerOpen(false);
      setNotice(myReview ? 'Your review was updated.' : 'Your review was published.');
      await refreshSummary();
    } catch (err) {
      setFormError(mapCommunityServiceError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOwnReview = async () => {
    if (!user || !myReview) return;
    setDeleting(true);
    try {
      await deleteGameReview({ gameSlug: game.slug, uid: user.uid });
      setReviews((prev) => prev.filter((r) => r.reviewId !== myReview.reviewId));
      setMyReview(null);
      setConfirmDeleteOpen(false);
      setComposerOpen(false);
      setNotice('Your review was deleted.');
      await refreshSummary();
    } catch (err) {
      setError(mapCommunityServiceError(err));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleHelpful = async (review: GameReviewItem) => {
    if (!user) {
      requireAuthPrompt('mark reviews as helpful');
      return;
    }
    if (review.authorUid === user.uid) return;

    const wasHelpful = helpfulReviewIds.has(review.reviewId);
    const delta = wasHelpful ? -1 : 1;

    setHelpfulReviewIds((prev) => {
      const next = new Set(prev);
      if (wasHelpful) next.delete(review.reviewId);
      else next.add(review.reviewId);
      return next;
    });
    setReviews((prev) =>
      prev.map((r) =>
        r.reviewId === review.reviewId
          ? { ...r, helpfulCount: Math.max(0, r.helpfulCount + delta) }
          : r
      )
    );

    try {
      const res = await toggleReviewHelpful({
        reviewId: review.reviewId,
        uid: user.uid,
      });
      setReviews((prev) =>
        prev.map((r) =>
          r.reviewId === review.reviewId
            ? { ...r, helpfulCount: res.helpfulCount }
            : r
        )
      );
    } catch (err) {
      setHelpfulReviewIds((prev) => {
        const rollback = new Set(prev);
        if (wasHelpful) rollback.add(review.reviewId);
        else rollback.delete(review.reviewId);
        return rollback;
      });
      setReviews((prev) =>
        prev.map((r) =>
          r.reviewId === review.reviewId
            ? { ...r, helpfulCount: review.helpfulCount }
            : r
        )
      );
      setError(mapCommunityServiceError(err));
    }
  };

  return (
    <section className="space-y-4 border-t border-white/[0.08] pt-5 sm:space-y-6 sm:pt-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Player Reviews &amp; Ratings
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
            {summaryStatus === 'loading' ? (
              <span>Loading ratings...</span>
            ) : summaryStatus === 'unavailable' ? (
              <span>Rating summary is temporarily unavailable.</span>
            ) : summary.totalCount > 0 ? (
              <>
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <StarRatingDisplay rating={summary.averageRating} />
                  <span className="tabular-nums">{summary.averageRating.toFixed(1)}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Based on {summary.totalCount}{' '}
                  {summary.totalCount === 1 ? 'review' : 'reviews'}
                </span>
              </>
            ) : (
              <span>No player reviews yet for {game.name}.</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#10141F] p-1">
            <button
              type="button"
              onClick={() => setSort('newest')}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-[30px] sm:px-2.5 sm:py-1 ${
                sort === 'newest'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Newest
            </button>
            <button
              type="button"
              onClick={() => setSort('helpful')}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-[30px] sm:px-2.5 sm:py-1 ${
                sort === 'helpful'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Most Helpful
            </button>
          </div>

          {(!myReview || myReview.status === 'published') && (
            <button
              type="button"
              onClick={handleOpenComposer}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[36px] sm:px-3.5"
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              {myReview ? 'Edit Your Review' : 'Write a Review'}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {myReview && myReview.status !== 'published' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          Your review for {game.name} was {myReview.status} by moderation
          {myReview.moderationReason ? `: ${myReview.moderationReason}` : '.'}
        </div>
      )}

      {/* Write / Edit Review Form */}
      {composerOpen && (
        <form
          onSubmit={handleSubmitReview}
          className="space-y-3.5 rounded-xl border border-violet-500/35 bg-[#10141F] p-3.5 sm:space-y-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white">
              {myReview ? `Update your review of ${game.name}` : `Review ${game.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              {formError}
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-slate-200">
              Your Rating
            </span>
            <div className="mt-2 flex flex-wrap items-center gap-1" role="group" aria-label="Select star rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  aria-pressed={rating === value}
                  className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.06] sm:h-9 sm:w-9"
                >
                  <Star
                    className={`h-6 w-6 ${
                      value <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-medium text-slate-300">
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="review-title" className="font-semibold text-slate-200">
                Headline (optional)
              </label>
              <span className="tabular-nums text-[11px] text-slate-500">
                {title.length}/{REVIEW_TITLE_MAX_LENGTH}
              </span>
            </div>
            <input
              id="review-title"
              type="text"
              maxLength={REVIEW_TITLE_MAX_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summarize your experience..."
              className="mt-1.5 h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:h-10"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="review-body" className="font-semibold text-slate-200">
                Review (minimum 10 characters)
              </label>
              <span className="tabular-nums text-[11px] text-slate-500">
                {body.length}/{REVIEW_BODY_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="review-body"
              rows={4}
              required
              minLength={10}
              maxLength={REVIEW_BODY_MAX_LENGTH}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`What do you enjoy or critique about ${game.name}?`}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
            {myReview ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete Review
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">
                One review per player per game
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {myReview ? 'Save Review' : 'Publish Review'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]"
            />
          ))}
        </div>
      ) : reviews.length > 0 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviews.map((review) => {
              const isAuthor = Boolean(user?.uid && review.authorUid === user.uid);
              const markedHelpful = helpfulReviewIds.has(review.reviewId);

              return (
                <article
                  key={review.reviewId}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <StarRatingDisplay rating={review.rating} />
                        {review.title && (
                          <h3 className="mt-2 font-display text-sm font-bold text-white">
                            {review.title}
                          </h3>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatReviewDate(review.createdAtIso)}
                        {review.editedAtIso ? ' (edited)' : ''}
                      </span>
                    </div>

                    <p className="mt-2.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-300">
                      {review.body}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:pt-3">
                    <a
                      href={routeToPath({
                        page: 'publicProfile',
                        username: review.authorUsername,
                      })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({
                          page: 'publicProfile',
                          username: review.authorUsername,
                        });
                      }}
                      className="text-xs font-medium text-violet-300 hover:text-violet-200"
                    >
                      {review.authorDisplayName}{' '}
                      <span className="text-slate-500">@{review.authorUsername}</span>
                    </a>

                    <div className="flex flex-wrap items-center gap-2">
                      {isAuthor ? (
                        <>
                          <button
                            type="button"
                            onClick={handleOpenComposer}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] sm:min-h-[28px] sm:px-2.5 sm:py-1 sm:text-[11px]"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOpen(true)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 sm:min-h-[28px] sm:px-2.5 sm:py-1 sm:text-[11px]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Delete
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleHelpful(review)}
                            aria-pressed={markedHelpful}
                            className={`tabular-nums inline-flex min-h-[36px] items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-[28px] sm:px-2.5 sm:py-1 sm:text-[11px] ${
                              markedHelpful
                                ? 'border-violet-500/50 bg-violet-600/20 text-violet-200'
                                : 'border-white/10 bg-[#090B10] text-slate-300 hover:text-white'
                            }`}
                          >
                            <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                            <span>Helpful ({review.helpfulCount})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) {
                                requireAuthPrompt('report game reviews');
                                return;
                              }
                              setReportTarget({
                                targetType: 'review',
                                targetId: review.reviewId,
                                parentId: review.gameSlug,
                                targetAuthorUid: review.authorUid,
                                targetAuthorName: review.authorDisplayName,
                                targetPreview:
                                  review.title || review.body.slice(0, 120),
                              });
                            }}
                            aria-label="Report review"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:border-rose-500/30 hover:text-rose-200 sm:min-h-[28px] sm:px-2 sm:py-1 sm:text-[11px]"
                          >
                            <Flag className="h-3 w-3" aria-hidden="true" />
                            Report
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => void loadReviews(true)}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#10141F] px-4 py-2 text-xs font-semibold text-white hover:border-violet-500/40 disabled:opacity-50"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Load More Reviews
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-white/[0.06] bg-[#10141F] p-6 text-center">
          <p className="text-sm font-medium text-white">
            Be the first to review {game.name}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Share your star rating and impressions with the StreamWorld community.
          </p>
        </div>
      )}

      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-review-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
            <h2
              id="delete-review-confirm-title"
              className="font-display text-base font-bold text-white"
            >
              Delete your review?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Your star rating and review for {game.name} will be permanently removed.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteOwnReview()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <Suspense fallback={null}>
          <ReportContentModal
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onSubmitted={() => setNotice('Report submitted to StreamWorld moderation.')}
          />
        </Suspense>
      )}
    </section>
  );
}
