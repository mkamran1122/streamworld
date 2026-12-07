import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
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
  FirestoreLiveStreamDoc,
  FirestoreUserDoc,
  FirestoreVideoDoc,
} from '../types';
import { resolvePrimaryThumbnailUrl } from '../utils/youtubeThumbnails';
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
