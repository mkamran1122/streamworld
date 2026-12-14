import { useCallback, useMemo } from 'react';
import {
  ArrowRight,
  Compass,
  Flame,
  Gamepad2,
  Globe2,
  Radio,
  Sparkles,
  Users,
} from 'lucide-react';
import { GAME_DISCOVERY_CATEGORIES, GENERATED_MEDIA } from '../data/demoCatalog';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement } from '../contexts/EngagementContext';
import type { UseLiveStreamsResult } from '../hooks/useLiveStreams';
import type { UseVideosResult } from '../hooks/useVideos';
import { buildPersonalizedFeed } from '../services/engagementService';
import { discoveryService } from '../services/youtubeService';
import type { GameCategory, GameDiscoveryCategory, PageRoute } from '../types';
import { buildGameStreamCountMap } from '../utils/gameMatch';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from '../components/ArtworkMedia';
import { CountryCard, CreatorCard, GameCard } from '../components/DirectoryCards';
import {
  FirestoreErrorState,
  LiveStreamCard,
  LiveStreamCardSkeleton,
} from '../components/LiveStreamCard';
import { VideoCard } from '../components/VideoCard';

interface HomePageProps {
  liveState: UseLiveStreamsResult;
  videosState: UseVideosResult;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
  onExploreCreator: (creatorName: string) => void;
  onSelectGameCategory: (category: 'All' | GameDiscoveryCategory) => void;
}

export function HomePage({
  liveState,
  videosState,
  onNavigate,
  onWatch,
  onExploreCreator,
  onSelectGameCategory,
}: HomePageProps) {
  const { user } = useAuth();
  const { favorites, following, watchHistory } = useEngagement();
  const allGames = discoveryService.getAllGames();
  const popularGames = discoveryService.getPopularGames().slice(0, 9);
  const countries = discoveryService.getAllCountries().slice(0, 8);
  const creators = discoveryService.getAllCreators();
  const allCatalogItems = discoveryService.getAllItems();

  const personalizedFeed = useMemo(() => {
    if (!user) return null;
    return buildPersonalizedFeed({
      allGames,
      favorites,
      following,
      watchHistory,
      liveStreams: liveState.streams,
      videos: videosState.videos,
    });
  }, [allGames, favorites, following, liveState.streams, user, videosState.videos, watchHistory]);

  const featuredLiveStreams = useMemo(
    () => liveState.streams.slice(0, 4),
    [liveState.streams]
  );

  const recentlyDiscoveredStreams = useMemo(() => {
    const sorted = [...liveState.streams].sort(
      (a, b) =>
        (b.publishedAt?.getTime() ?? b.discoveredAt?.getTime() ?? 0) -
        (a.publishedAt?.getTime() ?? a.discoveredAt?.getTime() ?? 0)
    );
    if (sorted.length > 4) {
      return sorted.slice(4, 8);
    }
    return sorted.slice(0, 4);
  }, [liveState.streams]);

  const trendingVideos = useMemo(
    () => videosState.videos.slice(0, 4),
    [videosState.videos]
  );

  const spotlightStream = featuredLiveStreams[0];

  const gameStreamCounts = useMemo(
    () => buildGameStreamCountMap(liveState.streams, videosState.videos),
    [liveState.streams, videosState.videos]
  );

  const countryEntryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allCatalogItems) {
      counts.set(item.countryCode, (counts.get(item.countryCode) ?? 0) + 1);
    }
    return counts;
  }, [allCatalogItems]);

  const categorySummaries = useMemo(
    () =>
      GAME_DISCOVERY_CATEGORIES.map((category) => {
        const matchingGames = allGames.filter((g) =>
          g.categories.includes(category)
        );
        return {
          category,
          count: matchingGames.length,
          previewTitles: matchingGames
            .slice(0, 2)
            .map((g) => g.name)
            .join(', '),
        };
      }),
    [allGames]
  );

  const handleSelectGame = useCallback(
    (selected: GameCategory) => onNavigate({ page: 'game', slug: selected.slug }),
    [onNavigate]
  );

  const handleSelectCountry = useCallback(
    (code: string) => onNavigate({ page: 'country', code }),
    [onNavigate]
  );

  return (
    <div className="space-y-7 pb-6 sm:space-y-16 sm:pb-8">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-[#0B0E16]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/3 h-80 w-80 rounded-full bg-violet-600/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1/4 -bottom-24 h-80 w-80 rounded-full bg-blue-600/10 blur-3xl"
        />

        <div className="mx-auto max-w-7xl px-3.5 py-4 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="hidden text-xs font-medium tracking-wide text-violet-300 sm:block">
                One Platform. Every Game. Live Around the World.
              </p>

              <h1 className="max-w-xl text-balance font-display text-xl font-bold tracking-tight text-white sm:mt-3 sm:text-4xl lg:text-5xl">
                Discover Gaming. Watch What&apos;s Live.
              </h1>

              <p className="mt-1.5 max-w-xl text-xs leading-snug text-slate-300 sm:mt-4 sm:text-base sm:leading-relaxed">
                Explore live gaming streams, recent replays, trending videos, and
                community discussions across 40 game hubs and 11 country scenes—organized
                by game, country, and language.
              </p>

              <div className="mt-3.5 grid grid-cols-2 gap-2 sm:mt-7 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                <a
                  href={routeToPath({ page: 'live' })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'live' });
                  }}
                  className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-2.5 text-xs font-semibold text-white transition-opacity duration-150 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:min-h-[44px] sm:w-auto sm:gap-2 sm:px-5 sm:text-sm"
                >
                  <Radio className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                  <span>Explore Live Streams</span>
                </a>

                <a
                  href={routeToPath({ page: 'videos' })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'videos' });
                  }}
                  className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-100 transition-colors duration-150 hover:border-white/25 hover:bg-white/[0.08] sm:min-h-[44px] sm:w-auto sm:gap-2 sm:px-5 sm:text-sm"
                >
                  <span>Watch Videos</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Hero 16:9 Showcase Visual */}
            <div className="lg:col-span-6">
              <div className="relative aspect-[16/9] min-h-[168px] overflow-hidden rounded-xl border border-white/10 bg-[#10141F] sm:aspect-auto sm:h-full sm:min-h-[260px]">
                {liveState.loading && !spotlightStream ? (
                  <div
                    aria-hidden="true"
                    className="h-full w-full bg-[radial-gradient(circle_at_30%_25%,rgba(124,58,237,0.18),transparent_60%),linear-gradient(135deg,#0D121F_0%,#131B2E_100%)]"
                  />
                ) : (
                  <ArtworkMedia
                    src={
                      spotlightStream
                        ? spotlightStream.thumbnailUrl || undefined
                        : GENERATED_MEDIA.heroArena
                    }
                    youtubeVideoId={spotlightStream?.videoId}
                    alt={
                      spotlightStream
                        ? `${spotlightStream.title} — ${spotlightStream.gameCategory}`
                        : 'StreamWorld esports arena and global gaming broadcast showcase'
                    }
                    title={spotlightStream?.gameCategory || 'Global Broadcast Discovery'}
                    subtitle={spotlightStream?.channelTitle || 'Live Streams'}
                    className="h-full w-full"
                    imageClassName="lg:h-full object-cover"
                    eager
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090B10]/95 via-[#090B10]/45 to-transparent"
                />
                <div className="absolute right-3 bottom-3 left-3 flex flex-row items-end justify-between gap-2 sm:right-4 sm:bottom-4 sm:left-4 sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium text-violet-300 sm:text-xs">
                      {spotlightStream
                        ? `Live Spotlight · ${spotlightStream.gameCategory}`
                        : 'Global Live Gaming Discovery'}
                    </p>
                    <p className="mt-0.5 line-clamp-1 font-display text-sm font-semibold text-white sm:text-base">
                      {spotlightStream
                        ? spotlightStream.title
                        : 'Watch active gaming broadcasts and creator highlights'}
                    </p>
                  </div>
                  {spotlightStream ? (
                    <a
                      href={routeToPath({ page: 'watch', id: spotlightStream.videoId })}
                      onClick={(e) => {
                        e.preventDefault();
                        onWatch(spotlightStream.videoId);
                      }}
                      className="inline-flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 sm:min-h-[38px] sm:px-3.5 sm:py-2"
                    >
                      Watch Stream
                    </a>
                  ) : (
                    <a
                      href={routeToPath({ page: 'live' })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'live' });
                      }}
                      className="inline-flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 sm:min-h-[38px] sm:px-3.5 sm:py-2"
                    >
                      Browse Live
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-7 px-3.5 sm:space-y-16 sm:px-6 lg:px-8">
        {user && personalizedFeed && (
          <section aria-labelledby="home-for-you-heading">
            <SectionHeader
              id="home-for-you-heading"
              icon={<Sparkles className="h-4 w-4 text-violet-400" aria-hidden="true" />}
              title="For You"
              subtitle={
                personalizedFeed.hasPersonalizedSignals
                  ? 'Recommended streams and videos based on your favorite games and followed creators'
                  : 'Popular picks to get started—favorite games or follow creators to customize this row'
              }
              actionLabel="Open Full Feed"
              actionHref={routeToPath({ page: 'feed' })}
              onAction={() => onNavigate({ page: 'feed' })}
            />

            <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-6 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {personalizedFeed.liveFromFollowed.slice(0, 2).map((stream) => (
                <LiveStreamCard
                  key={`fy-live-${stream.id}`}
                  stream={stream}
                  onWatch={onWatch}
                  onNavigate={onNavigate}
                />
              ))}
              {personalizedFeed.recommendedVideos
                .slice(0, Math.max(0, 4 - Math.min(2, personalizedFeed.liveFromFollowed.length)))
                .map((video) => (
                  <VideoCard
                    key={`fy-vid-${video.id}`}
                    video={video}
                    onWatch={onWatch}
                    onNavigate={onNavigate}
                  />
                ))}
            </div>
          </section>
        )}

        {/* 2. Featured Live Gaming Streams */}
        <section aria-labelledby="featured-live-heading">
          <SectionHeader
            id="featured-live-heading"
            icon={<Radio className="h-4 w-4 text-rose-400" aria-hidden="true" />}
            title="Featured Live Gaming Streams"
            subtitle="Active gaming broadcasts streaming live across top global titles"
            actionLabel="All Live Streams"
            actionHref={routeToPath({ page: 'live' })}
            onAction={() => onNavigate({ page: 'live' })}
          />

          <div className="mt-3.5 sm:mt-6">
            {liveState.loading ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <LiveStreamCardSkeleton key={idx} />
                ))}
              </div>
            ) : liveState.error ? (
              <FirestoreErrorState
                message={liveState.error}
                onRetry={() => void liveState.refresh()}
              />
            ) : featuredLiveStreams.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {featuredLiveStreams.map((stream) => (
                  <LiveStreamCard
                    key={stream.id}
                    stream={stream}
                    onWatch={onWatch}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5 text-center sm:p-8">
                <p className="font-display text-sm font-semibold text-white sm:text-base">
                  No live streams are currently on air
                </p>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  Check back soon or browse recent stream replays in the Videos section.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 3. Trending & Recent Gaming Videos */}
        <section aria-labelledby="trending-videos-heading">
          <SectionHeader
            id="trending-videos-heading"
            icon={<Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />}
            title="Trending Gaming Videos"
            subtitle="Completed stream replays, tournament recaps, and creator highlights"
            actionLabel="All Gaming Videos"
            actionHref={routeToPath({ page: 'videos' })}
            onAction={() => onNavigate({ page: 'videos' })}
          />

          <div className="mt-3.5 sm:mt-6">
            {videosState.loading && trendingVideos.length === 0 ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <LiveStreamCardSkeleton key={idx} />
                ))}
              </div>
            ) : trendingVideos.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {trendingVideos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onWatch={onWatch}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5 text-center sm:p-8">
                <p className="font-display text-sm font-semibold text-white sm:text-base">
                  No gaming videos available yet
                </p>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  Ended livestreams and new highlights will appear here automatically.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 4. Popular Games */}
        <section aria-labelledby="popular-games-heading">
          <SectionHeader
            id="popular-games-heading"
            icon={<Gamepad2 className="h-4 w-4 text-violet-400" aria-hidden="true" />}
            title="Popular Games"
            subtitle="Jump directly into dedicated hubs from our 40-game global discovery catalog"
            actionLabel="View All Games"
            actionHref={routeToPath({ page: 'games' })}
            onAction={() => onSelectGameCategory('All')}
          />
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-6 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {popularGames.map((game: GameCategory) => (
              <GameCard
                key={game.id}
                game={game}
                streamCount={gameStreamCounts.get(game.slug) ?? 0}
                onSelect={handleSelectGame}
              />
            ))}
          </div>
        </section>

        {/* 5. Recently Started Streams */}
        <section aria-labelledby="recently-started-heading">
          <SectionHeader
            id="recently-started-heading"
            icon={<Sparkles className="h-4 w-4 text-blue-400" aria-hidden="true" />}
            title="Recently Started Streams"
            subtitle="Freshly started gaming broadcasts from creators worldwide"
            actionLabel="View All Live"
            actionHref={routeToPath({ page: 'live' })}
            onAction={() => onNavigate({ page: 'live' })}
          />

          <div className="mt-3.5 sm:mt-6">
            {liveState.loading ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <LiveStreamCardSkeleton key={idx} />
                ))}
              </div>
            ) : liveState.error ? (
              <FirestoreErrorState
                message={liveState.error}
                onRetry={() => void liveState.refresh()}
              />
            ) : recentlyDiscoveredStreams.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {recentlyDiscoveredStreams.map((stream) => (
                  <LiveStreamCard
                    key={stream.id}
                    stream={stream}
                    onWatch={onWatch}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5 text-center sm:p-8">
                <p className="font-display text-sm font-semibold text-white sm:text-base">
                  No recently started streams right now
                </p>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  Check back shortly for newly launched gaming broadcasts.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 6. Popular Gaming Categories */}
        <section aria-labelledby="categories-heading">
          <SectionHeader
            id="categories-heading"
            icon={<Compass className="h-4 w-4 text-violet-400" aria-hidden="true" />}
            title="Popular Gaming Categories"
            subtitle="Browse 40 global titles organized across 8 core gaming genres"
            actionLabel="View All Games"
            actionHref={routeToPath({ page: 'games' })}
            onAction={() => onSelectGameCategory('All')}
          />
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-3 md:grid-cols-4">
            {categorySummaries.map(({ category, count, previewTitles }) => (
                <a
                  key={category}
                  href={`/games?category=${encodeURIComponent(category)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectGameCategory(category);
                  }}
                  className="group flex flex-col justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#10141F] px-4 py-3.5 text-left transition-colors duration-150 hover:border-violet-500/45 hover:bg-[#151B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-semibold text-white group-hover:text-violet-300">
                      {category}
                    </p>
                    <span className="tabular-nums shrink-0 font-mono text-xs text-slate-400">
                      {count}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {previewTitles}
                  </p>
                </a>
            ))}
          </div>
        </section>

        {/* 7. Discover by Country */}
        <section aria-labelledby="country-discovery-heading">
          <SectionHeader
            id="country-discovery-heading"
            icon={<Globe2 className="h-4 w-4 text-blue-400" aria-hidden="true" />}
            title="Discover by Country"
            subtitle="Explore regional gaming scenes and local-language content around the world"
            actionLabel="Explore All Countries"
            actionHref={routeToPath({ page: 'countries' })}
            onAction={() => onNavigate({ page: 'countries' })}
          />
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {countries.map((country) => (
              <CountryCard
                key={country.code}
                country={country}
                entryCount={countryEntryCounts.get(country.code) ?? 0}
                onSelect={handleSelectCountry}
              />
            ))}
          </div>
        </section>

        {/* 8. Gaming Creators */}
        <section aria-labelledby="creators-heading">
          <SectionHeader
            id="creators-heading"
            icon={<Users className="h-4 w-4 text-violet-400" aria-hidden="true" />}
            title="Gaming Creators"
            subtitle="Featured international gaming creators across competitive and sandbox titles"
            actionLabel="View All Creators"
            actionHref={routeToPath({ page: 'creators' })}
            onAction={() => onNavigate({ page: 'creators' })}
          />
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-6 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {creators.map((creator) => (
              <CreatorCard
                key={creator.id}
                creator={creator}
                onNavigate={onNavigate}
                onExploreCreator={onExploreCreator}
              />
            ))}
          </div>
        </section>

        {/* 9. Platform Discovery Overview */}
        <section
          aria-labelledby="platform-overview-heading"
          className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6"
        >
          <h2
            id="platform-overview-heading"
            className="font-display text-base font-bold text-white sm:text-xl"
          >
            How StreamWorld Organizes Gaming Discovery
          </h2>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            StreamWorld brings public gaming broadcasts, YouTube-embedded replays,
            player reviews, and community discussions into one structured directory.
            Jump directly to live streams, filter global scenes by language and
            region, or open dedicated hubs for your favorite titles and countries.
          </p>
          <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-violet-300 sm:mt-4 sm:text-sm">
            {[
              { href: '/live', label: 'Live Streams', route: { page: 'live' } as PageRoute },
              { href: '/videos', label: 'Gaming Videos', route: { page: 'videos' } as PageRoute },
              { href: '/games', label: 'All 40 Games', route: { page: 'games' } as PageRoute },
              { href: '/explore', label: 'Explore Global Gaming', route: { page: 'explore' } as PageRoute },
              { href: '/countries', label: 'All 11 Countries', route: { page: 'countries' } as PageRoute },
              { href: '/creators', label: 'Creators Directory', route: { page: 'creators' } as PageRoute },
              { href: '/community', label: 'Community Hub', route: { page: 'community' } as PageRoute },
              { href: '/gaming-gear', label: 'Gaming Gear', route: { page: 'affiliateProducts' } as PageRoute },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigate(item.route);
                }}
                className="transition-colors hover:text-violet-200"
              >
                {item.label}
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

interface SectionHeaderProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actionLabel: string;
  actionHref: string;
  onAction: () => void;
}

function SectionHeader({
  id,
  icon,
  title,
  subtitle,
  actionLabel,
  actionHref,
  onAction,
}: SectionHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5 sm:items-end sm:gap-3 sm:pb-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {icon}
          <h2 id={id} className="truncate font-display text-base font-bold text-white sm:text-2xl">
            {title}
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-400 sm:mt-1 sm:text-sm">
          {subtitle}
        </p>
      </div>

      <a
        href={actionHref}
        onClick={(e) => {
          e.preventDefault();
          onAction();
        }}
        className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-violet-300 transition-colors hover:text-violet-200 sm:min-h-[36px] sm:gap-1.5 sm:text-sm"
      >
        {actionLabel}
        <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
      </a>
    </div>
  );
}
