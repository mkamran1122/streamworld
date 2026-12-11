import { DEMO_GAMES } from '../data/demoCatalog';
import type { GameCategory, GameSlug } from '../types';

export function parseFirestoreTimestamp(value: unknown): Date | null {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    const d = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: number }).seconds === 'number'
  ) {
    const d = new Date((value as { seconds: number }).seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  return null;
}

/**
 * Normalizes a game title or Firestore `gameCategory` into a consistent lookup key
 * without stripping distinguishing tokens (e.g. V vs VI, Mobile vs Battlegrounds,
 * Warzone vs Mobile).
 */
export function normalizeGameKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[™®]/g, '')
    .replace(/['’]/g, '')
    .replace(/[:_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const EXACT_GAME_ALIAS_MAP: Map<string, GameSlug> = (() => {
  const map = new Map<string, GameSlug>();

  const register = (key: string, slug: GameSlug) => {
    const normalized = normalizeGameKey(key);
    if (normalized) {
      map.set(normalized, slug);
    }
  };

  for (const game of DEMO_GAMES) {
    register(game.slug, game.slug);
    register(game.slug.replace(/-/g, ' '), game.slug);
    register(game.name, game.slug);
    if (game.aliases) {
      for (const alias of game.aliases) {
        register(alias, game.slug);
      }
    }
  }

  // Explicit unambiguous aliases (never colliding GTA V vs VI, PUBG PC vs Mobile, or COD Warzone vs Mobile)
  register('grand theft auto 5', 'gta-5');
  register('grand theft auto 6', 'gta-6');
  register('gta v', 'gta-5');
  register('gta vi', 'gta-6');
  register('pubg: battlegrounds', 'pubg-battlegrounds');
  register('pubg battlegrounds', 'pubg-battlegrounds');
  register('pubg mobile', 'pubg-mobile');
  register('call of duty: warzone', 'call-of-duty-warzone');
  register('call of duty warzone', 'call-of-duty-warzone');
  register('call of duty: mobile', 'call-of-duty-mobile');
  register('call of duty mobile', 'call-of-duty-mobile');
  register('ea sports fc 26', 'ea-sports-fc-26');
  register('ea sports fc 25', 'ea-sports-fc-26');
  register('ea sports fc 24', 'ea-sports-fc-26');
  register('fc 26', 'ea-sports-fc-26');
  register('fc 25', 'ea-sports-fc-26');
  register('fc 24', 'ea-sports-fc-26');
  register('ea fc', 'ea-sports-fc-26');
  register('mobile legends bang bang', 'mobile-legends-bang-bang');
  register('ark survival ascended', 'ark-survival-ascended');
  register('honkai star rail', 'honkai-star-rail');
  register('final fantasy 14', 'final-fantasy-xiv');
  register('ff14', 'final-fantasy-xiv');
  register('ffxiv', 'final-fantasy-xiv');
  register('rdr 2', 'red-dead-redemption-2');

  return map;
})();

/**
 * Strictly maps a Firestore `gameCategory` string or game name to a canonical
 * `GameSlug` using exact normalized aliases. Never uses broad substring checks.
 * Unrecognized or ambiguous strings return `undefined` so they stay in general
 * gaming discovery instead of being assigned to the wrong game.
 */
export function matchGameSlug(category: string): GameSlug | undefined {
  const normalized = normalizeGameKey(category);
  if (!normalized) return undefined;
  return EXACT_GAME_ALIAS_MAP.get(normalized);
}

/**
 * Determines whether a stream/video belongs to a specific catalog game.
 */
export function doesRecordMatchGame(
  gameCategory: string,
  matchedGameSlug: GameSlug | undefined,
  targetSlug: GameSlug
): boolean {
  const resolved = matchedGameSlug ?? matchGameSlug(gameCategory);
  return resolved === targetSlug;
}

/**
 * Computes a single-pass O(S + V) count map of streams & videos per GameSlug.
 */
export function buildGameStreamCountMap(
  streams: ReadonlyArray<{ gameCategory: string; matchedGameSlug?: GameSlug }>,
  videos: ReadonlyArray<{ gameCategory: string; matchedGameSlug?: GameSlug }>
): Map<GameSlug, number> {
  const counts = new Map<GameSlug, number>();
  for (const s of streams) {
    const slug = s.matchedGameSlug ?? matchGameSlug(s.gameCategory);
    if (slug) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }
  for (const v of videos) {
    const slug = v.matchedGameSlug ?? matchGameSlug(v.gameCategory);
    if (slug) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Returns related games sharing overlapping discovery categories.
 */
export function getRelatedGames(
  game: GameCategory,
  allGames: GameCategory[],
  limit = 4
): GameCategory[] {
  const targetCategories = new Set(game.categories);

  return allGames
    .filter((candidate) => candidate.slug !== game.slug)
    .map((candidate) => {
      const overlap = candidate.categories.filter((c) =>
        targetCategories.has(c)
      ).length;
      const sameGenre =
        candidate.genre.toLowerCase() === game.genre.toLowerCase() ? 1 : 0;
      return {
        game: candidate,
        score: overlap * 2 + sameGenre,
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.game.name.localeCompare(b.game.name))
    .slice(0, limit)
    .map((entry) => entry.game);
}
