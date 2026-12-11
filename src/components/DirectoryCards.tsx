import { memo } from 'react';
import { ArrowUpRight, Globe2, User } from 'lucide-react';
import type { CountryInfo, CreatorProfile, GameCategory, PageRoute } from '../types';
import { buildCreatorTargetFromDirectory } from '../utils/creatorIdentity';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from './ArtworkMedia';
import { FavoriteGameButton, FollowCreatorButton } from './EngagementButtons';

interface GameCardProps {
  game: GameCategory;
  streamCount: number;
  onSelect: (game: GameCategory) => void;
}

export const GameCard = memo(function GameCard({
  game,
  streamCount,
  onSelect,
}: GameCardProps) {
  const href = routeToPath({ page: 'game', slug: game.slug });

  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onSelect(game);
      }}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] text-left transition-colors duration-200 hover:border-violet-500/40 hover:bg-[#141928] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[#0E1320]">
        <ArtworkMedia
          src={game.artworkUrl}
          fallbackSrcs={game.fallbackArtworkUrl ? [game.fallbackArtworkUrl] : undefined}
          alt={`${game.name} — ${game.genre} official game artwork`}
          title={game.name}
          subtitle={game.genre}
          accentHex={game.accentHex}
          emblemCode={game.emblemCode}
          className="h-full w-full"
          imageClassName="transition-transform duration-200 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#10141F]/90 to-transparent"
        />
        <div className="absolute top-2.5 right-2.5 z-10">
          <FavoriteGameButton game={game} variant="icon" />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate font-display text-sm font-semibold text-white group-hover:text-violet-300 sm:text-base">
              {game.name}
            </h3>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-violet-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-400 sm:mt-1">
            {game.genre} · {game.publisher}
          </p>
        </div>

        <p className="tabular-nums mt-2 text-xs font-medium text-slate-300 sm:mt-3">
          {streamCount} {streamCount === 1 ? 'stream & video' : 'streams & videos'}
        </p>
      </div>
    </a>
  );
});

interface CountryCardProps {
  country: CountryInfo;
  entryCount: number;
  onSelect: (code: string) => void;
}

export const CountryCard = memo(function CountryCard({
  country,
  entryCount,
  onSelect,
}: CountryCardProps) {
  const href = routeToPath({ page: 'country', code: country.code });

  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onSelect(country.code);
      }}
      className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 text-left transition-colors duration-200 hover:border-blue-500/40 hover:bg-[#141928] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:p-4"
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0A0E17] font-mono text-xs font-semibold text-white"
              style={{ borderColor: `${country.accentHex}55` }}
            >
              {country.code}
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-white group-hover:text-blue-300">
                {country.name}
              </h3>
              <p className="text-xs text-slate-400">
                {country.region} · {country.primaryLanguage}
              </p>
            </div>
          </div>
          <Globe2
            className="h-4 w-4 shrink-0 text-slate-500 group-hover:text-blue-400"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400 sm:mt-3">
          {country.description}
        </p>
      </div>

      <p className="tabular-nums mt-2.5 border-t border-white/[0.06] pt-2 text-xs font-medium text-slate-300 sm:mt-3 sm:pt-2.5">
        {entryCount > 0
          ? `${entryCount} ${entryCount === 1 ? 'featured highlight' : 'featured highlights'}`
          : `${country.primaryLanguage} Gaming Hub`}
      </p>
    </a>
  );
});

interface CreatorCardProps {
  creator: CreatorProfile;
  onNavigate: (route: PageRoute) => void;
  onExploreCreator: (creatorName: string) => void;
}

export const CreatorCard = memo(function CreatorCard({
  creator,
  onNavigate,
  onExploreCreator,
}: CreatorCardProps) {
  const followTarget = buildCreatorTargetFromDirectory(creator);

  return (
    <article className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 transition-colors duration-200 hover:border-violet-500/35 sm:p-4">
      <div>
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#161D2F] font-display text-xs font-bold text-white sm:h-11 sm:w-11 sm:text-sm"
            style={{ boxShadow: `0 0 18px ${creator.accentHex}24` }}
          >
            {creator.initials}
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-display text-sm font-semibold text-white">
              {creator.name}
            </h3>
            <p className="truncate text-xs text-slate-400">{creator.handle}</p>
          </div>
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-300 sm:mt-3">
          {creator.bio}
        </p>
      </div>

      <div className="mt-3 space-y-2.5 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:space-y-3 sm:pt-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <a
            href={routeToPath({ page: 'game', slug: creator.primaryGameSlug })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'game', slug: creator.primaryGameSlug });
            }}
            className="font-medium text-violet-300 hover:text-violet-200"
          >
            {creator.primaryGameName}
          </a>
          <span aria-hidden="true">·</span>
          <span>{creator.countryName}</span>
          <span aria-hidden="true">·</span>
          <span>{creator.language}</span>
        </div>

        <div className="flex items-center gap-2">
          <FollowCreatorButton target={followTarget} compact />
          <button
            type="button"
            onClick={() => onExploreCreator(creator.name)}
            className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:bg-violet-600/15 hover:text-white sm:min-h-[32px]"
          >
            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Videos</span>
          </button>
        </div>
      </div>
    </article>
  );
});
