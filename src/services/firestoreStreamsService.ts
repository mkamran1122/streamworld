import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  getFirestoreDb,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  validateFirestoreConnection,
} from '../lib/firebase';
import type {
  FirestoreLiveStreamDoc,
  LiveStreamFilterState,
  LiveStreamRecord,
} from '../types';
import {
  matchGameSlug,
  parseFirestoreTimestamp,
} from '../utils/gameMatch';
import { resolvePrimaryThumbnailUrl } from '../utils/youtubeThumbnails';
import { APP_CONFIG } from './config';

const COLLECTION_PATH = APP_CONFIG.firestoreCollections.liveStreams;
export const DEFAULT_FIRESTORE_LIMIT = 50;

export function isActiveLiveStatus(status: string | undefined): boolean {
  const normalized = (status ?? '').trim().toLowerCase();
  return (
    normalized !== 'ended' &&
    normalized !== 'unavailable' &&
    normalized !== 'private' &&
    normalized !== 'deleted' &&
    normalized !== 'hidden' &&
    normalized !== 'moderated'
  );
}

export function mapFirestoreDocToLiveStream(
  docId: string,
  raw: FirestoreLiveStreamDoc
): LiveStreamRecord {
  const videoId = (raw.videoId && raw.videoId.trim()) || docId;
  const discoveredAt = parseFirestoreTimestamp(raw.discoveredAt);
  const publishedAt = parseFirestoreTimestamp(raw.publishedAt);
  const gameCategory = (raw.gameCategory && raw.gameCategory.trim()) || 'Gaming';

  return {
    id: docId,
    videoId,
    title: (raw.title && raw.title.trim()) || 'Untitled Livestream',
    channelId: raw.channelId?.trim() || '',
    channelTitle: (raw.channelTitle && raw.channelTitle.trim()) || 'Unknown Channel',
    gameCategory,
    matchedGameSlug: matchGameSlug(gameCategory),
    thumbnailUrl: resolvePrimaryThumbnailUrl(videoId, raw.thumbnailUrl),
    videoUrl:
      raw.videoUrl?.trim() || `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
    status: (raw.status && raw.status.trim()) || 'live',
    discoveredAt,
    publishedAt,
    discoveredAtIso: discoveredAt ? discoveredAt.toISOString() : '',
    publishedAtIso: publishedAt ? publishedAt.toISOString() : '',
  };
}

export interface LiveStreamsQueryPage {
  streams: LiveStreamRecord[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const LIVE_STREAMS_CACHE_TTL_MS = 60_000;

export class FirestoreStreamsService {
  private initialCache: {
    limit: number;
    fetchedAt: number;
    result: LiveStreamsQueryPage;
  } | null = null;
  private inFlightInitial: Promise<LiveStreamsQueryPage> | null = null;

  isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  /**
   * Fetches active livestream records from `live_streams` ordered by latest discovery.
   * Ended and unavailable streams are excluded from active live stream results.
   */
  async fetchLiveStreams(
    pageLimit = DEFAULT_FIRESTORE_LIMIT,
    cursor: QueryDocumentSnapshot<DocumentData> | null = null,
    forceRefresh = false
  ): Promise<LiveStreamsQueryPage> {
    const safeLimit = Math.min(Math.max(pageLimit, 1), 50);

    if (!cursor && !forceRefresh) {
      if (
        this.initialCache &&
        this.initialCache.limit === safeLimit &&
        Date.now() - this.initialCache.fetchedAt < LIVE_STREAMS_CACHE_TTL_MS
      ) {
        return this.initialCache.result;
      }
      if (this.inFlightInitial) {
        return this.inFlightInitial;
      }
    }

    const db = getFirestoreDb();
    if (!db) {
      throw new Error('Content service environment variables are missing.');
    }

    const runQuery = async (): Promise<LiveStreamsQueryPage> => {
      await validateFirestoreConnection();
      const colRef = collection(db, COLLECTION_PATH);
      const q = cursor
        ? query(
            colRef,
            orderBy('discoveredAt', 'desc'),
            startAfter(cursor),
            limit(safeLimit)
          )
        : query(colRef, orderBy('discoveredAt', 'desc'), limit(safeLimit));

      let snapshot;
      try {
        snapshot = await getDocs(q);
      } catch (primaryErr) {
        const msg =
          primaryErr instanceof Error ? primaryErr.message.toLowerCase() : '';
        if (!cursor && msg.includes('missing or insufficient permissions')) {
          const statusQuery = query(
            colRef,
            where('status', '==', 'live'),
            limit(safeLimit)
          );
          snapshot = await getDocs(statusQuery);
        } else {
          throw primaryErr;
        }
      }

      const streams = snapshot.docs
        .map((docSnap) =>
          mapFirestoreDocToLiveStream(
            docSnap.id,
            docSnap.data() as FirestoreLiveStreamDoc
          )
        )
        .filter((stream) => isActiveLiveStatus(stream.status))
        .sort(
          (a, b) =>
            (b.discoveredAt?.getTime() ?? 0) - (a.discoveredAt?.getTime() ?? 0)
        );

      const lastCursor =
        snapshot.docs.length > 0
          ? snapshot.docs[snapshot.docs.length - 1]
          : null;

      const pageResult: LiveStreamsQueryPage = {
        streams,
        lastCursor,
        hasMore: snapshot.docs.length === safeLimit,
      };

      if (!cursor) {
        this.initialCache = {
          limit: safeLimit,
          fetchedAt: Date.now(),
          result: pageResult,
        };
      }

      return pageResult;
    };

    try {
      if (!cursor) {
        const pending = runQuery().finally(() => {
          if (this.inFlightInitial === pending) {
            this.inFlightInitial = null;
          }
        });
        this.inFlightInitial = pending;
        return await pending;
      }
      return await runQuery();
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_PATH);
    }
  }

  /**
   * Fetches a single livestream document by YouTube video ID (`live_streams/{videoId}`).
   */
  async fetchLiveStreamByVideoId(
    videoId: string
  ): Promise<LiveStreamRecord | null> {
    const db = getFirestoreDb();
    if (!db) {
      throw new Error('Content service environment variables are missing.');
    }

    const docPath = `${COLLECTION_PATH}/${videoId}`;
    try {
      const snap = await getDoc(doc(db, COLLECTION_PATH, videoId));
      if (!snap.exists()) {
        return null;
      }
      return mapFirestoreDocToLiveStream(
        snap.id,
        snap.data() as FirestoreLiveStreamDoc
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
  }

  /**
   * Client-side filtering and sorting over bounded livestream results.
   */
  filterAndSortStreams(
    streams: LiveStreamRecord[],
    filters: LiveStreamFilterState
  ): LiveStreamRecord[] {
    const q = filters.searchQuery.trim().toLowerCase();

    const filtered = streams.filter((item) => {
      if (!isActiveLiveStatus(item.status)) {
        return false;
      }

      if (filters.gameCategory !== 'all') {
        if (filters.gameCategory === '__general__') {
          if (item.matchedGameSlug) {
            return false;
          }
        } else {
          const filterSlug = matchGameSlug(filters.gameCategory);
          const itemSlug =
            item.matchedGameSlug ?? matchGameSlug(item.gameCategory);
          if (filterSlug) {
            if (itemSlug !== filterSlug) return false;
          } else if (
            item.gameCategory.toLowerCase() !== filters.gameCategory.toLowerCase()
          ) {
            return false;
          }
        }
      }

      if (q) {
        const haystack =
          `${item.title} ${item.channelTitle} ${item.gameCategory}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (filters.sortBy === 'latest_discovery') {
        return (b.discoveredAt?.getTime() ?? 0) - (a.discoveredAt?.getTime() ?? 0);
      }
      if (filters.sortBy === 'latest_published') {
        return (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0);
      }
      return a.title.localeCompare(b.title);
    });
  }
}

export const firestoreStreamsService = new FirestoreStreamsService();
