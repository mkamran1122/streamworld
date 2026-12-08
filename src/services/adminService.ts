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
  mapCommunityCommentDoc,
  mapCommunityPostDoc,
  mapGameReviewDoc,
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
  return parseFirestoreErrorMessage(error);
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
