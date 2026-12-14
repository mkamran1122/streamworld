import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Gamepad2,
  Globe2,
  MessageSquare,
  Radio,
  RefreshCw,
  Search,
  Star,
  Users,
} from 'lucide-react';
import { getCountryHubContent } from '../data/countryHubContent';
import { getGameHubContent } from '../data/gameHubContent';
import {
  buildGamePageContent,
  buildGamesCatalogHeading,
  buildGamesDirectoryIntro,
  GAME_DISCOVERY_CATEGORIES,
  GAMES_DIRECTORY_HEADING,
  getCountryRoutePath,
} from '../data/routeMetadata';
import type { UseLiveStreamsResult } from '../hooks/useLiveStreams';
import type { UseVideosResult } from '../hooks/useVideos';
import { firestoreStreamsService } from '../services/firestoreStreamsService';
import { firestoreVideosService } from '../services/firestoreVideosService';
import { discoveryService } from '../services/youtubeService';
import type {
  GameCategory,
  GameDiscoveryCategory,
  GameReviewSummary,
  GameSlug,
  LiveStreamFilterState,
  PageRoute,
  StreamFilterState,
  VideoFilterState,
} from '../types';
import {
  buildGameStreamCountMap,
  doesRecordMatchGame,
  getRelatedGames,
  matchGameSlug,
} from '../utils/gameMatch';
import {
  buildCreatorTargetFromStream,
  buildCreatorTargetFromVideo,
} from '../utils/creatorIdentity';
import { routeToPath } from '../utils/routes';
import { ArtworkMedia } from '../components/ArtworkMedia';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CountryCard, CreatorCard, GameCard } from '../components/DirectoryCards';
import {
  FavoriteGameButton,
  FollowCreatorButton,
} from '../components/EngagementButtons';
import { FilterBar } from '../components/FilterBar';
import { LiveFilterBar } from '../components/LiveFilterBar';
import {
  FirestoreErrorState,
  LiveStreamCard,
  LiveStreamCardSkeleton,
} from '../components/LiveStreamCard';
import { SeoHead } from '../components/SeoHead';
import { StreamCard } from '../components/StreamCard';
import { VideoCard } from '../components/VideoCard';
import { VideoFilterBar } from '../components/VideoFilterBar';
import { NotFoundPage } from './NotFoundPage';

export { NotFoundPage };

const GameReviewsSection = lazy(() =>
  import('../components/GameReviewsSection').then((mod) => ({
    default: mod.GameReviewsSection,
  }))
);

const PAGE_SIZE = 12;

interface LiveStreamsPageProps {
  liveState: UseLiveStreamsResult;
  filters: LiveStreamFilterState;
  onFiltersChange: (next: LiveStreamFilterState) => void;
  onResetFilters: () => void;
  onWatch: (videoId: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export function LiveStreamsPage({
  liveState,
  filters,
  onFiltersChange,
  onResetFilters,
  onWatch,
  onNavigate,
}: LiveStreamsPageProps) {
  const [currentPage, setCurrentPage] = useState(1);

  const { categories, hasGeneralCategory } = useMemo(() => {
    const categorySet = new Set<string>(
      discoveryService.getAllGames().map((g) => g.name)
    );
    let hasGeneral = false;

    for (const stream of liveState.streams) {
      const slug = stream.matchedGameSlug ?? matchGameSlug(stream.gameCategory);
      if (slug) {
        const matched = discoveryService.getGameBySlug(slug);
        if (matched) {
          categorySet.add(matched.name);
        }
      } else {
        hasGeneral = true;
        if (stream.gameCategory && stream.gameCategory.toLowerCase() !== 'gaming') {
          categorySet.add(stream.gameCategory);
        }
      }
    }

    return {
      categories: Array.from(categorySet).sort((a, b) => a.localeCompare(b)),
      hasGeneralCategory: hasGeneral,
    };
  }, [liveState.streams]);

  const filteredStreams = useMemo(
    () => firestoreStreamsService.filterAndSortStreams(liveState.streams, filters),
    [filters, liveState.streams]
  );

  const totalPages = Math.max(1, Math.ceil(filteredStreams.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStreams = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStreams.slice(start, start + PAGE_SIZE);
  }, [filteredStreams, safePage]);

  const handleFiltersChange = (next: LiveStreamFilterState) => {
    setCurrentPage(1);
    onFiltersChange(next);
  };

  const handleReset = () => {
    setCurrentPage(1);
    onResetFilters();
  };

  return (
    <div className="sw-page space-y-4 sm:space-y-8">
      <div className="space-y-1.5 sm:space-y-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Live Streams', path: '/live' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <div className="flex items-center justify-between gap-3 sm:items-end">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <Radio className="h-4 w-4 shrink-0 text-rose-400 sm:h-5 sm:w-5" aria-hidden="true" />
              <h1 className="sw-page-title">
                Live Gaming Streams
              </h1>
            </div>
            <p className="hidden sm:mt-2 sm:block sm:max-w-2xl sm:text-sm sm:text-slate-400">
              Watch active gaming livestreams from creators, ranked grinds, and esports
              broadcasts around the world.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void liveState.refresh()}
            disabled={liveState.loading}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#10141F] px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white disabled:opacity-50 sm:h-10 sm:gap-2 sm:px-3.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${liveState.loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="sm:hidden">Refresh</span>
            <span className="hidden sm:inline">Refresh Streams</span>
          </button>
        </div>
        <p className="sw-page-subtitle sm:hidden">
          Active creator livestreams, ranked grinds, and esports broadcasts worldwide.
        </p>
      </div>

      <LiveFilterBar
        filters={filters}
        categories={categories}
        showGeneralOption={hasGeneralCategory}
        onChange={handleFiltersChange}
        onReset={handleReset}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="tabular-nums">
          {liveState.loading
            ? 'Loading live streams...'
            : `${filteredStreams.length} ${filteredStreams.length === 1 ? 'live stream' : 'live streams'} found`}
        </span>
        <span className="tabular-nums">
          Page {safePage} of {totalPages}
        </span>
      </div>

      {liveState.loading ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <LiveStreamCardSkeleton key={idx} />
          ))}
        </div>
      ) : liveState.error ? (
        <FirestoreErrorState
          message={liveState.error}
          onRetry={() => void liveState.refresh()}
        />
      ) : paginatedStreams.length > 0 ? (
        <>
          <h2 className="sr-only">Active Live Gaming Streams</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {paginatedStreams.map((stream) => (
              <LiveStreamCard
                key={stream.id}
                stream={stream}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-4 sm:flex-row sm:gap-4 sm:pt-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-white/10 bg-[#10141F] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:min-h-0 sm:px-3"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <span className="tabular-nums px-2 text-xs text-slate-400">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-white/10 bg-[#10141F] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:min-h-0 sm:px-3"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {liveState.hasMore && (
              <button
                type="button"
                onClick={() => void liveState.loadMore()}
                disabled={liveState.loadingMore}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-violet-600/90 px-4 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50 sm:h-9 sm:min-h-0 sm:w-auto"
              >
                {liveState.loadingMore ? 'Loading more...' : 'Load More Live Streams'}
              </button>
            )}
          </div>
        </>
      ) : (
        <EmptyResultsState
          title={
            liveState.streams.length === 0
              ? 'No active livestreams available right now'
              : 'No matching livestreams found'
          }
          subtitle={
            liveState.streams.length === 0
              ? 'Check back shortly or browse completed stream replays in Gaming Videos.'
              : 'Try clearing your search query or selecting All Game Categories.'
          }
          onReset={handleReset}
        />
      )}
    </div>
  );
}

interface VideosPageProps {
  videosState: UseVideosResult;
  filters: VideoFilterState;
  onFiltersChange: (next: VideoFilterState) => void;
  onResetFilters: () => void;
  onWatch: (videoId: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export function VideosPage({
  videosState,
  filters,
  onFiltersChange,
  onResetFilters,
  onWatch,
  onNavigate,
}: VideosPageProps) {
  const [currentPage, setCurrentPage] = useState(1);

  const { categories, hasGeneralCategory } = useMemo(() => {
    const categorySet = new Set<string>(
      discoveryService.getAllGames().map((g) => g.name)
    );
    let hasGeneral = false;

    for (const video of videosState.videos) {
      const slug = video.matchedGameSlug ?? matchGameSlug(video.gameCategory);
      if (slug) {
        const matched = discoveryService.getGameBySlug(slug);
        if (matched) {
          categorySet.add(matched.name);
        }
      } else {
        hasGeneral = true;
        if (video.gameCategory && video.gameCategory.toLowerCase() !== 'gaming') {
          categorySet.add(video.gameCategory);
        }
      }
    }

    return {
      categories: Array.from(categorySet).sort((a, b) => a.localeCompare(b)),
      hasGeneralCategory: hasGeneral,
    };
  }, [videosState.videos]);

  const filteredVideos = useMemo(
    () => firestoreVideosService.filterAndSortVideos(videosState.videos, filters),
    [filters, videosState.videos]
  );

  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedVideos = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredVideos.slice(start, start + PAGE_SIZE);
  }, [filteredVideos, safePage]);

  const handleFiltersChange = (next: VideoFilterState) => {
    setCurrentPage(1);
    onFiltersChange(next);
  };

  const handleReset = () => {
    setCurrentPage(1);
    onResetFilters();
  };

  return (
    <div className="sw-page space-y-4 sm:space-y-8">
      <div className="space-y-1.5 sm:space-y-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Videos', path: '/videos' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <div className="flex items-center justify-between gap-3 sm:items-end">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <Film className="h-4 w-4 shrink-0 text-amber-400 sm:h-5 sm:w-5" aria-hidden="true" />
              <h1 className="sw-page-title">
                Trending Gaming Videos
              </h1>
            </div>
            <p className="hidden sm:mt-2 sm:block sm:max-w-2xl sm:text-sm sm:text-slate-400">
              Watch completed livestream replays, tournament highlights, map breakdowns,
              and creator guides across top games.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void videosState.refresh()}
            disabled={videosState.loading}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#10141F] px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white disabled:opacity-50 sm:h-10 sm:gap-2 sm:px-3.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${videosState.loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="sm:hidden">Refresh</span>
            <span className="hidden sm:inline">Refresh Videos</span>
          </button>
        </div>
        <p className="sw-page-subtitle sm:hidden">
          Stream replays, tournament highlights, map breakdowns, and creator guides.
        </p>
      </div>

      <VideoFilterBar
        filters={filters}
        categories={categories}
        showGeneralOption={hasGeneralCategory}
        onChange={handleFiltersChange}
        onReset={handleReset}
      />

      {videosState.error && (
        <FirestoreErrorState
          title="Some video updates could not be refreshed"
          message={videosState.error}
          onRetry={() => void videosState.refresh()}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="tabular-nums">
          {videosState.loading && videosState.videos.length === 0
            ? 'Loading gaming videos...'
            : `${filteredVideos.length} ${filteredVideos.length === 1 ? 'video' : 'videos'} available`}
        </span>
        <span className="tabular-nums">
          Page {safePage} of {totalPages}
        </span>
      </div>

      {videosState.loading && videosState.videos.length === 0 ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <LiveStreamCardSkeleton key={idx} />
          ))}
        </div>
      ) : paginatedVideos.length > 0 ? (
        <>
          <h2 className="sr-only">Gaming Videos &amp; Stream Replays</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {paginatedVideos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-4 sm:flex-row sm:gap-4 sm:pt-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-white/10 bg-[#10141F] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:min-h-0 sm:px-3"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <span className="tabular-nums px-2 text-xs text-slate-400">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-white/10 bg-[#10141F] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:min-h-0 sm:px-3"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {videosState.hasMore && (
              <button
                type="button"
                onClick={() => void videosState.loadMore()}
                disabled={videosState.loadingMore}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-violet-600/90 px-4 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50 sm:h-9 sm:min-h-0 sm:w-auto"
              >
                {videosState.loadingMore ? 'Loading more...' : 'Load More Videos'}
              </button>
            )}
          </div>
        </>
      ) : (
        <EmptyResultsState
          title="No matching gaming videos found"
          subtitle="Try clearing your search query or selecting All Game Categories."
          onReset={handleReset}
        />
      )}
    </div>
  );
}

interface StreamDirectoryPageProps {
  filters: StreamFilterState;
  onFiltersChange: (next: StreamFilterState) => void;
  onResetFilters: () => void;
  onWatch: (id: string) => void;
  onNavigate: (route: PageRoute) => void;
  onExploreCreator: (name: string) => void;
}

export function StreamDirectoryPage({
  filters,
  onFiltersChange,
  onResetFilters,
  onWatch,
  onNavigate,
  onExploreCreator,
}: StreamDirectoryPageProps) {
  const games = discoveryService.getAllGames();
  const countries = discoveryService.getAllCountries();
  const languages = discoveryService.getAllLanguages();
  const creators = discoveryService.getAllCreators();
  const allItems = discoveryService.getAllItems();

  const effectiveFilters: StreamFilterState = useMemo(
    () => ({ ...filters, liveOnly: false }),
    [filters]
  );

  const results = useMemo(
    () => discoveryService.filterItems(effectiveFilters),
    [effectiveFilters]
  );

  const countryEntryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      counts.set(item.countryCode, (counts.get(item.countryCode) ?? 0) + 1);
    }
    return counts;
  }, [allItems]);

  const handleSelectCountry = useCallback(
    (code: string) => onNavigate({ page: 'country', code }),
    [onNavigate]
  );

  return (
    <div className="sw-page space-y-4 sm:space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Explore', path: '/explore' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <div className="flex items-center gap-2 sm:gap-2.5">
          <Globe2 className="h-4 w-4 shrink-0 text-blue-400 sm:h-5 sm:w-5" aria-hidden="true" />
          <h1 className="sw-page-title">
            Explore Global Gaming
          </h1>
        </div>
        <p className="sw-page-subtitle">
          Filter gaming videos and catalog highlights by game, country, language, and
          popularity—or browse regional country hubs, featured creators, and core
          StreamWorld directories below.
        </p>
      </div>

      <FilterBar
        filters={effectiveFilters}
        games={games}
        countries={countries}
        languages={languages}
        showLiveToggle={false}
        onChange={onFiltersChange}
        onReset={onResetFilters}
      />

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="tabular-nums">
          {results.length} {results.length === 1 ? 'result' : 'results'} found
        </span>
        <span>Global Gaming Directory</span>
      </div>

      {results.length > 0 ? (
        <>
          <h2 className="sr-only">Filtered Gaming Discovery Results</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {results.map((item) => (
              <StreamCard
                key={item.id}
                item={item}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyResultsState onReset={onResetFilters} />
      )}

      <div className="space-y-7 border-t border-white/[0.08] pt-6 sm:space-y-12 sm:pt-10">
        <section>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Browse by Country
          </h2>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Open any country hub to view regional highlights and languages
          </p>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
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

        <section className="border-t border-white/[0.06] pt-6 sm:border-none sm:pt-0">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Featured Gaming Creators
          </h2>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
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

        <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6">
          <h2 className="font-display text-base font-bold text-white sm:text-xl">
            More Ways to Discover Gaming
          </h2>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            Combine the filters above with dedicated directory pages to find live
            broadcasts, replays, regional communities, and game-specific player reviews.
          </p>
          <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-violet-300 sm:mt-4 sm:text-sm">
            {[
              { href: '/live', label: 'Live Streams', route: { page: 'live' } as PageRoute },
              { href: '/videos', label: 'Gaming Videos', route: { page: 'videos' } as PageRoute },
              { href: '/games', label: 'All 40 Games', route: { page: 'games' } as PageRoute },
              { href: '/countries', label: 'All 11 Countries', route: { page: 'countries' } as PageRoute },
              { href: '/creators', label: 'Creators Directory', route: { page: 'creators' } as PageRoute },
              { href: '/community', label: 'Community Hub', route: { page: 'community' } as PageRoute },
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
          <div className="mt-3.5 border-t border-white/[0.06] pt-3 sm:mt-4 sm:pt-3.5">
            <p className="text-[11px] font-medium text-slate-400 sm:text-xs">
              Popular game hubs:
            </p>
            <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-slate-300 sm:text-sm">
              {games.slice(0, 8).map((game) => (
                <a
                  key={game.id}
                  href={`/games/${game.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    onNavigate({ page: 'game', slug: game.slug });
                  }}
                  className="transition-colors hover:text-violet-300"
                >
                  {game.name}
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

interface CountriesDirectoryPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function CountriesDirectoryPage({ onNavigate }: CountriesDirectoryPageProps) {
  const countries = discoveryService.getAllCountries();
  const allItems = discoveryService.getAllItems();

  const countryEntryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      counts.set(item.countryCode, (counts.get(item.countryCode) ?? 0) + 1);
    }
    return counts;
  }, [allItems]);

  const handleSelectCountry = useCallback(
    (code: string) => onNavigate({ page: 'country', code }),
    [onNavigate]
  );

  return (
    <div className="sw-page space-y-4 sm:space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Countries', path: '/countries' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <div className="flex items-center gap-2 sm:gap-2.5">
          <Globe2 className="h-4 w-4 shrink-0 text-blue-400 sm:h-5 sm:w-5" aria-hidden="true" />
          <h1 className="sw-page-title">
            Gaming by Country &amp; Region
          </h1>
        </div>
        <p className="sw-page-subtitle">
          Browse {countries.length} country and regional gaming hubs organized by primary
          broadcast language—from North America and Europe to South Asia, East Asia,
          Southeast Asia, and South America.
        </p>
      </div>

      <h2 className="sr-only">Country &amp; Regional Gaming Hubs</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {countries.map((country) => (
          <CountryCard
            key={country.code}
            country={country}
            entryCount={countryEntryCounts.get(country.code) ?? 0}
            onSelect={handleSelectCountry}
          />
        ))}
      </div>

      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-white sm:text-xl">
          How Country-Based Discovery Works
        </h2>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
          Each country hub groups regional context, primary language details, and any
          available highlights or featured creators. When a country does not yet have
          listed highlights or creator profiles, its hub honestly displays an empty state
          and links directly to relevant game pages so discovery stays accurate.
        </p>
        <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-violet-300 sm:mt-4 sm:text-sm">
          {[
            { href: '/explore', label: 'Explore Global Gaming', route: { page: 'explore' } as PageRoute },
            { href: '/games', label: 'Browse All 40 Games', route: { page: 'games' } as PageRoute },
            { href: '/creators', label: 'Creators Directory', route: { page: 'creators' } as PageRoute },
            { href: '/live', label: 'Live Streams', route: { page: 'live' } as PageRoute },
            { href: '/videos', label: 'Gaming Videos', route: { page: 'videos' } as PageRoute },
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
  );
}

interface CreatorsDirectoryPageProps {
  liveState?: UseLiveStreamsResult;
  videosState?: UseVideosResult;
  onNavigate: (route: PageRoute) => void;
  onExploreCreator: (name: string) => void;
}

export function CreatorsDirectoryPage({
  liveState,
  videosState,
  onNavigate,
  onExploreCreator,
}: CreatorsDirectoryPageProps) {
  const creators = discoveryService.getAllCreators();

  const activeChannelCreators = useMemo(() => {
    const map = new Map<
      string,
      {
        target: ReturnType<typeof buildCreatorTargetFromStream>;
        isLive: boolean;
        sampleVideoId: string;
        latestGame: string;
      }
    >();

    for (const stream of liveState?.streams ?? []) {
      const target = buildCreatorTargetFromStream(stream);
      if (!map.has(target.creatorKey)) {
        map.set(target.creatorKey, {
          target,
          isLive: stream.status.trim().toLowerCase() === 'live',
          sampleVideoId: stream.videoId,
          latestGame: stream.gameCategory,
        });
      }
    }

    for (const video of videosState?.videos ?? []) {
      if (video.origin !== 'firestore') continue;
      const target = buildCreatorTargetFromVideo(video);
      if (!map.has(target.creatorKey)) {
        map.set(target.creatorKey, {
          target,
          isLive: false,
          sampleVideoId: video.videoId,
          latestGame: video.gameCategory,
        });
      }
    }

    return Array.from(map.values()).slice(0, 24);
  }, [liveState?.streams, videosState?.videos]);

  return (
    <div className="sw-page space-y-5 sm:space-y-10">
      <div>
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Creators', path: '/creators' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <div className="flex items-center gap-2 sm:gap-2.5">
          <Users className="h-4 w-4 shrink-0 text-violet-400 sm:h-5 sm:w-5" aria-hidden="true" />
          <h1 className="sw-page-title">
            Global Gaming Creators
          </h1>
        </div>
        <p className="sw-page-subtitle">
          Discover competitive players, creative builders, and variety streamers across
          regions and languages. Follow creators to track their streams in your feed.
        </p>
      </div>

      <section>
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
          Featured Directory Creators
        </h2>
        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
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

      {activeChannelCreators.length > 0 && (
        <section className="border-t border-white/[0.08] pt-6 sm:pt-10">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Live &amp; Recent YouTube Gaming Channels
          </h2>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Active channels currently appearing in StreamWorld live broadcasts and video
            replays
          </p>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {activeChannelCreators.map((entry) => (
              <article
                key={entry.target.creatorKey}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#161D2F] font-display text-xs font-bold text-white">
                      {entry.target.creatorName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-sm font-semibold text-white">
                        {entry.target.creatorName}
                      </h3>
                      <p className="truncate text-xs text-slate-400">
                        {entry.latestGame}
                      </p>
                    </div>
                  </div>
                  {entry.isLive && (
                    <span className="shrink-0 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      LIVE
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:pt-3">
                  <FollowCreatorButton target={entry.target} compact />
                  <a
                    href={routeToPath({ page: 'watch', id: entry.sampleVideoId })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'watch', id: entry.sampleVideoId });
                    }}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:bg-violet-600/15 hover:text-white sm:h-8 sm:min-h-0"
                  >
                    Watch Stream
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface GamesDirectoryPageProps {
  liveState: UseLiveStreamsResult;
  videosState: UseVideosResult;
  selectedCategory: 'All' | GameDiscoveryCategory;
  onSelectCategory: (category: 'All' | GameDiscoveryCategory) => void;
  onNavigate: (route: PageRoute) => void;
}

export function GamesDirectoryPage({
  liveState,
  videosState,
  selectedCategory,
  onSelectCategory,
  onNavigate,
}: GamesDirectoryPageProps) {
  const games = discoveryService.getAllGames();
  const [query, setQuery] = useState('');

  const categoryOptions: Array<'All' | GameDiscoveryCategory> = [
    'All',
    ...GAME_DISCOVERY_CATEGORIES,
  ];

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: games.length };
    for (const category of GAME_DISCOVERY_CATEGORIES) {
      counts[category] = games.filter((g) =>
        g.categories.includes(category)
      ).length;
    }
    return counts;
  }, [games]);

  const filteredGames = useMemo(() => {
    return games.filter((game) => {
      if (
        selectedCategory !== 'All' &&
        !game.categories.includes(selectedCategory)
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const haystack = [
          game.name,
          game.genre,
          game.publisher,
          game.categories.join(' '),
          ...(game.aliases ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });
  }, [games, query, selectedCategory]);

  const gameStreamCounts = useMemo(
    () => buildGameStreamCountMap(liveState.streams, videosState.videos),
    [liveState.streams, videosState.videos]
  );

  const handleSelectGame = useCallback(
    (selected: GameCategory) => onNavigate({ page: 'game', slug: selected.slug }),
    [onNavigate]
  );

  return (
    <div className="sw-page space-y-4 sm:space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: 'Games', path: '/games' },
            ]}
            onNavigate={onNavigate}
            className="mb-1.5 sm:mb-2"
          />
          <div className="flex items-center gap-2 sm:gap-2.5">
            <Gamepad2 className="h-4 w-4 shrink-0 text-violet-400 sm:h-5 sm:w-5" aria-hidden="true" />
            <h1 className="sw-page-title">
              {GAMES_DIRECTORY_HEADING}
            </h1>
          </div>
          <p className="mt-1 text-xs leading-snug text-slate-400 sm:mt-2 sm:text-sm sm:leading-normal">
            {buildGamesDirectoryIntro(games.length)}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a game..."
            aria-label="Search games directory"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#10141F] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>
      </div>

      <nav
        className="-mx-3.5 flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-1 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pb-0"
        aria-label="Filter games by category"
      >
        {categoryOptions.map((category) => {
          const href =
            category === 'All'
              ? '/games'
              : `/games?category=${encodeURIComponent(category)}`;
          const isSelected = selectedCategory === category;
          return (
            <a
              key={category}
              href={href}
              aria-current={isSelected ? 'true' : undefined}
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                e.preventDefault();
                onSelectCategory(category);
              }}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-[34px] sm:px-3 sm:py-1.5 ${
                isSelected
                  ? 'border-violet-500/60 bg-violet-600/20 text-white'
                  : 'border-white/10 bg-[#10141F] text-slate-300 hover:border-white/20 hover:text-white'
              }`}
            >
              {category}{' '}
              <span className="tabular-nums text-slate-400">
                ({categoryCounts[category] ?? 0})
              </span>
            </a>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="tabular-nums">
          Showing {filteredGames.length} of {games.length} games
        </span>
        {selectedCategory !== 'All' && (
          <span>Category: {selectedCategory}</span>
        )}
      </div>

      {filteredGames.length > 0 ? (
        <>
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            {buildGamesCatalogHeading(selectedCategory, games.length)}
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {filteredGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                streamCount={gameStreamCounts.get(game.slug) ?? 0}
                onSelect={handleSelectGame}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyResultsState
          title="No matching games found"
          subtitle="Try clearing your search query or switching back to All categories."
          onReset={() => {
            onSelectCategory('All');
            setQuery('');
          }}
        />
      )}
    </div>
  );
}

interface IndividualGamePageProps {
  slug: GameSlug;
  liveState: UseLiveStreamsResult;
  videosState: UseVideosResult;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
  onSelectGameCategory: (category: 'All' | GameDiscoveryCategory) => void;
}

export function IndividualGamePage({
  slug,
  liveState,
  videosState,
  onNavigate,
  onWatch,
  onSelectGameCategory,
}: IndividualGamePageProps) {
  const allGames = discoveryService.getAllGames();
  const game = discoveryService.getGameBySlug(slug);
  const countries = discoveryService.getAllCountries();
  const [countryCode, setCountryCode] = useState('all');
  const [reviewSummary, setReviewSummary] = useState<GameReviewSummary>({
    averageRating: 0,
    totalCount: 0,
  });

  const liveStreamsForGame = useMemo(() => {
    if (!game) return [];
    return liveState.streams.filter((s) =>
      doesRecordMatchGame(s.gameCategory, s.matchedGameSlug, game.slug)
    );
  }, [game, liveState.streams]);

  const videosForGame = useMemo(() => {
    if (!game) return [];
    return videosState.videos.filter((v) => {
      const matchesGame = doesRecordMatchGame(
        v.gameCategory,
        v.matchedGameSlug,
        game.slug
      );
      if (!matchesGame) return false;
      if (countryCode === 'all') return true;
      return v.countryCode === countryCode;
    });
  }, [countryCode, game, videosState.videos]);

  const relatedGames = useMemo(
    () => (game ? getRelatedGames(game, allGames, 4) : []),
    [allGames, game]
  );

  const gameStreamCounts = useMemo(
    () => buildGameStreamCountMap(liveState.streams, videosState.videos),
    [liveState.streams, videosState.videos]
  );

  const handleSelectGame = useCallback(
    (selected: GameCategory) => onNavigate({ page: 'game', slug: selected.slug }),
    [onNavigate]
  );

  const gameContent = useMemo(
    () => (game ? buildGamePageContent(game) : null),
    [game]
  );

  const gameEditorial = useMemo(
    () => (game ? getGameHubContent(game.slug) : null),
    [game]
  );

  if (!game || !gameContent || !gameEditorial) {
    return (
      <>
        <SeoHead route={{ page: 'game', slug }} />
        <NotFoundPage
          title="Game hub not found"
          description="This game category is not available in the directory."
          onNavigate={onNavigate}
        />
      </>
    );
  }

  return (
    <div className="sw-page space-y-5 sm:space-y-10">
      <SeoHead
        route={{ page: 'game', slug: game.slug }}
        context={{ game: { reviewSummary } }}
      />
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Games', path: '/games' },
          { name: game.name, path: `/games/${game.slug}` },
        ]}
        onNavigate={onNavigate}
      />

      {/* Game Hero Banner */}
      <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] lg:grid-cols-12">
        <div className="aspect-[16/9] max-h-44 w-full sm:aspect-video sm:max-h-none lg:col-span-5 lg:aspect-auto lg:min-h-[260px]">
          <ArtworkMedia
            src={game.artworkUrl}
            fallbackSrcs={
              game.fallbackArtworkUrl ? [game.fallbackArtworkUrl] : undefined
            }
            alt={`${game.name} — ${game.genre} official game artwork`}
            title={game.name}
            subtitle={game.genre}
            accentHex={game.accentHex}
            emblemCode={game.emblemCode}
            className="h-full w-full"
            imageClassName="lg:h-full object-cover"
            eager
          />
        </div>
        <div className="flex flex-col justify-between p-3.5 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-[11px] font-medium text-violet-300 sm:text-xs">
              {gameContent.metaLine}
            </p>
            <h1 className="mt-1 font-display text-xl font-bold text-white sm:mt-2 sm:text-4xl">
              {game.name}
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-200 sm:mt-1.5 sm:text-sm">
              {gameContent.semanticSubtitle}
            </p>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-300 sm:mt-3 sm:text-sm">
              {gameEditorial.intro}
            </p>
            {gameContent.aliasesLine && (
              <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-slate-400 sm:text-xs">
                {gameContent.aliasesLine}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2">
              {game.categories.map((category) => (
                <a
                  key={category}
                  href={`/games?category=${encodeURIComponent(category)}`}
                  onClick={(e) => {
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    ) {
                      return;
                    }
                    e.preventDefault();
                    onSelectGameCategory(category);
                  }}
                  className="inline-flex min-h-[30px] items-center rounded-lg border border-white/10 bg-[#090B10] px-2 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-violet-500/50 hover:text-white sm:min-h-[34px] sm:px-2.5 sm:py-1 sm:text-xs"
                >
                  {category}
                </a>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-col justify-between gap-3 border-t border-white/[0.06] pt-3 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:pt-4">
            <div className="tabular-nums flex flex-wrap items-center gap-2.5 text-xs text-slate-400 sm:gap-4">
              <span>
                {liveStreamsForGame.length}{' '}
                {liveStreamsForGame.length === 1 ? 'live stream' : 'live streams'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {videosForGame.length}{' '}
                {videosForGame.length === 1 ? 'gaming video' : 'gaming videos'}
              </span>
              {reviewSummary.totalCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {reviewSummary.averageRating.toFixed(1)} ({reviewSummary.totalCount})
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <FavoriteGameButton game={game} variant="labeled" />

              <a
                href={`/community?game=${encodeURIComponent(game.slug)}`}
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState(
                    null,
                    '',
                    `/community?game=${encodeURIComponent(game.slug)}`
                  );
                  onNavigate({ page: 'community' });
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white sm:h-9 sm:min-h-0"
              >
                <MessageSquare className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                Discuss
              </a>

              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Filter game videos by country"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:h-9 sm:w-auto"
              >
                <option value="all">All Countries</option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Live Streams for Game */}
      <section>
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
          Live {game.name} Streams
        </h2>
        <div className="mt-3.5 sm:mt-5">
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
          ) : liveStreamsForGame.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {liveStreamsForGame.map((stream) => (
                <LiveStreamCard
                  key={stream.id}
                  stream={stream}
                  onWatch={onWatch}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-white/[0.06] bg-[#10141F] p-4 text-xs text-slate-400 sm:p-6 sm:text-sm">
              No {game.name} streams are currently live right now.
            </p>
          )}
        </div>
      </section>

      {/* Gaming Videos for Game */}
      <section className="border-t border-white/[0.06] pt-5 sm:border-none sm:pt-0">
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
          {game.name} Videos &amp; Stream Replays
        </h2>
        {videosState.loading && videosForGame.length === 0 ? (
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <LiveStreamCardSkeleton key={idx} />
            ))}
          </div>
        ) : videosForGame.length > 0 ? (
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {videosForGame.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-white/[0.06] bg-[#10141F] p-4 text-xs text-slate-400 sm:mt-4 sm:p-6 sm:text-sm">
            No {game.name} videos match the selected filter yet.
          </p>
        )}
      </section>

      {/* Player Reviews & Ratings */}
      <Suspense fallback={null}>
        <GameReviewsSection
          game={game}
          onNavigate={onNavigate}
          onSummaryChange={setReviewSummary}
        />
      </Suspense>

      {/* Related Games */}
      {relatedGames.length > 0 && (
        <section>
          <div className="flex items-center justify-between gap-4 border-t border-white/[0.08] pt-5 sm:pt-8">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Related Games
            </h2>
            <a
              href={
                game.categories[0]
                  ? `/games?category=${encodeURIComponent(game.categories[0])}`
                  : routeToPath({ page: 'games' })
              }
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                e.preventDefault();
                onSelectGameCategory(game.categories[0] ?? 'All');
              }}
              className="shrink-0 text-xs font-medium text-violet-300 transition-colors hover:text-violet-200"
            >
              More in {game.categories[0] ?? 'Games'}
            </a>
          </div>
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {relatedGames.map((related) => (
              <GameCard
                key={related.id}
                game={related}
                streamCount={gameStreamCounts.get(related.slug) ?? 0}
                onSelect={handleSelectGame}
              />
            ))}
          </div>
        </section>
      )}
      {/* Game Overview & FAQs */}
      <section className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 sm:gap-6 sm:pt-8 lg:grid-cols-12">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            About {game.name}
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-300 sm:mt-3 sm:text-sm">
            {gameEditorial.overview}
          </p>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-400 sm:mt-3 sm:text-sm">
            {gameEditorial.discoverNote}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            {game.name} FAQs
          </h2>
          <div className="mt-3 divide-y divide-white/[0.06]">
            {gameEditorial.faqs.map((faq) => (
              <details key={faq.question} className="group py-2.5 first:pt-0 last:pb-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold leading-snug text-slate-100 transition-colors hover:text-violet-300 sm:text-sm [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-200 group-open:rotate-90 group-open:text-violet-300"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

interface CountryPageProps {
  code: string;
  onNavigate: (route: PageRoute) => void;
  onWatch: (id: string) => void;
  onExploreCreator: (name: string) => void;
}

export function CountryPage({
  code,
  onNavigate,
  onWatch,
  onExploreCreator,
}: CountryPageProps) {
  const country = discoveryService.getCountryByCode(code);
  const allCountries = discoveryService.getAllCountries();

  if (!country) {
    return (
      <NotFoundPage
        title="Country hub not found"
        description="This country gaming hub is not available."
        onNavigate={onNavigate}
      />
    );
  }

  const regionalItems = discoveryService
    .getAllItems()
    .filter((item) => item.countryCode === country.code);

  const regionalCreators = discoveryService
    .getAllCreators()
    .filter((creator) => creator.countryCode === country.code);

  const editorial = getCountryHubContent(country.code);
  const allGames = discoveryService.getAllGames();
  const relatedGames = editorial
    ? editorial.relatedGameSlugs
        .map((slug) => allGames.find((g) => g.slug === slug))
        .filter((g): g is GameCategory => Boolean(g))
    : [];

  return (
    <div className="sw-page space-y-5 sm:space-y-10">
      <div className="flex flex-col items-start justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-4">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Countries', path: '/countries' },
            { name: country.name, path: getCountryRoutePath(country.code) },
          ]}
          onNavigate={onNavigate}
        />

        <select
          value={country.code}
          onChange={(e) => onNavigate({ page: 'country', code: e.target.value })}
          aria-label="Switch country"
          className="h-10 w-full rounded-lg border border-white/10 bg-[#10141F] px-3 text-xs text-slate-200 focus:border-blue-500 focus:outline-none sm:h-9 sm:w-auto"
        >
          {allCountries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.primaryLanguage})
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-8">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#090B10] font-mono text-xs font-bold text-white sm:h-11 sm:w-11 sm:text-sm"
            style={{ borderColor: `${country.accentHex}66` }}
          >
            {country.code}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-blue-300 sm:text-xs">
              {country.region} · {country.primaryLanguage}
            </p>
            <h1 className="font-display text-xl font-bold text-white sm:text-3xl">
              Gaming in {country.name}
            </h1>
          </div>
        </div>
        <p className="mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-300 sm:mt-4 sm:text-sm">
          {editorial ? editorial.intro : country.description}
        </p>
      </div>

      <section>
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
          Highlights &amp; Videos from {country.name}
        </h2>
        {regionalItems.length > 0 ? (
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {regionalItems.map((item) => (
              <StreamCard
                key={item.id}
                item={item}
                onWatch={onWatch}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-white/[0.06] bg-[#10141F] p-4 text-xs text-slate-400 sm:mt-4 sm:p-6 sm:text-sm">
            No regional highlights listed for {country.name} yet.
          </p>
        )}
      </section>

      {regionalCreators.length > 0 && (
        <section className="border-t border-white/[0.06] pt-5 sm:border-none sm:pt-0">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Featured Creators in {country.name}
          </h2>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {regionalCreators.map((creator) => (
              <CreatorCard
                key={creator.id}
                creator={creator}
                onNavigate={onNavigate}
                onExploreCreator={onExploreCreator}
              />
            ))}
          </div>
        </section>
      )}

      {relatedGames.length > 0 && (
        <section className="border-t border-white/[0.08] pt-5 sm:pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Popular Game Hubs to Explore
            </h2>
            <a
              href="/countries"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                  return;
                }
                e.preventDefault();
                onNavigate({ page: 'countries' });
              }}
              className="shrink-0 text-xs font-medium text-violet-300 transition-colors hover:text-violet-200"
            >
              All Countries
            </a>
          </div>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedGames.map((game) => (
              <a
                key={game.id}
                href={`/games/${game.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigate({ page: 'game', slug: game.slug });
                }}
                className="group rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 transition-colors hover:border-violet-500/40 hover:bg-[#141928] sm:p-4"
              >
                <p className="text-[11px] font-medium text-blue-300">{game.genre}</p>
                <p className="mt-1 font-display text-sm font-semibold text-white group-hover:text-violet-200">
                  {game.name}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {game.publisher}
                </p>
              </a>
            ))}
          </div>
        </section>
      )}

      {editorial && (
        <section className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 sm:gap-6 sm:pt-8 lg:grid-cols-12">
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              About Gaming in {country.name}
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-300 sm:mt-3 sm:text-sm">
              {editorial.communityOverview}
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-400 sm:mt-3 sm:text-sm">
              {editorial.discoveryNote}
            </p>
            <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-violet-300 sm:mt-4">
              <a
                href="/explore"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigate({ page: 'explore' });
                }}
                className="transition-colors hover:text-violet-200"
              >
                Explore Global Gaming
              </a>
              <a
                href="/creators"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigate({ page: 'creators' });
                }}
                className="transition-colors hover:text-violet-200"
              >
                Browse Creators
              </a>
              <a
                href="/live"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigate({ page: 'live' });
                }}
                className="transition-colors hover:text-violet-200"
              >
                Live Streams
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              {country.name} Gaming FAQs
            </h2>
            <div className="mt-3 divide-y divide-white/[0.06]">
              {editorial.faqs.map((faq) => (
                <details key={faq.question} className="group py-2.5 first:pt-0 last:pb-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold leading-snug text-slate-100 transition-colors hover:text-violet-300 sm:text-sm [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-200 group-open:rotate-90 group-open:text-violet-300"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}


function EmptyResultsState({
  title = 'No matching streams or videos found',
  subtitle = 'Try clearing a game, country, or language filter to see more results.',
  onReset,
}: {
  title?: string;
  subtitle?: string;
  onReset: () => void;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#10141F] px-4 py-8 text-center sm:px-6 sm:py-12">
      <p className="font-display text-base font-semibold text-white sm:text-lg">{title}</p>
      <p className="mt-1 text-xs text-slate-400 sm:mt-1.5 sm:text-sm">{subtitle}</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:mt-5 sm:min-h-[38px]"
      >
        Reset Filters
      </button>
    </div>
  );
}
