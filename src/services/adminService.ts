import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  getFirestoreDb,
  handleFirestoreError,
  OperationType,
  parseFirestoreErrorMessage,
} from '../lib/firebase';
import type {
  AdminAuditEntry,
  AdminDashboardStats,
  AdminRole,
  AdminStreamItem,
  AdminStreamStatus,
  AdminUserItem,
  AdminVideoItem,
  AdminVideoStatus,
  BotActivityActionType,
  BotDiscoveryStats,
  BotPersonaId,
  BotPersonaProfileOverride,
  BotQuotaStatus,
  BotRunFetchStatus,
  BotTopicStatus,
  BotTopicTrendLabel,
  BotTrendingTopicSummary,
  CommunityBotActivityItem,
  CommunityBotConfig,
  CommunityBotTopicItem,
  CommunityCategory,
  CommunityCommentItem,
  CommunityContentStatus,
  CommunityPostItem,
  ContentReportItem,
  ContentReportReason,
  ContentReportStatus,
  ContentReportTargetType,
  FirestoreLiveStreamDoc,
  FirestoreUserDoc,
  FirestoreVideoDoc,
  GameReviewItem,
} from '../types';
import { resolvePrimaryThumbnailUrl } from '../utils/youtubeThumbnails';
import {
  BOT_PERSONA_IDS,
  BOT_PERSONAS,
  createDefaultBotToggles,
  createDefaultPersonaProfiles,
  mapCommunityCommentDoc,
  mapCommunityPostDoc,
  mapGameReviewDoc,
  sanitizeHttpsUrl,
  sanitizePlainText,
} from './communityService';
import { APP_CONFIG } from './config';

export const AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL = 'muhammadkamran4122@gmail.com';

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

export function mapAdminServiceError(error: unknown): string {
  const baseMessage = parseFirestoreErrorMessage(error);
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as {
        operationType?: string;
        path?: string | null;
      };
      if (parsed.operationType && parsed.path) {
        return `${baseMessage} (operation: ${parsed.operationType}, path: ${parsed.path})`;
      }
    } catch {
      // Plain error message
    }
  }
  return baseMessage;
}

/**
 * Verifies the signed-in user's admin allowlist record (`admin_users/{uid}`).
 * Client writes to `admin_users` are strictly denied in firestore.rules.
 */
export async function fetchMyAdminRole(user: User): Promise<AdminRole> {
  const db = getFirestoreDb();
  if (!db || !user?.uid || !user.emailVerified || !user.email) {
    return null;
  }

  const col = APP_CONFIG.firestoreCollections.adminUsers;
  const authEmailLower = user.email.trim().toLowerCase();

  try {
    const snap = await getDoc(doc(db, col, user.uid));
    if (!snap.exists()) {
      return null;
    }

    const data = snap.data() as {
      email?: unknown;
      role?: unknown;
      active?: unknown;
    };

    if (data.active !== true || typeof data.email !== 'string') {
      return null;
    }

    const allowlistEmailLower = data.email.trim().toLowerCase();
    if (allowlistEmailLower !== authEmailLower) {
      return null;
    }

    if (
      data.role === 'super_admin' &&
      authEmailLower === AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL
    ) {
      return 'super_admin';
    }

    if (data.role === 'admin') {
      return 'admin';
    }

    return null;
  } catch {
    return null;
  }
}

export async function fetchAdminDashboardOverview(): Promise<{
  stats: AdminDashboardStats;
  recentActivity: AdminAuditEntry[];
}> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const { users, liveStreams, videos, adminAuditLogs } = APP_CONFIG.firestoreCollections;

  try {
    const [
      usersCountSnap,
      liveActiveCountSnap,
      liveEndedCountSnap,
      liveHiddenCountSnap,
      videosPublishedCountSnap,
      videosHiddenCountSnap,
      auditSnap,
    ] = await Promise.all([
      getCountFromServer(query(collection(db, users), limit(1000))),
      getCountFromServer(
        query(collection(db, liveStreams), where('status', '==', 'live'), limit(1000))
      ),
      getCountFromServer(
        query(collection(db, liveStreams), where('status', '==', 'ended'), limit(1000))
      ),
      getCountFromServer(
        query(collection(db, liveStreams), where('status', '==', 'hidden'), limit(1000))
      ),
      getCountFromServer(
        query(collection(db, videos), where('status', '==', 'published'), limit(1000))
      ),
      getCountFromServer(
        query(collection(db, videos), where('status', '==', 'hidden'), limit(1000))
      ),
      getDocs(
        query(collection(db, adminAuditLogs), orderBy('createdAt', 'desc'), limit(15))
      ),
    ]);

    const recentActivity: AdminAuditEntry[] = auditSnap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        actorEmail: String(data.actorEmail ?? ''),
        actorRole: String(data.actorRole ?? 'admin'),
        action: String(data.action ?? ''),
        targetType: String(data.targetType ?? 'system'),
        targetId: String(data.targetId ?? ''),
        details: String(data.details ?? ''),
        createdAtIso: toIsoString(data.createdAt),
      };
    });

    return {
      stats: {
        totalUsers: usersCountSnap.data().count,
        activeLiveStreams: liveActiveCountSnap.data().count,
        endedStreams: liveEndedCountSnap.data().count,
        hiddenStreams: liveHiddenCountSnap.data().count,
        publishedVideos: videosPublishedCountSnap.data().count,
        hiddenVideos: videosHiddenCountSnap.data().count,
      },
      recentActivity,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_overview');
  }
}

export async function fetchAdminUsers(params?: {
  search?: string;
  maxResults?: number;
}): Promise<AdminUserItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const usersCol = APP_CONFIG.firestoreCollections.users;
  const maxResults = Math.min(Math.max(params?.maxResults ?? 100, 1), 200);
  const search = (params?.search ?? '').trim().toLowerCase();

  try {
    const snap = await getDocs(
      query(collection(db, usersCol), orderBy('createdAt', 'desc'), limit(maxResults))
    );

    const items: AdminUserItem[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as FirestoreUserDoc;
      const email = String(data.email ?? '').trim();
      const role: 'super_admin' | 'admin' | 'user' =
        email.toLowerCase() === AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL
          ? 'super_admin'
          : 'user';

      return {
        uid: String(data.uid ?? docSnap.id),
        email,
        username: String(data.username ?? ''),
        displayName: String(data.displayName ?? data.username ?? ''),
        photoURL: String(data.photoURL ?? ''),
        country: String(data.country ?? ''),
        bio: String(data.bio ?? ''),
        emailVerified: Boolean(data.emailVerified),
        role,
        createdAtIso: toIsoString(data.createdAt),
        updatedAtIso: toIsoString(data.updatedAt),
      };
    });

    if (!search) {
      return items;
    }

    return items.filter((item) =>
      `${item.email} ${item.username} ${item.displayName} ${item.country}`
        .toLowerCase()
        .includes(search)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, usersCol);
  }
}

export async function fetchAdminStreams(params?: {
  statusFilter?: string;
  search?: string;
  maxResults?: number;
}): Promise<AdminStreamItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.liveStreams;
  const statusFilter = (params?.statusFilter ?? 'all').trim().toLowerCase();
  const search = (params?.search ?? '').trim().toLowerCase();
  const maxResults = Math.min(Math.max(params?.maxResults ?? 80, 1), 200);

  try {
    const q =
      statusFilter !== 'all'
        ? query(
            collection(db, col),
            where('status', '==', statusFilter),
            orderBy('discoveredAt', 'desc'),
            limit(maxResults)
          )
        : query(collection(db, col), orderBy('discoveredAt', 'desc'), limit(maxResults));

    const snap = await getDocs(q);
    const items: AdminStreamItem[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as FirestoreLiveStreamDoc;
      const videoId = String(data.videoId ?? docSnap.id);
      return {
        id: docSnap.id,
        videoId,
        title: String(data.title ?? 'Untitled Livestream'),
        channelTitle: String(data.channelTitle ?? 'Unknown Channel'),
        gameCategory: String(data.gameCategory ?? 'Gaming'),
        thumbnailUrl: resolvePrimaryThumbnailUrl(videoId, data.thumbnailUrl),
        status: String(data.status ?? 'live'),
        discoveredAtIso: toIsoString(data.discoveredAt),
        publishedAtIso: toIsoString(data.publishedAt),
        actualEndTimeIso: toIsoString(data.actualEndTime),
      };
    });

    if (!search) {
      return items;
    }

    return items.filter((item) =>
      `${item.title} ${item.channelTitle} ${item.gameCategory} ${item.videoId}`
        .toLowerCase()
        .includes(search)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function updateAdminStreamStatus(params: {
  videoId: string;
  status: AdminStreamStatus;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
  streamTitle?: string;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const streamsCol = APP_CONFIG.firestoreCollections.liveStreams;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const streamRef = doc(db, streamsCol, params.videoId);

  try {
    await updateDoc(streamRef, {
      status: params.status,
      moderatedAt: serverTimestamp(),
      moderatedBy: params.actorUid,
    });

    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'moderate_stream_status',
      targetType: 'live_stream',
      targetId: params.videoId,
      details: `Set stream "${params.streamTitle ?? params.videoId}" status to "${params.status}".`,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${streamsCol}/${params.videoId}`);
  }
}

export async function fetchAdminVideos(params?: {
  statusFilter?: string;
  search?: string;
  maxResults?: number;
}): Promise<AdminVideoItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.videos;
  const statusFilter = (params?.statusFilter ?? 'all').trim().toLowerCase();
  const search = (params?.search ?? '').trim().toLowerCase();
  const maxResults = Math.min(Math.max(params?.maxResults ?? 80, 1), 200);

  try {
    const q =
      statusFilter !== 'all'
        ? query(
            collection(db, col),
            where('status', '==', statusFilter),
            orderBy('publishedAt', 'desc'),
            limit(maxResults)
          )
        : query(collection(db, col), orderBy('publishedAt', 'desc'), limit(maxResults));

    const snap = await getDocs(q);
    const items: AdminVideoItem[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as FirestoreVideoDoc;
      const videoId = String(data.videoId ?? docSnap.id);
      return {
        id: docSnap.id,
        videoId,
        title: String(data.title ?? 'Gaming Video'),
        channelTitle: String(data.channelTitle ?? 'Gaming Creator'),
        gameCategory: String(data.gameCategory ?? 'Gaming'),
        thumbnailUrl: resolvePrimaryThumbnailUrl(videoId, data.thumbnailUrl),
        status: String(data.status ?? 'published'),
        source: String(data.source ?? 'completed_livestream'),
        publishedAtIso: toIsoString(data.publishedAt),
        archivedAtIso: toIsoString(data.archivedAt),
      };
    });

    if (!search) {
      return items;
    }

    return items.filter((item) =>
      `${item.title} ${item.channelTitle} ${item.gameCategory} ${item.videoId}`
        .toLowerCase()
        .includes(search)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function updateAdminVideoStatus(params: {
  videoId: string;
  status: AdminVideoStatus;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
  videoTitle?: string;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const videosCol = APP_CONFIG.firestoreCollections.videos;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const videoRef = doc(db, videosCol, params.videoId);

  try {
    await updateDoc(videoRef, {
      status: params.status,
      moderatedAt: serverTimestamp(),
      moderatedBy: params.actorUid,
    });

    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'moderate_video_status',
      targetType: 'video',
      targetId: params.videoId,
      details: `Set video "${params.videoTitle ?? params.videoId}" status to "${params.status}".`,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${videosCol}/${params.videoId}`);
  }
}

// ---------------------------------------------------------------------------
// Phase 4: Super Admin Community, Reviews & Reports Moderation
// ---------------------------------------------------------------------------

function normalizeReportReason(raw: unknown): ContentReportReason {
  const valid: ContentReportReason[] = [
    'spam',
    'harassment',
    'hate_or_abuse',
    'inappropriate',
    'misleading',
    'other',
  ];
  return valid.includes(raw as ContentReportReason)
    ? (raw as ContentReportReason)
    : 'other';
}

function normalizeReportStatus(raw: unknown): ContentReportStatus {
  const valid: ContentReportStatus[] = [
    'open',
    'under_review',
    'resolved_hidden',
    'resolved_removed',
    'dismissed',
  ];
  return valid.includes(raw as ContentReportStatus)
    ? (raw as ContentReportStatus)
    : 'open';
}

function normalizeReportTargetType(raw: unknown): ContentReportTargetType {
  if (raw === 'comment' || raw === 'review') return raw;
  return 'post';
}

export async function fetchOpenContentReportsCount(): Promise<number> {
  const db = getFirestoreDb();
  if (!db) return 0;

  const col = APP_CONFIG.firestoreCollections.contentReports;
  try {
    const snap = await getCountFromServer(
      query(collection(db, col), where('status', '==', 'open'), limit(100))
    );
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function fetchAdminCommunityPosts(params?: {
  statusFilter?: CommunityContentStatus | 'all';
  search?: string;
  maxResults?: number;
}): Promise<CommunityPostItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const statusFilter = params?.statusFilter ?? 'all';
  const search = (params?.search ?? '').trim().toLowerCase();
  const maxResults = Math.min(Math.max(params?.maxResults ?? 80, 1), 200);

  try {
    const q =
      statusFilter !== 'all'
        ? query(
            collection(db, col),
            where('status', '==', statusFilter),
            orderBy('createdAt', 'desc'),
            limit(maxResults)
          )
        : query(collection(db, col), orderBy('createdAt', 'desc'), limit(maxResults));

    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapCommunityPostDoc(d.id, d.data()));
    if (!search) return items;

    return items.filter((item) =>
      `${item.title} ${item.body} ${item.authorUsername} ${item.authorDisplayName} ${item.category} ${item.gameName}`
        .toLowerCase()
        .includes(search)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function moderateCommunityPost(params: {
  postId: string;
  status: CommunityContentStatus;
  reason?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
  postTitle?: string;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const moderationReason = sanitizePlainText(params.reason ?? '', 300, false);

  try {
    await updateDoc(doc(db, postsCol, params.postId), {
      status: params.status,
      moderationReason,
      moderatedBy: params.actorUid,
      moderatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const details = sanitizePlainText(
      `Set community post "${params.postTitle || params.postId}" status to "${params.status}"${moderationReason ? ` (${moderationReason})` : ''}.`,
      400,
      false
    );

    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'moderate_community_post',
      targetType: 'community_post',
      targetId: params.postId.slice(0, 180),
      details,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${postsCol}/${params.postId}`);
  }
}

export async function fetchAdminCommunityComments(params?: {
  statusFilter?: CommunityContentStatus | 'all';
  search?: string;
  maxResults?: number;
}): Promise<CommunityCommentItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const statusFilter = params?.statusFilter ?? 'all';
  const search = (params?.search ?? '').trim().toLowerCase();
  const maxResults = Math.min(Math.max(params?.maxResults ?? 60, 1), 100);

  try {
    const q = query(
      collectionGroup(db, 'comments'),
      orderBy('createdAt', 'desc'),
      limit(maxResults)
    );
    const snap = await getDocs(q);
    let items = snap.docs.map((d) => mapCommunityCommentDoc(d.id, d.data()));

    if (statusFilter !== 'all') {
      items = items.filter((item) => item.status === statusFilter);
    }

    if (!search) return items;

    return items.filter((item) =>
      `${item.body} ${item.authorUsername} ${item.authorDisplayName} ${item.postId}`
        .toLowerCase()
        .includes(search)
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('requires an index') || msg.includes('failed-precondition')) {
      throw new Error(
        'Comments collection-group index is not deployed yet. Deploy firestore.indexes.json to browse all comments.'
      );
    }
    handleFirestoreError(error, OperationType.LIST, 'comments');
  }
}

export async function moderateCommunityComment(params: {
  postId: string;
  commentId: string;
  currentStatus?: CommunityContentStatus;
  nextStatus: CommunityContentStatus;
  reason?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const postRef = doc(db, postsCol, params.postId);
  const commentRef = doc(db, postsCol, params.postId, 'comments', params.commentId);
  const moderationReason = sanitizePlainText(params.reason ?? '', 300, false);

  try {
    await runTransaction(db, async (tx) => {
      const [postSnap, commentSnap] = await Promise.all([
        tx.get(postRef),
        tx.get(commentRef),
      ]);
      if (!commentSnap.exists()) {
        throw new Error('Target comment no longer exists.');
      }

      const prevStatus = String(commentSnap.data().status ?? 'published');
      tx.update(commentRef, {
        status: params.nextStatus,
        moderationReason,
        moderatedBy: params.actorUid,
        moderatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (postSnap.exists()) {
        const postData = postSnap.data();
        const currentComments =
          typeof postData.commentCount === 'number'
            ? Math.max(0, postData.commentCount)
            : 0;
        const currentScore =
          typeof postData.engagementScore === 'number'
            ? Math.max(0, postData.engagementScore)
            : 0;

        if (prevStatus === 'published' && params.nextStatus !== 'published') {
          tx.update(postRef, {
            commentCount: Math.max(0, currentComments - 1),
            engagementScore: Math.max(0, currentScore - 2),
          });
        } else if (prevStatus !== 'published' && params.nextStatus === 'published') {
          tx.update(postRef, {
            commentCount: currentComments + 1,
            engagementScore: currentScore + 2,
          });
        }
      }
    });

    const details = sanitizePlainText(
      `Set comment "${params.commentId}" on post "${params.postId}" status to "${params.nextStatus}"${moderationReason ? ` (${moderationReason})` : ''}.`,
      400,
      false
    );

    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'moderate_community_comment',
      targetType: 'community_comment',
      targetId: params.commentId.slice(0, 180),
      details,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${postsCol}/${params.postId}/comments/${params.commentId}`
    );
  }
}

export async function fetchAdminGameReviews(params?: {
  statusFilter?: CommunityContentStatus | 'all';
  search?: string;
  maxResults?: number;
}): Promise<GameReviewItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const statusFilter = params?.statusFilter ?? 'all';
  const search = (params?.search ?? '').trim().toLowerCase();
  const maxResults = Math.min(Math.max(params?.maxResults ?? 80, 1), 200);

  try {
    const q =
      statusFilter !== 'all'
        ? query(
            collection(db, col),
            where('status', '==', statusFilter),
            orderBy('createdAt', 'desc'),
            limit(maxResults)
          )
        : query(collection(db, col), orderBy('createdAt', 'desc'), limit(maxResults));

    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapGameReviewDoc(d.id, d.data()));
    if (!search) return items;

    return items.filter((item) =>
      `${item.gameName} ${item.title} ${item.body} ${item.authorUsername} ${item.authorDisplayName}`
        .toLowerCase()
        .includes(search)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function moderateGameReview(params: {
  reviewId: string;
  status: CommunityContentStatus;
  reason?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
  gameName?: string;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const moderationReason = sanitizePlainText(params.reason ?? '', 300, false);

  try {
    await updateDoc(doc(db, col, params.reviewId), {
      status: params.status,
      moderationReason,
      moderatedBy: params.actorUid,
      moderatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const details = sanitizePlainText(
      `Set review "${params.reviewId}" (${params.gameName || 'Game'}) status to "${params.status}"${moderationReason ? ` (${moderationReason})` : ''}.`,
      400,
      false
    );

    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'moderate_game_review',
      targetType: 'game_review',
      targetId: params.reviewId.slice(0, 180),
      details,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${col}/${params.reviewId}`);
  }
}

export async function fetchAdminContentReports(params?: {
  statusFilter?: ContentReportStatus | 'resolved' | 'all';
  maxResults?: number;
}): Promise<ContentReportItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.contentReports;
  const statusFilter = params?.statusFilter ?? 'all';
  const maxResults = Math.min(Math.max(params?.maxResults ?? 80, 1), 100);

  try {
    const q =
      statusFilter !== 'all' && statusFilter !== 'resolved'
        ? query(
            collection(db, col),
            where('status', '==', statusFilter),
            orderBy('createdAt', 'desc'),
            limit(maxResults)
          )
        : query(collection(db, col), orderBy('createdAt', 'desc'), limit(maxResults));

    const snap = await getDocs(q);
    let items: ContentReportItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        reportId: String(data.reportId ?? d.id),
        targetType: normalizeReportTargetType(data.targetType),
        targetId: String(data.targetId ?? ''),
        parentId: String(data.parentId ?? ''),
        targetAuthorUid: String(data.targetAuthorUid ?? ''),
        targetAuthorName: String(data.targetAuthorName ?? ''),
        targetPreview: String(data.targetPreview ?? ''),
        reporterUid: String(data.reporterUid ?? ''),
        reporterUsername: String(data.reporterUsername ?? ''),
        reason: normalizeReportReason(data.reason),
        details: String(data.details ?? ''),
        status: normalizeReportStatus(data.status),
        resolutionNote: String(data.resolutionNote ?? ''),
        reviewedBy: String(data.reviewedBy ?? ''),
        reviewedAtIso: toIsoString(data.reviewedAt),
        createdAtIso: toIsoString(data.createdAt),
        updatedAtIso: toIsoString(data.updatedAt),
      };
    });

    if (statusFilter === 'resolved') {
      items = items.filter(
        (item) =>
          item.status === 'resolved_hidden' ||
          item.status === 'resolved_removed' ||
          item.status === 'dismissed'
      );
    }

    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function resolveContentReport(params: {
  report: ContentReportItem;
  nextReportStatus: ContentReportStatus;
  targetModerationStatus?: CommunityContentStatus;
  resolutionNote?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const reportsCol = APP_CONFIG.firestoreCollections.contentReports;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const resolutionNote = sanitizePlainText(params.resolutionNote ?? '', 400, false);

  try {
    if (params.targetModerationStatus) {
      if (params.report.targetType === 'post') {
        await moderateCommunityPost({
          postId: params.report.targetId,
          status: params.targetModerationStatus,
          reason: resolutionNote || `Moderated via report (${params.report.reason})`,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          actorRole: params.actorRole,
          postTitle: params.report.targetPreview.slice(0, 60),
        });
      } else if (params.report.targetType === 'comment' && params.report.parentId) {
        await moderateCommunityComment({
          postId: params.report.parentId,
          commentId: params.report.targetId,
          nextStatus: params.targetModerationStatus,
          reason: resolutionNote || `Moderated via report (${params.report.reason})`,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          actorRole: params.actorRole,
        });
      } else if (params.report.targetType === 'review') {
        await moderateGameReview({
          reviewId: params.report.targetId,
          status: params.targetModerationStatus,
          reason: resolutionNote || `Moderated via report (${params.report.reason})`,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          actorRole: params.actorRole,
        });
      }
    }

    await updateDoc(doc(db, reportsCol, params.report.id), {
      status: params.nextReportStatus,
      resolutionNote,
      reviewedBy: params.actorUid,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const details = sanitizePlainText(
      `Resolved ${params.report.targetType} report (${params.report.reason}) as "${params.nextReportStatus}"${resolutionNote ? ` — ${resolutionNote}` : ''}.`,
      400,
      false
    );

    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'resolve_content_report',
      targetType: 'content_report',
      targetId: params.report.id.slice(0, 180),
      details,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${reportsCol}/${params.report.id}`
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 4 Enhancement: Daily Trending Gaming Community Bots (Super Admin)
// ---------------------------------------------------------------------------

export const COMMUNITY_BOT_CONFIG_DOC_ID = 'settings';

export function createDefaultBotDiscoveryStats(): BotDiscoveryStats {
  return {
    sourcesScanned: 0,
    sourcesErrored: 0,
    headlinesCollected: 0,
    topicsAccepted: 0,
    topicsRejected: 0,
    gamesDiscoveredCount: 0,
    discoveredGames: [],
    trendingTopics: [],
    platformCounts: {},
    genreCounts: {},
    lastSuccessfulCollectionAtIso: '',
    feedErrors: [],
  };
}

export const DEFAULT_COMMUNITY_BOT_CONFIG: CommunityBotConfig = {
  masterEnabled: true,
  paused: false,
  bots: createDefaultBotToggles(),
  personaProfiles: createDefaultPersonaProfiles(),
  dailyPostLimit: 4,
  dailyReplyLimit: 4,
  maxBotRepliesPerThread: 3,
  lastTopicFetchAtIso: '',
  lastTopicFetchStatus: 'idle',
  lastRunDate: '',
  topicsCollectedToday: 0,
  postsCreatedToday: 0,
  repliesCreatedToday: 0,
  urlFetchCallsToday: 0,
  lastErrorMessage: '',
  lastQuotaStatus: 'ok',
  discoveryStats: createDefaultBotDiscoveryStats(),
  updatedAtIso: '',
  updatedBy: '',
  existsInFirestore: false,
};

function normalizeBotFetchStatus(raw: unknown): BotRunFetchStatus {
  if (
    raw === 'success' ||
    raw === 'partial' ||
    raw === 'error' ||
    raw === 'paused'
  ) {
    return raw;
  }
  return 'idle';
}

function normalizeBotQuotaStatus(raw: unknown): BotQuotaStatus {
  if (raw === 'warning' || raw === 'exceeded') return raw;
  return 'ok';
}

function normalizeBotTrendLabel(raw: unknown): BotTopicTrendLabel {
  if (
    raw === 'corroborated_trend' ||
    raw === 'official_or_major_event' ||
    raw === 'evergreen'
  ) {
    return raw;
  }
  return 'recent_gaming_news';
}

function normalizeCountMap(raw: unknown): Record<string, number> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = sanitizePlainText(k, 48, false);
    if (!cleanKey) continue;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[cleanKey] = Math.round(v);
    }
  }
  return out;
}

function normalizeDiscoveryStats(raw: unknown): BotDiscoveryStats {
  const defaults = createDefaultBotDiscoveryStats();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;

  const discoveredGames = Array.isArray(obj.discoveredGames)
    ? obj.discoveredGames
        .map((item) => (typeof item === 'string' ? sanitizePlainText(item, 80, false) : ''))
        .filter(Boolean)
        .slice(0, 24)
    : [];

  const trendingTopics: BotTrendingTopicSummary[] = Array.isArray(obj.trendingTopics)
    ? obj.trendingTopics
        .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
        .map((item) => ({
          title: typeof item.title === 'string' ? sanitizePlainText(item.title, 160, false) : '',
          gameName: typeof item.gameName === 'string' ? sanitizePlainText(item.gameName, 80, false) : '',
          sourceTitle: typeof item.sourceTitle === 'string' ? sanitizePlainText(item.sourceTitle, 80, false) : '',
          sourceCount:
            typeof item.sourceCount === 'number' && Number.isFinite(item.sourceCount)
              ? Math.max(1, Math.round(item.sourceCount))
              : 1,
          trendLabel: normalizeBotTrendLabel(item.trendLabel),
          platformTag: typeof item.platformTag === 'string' ? sanitizePlainText(item.platformTag, 40, false) : '',
          genreTag: typeof item.genreTag === 'string' ? sanitizePlainText(item.genreTag, 48, false) : '',
        }))
        .filter((item) => Boolean(item.title))
        .slice(0, 10)
    : [];

  const feedErrors = Array.isArray(obj.feedErrors)
    ? obj.feedErrors
        .map((item) => (typeof item === 'string' ? sanitizePlainText(item, 180, false) : ''))
        .filter(Boolean)
        .slice(0, 15)
    : [];

  return {
    sourcesScanned:
      typeof obj.sourcesScanned === 'number' && Number.isFinite(obj.sourcesScanned)
        ? Math.max(0, Math.round(obj.sourcesScanned))
        : 0,
    sourcesErrored:
      typeof obj.sourcesErrored === 'number' && Number.isFinite(obj.sourcesErrored)
        ? Math.max(0, Math.round(obj.sourcesErrored))
        : 0,
    headlinesCollected:
      typeof obj.headlinesCollected === 'number' && Number.isFinite(obj.headlinesCollected)
        ? Math.max(0, Math.round(obj.headlinesCollected))
        : 0,
    topicsAccepted:
      typeof obj.topicsAccepted === 'number' && Number.isFinite(obj.topicsAccepted)
        ? Math.max(0, Math.round(obj.topicsAccepted))
        : 0,
    topicsRejected:
      typeof obj.topicsRejected === 'number' && Number.isFinite(obj.topicsRejected)
        ? Math.max(0, Math.round(obj.topicsRejected))
        : 0,
    gamesDiscoveredCount:
      typeof obj.gamesDiscoveredCount === 'number' && Number.isFinite(obj.gamesDiscoveredCount)
        ? Math.max(0, Math.round(obj.gamesDiscoveredCount))
        : discoveredGames.length,
    discoveredGames,
    trendingTopics,
    platformCounts: normalizeCountMap(obj.platformCounts),
    genreCounts: normalizeCountMap(obj.genreCounts),
    lastSuccessfulCollectionAtIso: toIsoString(obj.lastSuccessfulCollectionAt),
    feedErrors,
  };
}

function normalizeBotPersonaId(raw: unknown): BotPersonaId {
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase() as BotPersonaId;
    if (BOT_PERSONA_IDS.includes(normalized)) {
      return normalized;
    }
  }
  return 'gamepulse';
}

function normalizeBotTopicStatus(raw: unknown): BotTopicStatus {
  if (
    raw === 'used' ||
    raw === 'rejected_duplicate' ||
    raw === 'rejected_stale' ||
    raw === 'rejected_irrelevant'
  ) {
    return raw;
  }
  return 'collected';
}

function normalizeBotActivityActionType(raw: unknown): BotActivityActionType {
  if (
    raw === 'bot_post' ||
    raw === 'bot_reply' ||
    raw === 'paused_skip' ||
    raw === 'error'
  ) {
    return raw;
  }
  return 'topic_fetch';
}

export async function fetchCommunityBotConfig(): Promise<CommunityBotConfig> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.communityBotConfig;
  const path = `${col}/${COMMUNITY_BOT_CONFIG_DOC_ID}`;

  try {
    const snap = await getDoc(doc(db, col, COMMUNITY_BOT_CONFIG_DOC_ID));
    if (!snap.exists()) {
      return {
        ...DEFAULT_COMMUNITY_BOT_CONFIG,
        bots: createDefaultBotToggles(),
        personaProfiles: createDefaultPersonaProfiles(),
        discoveryStats: createDefaultBotDiscoveryStats(),
      };
    }

    const data = snap.data();
    const rawBots =
      typeof data.bots === 'object' && data.bots !== null
        ? (data.bots as Record<string, unknown>)
        : {};
    const rawProfiles =
      typeof data.personaProfiles === 'object' && data.personaProfiles !== null
        ? (data.personaProfiles as Record<string, unknown>)
        : {};

    const bots = createDefaultBotToggles();
    const personaProfiles = createDefaultPersonaProfiles();

    for (const id of BOT_PERSONA_IDS) {
      bots[id] = rawBots[id] !== false;
      const entry =
        typeof rawProfiles[id] === 'object' && rawProfiles[id] !== null
          ? (rawProfiles[id] as Record<string, unknown>)
          : {};
      const defaultPersona = BOT_PERSONAS[id];
      const cleanName =
        typeof entry.displayName === 'string'
          ? sanitizePlainText(entry.displayName, 40, false)
          : '';
      const cleanBio =
        typeof entry.bio === 'string'
          ? sanitizePlainText(entry.bio, 240, false)
          : '';
      personaProfiles[id] = {
        displayName: cleanName.length >= 2 ? cleanName : defaultPersona.displayName,
        bio: cleanBio || defaultPersona.bio,
        avatarUrl: sanitizeHttpsUrl(entry.avatarUrl) || defaultPersona.defaultAvatarUrl,
      };
    }

    return {
      masterEnabled:
        typeof data.masterEnabled === 'boolean'
          ? data.masterEnabled
          : DEFAULT_COMMUNITY_BOT_CONFIG.masterEnabled,
      paused: Boolean(data.paused),
      bots,
      personaProfiles,
      dailyPostLimit:
        typeof data.dailyPostLimit === 'number'
          ? Math.min(12, Math.max(1, Math.round(data.dailyPostLimit)))
          : DEFAULT_COMMUNITY_BOT_CONFIG.dailyPostLimit,
      dailyReplyLimit:
        typeof data.dailyReplyLimit === 'number'
          ? Math.min(12, Math.max(0, Math.round(data.dailyReplyLimit)))
          : DEFAULT_COMMUNITY_BOT_CONFIG.dailyReplyLimit,
      maxBotRepliesPerThread:
        typeof data.maxBotRepliesPerThread === 'number'
          ? Math.min(3, Math.max(1, Math.round(data.maxBotRepliesPerThread)))
          : DEFAULT_COMMUNITY_BOT_CONFIG.maxBotRepliesPerThread,
      lastTopicFetchAtIso: toIsoString(data.lastTopicFetchAt),
      lastTopicFetchStatus: normalizeBotFetchStatus(data.lastTopicFetchStatus),
      lastRunDate: String(data.lastRunDate ?? ''),
      topicsCollectedToday:
        typeof data.topicsCollectedToday === 'number'
          ? Math.max(0, data.topicsCollectedToday)
          : 0,
      postsCreatedToday:
        typeof data.postsCreatedToday === 'number'
          ? Math.max(0, data.postsCreatedToday)
          : 0,
      repliesCreatedToday:
        typeof data.repliesCreatedToday === 'number'
          ? Math.max(0, data.repliesCreatedToday)
          : 0,
      urlFetchCallsToday:
        typeof data.urlFetchCallsToday === 'number'
          ? Math.max(0, data.urlFetchCallsToday)
          : 0,
      lastErrorMessage: String(data.lastErrorMessage ?? ''),
      lastQuotaStatus: normalizeBotQuotaStatus(data.lastQuotaStatus),
      discoveryStats: normalizeDiscoveryStats(data.discoveryStats),
      updatedAtIso: toIsoString(data.updatedAt),
      updatedBy: String(data.updatedBy ?? ''),
      existsInFirestore: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCommunityBotConfig(params: {
  masterEnabled: boolean;
  paused: boolean;
  bots: Record<BotPersonaId, boolean>;
  personaProfiles?: Record<BotPersonaId, BotPersonaProfileOverride>;
  dailyPostLimit: number;
  dailyReplyLimit: number;
  maxBotRepliesPerThread: number;
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
}): Promise<CommunityBotConfig> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.communityBotConfig;
  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  const docRef = doc(db, col, COMMUNITY_BOT_CONFIG_DOC_ID);
  const path = `${col}/${COMMUNITY_BOT_CONFIG_DOC_ID}`;

  const rawPostLimit = Number.isFinite(params.dailyPostLimit) ? params.dailyPostLimit : 4;
  const rawReplyLimit = Number.isFinite(params.dailyReplyLimit) ? params.dailyReplyLimit : 4;
  const rawMaxThreadReplies = Number.isFinite(params.maxBotRepliesPerThread)
    ? params.maxBotRepliesPerThread
    : 3;

  const dailyPostLimit = Math.min(12, Math.max(1, Math.round(rawPostLimit)));
  const dailyReplyLimit = Math.min(12, Math.max(0, Math.round(rawReplyLimit)));
  const maxBotRepliesPerThread = Math.min(
    3,
    Math.max(1, Math.round(rawMaxThreadReplies))
  );

  const cleanBots = createDefaultBotToggles();
  const cleanProfiles = createDefaultPersonaProfiles();

  for (const id of BOT_PERSONA_IDS) {
    cleanBots[id] = params.bots[id] !== false;
    const rawProfile = params.personaProfiles?.[id];
    const defaultPersona = BOT_PERSONAS[id];
    const cleanName = rawProfile
      ? sanitizePlainText(rawProfile.displayName, 40, false)
      : '';
    const cleanBio = rawProfile
      ? sanitizePlainText(rawProfile.bio, 240, false)
      : defaultPersona.bio;
    cleanProfiles[id] = {
      displayName: cleanName.length >= 2 ? cleanName : defaultPersona.displayName,
      bio: cleanBio,
      avatarUrl: rawProfile ? sanitizeHttpsUrl(rawProfile.avatarUrl) : '',
    };
  }

  let existingExists = false;
  try {
    const existingSnap = await getDoc(docRef);
    existingExists = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const settingsFields = {
    masterEnabled: Boolean(params.masterEnabled),
    paused: Boolean(params.paused),
    bots: cleanBots,
    personaProfiles: cleanProfiles,
    dailyPostLimit,
    dailyReplyLimit,
    maxBotRepliesPerThread,
    updatedAt: serverTimestamp(),
    updatedBy: params.actorUid,
  };

  if (existingExists) {
    try {
      await updateDoc(docRef, settingsFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(docRef, {
        ...settingsFields,
        lastTopicFetchAt: null,
        lastTopicFetchStatus: 'idle',
        lastRunDate: '',
        topicsCollectedToday: 0,
        postsCreatedToday: 0,
        repliesCreatedToday: 0,
        urlFetchCallsToday: 0,
        lastErrorMessage: '',
        lastQuotaStatus: 'ok',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const enabledCount = BOT_PERSONA_IDS.filter((key) => cleanBots[key]).length;
  const enabledList = BOT_PERSONA_IDS.filter((key) => cleanBots[key]).join(', ');
  const details = sanitizePlainText(
    `Updated community bots (master: ${params.masterEnabled ? 'on' : 'off'}, paused: ${params.paused ? 'yes' : 'no'}, active: ${enabledCount}/${BOT_PERSONA_IDS.length} [${enabledList || 'none'}], limits: ${dailyPostLimit} posts / ${dailyReplyLimit} replies / ${maxBotRepliesPerThread} per thread).`,
    400,
    false
  );

  try {
    await addDoc(collection(db, auditCol), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail.trim(),
      actorRole: params.actorRole,
      action: 'update_community_bot_config',
      targetType: 'community_bot_config',
      targetId: COMMUNITY_BOT_CONFIG_DOC_ID,
      details,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, auditCol);
  }

  return await fetchCommunityBotConfig();
}

export async function fetchAdminCommunityBotTopics(
  maxResults = 40
): Promise<CommunityBotTopicItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.communityBotTopics;
  const clamped = Math.min(Math.max(maxResults, 1), 100);

  try {
    const snap = await getDocs(
      query(collection(db, col), orderBy('retrievedAt', 'desc'), limit(clamped))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        topicId: String(data.topicId ?? d.id),
        title: String(data.title ?? 'Untitled Topic'),
        sourceTitle: String(data.sourceTitle ?? ''),
        sourceUrl: sanitizeHttpsUrl(data.sourceUrl),
        publishedAtIso: toIsoString(data.publishedAt),
        retrievedDate: String(data.retrievedDate ?? ''),
        retrievedAtIso: toIsoString(data.retrievedAt),
        category: String(data.category ?? 'General Gaming') as CommunityCategory,
        botId: normalizeBotPersonaId(data.botId),
        gameSlug: String(data.gameSlug ?? ''),
        gameName: String(data.gameName ?? ''),
        platformTag: String(data.platformTag ?? ''),
        genreTag: String(data.genreTag ?? ''),
        trendLabel: normalizeBotTrendLabel(
          data.isEvergreen ? 'evergreen' : data.trendLabel
        ),
        corroborationCount:
          typeof data.corroborationCount === 'number' &&
          Number.isFinite(data.corroborationCount)
            ? Math.max(1, Math.round(data.corroborationCount))
            : 1,
        qualityScore:
          typeof data.qualityScore === 'number' && Number.isFinite(data.qualityScore)
            ? Math.max(0, Math.round(data.qualityScore))
            : 0,
        rejectionReason: String(data.rejectionReason ?? ''),
        isEvergreen: Boolean(data.isEvergreen),
        status: normalizeBotTopicStatus(data.status),
        usedPostId: String(data.usedPostId ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function fetchAdminCommunityBotActivity(
  maxResults = 40
): Promise<CommunityBotActivityItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.communityBotActivity;
  const clamped = Math.min(Math.max(maxResults, 1), 100);

  try {
    const snap = await getDocs(
      query(collection(db, col), orderBy('createdAt', 'desc'), limit(clamped))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = String(data.status ?? 'success');
      const status: 'success' | 'skipped' | 'error' =
        rawStatus === 'skipped' || rawStatus === 'error' ? rawStatus : 'success';

      return {
        id: d.id,
        activityId: String(data.activityId ?? d.id),
        runDate: String(data.runDate ?? ''),
        actionType: normalizeBotActivityActionType(data.actionType),
        botId: String(data.botId ?? 'system'),
        summary: String(data.summary ?? ''),
        postId: String(data.postId ?? ''),
        topicId: String(data.topicId ?? ''),
        urlFetchCalls:
          typeof data.urlFetchCalls === 'number' ? Math.max(0, data.urlFetchCalls) : 0,
        status,
        errorMessage: String(data.errorMessage ?? ''),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function fetchAdminBotPosts(
  maxResults = 60
): Promise<CommunityPostItem[]> {
  const posts = await fetchAdminCommunityPosts({
    statusFilter: 'all',
    maxResults: Math.min(Math.max(maxResults, 1), 150),
  });
  return posts.filter((post) => post.isBot);
}
