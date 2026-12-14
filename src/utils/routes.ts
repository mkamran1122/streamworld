import {
  COUNTRY_CODES,
  GAME_SLUGS,
  getCountryRoutePath,
} from '../data/routeMetadata';
import type { GameSlug, PageRoute } from '../types';

const VALID_GAME_SLUGS = new Set<string>(GAME_SLUGS);
const VALID_COUNTRY_CODES = new Set<string>(COUNTRY_CODES);

/**
 * Preserves legacy slug links from the original 15-game catalog cleanly.
 */
const LEGACY_GAME_SLUG_MAP: Record<string, GameSlug> = {
  'gta-v': 'gta-5',
  'gta-vi': 'gta-6',
  pubg: 'pubg-battlegrounds',
  'call-of-duty': 'call-of-duty-warzone',
  'ea-sports-fc': 'ea-sports-fc-26',
  'mobile-legends': 'mobile-legends-bang-bang',
};

export function resolveCanonicalGameSlug(rawSlug: string): GameSlug | null {
  const lowered = rawSlug.trim().toLowerCase();
  if (VALID_GAME_SLUGS.has(lowered)) {
    return lowered as GameSlug;
  }
  return LEGACY_GAME_SLUG_MAP[lowered] ?? null;
}

export function parsePathnameToRoute(pathname: string): PageRoute {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (cleaned === '/') {
    return { page: 'home' };
  }

  const parts = cleaned.replace(/^\/+/, '').split('/');
  const segment = parts[0]?.toLowerCase() ?? '';
  const param = parts[1] ? decodeURIComponent(parts[1]) : '';

  if (parts.length > 2) {
    return { page: 'notFound', path: cleaned };
  }

  switch (segment) {
    case 'live':
      return param ? { page: 'notFound', path: cleaned } : { page: 'live' };
    case 'videos':
      return param ? { page: 'notFound', path: cleaned } : { page: 'videos' };
    case 'trending':
      return param ? { page: 'notFound', path: cleaned } : { page: 'trending' };
    case 'games': {
      if (!param) return { page: 'games' };
      const resolvedSlug = resolveCanonicalGameSlug(param);
      return resolvedSlug
        ? { page: 'game', slug: resolvedSlug }
        : { page: 'notFound', path: cleaned };
    }
    case 'countries':
      return param ? { page: 'notFound', path: cleaned } : { page: 'countries' };
    case 'country':
      if (!param) return { page: 'countries' };
      return VALID_COUNTRY_CODES.has(param.toUpperCase())
        ? { page: 'country', code: param.toUpperCase() }
        : { page: 'notFound', path: cleaned };
    case 'creators':
      return param ? { page: 'notFound', path: cleaned } : { page: 'creators' };
    case 'explore':
      return param ? { page: 'notFound', path: cleaned } : { page: 'explore' };
    case 'community':
      return param ? { page: 'communityPost', postId: param } : { page: 'community' };
    case 'watch':
      return param ? { page: 'watch', id: param } : { page: 'notFound', path: cleaned };
    case 'about':
      return param ? { page: 'notFound', path: cleaned } : { page: 'about' };
    case 'contact':
      return param ? { page: 'notFound', path: cleaned } : { page: 'contact' };
    case 'privacy':
      return param ? { page: 'notFound', path: cleaned } : { page: 'privacy' };
    case 'terms':
      return param ? { page: 'notFound', path: cleaned } : { page: 'terms' };
    case 'affiliate-disclosure':
      return param ? { page: 'notFound', path: cleaned } : { page: 'affiliateDisclosure' };
    case 'login':
      return param ? { page: 'notFound', path: cleaned } : { page: 'login' };
    case 'signup':
    case 'register':
      return param ? { page: 'notFound', path: cleaned } : { page: 'signup' };
    case 'forgot-password':
      return param ? { page: 'notFound', path: cleaned } : { page: 'forgotPassword' };
    case 'profile':
      if (!param) return { page: 'profile' };
      return param.toLowerCase() === 'edit'
        ? { page: 'editProfile' }
        : { page: 'notFound', path: cleaned };
    case 'account':
      return param ? { page: 'notFound', path: cleaned } : { page: 'account' };
    case 'admin':
      return param ? { page: 'notFound', path: cleaned } : { page: 'admin' };
    case 'feed':
      return param ? { page: 'notFound', path: cleaned } : { page: 'feed' };
    case 'notifications':
      return param ? { page: 'notFound', path: cleaned } : { page: 'notifications' };
    case 'u':
      return param && /^[a-zA-Z0-9_]{3,20}$/.test(param)
        ? { page: 'publicProfile', username: param }
        : { page: 'notFound', path: cleaned };
    case 'gaming-gear':
    case 'affiliate-products':
      return param ? { page: 'notFound', path: cleaned } : { page: 'affiliateProducts' };
    default:
      return { page: 'notFound', path: cleaned };
  }
}

export function routeToPath(route: PageRoute): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'live':
      return '/live';
    case 'videos':
    case 'trending':
      return '/videos';
    case 'games':
      return '/games';
    case 'game':
      return `/games/${encodeURIComponent(route.slug)}`;
    case 'countries':
      return '/countries';
    case 'country':
      return getCountryRoutePath(route.code);
    case 'creators':
      return '/creators';
    case 'explore':
      return '/explore';
    case 'community':
      return '/community';
    case 'communityPost':
      return `/community/${encodeURIComponent(route.postId)}`;
    case 'watch':
      return `/watch/${encodeURIComponent(route.id)}`;
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'privacy':
      return '/privacy';
    case 'terms':
      return '/terms';
    case 'affiliateDisclosure':
      return '/affiliate-disclosure';
    case 'login':
      return '/login';
    case 'signup':
      return '/signup';
    case 'forgotPassword':
      return '/forgot-password';
    case 'profile':
      return '/profile';
    case 'editProfile':
      return '/profile/edit';
    case 'account':
      return '/account';
    case 'admin':
      return '/admin';
    case 'feed':
      return '/feed';
    case 'notifications':
      return '/notifications';
    case 'publicProfile':
      return `/u/${encodeURIComponent(route.username)}`;
    case 'affiliateProducts':
      return '/gaming-gear';
    case 'notFound':
      return route.path || '/404';
  }
}
