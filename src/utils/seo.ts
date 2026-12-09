import { APP_CONFIG } from '../services/config';
import { discoveryService } from '../services/youtubeService';
import type { LiveStreamRecord, PageRoute, VideoRecord } from '../types';
import { routeToPath } from './routes';

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'video.other';
  ogImage?: string;
  ogImageAlt?: string;
  noindex?: boolean;
  structuredData: Array<Record<string, unknown>>;
}

export interface WatchSeoContext {
  streamId: string;
  liveStream?: LiveStreamRecord | null;
  video?: VideoRecord | null;
  catalogTitle?: string;
  catalogChannel?: string;
  catalogGame?: string;
  catalogThumb?: string;
  catalogUrl?: string;
  catalogDescription?: string;
  notFound?: boolean;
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
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function buildBreadcrumbSchema(
  origin: string,
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildAbsoluteUrl(origin, item.path),
    })),
  };
}

export function buildSeoMetadata(
  route: PageRoute,
  watchContext?: WatchSeoContext
): SeoMetadata {
  const origin = resolveSiteOrigin();
  const path = routeToPath(route);
  const canonicalUrl = buildAbsoluteUrl(origin, path);
  const defaultOgImage = buildAbsoluteUrl(
    origin,
    '/src/assets/images/hero_gaming_arena_1796534603294.jpg'
  );
  const defaultOgImageAlt =
    'StreamWorld global gaming streams and esports arena showcase';

  const organizationSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'StreamWorld',
    url: buildAbsoluteUrl(origin, '/'),
    description:
      'One Platform. Every Game. Live Around the World. Global gaming livestream, video, and creator discovery platform.',
    logo: buildAbsoluteUrl(origin, '/favicon.svg'),
  };

  const websiteSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'StreamWorld',
    url: buildAbsoluteUrl(origin, '/'),
    potentialAction: {
      '@type': 'SearchAction',
      target: `${buildAbsoluteUrl(origin, '/live')}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  switch (route.page) {
    case 'home':
      return {
        title: 'StreamWorld — Live Gaming Streams, Videos & Games',
        description:
          'Discover live gaming streams, trending gaming videos, 40 popular game hubs, and gaming creators worldwide on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [websiteSchema, organizationSchema],
      };

    case 'live':
      return {
        title: 'Live Gaming Streams — Watch Active Broadcasts | StreamWorld',
        description:
          'Browse active gaming livestreams across VALORANT, Minecraft, GTA V, PUBG Mobile, Fortnite, and more from creators worldwide on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Live Streams', path: '/live' },
          ]),
        ],
      };

    case 'videos':
    case 'trending':
      return {
        title: 'Trending Gaming Videos & Stream Replays | StreamWorld',
        description:
          'Watch recent gaming videos, archived livestream replays, tournament highlights, and strategy guides across top titles on StreamWorld.',
        canonicalUrl: buildAbsoluteUrl(origin, '/videos'),
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Videos', path: '/videos' },
          ]),
        ],
      };

    case 'games':
      return {
        title: '40 Popular Global Games & Categories | StreamWorld',
        description:
          'Explore 40 popular global games across Action & Adventure, Battle Royale, FPS, MOBA, Sports, RPG, Survival, and Mobile Gaming on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Games', path: '/games' },
          ]),
        ],
      };

    case 'game': {
      const game = discoveryService.getGameBySlug(route.slug);
      if (!game) {
        return {
          title: 'Game Not Found | StreamWorld',
          description: 'The requested gaming hub could not be found on StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          noindex: true,
          structuredData: [],
        };
      }
      const description = truncateSeoText(
        `${game.name} (${game.genre}) live streams and gaming videos on StreamWorld. ${game.summary}`,
        160
      );
      return {
        title: `${game.name} Live Streams & Videos | StreamWorld`,
        description,
        canonicalUrl,
        ogType: 'website',
        ogImage: game.artworkUrl ? buildAbsoluteUrl(origin, game.artworkUrl) : defaultOgImage,
        ogImageAlt: `${game.name} — ${game.genre} official game artwork`,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Games', path: '/games' },
            { name: game.name, path: `/games/${game.slug}` },
          ]),
        ],
      };
    }

    case 'countries':
      return {
        title: 'Gaming Countries & Regional Scenes | StreamWorld',
        description:
          'Discover gaming broadcasts, local languages, and creator hubs by country across North America, Asia, Europe, and South America.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Countries', path: '/countries' },
          ]),
        ],
      };

    case 'country': {
      const country = discoveryService.getCountryByCode(route.code);
      if (!country) {
        return {
          title: 'Country Not Found | StreamWorld',
          description: 'The requested country hub could not be found on StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          noindex: true,
          structuredData: [],
        };
      }
      return {
        title: `Gaming in ${country.name} — Streams & Creators | StreamWorld`,
        description: truncateSeoText(
          `Explore ${country.primaryLanguage} gaming streams, regional highlights, and featured creators from ${country.name} on StreamWorld.`,
          160
        ),
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Countries', path: '/countries' },
            { name: country.name, path: `/country/${country.code}` },
          ]),
        ],
      };
    }

    case 'creators':
      return {
        title: 'Global Gaming Creators Directory | StreamWorld',
        description:
          'Meet featured gaming creators from around the world streaming competitive shooters, battle royales, sandboxes, and MOBAs on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Creators', path: '/creators' },
          ]),
        ],
      };

    case 'explore':
      return {
        title: 'Explore Global Gaming, Countries & Creators | StreamWorld',
        description:
          'Filter global gaming videos, browse regional country scenes, and discover international gaming creators in one place on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Explore', path: '/explore' },
          ]),
        ],
      };

    case 'watch': {
      if (watchContext?.notFound) {
        return {
          title: 'Video Not Found | StreamWorld',
          description: 'The requested livestream or gaming video is unavailable on StreamWorld.',
          canonicalUrl,
          ogType: 'website',
          noindex: true,
          structuredData: [],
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
        `Watch ${title} by ${channel} in ${gameName} on StreamWorld. Discover live broadcasts, archived streams, and related gaming videos.`;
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
          name: 'StreamWorld',
          url: buildAbsoluteUrl(origin, '/'),
          logo: {
            '@type': 'ImageObject',
            url: buildAbsoluteUrl(origin, '/favicon.svg'),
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
        title: `${title} | StreamWorld`,
        description: truncateSeoText(fullDescription, 160),
        canonicalUrl,
        ogType: 'video.other',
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
          'Learn how StreamWorld organizes live gaming streams, recent creator videos, 40 popular game hubs, and regional gaming communities worldwide.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ]),
        ],
      };

    case 'contact':
      return {
        title: 'Contact StreamWorld — Community & Creator Inquiries',
        description:
          'Get in touch with StreamWorld for creator directory inquiries, game category requests, and platform support.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ]),
        ],
      };

    case 'privacy':
      return {
        title: 'Privacy Policy | StreamWorld',
        description:
          'Read the StreamWorld Privacy Policy covering session behavior, public discovery browsing, and embedded YouTube playback.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Privacy Policy', path: '/privacy' },
          ]),
        ],
      };

    case 'terms':
      return {
        title: 'Terms of Service | StreamWorld',
        description:
          'Review the StreamWorld Terms of Service governing platform browsing, embedded gaming streams, and creator attribution.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Terms of Service', path: '/terms' },
          ]),
        ],
      };

    case 'login':
      return {
        title: 'Sign In | StreamWorld',
        description: 'Sign in to your StreamWorld gaming account.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };

    case 'signup':
      return {
        title: 'Create Account | StreamWorld',
        description: 'Register for a StreamWorld gamer account and customize your profile.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };

    case 'forgotPassword':
      return {
        title: 'Reset Password | StreamWorld',
        description: 'Reset your StreamWorld account password via email.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };

    case 'profile':
      return {
        title: 'My Profile | StreamWorld',
        description: 'View your StreamWorld gamer profile.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };

    case 'editProfile':
      return {
        title: 'Edit Profile | StreamWorld',
        description: 'Update your StreamWorld public gamer profile.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };

    case 'account':
      return {
        title: 'My Account | StreamWorld',
        description: 'Manage your StreamWorld account settings and email verification.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };

    case 'admin':
      return {
        title: 'Admin Dashboard | StreamWorld',
        description: 'StreamWorld platform administration.',
        canonicalUrl,
        ogType: 'website',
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
        noindex: true,
        structuredData: [],
      };

    case 'publicProfile':
      return {
        title: `@${route.username} — Gamer Profile | StreamWorld`,
        description: `View @${route.username}'s public gamer profile on StreamWorld.`,
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: `@${route.username}`, path: `/u/${route.username}` },
          ]),
        ],
      };

    case 'community':
      return {
        title: 'Gaming Community Hub — Discussions & Reviews | StreamWorld',
        description:
          'Join gaming discussions, read player game reviews, share guides, and talk esports across 40 popular titles on the StreamWorld Community Hub.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Community', path: '/community' },
          ]),
        ],
      };

    case 'communityPost':
      return {
        title: 'Community Discussion Thread | StreamWorld',
        description:
          'Read player replies, share feedback, and join the gaming discussion on StreamWorld Community.',
        canonicalUrl,
        ogType: 'website',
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

    case 'affiliateProducts':
      return {
        title: 'Gaming Gear — Accessories, Hardware & Deals | StreamWorld',
        description:
          'Discover gaming accessories, hardware and gear worth checking out, including headsets, keyboards, monitors, PC components, and creator setups on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        ogImage: defaultOgImage,
        ogImageAlt: defaultOgImageAlt,
        structuredData: [
          buildBreadcrumbSchema(origin, [
            { name: 'Home', path: '/' },
            { name: 'Gaming Gear', path: '/affiliate-products' },
          ]),
        ],
      };

    case 'notFound':
      return {
        title: 'Page Not Found | StreamWorld',
        description: 'The requested page could not be found on StreamWorld.',
        canonicalUrl,
        ogType: 'website',
        noindex: true,
        structuredData: [],
      };
  }
}
