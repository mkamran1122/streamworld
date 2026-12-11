import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import {
  DEFAULT_FIRESTORE_LIMIT,
  firestoreStreamsService,
} from '../services/firestoreStreamsService';
import type { LiveStreamRecord } from '../types';

export interface UseLiveStreamsResult {
  streams: LiveStreamRecord[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  isConfigured: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

export function useLiveStreams(enabled = true): UseLiveStreamsResult {
  const [streams, setStreams] = useState<LiveStreamRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCursor, setLastCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const configured = firestoreStreamsService.isConfigured();
  const hasFetchedRef = useRef<boolean>(false);

  const fetchInitial = useCallback(async (forceRefresh = false) => {
    hasFetchedRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const result = await firestoreStreamsService.fetchLiveStreams(
        DEFAULT_FIRESTORE_LIMIT,
        null,
        forceRefresh
      );
      setStreams(result.streams);
      setLastCursor(result.lastCursor);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
      setStreams([]);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => fetchInitial(true), [fetchInitial]);

  const loadMore = useCallback(async () => {
    if (!lastCursor || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const result = await firestoreStreamsService.fetchLiveStreams(
        DEFAULT_FIRESTORE_LIMIT,
        lastCursor
      );
      setStreams((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const next = result.streams.filter((item) => !seen.has(item.id));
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

  return {
    streams,
    loading,
    loadingMore,
    error,
    hasMore,
    isConfigured: configured,
    refresh,
    loadMore,
  };
}
