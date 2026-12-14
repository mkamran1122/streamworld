import type { GameDiscoveryCategory, GameSlug } from '../types';

export const GAME_DISCOVERY_CATEGORIES: GameDiscoveryCategory[] = [
  'Action & Adventure',
  'Battle Royale',
  'FPS & Tactical Shooter',
  'MOBA',
  'Sports & Racing',
  'RPG & MMORPG',
  'Survival & Sandbox',
  'Mobile Gaming',
];

export const GAME_SLUGS: readonly GameSlug[] = [
  'gta-6',
  'gta-5',
  'minecraft',
  'roblox',
  'fortnite',
  'pubg-battlegrounds',
  'pubg-mobile',
  'free-fire',
  'call-of-duty-warzone',
  'call-of-duty-mobile',
  'counter-strike-2',
  'valorant',
  'league-of-legends',
  'dota-2',
  'mobile-legends-bang-bang',
  'honor-of-kings',
  'apex-legends',
  'overwatch-2',
  'rainbow-six-siege',
  'rocket-league',
  'ea-sports-fc-26',
  'efootball',
  'genshin-impact',
  'honkai-star-rail',
  'wuthering-waves',
  'world-of-warcraft',
  'final-fantasy-xiv',
  'rust',
  'ark-survival-ascended',
  'palworld',
  'marvel-rivals',
  'dead-by-daylight',
  'brawl-stars',
  'clash-royale',
  'clash-of-clans',
  'stumble-guys',
  'among-us',
  'terraria',
  'elden-ring',
  'red-dead-redemption-2',
] as const;

export const COUNTRY_CODES: readonly string[] = [
  'US',
  'IN',
  'BR',
  'JP',
  'KR',
  'GB',
  'DE',
  'ID',
  'FR',
  'TR',
  'PK',
] as const;

/**
 * Shared, complete meta descriptions for all 40 game hub routes.
 * Used identically by both vite.config.ts prerendering and src/utils/seo.ts runtime SEO.
 * Entries for palworld and rust preserve their original complete sentences verbatim.
 */
export const GAME_SEO_DESCRIPTIONS: Record<GameSlug, string> = {
  'gta-6':
    'Follow Grand Theft Auto VI streams, videos, and reviews on StreamWorld: Vice City and Leonida trailer breakdowns, analysis, and discussions.',
  'gta-5':
    'Watch Grand Theft Auto V streams, videos, and reviews on StreamWorld: custom roleplay servers, stunt circuits, and Los Santos heist broadcasts.',
  minecraft:
    'Watch Minecraft live streams, videos, and player reviews on StreamWorld: megabuilds, hardcore survival runs, SMP stories, and redstone builds.',
  roblox:
    'Watch Roblox live streams, videos, and player reviews on StreamWorld: community worlds, obby speedruns, tycoon builds, and developer showcases.',
  fortnite:
    'Watch Fortnite live streams, videos, and reviews on StreamWorld: Zero Build ranked climbs, seasonal live events, cups, and UEFN showcases.',
  'pubg-battlegrounds':
    'Watch PUBG Battlegrounds streams, videos, and reviews on StreamWorld: tactical PC squad rotations, esports scrims, and sniper highlights.',
  'pubg-mobile':
    'Watch PUBG Mobile live streams, videos, and reviews on StreamWorld: competitive squad scrims, regional qualifiers, and final-circle clutches.',
  'free-fire':
    'Watch Free Fire live streams, videos, and reviews on StreamWorld: 10-minute survival drops, Clash Squad customs, and mobile championship matches.',
  'call-of-duty-warzone':
    'Watch Call of Duty Warzone streams, videos, and reviews on StreamWorld: Resurgence and Battle Royale drops, Ranked Play, and loadout guides.',
  'call-of-duty-mobile':
    'Watch Call of Duty Mobile streams, videos, and reviews on StreamWorld: ranked Search & Destroy, mobile Battle Royale, and tournament coverage.',
  'counter-strike-2':
    'Watch Counter-Strike 2 live streams, videos, and reviews on StreamWorld: FACEIT Level 10 matches, Major qualifiers, smoke lineups, and AWP rounds.',
  valorant:
    'Watch VALORANT live streams, videos, and player reviews on StreamWorld: Radiant ranked queues, VCT watch parties, utility guides, and aim breakdowns.',
  'league-of-legends':
    'Watch League of Legends streams, videos, and reviews on StreamWorld: Challenger solo queue, LCK and LEC coverage, and champion mastery streams.',
  'dota-2':
    'Watch Dota 2 live streams, videos, and player reviews on StreamWorld: Immortal drafting, international qualifiers, and macro strategy coaching.',
  'mobile-legends-bang-bang':
    'Watch Mobile Legends: Bang Bang streams, videos, and reviews on StreamWorld: Mythic ranked climbs, MPL leagues, and 5v5 mobile teamfights.',
  'honor-of-kings':
    'Watch Honor of Kings live streams, videos, and reviews on StreamWorld: 5v5 lane clashes, Grandmaster ranked, and mobile MOBA tournaments.',
  'apex-legends':
    'Watch Apex Legends live streams, videos, and player reviews on StreamWorld: ALGS scrims, Predator ranked pushes, movement tech, and trio comms.',
  'overwatch-2':
    'Watch Overwatch 2 live streams, videos, and reviews on StreamWorld: Grandmaster lobbies, OWCS broadcasts, and coordinated ultimate combos.',
  'rainbow-six-siege':
    'Watch Rainbow Six Siege live streams, videos, and reviews on StreamWorld: tactical site holds, operator synergy guides, and Champion stacks.',
  'rocket-league':
    'Watch Rocket League live streams, videos, and reviews on StreamWorld: Supersonic Legend aerials, RLCS tournaments, and 3v3 team plays.',
  'ea-sports-fc-26':
    'Watch EA Sports FC 26 live streams, videos, and reviews on StreamWorld: Weekend League Champions, Pro Clubs tournaments, and formation guides.',
  efootball:
    'Watch eFootball live streams, videos, and reviews on StreamWorld: cross-platform Dream Team divisions, Championship matches, and squad guides.',
  'genshin-impact':
    'Watch Genshin Impact live streams, videos, and reviews on StreamWorld: Spiral Abyss team showcases, Teyvat exploration, and version updates.',
  'honkai-star-rail':
    'Watch Honkai: Star Rail streams, videos, and reviews on StreamWorld: Memory of Chaos clears, Astral Express story runs, and build guides.',
  'wuthering-waves':
    'Watch Wuthering Waves live streams, videos, and reviews on StreamWorld: Tower of Adversity speedruns, boss parries, and Resonator guides.',
  'world-of-warcraft':
    'Watch World of Warcraft streams, videos, and reviews on StreamWorld: Mythic raid races, Mythic+ dungeon pushes, and Azeroth arena matches.',
  'final-fantasy-xiv':
    'Watch Final Fantasy XIV streams, videos, and reviews on StreamWorld: Ultimate raids, Savage progression, story streams, and housing tours.',
  rust:
    'Watch Rust live streams, gameplay videos, and player reviews on StreamWorld. Wipe-day base building, raid defense marathons, and high-stakes survival alliances.',
  'ark-survival-ascended':
    'Watch ARK: Survival Ascended live streams, videos, and reviews on StreamWorld: dinosaur taming, boss arena prep, and tribe PvP/PvE servers.',
  palworld:
    'Watch Palworld live streams, gameplay videos, and player reviews on StreamWorld. Base automation setups, Pal breeding guides, and co-op tower boss expeditions.',
  'marvel-rivals':
    'Watch Marvel Rivals live streams, videos, and reviews on StreamWorld: 6v6 superhero team-ups, ranked climbs, and seasonal tournament scrims.',
  'dead-by-daylight':
    'Watch Dead by Daylight live streams, videos, and reviews on StreamWorld: 4v1 killer and survivor chases, perk builds, and custom matches.',
  'brawl-stars':
    'Watch Brawl Stars live streams, videos, and reviews on StreamWorld: ranked Gem Grab and Brawl Ball, World Finals qualifiers, and Brawler mastery.',
  'clash-royale':
    'Watch Clash Royale live streams, videos, and reviews on StreamWorld: Ultimate Champion ladder pushes, CRL matches, and meta deck showcases.',
  'clash-of-clans':
    'Watch Clash of Clans live streams, videos, and reviews on StreamWorld: Clan War Leagues, Legend League attacks, and base design walkthroughs.',
  'stumble-guys':
    'Watch Stumble Guys live streams, videos, and reviews on StreamWorld: custom viewer obstacle races, Block Dash clutches, and party tournaments.',
  'among-us':
    'Watch Among Us live streams, videos, and player reviews on StreamWorld: modded crewmate lobbies, deduction debates, and creator group sessions.',
  terraria:
    'Watch Terraria live streams, videos, and player reviews on StreamWorld: Master Mode bosses, modded Calamity runs, and 2D sandbox builds.',
  'elden-ring':
    'Watch Elden Ring live streams, videos, and player reviews on StreamWorld: boss challenge runs, Shadow of the Erdtree, PvP duels, and lore.',
  'red-dead-redemption-2':
    'Watch Red Dead Redemption 2 streams, videos, and reviews on StreamWorld: frontier story runs, Red Dead Online posses, and open-world roaming.',
};

/**
 * Shared, complete meta descriptions for all 11 country hub routes.
 * Used identically by both vite.config.ts prerendering and src/utils/seo.ts runtime SEO.
 */
export const COUNTRY_SEO_DESCRIPTIONS: Record<string, string> = {
  US: 'Discover English gaming streams and creators from the United States on StreamWorld, covering esports, sandboxes, and competitive FPS.',
  IN: 'Discover Hindi gaming streams and creators from India on StreamWorld, covering mobile battle royale tournaments and tactical scrims.',
  BR: 'Discover Portuguese gaming streams and creators from Brazil on StreamWorld, covering FPS, Free Fire, and football simulation communities.',
  JP: 'Discover Japanese gaming streams and creators from Japan on StreamWorld, covering tactical FPS ranked, Apex scrims, and sandbox streams.',
  KR: 'Discover Korean gaming streams and creators from South Korea on StreamWorld, covering high-elo MOBAs, pro scrims, and tactical play.',
  GB: 'Discover English gaming streams and creators from the United Kingdom on StreamWorld, covering EA Sports FC, Minecraft SMP, and tournaments.',
  DE: 'Discover German gaming streams and creators from Germany on StreamWorld, covering Counter-Strike 2 leagues, sims, and European events.',
  ID: 'Discover Indonesian gaming streams and creators from Indonesia on StreamWorld, covering mobile esports, Free Fire customs, and watch parties.',
  FR: 'Discover French gaming streams and creators from France on StreamWorld, covering League of Legends, creative builds, and arena events.',
  TR: 'Discover Turkish gaming streams and creators from Turkey on StreamWorld, covering VALORANT circuits, CS2 highlights, and football streams.',
  PK: 'Discover Urdu gaming streams and creators from Pakistan on StreamWorld, covering mobile battle royale, tactical FPS, and fighting games.',
};

/**
 * Returns the canonical route path for a country hub.
 * Preserves existing uppercase URLs for the original 10 countries while
 * keeping Pakistan at its canonical lowercase path (/country/pk).
 */
export function getCountryRoutePath(code: string): string {
  const upper = code.trim().toUpperCase();
  const slug = upper === 'PK' ? 'pk' : upper;
  return `/country/${encodeURIComponent(slug)}`;
}

export function getGameSeoDescription(game: {
  slug: GameSlug;
  name: string;
  summary: string;
}): string {
  const curated = GAME_SEO_DESCRIPTIONS[game.slug];
  if (curated) {
    return curated;
  }
  const combined = `Watch ${game.name} live streams, gameplay videos, and player reviews on StreamWorld. ${game.summary}`
    .replace(/\s+/g, ' ')
    .trim();
  if (combined.length <= 160) {
    return combined;
  }
  return `Watch ${game.name} live streams, gameplay videos, and player reviews on StreamWorld.`;
}

export function getCountrySeoDescription(country: {
  code: string;
  name: string;
  primaryLanguage: string;
  description: string;
}): string {
  const code = country.code.toUpperCase();
  const curated = COUNTRY_SEO_DESCRIPTIONS[code];
  if (curated) {
    return curated;
  }
  const combined = `Discover ${country.primaryLanguage} gaming streams and creators from ${country.name} on StreamWorld. ${country.description}`
    .replace(/\s+/g, ' ')
    .trim();
  if (combined.length <= 160) {
    return combined;
  }
  return `Discover ${country.primaryLanguage} gaming streams and creators from ${country.name} on StreamWorld.`;
}

function formatEnglishList(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? '';
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function getIndefiniteArticle(phrase: string): 'a' | 'an' {
  return /^(?:[aeiou]|fps\b|mmorpg\b|rpg\b)/i.test(phrase.trim()) ? 'an' : 'a';
}

export const GAMES_DIRECTORY_HEADING = 'Games Directory & Game Categories';

export function buildGamesDirectoryIntro(gameCount: number): string {
  return `Browse ${gameCount} game hubs on StreamWorld organized across ${formatEnglishList(
    GAME_DISCOVERY_CATEGORIES
  )}. Open any game page to explore live streams, gameplay videos, stream replays, and player reviews.`;
}

export function buildGamesCatalogHeading(
  selectedCategory: 'All' | GameDiscoveryCategory,
  totalGames: number
): string {
  return selectedCategory === 'All'
    ? `All ${totalGames} Game Hubs`
    : `${selectedCategory} Games`;
}

export interface GamePageContent {
  semanticSubtitle: string;
  description: string;
  metaLine: string;
  verifiedPlatformLabel?: string;
  aliasesLine?: string;
}

export function getVerifiedGamePlatformLabel(game: {
  genre: string;
  categories: readonly GameDiscoveryCategory[];
  summary: string;
  aliases?: readonly string[];
}): string | undefined {
  const labels: string[] = [];
  const hasCrossPlatform = /\bcross-platform\b/i.test(game.summary);
  const hasPc =
    /\bpc\b/i.test(game.summary) ||
    (game.aliases ?? []).some((alias) => /\bpc\b/i.test(alias));
  const hasMobile =
    game.categories.includes('Mobile Gaming') || /\bmobile\b/i.test(game.genre);

  if (hasCrossPlatform) {
    labels.push('Cross-platform');
  }
  if (hasPc) {
    labels.push('PC');
  }
  if (hasMobile) {
    labels.push('Mobile');
  }

  return labels.length > 0 ? labels.join(' · ') : undefined;
}

/**
 * Shared, strictly factual on-page content builder for /games/:slug pages.
 * Uses only verified fields from demoCatalog.ts (name, genre, publisher,
 * summary, categories, aliases, and explicit platform cues) so runtime
 * rendering and Vite prerendered HTML stay identical.
 */
export function buildGamePageContent(game: {
  name: string;
  genre: string;
  publisher: string;
  summary: string;
  categories: readonly GameDiscoveryCategory[];
  aliases?: readonly string[];
}): GamePageContent {
  const semanticSubtitle = `Live Streams, Videos & Reviews for ${game.name}`;
  const verifiedPlatformLabel = getVerifiedGamePlatformLabel(game);
  const metaLine = verifiedPlatformLabel
    ? `${game.genre} · ${game.publisher} · ${verifiedPlatformLabel}`
    : `${game.genre} · ${game.publisher}`;

  const article = getIndefiniteArticle(game.genre);
  const cleanSummary = game.summary.trim().replace(/\.*$/, '.');
  const categorySentence =
    game.categories.length > 1
      ? `Categorized under ${formatEnglishList(game.categories)} on StreamWorld.`
      : game.categories.length === 1 && game.categories[0] !== game.genre
        ? `Categorized under ${game.categories[0]} on StreamWorld.`
        : '';

  const aliasesLine =
    game.aliases && game.aliases.length > 0
      ? `Commonly searched as ${formatEnglishList(game.aliases)}.`
      : undefined;

  const description = [
    `${game.name} is ${article} ${game.genre} game published by ${game.publisher}.`,
    cleanSummary,
    categorySentence,
    aliasesLine ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    semanticSubtitle,
    description,
    metaLine,
    verifiedPlatformLabel,
    aliasesLine,
  };
}

export interface RelatedGameCandidate {
  slug: GameSlug;
  genre: string;
  categories: readonly GameDiscoveryCategory[];
}

/**
 * Computes a deterministic, category-relevant related-games map that spreads
 * inbound links evenly across all games (least-linked candidates preferred
 * first, then highest category overlap, same genre, and slug order).
 * Shared by both runtime getRelatedGames() and vite.config.ts prerendering.
 */
export function buildBalancedRelatedGameSlugsMap<T extends RelatedGameCandidate>(
  allGames: readonly T[],
  limit = 4
): Map<GameSlug, T[]> {
  const inbound = new Map<GameSlug, number>();
  const candidateCounts = new Map<GameSlug, number>();

  for (const game of allGames) {
    inbound.set(game.slug, 0);
    const targetCats = new Set(game.categories);
    const count = allGames.filter(
      (c) => c.slug !== game.slug && c.categories.some((cat) => targetCats.has(cat))
    ).length;
    candidateCounts.set(game.slug, count);
  }

  // Fill games with the smallest eligible peer pool first (e.g. niche categories).
  const ordered = [...allGames].sort((a, b) => {
    const ca = candidateCounts.get(a.slug) ?? 0;
    const cb = candidateCounts.get(b.slug) ?? 0;
    return ca - cb || a.slug.localeCompare(b.slug);
  });

  const result = new Map<GameSlug, T[]>();

  for (const game of ordered) {
    const targetCats = new Set(game.categories);
    const picks = allGames
      .filter((candidate) => candidate.slug !== game.slug)
      .map((candidate) => ({
        candidate,
        overlap: candidate.categories.filter((cat) => targetCats.has(cat)).length,
        sameGenre:
          candidate.genre.toLowerCase() === game.genre.toLowerCase() ? 1 : 0,
      }))
      .filter((entry) => entry.overlap > 0)
      .sort((a, b) => {
        const ia = inbound.get(a.candidate.slug) ?? 0;
        const ib = inbound.get(b.candidate.slug) ?? 0;
        return (
          ia - ib ||
          b.overlap - a.overlap ||
          b.sameGenre - a.sameGenre ||
          a.candidate.slug.localeCompare(b.candidate.slug)
        );
      })
      .slice(0, limit)
      .map((entry) => entry.candidate);

    result.set(game.slug, picks);
    for (const pick of picks) {
      inbound.set(pick.slug, (inbound.get(pick.slug) ?? 0) + 1);
    }
  }

  return result;
}

/**
 * Returns deduplicated, trimmed verified aliases for a game (excluding exact
 * matches to the canonical game name) or undefined when none exist.
 * Shared by src/utils/seo.ts and vite.config.ts for VideoGame.alternateName.
 */
export function getVerifiedGameAliases(game: {
  name: string;
  aliases?: readonly string[];
}): string[] | undefined {
  if (!game.aliases || game.aliases.length === 0) {
    return undefined;
  }
  const nameLower = game.name.trim().toLowerCase();
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of game.aliases) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (key === nameLower || seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

