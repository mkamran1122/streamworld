import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  getFirestoreDb,
  handleFirestoreError,
  OperationType,
  parseFirestoreErrorMessage,
} from '../lib/firebase';
import type {
  CreatorFollowTarget,
  FavoriteGameItem,
  FollowedCreatorItem,
  GameCategory,
  GameSlug,
  LiveStreamRecord,
  UserNotificationItem,
  UserNotificationType,
  UserPreferences,
  VideoRecord,
  WatchHistoryInput,
  WatchHistoryItem,
  WatchlistEntryInput,
  WatchlistItem,
} from '../types';
import {
  doesRecordMatchFollowedCreator,
  sanitizeFirestoreId,
} from '../utils/creatorIdentity';
import { doesRecordMatchGame, matchGameSlug } from '../utils/gameMatch';
import { APP_CONFIG } from './config';

function toIsoString(value: unknown): string {
  if (!value) return '';
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    return new Date((value as { seconds: number }).seconds * 1000).toISOString();
  }
  return '';
}

export function mapEngagementError(error: unknown): string {
  return parseFirestoreErrorMessage(error);
}

export function buildDefaultPreferences(uid: string): UserPreferences {
  return {
    uid,
    notifyCreatorLive: true,
    notifyCreatorVideo: true,
    notifyAccount: true,
    showFavoriteGamesPublic: true,
    showFollowingPublic: true,
    processedEventKeys: [],
    updatedAtIso: '',
  };
}

// ---------------------------------------------------------------------------
// Favorites (users/{uid}/favorites/{itemId})
// ---------------------------------------------------------------------------

export async function fetchFavoriteGames(uid: string): Promise<FavoriteGameItem[]> {
  const db = getFirestoreDb();
  if (!db || !uid) return [];
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/favorites`;

  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? uid),
        itemId: String(data.itemId ?? d.id),
        itemType: 'game',
        gameSlug: String(data.gameSlug ?? d.id) as GameSlug,
        title: String(data.title ?? d.id),
        genre: String(data.genre ?? ''),
        artworkUrl: String(data.artworkUrl ?? ''),
        accentHex: String(data.accentHex ?? '#8B5CF6'),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function syncFavoriteSlugsToProfiles(
  uid: string,
  favoriteSlugs: string[],
  showFavoriteGamesPublic: boolean
): Promise<void> {
  const db = getFirestoreDb();
  if (!db || !uid) return;

  const trimmedSlugs = Array.from(new Set(favoriteSlugs)).slice(0, 40);
  const publicSlugs = showFavoriteGamesPublic ? trimmedSlugs : [];

  const userRef = doc(db, APP_CONFIG.firestoreCollections.users, uid);
  const publicRef = doc(db, APP_CONFIG.firestoreCollections.publicProfiles, uid);

  const [userSnap, publicSnap] = await Promise.all([
    getDoc(userRef),
    getDoc(publicRef),
  ]);

  const tasks: Array<Promise<unknown>> = [];
  if (userSnap.exists()) {
    tasks.push(
      updateDoc(userRef, {
        favoriteGames: trimmedSlugs,
        updatedAt: serverTimestamp(),
      })
    );
  }
  if (publicSnap.exists()) {
    tasks.push(
      updateDoc(publicRef, {
        favoriteGames: publicSlugs,
        updatedAt: serverTimestamp(),
      })
    );
  }
  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

export async function addFavoriteGame(params: {
  uid: string;
  game: GameCategory;
  currentSlugs: string[];
  showFavoriteGamesPublic: boolean;
}): Promise<FavoriteGameItem> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const itemId = sanitizeFirestoreId(params.game.slug, 'game');
  const path = `${APP_CONFIG.firestoreCollections.users}/${params.uid}/favorites/${itemId}`;
  const ref = doc(db, path);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: params.uid,
        itemId,
        itemType: 'game',
        gameSlug: params.game.slug.slice(0, 64),
        title: params.game.name.slice(0, 120),
        genre: params.game.genre.slice(0, 80),
        artworkUrl: (params.game.artworkUrl ?? '').slice(0, 500),
        accentHex: (params.game.accentHex || '#8B5CF6').slice(0, 16),
        createdAt: serverTimestamp(),
      });
    }

    const nextSlugs = Array.from(new Set([params.game.slug, ...params.currentSlugs]));
    await syncFavoriteSlugsToProfiles(
      params.uid,
      nextSlugs,
      params.showFavoriteGamesPublic
    );

    return {
      uid: params.uid,
      itemId,
      itemType: 'game',
      gameSlug: params.game.slug,
      title: params.game.name,
      genre: params.game.genre,
      artworkUrl: params.game.artworkUrl ?? '',
      accentHex: params.game.accentHex || '#8B5CF6',
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeFavoriteGame(params: {
  uid: string;
  gameSlug: string;
  remainingSlugs: string[];
  showFavoriteGamesPublic: boolean;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const itemId = sanitizeFirestoreId(params.gameSlug, 'game');
  const path = `${APP_CONFIG.firestoreCollections.users}/${params.uid}/favorites/${itemId}`;

  try {
    await deleteDoc(doc(db, path));
    await syncFavoriteSlugsToProfiles(
      params.uid,
      params.remainingSlugs,
      params.showFavoriteGamesPublic
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Watchlist (users/{uid}/watchlist/{videoId})
// ---------------------------------------------------------------------------

export async function fetchWatchlist(uid: string): Promise<WatchlistItem[]> {
  const db = getFirestoreDb();
  if (!db || !uid) return [];
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watchlist`;

  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? uid),
        videoId: String(data.videoId ?? d.id),
        title: String(data.title ?? 'Gaming Video'),
        channelTitle: String(data.channelTitle ?? 'Gaming Creator'),
        channelId: String(data.channelId ?? ''),
        creatorKey: String(data.creatorKey ?? ''),
        gameCategory: String(data.gameCategory ?? 'Gaming'),
        matchedGameSlug: String(data.matchedGameSlug ?? ''),
        thumbnailUrl: String(data.thumbnailUrl ?? ''),
        videoUrl: String(data.videoUrl ?? ''),
        contentType: data.contentType === 'live' ? 'live' : 'video',
        publishedAtIso: String(data.publishedAtIso ?? ''),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addToWatchlist(
  uid: string,
  input: WatchlistEntryInput
): Promise<WatchlistItem> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const videoId = sanitizeFirestoreId(input.videoId, 'video');
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watchlist/${videoId}`;
  const ref = doc(db, path);

  const payload = {
    uid,
    videoId,
    title: (input.title.trim() || 'Gaming Video').slice(0, 300),
    channelTitle: (input.channelTitle.trim() || 'Gaming Creator').slice(0, 200),
    channelId: (input.channelId ?? '').trim().slice(0, 128),
    creatorKey: (input.creatorKey ?? '').trim().slice(0, 128),
    gameCategory: (input.gameCategory.trim() || 'Gaming').slice(0, 100),
    matchedGameSlug: (input.matchedGameSlug ?? '').trim().slice(0, 64),
    thumbnailUrl: input.thumbnailUrl.trim().slice(0, 500),
    videoUrl: input.videoUrl.trim().slice(0, 500),
    contentType: input.contentType,
    publishedAtIso: (input.publishedAtIso ?? '').slice(0, 64),
    createdAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, payload);
    }
    return {
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFromWatchlist(
  uid: string,
  videoId: string
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const safeId = sanitizeFirestoreId(videoId, 'video');
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watchlist/${safeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Watch History (users/{uid}/watch_history/{videoId})
// ---------------------------------------------------------------------------

export async function fetchWatchHistory(uid: string): Promise<WatchHistoryItem[]> {
  const db = getFirestoreDb();
  if (!db || !uid) return [];
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watch_history`;

  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('watchedAt', 'desc'), limit(40))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? uid),
        videoId: String(data.videoId ?? d.id),
        title: String(data.title ?? 'Gaming Video'),
        thumbnailUrl: String(data.thumbnailUrl ?? ''),
        channelTitle: String(data.channelTitle ?? 'Gaming Creator'),
        channelId: String(data.channelId ?? ''),
        creatorKey: String(data.creatorKey ?? ''),
        gameCategory: String(data.gameCategory ?? 'Gaming'),
        matchedGameSlug: String(data.matchedGameSlug ?? ''),
        videoUrl: String(data.videoUrl ?? ''),
        contentType: data.contentType === 'live' ? 'live' : 'video',
        watchedAtIso: toIsoString(data.watchedAt),
        viewCount: typeof data.viewCount === 'number' ? data.viewCount : 1,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordWatchHistory(
  uid: string,
  input: WatchHistoryInput
): Promise<WatchHistoryItem> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const videoId = sanitizeFirestoreId(input.videoId, 'video');
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watch_history/${videoId}`;
  const ref = doc(db, path);

  const baseFields = {
    uid,
    videoId,
    title: (input.title.trim() || 'Gaming Video').slice(0, 300),
    thumbnailUrl: input.thumbnailUrl.trim().slice(0, 500),
    channelTitle: (input.channelTitle.trim() || 'Gaming Creator').slice(0, 200),
    channelId: (input.channelId ?? '').trim().slice(0, 128),
    creatorKey: (input.creatorKey ?? '').trim().slice(0, 128),
    gameCategory: (input.gameCategory.trim() || 'Gaming').slice(0, 100),
    matchedGameSlug: (input.matchedGameSlug ?? '').trim().slice(0, 64),
    videoUrl: input.videoUrl.trim().slice(0, 500),
    contentType: input.contentType,
  };

  try {
    const viewCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          ...baseFields,
          watchedAt: serverTimestamp(),
          viewCount: 1,
        });
        return 1;
      }
      const prevCount =
        typeof snap.data()?.viewCount === 'number' ? snap.data().viewCount : 1;
      tx.update(ref, {
        title: baseFields.title,
        thumbnailUrl: baseFields.thumbnailUrl,
        channelTitle: baseFields.channelTitle,
        channelId: baseFields.channelId,
        creatorKey: baseFields.creatorKey,
        gameCategory: baseFields.gameCategory,
        matchedGameSlug: baseFields.matchedGameSlug,
        videoUrl: baseFields.videoUrl,
        contentType: baseFields.contentType,
        watchedAt: serverTimestamp(),
        viewCount: increment(1),
      });
      return prevCount + 1;
    });

    return {
      ...baseFields,
      watchedAtIso: new Date().toISOString(),
      viewCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeWatchHistoryItem(
  uid: string,
  videoId: string
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const safeId = sanitizeFirestoreId(videoId, 'video');
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watch_history/${safeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearWatchHistory(uid: string): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/watch_history`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Creator Follow System
// ---------------------------------------------------------------------------

const STRICT_HTTPS_CHANNEL_URL_RE = /^https:\/\/[^\s/?#@]+([/?#][^\s]*)?$/;

export function sanitizeFollowingChannelUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return '';
  if (/[\u0000-\u001f\u007f\s\\]/.test(trimmed)) return '';

  const normalized = /^https:\/\//i.test(trimmed)
    ? `https://${trimmed.slice(8)}`
    : '';
  if (
    !normalized ||
    normalized.length < 10 ||
    normalized.length > 500 ||
    !STRICT_HTTPS_CHANNEL_URL_RE.test(normalized)
  ) {
    return '';
  }

  try {
    const parsed = new URL(normalized);
    if (
      parsed.protocol !== 'https:' ||
      !parsed.hostname ||
      parsed.username ||
      parsed.password
    ) {
      return '';
    }
    return normalized;
  } catch {
    return '';
  }
}

export async function fetchFollowingCreators(
  uid: string,
  maxResults = 100
): Promise<FollowedCreatorItem[]> {
  const db = getFirestoreDb();
  if (!db || !uid) return [];
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/following`;

  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxResults))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      const creatorType =
        data.creatorType === 'user' || data.creatorType === 'youtube'
          ? data.creatorType
          : 'directory';
      return {
        uid: String(data.uid ?? uid),
        creatorKey: String(data.creatorKey ?? d.id),
        creatorType,
        creatorName: String(data.creatorName ?? 'Gaming Creator'),
        handle: String(data.handle ?? ''),
        channelId: String(data.channelId ?? ''),
        channelUrl: sanitizeFollowingChannelUrl(data.channelUrl),
        targetUid: String(data.targetUid ?? ''),
        primaryGame: String(data.primaryGame ?? 'Gaming'),
        avatarUrl: String(data.avatarUrl ?? ''),
        accentHex: String(data.accentHex ?? '#8B5CF6'),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCreatorFollowerCount(creatorKey: string): Promise<number> {
  const db = getFirestoreDb();
  if (!db || !creatorKey) return 0;

  const safeKey = sanitizeFirestoreId(creatorKey, 'creator');
  const colPath = `${APP_CONFIG.firestoreCollections.creatorFollowers}/${safeKey}/followers`;

  try {
    const countSnap = await getCountFromServer(
      query(collection(db, colPath), limit(10000))
    );
    return countSnap.data().count;
  } catch {
    return 0;
  }
}

export async function followCreator(
  uid: string,
  target: CreatorFollowTarget
): Promise<FollowedCreatorItem> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const creatorKey = sanitizeFirestoreId(target.creatorKey, 'creator');
  if (
    (target.creatorType === 'user' && target.targetUid === uid) ||
    creatorKey === `user_${uid}`
  ) {
    throw new Error('You cannot follow your own profile.');
  }

  const followingPath = `${APP_CONFIG.firestoreCollections.users}/${uid}/following/${creatorKey}`;
  const followerEdgePath = `${APP_CONFIG.firestoreCollections.creatorFollowers}/${creatorKey}/followers/${uid}`;

  const followingRef = doc(db, followingPath);
  const followerEdgeRef = doc(db, followerEdgePath);

  const rawChannelUrl =
    typeof target.channelUrl === 'string' ? target.channelUrl.trim() : '';
  const safeChannelUrl = rawChannelUrl
    ? sanitizeFollowingChannelUrl(rawChannelUrl)
    : '';
  if (rawChannelUrl && !safeChannelUrl) {
    throw new Error('Invalid channel URL. Only valid HTTPS links are allowed.');
  }

  const payload = {
    uid,
    creatorKey,
    creatorType: target.creatorType,
    creatorName: (target.creatorName.trim() || 'Gaming Creator').slice(0, 200),
    handle: target.handle.trim().slice(0, 120),
    channelId: target.channelId.trim().slice(0, 128),
    channelUrl: safeChannelUrl,
    targetUid: target.targetUid.trim().slice(0, 128),
    primaryGame: (target.primaryGame.trim() || 'Gaming').slice(0, 100),
    avatarUrl: target.avatarUrl.trim().slice(0, 500),
    accentHex: (target.accentHex.trim() || '#8B5CF6').slice(0, 16),
    createdAt: serverTimestamp(),
  };

  try {
    const [existingFollowing, existingEdge] = await Promise.all([
      getDoc(followingRef),
      getDoc(followerEdgeRef),
    ]);

    if (existingFollowing.exists() && existingEdge.exists()) {
      return {
        ...payload,
        createdAtIso: toIsoString(existingFollowing.data()?.createdAt) || new Date().toISOString(),
      };
    }

    const batch = writeBatch(db);
    if (!existingFollowing.exists()) {
      batch.set(followingRef, payload);
    }
    if (!existingEdge.exists()) {
      batch.set(followerEdgeRef, {
        followerUid: uid,
        creatorKey,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, followingPath);
  }
}

export async function unfollowCreator(
  uid: string,
  creatorKey: string
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const safeKey = sanitizeFirestoreId(creatorKey, 'creator');
  const followingPath = `${APP_CONFIG.firestoreCollections.users}/${uid}/following/${safeKey}`;
  const followerEdgePath = `${APP_CONFIG.firestoreCollections.creatorFollowers}/${safeKey}/followers/${uid}`;

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, followingPath));
    batch.delete(doc(db, followerEdgePath));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, followingPath);
  }
}

// ---------------------------------------------------------------------------
// Preferences (users/{uid}/preferences/settings)
// ---------------------------------------------------------------------------

export async function fetchUserPreferences(uid: string): Promise<UserPreferences> {
  const db = getFirestoreDb();
  if (!db || !uid) return buildDefaultPreferences(uid);
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/preferences/settings`;

  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) {
      return buildDefaultPreferences(uid);
    }
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      notifyCreatorLive:
        typeof data.notifyCreatorLive === 'boolean' ? data.notifyCreatorLive : true,
      notifyCreatorVideo:
        typeof data.notifyCreatorVideo === 'boolean' ? data.notifyCreatorVideo : true,
      notifyAccount:
        typeof data.notifyAccount === 'boolean' ? data.notifyAccount : true,
      showFavoriteGamesPublic:
        typeof data.showFavoriteGamesPublic === 'boolean'
          ? data.showFavoriteGamesPublic
          : true,
      showFollowingPublic:
        typeof data.showFollowingPublic === 'boolean' ? data.showFollowingPublic : true,
      processedEventKeys: Array.isArray(data.processedEventKeys)
        ? data.processedEventKeys
            .filter((k): k is string => typeof k === 'string')
            .slice(0, 100)
        : [],
      updatedAtIso: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(params: {
  uid: string;
  preferences: Omit<UserPreferences, 'uid' | 'updatedAtIso'>;
  currentFavoriteSlugs: string[];
}): Promise<UserPreferences> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const path = `${APP_CONFIG.firestoreCollections.users}/${params.uid}/preferences/settings`;
  const processedKeys = Array.from(new Set(params.preferences.processedEventKeys)).slice(-100);

  const payload = {
    uid: params.uid,
    notifyCreatorLive: Boolean(params.preferences.notifyCreatorLive),
    notifyCreatorVideo: Boolean(params.preferences.notifyCreatorVideo),
    notifyAccount: Boolean(params.preferences.notifyAccount),
    showFavoriteGamesPublic: Boolean(params.preferences.showFavoriteGamesPublic),
    showFollowingPublic: Boolean(params.preferences.showFollowingPublic),
    processedEventKeys: processedKeys,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, path), payload);

    const publicRef = doc(
      db,
      APP_CONFIG.firestoreCollections.publicProfiles,
      params.uid
    );
    const publicSnap = await getDoc(publicRef);
    if (publicSnap.exists()) {
      await updateDoc(publicRef, {
        favoriteGames: payload.showFavoriteGamesPublic
          ? Array.from(new Set(params.currentFavoriteSlugs)).slice(0, 40)
          : [],
        showFavoriteGamesPublic: payload.showFavoriteGamesPublic,
        showFollowingPublic: payload.showFollowingPublic,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      ...payload,
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Notifications (users/{uid}/notifications/{notificationId})
// ---------------------------------------------------------------------------

export async function fetchNotifications(
  uid: string
): Promise<UserNotificationItem[]> {
  const db = getFirestoreDb();
  if (!db || !uid) return [];
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/notifications`;

  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      const type: UserNotificationType =
        data.type === 'creator_live' || data.type === 'creator_video'
          ? data.type
          : 'account';
      return {
        id: d.id,
        uid: String(data.uid ?? uid),
        type,
        title: String(data.title ?? 'Notification'),
        message: String(data.message ?? ''),
        creatorKey: String(data.creatorKey ?? ''),
        creatorName: String(data.creatorName ?? ''),
        videoId: String(data.videoId ?? ''),
        read: Boolean(data.read),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNotificationIfNew(params: {
  uid: string;
  notificationId: string;
  type: UserNotificationType;
  title: string;
  message: string;
  creatorKey?: string;
  creatorName?: string;
  videoId?: string;
}): Promise<UserNotificationItem | null> {
  const db = getFirestoreDb();
  if (!db) return null;

  const safeId = sanitizeFirestoreId(params.notificationId, 'notif');
  const path = `${APP_CONFIG.firestoreCollections.users}/${params.uid}/notifications/${safeId}`;
  const ref = doc(db, path);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return null;
    }

    const payload = {
      uid: params.uid,
      type: params.type,
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 400),
      creatorKey: (params.creatorKey ?? '').slice(0, 128),
      creatorName: (params.creatorName ?? '').slice(0, 200),
      videoId: (params.videoId ?? '').slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: safeId,
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function markNotificationRead(
  uid: string,
  notificationId: string,
  read = true
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const safeId = sanitizeFirestoreId(notificationId, 'notif');
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/notifications/${safeId}`;
  try {
    await updateDoc(doc(db, path), { read });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  unreadIds: string[]
): Promise<void> {
  const db = getFirestoreDb();
  if (!db || unreadIds.length === 0) return;

  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    for (const id of unreadIds.slice(0, 100)) {
      const safeId = sanitizeFirestoreId(id, 'notif');
      batch.update(doc(db, path, safeId), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(
  uid: string,
  notificationId: string
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const safeId = sanitizeFirestoreId(notificationId, 'notif');
  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}/notifications/${safeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Deterministic Personalized Gaming Feed Builder (Zero Paid APIs / AI)
// ---------------------------------------------------------------------------

export interface PersonalizedFeedResult {
  recommendedVideos: VideoRecord[];
  liveFromFollowed: LiveStreamRecord[];
  favoriteGameEntities: GameCategory[];
  recentlyAddedVideos: VideoRecord[];
  hasPersonalizedSignals: boolean;
}

export function buildPersonalizedFeed(params: {
  allGames: GameCategory[];
  favorites: FavoriteGameItem[];
  following: FollowedCreatorItem[];
  watchHistory: WatchHistoryItem[];
  liveStreams: LiveStreamRecord[];
  videos: VideoRecord[];
}): PersonalizedFeedResult {
  const favoriteSlugSet = new Set(params.favorites.map((f) => f.gameSlug));
  const watchedSlugCounts = new Map<string, number>();
  const watchedCreatorSet = new Set<string>();

  for (const h of params.watchHistory) {
    const slug = h.matchedGameSlug || matchGameSlug(h.gameCategory) || '';
    if (slug) {
      watchedSlugCounts.set(slug, (watchedSlugCounts.get(slug) ?? 0) + 1);
    }
    if (h.channelTitle) {
      watchedCreatorSet.add(h.channelTitle.trim().toLowerCase());
    }
  }

  const favoriteGameEntities = params.favorites
    .map((fav) => params.allGames.find((g) => g.slug === fav.gameSlug))
    .filter((g): g is GameCategory => Boolean(g));

  const liveFromFollowed = params.liveStreams.filter((stream) =>
    params.following.some((creator) =>
      doesRecordMatchFollowedCreator(stream, creator)
    )
  );

  const hasPersonalizedSignals =
    favoriteSlugSet.size > 0 ||
    params.following.length > 0 ||
    params.watchHistory.length > 0;

  const scoredVideos = params.videos.map((video, index) => {
    let score = Math.max(0, 30 - index) * 0.1;

    const videoSlug = video.matchedGameSlug ?? matchGameSlug(video.gameCategory);
    if (videoSlug && favoriteSlugSet.has(videoSlug)) {
      score += 10;
    }

    if (
      params.following.some((creator) =>
        doesRecordMatchFollowedCreator(video, creator)
      )
    ) {
      score += 12;
    }

    if (videoSlug && watchedSlugCounts.has(videoSlug)) {
      score += Math.min(8, (watchedSlugCounts.get(videoSlug) ?? 0) * 2);
    }

    if (watchedCreatorSet.has(video.channelTitle.trim().toLowerCase())) {
      score += 4;
    }

    // Prioritize matches on any favorite game via alias matcher
    if (!videoSlug) {
      for (const favSlug of favoriteSlugSet) {
        if (doesRecordMatchGame(video.gameCategory, video.matchedGameSlug, favSlug)) {
          score += 8;
          break;
        }
      }
    }

    return { video, score };
  });

  scoredVideos.sort((a, b) => b.score - a.score);

  const recommendedVideos = scoredVideos.slice(0, 8).map((entry) => entry.video);

  const recentlyAddedVideos = [...params.videos]
    .sort(
      (a, b) =>
        (b.archivedAt?.getTime() ?? b.publishedAt?.getTime() ?? 0) -
        (a.archivedAt?.getTime() ?? a.publishedAt?.getTime() ?? 0)
    )
    .slice(0, 8);

  return {
    recommendedVideos,
    liveFromFollowed,
    favoriteGameEntities,
    recentlyAddedVideos,
    hasPersonalizedSignals,
  };
}
