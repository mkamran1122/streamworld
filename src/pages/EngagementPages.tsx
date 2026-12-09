import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Compass,
  Film,
  Flame,
  Gamepad2,
  Heart,
  Info,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { GameCard } from '../components/DirectoryCards';
import {
  FirestoreErrorState,
  LiveStreamCard,
  LiveStreamCardSkeleton,
} from '../components/LiveStreamCard';
import { VideoCard } from '../components/VideoCard';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement } from '../contexts/EngagementContext';
import type { UseLiveStreamsResult } from '../hooks/useLiveStreams';
import type { UseVideosResult } from '../hooks/useVideos';
import { buildPersonalizedFeed } from '../services/engagementService';
import { discoveryService } from '../services/youtubeService';
import type { GameSlug, PageRoute, UserNotificationItem } from '../types';
import { formatPublicDate, formatRelativeTimestamp } from '../utils/format';
import { doesRecordMatchGame } from '../utils/gameMatch';
import { routeToPath } from '../utils/routes';

interface FeedPageProps {
  liveState: UseLiveStreamsResult;
  videosState: UseVideosResult;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
}

function EngagementAuthRequiredCard({
  title,
  description,
  onNavigate,
}: {
  title: string;
  description: string;
  onNavigate: (route: PageRoute) => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:px-6 sm:py-14">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5 text-center sm:p-8">
        <Sparkles className="mx-auto h-10 w-10 text-violet-400" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold text-white">{title}</h1>
        <p className="mt-2 text-sm text-slate-400">{description}</p>
        <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a
            href={routeToPath({ page: 'login' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'login' });
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:w-auto"
          >
            Sign In
          </a>
          <a
            href={routeToPath({ page: 'signup' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'signup' });
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/[0.08] sm:w-auto"
          >
            Create Account
          </a>
        </div>
      </div>
    </div>
  );
}

export function PersonalizedFeedPage({
  liveState,
  videosState,
  onNavigate,
  onWatch,
}: FeedPageProps) {
  const { user, authLoading } = useAuth();
  const {
    favorites,
    following,
    watchHistory,
    loading: engagementLoading,
    actionError,
    clearFeedback,
  } = useEngagement();

  const allGames = discoveryService.getAllGames();

  const feed = useMemo(
    () =>
      buildPersonalizedFeed({
        allGames,
        favorites,
        following,
        watchHistory,
        liveStreams: liveState.streams,
        videos: videosState.videos,
      }),
    [allGames, favorites, following, liveState.streams, videosState.videos, watchHistory]
  );

  const countByGame = (slug: GameSlug) => {
    const liveMatches = liveState.streams.filter((s) =>
      doesRecordMatchGame(s.gameCategory, s.matchedGameSlug, slug)
    ).length;
    const videoMatches = videosState.videos.filter((v) =>
      doesRecordMatchGame(v.gameCategory, v.matchedGameSlug, slug)
    ).length;
    return liveMatches + videoMatches;
  };

  if (authLoading || (user && engagementLoading)) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-8 w-56 animate-pulse rounded bg-white/10" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <LiveStreamCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <EngagementAuthRequiredCard
        title="Sign in for your personalized feed"
        description="Follow creators, save favorite games, and build your personal StreamWorld discovery feed across devices."
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3.5 py-4 sm:space-y-12 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3.5 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-400 sm:h-5 sm:w-5" aria-hidden="true" />
            <h1 className="sw-page-title">For You Feed</h1>
          </div>
          <p className="sw-page-subtitle max-w-2xl">
            Tailored recommendations from your favorite games, followed creators, and
            watch history—with popular live picks as backup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
          <span className="tabular-nums inline-flex min-h-[32px] items-center rounded-lg border border-white/10 bg-[#10141F] px-2.5 py-1 text-slate-300 sm:min-h-[36px] sm:px-3 sm:py-1.5">
            <strong className="mr-1 text-white">{favorites.length}</strong> Favorite Games
          </span>
          <span className="tabular-nums inline-flex min-h-[32px] items-center rounded-lg border border-white/10 bg-[#10141F] px-2.5 py-1 text-slate-300 sm:min-h-[36px] sm:px-3 sm:py-1.5">
            <strong className="mr-1 text-white">{following.length}</strong> Following
          </span>
          <a
            href={routeToPath({ page: 'profile' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'profile' });
            }}
            className="inline-flex min-h-[32px] items-center rounded-lg border border-violet-500/35 bg-violet-600/15 px-2.5 py-1 font-semibold text-violet-200 transition-colors hover:bg-violet-600/25 sm:min-h-[36px] sm:px-3 sm:py-1.5"
          >
            Manage Library
          </a>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:p-4"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={clearFeedback}
            className="text-xs font-semibold text-rose-200 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {!feed.hasPersonalizedSignals && (
        <div className="rounded-xl border border-violet-500/25 bg-violet-950/20 p-3.5 sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-white sm:text-base">
                Personalize your StreamWorld feed
              </h2>
              <p className="mt-1 line-clamp-2 text-xs text-slate-300 sm:line-clamp-none sm:text-sm">
                Favorite a few games or follow creators to unlock customized live alerts and
                recommendations. Showing trending public streams and videos below for now.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:shrink-0">
              <a
                href={routeToPath({ page: 'games' })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'games' });
                }}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[36px] sm:px-3.5 sm:py-2"
              >
                Browse 40 Games
              </a>
              <a
                href={routeToPath({ page: 'creators' })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'creators' });
                }}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:min-h-[36px] sm:px-3.5 sm:py-2"
              >
                Find Creators
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Section 1: Live From Creators You Follow */}
      <section aria-labelledby="feed-followed-live">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5 sm:gap-3 sm:pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <Radio className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <h2 id="feed-followed-live" className="truncate font-display text-base font-bold text-white sm:text-xl">
              Live From Creators You Follow
            </h2>
          </div>
          <a
            href={routeToPath({ page: 'creators' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'creators' });
            }}
            className="inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap text-xs font-medium text-violet-300 hover:text-violet-200 sm:min-h-[36px]"
          >
            Manage Creators
          </a>
        </div>

        <div className="mt-3.5 sm:mt-5">
          {liveState.loading ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <LiveStreamCardSkeleton key={idx} />
              ))}
            </div>
          ) : liveState.error ? (
            <FirestoreErrorState
              message={liveState.error}
              onRetry={() => void liveState.refresh()}
            />
          ) : feed.liveFromFollowed.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {feed.liveFromFollowed.map((stream) => (
                <LiveStreamCard
                  key={stream.id}
                  stream={stream}
                  onWatch={onWatch}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.07] bg-[#10141F] p-4 text-xs text-slate-400 sm:p-6 sm:text-sm">
              {following.length === 0
                ? 'You are not following any creators yet. Follow creators on watch pages or the Creators directory to track their live streams here.'
                : 'None of the creators you follow are broadcasting live right now.'}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Recommended for You */}
      <section aria-labelledby="feed-recommended">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5 sm:gap-3 sm:pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <Flame className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <h2 id="feed-recommended" className="truncate font-display text-base font-bold text-white sm:text-xl">
              Recommended for You
            </h2>
          </div>
          <a
            href={routeToPath({ page: 'videos' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'videos' });
            }}
            className="inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap text-xs font-medium text-violet-300 hover:text-violet-200 sm:min-h-[36px]"
          >
            Explore All Videos
          </a>
        </div>

        <div className="mt-3.5 sm:mt-5">
          {videosState.loading && feed.recommendedVideos.length === 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <LiveStreamCardSkeleton key={idx} />
              ))}
            </div>
          ) : feed.recommendedVideos.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {feed.recommendedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onWatch={onWatch}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-white/[0.07] bg-[#10141F] p-4 text-xs text-slate-400 sm:p-6 sm:text-sm">
              No videos available right now.
            </p>
          )}
        </div>
      </section>

      {/* Section 3: Your Favorite Games */}
      <section aria-labelledby="feed-favorite-games">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5 sm:gap-3 sm:pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <Heart className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <h2 id="feed-favorite-games" className="truncate font-display text-base font-bold text-white sm:text-xl">
              Your Favorite Games
            </h2>
          </div>
          <a
            href={routeToPath({ page: 'games' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'games' });
            }}
            className="inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap text-xs font-medium text-violet-300 hover:text-violet-200 sm:min-h-[36px]"
          >
            Browse All 40 Games
          </a>
        </div>

        <div className="mt-3.5 sm:mt-5">
          {feed.favoriteGameEntities.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {feed.favoriteGameEntities.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  streamCount={countByGame(game.slug)}
                  onSelect={(selected) =>
                    onNavigate({ page: 'game', slug: selected.slug })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#10141F] p-4 sm:flex-row sm:items-center sm:p-6">
              <p className="text-xs text-slate-400 sm:text-sm">
                Favorite games from the Games Directory to jump straight into their hubs and
                boost their videos in your feed.
              </p>
              <a
                href={routeToPath({ page: 'games' })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'games' });
                }}
                className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px] sm:w-auto"
              >
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                Pick Favorite Games
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Section 4: Recently Added Videos */}
      <section aria-labelledby="feed-recent-videos">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5 sm:gap-3 sm:pb-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <h2 id="feed-recent-videos" className="font-display text-base font-bold text-white sm:text-xl">
              Recently Added Videos
            </h2>
          </div>
        </div>

        <div className="mt-3.5 sm:mt-5">
          {feed.recentlyAddedVideos.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {feed.recentlyAddedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onWatch={onWatch}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-white/[0.07] bg-[#10141F] p-4 text-xs text-slate-400 sm:p-6 sm:text-sm">
              New gaming videos and completed stream replays will appear here as they are
              published.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

interface NotificationsPageProps {
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
}

function PreferenceToggleRow({
  id,
  label,
  description,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex min-h-[54px] items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#090B10]/80 p-3 sm:min-h-[60px] sm:gap-4 sm:p-4">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block cursor-pointer text-xs font-semibold text-white">
          {label}
        </label>
        <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
          checked
            ? 'border-violet-400/50 bg-violet-600'
            : 'border-white/15 bg-slate-800'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function NotificationsPage({
  onNavigate,
  onWatch,
}: NotificationsPageProps) {
  const { user, authLoading } = useAuth();
  const {
    notifications,
    unreadCount,
    preferences,
    loading,
    actionError,
    actionNotice,
    clearFeedback,
    markNotificationAsRead,
    markAllRead,
    removeNotification,
    updatePreferences,
  } = useEngagement();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (authLoading || (user && loading)) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:px-6 sm:py-10">
        <div className="h-9 w-48 animate-pulse rounded bg-white/10" />
        <div className="h-44 animate-pulse rounded-xl bg-[#10141F]" />
      </div>
    );
  }

  if (!user) {
    return (
      <EngagementAuthRequiredCard
        title="Sign in to view notifications"
        description="Track in-app alerts when creators you follow go live or publish new gaming videos."
        onNavigate={onNavigate}
      />
    );
  }

  const visibleNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const handleOpenNotification = (n: UserNotificationItem) => {
    if (!n.read) {
      void markNotificationAsRead(n.id, true);
    }
    if (n.videoId) {
      onWatch(n.videoId);
    } else if (n.type === 'account') {
      onNavigate({ page: 'account' });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3.5 sm:flex-row sm:items-end sm:gap-4 sm:pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Bell className="h-4 w-4 text-violet-400 sm:h-5 sm:w-5" aria-hidden="true" />
            <h1 className="sw-page-title">Notifications</h1>
            {unreadCount > 0 && (
              <span className="tabular-nums rounded-md bg-violet-600 px-2 py-0.5 text-[11px] font-semibold text-white sm:text-xs">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="sw-page-subtitle">
            In-app creator live broadcasts, video updates, and account alerts synced via
            Firestore.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void markAllRead()}
          disabled={unreadCount === 0}
          className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-white/15 bg-white/[0.04] px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto sm:px-3.5"
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Mark All as Read
        </button>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-blue-500/20 bg-blue-950/20 p-3 text-[11px] leading-snug text-slate-300 sm:gap-2.5 sm:p-4 sm:text-xs sm:leading-relaxed">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400 sm:h-4 sm:w-4" aria-hidden="true" />
        <span>
          StreamWorld generates these alerts in-app when you open the platform using live
          Firestore stream and video records. Background browser push and automated email
          alerts are not active.
        </span>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:p-3.5"
        >
          <span>{actionError}</span>
          <button type="button" onClick={clearFeedback} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 sm:p-3.5"
        >
          <span>{actionNotice}</span>
          <button type="button" onClick={clearFeedback} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`inline-flex min-h-[36px] items-center rounded-lg border px-3 py-1 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-3.5 sm:py-1.5 ${
            filter === 'all'
              ? 'border-violet-500/60 bg-violet-600/20 text-white'
              : 'border-white/10 bg-[#10141F] text-slate-300 hover:text-white'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`inline-flex min-h-[36px] items-center rounded-lg border px-3 py-1 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-3.5 sm:py-1.5 ${
            filter === 'unread'
              ? 'border-violet-500/60 bg-violet-600/20 text-white'
              : 'border-white/10 bg-[#10141F] text-slate-300 hover:text-white'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {visibleNotifications.length > 0 ? (
        <div className="space-y-2.5 sm:space-y-3">
          {visibleNotifications.map((item) => {
            const Icon =
              item.type === 'creator_live'
                ? Radio
                : item.type === 'creator_video'
                  ? Film
                  : ShieldAlert;
            const iconColor =
              item.type === 'creator_live'
                ? 'text-rose-400 bg-rose-500/15'
                : item.type === 'creator_video'
                  ? 'text-blue-400 bg-blue-500/15'
                  : 'text-amber-400 bg-amber-500/15';

            return (
              <article
                key={item.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:gap-4 sm:p-4 ${
                  item.read
                    ? 'border-white/[0.06] bg-[#10141F]/70'
                    : 'border-violet-500/35 bg-[#121828]'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 ${iconColor}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.read && (
                        <span
                          aria-label="Unread"
                          className="h-2 w-2 rounded-full bg-violet-400"
                        />
                      )}
                      <h2 className="font-display text-sm font-semibold text-white">
                        {item.title}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300 sm:mt-1">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 sm:mt-1.5">
                      {item.createdAtIso
                        ? formatRelativeTimestamp(new Date(item.createdAtIso)) ||
                          formatPublicDate(new Date(item.createdAtIso))
                        : 'Just now'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {(item.videoId || item.type === 'account') && (
                    <button
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className="inline-flex min-h-[36px] items-center rounded-lg bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[32px]"
                    >
                      {item.videoId ? 'Watch' : 'Open Account'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void markNotificationAsRead(item.id, !item.read)}
                    aria-label={item.read ? 'Mark as unread' : 'Mark as read'}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] sm:min-h-[32px]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.read ? 'Mark Unread' : 'Mark Read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeNotification(item.id)}
                    aria-label="Delete notification"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 sm:h-8 sm:w-8"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 text-center sm:p-10">
          <BellOff className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
          <p className="mt-2.5 font-display text-sm font-semibold text-white sm:mt-3 sm:text-base">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Follow gaming creators to see in-app alerts when their livestreams or new
            videos appear.
          </p>
          <a
            href={routeToPath({ page: 'creators' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'creators' });
            }}
            className="mt-3.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:mt-4 sm:min-h-[38px]"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Discover Creators
          </a>
        </div>
      )}

      {/* Notification Preferences */}
      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-6">
        <h2 className="font-display text-base font-bold text-white sm:text-lg">
          Notification Preferences
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Control which in-app alerts StreamWorld saves to your notification center.
        </p>

        <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
          <PreferenceToggleRow
            id="pref-creator-live"
            label="Followed creator live broadcasts"
            description="Show an in-app alert when a creator you follow is live on StreamWorld."
            checked={preferences.notifyCreatorLive}
            onToggle={() =>
              void updatePreferences({
                notifyCreatorLive: !preferences.notifyCreatorLive,
              })
            }
          />
          <PreferenceToggleRow
            id="pref-creator-video"
            label="New content from followed creators"
            description="Show an in-app alert when recent videos from followed creators are published."
            checked={preferences.notifyCreatorVideo}
            onToggle={() =>
              void updatePreferences({
                notifyCreatorVideo: !preferences.notifyCreatorVideo,
              })
            }
          />
          <PreferenceToggleRow
            id="pref-account-alerts"
            label="Account & verification reminders"
            description="Receive important in-app reminders such as email verification status."
            checked={preferences.notifyAccount}
            onToggle={() =>
              void updatePreferences({
                notifyAccount: !preferences.notifyAccount,
              })
            }
          />
        </div>
      </section>
    </div>
  );
}
