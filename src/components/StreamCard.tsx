import { memo } from 'react';
import { Calendar, Clock, Play, Radio } from 'lucide-react';
import type { GameSlug, PageRoute, StreamItem } from '../types';
import { buildCreatorKey } from '../utils/creatorIdentity';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from './ArtworkMedia';
import { WatchlistButton } from './EngagementButtons';

interface StreamCardProps {
  item: StreamItem;
  onWatch: (id: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export const StreamCard = memo(function StreamCard({
  item,
  onWatch,
  onNavigate,
}: StreamCardProps) {
  const watchHref = routeToPath({ page: 'watch', id: item.id });
  const creatorKey = buildCreatorKey({
    creatorId: item.creatorId,
    channelTitle: item.channelName,
  });

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] transition-colors duration-200 hover:border-violet-500/40 hover:bg-[#141928]">
      {/* 16:9 Thumbnail Area */}
      <a
        href={watchHref}
        onClick={(e) => {
          e.preventDefault();
          onWatch(item.id);
        }}
        className="relative aspect-video w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <ArtworkMedia
          src={item.thumbnailUrl}
          youtubeVideoId={item.youtubeVideoId}
          alt={`${item.title} — ${item.gameName} by ${item.channelName}`}
          title={item.gameName}
          subtitle={item.channelName}
          accentHex={item.accentHex}
          className="h-full w-full"
          imageClassName="transition-transform duration-200 group-hover:scale-[1.03]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
        />

        {item.isLive ? (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white shadow-sm">
            <Radio className="h-3 w-3" aria-hidden="true" />
            LIVE
          </span>
        ) : (
          <span className="absolute top-3 left-3 inline-flex items-center rounded bg-slate-900/85 px-2 py-0.5 text-[11px] font-medium text-slate-200">
            GAMING VIDEO
          </span>
        )}

        <div className="absolute top-2.5 right-2.5 z-10">
          <WatchlistButton
            item={{
              videoId: item.id,
              title: item.title,
              channelTitle: item.channelName,
              creatorKey,
              gameCategory: item.gameName,
              matchedGameSlug: item.gameSlug,
              thumbnailUrl:
                item.thumbnailUrl ||
                `https://i.ytimg.com/vi/${encodeURIComponent(item.youtubeVideoId)}/hqdefault.jpg`,
              videoUrl: item.youtubeUrl,
              contentType: item.isLive ? 'live' : 'video',
            }}
            variant="icon"
          />
        </div>

        <span className="tabular-nums absolute right-3 bottom-3 inline-flex items-center gap-1 rounded bg-black/75 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-100">
          <Clock className="h-3 w-3 text-slate-300" aria-hidden="true" />
          {item.durationLabel}
        </span>
      </a>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            <a
              href={routeToPath({ page: 'game', slug: item.gameSlug as GameSlug })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'game', slug: item.gameSlug as GameSlug });
              }}
              className="font-medium text-violet-300 transition-colors hover:text-violet-200"
            >
              {item.gameName}
            </a>
            <span aria-hidden="true">·</span>
            <span>{item.countryName}</span>
            <span aria-hidden="true">·</span>
            <span>{item.language}</span>
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-white sm:mt-2 sm:text-[15px]">
            <a
              href={watchHref}
              onClick={(e) => {
                e.preventDefault();
                onWatch(item.id);
              }}
              className="text-left transition-colors hover:text-violet-300 focus-visible:outline-none"
            >
              {item.title}
            </a>
          </h3>

          <p className="mt-1 truncate text-xs text-slate-300 sm:mt-1.5 sm:text-sm">{item.channelName}</p>
        </div>

        {/* Footer row */}
        <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:gap-3 sm:pt-3">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">{item.publishedLabel}</span>
          </div>

          <a
            href={watchHref}
            onClick={(e) => {
              e.preventDefault();
              onWatch(item.id);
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
