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
  FirestoreVideoDoc,
  VideoFilterState,
  VideoRecord,
} from '../types';
import { matchGameSlug, parseFirestoreTimestamp } from '../utils/gameMatch';
import { resolvePrimaryThumbnailUrl } from '../utils/youtubeThumbnails';
import { APP_CONFIG } from './config';

const COLLECTION_PATH = APP_CONFIG.firestoreCollections.videos;
export const DEFAULT_VIDEOS_LIMIT = 50;

export function isPublishedVideoStatus(status: string | undefined): boolean {
  const normalized = (status ?? '').trim().toLowerCase();
  return normalized === 'published' || normalized === '';
}

export function mapFirestoreDocToVideo(
  docId: string,
  raw: FirestoreVideoDoc
): VideoRecord {
  const videoId = (raw.videoId && raw.videoId.trim()) || docId;
  const publishedAt = parseFirestoreTimestamp(raw.publishedAt);
  const actualStartTime = parseFirestoreTimestamp(raw.actualStartTime);
  const actualEndTime = parseFirestoreTimestamp(raw.actualEndTime);
  const archivedAt = parseFirestoreTimestamp(raw.archivedAt);
  const gameCategory = (raw.gameCategory && raw.gameCategory.trim()) || 'Gaming';

  return {
    id: docId,
    videoId,
    title: (raw.title && raw.title.trim()) || 'Gaming Video',
    channelId: raw.channelId?.trim() || '',
    channelTitle: (raw.channelTitle && raw.channelTitle.trim()) || 'Gaming Creator',
    gameCategory,
    matchedGameSlug: matchGameSlug(gameCategory),
    thumbnailUrl: resolvePrimaryThumbnailUrl(videoId, raw.thumbnailUrl),
    videoUrl:
      raw.videoUrl?.trim() ||
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
    publishedAt,
    actualStartTime,
    actualEndTime,
    archivedAt,
    publishedAtIso: publishedAt ? publishedAt.toISOString() : '',
    actualEndTimeIso: actualEndTime ? actualEndTime.toISOString() : '',
    archivedAtIso: archivedAt ? archivedAt.toISOString() : '',
    status: (raw.status && raw.status.trim()) || 'published',
    source: (raw.source && raw.source.trim()) || 'completed_livestream',
    origin: 'firestore',
  };
}

export interface VideosQueryPage {
  videos: VideoRecord[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const VIDEOS_CACHE_TTL_MS = 60_000;

export class FirestoreVideosService {
  private initialCache: {
    limit: number;
    fetchedAt: number;
    result: VideosQueryPage;
  } | null = null;
  private inFlightInitial: Promise<VideosQueryPage> | null = null;

  isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  /**
   * Fetches published gaming videos from the `videos` collection ordered by publication date.
   * All list queries constrain `status == 'published'` to satisfy strict Firestore rules
   * and require the `(status ASC, publishedAt DESC)` composite index on `videos`.
   */
  async fetchVideos(
    pageLimit = DEFAULT_VIDEOS_LIMIT,
    cursor: QueryDocumentSnapshot<DocumentData> | null = null,
    forceRefresh = false
  ): Promise<VideosQueryPage> {
    const safeLimit = Math.min(Math.max(pageLimit, 1), 50);

    if (!cursor && !forceRefresh) {
      if (
        this.initialCache &&
        this.initialCache.limit === safeLimit &&
        Date.now() - this.initialCache.fetchedAt < VIDEOS_CACHE_TTL_MS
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

    const runQuery = async (): Promise<VideosQueryPage> => {
      await validateFirestoreConnection();
      const colRef = collection(db, COLLECTION_PATH);
      const q = cursor
        ? query(
            colRef,
            where('status', '==', 'published'),
            orderBy('publishedAt', 'desc'),
            startAfter(cursor),
            limit(safeLimit)
          )
        : query(
            colRef,
            where('status', '==', 'published'),
            orderBy('publishedAt', 'desc'),
            limit(safeLimit)
          );

      const snapshot = await getDocs(q);

      const videos = snapshot.docs
        .map((docSnap) =>
          mapFirestoreDocToVideo(
            docSnap.id,
            docSnap.data() as FirestoreVideoDoc
          )
        )
        .filter((video) => isPublishedVideoStatus(video.status));

      const lastCursor =
        snapshot.docs.length > 0
          ? snapshot.docs[snapshot.docs.length - 1]
          : null;

      const pageResult: VideosQueryPage = {
        videos,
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
   * Fetches a single published video document by YouTube video ID (`videos/{videoId}`).
   */
  async fetchVideoByVideoId(videoId: string): Promise<VideoRecord | null> {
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
      const mapped = mapFirestoreDocToVideo(
        snap.id,
        snap.data() as FirestoreVideoDoc
      );
      return isPublishedVideoStatus(mapped.status) ? mapped : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
  }

  /**
   * Client-side filtering and sorting over loaded gaming videos.
   */
  filterAndSortVideos(
    videos: VideoRecord[],
    filters: VideoFilterState
  ): VideoRecord[] {
    const q = filters.searchQuery.trim().toLowerCase();

    const filtered = videos.filter((item) => {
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
          `${item.title} ${item.channelTitle} ${item.gameCategory} ${item.countryName ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (filters.sortBy === 'latest_archived') {
        return (
          (b.archivedAt?.getTime() ?? b.actualEndTime?.getTime() ?? b.publishedAt?.getTime() ?? 0) -
          (a.archivedAt?.getTime() ?? a.actualEndTime?.getTime() ?? a.publishedAt?.getTime() ?? 0)
        );
      }
      if (filters.sortBy === 'latest_published') {
        return (
          (b.publishedAt?.getTime() ?? b.archivedAt?.getTime() ?? 0) -
          (a.publishedAt?.getTime() ?? a.archivedAt?.getTime() ?? 0)
        );
      }
      return a.title.localeCompare(b.title);
    });
  }
}

export const firestoreVideosService = new FirestoreVideosService();
