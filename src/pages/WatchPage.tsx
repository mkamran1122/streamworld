import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Gamepad2,
  Globe2,
  Play,
  Radio,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement } from '../contexts/EngagementContext';
import type { UseLiveStreamsResult } from '../hooks/useLiveStreams';
import type { UseVideosResult } from '../hooks/useVideos';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { firestoreStreamsService } from '../services/firestoreStreamsService';
import { firestoreVideosService } from '../services/firestoreVideosService';
import { discoveryService } from '../services/youtubeService';
import type { LiveStreamRecord, PageRoute, VideoRecord } from '../types';
import {
  buildCreatorKey,
  buildCreatorTargetFromCatalogItem,
  buildCreatorTargetFromStream,
  buildCreatorTargetFromVideo,
} from '../utils/creatorIdentity';
import { formatPublicDate } from '../utils/format';
import { doesRecordMatchGame, matchGameSlug } from '../utils/gameMatch';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from '../components/ArtworkMedia';
import {
  FollowCreatorButton,
  WatchlistButton,
} from '../components/EngagementButtons';
import {
  FirestoreErrorState,
  LiveStreamCard,
} from '../components/LiveStreamCard';
import { SeoHead } from '../components/SeoHead';
import { StreamCard } from '../components/StreamCard';
import { VideoCard } from '../components/VideoCard';

interface WatchPageProps {
  streamId: string;
  liveState: UseLiveStreamsResult;
  videosState: UseVideosResult;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
}

export function WatchPage({
  streamId,
  liveState,
  videosState,
  onNavigate,
  onWatch,
}: WatchPageProps) {
  const { user } = useAuth();
  const { recordWatch } = useEngagement();
  const recordedWatchRef = useRef<string>('');
  const [playerMode, setPlayerMode] = useState<'embed' | 'preview'>('embed');
  const [directLive, setDirectLive] = useState<LiveStreamRecord | null>(null);
  const [directVideo, setDirectVideo] = useState<VideoRecord | null>(null);
  const [directLoading, setDirectLoading] = useState<boolean>(false);
  const [directError, setDirectError] = useState<string | null>(null);

  const loadedVideo = useMemo(
    () =>
      videosState.videos.find(
        (v) => v.videoId === streamId || v.id === streamId
      ) ?? null,
    [videosState.videos, streamId]
  );

  const loadedLiveStream = useMemo(
    () =>
      liveState.streams.find(
        (s) => s.videoId === streamId || s.id === streamId
      ) ?? null,
    [liveState.streams, streamId]
  );

  const catalogItem = useMemo(
    () => discoveryService.getItemById(streamId) ?? null,
    [streamId]
  );

  useEffect(() => {
    let cancelled = false;

    if (
      loadedVideo ||
      loadedLiveStream ||
      catalogItem ||
      liveState.loading ||
      videosState.loading
    ) {
      setDirectVideo(null);
      setDirectLive(null);
      setDirectError(null);
      setDirectLoading(false);
      return;
    }

    if (!firestoreStreamsService.isConfigured()) {
      return;
    }

    setDirectLoading(true);
    setDirectError(null);

    void (async () => {
      try {
        const videoDoc = await firestoreVideosService.fetchVideoByVideoId(streamId);
        if (!cancelled && videoDoc) {
          setDirectVideo(videoDoc);
          return;
        }
        const liveDoc = await firestoreStreamsService.fetchLiveStreamByVideoId(streamId);
        if (!cancelled && liveDoc) {
          setDirectLive(liveDoc);
        }
      } catch (err) {
        if (!cancelled) {
          setDirectError(parseFirestoreErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setDirectLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    loadedVideo,
    loadedLiveStream,
    catalogItem,
    liveState.loading,
    videosState.loading,
    streamId,
  ]);

  // Prefer archived Video record if the stream has ended and been published to `videos`
  const resolvedVideo =
    loadedVideo?.origin === 'firestore' ? loadedVideo : directVideo;
  const resolvedLiveStream = loadedLiveStream ?? directLive;

  useEffect(() => {
    if (!user?.uid) return;
    const isAllowedStatus = (status: string) => {
      const normalized = status.trim().toLowerCase();
      return !['hidden', 'unavailable', 'private', 'deleted'].includes(normalized);
    };

    const watchKey = `${user.uid}:${streamId}`;
    if (recordedWatchRef.current === watchKey) return;

    const targetVideo = resolvedVideo ?? loadedVideo;
    if (targetVideo && isAllowedStatus(targetVideo.status)) {
      recordedWatchRef.current = watchKey;
      void recordWatch({
        videoId: targetVideo.videoId,
        title: targetVideo.title,
        thumbnailUrl: targetVideo.thumbnailUrl,
        channelTitle: targetVideo.channelTitle,
        channelId: targetVideo.channelId,
        creatorKey: buildCreatorKey({
          channelId: targetVideo.channelId,
          channelTitle: targetVideo.channelTitle,
        }),
        gameCategory: targetVideo.gameCategory,
        matchedGameSlug: targetVideo.matchedGameSlug ?? '',
        videoUrl: targetVideo.videoUrl,
        contentType: 'video',
      });
      return;
    }

    if (resolvedLiveStream && isAllowedStatus(resolvedLiveStream.status)) {
      recordedWatchRef.current = watchKey;
      void recordWatch({
        videoId: resolvedLiveStream.videoId,
        title: resolvedLiveStream.title,
        thumbnailUrl: resolvedLiveStream.thumbnailUrl,
        channelTitle: resolvedLiveStream.channelTitle,
        channelId: resolvedLiveStream.channelId,
        creatorKey: buildCreatorKey({
          channelId: resolvedLiveStream.channelId,
          channelTitle: resolvedLiveStream.channelTitle,
        }),
        gameCategory: resolvedLiveStream.gameCategory,
        matchedGameSlug: resolvedLiveStream.matchedGameSlug ?? '',
        videoUrl: resolvedLiveStream.videoUrl,
        contentType: 'live',
      });
      return;
    }

    if (catalogItem) {
      recordedWatchRef.current = watchKey;
      void recordWatch({
        videoId: catalogItem.id,
        title: catalogItem.title,
        thumbnailUrl:
          catalogItem.thumbnailUrl ||
          `https://i.ytimg.com/vi/${encodeURIComponent(catalogItem.youtubeVideoId)}/hqdefault.jpg`,
        channelTitle: catalogItem.channelName,
        creatorKey: buildCreatorKey({
          creatorId: catalogItem.creatorId,
          channelTitle: catalogItem.channelName,
        }),
        gameCategory: catalogItem.gameName,
        matchedGameSlug: catalogItem.gameSlug,
        videoUrl: catalogItem.youtubeUrl,
        contentType: catalogItem.isLive ? 'live' : 'video',
      });
    }
  }, [
    catalogItem,
    loadedVideo,
    recordWatch,
    resolvedLiveStream,
    resolvedVideo,
    streamId,
    user?.uid,
  ]);

  if (
    (liveState.loading || videosState.loading || directLoading) &&
    !resolvedVideo &&
    !resolvedLiveStream &&
    !loadedVideo &&
    !catalogItem
  ) {
    return (
      <>
        <SeoHead
          route={{ page: 'watch', id: streamId }}
          watchContext={{ streamId, loading: true }}
        />
        <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
          <div className="h-5 w-40 animate-pulse rounded bg-white/10" />
          <div className="aspect-video w-full animate-pulse rounded-xl bg-[#10141F]" />
          <div className="h-8 w-2/3 animate-pulse rounded bg-white/10" />
        </div>
      </>
    );
  }

  if (
    directError &&
    !resolvedVideo &&
    !resolvedLiveStream &&
    !loadedVideo &&
    !catalogItem
  ) {
    return (
      <>
        <SeoHead
          route={{ page: 'watch', id: streamId }}
          watchContext={{ streamId, notFound: true }}
        />
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <a
            href={routeToPath({ page: 'live' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'live' });
            }}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Live Streams
          </a>
          <FirestoreErrorState message={directError} />
        </div>
      </>
    );
  }

  // Branch 1: Archived / Published Video Record (takes precedence if stream has ended)
  if (resolvedVideo) {
    return (
      <>
        <SeoHead
          route={{ page: 'watch', id: streamId }}
          watchContext={{ streamId, video: resolvedVideo }}
        />
        <ArchivedVideoWatchView
          video={resolvedVideo}
          allVideos={videosState.videos}
          allLiveStreams={liveState.streams}
          playerMode={playerMode}
          onSetPlayerMode={setPlayerMode}
          onNavigate={onNavigate}
          onWatch={onWatch}
        />
      </>
    );
  }

  // Branch 2: Active Live Stream Record
  if (resolvedLiveStream) {
    const normalizedLiveStatus = resolvedLiveStream.status.trim().toLowerCase();
    const isUnavailableLive = [
      'hidden',
      'unavailable',
      'private',
      'deleted',
      'moderated',
    ].includes(normalizedLiveStatus);
    return (
      <>
        <SeoHead
          route={{ page: 'watch', id: streamId }}
          watchContext={{
            streamId,
            liveStream: resolvedLiveStream,
            noindex: isUnavailableLive,
          }}
        />
        <LiveStreamWatchView
          stream={resolvedLiveStream}
          allStreams={liveState.streams}
          allVideos={videosState.videos}
          playerMode={playerMode}
          onSetPlayerMode={setPlayerMode}
          onNavigate={onNavigate}
          onWatch={onWatch}
        />
      </>
    );
  }

  // Branch 3: Curated Video / Catalog Item
  if (loadedVideo) {
    return (
      <>
        <SeoHead
          route={{ page: 'watch', id: streamId }}
          watchContext={{
            streamId,
            video: loadedVideo,
            catalogDescription: loadedVideo.description,
          }}
        />
        <ArchivedVideoWatchView
          video={loadedVideo}
          allVideos={videosState.videos}
          allLiveStreams={liveState.streams}
          playerMode={playerMode}
          onSetPlayerMode={setPlayerMode}
          onNavigate={onNavigate}
          onWatch={onWatch}
        />
      </>
    );
  }

  if (catalogItem) {
    return (
      <>
        <SeoHead
          route={{ page: 'watch', id: streamId }}
          watchContext={{
            streamId,
            catalogTitle: catalogItem.title,
            catalogChannel: catalogItem.channelName,
            catalogGame: catalogItem.gameName,
            catalogThumb: catalogItem.thumbnailUrl,
            catalogUrl: catalogItem.youtubeUrl,
            catalogDescription: catalogItem.description,
          }}
        />
        <CatalogWatchView
          item={catalogItem}
          playerMode={playerMode}
          onSetPlayerMode={setPlayerMode}
          onNavigate={onNavigate}
          onWatch={onWatch}
        />
      </>
    );
  }

  return (
    <>
      <SeoHead
        route={{ page: 'watch', id: streamId }}
        watchContext={{ streamId, notFound: true }}
      />
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-white">
          Stream or video not found
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          This broadcast or video is no longer available.
        </p>
        <div className="mt-5 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a
            href={routeToPath({ page: 'live' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'live' });
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 sm:min-h-[38px]"
          >
            Browse Live Streams
          </a>
          <a
            href={routeToPath({ page: 'videos' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'videos' });
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px]"
          >
            Browse Videos
          </a>
        </div>
      </div>
    </>
  );
}

interface LiveStreamWatchViewProps {
  stream: LiveStreamRecord;
  allStreams: LiveStreamRecord[];
  allVideos: VideoRecord[];
  playerMode: 'embed' | 'preview';
  onSetPlayerMode: (mode: 'embed' | 'preview') => void;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
}

function LiveStreamWatchView({
  stream,
  allStreams,
  allVideos,
  playerMode,
  onSetPlayerMode,
  onNavigate,
  onWatch,
}: LiveStreamWatchViewProps) {
  const isLiveStatus = stream.status.trim().toLowerCase() === 'live';

  const currentSlug =
    stream.matchedGameSlug ?? matchGameSlug(stream.gameCategory);

  const sameCategoryStreams = allStreams
    .filter((s) => {
      if (s.videoId === stream.videoId) return false;
      if (currentSlug) {
        return doesRecordMatchGame(s.gameCategory, s.matchedGameSlug, currentSlug);
      }
      return s.gameCategory.toLowerCase() === stream.gameCategory.toLowerCase();
    })
    .slice(0, 5);

  const relatedVideos = allVideos
    .filter((v) => {
      if (v.videoId === stream.videoId) return false;
      if (sameCategoryStreams.length === 0) return true;
      if (currentSlug) {
        return doesRecordMatchGame(v.gameCategory, v.matchedGameSlug, currentSlug);
      }
      return v.gameCategory.toLowerCase() === stream.gameCategory.toLowerCase();
    })
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-3.5 sm:space-y-10 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href={routeToPath({ page: 'live' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'live' });
          }}
          className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white sm:min-h-[40px] sm:gap-2 sm:text-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span>Back to Live</span>
          <span className="hidden sm:inline">Streams</span>
        </a>

        <PlayerModeToggle playerMode={playerMode} onSetPlayerMode={onSetPlayerMode} />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12">
        <div className="space-y-4 sm:space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
            <div className="relative aspect-video w-full">
              {playerMode === 'embed' ? (
                <iframe
                  title={stream.title}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(stream.videoId)}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="relative h-full w-full">
                  <ArtworkMedia
                    src={stream.thumbnailUrl || undefined}
                    youtubeVideoId={stream.videoId}
                    alt={`${stream.title} — ${stream.gameCategory} livestream thumbnail`}
                    title={stream.gameCategory}
                    subtitle={stream.channelTitle}
                    className="h-full w-full"
                    eager
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 p-6 text-center">
                    <button
                      type="button"
                      onClick={() => onSetPlayerMode('embed')}
                      className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      Load YouTube Player
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-semibold text-white ${
                  isLiveStatus ? 'bg-rose-600' : 'bg-slate-800'
                }`}
              >
                {isLiveStatus && <Radio className="h-3 w-3" aria-hidden="true" />}
                {isLiveStatus ? 'LIVE' : 'ENDED STREAM'}
              </span>

              {stream.matchedGameSlug ? (
                <a
                  href={routeToPath({ page: 'game', slug: stream.matchedGameSlug })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'game', slug: stream.matchedGameSlug! });
                  }}
                  className="inline-flex items-center gap-1 font-medium text-violet-300 hover:text-violet-200"
                >
                  <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {stream.gameCategory}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-violet-300">
                  <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {stream.gameCategory}
                </span>
              )}
            </div>

            <h1 className="font-display text-lg font-bold leading-snug text-white sm:text-3xl">
              {stream.title}
            </h1>

            <div className="flex flex-col justify-between gap-3 border-y border-white/[0.08] py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:py-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#151B2A] font-display text-xs font-bold text-white sm:h-11 sm:w-11 sm:text-sm">
                  {stream.channelTitle.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-white sm:text-base">
                    {stream.channelTitle}
                  </p>
                  <p className="text-[11px] text-slate-400 sm:text-xs">YouTube Gaming Creator</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <FollowCreatorButton target={buildCreatorTargetFromStream(stream)} />
                <WatchlistButton
                  item={{
                    videoId: stream.videoId,
                    title: stream.title,
                    channelTitle: stream.channelTitle,
                    channelId: stream.channelId,
                    creatorKey: buildCreatorKey({
                      channelId: stream.channelId,
                      channelTitle: stream.channelTitle,
                    }),
                    gameCategory: stream.gameCategory,
                    matchedGameSlug: stream.matchedGameSlug ?? '',
                    thumbnailUrl: stream.thumbnailUrl,
                    videoUrl: stream.videoUrl,
                    contentType: 'live',
                    publishedAtIso: stream.publishedAtIso,
                  }}
                  variant="labeled"
                />
                <a
                  href={stream.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-white transition-colors hover:border-violet-500/50 hover:bg-violet-600/20 sm:h-10 sm:min-h-0 sm:gap-2 sm:px-4"
                >
                  Watch on YouTube
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:gap-4 sm:p-5">
              <div className="flex items-start gap-2.5 text-xs">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-slate-400">Broadcast Tracked</p>
                  <p className="tabular-nums mt-0.5 font-medium text-slate-200">
                    {formatPublicDate(stream.discoveredAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs">
                <Calendar
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-slate-400">Published on YouTube</p>
                  <p className="tabular-nums mt-0.5 font-medium text-slate-200">
                    {formatPublicDate(stream.publishedAt)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar: More Streams in Same Category */}
        <aside className="space-y-4 sm:space-y-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                More in {stream.gameCategory}
              </h2>
              {stream.matchedGameSlug && (
                <a
                  href={routeToPath({ page: 'game', slug: stream.matchedGameSlug })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'game', slug: stream.matchedGameSlug! });
                  }}
                  className="text-xs font-medium text-violet-300 hover:text-violet-200"
                >
                  View Game Hub
                </a>
              )}
            </div>

            <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
              {sameCategoryStreams.length > 0 ? (
                sameCategoryStreams.map((rel) => (
                  <a
                    key={rel.id}
                    href={routeToPath({ page: 'watch', id: rel.videoId })}
                    onClick={(e) => {
                      e.preventDefault();
                      onWatch(rel.videoId);
                    }}
                    className="group flex w-full gap-3 rounded-xl border border-white/[0.08] bg-[#10141F] p-2.5 text-left transition-colors hover:border-violet-500/40 hover:bg-[#141A29]"
                  >
                    <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg sm:w-32">
                      <ArtworkMedia
                        src={rel.thumbnailUrl || undefined}
                        youtubeVideoId={rel.videoId}
                        alt={`${rel.title} — ${rel.gameCategory} livestream by ${rel.channelTitle}`}
                        title={rel.gameCategory}
                        preferredSize="sm"
                        className="h-full w-full"
                      />
                      <span className="absolute top-1.5 left-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        LIVE
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold text-white group-hover:text-violet-300">
                        {rel.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-400">
                        {rel.channelTitle}
                      </p>
                    </div>
                  </a>
                ))
              ) : (
                <p className="rounded-xl border border-white/[0.06] bg-[#10141F] p-3.5 text-xs text-slate-400 sm:p-4">
                  No additional {stream.gameCategory} livestreams are on air right now.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {relatedVideos.length > 0 && (
        <section className="border-t border-white/[0.08] pt-6 sm:pt-10">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Related Gaming Videos
          </h2>
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {relatedVideos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface ArchivedVideoWatchViewProps {
  video: VideoRecord;
  allVideos: VideoRecord[];
  allLiveStreams: LiveStreamRecord[];
  playerMode: 'embed' | 'preview';
  onSetPlayerMode: (mode: 'embed' | 'preview') => void;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
}

function ArchivedVideoWatchView({
  video,
  allVideos,
  allLiveStreams,
  playerMode,
  onSetPlayerMode,
  onNavigate,
  onWatch,
}: ArchivedVideoWatchViewProps) {
  const isReplay = video.source === 'completed_livestream';

  const currentSlug =
    video.matchedGameSlug ?? matchGameSlug(video.gameCategory);

  const isSameGame = (cat: string, matchedSlug?: LiveStreamRecord['matchedGameSlug']) => {
    if (currentSlug) {
      return doesRecordMatchGame(cat, matchedSlug, currentSlug);
    }
    return cat.toLowerCase() === video.gameCategory.toLowerCase();
  };

  const sameGameStreams = allLiveStreams
    .filter(
      (s) =>
        s.videoId !== video.videoId &&
        isSameGame(s.gameCategory, s.matchedGameSlug)
    )
    .slice(0, 3);

  const sameGameVideos = allVideos
    .filter(
      (v) =>
        v.videoId !== video.videoId &&
        isSameGame(v.gameCategory, v.matchedGameSlug)
    )
    .slice(0, 4);

  const relatedVideos = allVideos
    .filter(
      (v) =>
        v.videoId !== video.videoId &&
        !isSameGame(v.gameCategory, v.matchedGameSlug)
    )
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-3.5 sm:space-y-10 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href={routeToPath({ page: 'videos' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'videos' });
          }}
          className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white sm:min-h-[40px] sm:gap-2 sm:text-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span>Back to Videos</span>
          <span className="hidden sm:inline">({video.gameCategory})</span>
        </a>

        <PlayerModeToggle playerMode={playerMode} onSetPlayerMode={onSetPlayerMode} />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12">
        <div className="space-y-4 sm:space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
            <div className="relative aspect-video w-full">
              {playerMode === 'embed' ? (
                <iframe
                  title={video.title}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(video.videoId)}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="relative h-full w-full">
                  <ArtworkMedia
                    src={video.thumbnailUrl || undefined}
                    youtubeVideoId={video.videoId}
                    alt={`${video.title} — ${video.gameCategory} video thumbnail`}
                    title={video.gameCategory}
                    subtitle={video.channelTitle}
                    className="h-full w-full"
                    eager
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 p-6 text-center">
                    <button
                      type="button"
                      onClick={() => onSetPlayerMode('embed')}
                      className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      Load YouTube Player
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:gap-2.5">
              <span className="inline-flex items-center rounded bg-slate-800 px-2 py-0.5 font-medium text-slate-200">
                {isReplay ? 'STREAM REPLAY' : 'GAMING VIDEO'}
              </span>

              {video.matchedGameSlug ? (
                <a
                  href={routeToPath({ page: 'game', slug: video.matchedGameSlug })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'game', slug: video.matchedGameSlug! });
                  }}
                  className="inline-flex items-center gap-1 font-medium text-violet-300 hover:text-violet-200"
                >
                  <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {video.gameCategory}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-violet-300">
                  <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {video.gameCategory}
                </span>
              )}

              {video.countryCode && video.countryName && (
                <>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <a
                    href={routeToPath({ page: 'country', code: video.countryCode })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'country', code: video.countryCode! });
                    }}
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                  >
                    <Globe2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {video.countryName}
                  </a>
                </>
              )}
            </div>

            <h1 className="font-display text-lg font-bold leading-snug text-white sm:text-3xl">
              {video.title}
            </h1>

            <div className="flex flex-col justify-between gap-3 border-y border-white/[0.08] py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:py-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#151B2A] font-display text-xs font-bold text-white sm:h-11 sm:w-11 sm:text-sm">
                  {video.channelTitle.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-white sm:text-base">
                    {video.channelTitle}
                  </p>
                  <p className="text-[11px] text-slate-400 sm:text-xs">
                    {video.gameCategory} Creator
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <FollowCreatorButton target={buildCreatorTargetFromVideo(video)} />
                <WatchlistButton
                  item={{
                    videoId: video.videoId,
                    title: video.title,
                    channelTitle: video.channelTitle,
                    channelId: video.channelId,
                    creatorKey: buildCreatorKey({
                      channelId: video.channelId,
                      channelTitle: video.channelTitle,
                    }),
                    gameCategory: video.gameCategory,
                    matchedGameSlug: video.matchedGameSlug ?? '',
                    thumbnailUrl: video.thumbnailUrl,
                    videoUrl: video.videoUrl,
                    contentType: 'video',
                    publishedAtIso: video.publishedAtIso,
                  }}
                  variant="labeled"
                />
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-white transition-colors hover:border-violet-500/50 hover:bg-violet-600/20 sm:h-10 sm:min-h-0 sm:gap-2 sm:px-4"
                >
                  Watch on YouTube
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {video.description && (
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <h2 className="font-display text-sm font-semibold text-white">
                  About this video
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:mt-2 sm:text-sm">
                  {video.description}
                </p>
              </div>
            )}

            {(video.publishedAt || video.actualEndTime) && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:gap-4 sm:p-5">
                {video.publishedAt && (
                  <div className="flex items-start gap-2 text-xs sm:gap-2.5">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-slate-400">Published on YouTube</p>
                      <p className="tabular-nums mt-0.5 font-medium text-slate-200">
                        {formatPublicDate(video.publishedAt)}
                      </p>
                    </div>
                  </div>
                )}

                {video.actualEndTime && (
                  <div className="flex items-start gap-2 text-xs sm:gap-2.5">
                    <Clock
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-slate-400">Stream Ended</p>
                      <p className="tabular-nums mt-0.5 font-medium text-slate-200">
                        {formatPublicDate(video.actualEndTime)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 sm:space-y-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                More in {video.gameCategory}
              </h2>
              {video.matchedGameSlug && (
                <a
                  href={routeToPath({ page: 'game', slug: video.matchedGameSlug })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'game', slug: video.matchedGameSlug! });
                  }}
                  className="text-xs font-medium text-violet-300 hover:text-violet-200"
                >
                  View Game Hub
                </a>
              )}
            </div>

            <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
              {sameGameStreams.map((rel) => (
                <a
                  key={rel.id}
                  href={routeToPath({ page: 'watch', id: rel.videoId })}
                  onClick={(e) => {
                    e.preventDefault();
                    onWatch(rel.videoId);
                  }}
                  className="group flex w-full gap-3 rounded-xl border border-white/[0.08] bg-[#10141F] p-2.5 text-left transition-colors hover:border-violet-500/40 hover:bg-[#141A29]"
                >
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg sm:w-32">
                    <ArtworkMedia
                      src={rel.thumbnailUrl || undefined}
                      youtubeVideoId={rel.videoId}
                      alt={`${rel.title} — ${rel.gameCategory} livestream by ${rel.channelTitle}`}
                      title={rel.gameCategory}
                      preferredSize="sm"
                      className="h-full w-full"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      LIVE
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold text-white group-hover:text-violet-300">
                      {rel.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {rel.channelTitle}
                    </p>
                  </div>
                </a>
              ))}

              {sameGameVideos.map((rel) => (
                <a
                  key={rel.id}
                  href={routeToPath({ page: 'watch', id: rel.videoId })}
                  onClick={(e) => {
                    e.preventDefault();
                    onWatch(rel.videoId);
                  }}
                  className="group flex w-full gap-3 rounded-xl border border-white/[0.08] bg-[#10141F] p-2.5 text-left transition-colors hover:border-violet-500/40 hover:bg-[#141A29]"
                >
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg sm:w-32">
                    <ArtworkMedia
                      src={rel.thumbnailUrl || undefined}
                      youtubeVideoId={rel.videoId}
                      alt={`${rel.title} — ${rel.gameCategory} video by ${rel.channelTitle}`}
                      title={rel.gameCategory}
                      preferredSize="sm"
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold text-white group-hover:text-violet-300">
                      {rel.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {rel.channelTitle}
                    </p>
                  </div>
                </a>
              ))}

              {sameGameStreams.length === 0 && sameGameVideos.length === 0 && (
                <p className="rounded-xl border border-white/[0.06] bg-[#10141F] p-4 text-xs text-slate-400">
                  No additional {video.gameCategory} videos available yet.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {relatedVideos.length > 0 && (
        <section className="border-t border-white/[0.08] pt-6 sm:pt-10">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Related Gaming Videos
          </h2>
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {relatedVideos.map((rel) => (
              <VideoCard
                key={rel.id}
                video={rel}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface CatalogWatchViewProps {
  item: NonNullable<ReturnType<typeof discoveryService.getItemById>>;
  playerMode: 'embed' | 'preview';
  onSetPlayerMode: (mode: 'embed' | 'preview') => void;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
}

function CatalogWatchView({
  item,
  playerMode,
  onSetPlayerMode,
  onNavigate,
  onWatch,
}: CatalogWatchViewProps) {
  const creator = discoveryService.getCreatorById(item.creatorId);
  const { sameGameStreams, relatedVideos } = discoveryService.getRelatedItems(item);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-3.5 sm:space-y-10 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href={routeToPath({ page: 'videos' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'videos' });
          }}
          className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white sm:min-h-[40px] sm:gap-2 sm:text-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span>Back to Videos</span>
          <span className="hidden sm:inline">({item.gameName})</span>
        </a>

        <PlayerModeToggle playerMode={playerMode} onSetPlayerMode={onSetPlayerMode} />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12">
        <div className="space-y-4 sm:space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
            <div className="relative aspect-video w-full">
              {playerMode === 'embed' ? (
                <iframe
                  title={item.title}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(item.youtubeVideoId)}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="relative h-full w-full">
                  <ArtworkMedia
                    src={item.thumbnailUrl}
                    youtubeVideoId={item.youtubeVideoId}
                    alt={`${item.title} — ${item.gameName} video thumbnail`}
                    title={item.gameName}
                    subtitle={item.channelName}
                    accentHex={item.accentHex}
                    className="h-full w-full"
                    eager
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 p-6 text-center">
                    <button
                      type="button"
                      onClick={() => onSetPlayerMode('embed')}
                      className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      Load YouTube Player
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:gap-2.5">
              <span className="inline-flex items-center rounded bg-slate-800 px-2 py-0.5 font-medium text-slate-200">
                GAMING VIDEO
              </span>

              <a
                href={routeToPath({ page: 'game', slug: item.gameSlug })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'game', slug: item.gameSlug });
                }}
                className="inline-flex items-center gap-1 font-medium text-violet-300 hover:text-violet-200"
              >
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                {item.gameName}
              </a>

              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>

              <a
                href={routeToPath({ page: 'country', code: item.countryCode })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'country', code: item.countryCode });
                }}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <Globe2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {item.countryName} ({item.language})
              </a>
            </div>

            <h1 className="font-display text-lg font-bold leading-snug text-white sm:text-3xl">
              {item.title}
            </h1>

            <div className="flex flex-col justify-between gap-3 border-y border-white/[0.08] py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:py-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#151B2A] font-display text-xs font-bold text-white sm:h-11 sm:w-11 sm:text-sm"
                  style={{ boxShadow: `0 0 18px ${item.accentHex}24` }}
                >
                  {creator?.initials ?? item.channelName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-white sm:text-base">
                    {item.channelName}
                  </p>
                  <p className="truncate text-[11px] text-slate-400 sm:text-xs">
                    {creator
                      ? `${creator.handle} · ${creator.countryName}`
                      : `${item.countryName} · ${item.language}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-300">
                  <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {item.durationLabel}
                </span>

                <FollowCreatorButton
                  target={buildCreatorTargetFromCatalogItem(item, creator)}
                />
                <WatchlistButton
                  item={{
                    videoId: item.id,
                    title: item.title,
                    channelTitle: item.channelName,
                    creatorKey: buildCreatorKey({
                      creatorId: item.creatorId,
                      channelTitle: item.channelName,
                    }),
                    gameCategory: item.gameName,
                    matchedGameSlug: item.gameSlug,
                    thumbnailUrl:
                      item.thumbnailUrl ||
                      `https://i.ytimg.com/vi/${encodeURIComponent(item.youtubeVideoId)}/hqdefault.jpg`,
                    videoUrl: item.youtubeUrl,
                    contentType: item.isLive ? 'live' : 'video',
                  }}
                  variant="labeled"
                />

                <a
                  href={item.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-white transition-colors hover:border-violet-500/50 hover:bg-violet-600/20 sm:h-10 sm:min-h-0 sm:gap-2 sm:px-4"
                >
                  Watch on YouTube
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
              <h2 className="font-display text-sm font-semibold text-white">
                About this video
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:mt-2 sm:text-sm">
                {item.description}
              </p>
            </div>
          </div>
        </div>

        <aside className="space-y-4 sm:space-y-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                More in {item.gameName}
              </h2>
              <a
                href={routeToPath({ page: 'game', slug: item.gameSlug })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'game', slug: item.gameSlug });
                }}
                className="text-xs font-medium text-violet-300 hover:text-violet-200"
              >
                View Game Hub
              </a>
            </div>

            <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
              {sameGameStreams.slice(0, 4).map((rel) => (
                <a
                  key={rel.id}
                  href={routeToPath({ page: 'watch', id: rel.id })}
                  onClick={(e) => {
                    e.preventDefault();
                    onWatch(rel.id);
                  }}
                  className="group flex w-full gap-3 rounded-xl border border-white/[0.08] bg-[#10141F] p-2.5 text-left transition-colors hover:border-violet-500/40 hover:bg-[#141A29]"
                >
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg sm:w-32">
                    <ArtworkMedia
                      src={rel.thumbnailUrl}
                      youtubeVideoId={rel.youtubeVideoId}
                      alt={`${rel.title} — ${rel.gameName} by ${rel.channelName}`}
                      title={rel.gameName}
                      accentHex={rel.accentHex}
                      preferredSize="sm"
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold text-white group-hover:text-violet-300">
                      {rel.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {rel.channelName}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <section className="border-t border-white/[0.08] pt-6 sm:pt-10">
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
          Related Gaming Videos
        </h2>
        <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {relatedVideos.map((rel) => (
            <StreamCard
              key={rel.id}
              item={rel}
              onWatch={onWatch}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function PlayerModeToggle({
  playerMode,
  onSetPlayerMode,
}: {
  playerMode: 'embed' | 'preview';
  onSetPlayerMode: (mode: 'embed' | 'preview') => void;
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#10141F] p-1">
      <button
        type="button"
        onClick={() => onSetPlayerMode('embed')}
        className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors sm:min-h-[30px] sm:px-3 sm:text-xs ${
          playerMode === 'embed'
            ? 'bg-violet-600 text-white'
            : 'text-slate-400 hover:text-white'
        }`}
      >
        YouTube Player
      </button>
      <button
        type="button"
        onClick={() => onSetPlayerMode('preview')}
        className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors sm:min-h-[30px] sm:px-3 sm:text-xs ${
          playerMode === 'preview'
            ? 'bg-violet-600 text-white'
            : 'text-slate-400 hover:text-white'
        }`}
      >
        Thumbnail Preview
      </button>
    </div>
  );
}
