import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import { getCountryHubContent } from './src/data/countryHubContent.ts';
import {
  DEMO_COUNTRIES,
  DEMO_CREATORS,
  DEMO_GAMES,
  DEMO_STREAMS,
  GAME_DISCOVERY_CATEGORIES,
} from './src/data/demoCatalog.ts';
import { getGameHubContent } from './src/data/gameHubContent.ts';
import { GAMING_GEAR_FAQS } from './src/data/gamingGearFaqs.ts';
import {
  buildBalancedRelatedGameSlugsMap,
  buildGamePageContent,
  buildGamesCatalogHeading,
  buildGamesDirectoryIntro,
  GAMES_DIRECTORY_HEADING,
  getCountryRoutePath,
  getCountrySeoDescription,
  getGameSeoDescription,
  getVerifiedGameAliases,
} from './src/data/routeMetadata.ts';

interface StaticSeoRoute {
  routePath: string;
  canonicalPath?: string;
  omitCanonical?: boolean;
  title: string;
  description: string;
  ogImage: string;
  ogImageAlt: string;
  noindex?: boolean;
  structuredData: Array<Record<string, unknown>>;
  prerenderHtml: string;
}

const DEFAULT_CANONICAL_SITE_URL = 'https://streamworld.online';
const DEFAULT_HERO_IMAGE = '/src/assets/images/hero_gaming_arena_1796534603294.jpg';
const DEFAULT_HERO_ALT =
  'StreamWorld global gaming streams and esports arena showcase';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncateText(text: string, maxLength = 160): string {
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
  return `${truncateText(gameName, 29)} Streams & Videos | StreamWorld`;
}

function toAbsoluteUrl(origin: string, urlPath: string): string {
  if (/^https?:\/\//i.test(urlPath)) {
    return urlPath;
  }
  const normalized = urlPath.startsWith('/') ? urlPath : `/${urlPath}`;
  return origin ? `${origin}${normalized}` : normalized;
}

function buildCollectionPageJsonLd(params: {
  origin: string;
  routePath: string;
  name: string;
  description: string;
  breadcrumbId: string;
  mainEntityId?: string;
}): Record<string, unknown> {
  const canonicalUrl = toAbsoluteUrl(params.origin, params.routePath);
  const homeUrl = toAbsoluteUrl(params.origin, '/');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#webpage`,
    name: params.name,
    description: params.description,
    url: canonicalUrl,
    inLanguage: 'en-US',
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${homeUrl}#website`,
      name: 'StreamWorld',
      url: homeUrl,
    },
    breadcrumb: {'@id': params.breadcrumbId},
    ...(params.mainEntityId ? {mainEntity: {'@id': params.mainEntityId}} : {}),
  };
}

function buildBreadcrumbJsonLd(
  origin: string,
  items: Array<{name: string; path: string}>,
  id?: string
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    ...(id ? {'@id': id} : {}),
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(origin, item.path),
    })),
  };
}

function renderBreadcrumbsHtml(
  breadcrumbs: Array<{name: string; path: string}>
): string {
  if (breadcrumbs.length === 0) {
    return '';
  }
  const chevronSvg =
    '<svg class="h-3 w-3 shrink-0 text-slate-600 sm:h-3.5 sm:w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  const itemsHtml = breadcrumbs
    .map((item, idx) => {
      const isLast = idx === breadcrumbs.length - 1;
      const sep = idx > 0 ? chevronSvg : '';
      const content = isLast
        ? `<span aria-current="page" class="font-medium text-slate-200">${escapeHtml(item.name)}</span>`
        : `<a href="${escapeHtml(item.path)}" class="transition-colors hover:text-white">${escapeHtml(item.name)}</a>`;
      return `<li class="inline-flex min-w-0 items-center gap-1.5">${sep}${content}</li>`;
    })
    .join('');

  return `<nav aria-label="Breadcrumb" class="mb-2"><ol class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-400 sm:text-xs">${itemsHtml}</ol></nav>`;
}

function renderShellContent(
  heading: string,
  summary: string,
  links: Array<{href: string; label: string}>,
  extraHtml = '',
  breadcrumbs: Array<{name: string; path: string}> = []
): string {
  const navLinks = [
    {href: '/', label: 'Home'},
    {href: '/live', label: 'Live Streams'},
    {href: '/videos', label: 'Trending Videos'},
    {href: '/games', label: 'Games'},
    {href: '/community', label: 'Community'},
    {href: '/explore', label: 'Explore'},
    {href: '/gaming-gear', label: 'Gaming Gear'},
  ]
    .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join(' · ');

  const footerLinks = [
    {href: '/countries', label: 'Countries'},
    {href: '/creators', label: 'Creators'},
    {href: '/about', label: 'About'},
    {href: '/contact', label: 'Contact'},
    {href: '/privacy', label: 'Privacy Policy'},
    {href: '/terms', label: 'Terms of Service'},
    {href: '/affiliate-disclosure', label: 'Affiliate Disclosure'},
  ]
    .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join(' · ');

  const bodyLinks = links
    .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`)
    .join('');

  const breadcrumbHtml = renderBreadcrumbsHtml(breadcrumbs);

  return `<div class="mx-auto max-w-7xl px-4 py-10 text-slate-100">
  <header class="border-b border-white/10 pb-4 text-sm text-slate-400">
    <nav aria-label="Primary Navigation">${navLinks}</nav>
  </header>
  <main class="py-8 space-y-4">
    ${breadcrumbHtml}
    <h1 class="text-3xl font-bold text-white">${escapeHtml(heading)}</h1>
    <p class="text-slate-300 max-w-2xl">${escapeHtml(summary)}</p>
    ${extraHtml}
    ${bodyLinks ? `<ul class="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-4 text-sm text-violet-300">${bodyLinks}</ul>` : ''}
  </main>
  <footer class="border-t border-white/10 pt-4 text-xs text-slate-400">
    <nav aria-label="Footer Navigation">${footerLinks}</nav>
  </footer>
</div>`;
}

function renderPrerenderSection(heading: string, bodyHtml: string): string {
  return `<section class="space-y-2 pt-3"><h2 class="text-lg font-semibold text-white">${escapeHtml(heading)}</h2>${bodyHtml}</section>`;
}

function renderInlineLink(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" class="text-violet-300 underline">${escapeHtml(label)}</a>`;
}

const PRERENDER_COMMUNITY_CATEGORIES = [
  'General Gaming',
  'PC Gaming',
  'PlayStation',
  'Xbox',
  'Mobile Gaming',
  'Esports',
  'Gaming News',
  'Game Help & Guides',
  'Looking for Teammates',
] as const;

function buildStaticSeoRoutes(siteOrigin: string): StaticSeoRoute[] {
  const homeUrl = toAbsoluteUrl(siteOrigin, '/');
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
    logo: toAbsoluteUrl(siteOrigin, '/android-chrome-512x512.png'),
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
      target: `${toAbsoluteUrl(siteOrigin, '/live')}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  const gameLinks = DEMO_GAMES.map((g) => ({
    href: `/games/${g.slug}`,
    label: g.name,
  }));

  const countryLinks = DEMO_COUNTRIES.map((c) => ({
    href: getCountryRoutePath(c.code),
    label: `${c.name} (${c.primaryLanguage})`,
  }));

  const gamingGearTitle = 'Gaming Gear, Headsets, Mice & Setups | StreamWorld';
  const gamingGearDescription =
    'Explore curated gaming gear including headsets, mechanical keyboards, gaming mice, controllers, monitors, and streaming setups on StreamWorld.';
  const gamingGearCanonical = toAbsoluteUrl(siteOrigin, '/gaming-gear');
  const gamingGearBreadcrumbId = `${gamingGearCanonical}#breadcrumb`;
  const gamingGearFaqHtml = `<section class="pt-6 space-y-3"><h2 class="text-lg font-semibold text-white">Frequently Asked Questions</h2><dl class="space-y-3 text-sm">${GAMING_GEAR_FAQS.map(
    (faq) =>
      `<div><dt class="font-medium text-white">${escapeHtml(faq.question)}</dt><dd class="text-slate-300 mt-1">${escapeHtml(faq.answer)}</dd></div>`
  ).join('')}</dl></section>`;

  const liveTitle = 'Live Gaming Streams & Esports Broadcasts | StreamWorld';
  const liveDescription =
    'Watch active gaming livestreams and esports broadcasts across VALORANT, Minecraft, GTA V, PUBG Mobile, Fortnite, and more from global creators.';
  const liveBreadcrumbId = `${toAbsoluteUrl(siteOrigin, '/live')}#breadcrumb`;

  const videosTitle = 'Trending Gaming Videos & Stream Replays | StreamWorld';
  const videosDescription =
    'Watch recent gaming videos, archived livestream replays, esports highlights, and creator gameplay guides across top PC, console, and mobile games.';
  const videosBreadcrumbId = `${toAbsoluteUrl(siteOrigin, '/videos')}#breadcrumb`;

  const gamesTitle = '40 Popular Global Games & Game Categories | StreamWorld';
  const gamesDescription =
    'Browse 40 popular PC, console, and mobile game hubs across FPS, Battle Royale, MOBA, RPG, Survival, and Sports & Racing genres on StreamWorld.';
  const gamesCanonical = toAbsoluteUrl(siteOrigin, '/games');
  const gamesBreadcrumbId = `${gamesCanonical}#breadcrumb`;
  const gamesItemListId = `${gamesCanonical}#itemlist`;

  const communityTitle = 'Gaming Community Hub — Discussions & Reviews | StreamWorld';
  const communityDescription =
    'Join PC, console, and mobile gaming discussions, esports threads, gameplay guides, setups, and player reviews on the StreamWorld Community Hub.';
  const communityBreadcrumbId = `${toAbsoluteUrl(siteOrigin, '/community')}#breadcrumb`;

  const exploreTitle = 'Explore Global Gaming, Countries & Creators | StreamWorld';
  const exploreDescription =
    'Filter global gaming broadcasts, browse regional gaming scenes by language, and discover featured creators worldwide on StreamWorld Explore.';
  const exploreBreadcrumbId = `${toAbsoluteUrl(siteOrigin, '/explore')}#breadcrumb`;

  const countriesTitle = 'Global Gaming Countries & Regional Scenes | StreamWorld';
  const countriesDescription =
    'Explore international gaming communities, local broadcast languages, and regional creator hubs across North America, Asia, Europe, and Latin America.';
  const countriesCanonical = toAbsoluteUrl(siteOrigin, '/countries');
  const countriesBreadcrumbId = `${countriesCanonical}#breadcrumb`;
  const countriesItemListId = `${countriesCanonical}#itemlist`;

  const creatorsTitle = 'Global Gaming Creators & Streamers Hub | StreamWorld';
  const creatorsDescription =
    'Discover gaming creators worldwide streaming competitive shooters, battle royales, survival sandboxes, and MOBAs across languages on StreamWorld.';
  const creatorsCanonical = toAbsoluteUrl(siteOrigin, '/creators');
  const creatorsBreadcrumbId = `${creatorsCanonical}#breadcrumb`;
  const creatorsItemListId = `${creatorsCanonical}#itemlist`;

  const liveBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Live Streams', path: '/live'},
  ];
  const videosBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Videos', path: '/videos'},
  ];
  const gamesBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Games', path: '/games'},
  ];
  const communityBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Community', path: '/community'},
  ];
  const gamingGearBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Gaming Gear', path: '/gaming-gear'},
  ];
  const exploreBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Explore', path: '/explore'},
  ];
  const countriesBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Countries', path: '/countries'},
  ];
  const creatorsBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Creators', path: '/creators'},
  ];
  const aboutBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'About', path: '/about'},
  ];
  const contactBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Contact', path: '/contact'},
  ];
  const privacyBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Privacy Policy', path: '/privacy'},
  ];
  const termsBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Terms of Service', path: '/terms'},
  ];
  const affiliateDisclosureBreadcrumbs = [
    {name: 'Home', path: '/'},
    {name: 'Affiliate Disclosure', path: '/affiliate-disclosure'},
  ];

  const staticPages: StaticSeoRoute[] = [
    {
      routePath: '/',
      title: 'StreamWorld — Live Gaming Streams, Videos & Game Hubs',
      description:
        'Watch live gaming streams, trending gaming videos, 40 popular game hubs, creator communities, and curated gaming gear worldwide on StreamWorld.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [websiteSchema, organizationSchema],
      prerenderHtml: renderShellContent(
        "Discover Gaming. Watch What's Live.",
        'Explore live gaming streams, recent replays, trending videos, and community discussions across 40 game hubs and 11 country scenes—organized by game, country, and language.',
        [],
        [
          renderPrerenderSection(
            'Popular Games',
            `<ul class="grid grid-cols-2 gap-2 sm:grid-cols-3 pt-2 text-sm text-violet-300">${DEMO_GAMES.filter((g) => g.isPopular)
              .slice(0, 9)
              .map(
                (g) =>
                  `<li><a href="/games/${escapeHtml(g.slug)}" class="text-violet-300">${escapeHtml(g.name)}</a></li>`
              )
              .join('')}</ul>`
          ),
          renderPrerenderSection(
            'Popular Gaming Categories',
            `<p class="text-sm text-slate-400">${escapeHtml(GAME_DISCOVERY_CATEGORIES.join(' · '))}</p>`
          ),
          renderPrerenderSection(
            'Discover by Country',
            `<ul class="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-2 text-sm text-violet-300">${DEMO_COUNTRIES.slice(0, 8)
              .map(
                (c) =>
                  `<li><a href="${escapeHtml(getCountryRoutePath(c.code))}" class="text-violet-300">${escapeHtml(c.name)} (${escapeHtml(c.primaryLanguage)})</a></li>`
              )
              .join('')}</ul>`
          ),
          renderPrerenderSection(
            'How StreamWorld Organizes Gaming Discovery',
            `<p class="max-w-3xl text-sm text-slate-300">StreamWorld brings public gaming broadcasts, YouTube-embedded replays, player reviews, and community discussions into one structured directory. Jump directly to live streams, filter global scenes by language and region, or open dedicated hubs for your favorite titles and countries.</p><ul class="flex flex-wrap gap-x-4 gap-y-2 pt-2 text-sm text-violet-300">${[
              {href: '/live', label: 'Live Streams'},
              {href: '/videos', label: 'Gaming Videos'},
              {href: '/games', label: 'All 40 Games'},
              {href: '/explore', label: 'Explore Global Gaming'},
              {href: '/countries', label: 'All 11 Countries'},
              {href: '/creators', label: 'Creators Directory'},
              {href: '/community', label: 'Community Hub'},
              {href: '/gaming-gear', label: 'Gaming Gear'},
            ]
              .map(
                (link) =>
                  `<li><a href="${escapeHtml(link.href)}" class="text-violet-300">${escapeHtml(link.label)}</a></li>`
              )
              .join('')}</ul>`
          ),
        ].join('')
      ),
    },
    {
      routePath: '/live',
      title: liveTitle,
      description: liveDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/live',
          name: liveTitle,
          description: liveDescription,
          breadcrumbId: liveBreadcrumbId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, liveBreadcrumbs, liveBreadcrumbId),
      ],
      prerenderHtml: renderShellContent(
        'Live Gaming Streams',
        'Watch active gaming livestreams from creators, ranked grinds, and esports broadcasts around the world.',
        gameLinks.slice(0, 16),
        [
          renderPrerenderSection(
            'Active Live Gaming Streams',
            '<p class="max-w-2xl text-sm text-slate-400">Active livestreams load automatically when the page opens. Use search, game category, and sort controls to filter live broadcasts, or jump into a game hub below.</p>'
          ),
          renderPrerenderSection(
            'Browse Live Streams by Game',
            '<p class="max-w-2xl text-sm text-slate-400">Select a featured game hub to check active broadcasts, replays, and community reviews for that title.</p>'
          ),
        ].join(''),
        liveBreadcrumbs
      ),
    },
    {
      routePath: '/videos',
      title: videosTitle,
      description: videosDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/videos',
          name: videosTitle,
          description: videosDescription,
          breadcrumbId: videosBreadcrumbId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, videosBreadcrumbs, videosBreadcrumbId),
      ],
      prerenderHtml: renderShellContent(
        'Trending Gaming Videos',
        'Watch completed livestream replays, tournament highlights, map breakdowns, and creator guides across top games.',
        gameLinks.slice(0, 16),
        [
          renderPrerenderSection(
            'Gaming Videos & Stream Replays',
            '<p class="max-w-2xl text-sm text-slate-400">Recent gaming videos and completed livestream replays load automatically when the page opens. Filter by search query, game category, or latest published date, or browse a game hub below.</p>'
          ),
          renderPrerenderSection(
            'Browse Videos by Game',
            '<p class="max-w-2xl text-sm text-slate-400">Open any game hub below to explore archived replays, gameplay videos, and player reviews.</p>'
          ),
        ].join(''),
        videosBreadcrumbs
      ),
    },
    {
      routePath: '/games',
      title: gamesTitle,
      description: gamesDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/games',
          name: gamesTitle,
          description: gamesDescription,
          breadcrumbId: gamesBreadcrumbId,
          mainEntityId: gamesItemListId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, gamesBreadcrumbs, gamesBreadcrumbId),
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          '@id': gamesItemListId,
          name: '40 Popular Global Games on StreamWorld',
          numberOfItems: DEMO_GAMES.length,
          itemListElement: DEMO_GAMES.map((game, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: game.name,
            url: toAbsoluteUrl(siteOrigin, `/games/${game.slug}`),
          })),
        },
      ],
      prerenderHtml: renderShellContent(
        GAMES_DIRECTORY_HEADING,
        buildGamesDirectoryIntro(DEMO_GAMES.length),
        gameLinks,
        `<nav aria-label="Filter games by category" class="flex flex-wrap gap-2 text-xs text-violet-300"><a href="/games">All</a>${GAME_DISCOVERY_CATEGORIES.map((category) => `<a href="/games?category=${encodeURIComponent(category)}">${escapeHtml(category)}</a>`).join('')}</nav><h2 class="text-lg font-semibold text-white pt-2">${escapeHtml(buildGamesCatalogHeading('All', DEMO_GAMES.length))}</h2>`,
        gamesBreadcrumbs
      ),
    },
    {
      routePath: '/community',
      title: communityTitle,
      description: communityDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/community',
          name: communityTitle,
          description: communityDescription,
          breadcrumbId: communityBreadcrumbId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, communityBreadcrumbs, communityBreadcrumbId),
      ],
      prerenderHtml: renderShellContent(
        'Gaming Community Hub',
        'Discuss favorite games, share strategies, find teammates, and follow player conversations across StreamWorld.',
        [
          {href: '/games', label: 'Browse All 40 Games'},
          {href: '/live', label: 'Live Streams'},
          {href: '/videos', label: 'Trending Videos'},
          ...gameLinks.slice(0, 8),
        ],
        [
          renderPrerenderSection(
            'Discussion Categories',
            `<ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">${PRERENDER_COMMUNITY_CATEGORIES.map((category) => `<li>${escapeHtml(category)}</li>`).join('')}</ul>`
          ),
          renderPrerenderSection(
            'Latest Discussions & Player Conversations',
            '<p class="max-w-2xl text-sm text-slate-400">Filter discussions by Latest Discussions or Trending, contributor type, game hub, or search query. Published community threads load dynamically when the page opens.</p>'
          ),
          renderPrerenderSection(
            'Explore Related Directories',
            '<p class="max-w-2xl text-sm text-slate-400">Jump straight into game hubs, active livestreams, or recent gaming videos from the links below.</p>'
          ),
        ].join(''),
        communityBreadcrumbs
      ),
    },
    {
      routePath: '/gaming-gear',
      title: gamingGearTitle,
      description: gamingGearDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/gaming-gear',
          name: gamingGearTitle,
          description: gamingGearDescription,
          breadcrumbId: gamingGearBreadcrumbId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, gamingGearBreadcrumbs, gamingGearBreadcrumbId),
        {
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
        },
      ],
      prerenderHtml: renderShellContent(
        'Gaming Gear & Peripherals',
        'Discover curated gaming headsets, mechanical keyboards, esports mice, controllers, monitors, and creator streaming setups.',
        [
          {href: '/live', label: 'Live Streams'},
          {href: '/games', label: 'Games Directory'},
          {href: '/community', label: 'Community Hub'},
          {href: '/creators', label: 'Gaming Creators'},
        ],
        gamingGearFaqHtml,
        gamingGearBreadcrumbs
      ),
    },
    {
      routePath: '/explore',
      title: exploreTitle,
      description: exploreDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/explore',
          name: exploreTitle,
          description: exploreDescription,
          breadcrumbId: exploreBreadcrumbId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, exploreBreadcrumbs, exploreBreadcrumbId),
      ],
      prerenderHtml: renderShellContent(
        'Explore Global Gaming',
        'Filter gaming videos and catalog highlights by game, country, language, and popularity—or browse regional country hubs, featured creators, and core StreamWorld directories below.',
        [],
        [
          renderPrerenderSection(
            'Filtered Gaming Discovery Results',
            '<p class="max-w-2xl text-sm text-slate-400">Filter global gaming entries by game, country, language, and popularity, or browse regional country hubs and featured creators below.</p>'
          ),
          renderPrerenderSection(
            'Browse by Country',
            `<p class="max-w-2xl text-sm text-slate-400">Open any country hub to view regional highlights and languages</p><ul class="grid grid-cols-1 gap-2 pt-2 text-sm text-slate-300 sm:grid-cols-2 lg:grid-cols-3">${DEMO_COUNTRIES.map((c) => `<li><a href="${escapeHtml(getCountryRoutePath(c.code))}" class="font-medium text-violet-300">${escapeHtml(c.name)}</a> — ${escapeHtml(c.region)} · ${escapeHtml(c.primaryLanguage)}: ${escapeHtml(c.description)}</li>`).join('')}</ul>`
          ),
          renderPrerenderSection(
            'Featured Gaming Creators',
            `<ul class="grid grid-cols-1 gap-2 pt-2 text-sm text-slate-300 sm:grid-cols-2">${DEMO_CREATORS.map((c) => `<li><strong class="font-semibold text-white">${escapeHtml(c.name)}</strong> (${escapeHtml(c.handle)}) — ${escapeHtml(c.bio)} Primary game: <a href="/games/${escapeHtml(c.primaryGameSlug)}" class="text-violet-300">${escapeHtml(c.primaryGameName)}</a> · <a href="${escapeHtml(getCountryRoutePath(c.countryCode))}" class="text-violet-300">${escapeHtml(c.countryName)}</a> (${escapeHtml(c.language)}).</li>`).join('')}</ul>`
          ),
          renderPrerenderSection(
            'More Ways to Discover Gaming',
            `<p class="max-w-3xl text-sm text-slate-300">Combine the filters above with dedicated directory pages to find live broadcasts, replays, regional communities, and game-specific player reviews.</p><ul class="flex flex-wrap gap-x-4 gap-y-2 pt-2 text-sm text-violet-300">${[
              {href: '/live', label: 'Live Streams'},
              {href: '/videos', label: 'Gaming Videos'},
              {href: '/games', label: 'All 40 Games'},
              {href: '/countries', label: 'All 11 Countries'},
              {href: '/creators', label: 'Creators Directory'},
              {href: '/community', label: 'Community Hub'},
            ]
              .map(
                (link) =>
                  `<li><a href="${escapeHtml(link.href)}" class="text-violet-300">${escapeHtml(link.label)}</a></li>`
              )
              .join('')}</ul><p class="pt-3 text-xs text-slate-400">Popular game hubs:</p><ul class="flex flex-wrap gap-x-3.5 gap-y-1.5 pt-1 text-sm text-slate-300">${DEMO_GAMES.slice(0, 8)
              .map(
                (g) =>
                  `<li><a href="/games/${escapeHtml(g.slug)}" class="text-violet-300">${escapeHtml(g.name)}</a></li>`
              )
              .join('')}</ul>`
          ),
        ].join(''),
        exploreBreadcrumbs
      ),
    },
    {
      routePath: '/countries',
      title: countriesTitle,
      description: countriesDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/countries',
          name: countriesTitle,
          description: countriesDescription,
          breadcrumbId: countriesBreadcrumbId,
          mainEntityId: countriesItemListId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, countriesBreadcrumbs, countriesBreadcrumbId),
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          '@id': countriesItemListId,
          name: 'Gaming Countries & Regions on StreamWorld',
          numberOfItems: DEMO_COUNTRIES.length,
          itemListElement: DEMO_COUNTRIES.map((country, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: `${country.name} (${country.primaryLanguage})`,
            url: toAbsoluteUrl(siteOrigin, getCountryRoutePath(country.code)),
          })),
        },
      ],
      prerenderHtml: renderShellContent(
        'Gaming by Country & Region',
        `Browse ${DEMO_COUNTRIES.length} country and regional gaming hubs organized by primary broadcast language—from North America and Europe to South Asia, East Asia, Southeast Asia, and South America.`,
        [],
        [
          renderPrerenderSection(
            'Country & Regional Gaming Hubs',
            `<ul class="grid grid-cols-1 gap-2 pt-2 text-sm text-slate-300 sm:grid-cols-2">${DEMO_COUNTRIES.map((c) => `<li><a href="${escapeHtml(getCountryRoutePath(c.code))}" class="font-medium text-violet-300">${escapeHtml(c.name)} (${escapeHtml(c.primaryLanguage)})</a> — ${escapeHtml(c.region)}. ${escapeHtml(c.description)}</li>`).join('')}</ul>`
          ),
          renderPrerenderSection(
            'How Country-Based Discovery Works',
            `<p class="max-w-3xl text-sm text-slate-300">Each country hub groups regional context, primary language details, and any available highlights or featured creators. When a country does not yet have listed highlights or creator profiles, its hub honestly displays an empty state and links directly to relevant game pages so discovery stays accurate.</p><ul class="flex flex-wrap gap-x-4 gap-y-2 pt-2 text-sm text-violet-300">${[
              {href: '/explore', label: 'Explore Global Gaming'},
              {href: '/games', label: 'Browse All 40 Games'},
              {href: '/creators', label: 'Creators Directory'},
              {href: '/live', label: 'Live Streams'},
              {href: '/videos', label: 'Gaming Videos'},
            ]
              .map(
                (link) =>
                  `<li><a href="${escapeHtml(link.href)}" class="text-violet-300">${escapeHtml(link.label)}</a></li>`
              )
              .join('')}</ul>`
          ),
        ].join(''),
        countriesBreadcrumbs
      ),
    },
    {
      routePath: '/creators',
      title: creatorsTitle,
      description: creatorsDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: '/creators',
          name: creatorsTitle,
          description: creatorsDescription,
          breadcrumbId: creatorsBreadcrumbId,
          mainEntityId: creatorsItemListId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, creatorsBreadcrumbs, creatorsBreadcrumbId),
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          '@id': creatorsItemListId,
          name: 'Featured Gaming Creators on StreamWorld',
          numberOfItems: DEMO_CREATORS.length,
          itemListElement: DEMO_CREATORS.map((creator, index) => ({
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
      prerenderHtml: renderShellContent(
        'Global Gaming Creators',
        'Discover competitive players, creative builders, and variety streamers across regions and languages. Follow creators to track their streams in your feed.',
        [],
        [
          renderPrerenderSection(
            'Featured Directory Creators',
            `<ul class="grid grid-cols-1 gap-2 pt-2 text-sm text-slate-300 sm:grid-cols-2">${DEMO_CREATORS.map((c) => `<li><strong class="font-semibold text-white">${escapeHtml(c.name)}</strong> (${escapeHtml(c.handle)}) — ${escapeHtml(c.bio)} Primary game: <a href="/games/${escapeHtml(c.primaryGameSlug)}" class="text-violet-300">${escapeHtml(c.primaryGameName)}</a> · <a href="/country/${escapeHtml(c.countryCode)}" class="text-violet-300">${escapeHtml(c.countryName)}</a> (${escapeHtml(c.language)}).</li>`).join('')}</ul>`
          ),
          renderPrerenderSection(
            'Live & Recent YouTube Gaming Channels',
            '<p class="max-w-2xl text-sm text-slate-400">Active channels currently appearing in StreamWorld live broadcasts and video replays load dynamically when you visit this page.</p>'
          ),
        ].join(''),
        creatorsBreadcrumbs
      ),
    },
    {
      routePath: '/about',
      title: 'About StreamWorld — Global Gaming Discovery Platform',
      description:
        'Learn how StreamWorld organizes live gaming streams, recent creator videos, 40 popular game hubs, community discussions, and gaming gear worldwide.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        organizationSchema,
        buildBreadcrumbJsonLd(
          siteOrigin,
          aboutBreadcrumbs,
          `${toAbsoluteUrl(siteOrigin, '/about')}#breadcrumb`
        ),
      ],
      prerenderHtml: renderShellContent(
        'About StreamWorld',
        'StreamWorld is a global gaming discovery platform built to help players and fans find live gaming broadcasts, recent stream replays, trending videos, and international gaming creators across regions and languages.',
        [
          {href: '/live', label: 'Browse Live Streams'},
          {href: '/videos', label: 'Explore Gaming Videos'},
          {href: '/games', label: 'Games Directory'},
        ],
        [
          renderPrerenderSection(
            'Live Broadcasts & Stream Replays',
            '<p class="max-w-2xl text-sm text-slate-300">From ongoing competitive broadcasts to completed stream replays and highlight videos, StreamWorld keeps live and on-demand gaming content organized so you never miss a match or creator showcase.</p>'
          ),
          renderPrerenderSection(
            'Game Hubs, Country Scenes & Watch Experience',
            '<p class="max-w-2xl text-sm text-slate-300">Browse dedicated hubs for 40 popular gaming titles, explore regional scenes by country and language, and watch videos seamlessly in a focused viewing layout.</p>'
          ),
        ].join(''),
        aboutBreadcrumbs
      ),
    },
    {
      routePath: '/contact',
      title: 'Contact StreamWorld — Community & Creator Support',
      description:
        'Contact StreamWorld for creator directory inquiries, game hub suggestions, community feedback, partnership requests, and platform support online.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(
          siteOrigin,
          contactBreadcrumbs,
          `${toAbsoluteUrl(siteOrigin, '/contact')}#breadcrumb`
        ),
      ],
      prerenderHtml: renderShellContent(
        'Contact StreamWorld',
        'Have a question about creator listings, game hubs, or regional discovery on StreamWorld? Send us a note below.',
        [{href: '/about', label: 'Learn more about StreamWorld'}],
        [
          renderPrerenderSection(
            'Creator Inquiries',
            '<p class="max-w-2xl text-sm text-slate-300">Suggest channels, regional communities, or tournament events to highlight.</p>'
          ),
          renderPrerenderSection(
            'Game Categories',
            '<p class="max-w-2xl text-sm text-slate-300">Request coverage for emerging titles, competitive leagues, and new regions.</p>'
          ),
          renderPrerenderSection(
            'Platform Feedback',
            '<p class="max-w-2xl text-sm text-slate-300">Report broken embeds, listing issues, or share ideas to improve discovery.</p>'
          ),
          renderPrerenderSection(
            'Inquiry Form',
            '<p class="max-w-2xl text-sm text-slate-400">Available inquiry topics are Creator Directory, Game Category Request, Content Issue, and General Feedback. Inquiries submitted through the interactive form are recorded in your current browser session.</p>'
          ),
        ].join(''),
        contactBreadcrumbs
      ),
    },
    {
      routePath: '/privacy',
      title: 'Privacy Policy — Data & Account Notice | StreamWorld',
      description:
        'Read how StreamWorld handles Firebase Authentication, Google Sign-In, profiles, watch history, watchlist, following, community content, and external links.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(
          siteOrigin,
          privacyBreadcrumbs,
          `${toAbsoluteUrl(siteOrigin, '/privacy')}#breadcrumb`
        ),
      ],
      prerenderHtml: renderShellContent(
        'Privacy Policy',
        'How StreamWorld handles account authentication, profiles, saved activity, community contributions, and external links.',
        [
          {href: '/terms', label: 'Terms of Service'},
          {href: '/affiliate-disclosure', label: 'Affiliate Disclosure'},
        ],
        [
          renderPrerenderSection(
            '1. Public Browsing',
            '<p class="max-w-3xl text-sm text-slate-300">You can browse StreamWorld live broadcasts, videos, game hubs, creators, community discussions, and the Gaming Gear directory without creating an account. Creating an account is only required for personalization, saved lists, notifications, and posting community content.</p>'
          ),
          renderPrerenderSection(
            '2. Account Authentication & Google Sign-In',
            '<p class="max-w-3xl text-sm text-slate-300">StreamWorld uses Firebase Authentication to manage account access. You may register or sign in using an email address and password (including password reset and email verification flows) or through Google Sign-In using a popup authentication window. Authentication sessions persist in your browser so you stay signed in until you sign out.</p>'
          ),
          renderPrerenderSection(
            '3. Private Account Records & Public Gamer Profiles',
            '<p class="max-w-3xl text-sm text-slate-300">Account records are stored in Cloud Firestore and separated into private and public documents:</p><ul class="list-disc space-y-1.5 pl-5 text-sm text-slate-300 max-w-3xl"><li><strong class="font-semibold text-white">Private account profile:</strong> Stores your email address, email verification status, username, display name, avatar URL, bio, country, and favourite games. This record is only accessible to you and authorized StreamWorld administrators and is not publicly displayed.</li><li><strong class="font-semibold text-white">Public gamer profile:</strong> Accessible at your profile URL and excludes your email address and verification status. It displays your public display name, username, avatar URL, bio, and country, plus your favourite games and followed creators if you keep those sections visible in your privacy settings.</li><li><strong class="font-semibold text-white">Username reservation:</strong> Unique lowercase usernames are recorded in a dedicated registry so no two accounts share the same handle.</li></ul>'
          ),
          renderPrerenderSection(
            '4. Watch History, Watchlist, Favourites & Following',
            '<ul class="list-disc space-y-1.5 pl-5 text-sm text-slate-300 max-w-3xl"><li><strong class="font-semibold text-white">Watch history:</strong> Kept private to your account. You can remove individual entries or clear your entire watch history from your library controls.</li><li><strong class="font-semibold text-white">Watchlist:</strong> Kept private to your account. You can add or remove saved streams and videos at any time.</li><li><strong class="font-semibold text-white">Favourites:</strong> Your saved favourites collection is private to your account. Your selected favourite games appear on your public profile by default and can be hidden using the public visibility toggle in your privacy settings.</li><li><strong class="font-semibold text-white">Following:</strong> Your followed creator list is stored with your account and you can unfollow creators at any time. Follower edge records (your account ID, creator key, and timestamp) are also stored to calculate follower counts. Followed creators appear on your public profile by default and can be hidden using your privacy settings.</li></ul>'
          ),
          renderPrerenderSection(
            '5. Notifications & Preferences',
            '<p class="max-w-3xl text-sm text-slate-300">In-app notifications and your notification and privacy preferences are stored privately for your account. You can toggle alerts for followed creator livestreams, followed creator videos, and account notices, and delete individual notifications from your notification view.</p>'
          ),
          renderPrerenderSection(
            '6. Community Posts, Reviews, Reactions & Reports',
            '<p class="max-w-3xl text-sm text-slate-300">When you participate in StreamWorld community features, content you publish—such as community discussions, comments and replies, likes or reactions, game reviews, and helpful votes—is visible to other users alongside your public profile information.</p><p class="max-w-3xl text-sm text-slate-300">When you submit a content report, that report is stored separately in a non-public moderation collection and is accessible only to StreamWorld administrators for review.</p>'
          ),
          renderPrerenderSection(
            '7. Embedded Video & External Links',
            `<p class="max-w-3xl text-sm text-slate-300">Watch pages play media through YouTube's official embedded player. StreamWorld does not host video files directly. Interactions with embedded YouTube players are governed by Google's Privacy Policy and YouTube's Terms of Service.</p><p class="max-w-3xl text-sm text-slate-300">StreamWorld also links to external creator channels and third-party retailer pages. Outbound affiliate links on Gaming Gear are marked with <code>rel=&quot;sponsored noopener noreferrer&quot;</code>, and product images are requested with <code>referrerPolicy=&quot;no-referrer&quot;</code>. External websites operate under their own privacy policies and terms. For more detail on retailer links, see our ${renderInlineLink('/affiliate-disclosure', 'Affiliate Disclosure')}.</p>`
          ),
          renderPrerenderSection(
            '8. Your Controls & Inquiries',
            `<p class="max-w-3xl text-sm text-slate-300">Signed-in users can edit their profile details, remove items from their watchlist, favourites, and following lists, clear their watch history, delete individual notifications, change notification and public profile visibility toggles, and delete their own published community posts, comments, and game reviews.</p><p class="max-w-3xl text-sm text-slate-300">For other privacy or account-related inquiries, please reach out through the ${renderInlineLink('/contact', 'Contact page')}.</p>`
          ),
          renderPrerenderSection(
            '9. Policy Updates',
            '<p class="max-w-3xl text-sm text-slate-300">We may update this Privacy Policy as StreamWorld features evolve so it continues to accurately reflect how the platform operates.</p>'
          ),
        ].join(''),
        privacyBreadcrumbs
      ),
    },
    {
      routePath: '/terms',
      title: 'Terms of Service — Platform Rules & UGC | StreamWorld',
      description:
        'Review StreamWorld Terms of Service covering accounts, user-generated content, moderation, prohibited conduct, suspension, copyright takedowns, and links.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(
          siteOrigin,
          termsBreadcrumbs,
          `${toAbsoluteUrl(siteOrigin, '/terms')}#breadcrumb`
        ),
      ],
      prerenderHtml: renderShellContent(
        'Terms of Service',
        'Rules governing access to StreamWorld, user accounts, community content, moderation, intellectual property, and external links.',
        [
          {href: '/privacy', label: 'Privacy Policy'},
          {href: '/affiliate-disclosure', label: 'Affiliate Disclosure'},
        ],
        [
          renderPrerenderSection(
            '1. Platform Purpose',
            '<p class="max-w-3xl text-sm text-slate-300">StreamWorld organizes public gaming livestreams, stream replays, videos, creator directories, community discussions, and gaming gear listings for discovery. StreamWorld does not host video files directly; playback embeds and links to public YouTube streams and videos.</p>'
          ),
          renderPrerenderSection(
            '2. Accounts & Security',
            '<p class="max-w-3xl text-sm text-slate-300">Certain features—including saved libraries, following creators, notifications, community posts, comments, and game reviews—require a StreamWorld account created with email/password authentication or Google Sign-In. You are responsible for safeguarding your login credentials, choosing a username that does not impersonate another person or brand, and for activity carried out under your account.</p>'
          ),
          renderPrerenderSection(
            '3. User-Generated Content',
            '<p class="max-w-3xl text-sm text-slate-300">You are solely responsible for content you submit to StreamWorld, including your public profile details, community discussions, comments and replies, reactions, game reviews, and helpful votes. By posting content publicly on StreamWorld, you confirm that you have the right to share it and permit StreamWorld to display and store it as part of operating the platform. You may delete your own published posts, comments, and game reviews directly.</p>'
          ),
          renderPrerenderSection(
            '4. Prohibited Content & Conduct',
            '<p class="max-w-3xl text-sm text-slate-300">You may not post, share, or link to content that falls into any of the following categories:</p><ul class="list-disc space-y-1.5 pl-5 text-sm text-slate-300 max-w-3xl"><li><strong class="font-semibold text-white">Spam:</strong> Unsolicited promotion, repetitive posts, or scam links.</li><li><strong class="font-semibold text-white">Harassment:</strong> Targeted bullying, threats, or personal attacks.</li><li><strong class="font-semibold text-white">Hate or abusive content:</strong> Slurs, hate speech, or severe abusive behavior.</li><li><strong class="font-semibold text-white">Inappropriate content:</strong> NSFW, graphic, or unsafe content for the gaming community.</li><li><strong class="font-semibold text-white">Misleading information:</strong> Fake patch notes, deceptive links, or impersonation.</li><li><strong class="font-semibold text-white">Other safety or guidelines violations:</strong> Content that compromises platform integrity, user safety, or applicable law.</li></ul>'
          ),
          renderPrerenderSection(
            '5. Content Reporting & Moderation',
            "<p class=\"max-w-3xl text-sm text-slate-300\">Community members can flag content using StreamWorld's reporting tool. Reports are stored privately and reviewed by StreamWorld administrators. Administrators may hide, remove, or moderate community posts, comments, game reviews, livestream listings, and video listings that violate these terms or pose safety concerns.</p>"
          ),
          renderPrerenderSection(
            '6. Account Suspension & Termination',
            '<p class="max-w-3xl text-sm text-slate-300">Repeated or severe violations of these terms may result in content removal as well as restriction, suspension, or termination of access to StreamWorld accounts or community features.</p>'
          ),
          renderPrerenderSection(
            '7. Copyright, Trademarks & Takedown Requests',
            `<p class="max-w-3xl text-sm text-slate-300">All game titles, publisher trademarks, artwork references, and creator channel identities remain the property of their respective owners. Embedded video streams are served from YouTube and remain controlled by the original creator and YouTube. If you are a rights holder or creator and believe a listing or user submission infringes your rights or requires removal, please submit a takedown inquiry through our ${renderInlineLink('/contact', 'Contact page')}.</p>`
          ),
          renderPrerenderSection(
            '8. Availability, External Links & Affiliate Links',
            `<p class="max-w-3xl text-sm text-slate-300">Broadcast status and video availability depend on the original creator and YouTube. Links to external creator channels are provided for convenience and attribution. Outbound product links in the Gaming Gear directory point to third-party retailers and may be affiliate links; see our ${renderInlineLink('/affiliate-disclosure', 'Affiliate Disclosure')} and ${renderInlineLink('/privacy', 'Privacy Policy')} for details.</p>`
          ),
          renderPrerenderSection(
            '9. Updates to These Terms',
            '<p class="max-w-3xl text-sm text-slate-300">StreamWorld may update these Terms of Service as features and community policies evolve. Continued use of the platform after updates are posted indicates acceptance of the revised terms.</p>'
          ),
        ].join(''),
        termsBreadcrumbs
      ),
    },
    {
      routePath: '/affiliate-disclosure',
      title: 'Affiliate Disclosure — Outbound Links | StreamWorld',
      description:
        'Learn how StreamWorld uses outbound affiliate links to third-party retailers on Gaming Gear, including commissions, pricing, fulfillment, and editorial policy.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(
          siteOrigin,
          affiliateDisclosureBreadcrumbs,
          `${toAbsoluteUrl(siteOrigin, '/affiliate-disclosure')}#breadcrumb`
        ),
      ],
      prerenderHtml: renderShellContent(
        'Affiliate Disclosure',
        'Transparency notice regarding outbound retailer links featured in the StreamWorld Gaming Gear directory.',
        [
          {href: '/privacy', label: 'Privacy Policy'},
          {href: '/terms', label: 'Terms of Service'},
        ],
        [
          renderPrerenderSection(
            '1. Affiliate & Sponsored Links',
            "<p class=\"max-w-3xl text-sm text-slate-300\">StreamWorld's Gaming Gear directory features outbound links to products listed on third-party marketplaces and retailers, including AliExpress, Amazon, eBay, and other supported retailers. Some of these outbound links may be affiliate links, meaning StreamWorld may earn a commission on qualifying purchases made through them at no additional cost to you.</p><p class=\"max-w-3xl text-sm text-slate-300\">In line with standard web transparency practices, outbound product links on StreamWorld carry the <code>rel=&quot;sponsored noopener noreferrer&quot;</code> link attribute.</p>"
          ),
          renderPrerenderSection(
            '2. Third-Party Sales & Fulfillment',
            "<p class=\"max-w-3xl text-sm text-slate-300\">StreamWorld does not sell products directly, hold inventory, process orders, operate a shopping cart or checkout, or collect payment information. Clicking a product link takes you directly to the external retailer's website. All displayed product details, prices, currency conversions, stock availability, shipping options, taxes, warranties, customer support, and return policies are determined and fulfilled solely by the third-party retailer and may change without notice.</p>"
          ),
          renderPrerenderSection(
            '3. Product Listings & Independence',
            '<p class="max-w-3xl text-sm text-slate-300">Inclusion of an item in the Gaming Gear directory does not represent a manufacturer endorsement, certification, or guarantee of product quality, compatibility, or lowest price. Always confirm final specifications, pricing, seller ratings, and terms directly on the destination retailer page before completing any purchase.</p>'
          ),
          renderPrerenderSection(
            '4. External Media & Privacy',
            `<p class="max-w-3xl text-sm text-slate-300">Product images displayed in the Gaming Gear directory are loaded from external retailer image sources using <code>referrerPolicy=&quot;no-referrer&quot;</code>. When you follow a link to a third-party retailer, that retailer's own privacy policy and terms of service govern your visit and any transaction. For more information about how StreamWorld handles platform data, review our ${renderInlineLink('/privacy', 'Privacy Policy')} and ${renderInlineLink('/terms', 'Terms of Service')}.</p>`
          ),
          renderPrerenderSection(
            '5. Questions About This Disclosure',
            `<p class="max-w-3xl text-sm text-slate-300">If you have questions about an outbound link or product listing on StreamWorld, please contact us through the ${renderInlineLink('/contact', 'Contact page')}.</p>`
          ),
        ].join(''),
        affiliateDisclosureBreadcrumbs
      ),
    },
  ];

  const relatedGamesMap = buildBalancedRelatedGameSlugsMap(DEMO_GAMES, 4);

  const gamePages: StaticSeoRoute[] = DEMO_GAMES.map((game) => {
    const artworkUrl = game.artworkUrl ?? DEFAULT_HERO_IMAGE;
    const related = (relatedGamesMap.get(game.slug) ?? []).map((g) => ({
      href: `/games/${g.slug}`,
      label: g.name,
    }));

    const gameContent = buildGamePageContent(game);
    const gameEditorial = getGameHubContent(game.slug);
    const categoriesLine =
      game.categories.length > 0
        ? `<p class="text-xs text-slate-400">Categories: ${game.categories
            .map(
              (c) =>
                `<a href="/games?category=${encodeURIComponent(c)}" class="text-violet-300">${escapeHtml(c)}</a>`
            )
            .join(', ')}</p>`
        : '';
    const aliasesHtml = gameContent.aliasesLine
      ? `<p class="text-xs text-slate-400">${escapeHtml(gameContent.aliasesLine)}</p>`
      : '';
    const faqsHtml = gameEditorial.faqs
      .map(
        (faq) =>
          `<details class="py-2"><summary class="text-sm font-semibold text-slate-100">${escapeHtml(faq.question)}</summary><p class="mt-1 text-sm text-slate-400">${escapeHtml(faq.answer)}</p></details>`
      )
      .join('');
    const relatedLinksHtml = [{href: '/games', label: `All ${DEMO_GAMES.length} Games`}, ...related]
      .map(
        (link) =>
          `<li><a href="${escapeHtml(link.href)}" class="text-violet-300">${escapeHtml(link.label)}</a></li>`
      )
      .join('');
    const gameSectionsHtml = [
      `<p class="text-xs font-medium text-violet-300">${escapeHtml(gameContent.metaLine)}</p>`,
      `<p class="text-sm font-medium text-slate-200">${escapeHtml(gameContent.semanticSubtitle)}</p>`,
      aliasesHtml,
      categoriesLine,
      `<img src="${escapeHtml(artworkUrl)}" alt="${escapeHtml(game.name)} — ${escapeHtml(game.genre)} official game artwork" width="640" height="360" />`,
      renderPrerenderSection(
        `Live ${game.name} Streams`,
        `<p class="max-w-2xl text-sm text-slate-400">Active ${escapeHtml(game.name)} livestreams load automatically when this hub opens.</p>`
      ),
      renderPrerenderSection(
        `${game.name} Videos & Stream Replays`,
        `<p class="max-w-2xl text-sm text-slate-400">Recent ${escapeHtml(game.name)} gameplay videos and replays load automatically and can be filtered by country.</p>`
      ),
      renderPrerenderSection(
        `About ${game.name}`,
        `<p class="max-w-3xl text-sm text-slate-300">${escapeHtml(gameEditorial.overview)}</p><p class="max-w-3xl text-sm text-slate-400">${escapeHtml(gameEditorial.discoverNote)}</p>`
      ),
      renderPrerenderSection(
        `${game.name} FAQs`,
        `<div class="max-w-3xl space-y-1">${faqsHtml}</div>`
      ),
      renderPrerenderSection(
        'Related Games',
        `<ul class="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-2 text-sm text-violet-300">${relatedLinksHtml}</ul>`
      ),
    ].join('');

    const gameBreadcrumbs = [
      {name: 'Home', path: '/'},
      {name: 'Games', path: '/games'},
      {name: game.name, path: `/games/${game.slug}`},
    ];

    const gameRoutePath = `/games/${game.slug}`;
    const gameCanonicalUrl = toAbsoluteUrl(siteOrigin, gameRoutePath);
    const gameBreadcrumbId = `${gameCanonicalUrl}#breadcrumb`;
    const videoGameId = `${gameCanonicalUrl}#videogame`;
    const gamePageTitle = buildGameSeoTitle(game.name);
    const gameSeoDescription = getGameSeoDescription(game);
    const alternateName = getVerifiedGameAliases(game);

    return {
      routePath: gameRoutePath,
      title: gamePageTitle,
      description: gameSeoDescription,
      ogImage: artworkUrl,
      ogImageAlt: `${game.name} — ${game.genre} official game artwork`,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: gameRoutePath,
          name: gamePageTitle,
          description: gameSeoDescription,
          breadcrumbId: gameBreadcrumbId,
          mainEntityId: videoGameId,
        }),
        {
          '@context': 'https://schema.org',
          '@type': 'VideoGame',
          '@id': videoGameId,
          name: game.name,
          ...(alternateName ? {alternateName} : {}),
          applicationCategory: 'Game',
          description: game.summary,
          genre: game.genre,
          url: gameCanonicalUrl,
          image: toAbsoluteUrl(siteOrigin, artworkUrl),
          publisher: {
            '@type': 'Organization',
            name: game.publisher,
          },
          isPartOf: {
            '@type': 'CollectionPage',
            '@id': `${gamesCanonical}#webpage`,
            name: gamesTitle,
            url: gamesCanonical,
          },
        },
        buildBreadcrumbJsonLd(siteOrigin, gameBreadcrumbs, gameBreadcrumbId),
      ],
      prerenderHtml: renderShellContent(
        game.name,
        gameEditorial.intro,
        [],
        gameSectionsHtml,
        gameBreadcrumbs
      ),
    };
  });

  const countryPages: StaticSeoRoute[] = DEMO_COUNTRIES.map((country) => {
    const countryRoutePath = getCountryRoutePath(country.code);
    const countryCanonicalUrl = toAbsoluteUrl(siteOrigin, countryRoutePath);
    const countryBreadcrumbId = `${countryCanonicalUrl}#breadcrumb`;
    const countryPageTitle = `Gaming in ${country.name} — Streams & Creators | StreamWorld`;
    const countryPageDescription = getCountrySeoDescription(country);
    const countryBreadcrumbs = [
      {name: 'Home', path: '/'},
      {name: 'Countries', path: '/countries'},
      {name: country.name, path: countryRoutePath},
    ];
    const editorial = getCountryHubContent(country.code);
    const regionalItems = DEMO_STREAMS.filter(
      (item) => item.countryCode === country.code
    );
    const regionalCreators = DEMO_CREATORS.filter(
      (creator) => creator.countryCode === country.code
    );
    const relatedGames = editorial
      ? editorial.relatedGameSlugs
          .map((slug) => DEMO_GAMES.find((g) => g.slug === slug))
          .filter((g): g is NonNullable<typeof g> => Boolean(g))
      : DEMO_GAMES.slice(0, 4);

    const highlightsHtml =
      regionalItems.length > 0
        ? `<ul class="grid grid-cols-1 gap-2 pt-2 text-sm text-slate-300 sm:grid-cols-2">${regionalItems
            .map(
              (item) =>
                `<li><strong class="font-semibold text-white">${escapeHtml(item.title)}</strong> — ${escapeHtml(item.channelName)} · <a href="/games/${escapeHtml(item.gameSlug)}" class="text-violet-300">${escapeHtml(item.gameName)}</a> (${escapeHtml(item.language)}).</li>`
            )
            .join('')}</ul>`
        : `<p class="max-w-2xl text-sm text-slate-400">No regional highlights listed for ${escapeHtml(country.name)} yet.</p>`;

    const creatorsSectionHtml =
      regionalCreators.length > 0
        ? renderPrerenderSection(
            `Featured Creators in ${country.name}`,
            `<ul class="grid grid-cols-1 gap-2 pt-2 text-sm text-slate-300 sm:grid-cols-2">${regionalCreators
              .map(
                (c) =>
                  `<li><strong class="font-semibold text-white">${escapeHtml(c.name)}</strong> (${escapeHtml(c.handle)}) — ${escapeHtml(c.bio)} Primary game: <a href="/games/${escapeHtml(c.primaryGameSlug)}" class="text-violet-300">${escapeHtml(c.primaryGameName)}</a>.</li>`
              )
              .join('')}</ul>`
          )
        : '';

    const relatedGamesHtml = [
      ...relatedGames.map((g) => ({
        href: `/games/${g.slug}`,
        label: `${g.name} (${g.genre})`,
      })),
      {href: '/countries', label: 'All Countries'},
      {href: '/explore', label: 'Explore Global Gaming'},
      {href: '/creators', label: 'Browse Creators'},
      {href: '/live', label: 'Live Streams'},
    ]
      .map(
        (link) =>
          `<li><a href="${escapeHtml(link.href)}" class="text-violet-300">${escapeHtml(link.label)}</a></li>`
      )
      .join('');

    const faqsHtml = editorial
      ? editorial.faqs
          .map(
            (faq) =>
              `<details class="py-2"><summary class="text-sm font-semibold text-slate-100">${escapeHtml(faq.question)}</summary><p class="mt-1 text-sm text-slate-400">${escapeHtml(faq.answer)}</p></details>`
          )
          .join('')
      : '';

    const countrySectionsHtml = [
      `<p class="text-xs font-medium text-blue-300">${escapeHtml(country.region)} · Primary Language: ${escapeHtml(country.primaryLanguage)}</p>`,
      renderPrerenderSection(
        `Highlights & Videos from ${country.name}`,
        highlightsHtml
      ),
      creatorsSectionHtml,
      renderPrerenderSection(
        'Popular Game Hubs to Explore',
        `<ul class="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-2 text-sm text-violet-300">${relatedGamesHtml}</ul>`
      ),
      editorial
        ? renderPrerenderSection(
            `About Gaming in ${country.name}`,
            `<p class="max-w-3xl text-sm text-slate-300">${escapeHtml(editorial.communityOverview)}</p><p class="max-w-3xl text-sm text-slate-400">${escapeHtml(editorial.discoveryNote)}</p>`
          )
        : '',
      editorial
        ? renderPrerenderSection(
            `${country.name} Gaming FAQs`,
            `<div class="max-w-3xl space-y-1">${faqsHtml}</div>`
          )
        : '',
    ].join('');

    return {
      routePath: countryRoutePath,
      title: countryPageTitle,
      description: countryPageDescription,
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildCollectionPageJsonLd({
          origin: siteOrigin,
          routePath: countryRoutePath,
          name: countryPageTitle,
          description: countryPageDescription,
          breadcrumbId: countryBreadcrumbId,
        }),
        buildBreadcrumbJsonLd(siteOrigin, countryBreadcrumbs, countryBreadcrumbId),
      ],
      prerenderHtml: renderShellContent(
        `Gaming in ${country.name}`,
        editorial ? editorial.intro : country.description,
        [],
        countrySectionsHtml,
        countryBreadcrumbs
      ),
    };
  });

  const authAndAccountPages: StaticSeoRoute[] = [
    {
      routePath: '/login',
      title: 'Sign In | StreamWorld',
      description: 'Sign in to your StreamWorld gaming account.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Sign in to StreamWorld',
        'Sign in with email or Google to manage your StreamWorld gamer profile.',
        [{href: '/signup', label: 'Create Account'}]
      ),
    },
    {
      routePath: '/signup',
      title: 'Create Account | StreamWorld',
      description: 'Register for a StreamWorld gamer account and claim your username.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Create your StreamWorld account',
        'Claim your StreamWorld gamer handle and customize your profile.',
        [{href: '/login', label: 'Sign In'}]
      ),
    },
    {
      routePath: '/forgot-password',
      title: 'Reset Password | StreamWorld',
      description: 'Reset your StreamWorld account password.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Reset your password',
        'Request a password reset email for your StreamWorld account.',
        [{href: '/login', label: 'Back to Sign In'}]
      ),
    },
    {
      routePath: '/profile',
      title: 'My Profile | StreamWorld',
      description: 'View your StreamWorld gamer profile.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Gamer Profile',
        'View and manage your StreamWorld gamer profile.',
        [{href: '/profile/edit', label: 'Edit Profile'}]
      ),
    },
    {
      routePath: '/profile/edit',
      title: 'Edit Profile | StreamWorld',
      description: 'Edit your StreamWorld gamer profile.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Edit Profile',
        'Update your StreamWorld username, display name, country, bio, and avatar.',
        [{href: '/profile', label: 'My Profile'}]
      ),
    },
    {
      routePath: '/account',
      title: 'My Account | StreamWorld',
      description: 'Manage your StreamWorld account settings and email verification.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'My Account',
        'Manage email verification and sign-in security for your StreamWorld account.',
        [{href: '/profile', label: 'My Profile'}]
      ),
    },
    {
      routePath: '/admin',
      title: 'Admin Dashboard | StreamWorld',
      description: 'StreamWorld platform administration.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Admin Dashboard',
        'Administrator authentication required.',
        [{href: '/login', label: 'Sign In'}]
      ),
    },
    {
      routePath: '/feed',
      title: 'For You Feed | StreamWorld',
      description:
        'Your personalized gaming feed featuring favorite games, followed creators, and trending streams.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'For You Feed',
        'Sign in to view your personalized gaming feed across favorite games and followed creators.',
        [{href: '/login', label: 'Sign In'}]
      ),
    },
    {
      routePath: '/notifications',
      title: 'Notifications | StreamWorld',
      description:
        'View in-app StreamWorld alerts for followed creators going live or publishing new videos.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      noindex: true,
      structuredData: [],
      prerenderHtml: renderShellContent(
        'Notifications',
        'Sign in to view your in-app StreamWorld alerts and notification settings.',
        [{href: '/login', label: 'Sign In'}]
      ),
    },
  ];

  const notFoundPage: StaticSeoRoute = {
    routePath: '/404.html',
    title: 'Page Not Found | StreamWorld',
    description: 'The requested page could not be found on StreamWorld.',
    ogImage: DEFAULT_HERO_IMAGE,
    ogImageAlt: DEFAULT_HERO_ALT,
    noindex: true,
    structuredData: [],
    prerenderHtml: renderShellContent(
      'Page not found',
      'The page you requested could not be found or has moved.',
      [
        {href: '/', label: 'Back to Home'},
        {href: '/live', label: 'Live Streams'},
        {href: '/videos', label: 'Gaming Videos'},
        {href: '/games', label: 'Games Directory'},
      ]
    ),
  };

  return [
    ...staticPages,
    ...gamePages,
    ...countryPages,
    ...authAndAccountPages,
    notFoundPage,
  ];
}

function injectRouteMeta(
  templateHtml: string,
  route: StaticSeoRoute,
  siteOrigin: string
): string {
  const escapedTitle = escapeHtml(route.title);
  const escapedDesc = escapeHtml(route.description);
  const resolvedOgImage = escapeHtml(toAbsoluteUrl(siteOrigin, route.ogImage));
  const resolvedOgImageAlt = escapeHtml(route.ogImageAlt);
  const canonicalPath = route.canonicalPath ?? route.routePath;
  const canonicalHref = siteOrigin ? `${siteOrigin}${canonicalPath}` : '';

  let html = templateHtml
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>\s*/gi, '\n')
    .replace(/\s*<meta\s+property=["']og:url["'][^>]*>\s*/gi, '\n')
    .replace(/\s*<meta\s+name=["']twitter:url["'][^>]*>\s*/gi, '\n')
    .replace(
      /\s*<script[^>]*data-streamworld-seo=["']jsonld["'][^>]*>[\s\S]*?<\/script>\s*/gi,
      '\n'
    )
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapedTitle}</title>`)
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/,
      `<meta name="robots" content="${route.noindex ? 'noindex, nofollow' : 'index, follow'}" />`
    )
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${escapedDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${escapedTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${escapedDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:image" content="${resolvedOgImage}" />`
    )
    .replace(
      /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:image:alt" content="${resolvedOgImageAlt}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${escapedTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${escapedDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:image" content="${resolvedOgImage}" />`
    )
    .replace(
      /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:image:alt" content="${resolvedOgImageAlt}" />`
    );

  const headExtras: string[] = [];
  if (canonicalHref && !route.noindex && !route.omitCanonical) {
    headExtras.push(`<link rel="canonical" href="${escapeHtml(canonicalHref)}" />`);
    headExtras.push(`<meta property="og:url" content="${escapeHtml(canonicalHref)}" />`);
    headExtras.push(`<meta name="twitter:url" content="${escapeHtml(canonicalHref)}" />`);
  }
  for (const schema of route.structuredData) {
    headExtras.push(
      `<script type="application/ld+json" data-streamworld-seo="jsonld">${JSON.stringify(schema)}</script>`
    );
  }
  if (headExtras.length > 0) {
    html = html.replace('</head>', `  ${headExtras.join('\n  ')}\n  </head>`);
  }

  html = html.replace(
    /<div\s+id=["']root["']\s*><\/div>/,
    `<div id="root">${route.prerenderHtml}</div>`
  );

  return html;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies actively used image assets, emits prerendered HTML shells with
      // JSON-LD/OpenGraph/canonical metadata for all 64 indexable routes + 404.html,
      // and injects VITE_SITE_URL into sitemap.xml/robots.txt when configured.
      {
        name: 'streamworld-build-seo-and-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const distImgDir = path.resolve(distDir, 'src/assets/images');
          if (fs.existsSync(distDir)) {
            for (const heroFilename of [
              'hero_gaming_arena_1796534603294.jpg',
              'hero_gaming_arena_1796534603294.webp',
            ]) {
              const srcImg = path.resolve(
                import.meta.dirname,
                'src/assets/images',
                heroFilename
              );
              if (fs.existsSync(srcImg)) {
                fs.mkdirSync(distImgDir, {recursive: true});
                fs.copyFileSync(srcImg, path.join(distImgDir, heroFilename));
              }
            }
          }

          const rawEnvSiteUrl = (process.env.VITE_SITE_URL || '')
            .trim()
            .replace(/\/+$/, '');
          const rawSiteUrl =
            !rawEnvSiteUrl || rawEnvSiteUrl === 'https://streamworld-700b6.web.app'
              ? DEFAULT_CANONICAL_SITE_URL
              : rawEnvSiteUrl;
          const baseHtmlPath = path.join(distDir, 'index.html');
          if (fs.existsSync(baseHtmlPath)) {
            const baseHtml = fs.readFileSync(baseHtmlPath, 'utf-8');
            const watchShellRoute: StaticSeoRoute = {
              routePath: '/watch',
              omitCanonical: true,
              title: 'Watch Gaming Stream & Video | StreamWorld',
              description:
                'Watch live gaming broadcasts, completed stream replays, and creator highlights across 40 popular titles from global communities on StreamWorld.',
              ogImage: DEFAULT_HERO_IMAGE,
              ogImageAlt: DEFAULT_HERO_ALT,
              structuredData: [],
              prerenderHtml: renderShellContent(
                'Watch Gaming Stream & Video',
                'Loading broadcast details and player on StreamWorld.',
                [
                  {href: '/live', label: 'Browse Live Streams'},
                  {href: '/videos', label: 'Browse Gaming Videos'},
                  {href: '/games', label: 'Browse All 40 Games'},
                ]
              ),
            };
            fs.writeFileSync(
              path.join(distDir, '__watch_shell.html'),
              injectRouteMeta(baseHtml, watchShellRoute, rawSiteUrl),
              'utf-8'
            );

            const profileShellRoute: StaticSeoRoute = {
              routePath: '/u',
              omitCanonical: true,
              title: 'Gamer Profile | StreamWorld',
              description: 'View a public StreamWorld gamer profile.',
              ogImage: DEFAULT_HERO_IMAGE,
              ogImageAlt: DEFAULT_HERO_ALT,
              structuredData: [],
              prerenderHtml: renderShellContent(
                'Gamer Profile',
                'Loading StreamWorld player profile.',
                [
                  {href: '/live', label: 'Browse Live Streams'},
                  {href: '/games', label: 'Browse All 40 Games'},
                ]
              ),
            };
            fs.writeFileSync(
              path.join(distDir, '__profile_shell.html'),
              injectRouteMeta(baseHtml, profileShellRoute, rawSiteUrl),
              'utf-8'
            );

            const communityShellRoute: StaticSeoRoute = {
              routePath: '/community',
              omitCanonical: true,
              title: 'Community Discussion Thread | StreamWorld',
              description:
                'Read player replies, share feedback, and join the gaming discussion on StreamWorld Community across esports, game updates, and setups.',
              ogImage: DEFAULT_HERO_IMAGE,
              ogImageAlt: DEFAULT_HERO_ALT,
              structuredData: [],
              prerenderHtml: renderShellContent(
                'Community Discussion Thread',
                'Loading community discussion and replies on StreamWorld.',
                [
                  {href: '/community', label: 'Back to Community Hub'},
                  {href: '/games', label: 'Browse All 40 Games'},
                ]
              ),
            };
            fs.writeFileSync(
              path.join(distDir, '__community_shell.html'),
              injectRouteMeta(baseHtml, communityShellRoute, rawSiteUrl),
              'utf-8'
            );

            const routes = buildStaticSeoRoutes(rawSiteUrl);

            for (const route of routes) {
              if (route.routePath === '/') {
                fs.writeFileSync(
                  baseHtmlPath,
                  injectRouteMeta(baseHtml, route, rawSiteUrl),
                  'utf-8'
                );
                continue;
              }
              if (route.routePath === '/404.html') {
                fs.writeFileSync(
                  path.join(distDir, '404.html'),
                  injectRouteMeta(baseHtml, route, rawSiteUrl),
                  'utf-8'
                );
                continue;
              }
              const targetDir = path.join(distDir, route.routePath.replace(/^\/+/, ''));
              fs.mkdirSync(targetDir, {recursive: true});
              fs.writeFileSync(
                path.join(targetDir, 'index.html'),
                injectRouteMeta(baseHtml, route, rawSiteUrl),
                'utf-8'
              );
            }
          }

          if (rawSiteUrl) {
            const sitemapPath = path.join(distDir, 'sitemap.xml');
            if (fs.existsSync(sitemapPath)) {
              const sitemap = fs
                .readFileSync(sitemapPath, 'utf-8')
                .replace(
                  /<loc>https:\/\/(?:streamworld\.online|streamworld-700b6\.web\.app)/g,
                  `<loc>${rawSiteUrl}`
                )
                .replace(/<loc>\//g, `<loc>${rawSiteUrl}/`);
              fs.writeFileSync(sitemapPath, sitemap, 'utf-8');
            }
            const robotsPath = path.join(distDir, 'robots.txt');
            if (fs.existsSync(robotsPath)) {
              const robots = fs
                .readFileSync(robotsPath, 'utf-8')
                .replace(
                  /Sitemap:\s*(?:https:\/\/(?:streamworld\.online|streamworld-700b6\.web\.app))?\/sitemap\.xml/g,
                  `Sitemap: ${rawSiteUrl}/sitemap.xml`
                );
              fs.writeFileSync(robotsPath, robots, 'utf-8');
            }
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/@firebase/firestore') ||
              id.includes('node_modules/firebase/firestore')
            ) {
              return 'vendor-firebase-firestore';
            }
            if (
              id.includes('node_modules/@firebase/auth') ||
              id.includes('node_modules/firebase/auth')
            ) {
              return 'vendor-firebase-auth';
            }
            if (
              id.includes('node_modules/firebase') ||
              id.includes('node_modules/@firebase')
            ) {
              return 'vendor-firebase-core';
            }
            if (
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/react/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
