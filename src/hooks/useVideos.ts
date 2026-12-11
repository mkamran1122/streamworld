import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import {
  DEFAULT_VIDEOS_LIMIT,
  firestoreVideosService,
} from '../services/firestoreVideosService';
import { discoveryService } from '../services/youtubeService';
import type { StreamItem, VideoRecord } from '../types';
import { resolvePrimaryThumbnailUrl } from '../utils/youtubeThumbnails';

function mapCatalogVodToVideoRecord(item: StreamItem): VideoRecord {
  return {
    id: item.id,
    videoId: item.youtubeVideoId,
    title: item.title,
    channelId: item.creatorId,
    channelTitle: item.channelName,
    gameCategory: item.gameName,
    matchedGameSlug: item.gameSlug,
    thumbnailUrl: resolvePrimaryThumbnailUrl(item.youtubeVideoId, item.thumbnailUrl),
    videoUrl: item.youtubeUrl,
    publishedAt: null,
    actualStartTime: null,
    actualEndTime: null,
    archivedAt: null,
    publishedAtIso: '',
    actualEndTimeIso: '',
    archivedAtIso: '',
    publishedLabel: item.publishedLabel,
    durationLabel: item.durationLabel,
    description: item.description,
    countryCode: item.countryCode,
    countryName: item.countryName,
    language: item.language,
    status: 'published',
    source: 'featured_highlight',
    origin: 'catalog',
  };
}

export interface UseVideosResult {
  videos: VideoRecord[];
  archivedVideos: VideoRecord[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  isConfigured: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

export function useVideos(enabled = true): UseVideosResult {
  const [firestoreVideos, setFirestoreVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCursor, setLastCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const configured = firestoreVideosService.isConfigured();
  const hasFetchedRef = useRef<boolean>(false);

  const fetchInitial = useCallback(
    async (forceRefresh = false) => {
      hasFetchedRef.current = true;
      if (!configured) {
        setFirestoreVideos([]);
        setHasMore(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const result = await firestoreVideosService.fetchVideos(
          DEFAULT_VIDEOS_LIMIT,
          null,
          forceRefresh
        );
        setFirestoreVideos(result.videos);
        setLastCursor(result.lastCursor);
        setHasMore(result.hasMore);
      } catch (err) {
        setError(parseFirestoreErrorMessage(err));
        setFirestoreVideos([]);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    },
    [configured]
  );

  const refresh = useCallback(() => fetchInitial(true), [fetchInitial]);

  const loadMore = useCallback(async () => {
    if (!lastCursor || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const result = await firestoreVideosService.fetchVideos(
        DEFAULT_VIDEOS_LIMIT,
        lastCursor
      );
      setFirestoreVideos((prev) => {
        const seen = new Set(prev.map((item) => item.videoId));
        const next = result.videos.filter((item) => !seen.has(item.videoId));
        return [...prev, ...next];
      });
      setLastCursor(result.lastCursor);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, lastCursor, loadingMore]);

  useEffect(() => {
    if (!enabled || hasFetchedRef.current) return;
    void fetchInitial(false);
  }, [enabled, fetchInitial]);

  // Combine archived Firestore videos with preserved catalog highlights without duplicates.
  // Real Firestore records always take precedence when sharing a YouTube videoId.
  const videos = useMemo(() => {
    const seenVideoIds = new Set(firestoreVideos.map((v) => v.videoId));
    const catalogExtras = discoveryService
      .getTrendingVideos()
      .filter((item) => !seenVideoIds.has(item.youtubeVideoId))
      .map(mapCatalogVodToVideoRecord);

    return [...firestoreVideos, ...catalogExtras];
  }, [firestoreVideos]);

  return {
    videos,
    archivedVideos: firestoreVideos,
    loading,
    loadingMore,
    error,
    hasMore,
    isConfigured: configured,
    refresh,
    loadMore,
  };
}
