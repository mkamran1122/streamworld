import {
  DEMO_COUNTRIES,
  DEMO_CREATORS,
  DEMO_GAMES,
  DEMO_LANGUAGES,
  DEMO_STREAMS,
} from '../data/demoCatalog';
import type {
  CountryInfo,
  CreatorProfile,
  GameCategory,
  StreamFilterState,
  StreamItem,
  YouTubeBackendQuery,
} from '../types';
import { APP_CONFIG } from './config';

/**
 * Discovery Service Layer
 * Stage 1: Serves structured sample entries from demoCatalog.
 * Stage 2: Connects to a backend proxy (/api/youtube/*) that queries YouTube Data API v3
 *          without ever exposing API keys in client code.
 */
export class YouTubeDiscoveryService {
  getDataSourceMode() {
    return APP_CONFIG.activeDataSource;
  }

  getAllGames(): GameCategory[] {
    return DEMO_GAMES;
  }

  getPopularGames(): GameCategory[] {
    return DEMO_GAMES.filter((game) => game.isPopular);
  }

  getGameBySlug(slug: string): GameCategory | undefined {
    return DEMO_GAMES.find((game) => game.slug === slug);
  }

  getAllCountries(): CountryInfo[] {
    return DEMO_COUNTRIES;
  }

  getCountryByCode(code: string): CountryInfo | undefined {
    return DEMO_COUNTRIES.find((c) => c.code.toUpperCase() === code.toUpperCase());
  }

  getAllLanguages(): string[] {
    return DEMO_LANGUAGES;
  }

  getAllCreators(): CreatorProfile[] {
    return DEMO_CREATORS;
  }

  getCreatorById(id: string): CreatorProfile | undefined {
    return DEMO_CREATORS.find((creator) => creator.id === id);
  }

  getAllItems(): StreamItem[] {
    return DEMO_STREAMS;
  }

  getFeaturedLiveStreams(): StreamItem[] {
    return DEMO_STREAMS.filter((item) => item.isLive && item.isFeatured);
  }

  getRecentlyStartedStreams(): StreamItem[] {
    return DEMO_STREAMS.filter((item) => item.isLive && item.isRecentlyStarted);
  }

  getTrendingVideos(): StreamItem[] {
    return DEMO_STREAMS.filter((item) => !item.isLive);
  }

  getItemById(id: string): StreamItem | undefined {
    return DEMO_STREAMS.find((item) => item.id === id);
  }

  getRelatedItems(currentItem: StreamItem): {
    sameGameStreams: StreamItem[];
    relatedVideos: StreamItem[];
  } {
    const sameGameStreams = DEMO_STREAMS.filter(
      (item) => item.id !== currentItem.id && item.gameSlug === currentItem.gameSlug
    );
    const relatedVideos = DEMO_STREAMS.filter(
      (item) =>
        item.id !== currentItem.id &&
        item.gameSlug !== currentItem.gameSlug &&
        (item.countryCode === currentItem.countryCode || !item.isLive)
    ).slice(0, 4);

    return { sameGameStreams, relatedVideos };
  }

  filterItems(filters: StreamFilterState): StreamItem[] {
    const query = filters.searchQuery.trim().toLowerCase();

    const filtered = DEMO_STREAMS.filter((item) => {
      if (filters.liveOnly && !item.isLive) {
        return false;
      }
      if (filters.gameSlug !== 'all' && item.gameSlug !== filters.gameSlug) {
        return false;
      }
      if (
        filters.countryCode !== 'all' &&
        item.countryCode.toUpperCase() !== filters.countryCode.toUpperCase()
      ) {
        return false;
      }
      if (filters.language !== 'all' && item.language !== filters.language) {
        return false;
      }
      if (query) {
        const haystack =
          `${item.title} ${item.channelName} ${item.gameName} ${item.countryName} ${item.language}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (filters.sortBy === 'popular') {
        return (b.sampleViewerCount ?? 0) - (a.sampleViewerCount ?? 0);
      }
      if (filters.sortBy === 'recent') {
        return a.durationMinutes - b.durationMinutes;
      }
      if (filters.sortBy === 'duration') {
        return b.durationMinutes - a.durationMinutes;
      }
      return 0;
    });
  }

  /**
   * Stage 2 integration contract for server-side YouTube Data API v3 proxy.
   */
  async fetchFromBackendProxy(query: YouTubeBackendQuery): Promise<StreamItem[]> {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    if (query.gameName) params.set('game', query.gameName);
    if (query.regionCode) params.set('regionCode', query.regionCode);
    if (query.relevanceLanguage) params.set('lang', query.relevanceLanguage);
    if (query.eventType) params.set('eventType', query.eventType);
    if (query.order) params.set('order', query.order);

    const endpoint = `${APP_CONFIG.youtubeBackendProxyBase}/discover?${params.toString()}`;
    const response = await fetch(endpoint);
    if (!response.ok) {
      throw new Error(`YouTube discovery proxy unavailable (${response.status})`);
    }
    return (await response.json()) as StreamItem[];
  }
}

export const discoveryService = new YouTubeDiscoveryService();
