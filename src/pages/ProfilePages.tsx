import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  EyeOff,
  Gamepad2,
  Globe2,
  Heart,
  History,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  MailWarning,
  MessageSquare,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { ArtworkMedia } from '../components/ArtworkMedia';
import { GameCard } from '../components/DirectoryCards';
import { FollowCreatorButton } from '../components/EngagementButtons';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement, useFollowerCount } from '../contexts/EngagementContext';
import {
  mapAuthErrorMessage,
  requestPasswordReset,
  saveProfileChanges,
} from '../services/authService';
import { fetchCreatorCommunityPosts } from '../services/communityService';
import {
  fetchFollowingCreators,
  sanitizeFollowingChannelUrl,
} from '../services/engagementService';
import {
  getPublicProfileByUsername,
  isUsernameAvailable,
  validateBio,
  validateDisplayName,
  validatePhotoUrl,
  validateUsername,
} from '../services/userProfileService';
import { discoveryService } from '../services/youtubeService';
import type {
  CommunityPostItem,
  FollowedCreatorItem,
  GameCategory,
  PageRoute,
  PublicUserProfile,
} from '../types';
import { buildCreatorTargetFromPublicProfile } from '../utils/creatorIdentity';
import { formatPublicDate, formatRelativeTimestamp } from '../utils/format';
import { routeToPath } from '../utils/routes';
import { GLOBAL_COUNTRY_OPTIONS } from './AuthPages';

interface ProfilePageProps {
  onNavigate: (route: PageRoute) => void;
}

interface PublicProfilePageProps extends ProfilePageProps {
  username: string;
}

function AvatarCircle({
  photoURL,
  displayName,
  size = 'lg',
}: {
  photoURL?: string;
  displayName: string;
  size?: 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'SW';

  const dimensions =
    size === 'lg'
      ? 'h-14 w-14 text-lg sm:h-20 sm:w-20 sm:text-2xl'
      : 'h-10 w-10 text-sm sm:h-12 sm:w-12 sm:text-base';

  const pixelDim = size === 'lg' ? 80 : 48;

  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={`${displayName} avatar`}
        width={pixelDim}
        height={pixelDim}
        loading="lazy"
        decoding="async"
        onError={() => setImgError(true)}
        className={`${dimensions} shrink-0 rounded-xl border border-white/15 bg-[#090B10] object-cover`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dimensions} flex shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-gradient-to-br from-violet-600/30 to-blue-600/30 font-display font-bold text-white`}
    >
      {initials}
    </div>
  );
}

function SignInRequiredCard({
  title,
  onNavigate,
}: {
  title: string;
  onNavigate: (route: PageRoute) => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-3.5 py-6 sm:px-6 sm:py-14">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-center sm:p-8">
        <UserIcon className="mx-auto h-8 w-8 text-violet-400 sm:h-10 sm:w-10" aria-hidden="true" />
        <h1 className="mt-3 font-display text-xl font-bold text-white sm:mt-4 sm:text-2xl">{title}</h1>
        <p className="mt-1.5 text-xs text-slate-400 sm:mt-2 sm:text-sm">
          Sign in or create a StreamWorld account to view and manage your gamer profile.
        </p>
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

function formatJoinedDate(date: Date | null): string {
  if (!date) return 'Member';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

type ProfileLibraryTab = 'favorites' | 'watchlist' | 'following' | 'history' | 'privacy';

export function MyProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, authLoading, profileLoading, emailVerified } = useAuth();
  const {
    favorites,
    watchlist,
    watchHistory,
    following,
    myFollowerCount,
    preferences,
    loading: engagementLoading,
    actionError,
    actionNotice,
    clearFeedback,
    toggleWatchlist,
    toggleFollowCreator,
    removeHistoryItem,
    clearAllWatchHistory,
    updatePreferences,
  } = useEngagement();

  const [activeTab, setActiveTab] = useState<ProfileLibraryTab>('favorites');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  if (authLoading || (user && profileLoading && !profile)) {
    return (
      <div className="mx-auto max-w-5xl px-3.5 py-4 sm:px-6 sm:py-12 lg:px-8">
        <div className="h-44 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] sm:h-52" />
      </div>
    );
  }

  if (!user) {
    return <SignInRequiredCard title="Sign in to view your profile" onNavigate={onNavigate} />;
  }

  const displayName = profile?.displayName || user.displayName || 'StreamWorld Gamer';
  const username = profile?.username || '';
  const photoURL = profile?.photoURL || user.photoURL || '';
  const country = profile?.country || '';
  const bio = profile?.bio || '';

  const tabs: Array<{ id: ProfileLibraryTab; label: string; count?: number }> = [
    { id: 'favorites', label: 'Favorite Games', count: favorites.length },
    { id: 'watchlist', label: 'Saved Videos', count: watchlist.length },
    { id: 'following', label: 'Following', count: following.length },
    { id: 'history', label: 'Recently Watched', count: watchHistory.length },
    { id: 'privacy', label: 'Privacy' },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-12 lg:px-8">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-8">
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="flex min-w-0 flex-row items-center gap-3 sm:gap-4">
            <AvatarCircle photoURL={photoURL} displayName={displayName} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <h1 className="truncate font-display text-xl font-bold text-white sm:text-3xl">
                  {displayName}
                </h1>
                {emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300 sm:px-2 sm:text-xs">
                    <MailCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300 sm:px-2 sm:text-xs">
                    <MailWarning className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    Unverified
                  </span>
                )}
              </div>

              {username && (
                <p className="mt-0.5 text-xs font-medium text-violet-300 sm:mt-1 sm:text-sm">@{username}</p>
              )}

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 sm:mt-2.5 sm:gap-4 sm:text-xs">
                {country && (
                  <span className="inline-flex items-center gap-1">
                    <Globe2 className="h-3 w-3 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    {country}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Joined {formatJoinedDate(profile?.createdAt ?? null)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <a
              href={routeToPath({ page: 'feed' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'feed' });
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-600/15 px-2.5 py-1.5 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-600/25 sm:px-3.5 sm:py-2"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              For You Feed
            </a>
            <a
              href={routeToPath({ page: 'editProfile' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'editProfile' });
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:px-4 sm:py-2"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Profile
            </a>
            <a
              href={routeToPath({ page: 'account' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'account' });
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.08] sm:px-4 sm:py-2"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Account
            </a>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="mt-3.5 grid grid-cols-4 gap-1.5 border-t border-white/[0.08] pt-3.5 sm:mt-6 sm:gap-3 sm:pt-5">
          <div className="rounded-lg border border-white/[0.06] bg-[#090B10]/70 px-2 py-2 sm:px-3.5 sm:py-2.5">
            <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">Followers</p>
            <p className="tabular-nums mt-0.5 font-display text-sm font-bold text-white sm:text-lg">
              {myFollowerCount}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#090B10]/70 px-2 py-2 sm:px-3.5 sm:py-2.5">
            <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">Following</p>
            <p className="tabular-nums mt-0.5 font-display text-sm font-bold text-white sm:text-lg">
              {following.length}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#090B10]/70 px-2 py-2 sm:px-3.5 sm:py-2.5">
            <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">
              <span className="sm:hidden">Favorites</span>
              <span className="hidden sm:inline">Favorite Games</span>
            </p>
            <p className="tabular-nums mt-0.5 font-display text-sm font-bold text-white sm:text-lg">
              {favorites.length}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#090B10]/70 px-2 py-2 sm:px-3.5 sm:py-2.5">
            <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">
              <span className="sm:hidden">Saved</span>
              <span className="hidden sm:inline">Saved Videos</span>
            </p>
            <p className="tabular-nums mt-0.5 font-display text-sm font-bold text-white sm:text-lg">
              {watchlist.length}
            </p>
          </div>
        </div>

        <div className="mt-3.5 border-t border-white/[0.08] pt-3.5 sm:mt-6 sm:pt-6">
          <h2 className="font-display text-xs font-semibold text-white sm:text-sm">About</h2>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300 sm:mt-2 sm:line-clamp-none sm:text-sm">
            {bio ||
              'No gamer bio added yet. Add a bio to share your favorite genres and playstyle.'}
          </p>
        </div>

        {username && (
          <div className="mt-3 border-t border-white/[0.08] pt-3 text-[11px] text-slate-400 sm:mt-6 sm:pt-5 sm:text-xs">
            Public profile:{' '}
            <a
              href={routeToPath({ page: 'publicProfile', username })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'publicProfile', username });
              }}
              className="break-all font-medium text-violet-400 hover:text-violet-300"
            >
              /u/{username}
            </a>
          </div>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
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
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <span>{actionNotice}</span>
          <button type="button" onClick={clearFeedback} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Personal Engagement & Library Tabs */}
      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-6">
        <div
          role="tablist"
          aria-label="Gamer library sections"
          className="-mx-3.5 flex gap-1.5 overflow-x-auto no-scrollbar border-b border-white/[0.08] px-3.5 pb-3 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pb-4"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:min-h-[36px] sm:px-3.5 sm:py-2 sm:text-xs ${
                  active
                    ? 'border-violet-500/60 bg-violet-600/20 text-white'
                    : 'border-white/10 bg-[#090B10]/70 text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span className="tabular-nums rounded bg-black/35 px-1.5 py-0.5 text-[10px] text-slate-300">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 sm:mt-6">
          {engagementLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-32 animate-pulse rounded-xl bg-white/5 sm:h-36" />
              ))}
            </div>
          ) : activeTab === 'favorites' ? (
            favorites.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {favorites.map((fav) => {
                  const catalogGame = discoveryService.getGameBySlug(fav.gameSlug);
                  if (catalogGame) {
                    return (
                      <GameCard
                        key={fav.itemId}
                        game={catalogGame}
                        streamCount={0}
                        onSelect={(selected) =>
                          onNavigate({ page: 'game', slug: selected.slug })
                        }
                      />
                    );
                  }
                  return (
                    <a
                      key={fav.itemId}
                      href={routeToPath({ page: 'game', slug: fav.gameSlug })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'game', slug: fav.gameSlug });
                      }}
                      className="rounded-xl border border-white/[0.08] bg-[#090B10] p-4 hover:border-violet-500/40"
                    >
                      <p className="font-display text-sm font-semibold text-white">
                        {fav.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{fav.genre}</p>
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-[#090B10]/60 p-8 text-center">
                <Heart className="mx-auto h-7 w-7 text-slate-500" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-semibold text-white">
                  No favorite games yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Save games you follow from the Games Directory to access them quickly
                  and personalize your feed.
                </p>
                <a
                  href={routeToPath({ page: 'games' })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'games' });
                  }}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px]"
                >
                  <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Browse Games
                </a>
              </div>
            )
          ) : activeTab === 'watchlist' ? (
            watchlist.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {watchlist.map((item) => (
                  <article
                    key={item.videoId}
                    className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#090B10]"
                  >
                    <a
                      href={routeToPath({ page: 'watch', id: item.videoId })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'watch', id: item.videoId });
                      }}
                      className="relative aspect-video w-full overflow-hidden"
                    >
                      <ArtworkMedia
                        src={item.thumbnailUrl || undefined}
                        youtubeVideoId={item.videoId}
                        alt={item.title}
                        title={item.gameCategory}
                        subtitle={item.channelTitle}
                        className="h-full w-full"
                      />
                      <span
                        className={`absolute top-2.5 left-2.5 rounded px-2 py-0.5 text-[10px] font-semibold text-white ${
                          item.contentType === 'live' ? 'bg-rose-600' : 'bg-slate-900/90'
                        }`}
                      >
                        {item.contentType === 'live' ? 'LIVE' : 'VIDEO'}
                      </span>
                    </a>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-xs font-medium text-violet-300">
                          {item.gameCategory}
                        </p>
                        <h3 className="mt-1 line-clamp-2 font-display text-sm font-semibold text-white">
                          <a
                            href={routeToPath({ page: 'watch', id: item.videoId })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({ page: 'watch', id: item.videoId });
                            }}
                            className="hover:text-violet-300"
                          >
                            {item.title}
                          </a>
                        </h3>
                        <p className="mt-1 truncate text-xs text-slate-400">
                          {item.channelTitle}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                        <a
                          href={routeToPath({ page: 'watch', id: item.videoId })}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate({ page: 'watch', id: item.videoId });
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[32px]"
                        >
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                          Watch
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void toggleWatchlist({
                              videoId: item.videoId,
                              title: item.title,
                              channelTitle: item.channelTitle,
                              gameCategory: item.gameCategory,
                              thumbnailUrl: item.thumbnailUrl,
                              videoUrl: item.videoUrl,
                              contentType: item.contentType,
                            })
                          }
                          aria-label={`Remove ${item.title} from watchlist`}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-500/30 hover:text-rose-200 sm:min-h-[32px]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-[#090B10]/60 p-6 text-center sm:p-8">
                <Bookmark className="mx-auto h-7 w-7 text-slate-500" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-semibold text-white">
                  Your watchlist is empty
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Use the Save button on any livestream or video card to build your watch
                  later queue.
                </p>
                <div className="mt-4 flex flex-col justify-center gap-2.5 sm:flex-row sm:flex-wrap">
                  <a
                    href={routeToPath({ page: 'videos' })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'videos' });
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px]"
                  >
                    Browse Videos
                  </a>
                  <a
                    href={routeToPath({ page: 'live' })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'live' });
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px]"
                  >
                    Browse Live
                  </a>
                </div>
              </div>
            )
          ) : activeTab === 'following' ? (
            following.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {following.map((creator) => {
                  const playerHandle =
                    creator.creatorType === 'user'
                      ? creator.handle.replace(/^@/, '')
                      : '';
                  const safeChannelUrl = sanitizeFollowingChannelUrl(
                    creator.channelUrl
                  );
                  return (
                    <article
                      key={creator.creatorKey}
                      className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#090B10] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#151B2A] font-display text-xs font-bold text-white"
                            style={{ boxShadow: `0 0 14px ${creator.accentHex}26` }}
                          >
                            {creator.creatorName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate font-display text-sm font-semibold text-white">
                              {creator.creatorName}
                            </h3>
                            <p className="truncate text-xs text-slate-400">
                              {creator.handle || creator.primaryGame}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase text-slate-300">
                          {creator.creatorType}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                        {playerHandle ? (
                          <a
                            href={routeToPath({
                              page: 'publicProfile',
                              username: playerHandle,
                            })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({
                                page: 'publicProfile',
                                username: playerHandle,
                              });
                            }}
                            className="inline-flex min-h-[36px] items-center text-xs font-medium text-violet-300 hover:text-violet-200"
                          >
                            View Profile
                          </a>
                        ) : safeChannelUrl ? (
                          <a
                            href={safeChannelUrl}
                            target="_blank"
                            rel="nofollow noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-300 hover:text-white"
                          >
                            Channel
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {creator.primaryGame}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => void toggleFollowCreator(creator)}
                          className="inline-flex min-h-[38px] items-center rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-500/30 hover:text-rose-200 sm:min-h-[32px]"
                        >
                          Unfollow
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-[#090B10]/60 p-6 text-center sm:p-8">
                <Users className="mx-auto h-7 w-7 text-slate-500" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-semibold text-white">
                  You are not following any creators yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Follow creators from the Creators Directory, watch pages, or public
                  player profiles.
                </p>
                <a
                  href={routeToPath({ page: 'creators' })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'creators' });
                  }}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px]"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Explore Creators
                </a>
              </div>
            )
          ) : activeTab === 'history' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Lock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Watch history is strictly private to your account.
                </p>
                {watchHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 sm:min-h-[32px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear Watch History
                  </button>
                )}
              </div>

              {watchHistory.length > 0 ? (
                <div className="space-y-2.5">
                  {watchHistory.map((item) => (
                    <article
                      key={item.videoId}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090B10] p-3 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <a
                          href={routeToPath({ page: 'watch', id: item.videoId })}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate({ page: 'watch', id: item.videoId });
                          }}
                          className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg sm:w-28"
                        >
                          <ArtworkMedia
                            src={item.thumbnailUrl || undefined}
                            youtubeVideoId={item.videoId}
                            alt={item.title}
                            title={item.gameCategory}
                            className="h-full w-full"
                          />
                        </a>
                        <div className="min-w-0">
                          <h3 className="line-clamp-1 font-display text-sm font-semibold text-white">
                            <a
                              href={routeToPath({ page: 'watch', id: item.videoId })}
                              onClick={(e) => {
                                e.preventDefault();
                                onNavigate({ page: 'watch', id: item.videoId });
                              }}
                              className="hover:text-violet-300"
                            >
                              {item.title}
                            </a>
                          </h3>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {item.channelTitle} · {item.gameCategory}
                          </p>
                          <p className="tabular-nums mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {item.watchedAtIso
                                ? formatRelativeTimestamp(new Date(item.watchedAtIso)) ||
                                  formatPublicDate(new Date(item.watchedAtIso))
                                : 'Recently'}
                            </span>
                            {item.viewCount > 1 && (
                              <span>· Watched {item.viewCount} times</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        <a
                          href={routeToPath({ page: 'watch', id: item.videoId })}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate({ page: 'watch', id: item.videoId });
                          }}
                          className="inline-flex min-h-[38px] items-center rounded-lg bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[32px]"
                        >
                          Watch Again
                        </a>
                        <button
                          type="button"
                          onClick={() => void removeHistoryItem(item.videoId)}
                          aria-label={`Remove ${item.title} from watch history`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 hover:border-rose-500/30 hover:text-rose-200 sm:h-8 sm:w-8"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/[0.06] bg-[#090B10]/60 p-8 text-center">
                  <History className="mx-auto h-7 w-7 text-slate-500" aria-hidden="true" />
                  <p className="mt-3 font-display text-base font-semibold text-white">
                    No watch history recorded yet
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Videos and livestreams you watch while signed in will appear here.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex min-h-[60px] items-center justify-between gap-4 rounded-lg border border-white/[0.06] bg-[#090B10]/80 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white">
                    Show Favorite Games on public profile
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Allow visitors on /u/{username || 'username'} to see your favorite
                    games.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Show Favorite Games on public profile"
                  aria-checked={preferences.showFavoriteGamesPublic}
                  onClick={() =>
                    void updatePreferences({
                      showFavoriteGamesPublic: !preferences.showFavoriteGamesPublic,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                    preferences.showFavoriteGamesPublic
                      ? 'border-violet-400/50 bg-violet-600'
                      : 'border-white/15 bg-slate-800'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      preferences.showFavoriteGamesPublic
                        ? 'translate-x-6'
                        : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex min-h-[60px] items-center justify-between gap-4 rounded-lg border border-white/[0.06] bg-[#090B10]/80 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white">
                    Show Following list on public profile
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Allow visitors on /u/{username || 'username'} to see creators you
                    follow.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Show Following list on public profile"
                  aria-checked={preferences.showFollowingPublic}
                  onClick={() =>
                    void updatePreferences({
                      showFollowingPublic: !preferences.showFollowingPublic,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                    preferences.showFollowingPublic
                      ? 'border-violet-400/50 bg-violet-600'
                      : 'border-white/15 bg-slate-800'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      preferences.showFollowingPublic ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#090B10]/60 p-4 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <EyeOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Email address, watchlist, watch history, and notifications are always
                  private.
                </span>
                <a
                  href={routeToPath({ page: 'notifications' })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'notifications' });
                  }}
                  className="inline-flex min-h-[36px] items-center font-semibold text-violet-300 hover:text-violet-200"
                >
                  Notification Preferences →
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-white/10 bg-[#10141F] p-5 shadow-2xl sm:p-6">
            <h2 id="clear-history-title" className="font-display text-base font-bold text-white">
              Clear watch history?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              This will permanently delete all {watchHistory.length} saved items from
              your private StreamWorld watch history.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearOpen(false);
                  void clearAllWatchHistory();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 sm:min-h-[38px] sm:w-auto"
              >
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PublicProfilePage({ username, onNavigate }: PublicProfilePageProps) {
  const { loadFollowerCount } = useEngagement();
  const [publicProfile, setPublicProfile] = useState<PublicUserProfile | null>(null);
  const rawFollowerCount = useFollowerCount(
    publicProfile ? `user_${publicProfile.uid}` : ''
  );
  const followerCount = rawFollowerCount ?? 0;
  const [publicFollowing, setPublicFollowing] = useState<FollowedCreatorItem[]>([]);
  const [creatorPosts, setCreatorPosts] = useState<CommunityPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setPublicFollowing([]);
    setCreatorPosts([]);

    getPublicProfileByUsername(username)
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setNotFound(true);
          setPublicProfile(null);
        } else {
          setPublicProfile(res);
          void loadFollowerCount(`user_${res.uid}`);
          fetchCreatorCommunityPosts(res.uid, 6)
            .then((posts) => {
              if (!cancelled) setCreatorPosts(posts);
            })
            .catch(() => {
              if (!cancelled) setCreatorPosts([]);
            });
          if (res.showFollowingPublic) {
            fetchFollowingCreators(res.uid, 30)
              .then((items) => {
                if (!cancelled) setPublicFollowing(items);
              })
              .catch(() => {
                if (!cancelled) setPublicFollowing([]);
              });
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadFollowerCount, username]);

  if (loading) {
    return (
      <>
        <SeoHead
          route={{ page: 'publicProfile', username }}
          context={{ publicProfile: { loading: true } }}
        />
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-52 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
        </div>
      </>
    );
  }

  if (notFound || !publicProfile) {
    return (
      <>
        <SeoHead
          route={{ page: 'publicProfile', username }}
          context={{
            publicProfile: { loading: false, notFound: true, profile: null },
          }}
        />
        <div className="mx-auto max-w-lg px-4 py-10 sm:px-6 sm:py-14">
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5 text-center sm:p-8">
            <h1 className="font-display text-2xl font-bold text-white">
              Player not found
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              No StreamWorld profile exists for @{username}.
            </p>
            <a
              href={routeToPath({ page: 'home' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'home' });
              }}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[40px]"
            >
              Back to Home
            </a>
          </div>
        </div>
      </>
    );
  }

  const creatorTarget = buildCreatorTargetFromPublicProfile(publicProfile);
  const publicFavoriteGames = publicProfile.showFavoriteGamesPublic
    ? publicProfile.favoriteGames
        .map((slug) => discoveryService.getGameBySlug(slug))
        .filter((g): g is GameCategory => Boolean(g))
    : [];

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-12 lg:px-8">
      <SeoHead
        route={{ page: 'publicProfile', username }}
        context={{
          publicProfile: {
            loading: false,
            notFound: false,
            profile: publicProfile,
            followerCount: rawFollowerCount,
          },
        }}
      />
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-8">
        <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex min-w-0 flex-row items-center gap-3 sm:gap-5">
            <AvatarCircle
              photoURL={publicProfile.photoURL}
              displayName={publicProfile.displayName}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-xl font-bold text-white sm:text-3xl">
                {publicProfile.displayName}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-violet-300 sm:mt-1 sm:text-sm">
                @{publicProfile.username}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 sm:mt-2.5 sm:gap-4 sm:text-xs">
                <span className="tabular-nums inline-flex items-center gap-1 font-medium text-slate-200 sm:gap-1.5">
                  <Users className="h-3 w-3 text-violet-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  {followerCount} {followerCount === 1 ? 'Follower' : 'Followers'}
                </span>
                {publicProfile.country && (
                  <span className="inline-flex items-center gap-1 sm:gap-1.5">
                    <Globe2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    {publicProfile.country}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 sm:gap-1.5">
                  <Calendar className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Joined {formatJoinedDate(publicProfile.createdAt)}
                </span>
              </div>
            </div>
          </div>

          <FollowCreatorButton target={creatorTarget} />
        </div>

        <div className="mt-3.5 border-t border-white/[0.08] pt-3.5 sm:mt-6 sm:pt-6">
          <h2 className="font-display text-xs font-semibold text-white sm:text-sm">About</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:mt-2 sm:text-sm">
            {publicProfile.bio || 'This StreamWorld player has not written a bio yet.'}
          </p>
        </div>
      </div>

      {/* Public Favorite Games (only if user enables public visibility) */}
      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-6">
        <div className="flex items-center gap-2">
          <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-white">Favorite Games</h2>
        </div>

        {!publicProfile.showFavoriteGamesPublic ? (
          <p className="mt-3 text-xs text-slate-400">
            This player keeps their favorite games private.
          </p>
        ) : publicFavoriteGames.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {publicFavoriteGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                streamCount={0}
                onSelect={(selected) =>
                  onNavigate({ page: 'game', slug: selected.slug })
                }
              />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-400">No favorite games shared yet.</p>
        )}
      </section>

      {/* Public Following (only if user enables public visibility) */}
      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-6">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-400" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-white">Following</h2>
        </div>

        {!publicProfile.showFollowingPublic ? (
          <p className="mt-3 text-xs text-slate-400">
            This player keeps their following list private.
          </p>
        ) : publicFollowing.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {publicFollowing.map((creator) => {
              const targetUsername =
                creator.creatorType === 'user'
                  ? creator.handle.replace(/^@/, '')
                  : '';
              const safeChannelUrl = sanitizeFollowingChannelUrl(
                creator.channelUrl
              );
              return (
                <div
                  key={creator.creatorKey}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#090B10]/80 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-white">
                      {creator.creatorName}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {creator.handle || creator.primaryGame}
                    </p>
                  </div>
                  {targetUsername ? (
                    <a
                      href={routeToPath({
                        page: 'publicProfile',
                        username: targetUsername,
                      })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({
                          page: 'publicProfile',
                          username: targetUsername,
                        });
                      }}
                      className="inline-flex min-h-[36px] shrink-0 items-center text-xs font-medium text-violet-300 hover:text-violet-200"
                    >
                      Profile
                    </a>
                  ) : safeChannelUrl ? (
                    <a
                      href={safeChannelUrl}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="inline-flex min-h-[36px] shrink-0 items-center text-xs font-medium text-slate-300 hover:text-white"
                    >
                      Channel
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-400">Not following any creators yet.</p>
        )}
      </section>

      {/* Public Community Discussions */}
      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-violet-400" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-white">
              Community Discussions
            </h2>
          </div>

          <a
            href={`/community?author=${encodeURIComponent(publicProfile.uid)}&authorName=${encodeURIComponent(publicProfile.displayName)}`}
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(
                null,
                '',
                `/community?author=${encodeURIComponent(publicProfile.uid)}&authorName=${encodeURIComponent(publicProfile.displayName)}`
              );
              onNavigate({ page: 'community' });
            }}
            className="inline-flex min-h-[36px] items-center text-xs font-medium text-violet-300 hover:text-violet-200"
          >
            View in Community →
          </a>
        </div>

        {creatorPosts.length > 0 ? (
          <div className="mt-4 space-y-3">
            {creatorPosts.map((post) => (
              <a
                key={post.postId}
                href={routeToPath({ page: 'communityPost', postId: post.postId })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'communityPost', postId: post.postId });
                }}
                className="block rounded-lg border border-white/[0.06] bg-[#090B10]/80 p-3.5 transition-colors hover:border-violet-500/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-white">
                    {post.title}
                  </p>
                  <span className="text-[11px] text-slate-400">
                    {post.category}
                    {post.gameName ? ` · ${post.gameName}` : ''}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-400">{post.body}</p>
                <p className="tabular-nums mt-2 text-[11px] text-slate-500">
                  {post.likeCount} likes · {post.commentCount} comments
                </p>
              </a>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-400">
            No community discussions published yet.
          </p>
        )}
      </section>
    </div>
  );
}

export function EditProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, authLoading, profileLoading, setProfileData } = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [usernameFeedback, setUsernameFeedback] = useState<{
    available?: boolean;
    message?: string;
  }>({});
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setDisplayName(profile.displayName);
      setBio(profile.bio);
      setCountry(profile.country);
      setPhotoURL(profile.photoURL);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    const trimmed = username.trim();
    if (!trimmed || trimmed.toLowerCase() === profile.usernameLower) {
      setUsernameFeedback({});
      return;
    }

    const syntaxErr = validateUsername(trimmed);
    if (syntaxErr) {
      setUsernameFeedback({ available: false, message: syntaxErr });
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await isUsernameAvailable(trimmed);
        if (!cancelled) {
          setUsernameFeedback({
            available: res.available,
            message: res.available ? 'Username is available.' : res.error,
          });
        }
      } catch {
        if (!cancelled) setUsernameFeedback({});
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [profile, username]);

  if (authLoading || (user && profileLoading && !profile)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
      </div>
    );
  }

  if (!user) {
    return <SignInRequiredCard title="Sign in to edit your profile" onNavigate={onNavigate} />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(null);

    const validationError =
      validateUsername(username) ??
      validateDisplayName(displayName) ??
      validateBio(bio) ??
      validatePhotoUrl(photoURL);

    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSaving(true);
    try {
      const updated = await saveProfileChanges({
        username,
        displayName,
        bio,
        country,
        photoURL,
      });
      setProfileData(updated);
      setSavedNotice('Your StreamWorld profile has been updated.');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-12">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5 sm:pb-5">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl">Edit Profile</h1>
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-400 sm:mt-1 sm:line-clamp-none">
              Update your public gamer identity. Account email and UID are protected.
            </p>
          </div>
          <a
            href={routeToPath({ page: 'profile' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'profile' });
            }}
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:px-3.5 sm:py-2"
          >
            View Profile
          </a>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-5"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 sm:mt-5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4 sm:mt-6 sm:space-y-5">
          <div className="flex flex-row items-center gap-3 sm:gap-4">
            <AvatarCircle
              photoURL={photoURL}
              displayName={displayName || username || 'SW'}
              size="md"
            />
            <div className="w-full min-w-0 flex-1">
              <label
                htmlFor="edit-photo-url"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Profile Picture URL (HTTPS)
              </label>
              <input
                id="edit-photo-url"
                type="url"
                maxLength={500}
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none sm:h-11 sm:px-3.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-username"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Username
              </label>
              <input
                id="edit-username"
                type="text"
                maxLength={20}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
              <p className="mt-1 min-h-[16px] text-xs">
                {checkingUsername ? (
                  <span className="text-slate-400">Checking username...</span>
                ) : usernameFeedback.message ? (
                  <span
                    className={
                      usernameFeedback.available ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    {usernameFeedback.message}
                  </span>
                ) : (
                  <span className="text-slate-500">3–20 letters, numbers, underscores.</span>
                )}
              </p>
            </div>

            <div>
              <label
                htmlFor="edit-display-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Display Name
              </label>
              <input
                id="edit-display-name"
                type="text"
                maxLength={50}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-country"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Country
            </label>
            <select
              id="edit-country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 transition-colors focus:border-violet-500 focus:outline-none"
            >
              <option value="">Not specified</option>
              {GLOBAL_COUNTRY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="edit-bio"
                className="block text-xs font-medium text-slate-300"
              >
                Bio
              </label>
              <span className="text-xs text-slate-500">{bio.length}/300</span>
            </div>
            <textarea
              id="edit-bio"
              rows={4}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell the community about the games and genres you watch..."
              className="w-full rounded-lg border border-white/10 bg-[#090B10] p-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-white/[0.06] bg-[#090B10]/70 p-4 sm:grid-cols-2">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Account Email (Read-only)
              </span>
              <span className="mt-1 block truncate text-xs text-slate-300">
                {profile?.email || user.email || '—'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Account UID (Read-only)
              </span>
              <span className="mt-1 block truncate font-mono text-xs text-slate-400">
                {user.uid}
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'profile' })}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50 sm:w-auto"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Saving changes...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AccountPage({ onNavigate }: ProfilePageProps) {
  const {
    user,
    profile,
    authLoading,
    emailVerified,
    resendVerification,
    refreshVerificationStatus,
    signOut,
  } = useAuth();
  const [sendingVerification, setSendingVerification] = useState(false);
  const [refreshingVerification, setRefreshingVerification] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
      </div>
    );
  }

  if (!user) {
    return <SignInRequiredCard title="Sign in to manage your account" onNavigate={onNavigate} />;
  }

  const providers = (user.providerData ?? []).map((p) =>
    p.providerId === 'google.com' ? 'Google Sign-In' : 'Email & Password'
  );

  const handleResend = async () => {
    setSendingVerification(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      await resendVerification();
      setStatusMessage(`Verification email sent to ${user.email ?? 'your inbox'}.`);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshingVerification(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const verified = await refreshVerificationStatus();
      setStatusMessage(
        verified
          ? 'Your email address is now verified.'
          : 'Still pending verification. Click the verification link in your email first.'
      );
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setRefreshingVerification(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user.email) return;
    setSendingReset(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      await requestPasswordReset(user.email);
      setStatusMessage(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onNavigate({ page: 'home' });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-12">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5 sm:pb-5">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl">My Account</h1>
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-400 sm:mt-1 sm:line-clamp-none">
              Manage email verification, sign-in methods, and session security.
            </p>
          </div>
          <a
            href={routeToPath({ page: 'editProfile' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'editProfile' });
            }}
            className="inline-flex min-h-[36px] shrink-0 items-center rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:px-3.5 sm:py-2"
          >
            Edit Profile
          </a>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-5"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 sm:mt-5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-5">
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">Email Verification Status</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="break-all text-sm font-medium text-white">
                  {profile?.email || user.email}
                </span>
                {emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                    <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                    <MailWarning className="h-3.5 w-3.5" aria-hidden="true" />
                    Not verified
                  </span>
                )}
              </div>
            </div>

            {!emailVerified && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={sendingVerification}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50 sm:min-h-[36px]"
                >
                  {sendingVerification ? 'Sending...' : 'Resend Verification'}
                </button>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshingVerification}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[36px]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingVerification ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Refresh Status
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-400">Username</p>
              <p className="mt-1 text-sm font-medium text-white">
                @{profile?.username || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Sign-In Providers</p>
              <p className="mt-1 text-sm font-medium text-white">
                {providers.length > 0 ? providers.join(', ') : 'Firebase Auth'}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center sm:justify-between">
            {user.email ? (
              <button
                type="button"
                onClick={handleSendPasswordReset}
                disabled={sendingReset}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
              >
                {sendingReset ? 'Sending reset link...' : 'Send Password Reset Email'}
              </button>
            ) : (
              <span className="hidden sm:inline" />
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 sm:min-h-[38px] sm:w-auto"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
