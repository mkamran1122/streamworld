import { useEffect, useRef, type MouseEvent } from 'react';
import { Bookmark, Heart, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement, useFollowerCount } from '../contexts/EngagementContext';
import type {
  CreatorFollowTarget,
  GameCategory,
  WatchlistEntryInput,
} from '../types';

export function FavoriteGameButton({
  game,
  variant = 'icon',
}: {
  game: GameCategory;
  variant?: 'icon' | 'labeled';
}) {
  const { isFavoriteGame, toggleFavoriteGame } = useEngagement();
  const favorited = isFavoriteGame(game.slug);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleFavoriteGame(game);
  };

  if (variant === 'labeled') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={favorited}
        aria-label={
          favorited
            ? `Remove ${game.name} from favorites`
            : `Add ${game.name} to favorites`
        }
        className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-xs font-semibold transition-colors sm:min-h-[36px] ${
          favorited
            ? 'border-rose-500/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
            : 'border-white/15 bg-[#090B10] text-slate-200 hover:border-violet-500/40 hover:text-white'
        }`}
      >
        <Heart
          className={`h-3.5 w-3.5 ${favorited ? 'fill-current text-rose-400' : ''}`}
          aria-hidden="true"
        />
        <span>{favorited ? 'Favorited' : 'Add to Favorites'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={favorited}
      aria-label={
        favorited
          ? `Remove ${game.name} from favorites`
          : `Add ${game.name} to favorites`
      }
      title={favorited ? 'Remove from Favorites' : 'Add to Favorites'}
      className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:h-8 sm:w-8 ${
        favorited
          ? 'border-rose-500/50 bg-rose-600/80 text-white hover:bg-rose-600'
          : 'border-white/15 bg-black/65 text-slate-200 hover:border-white/30 hover:bg-black/85 hover:text-white'
      }`}
    >
      <Heart
        className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${favorited ? 'fill-current' : ''}`}
        aria-hidden="true"
      />
    </button>
  );
}

export function WatchlistButton({
  item,
  variant = 'icon',
}: {
  item: WatchlistEntryInput;
  variant?: 'icon' | 'labeled';
}) {
  const { isInWatchlist, toggleWatchlist } = useEngagement();
  const saved = isInWatchlist(item.videoId);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleWatchlist(item);
  };

  if (variant === 'labeled') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={
          saved
            ? `Remove ${item.title} from watchlist`
            : `Save ${item.title} to watchlist`
        }
        className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-xs font-semibold transition-colors sm:min-h-[40px] ${
          saved
            ? 'border-violet-500/50 bg-violet-600/20 text-violet-200 hover:bg-violet-600/30'
            : 'border-white/15 bg-white/[0.05] text-white hover:border-violet-500/50 hover:bg-violet-600/20'
        }`}
      >
        <Bookmark
          className={`h-3.5 w-3.5 ${saved ? 'fill-current text-violet-300' : ''}`}
          aria-hidden="true"
        />
        <span>{saved ? 'Saved in Watchlist' : 'Save to Watchlist'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={
        saved
          ? `Remove ${item.title} from watchlist`
          : `Save ${item.title} to watchlist`
      }
      title={saved ? 'Remove from Watchlist' : 'Save to Watchlist'}
      className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:h-8 sm:w-8 ${
        saved
          ? 'border-violet-400/60 bg-violet-600/85 text-white hover:bg-violet-600'
          : 'border-white/15 bg-black/65 text-slate-200 hover:border-white/30 hover:bg-black/85 hover:text-white'
      }`}
    >
      <Bookmark
        className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${saved ? 'fill-current' : ''}`}
        aria-hidden="true"
      />
    </button>
  );
}

export function FollowCreatorButton({
  target,
  showFollowerCount = true,
  compact = false,
}: {
  target: CreatorFollowTarget;
  showFollowerCount?: boolean;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const {
    isFollowingCreator,
    toggleFollowCreator,
    loadFollowerCount,
  } = useEngagement();
  const count = useFollowerCount(target.creatorKey);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!showFollowerCount || !target.creatorKey) {
      return;
    }

    if (typeof count === 'number') {
      return;
    }

    const el = buttonRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      void loadFollowerCount(target.creatorKey);
      return;
    }

    let triggered = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (triggered) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            triggered = true;
            void loadFollowerCount(target.creatorKey);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '240px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [count, loadFollowerCount, showFollowerCount, target.creatorKey]);

  const isOwnProfile =
    Boolean(user?.uid) &&
    ((target.creatorType === 'user' && target.targetUid === user?.uid) ||
      target.creatorKey === `user_${user?.uid}`);

  const following = isFollowingCreator(target.creatorKey);

  if (isOwnProfile) {
    return null;
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void toggleFollowCreator(target);
      }}
      aria-pressed={following}
      aria-label={
        following
          ? `Unfollow ${target.creatorName}`
          : `Follow ${target.creatorName}`
      }
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
        compact ? 'min-h-[40px] px-3 text-xs sm:min-h-[32px] sm:px-2.5' : 'min-h-[44px] px-3.5 text-xs sm:min-h-[36px]'
      } ${
        following
          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
          : 'border-violet-500/45 bg-violet-600/20 text-violet-100 hover:bg-violet-600/35'
      }`}
    >
      {following ? (
        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{following ? 'Following' : 'Follow'}</span>
      {showFollowerCount && typeof count === 'number' && (
        <span className="tabular-nums rounded bg-black/30 px-1.5 py-0.5 text-[10px] text-slate-200">
          {count}
        </span>
      )}
    </button>
  );
}
