import { memo } from 'react';
import { AlertCircle, Clock, Play, Radio, RefreshCw } from 'lucide-react';
import type { LiveStreamRecord, PageRoute } from '../types';
import { buildCreatorKey } from '../utils/creatorIdentity';
import { formatRelativeTimestamp } from '../utils/format';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from './ArtworkMedia';
import { WatchlistButton } from './EngagementButtons';

interface LiveStreamCardProps {
  stream: LiveStreamRecord;
  onWatch: (videoId: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export const LiveStreamCard = memo(function LiveStreamCard({
  stream,
  onWatch,
  onNavigate,
}: LiveStreamCardProps) {
  const isLiveStatus = stream.status.trim().toLowerCase() === 'live';
  const watchHref = routeToPath({ page: 'watch', id: stream.videoId });
  const creatorKey = buildCreatorKey({
    channelId: stream.channelId,
    channelTitle: stream.channelTitle,
  });

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] transition-colors duration-200 hover:border-violet-500/40 hover:bg-[#141928]">
      {/* 16:9 Thumbnail Area */}
      <a
        href={watchHref}
        onClick={(e) => {
          e.preventDefault();
          onWatch(stream.videoId);
        }}
        className="relative aspect-video w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <ArtworkMedia
          src={stream.thumbnailUrl || undefined}
          youtubeVideoId={stream.videoId}
          alt={`${stream.title} — ${stream.gameCategory} livestream by ${stream.channelTitle}`}
          title={stream.gameCategory}
          subtitle={stream.channelTitle}
          className="h-full w-full"
          imageClassName="transition-transform duration-200 group-hover:scale-[1.03]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
        />

        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white shadow-sm ${
            isLiveStatus ? 'bg-rose-600' : 'bg-slate-800/90'
          }`}
        >
          {isLiveStatus && <Radio className="h-3 w-3" aria-hidden="true" />}
          {isLiveStatus ? 'LIVE' : stream.status.toUpperCase()}
        </span>

        <div className="absolute top-2.5 right-2.5 z-10">
          <WatchlistButton
            item={{
              videoId: stream.videoId,
              title: stream.title,
              channelTitle: stream.channelTitle,
              channelId: stream.channelId,
              creatorKey,
              gameCategory: stream.gameCategory,
              matchedGameSlug: stream.matchedGameSlug ?? '',
              thumbnailUrl: stream.thumbnailUrl,
              videoUrl: stream.videoUrl,
              contentType: 'live',
              publishedAtIso: stream.publishedAtIso,
            }}
            variant="icon"
          />
        </div>
      </a>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            {stream.matchedGameSlug ? (
              <a
                href={routeToPath({ page: 'game', slug: stream.matchedGameSlug })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'game', slug: stream.matchedGameSlug! });
                }}
                className="font-medium text-violet-300 transition-colors hover:text-violet-200"
              >
                {stream.gameCategory}
              </a>
            ) : (
              <span className="font-medium text-violet-300">
                {stream.gameCategory}
              </span>
            )}
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-white sm:mt-2 sm:text-[15px]">
            <a
              href={watchHref}
              onClick={(e) => {
                e.preventDefault();
                onWatch(stream.videoId);
              }}
              className="text-left transition-colors hover:text-violet-300 focus-visible:outline-none"
            >
              {stream.title}
            </a>
          </h3>

          <p className="mt-1 truncate text-xs text-slate-300 sm:mt-1.5 sm:text-sm">
            {stream.channelTitle}
          </p>
        </div>

        {/* Footer row */}
        <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:gap-3 sm:pt-3">
          <div className="tabular-nums flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">
              {stream.discoveredAt
                ? `Started ${formatRelativeTimestamp(stream.discoveredAt)}`
                : stream.publishedAt
                  ? `Published ${formatRelativeTimestamp(stream.publishedAt)}`
                  : 'Live broadcast'}
            </span>
          </div>

          <a
            href={watchHref}
            onClick={(e) => {
              e.preventDefault();
              onWatch(stream.videoId);
            }}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:min-h-[32px]"
          >
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            Watch
          </a>
        </div>
      </div>
    </article>
  );
});

export function LiveStreamCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F]"
    >
      <div className="aspect-video w-full animate-pulse bg-[#161C2C]" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
        <div className="h-4 w-full animate-pulse rounded bg-white/10" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-white/10" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-white/10" />
        <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
          <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
          <div className="h-7 w-16 animate-pulse rounded-lg bg-white/10" />
        </div>
      </div>
    </div>
  );
}

interface ContentErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function FirestoreErrorState({
  title = 'Unable to load streams right now',
  message,
  onRetry,
}: ContentErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-5"
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-display text-sm font-semibold text-white">
              {title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {message}
            </p>
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.06] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
