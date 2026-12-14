import {
  GAMING_GEAR_FAQS,
  type GamingGearFaqItem,
} from '../data/gamingGearFaqs';
import { APP_CONFIG } from '../services/config';
import { discoveryService } from '../services/youtubeService';
import type {
  AffiliateProductItem,
  CommunityPostItem,
  GameReviewSummary,
  LiveStreamRecord,
  PageRoute,
  PublicUserProfile,
  VideoRecord,
} from '../types';
import {
  getCountryRoutePath,
  getCountrySeoDescription,
  getGameSeoDescription,
  getVerifiedGameAliases,
} from '../data/routeMetadata';
import { routeToPath } from './routes';

export { GAMING_GEAR_FAQS, type GamingGearFaqItem };

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'video.other' | 'article' | 'profile';
  ogLocale: string;
  ogImage?: string;
  ogImageAlt?: string;
  noindex?: boolean;
  structuredData: Array<Record<string, unknown>>;
}

export interface WatchSeoContext {
  streamId: string;
  loading?: boolean;
  liveStream?: LiveStreamRecord | null;
  video?: VideoRecord | null;
  catalogTitle?: string;
  catalogChannel?: string;
  catalogGame?: string;
  catalogThumb?: string;
  catalogUrl?: string;
  catalogDescription?: string;
  notFound?: boolean;
  noindex?: boolean;
}

export interface GameSeoContext {
  reviewSummary?: GameReviewSummary;
}

export interface CommunityPostSeoContext {
  loading?: boolean;
  notFound?: boolean;
  post?: CommunityPostItem | null;
}

export interface PublicProfileSeoContext {
  loading?: boolean;
  notFound?: boolean;
  profile?: PublicUserProfile | null;
  followerCount?: number;
}

export interface AffiliateSeoContext {
  products?: AffiliateProductItem[];
  loaded?: boolean;
}

export interface SeoContext {
  watch?: WatchSeoContext;
  game?: GameSeoContext;
  communityPost?: CommunityPostSeoContext;
  publicProfile?: PublicProfileSeoContext;
  affiliate?: AffiliateSeoContext;
}

export function resolveSiteOrigin(): string {
  if (APP_CONFIG.siteUrl) {
    return APP_CONFIG.siteUrl;
  }
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return '';
}

function buildAbsoluteUrl(origin: string, path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return origin ? `${origin}${normalizedPath}` : normalizedPath;
}

function truncateSeoText(text: string, maxLength = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) {
    return clean;
  }
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = Math.floor(maxLength * 0.55);
  return `${(lastSpace > cutoff ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function buildGameSeoTitle(gameName: string): string {
  const full = `${gameName} Live Streams, Videos & Reviews | StreamWorld`;
  if (full.length <= 60) {
    return full;
  }
  const medium = `${gameName} Streams, Videos & Reviews | StreamWorld`;
  if (medium.length <= 60) {
    return medium;
  }
  const compact = `${gameName} Streams & Videos | StreamWorld`;
  if (compact.length <= 60) {
    return compact;
  }
  return `${truncateSeoText(gameName, 29)} Streams & Videos | StreamWorld`;
}

function buildCollectionPageSchema(params: {
  origin: string;
  canonicalUrl: string;
  name: string;
  description: string;
  breadcrumbId: string;
  mainEntityId?: string;
}): Record<string, unknown> {
  const homeUrl = buildAbsoluteUrl(params.origin, '/');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${params.canonicalUrl}#webpage`,
    name: params.name,
    description: params.description,
    url: params.canonicalUrl,
    inLanguage: 'en-US',
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${homeUrl}#website`,
      name: 'StreamWorld',
      url: homeUrl,
    },
    breadcrumb: { '@id': params.breadcrumbId },
    ...(params.mainEntityId ? { mainEntity: { '@id': params.mainEntityId } } : {}),
  };
}

function buildBreadcrumbSchema(
  origin: string,
  items: Array<{ name: string; path: string }>,
  id?: string
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    ...(id ? { '@id': id } : {}),
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildAbsoluteUrl(origin, item.path),
    })),
  };
}

function parseOfferPrice(rawPrice: string): number | null {
  const cleaned = rawPrice.replace(/,/g, '').trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizeCurrencyCode(rawCurrency: string): string | null {
  const clean = rawCurrency.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(clean) ? clean : null;
}

export function buildSeoMetadata(
  route: PageRoute,
  contextOrWatch?: WatchSeoContext | SeoContext
): SeoMetadata {
  const ctx: SeoContext =
    contextOrWatch && 'streamId' in contextOrWatch
      ? { watch: contextOrWatch }
      : (contextOrWatch ?? {});

  const origin = resolveSiteOrigin();
  const path = routeToPath(route);
  const canonicalUrl = buildAbsoluteUrl(origin, path);
  const defaultOgImage = buildAbsoluteUrl(
    origin,
    '/src/assets/images/hero_gaming_arena_1796534603294.jpg'
  );
  const defaultOgImageAlt =
    'StreamWorld global gaming streams and esports arena showcase';

  const homeUrl = buildAbsoluteUrl(origin, '/');
  const organizationId = `${homeUrl}#organization`;
  const websiteId = `${homeUrl}#website`;

  const organizationSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': organizationId,
    name: 'StreamWorld',
    url: homeUrl,
    description:
      'One Platform. Every Game. Live Around the World. Global gaming livestream, video, community, and creator discovery platform.',
    logo: buildAbsoluteUrl(origin, '/android-chrome-512x512.png'),
  };

  const websiteSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': websiteId,
    name: 'StreamWorld',
    url: homeUrl,
    publisher: {
      '@id': organizationId,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${buildAbsoluteUrl(origin, '/live')}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  switch (route.page) {
    case 'home':
      return {
        title: 'StreamWorld — Live Gaming Streams, Videos & Game Hubs',
        description:
          'Watch live gaming streams, trending gaming videos, 40 popular game hubs, creator communities, and curated gaming gear worldwide on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [websiteSchema, organizationSchema],
      };

    case 'live': {
      const pageTitle = 'Live Gaming Streams & Esports Broadcasts | StreamWorld';
      const pageDescription =
        'Watch active gaming livestreams and esports broadcasts across VALORANT, Minecraft, GTA V, PUBG Mobile, Fortnite, and more from global creators.';
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Live Streams', path: '/live' },
            ],
            breadcrumbId
          ),
        ],
      };
    }

    case 'videos':
    case 'trending': {
      const videosCanonical = buildAbsoluteUrl(origin, '/videos');
      const pageTitle = 'Trending Gaming Videos & Stream Replays | StreamWorld';
      const pageDescription =
        'Watch recent gaming videos, archived livestream replays, esports highlights, and creator gameplay guides across top PC, console, and mobile games.';
      const breadcrumbId = `${videosCanonical}#breadcrumb`;
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl: videosCanonical,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl: videosCanonical,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Videos', path: '/videos' },
            ],
            breadcrumbId
          ),
        ],
      };
    }

    case 'games': {
      const pageTitle = '40 Popular Global Games & Game Categories | StreamWorld';
      const pageDescription =
        'Browse 40 popular PC, console, and mobile game hubs across FPS, Battle Royale, MOBA, RPG, Survival, and Sports & Racing genres on StreamWorld.';
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      const itemListId = `${canonicalUrl}#itemlist`;
      const allGames = discoveryService.getAllGames();
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
            mainEntityId: itemListId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Games', path: '/games' },
            ],
            breadcrumbId
          ),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            '@id': itemListId,
            name: '40 Popular Global Games on StreamWorld',
            numberOfItems: allGames.length,
            itemListElement: allGames.map((game, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: game.name,
              url: buildAbsoluteUrl(origin, `/games/${game.slug}`),
            })),
          },
        ],
      };
    }

    case 'game': {
      const game = discoveryService.getGameBySlug(route.slug);
      if (!game) {
        return {
          title: 'Game Not Found | StreamWorld',
          description: 'The requested gaming hub could not be found on StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          ogLocale: 'en_US',
          noindex: true,
          structuredData: [],
        };
      }
      const description = getGameSeoDescription(game);
      const resolvedArtwork = game.artworkUrl
        ? buildAbsoluteUrl(origin, game.artworkUrl)
        : defaultOgImage;
      const gamesDirectoryUrl = buildAbsoluteUrl(origin, '/games');
      const videoGameId = `${canonicalUrl}#videogame`;
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      const alternateName = getVerifiedGameAliases(game);
      const pageTitle = buildGameSeoTitle(game.name);

      const videoGameSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        '@id': videoGameId,
        name: game.name,
        ...(alternateName ? { alternateName } : {}),
        applicationCategory: 'Game',
        description: game.summary,
        genre: game.genre,
        url: canonicalUrl,
        image: resolvedArtwork,
        publisher: {
          '@type': 'Organization',
          name: game.publisher,
        },
        isPartOf: {
          '@type': 'CollectionPage',
          '@id': `${gamesDirectoryUrl}#webpage`,
          name: '40 Popular Global Games & Game Categories | StreamWorld',
          url: gamesDirectoryUrl,
        },
      };

      const reviewSummary = ctx.game?.reviewSummary;
      if (
        reviewSummary &&
        reviewSummary.totalCount > 0 &&
        reviewSummary.averageRating > 0
      ) {
        videoGameSchema.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: Number(reviewSummary.averageRating.toFixed(1)),
          ratingCount: reviewSummary.totalCount,
          bestRating: 5,
          worstRating: 1,
        };
      }

      return {
        title: pageTitle,
        description,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: resolvedArtwork,
        ogImageAlt: `${game.name} — ${game.genre} official game artwork`,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description,
            breadcrumbId,
            mainEntityId: videoGameId,
          }),
          videoGameSchema,
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Games', path: '/games' },
              { name: game.name, path: `/games/${game.slug}` },
            ],
            breadcrumbId
          ),
        ],
      };
    }

    case 'countries': {
      const pageTitle = 'Global Gaming Countries & Regional Scenes | StreamWorld';
      const pageDescription =
        'Explore international gaming communities, local broadcast languages, and regional creator hubs across North America, Asia, Europe, and Latin America.';
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      const itemListId = `${canonicalUrl}#itemlist`;
      const allCountries = discoveryService.getAllCountries();
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
            mainEntityId: itemListId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Countries', path: '/countries' },
            ],
            breadcrumbId
          ),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            '@id': itemListId,
            name: 'Gaming Countries & Regions on StreamWorld',
            numberOfItems: allCountries.length,
            itemListElement: allCountries.map((country, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: `${country.name} (${country.primaryLanguage})`,
              url: buildAbsoluteUrl(origin, getCountryRoutePath(country.code)),
            })),
          },
        ],
      };
    }

    case 'country': {
      const country = discoveryService.getCountryByCode(route.code);
      if (!country) {
        return {
          title: 'Country Not Found | StreamWorld',
          description: 'The requested country hub could not be found on StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          ogLocale: 'en_US',
          noindex: true,
          structuredData: [],
        };
      }
      const pageTitle = `Gaming in ${country.name} — Streams & Creators | StreamWorld`;
      const pageDescription = getCountrySeoDescription(country);
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Countries', path: '/countries' },
              { name: country.name, path: getCountryRoutePath(country.code) },
            ],
            breadcrumbId
          ),
        ],
      };
    }

    case 'creators': {
      const pageTitle = 'Global Gaming Creators & Streamers Hub | StreamWorld';
      const pageDescription =
        'Discover gaming creators worldwide streaming competitive shooters, battle royales, survival sandboxes, and MOBAs across languages on StreamWorld.';
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      const itemListId = `${canonicalUrl}#itemlist`;
      const allCreators = discoveryService.getAllCreators();
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
            mainEntityId: itemListId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Creators', path: '/creators' },
            ],
            breadcrumbId
          ),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            '@id': itemListId,
            name: 'Featured Gaming Creators on StreamWorld',
            numberOfItems: allCreators.length,
            itemListElement: allCreators.map((creator, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              item: {
                '@type': 'Person',
                name: creator.name,
                alternateName: creator.handle,
                description: creator.bio,
              },
            })),
          },
        ],
      };
    }

    case 'explore': {
      const pageTitle = 'Explore Global Gaming, Countries & Creators | StreamWorld';
      const pageDescription =
        'Filter global gaming broadcasts, browse regional gaming scenes by language, and discover featured creators worldwide on StreamWorld Explore.';
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Explore', path: '/explore' },
            ],
            breadcrumbId
          ),
        ],
      };
    }

    case 'watch': {
      const watchContext = ctx.watch;
      if (watchContext?.notFound || watchContext?.noindex) {
        return {
          title: 'Video Unavailable | StreamWorld',
          description:
            'The requested livestream or gaming video is unavailable on StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          ogLocale: 'en_US',
          noindex: true,
          structuredData: [],
        };
      }

      const hasResolvedEntity = Boolean(
        watchContext?.video ||
          watchContext?.liveStream ||
          watchContext?.catalogTitle
      );
      if (watchContext?.loading && !hasResolvedEntity) {
        return {
          title: 'Watch Gaming Stream & Video | StreamWorld',
          description:
            'Watch live gaming broadcasts, completed stream replays, and creator highlights across 40 popular titles from global communities on StreamWorld.',
          canonicalUrl,
          ogType: 'video.other',
          ogLocale: 'en_US',
          ogImage: defaultOgImage,
          ogImageAlt: defaultOgImageAlt,
          structuredData: [
            buildBreadcrumbSchema(origin, [
              { name: 'Home', path: '/' },
              { name: 'Videos', path: '/videos' },
              { name: 'Watch Stream', path },
            ]),
          ],
        };
      }

      const title =
        watchContext?.video?.title ||
        watchContext?.liveStream?.title ||
        watchContext?.catalogTitle ||
        'Watch Gaming Stream & Video';
      const channel =
        watchContext?.video?.channelTitle ||
        watchContext?.liveStream?.channelTitle ||
        watchContext?.catalogChannel ||
        'StreamWorld Creator';
      const gameName =
        watchContext?.video?.gameCategory ||
        watchContext?.liveStream?.gameCategory ||
        watchContext?.catalogGame ||
        'Gaming';
      const rawThumb =
        watchContext?.video?.thumbnailUrl ||
        watchContext?.liveStream?.thumbnailUrl ||
        watchContext?.catalogThumb ||
        `https://i.ytimg.com/vi/${encodeURIComponent(route.id)}/hqdefault.jpg`;
      const resolvedThumb = rawThumb.startsWith('http')
        ? rawThumb
        : buildAbsoluteUrl(origin, rawThumb);
      const publishedIso =
        watchContext?.video?.publishedAtIso ||
        watchContext?.liveStream?.publishedAtIso ||
        '';
      const embedUrl = `https://www.youtube.com/embed/${encodeURIComponent(route.id)}`;
      const fullDescription =
        watchContext?.catalogDescription ||
        `Watch ${title} by ${channel} in ${gameName} on StreamWorld. Discover live broadcasts, stream replays, and related gaming videos.`;
      const isLiveBroadcast =
        Boolean(watchContext?.liveStream) &&
        watchContext?.liveStream?.status.trim().toLowerCase() === 'live';

      const videoObject: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: title,
        description: fullDescription,
        thumbnailUrl: [resolvedThumb],
        embedUrl,
        url: canonicalUrl,
        author: {
          '@type': 'Person',
          name: channel,
        },
        publisher: {
          '@type': 'Organization',
          '@id': organizationId,
          name: 'StreamWorld',
          url: homeUrl,
          logo: {
            '@type': 'ImageObject',
            url: buildAbsoluteUrl(origin, '/android-chrome-512x512.png'),
          },
        },
        genre: gameName,
      };
      if (publishedIso) {
        videoObject.uploadDate = publishedIso;
      }
      if (isLiveBroadcast) {
        const publication: Record<string, unknown> = {
          '@type': 'BroadcastEvent',
          isLiveBroadcast: true,
        };
        if (publishedIso) {
          publication.startDate = publishedIso;
        }
        videoObject.publication = publication;
      }

      return {
        title: `${truncateSeoText(title, 46)} | StreamWorld`,
        description: truncateSeoText(fullDescription, 160),
        canonicalUrl,
        ogType: 'video.other',
        ogLocale: 'en_US',
        ogImage: resolvedThumb,
        ogImageAlt: `${title} — ${gameName} by ${channel}`,
        structuredData: [
          videoObject,
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            {
              name: watchContext?.liveStream ? 'Live Streams' : 'Videos',
              path: watchContext?.liveStream ? '/live' : '/videos',
            },
            { name: title, path },
          ]),
        ],
      };
    }

    case 'about':
      return {
        title: 'About StreamWorld — Global Gaming Discovery Platform',
        description:
          'Learn how StreamWorld organizes live gaming streams, recent creator videos, 40 popular game hubs, community discussions, and gaming gear worldwide.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          organizationSchema,
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'About', path: '/about' },
            ],
            `${canonicalUrl}#breadcrumb`
          ),
        ],
      };

    case 'contact':
      return {
        title: 'Contact StreamWorld — Community & Creator Support',
        description:
          'Contact StreamWorld for creator directory inquiries, game hub suggestions, community feedback, partnership requests, and platform support online.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Contact', path: '/contact' },
            ],
            `${canonicalUrl}#breadcrumb`
          ),
        ],
      };

    case 'privacy':
      return {
        title: 'Privacy Policy — Data & Account Notice | StreamWorld',
        description:
          'Read how StreamWorld handles Firebase Authentication, Google Sign-In, profiles, watch history, watchlist, following, community content, and external links.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Privacy Policy', path: '/privacy' },
            ],
            `${canonicalUrl}#breadcrumb`
          ),
        ],
      };

    case 'terms':
      return {
        title: 'Terms of Service — Platform Rules & UGC | StreamWorld',
        description:
          'Review StreamWorld Terms of Service covering accounts, user-generated content, moderation, prohibited conduct, suspension, copyright takedowns, and links.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Terms of Service', path: '/terms' },
            ],
            `${canonicalUrl}#breadcrumb`
          ),
        ],
      };

    case 'affiliateDisclosure':
      return {
        title: 'Affiliate Disclosure — Outbound Links | StreamWorld',
        description:
          'Learn how StreamWorld uses outbound affiliate links to third-party retailers on Gaming Gear, including commissions, pricing, fulfillment, and editorial policy.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Affiliate Disclosure', path: '/affiliate-disclosure' },
            ],
            `${canonicalUrl}#breadcrumb`
          ),
        ],
      };

    case 'login':
      return {
        title: 'Sign In | StreamWorld',
        description: 'Sign in to your StreamWorld gaming account.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'signup':
      return {
        title: 'Create Account | StreamWorld',
        description: 'Register for a StreamWorld gamer account and customize your profile.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'forgotPassword':
      return {
        title: 'Reset Password | StreamWorld',
        description: 'Reset your StreamWorld account password via email.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'profile':
      return {
        title: 'My Profile | StreamWorld',
        description: 'View your StreamWorld gamer profile.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'editProfile':
      return {
        title: 'Edit Profile | StreamWorld',
        description: 'Update your StreamWorld public gamer profile.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'account':
      return {
        title: 'My Account | StreamWorld',
        description: 'Manage your StreamWorld account settings and email verification.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'admin':
      return {
        title: 'Admin Dashboard | StreamWorld',
        description: 'StreamWorld platform administration.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'feed':
      return {
        title: 'For You Feed | StreamWorld',
        description:
          'Your personalized gaming feed featuring favorite games, followed creators, and trending streams.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'notifications':
      return {
        title: 'Notifications | StreamWorld',
        description:
          'View in-app StreamWorld alerts for followed creators going live or publishing new videos.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };

    case 'publicProfile': {
      const pCtx = ctx.publicProfile;
      if (pCtx?.notFound || (pCtx && !pCtx.loading && !pCtx.profile)) {
        return {
          title: 'Player Not Found | StreamWorld',
          description: `No public StreamWorld profile was found for @${route.username}.`,
          canonicalUrl,
          ogType: 'website',
          ogLocale: 'en_US',
          noindex: true,
          structuredData: [],
        };
      }

      const loadedProfile = pCtx?.profile;
      const displayName = loadedProfile?.displayName || `@${route.username}`;
      const handle = loadedProfile?.username || route.username;
      const title = loadedProfile
        ? `${displayName} (@${handle}) — Gamer Profile | StreamWorld`
        : `@${handle} — Gamer Profile | StreamWorld`;
      const description = truncateSeoText(
        loadedProfile?.bio ||
          `View ${displayName} (@${handle}) on StreamWorld. Explore favorite gaming interests and community discussions.`,
        160
      );
      const profileImage =
        loadedProfile?.photoURL && /^https?:\/\//i.test(loadedProfile.photoURL)
          ? loadedProfile.photoURL
          : defaultOgImage;

      const structuredData: Array<Record<string, unknown>> = [
        buildBreadcrumbSchema(origin, [
          { name: 'Home', path: '/' },
          { name: `@${handle}`, path: `/u/${handle}` },
        ]),
      ];

      if (loadedProfile) {
        const personEntity: Record<string, unknown> = {
          '@type': 'Person',
          name: loadedProfile.displayName || handle,
          alternateName: `@${handle}`,
          url: canonicalUrl,
        };
        if (loadedProfile.bio) {
          personEntity.description = loadedProfile.bio;
        }
        if (loadedProfile.country) {
          personEntity.homeLocation = {
            '@type': 'Country',
            name: loadedProfile.country,
          };
        }
        if (
          typeof pCtx?.followerCount === 'number' &&
          pCtx.followerCount >= 0
        ) {
          personEntity.interactionStatistic = {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/FollowAction',
            userInteractionCount: pCtx.followerCount,
          };
        }

        structuredData.unshift({
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          mainEntity: personEntity,
          url: canonicalUrl,
        });
      }

      return {
        title,
        description,
        canonicalUrl,
        ogType: 'profile',
        ogLocale: 'en_US',
        ogImage: profileImage,
        ogImageAlt: `${displayName} (@${handle}) profile avatar on StreamWorld`,
        structuredData,
      };
    }

    case 'community': {
      const pageTitle = 'Gaming Community Hub — Discussions & Reviews | StreamWorld';
      const pageDescription =
        'Join PC, console, and mobile gaming discussions, esports threads, gameplay guides, setups, and player reviews on the StreamWorld Community Hub.';
      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildCollectionPageSchema({
            origin,
            canonicalUrl,
            name: pageTitle,
            description: pageDescription,
            breadcrumbId,
          }),
          buildBreadcrumbSchema(
            origin,
            [
              { name: 'Home', path: '/' },
              { name: 'Community', path: '/community' },
            ],
            breadcrumbId
          ),
        ],
      };
    }

    case 'communityPost': {
      const postCtx = ctx.communityPost;
      if (postCtx?.notFound || (postCtx && !postCtx.loading && !postCtx.post)) {
        return {
          title: 'Discussion Unavailable | StreamWorld Community',
          description:
            'This community discussion is unavailable or was removed from StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          ogLocale: 'en_US',
          noindex: true,
          structuredData: [],
        };
      }

      const post = postCtx?.post;
      if (!post) {
        return {
          title: 'Community Discussion Thread | StreamWorld',
          description:
            'Read player replies, share feedback, and join the gaming discussion on StreamWorld Community across esports, game updates, and setups.',
          canonicalUrl,
          ogType: 'article',
          ogLocale: 'en_US',
          ogImage: defaultOgImage,
          ogImageAlt: defaultOgImageAlt,
          structuredData: [
            buildBreadcrumbSchema(origin, [
              { name: 'Home', path: '/' },
              { name: 'Community', path: '/community' },
              { name: 'Discussion Thread', path },
            ]),
          ],
        };
      }

      const authorName =
        post.authorDisplayName || post.authorUsername || 'StreamWorld Member';
      const authorSchema: Record<string, unknown> = {
        '@type': 'Person',
        name: authorName,
      };
      if (!post.isBot && post.authorUsername) {
        authorSchema.url = buildAbsoluteUrl(
          origin,
          `/u/${encodeURIComponent(post.authorUsername)}`
        );
      }

      const forumPostingSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'DiscussionForumPosting',
        '@id': canonicalUrl,
        url: canonicalUrl,
        headline: post.title,
        articleBody: post.body,
        articleSection: post.category,
        author: authorSchema,
        interactionStatistic: [
          {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/LikeAction',
            userInteractionCount: post.likeCount,
          },
          {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/CommentAction',
            userInteractionCount: post.commentCount,
          },
        ],
        isPartOf: {
          '@type': 'WebSite',
          name: 'StreamWorld Community',
          url: buildAbsoluteUrl(origin, '/community'),
        },
      };

      if (post.createdAtIso) {
        forumPostingSchema.datePublished = post.createdAtIso;
      }
      if (post.updatedAtIso || post.editedAtIso) {
        forumPostingSchema.dateModified = post.updatedAtIso || post.editedAtIso;
      }
      if (post.gameName) {
        forumPostingSchema.about = {
          '@type': 'Thing',
          name: post.gameName,
        };
      }

      const breadcrumbTrail: Array<{ name: string; path: string }> = [
        { name: 'Home', path: '/' },
        { name: 'Community', path: '/community' },
        { name: truncateSeoText(post.title, 45), path },
      ];

      return {
        title: `${truncateSeoText(post.title, 46)} | StreamWorld`,
        description: truncateSeoText(
          post.body ||
            `${post.category} discussion${post.gameName ? ` on ${post.gameName}` : ''} in the StreamWorld gaming community.`,
          160
        ),
        canonicalUrl,
        ogType: 'article',
        ogLocale: 'en_US',
        ogImage: defaultOgImage,
        ogImageAlt: `${post.title} — StreamWorld Community`,
        structuredData: [
          forumPostingSchema,
          buildBreadcrumbSchema(origin, breadcrumbTrail),
        ],
      };
    }

    case 'affiliateProducts': {
      const products = ctx.affiliate?.products ?? [];
      const distinctCategories = Array.from(
        new Set(products.map((item) => item.category.trim()).filter(Boolean))
      );
      const topCategoriesText = distinctCategories.slice(0, 3).join(', ');
      const defaultDescription =
        'Explore curated gaming gear including headsets, mechanical keyboards, gaming mice, controllers, monitors, and streaming setups on StreamWorld.';
      const pageDescription =
        products.length > 0 && topCategoriesText
          ? truncateSeoText(
              `Explore ${products.length} curated gaming gear picks across ${topCategoriesText} on StreamWorld. Compare specs, setups, and seller links.`,
              160
            )
          : defaultDescription;

      const featuredProduct = products.find(
        (item) => item.imageUrl && /^https:\/\//i.test(item.imageUrl)
      );
      const featuredOgImage = featuredProduct?.imageUrl || defaultOgImage;
      const featuredOgImageAlt = featuredProduct
        ? `${featuredProduct.title} — Featured gaming gear on StreamWorld`
        : defaultOgImageAlt;

      const breadcrumbId = `${canonicalUrl}#breadcrumb`;
      const itemListId = `${canonicalUrl}#itemlist`;
      const pageTitle = 'Gaming Gear, Headsets, Mice & Setups | StreamWorld';

      const collectionSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#webpage`,
        name: pageTitle,
        description: pageDescription,
        url: canonicalUrl,
        inLanguage: 'en-US',
        isPartOf: {
          '@type': 'WebSite',
          '@id': websiteId,
          name: 'StreamWorld',
          url: homeUrl,
        },
        breadcrumb: { '@id': breadcrumbId },
        ...(featuredProduct
          ? {
              primaryImageOfPage: {
                '@type': 'ImageObject',
                url: featuredProduct.imageUrl,
              },
            }
          : {}),
        ...(products.length > 0 ? { mainEntity: { '@id': itemListId } } : {}),
      };

      const breadcrumbSchema = {
        ...buildBreadcrumbSchema(origin, [
          { name: 'Home', path: '/' },
          { name: 'Gaming Gear', path: '/gaming-gear' },
        ]),
        '@id': breadcrumbId,
      };

      const faqSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: GAMING_GEAR_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      };

      const structuredData: Array<Record<string, unknown>> = [
        collectionSchema,
        breadcrumbSchema,
        faqSchema,
      ];

      if (products.length > 0) {
        const itemListElements = products.slice(0, 24).map((product, index) => {
          const numericPrice = parseOfferPrice(product.price);
          const currencyCode = normalizeCurrencyCode(product.currency);
          const hasValidOffer = numericPrice !== null && currencyCode !== null;
          const safeAffiliateUrl =
            product.affiliateUrl && /^https:\/\//i.test(product.affiliateUrl)
              ? product.affiliateUrl
              : '';

          const itemSchema: Record<string, unknown> = {
            '@type': hasValidOffer ? 'Product' : 'Thing',
            name: product.title,
          };

          if (product.description) {
            itemSchema.description = truncateSeoText(product.description, 240);
          }
          if (product.imageUrl && /^https:\/\//i.test(product.imageUrl)) {
            itemSchema.image = product.imageUrl;
          }
          if (hasValidOffer && product.category) {
            itemSchema.category = product.category;
          }
          if (hasValidOffer && product.tags.length > 0) {
            itemSchema.keywords = product.tags.join(', ');
          }

          if (hasValidOffer) {
            const offer: Record<string, unknown> = {
              '@type': 'Offer',
              price: numericPrice.toFixed(2),
              priceCurrency: currencyCode,
              availability: 'https://schema.org/InStock',
            };
            if (safeAffiliateUrl) {
              offer.url = safeAffiliateUrl;
            }
            if (product.network && product.network !== 'Other') {
              offer.seller = {
                '@type': 'Organization',
                name: product.network,
              };
            }
            itemSchema.offers = offer;
          } else if (safeAffiliateUrl) {
            itemSchema.url = safeAffiliateUrl;
          }

          return {
            '@type': 'ListItem',
            position: index + 1,
            name: product.title,
            item: itemSchema,
          };
        });

        structuredData.push({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          '@id': itemListId,
          name: 'Featured Gaming Gear on StreamWorld',
          itemListOrder: 'https://schema.org/ItemListOrderDescending',
          numberOfItems: itemListElements.length,
          itemListElement: itemListElements,
        });
      }

      return {
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        ogImage: featuredOgImage,
        ogImageAlt: featuredOgImageAlt,
        structuredData,
      };
    }

    case 'notFound':
      return {
        title: 'Page Not Found | StreamWorld',
        description: 'The requested page could not be found on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        noindex: true,
        structuredData: [],
      };
  }
}
