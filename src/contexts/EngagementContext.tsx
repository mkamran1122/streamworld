import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Lock, X } from 'lucide-react';
import {
  addFavoriteGame,
  addToWatchlist,
  buildDefaultPreferences,
  clearWatchHistory,
  createNotificationIfNew,
  deleteNotification,
  fetchCreatorFollowerCount,
  fetchFavoriteGames,
  fetchFollowingCreators,
  fetchNotifications,
  fetchUserPreferences,
  fetchWatchHistory,
  fetchWatchlist,
  followCreator,
  mapEngagementError,
  markAllNotificationsRead,
  markNotificationRead,
  recordWatchHistory,
  removeFavoriteGame,
  removeFromWatchlist,
  removeWatchHistoryItem,
  saveUserPreferences,
  unfollowCreator,
} from '../services/engagementService';
import type {
  CreatorFollowTarget,
  FavoriteGameItem,
  FollowedCreatorItem,
  GameCategory,
  LiveStreamRecord,
  PageRoute,
  UserNotificationItem,
  UserPreferences,
  VideoRecord,
  WatchHistoryInput,
  WatchHistoryItem,
  WatchlistEntryInput,
  WatchlistItem,
} from '../types';
import { doesRecordMatchFollowedCreator } from '../utils/creatorIdentity';
import { routeToPath } from '../utils/routes';
import { useAuth } from './AuthContext';

export interface EngagementContextValue {
  favorites: FavoriteGameItem[];
  watchlist: WatchlistItem[];
  watchHistory: WatchHistoryItem[];
  following: FollowedCreatorItem[];
  notifications: UserNotificationItem[];
  unreadCount: number;
  preferences: UserPreferences;
  loading: boolean;
  actionError: string | null;
  actionNotice: string | null;
  myFollowerCount: number;
  clearFeedback: () => void;
  isFavoriteGame: (slug: string) => boolean;
  isInWatchlist: (videoId: string) => boolean;
  isFollowingCreator: (creatorKey: string) => boolean;
  toggleFavoriteGame: (game: GameCategory) => Promise<void>;
  toggleWatchlist: (input: WatchlistEntryInput) => Promise<void>;
  toggleFollowCreator: (target: CreatorFollowTarget) => Promise<void>;
  loadFollowerCount: (creatorKey: string) => Promise<number>;
  recordWatch: (input: WatchHistoryInput) => Promise<void>;
  removeHistoryItem: (videoId: string) => Promise<void>;
  clearAllWatchHistory: () => Promise<void>;
  markNotificationAsRead: (notificationId: string, read?: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
  removeNotification: (notificationId: string) => Promise<void>;
  updatePreferences: (
    next: Partial<
      Pick<
        UserPreferences,
        | 'notifyCreatorLive'
        | 'notifyCreatorVideo'
        | 'notifyAccount'
        | 'showFavoriteGamesPublic'
        | 'showFollowingPublic'
      >
    >
  ) => Promise<void>;
  refreshEngagement: () => Promise<void>;
  requireAuthPrompt: (actionLabel: string) => void;
}

const EngagementContext = createContext<EngagementContextValue | null>(null);

const FOLLOWER_COUNT_CACHE_TTL_MS = 120_000;
const followerCountFetchedAt = new Map<string, number>();
const inFlightFollowerCountRequests = new Map<string, Promise<number>>();
const followerCountValues = new Map<string, number>();
const followerCountListeners = new Set<() => void>();

function notifyFollowerCountListeners(): void {
  for (const listener of followerCountListeners) {
    listener();
  }
}

function getFollowerCountSnapshot(creatorKey: string): number | undefined {
  if (!creatorKey) return undefined;
  return followerCountValues.get(creatorKey);
}

function setFollowerCountValue(creatorKey: string, count: number): void {
  if (!creatorKey) return;
  const normalized = Math.max(0, count);
  const existing = followerCountValues.get(creatorKey);
  followerCountValues.set(creatorKey, normalized);
  if (existing !== normalized) {
    notifyFollowerCountListeners();
  }
}

function subscribeFollowerCounts(listener: () => void): () => void {
  followerCountListeners.add(listener);
  return () => {
    followerCountListeners.delete(listener);
  };
}

export function useFollowerCount(creatorKey: string): number | undefined {
  return useSyncExternalStore(
    subscribeFollowerCounts,
    () => getFollowerCountSnapshot(creatorKey),
    () => undefined
  );
}

interface EngagementProviderProps {
  children: ReactNode;
  liveStreams: LiveStreamRecord[];
  videos: VideoRecord[];
  onNavigate: (route: PageRoute) => void;
}

export function EngagementProvider({
  children,
  liveStreams,
  videos,
  onNavigate,
}: EngagementProviderProps) {
  const { user, refreshProfile } = useAuth();
  const uid = user?.uid ?? '';

  const [favorites, setFavorites] = useState<FavoriteGameItem[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);
  const [following, setFollowing] = useState<FollowedCreatorItem[]>([]);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    buildDefaultPreferences('')
  );
  const [myFollowerCount, setMyFollowerCount] = useState<number>(0);

  const [loading, setLoading] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [authPromptLabel, setAuthPromptLabel] = useState<string | null>(null);

  const syncingNotificationsRef = useRef<boolean>(false);
  const hasLoadedUserEngagementRef = useRef<boolean>(false);

  const clearFeedback = useCallback(() => {
    setActionError(null);
    setActionNotice(null);
  }, []);

  const requireAuthPrompt = useCallback((actionLabel: string) => {
    setAuthPromptLabel(actionLabel);
  }, []);

  const loadAllForUser = useCallback(async (targetUid: string) => {
    if (!targetUid) {
      setFavorites([]);
      setWatchlist([]);
      setWatchHistory([]);
      setFollowing([]);
      setNotifications([]);
      setPreferences(buildDefaultPreferences(''));
      setMyFollowerCount(0);
      hasLoadedUserEngagementRef.current = false;
      return;
    }

    setLoading(true);
    try {
      const [favs, saved, history, follows, notifs, prefs, ownFollowers] =
        await Promise.all([
          fetchFavoriteGames(targetUid),
          fetchWatchlist(targetUid),
          fetchWatchHistory(targetUid),
          fetchFollowingCreators(targetUid, 100),
          fetchNotifications(targetUid),
          fetchUserPreferences(targetUid),
          fetchCreatorFollowerCount(`user_${targetUid}`),
        ]);

      setFavorites(favs);
      setWatchlist(saved);
      setWatchHistory(history);
      setFollowing(follows);
      setNotifications(notifs);
      setPreferences(prefs);
      setMyFollowerCount(ownFollowers);
      hasLoadedUserEngagementRef.current = true;
    } catch (err) {
      setActionError(mapEngagementError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllForUser(uid);
  }, [loadAllForUser, uid]);

  // Synchronize in-app notifications from live stream / video / account state without duplicates
  useEffect(() => {
    if (!uid || !user || !hasLoadedUserEngagementRef.current) {
      return;
    }
    if (syncingNotificationsRef.current) {
      return;
    }

    const runSync = async () => {
      syncingNotificationsRef.current = true;
      try {
        const processed = new Set(preferences.processedEventKeys);
        const existingIds = new Set(notifications.map((n) => n.id));
        const pendingCreations: Array<{
          notificationId: string;
          type: 'creator_live' | 'creator_video' | 'account';
          title: string;
          message: string;
          creatorKey: string;
          creatorName: string;
          videoId: string;
        }> = [];

        // 1. Account verification notification
        if (preferences.notifyAccount && !user.emailVerified) {
          const eventKey = 'account_verify_email';
          if (!processed.has(eventKey) && !existingIds.has(eventKey)) {
            pendingCreations.push({
              notificationId: eventKey,
              type: 'account',
              title: 'Verify your StreamWorld email',
              message:
                'Verify your email address from My Account to secure your gamer profile.',
              creatorKey: '',
              creatorName: '',
              videoId: '',
            });
          }
        }

        // 2. Followed creator currently live in Firestore live_streams
        if (preferences.notifyCreatorLive && following.length > 0) {
          let liveAlertsAdded = 0;
          for (const stream of liveStreams) {
            if (liveAlertsAdded >= 3) break;
            const matchedCreator = following.find((f) =>
              doesRecordMatchFollowedCreator(stream, f)
            );
            if (!matchedCreator) continue;
            const eventKey = `live_${matchedCreator.creatorKey}_${stream.videoId}`;
            if (processed.has(eventKey) || existingIds.has(eventKey)) continue;

            pendingCreations.push({
              notificationId: eventKey,
              type: 'creator_live',
              title: `${matchedCreator.creatorName} is live`,
              message: `${stream.title} (${stream.gameCategory})`,
              creatorKey: matchedCreator.creatorKey,
              creatorName: matchedCreator.creatorName,
              videoId: stream.videoId,
            });
            liveAlertsAdded += 1;
          }
        }

        // 3. New content from followed creators (Firestore videos published in last 7 days)
        if (preferences.notifyCreatorVideo && following.length > 0) {
          const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
          let videoAlertsAdded = 0;
          for (const video of videos) {
            if (videoAlertsAdded >= 3) break;
            if (video.origin !== 'firestore') continue;
            const publishedMs =
              video.publishedAt?.getTime() ?? video.archivedAt?.getTime() ?? 0;
            if (publishedMs > 0 && publishedMs < sevenDaysAgoMs) continue;

            const matchedCreator = following.find((f) =>
              doesRecordMatchFollowedCreator(video, f)
            );
            if (!matchedCreator) continue;
            const eventKey = `video_${matchedCreator.creatorKey}_${video.videoId}`;
            if (processed.has(eventKey) || existingIds.has(eventKey)) continue;

            pendingCreations.push({
              notificationId: eventKey,
              type: 'creator_video',
              title: `New video from ${matchedCreator.creatorName}`,
              message: `${video.title} (${video.gameCategory})`,
              creatorKey: matchedCreator.creatorKey,
              creatorName: matchedCreator.creatorName,
              videoId: video.videoId,
            });
            videoAlertsAdded += 1;
          }
        }

        if (pendingCreations.length === 0) {
          return;
        }

        const createdItems: UserNotificationItem[] = [];
        for (const item of pendingCreations) {
          const created = await createNotificationIfNew({
            uid,
            ...item,
          });
          processed.add(item.notificationId);
          if (created) {
            createdItems.push(created);
          }
        }

        const nextKeys = Array.from(processed).slice(-100);
        const updatedPrefs = await saveUserPreferences({
          uid,
          preferences: {
            notifyCreatorLive: preferences.notifyCreatorLive,
            notifyCreatorVideo: preferences.notifyCreatorVideo,
            notifyAccount: preferences.notifyAccount,
            showFavoriteGamesPublic: preferences.showFavoriteGamesPublic,
            showFollowingPublic: preferences.showFollowingPublic,
            processedEventKeys: nextKeys,
          },
          currentFavoriteSlugs: favorites.map((f) => f.gameSlug),
        });

        setPreferences(updatedPrefs);
        if (createdItems.length > 0) {
          setNotifications((prev) => {
            const seen = new Set(prev.map((n) => n.id));
            const uniqueNew = createdItems.filter((n) => !seen.has(n.id));
            return [...uniqueNew, ...prev];
          });
        }
      } catch {
        // Non-blocking notification sync
      } finally {
        syncingNotificationsRef.current = false;
      }
    };

    const timerId = window.setTimeout(() => {
      void runSync();
    }, 800);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    favorites,
    following,
    liveStreams,
    notifications,
    preferences,
    uid,
    user,
    videos,
  ]);

  const favoriteSlugSet = useMemo(
    () => new Set(favorites.map((f) => f.gameSlug)),
    [favorites]
  );

  const watchlistIdSet = useMemo(
    () => new Set(watchlist.map((w) => w.videoId)),
    [watchlist]
  );

  const followingKeySet = useMemo(
    () => new Set(following.map((f) => f.creatorKey)),
    [following]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const isFavoriteGame = useCallback(
    (slug: string) => favoriteSlugSet.has(slug as GameCategory['slug']),
    [favoriteSlugSet]
  );

  const isInWatchlist = useCallback(
    (videoId: string) => watchlistIdSet.has(videoId),
    [watchlistIdSet]
  );

  const isFollowingCreator = useCallback(
    (creatorKey: string) => followingKeySet.has(creatorKey),
    [followingKeySet]
  );

  const loadFollowerCount = useCallback(
    async (creatorKey: string): Promise<number> => {
      if (!creatorKey) return 0;

      const cachedValue = followerCountValues.get(creatorKey);
      const cachedAt = followerCountFetchedAt.get(creatorKey) ?? 0;
      if (
        typeof cachedValue === 'number' &&
        Date.now() - cachedAt < FOLLOWER_COUNT_CACHE_TTL_MS
      ) {
        return cachedValue;
      }

      const pending = inFlightFollowerCountRequests.get(creatorKey);
      if (pending) {
        return pending;
      }

      const requestPromise = fetchCreatorFollowerCount(creatorKey)
        .then((count) => {
          followerCountFetchedAt.set(creatorKey, Date.now());
          setFollowerCountValue(creatorKey, count);
          return count;
        })
        .catch(() => followerCountValues.get(creatorKey) ?? 0)
        .finally(() => {
          inFlightFollowerCountRequests.delete(creatorKey);
        });

      inFlightFollowerCountRequests.set(creatorKey, requestPromise);
      return requestPromise;
    },
    []
  );

  const toggleFavoriteGame = useCallback(
    async (game: GameCategory) => {
      if (!uid) {
        requireAuthPrompt('favorite games');
        return;
      }

      clearFeedback();
      const prevFavorites = favorites;
      const alreadyFavorite = favoriteSlugSet.has(game.slug);

      if (alreadyFavorite) {
        const nextFavorites = prevFavorites.filter((f) => f.gameSlug !== game.slug);
        setFavorites(nextFavorites);
        try {
          await removeFavoriteGame({
            uid,
            gameSlug: game.slug,
            remainingSlugs: nextFavorites.map((f) => f.gameSlug),
            showFavoriteGamesPublic: preferences.showFavoriteGamesPublic,
          });
          setActionNotice(`Removed ${game.name} from favorites.`);
          void refreshProfile();
        } catch (err) {
          setFavorites(prevFavorites);
          setActionError(mapEngagementError(err));
        }
      } else {
        const optimistic: FavoriteGameItem = {
          uid,
          itemId: game.slug,
          itemType: 'game',
          gameSlug: game.slug,
          title: game.name,
          genre: game.genre,
          artworkUrl: game.artworkUrl ?? '',
          accentHex: game.accentHex || '#8B5CF6',
          createdAtIso: new Date().toISOString(),
        };
        setFavorites([optimistic, ...prevFavorites]);
        try {
          const saved = await addFavoriteGame({
            uid,
            game,
            currentSlugs: prevFavorites.map((f) => f.gameSlug),
            showFavoriteGamesPublic: preferences.showFavoriteGamesPublic,
          });
          setFavorites((curr) =>
            curr.map((item) => (item.itemId === saved.itemId ? saved : item))
          );
          setActionNotice(`Added ${game.name} to favorites.`);
          void refreshProfile();
        } catch (err) {
          setFavorites(prevFavorites);
          setActionError(mapEngagementError(err));
        }
      }
    },
    [
      clearFeedback,
      favoriteSlugSet,
      favorites,
      preferences.showFavoriteGamesPublic,
      refreshProfile,
      requireAuthPrompt,
      uid,
    ]
  );

  const toggleWatchlist = useCallback(
    async (input: WatchlistEntryInput) => {
      if (!uid) {
        requireAuthPrompt('save videos to your watchlist');
        return;
      }

      clearFeedback();
      const prevWatchlist = watchlist;
      const alreadySaved = watchlistIdSet.has(input.videoId);

      if (alreadySaved) {
        setWatchlist(prevWatchlist.filter((w) => w.videoId !== input.videoId));
        try {
          await removeFromWatchlist(uid, input.videoId);
          setActionNotice('Removed from your watchlist.');
        } catch (err) {
          setWatchlist(prevWatchlist);
          setActionError(mapEngagementError(err));
        }
      } else {
        const optimistic: WatchlistItem = {
          uid,
          videoId: input.videoId,
          title: input.title,
          channelTitle: input.channelTitle,
          channelId: input.channelId ?? '',
          creatorKey: input.creatorKey ?? '',
          gameCategory: input.gameCategory,
          matchedGameSlug: input.matchedGameSlug ?? '',
          thumbnailUrl: input.thumbnailUrl,
          videoUrl: input.videoUrl,
          contentType: input.contentType,
          publishedAtIso: input.publishedAtIso ?? '',
          createdAtIso: new Date().toISOString(),
        };
        setWatchlist([optimistic, ...prevWatchlist]);
        try {
          const saved = await addToWatchlist(uid, input);
          setWatchlist((curr) =>
            curr.map((item) => (item.videoId === saved.videoId ? saved : item))
          );
          setActionNotice('Saved to your watchlist.');
        } catch (err) {
          setWatchlist(prevWatchlist);
          setActionError(mapEngagementError(err));
        }
      }
    },
    [clearFeedback, requireAuthPrompt, uid, watchlist, watchlistIdSet]
  );

  const toggleFollowCreator = useCallback(
    async (target: CreatorFollowTarget) => {
      if (!uid) {
        requireAuthPrompt('follow gaming creators');
        return;
      }

      if (
        (target.creatorType === 'user' && target.targetUid === uid) ||
        target.creatorKey === `user_${uid}`
      ) {
        setActionError('You cannot follow your own profile.');
        return;
      }

      clearFeedback();
      const prevFollowing = following;
      const prevCount = followerCountValues.get(target.creatorKey) ?? 0;
      const alreadyFollowing = followingKeySet.has(target.creatorKey);

      if (alreadyFollowing) {
        setFollowing(
          prevFollowing.filter((f) => f.creatorKey !== target.creatorKey)
        );
        setFollowerCountValue(target.creatorKey, Math.max(0, prevCount - 1));
        followerCountFetchedAt.set(target.creatorKey, Date.now());
        try {
          await unfollowCreator(uid, target.creatorKey);
          setActionNotice(`Unfollowed ${target.creatorName}.`);
        } catch (err) {
          setFollowing(prevFollowing);
          setFollowerCountValue(target.creatorKey, prevCount);
          setActionError(mapEngagementError(err));
        }
      } else {
        const optimistic: FollowedCreatorItem = {
          ...target,
          uid,
          createdAtIso: new Date().toISOString(),
        };
        setFollowing([optimistic, ...prevFollowing]);
        setFollowerCountValue(target.creatorKey, prevCount + 1);
        followerCountFetchedAt.set(target.creatorKey, Date.now());
        try {
          const saved = await followCreator(uid, target);
          setFollowing((curr) =>
            curr.map((item) =>
              item.creatorKey === saved.creatorKey ? saved : item
            )
          );
          setActionNotice(`Now following ${target.creatorName}.`);
        } catch (err) {
          setFollowing(prevFollowing);
          setFollowerCountValue(target.creatorKey, prevCount);
          setActionError(mapEngagementError(err));
        }
      }
    },
    [
      clearFeedback,
      following,
      followingKeySet,
      requireAuthPrompt,
      uid,
    ]
  );

  const recordWatch = useCallback(
    async (input: WatchHistoryInput) => {
      if (!uid || !input.videoId) return;
      try {
        const updatedItem = await recordWatchHistory(uid, input);
        setWatchHistory((prev) => {
          const filtered = prev.filter((item) => item.videoId !== updatedItem.videoId);
          return [updatedItem, ...filtered].slice(0, 40);
        });
      } catch {
        // Watch history recording should never disrupt video playback
      }
    },
    [uid]
  );

  const removeHistoryItem = useCallback(
    async (videoId: string) => {
      if (!uid) return;
      clearFeedback();
      const prev = watchHistory;
      setWatchHistory(prev.filter((item) => item.videoId !== videoId));
      try {
        await removeWatchHistoryItem(uid, videoId);
        setActionNotice('Removed item from watch history.');
      } catch (err) {
        setWatchHistory(prev);
        setActionError(mapEngagementError(err));
      }
    },
    [clearFeedback, uid, watchHistory]
  );

  const clearAllWatchHistory = useCallback(async () => {
    if (!uid) return;
    clearFeedback();
    const prev = watchHistory;
    setWatchHistory([]);
    try {
      await clearWatchHistory(uid);
      setActionNotice('Watch history cleared.');
    } catch (err) {
      setWatchHistory(prev);
      setActionError(mapEngagementError(err));
    }
  }, [clearFeedback, uid, watchHistory]);

  const markNotificationAsRead = useCallback(
    async (notificationId: string, read = true) => {
      if (!uid) return;
      const prev = notifications;
      setNotifications(
        prev.map((n) => (n.id === notificationId ? { ...n, read } : n))
      );
      try {
        await markNotificationRead(uid, notificationId, read);
      } catch (err) {
        setNotifications(prev);
        setActionError(mapEngagementError(err));
      }
    },
    [notifications, uid]
  );

  const markAllRead = useCallback(async () => {
    if (!uid) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    const prev = notifications;
    setNotifications(prev.map((n) => ({ ...n, read: true })));
    try {
      await markAllNotificationsRead(uid, unreadIds);
    } catch (err) {
      setNotifications(prev);
      setActionError(mapEngagementError(err));
    }
  }, [notifications, uid]);

  const removeNotification = useCallback(
    async (notificationId: string) => {
      if (!uid) return;
      const prev = notifications;
      setNotifications(prev.filter((n) => n.id !== notificationId));
      try {
        await deleteNotification(uid, notificationId);
      } catch (err) {
        setNotifications(prev);
        setActionError(mapEngagementError(err));
      }
    },
    [notifications, uid]
  );

  const updatePreferences = useCallback(
    async (
      partial: Partial<
        Pick<
          UserPreferences,
          | 'notifyCreatorLive'
          | 'notifyCreatorVideo'
          | 'notifyAccount'
          | 'showFavoriteGamesPublic'
          | 'showFollowingPublic'
        >
      >
    ) => {
      if (!uid) return;
      clearFeedback();
      const prev = preferences;
      const merged = {
        ...prev,
        ...partial,
      };
      setPreferences(merged);
      try {
        const saved = await saveUserPreferences({
          uid,
          preferences: {
            notifyCreatorLive: merged.notifyCreatorLive,
            notifyCreatorVideo: merged.notifyCreatorVideo,
            notifyAccount: merged.notifyAccount,
            showFavoriteGamesPublic: merged.showFavoriteGamesPublic,
            showFollowingPublic: merged.showFollowingPublic,
            processedEventKeys: merged.processedEventKeys,
          },
          currentFavoriteSlugs: favorites.map((f) => f.gameSlug),
        });
        setPreferences(saved);
        setActionNotice('Preferences saved.');
        void refreshProfile();
      } catch (err) {
        setPreferences(prev);
        setActionError(mapEngagementError(err));
      }
    },
    [clearFeedback, favorites, preferences, refreshProfile, uid]
  );

  const refreshEngagement = useCallback(async () => {
    if (!uid) return;
    await loadAllForUser(uid);
  }, [loadAllForUser, uid]);

  const value = useMemo<EngagementContextValue>(
    () => ({
      favorites,
      watchlist,
      watchHistory,
      following,
      notifications,
      unreadCount,
      preferences,
      loading,
      actionError,
      actionNotice,
      myFollowerCount,
      clearFeedback,
      isFavoriteGame,
      isInWatchlist,
      isFollowingCreator,
      toggleFavoriteGame,
      toggleWatchlist,
      toggleFollowCreator,
      loadFollowerCount,
      recordWatch,
      removeHistoryItem,
      clearAllWatchHistory,
      markNotificationAsRead,
      markAllRead,
      removeNotification,
      updatePreferences,
      refreshEngagement,
      requireAuthPrompt,
    }),
    [
      actionError,
      actionNotice,
      clearAllWatchHistory,
      clearFeedback,
      favorites,
      following,
      isFavoriteGame,
      isFollowingCreator,
      isInWatchlist,
      loadFollowerCount,
      loading,
      markAllRead,
      markNotificationAsRead,
      myFollowerCount,
      notifications,
      preferences,
      recordWatch,
      refreshEngagement,
      removeHistoryItem,
      removeNotification,
      requireAuthPrompt,
      toggleFavoriteGame,
      toggleFollowCreator,
      toggleWatchlist,
      unreadCount,
      updatePreferences,
      watchHistory,
      watchlist,
    ]
  );

  return (
    <EngagementContext.Provider value={value}>
      {children}

      {authPromptLabel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-prompt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-xl border border-white/10 bg-[#10141F] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600/20 text-violet-300">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2
                  id="auth-prompt-title"
                  className="font-display text-base font-bold text-white"
                >
                  Sign in required
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthPromptLabel(null)}
                aria-label="Close sign in prompt"
                className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-300">
              Sign in or create a free StreamWorld account to {authPromptLabel} and
              sync your library across devices.
            </p>

            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <a
                href={routeToPath({ page: 'signup' })}
                onClick={(e) => {
                  e.preventDefault();
                  setAuthPromptLabel(null);
                  onNavigate({ page: 'signup' });
                }}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
              >
                Create Account
              </a>
              <a
                href={routeToPath({ page: 'login' })}
                onClick={(e) => {
                  e.preventDefault();
                  setAuthPromptLabel(null);
                  onNavigate({ page: 'login' });
                }}
                className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95"
              >
                Sign In
              </a>
            </div>
          </div>
        </div>
      )}
    </EngagementContext.Provider>
  );
}

export function useEngagement(): EngagementContextValue {
  const ctx = useContext(EngagementContext);
  if (!ctx) {
    throw new Error('useEngagement must be used inside an EngagementProvider.');
  }
  return ctx;
}
