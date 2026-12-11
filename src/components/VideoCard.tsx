import { memo } from 'react';
import { Calendar, Clock, Play } from 'lucide-react';
import type { PageRoute, VideoRecord } from '../types';
import { buildCreatorKey } from '../utils/creatorIdentity';
import { formatRelativeTimestamp } from '../utils/format';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from './ArtworkMedia';
import { WatchlistButton } from './EngagementButtons';

interface VideoCardProps {
  video: VideoRecord;
  onWatch: (videoId: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export const VideoCard = memo(function VideoCard({
  video,
  onWatch,
  onNavigate,
}: VideoCardProps) {
  const watchHref = routeToPath({ page: 'watch', id: video.videoId });
  const isCompletedStream = video.source === 'completed_livestream';
  const displayDate = video.publishedAt ?? video.actualEndTime ?? video.archivedAt;
  const creatorKey = buildCreatorKey({
    channelId: video.channelId,
    channelTitle: video.channelTitle,
  });

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] transition-colors duration-200 hover:border-violet-500/40 hover:bg-[#141928]">
      <a
        href={watchHref}
        onClick={(e) => {
          e.preventDefault();
          onWatch(video.videoId);
        }}
        className="relative aspect-video w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <ArtworkMedia
          src={video.thumbnailUrl || undefined}
          youtubeVideoId={video.videoId}
          alt={`${video.title} — ${video.gameCategory} gaming video by ${video.channelTitle}`}
          title={video.gameCategory}
          subtitle={video.channelTitle}
          className="h-full w-full"
          imageClassName="transition-transform duration-200 group-hover:scale-[1.03]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
        />

        <span className="absolute top-3 left-3 inline-flex items-center rounded bg-slate-900/85 px-2 py-0.5 text-[11px] font-medium text-slate-200">
          {isCompletedStream ? 'STREAM REPLAY' : 'GAMING VIDEO'}
        </span>

        <div className="absolute top-2.5 right-2.5 z-10">
          <WatchlistButton
            item={{
              videoId: video.videoId,
              title: video.title,
              channelTitle: video.channelTitle,
              channelId: video.channelId,
              creatorKey,
              gameCategory: video.gameCategory,
              matchedGameSlug: video.matchedGameSlug ?? '',
              thumbnailUrl: video.thumbnailUrl,
              videoUrl: video.videoUrl,
              contentType: 'video',
              publishedAtIso: video.publishedAtIso,
            }}
            variant="icon"
          />
        </div>

        {video.durationLabel && (
          <span className="tabular-nums absolute right-3 bottom-3 inline-flex items-center gap-1 rounded bg-black/75 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-100">
            <Clock className="h-3 w-3 text-slate-300" aria-hidden="true" />
            {video.durationLabel}
          </span>
        )}
      </a>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            {video.matchedGameSlug ? (
              <a
                href={routeToPath({ page: 'game', slug: video.matchedGameSlug })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'game', slug: video.matchedGameSlug! });
                }}
                className="font-medium text-violet-300 transition-colors hover:text-violet-200"
              >
                {video.gameCategory}
              </a>
            ) : (
              <span className="font-medium text-violet-300">
                {video.gameCategory}
              </span>
            )}
            {video.countryName && (
              <>
                <span aria-hidden="true">·</span>
                <span>{video.countryName}</span>
              </>
            )}
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-white sm:mt-2 sm:text-[15px]">
            <a
              href={watchHref}
              onClick={(e) => {
                e.preventDefault();
                onWatch(video.videoId);
              }}
              className="text-left transition-colors hover:text-violet-300 focus-visible:outline-none"
            >
              {video.title}
            </a>
          </h3>

          <p className="mt-1 truncate text-xs text-slate-300 sm:mt-1.5 sm:text-sm">
            {video.channelTitle}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:gap-3 sm:pt-3">
          <div className="tabular-nums flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">
              {displayDate
                ? formatRelativeTimestamp(displayDate)
                : video.publishedLabel || 'Gaming video'}
            </span>
          </div>

          <a
            href={watchHref}
            onClick={(e) => {
              e.preventDefault();
              onWatch(video.videoId);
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
