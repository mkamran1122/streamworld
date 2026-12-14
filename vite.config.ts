import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {
  DEMO_COUNTRIES,
  DEMO_CREATORS,
  DEMO_GAMES,
  GAME_DISCOVERY_CATEGORIES,
} from './src/data/demoCatalog.ts';
import { GAMING_GEAR_FAQS } from './src/data/gamingGearFaqs.ts';
import {
  buildBalancedRelatedGameSlugsMap,
  buildGamePageContent,
  buildGamesCatalogHeading,
  buildGamesDirectoryIntro,
  GAMES_DIRECTORY_HEADING,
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
    href: `/country/${c.code}`,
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
        'Explore global gaming livestreams, recent stream replays, trending videos, community discussions, gaming gear, and regional creator hubs across 40 major titles.',
        [
          {href: '/live', label: 'Explore Live Streams'},
          {href: '/videos', label: 'Trending Gaming Videos'},
          {href: '/games', label: 'Browse All 40 Games'},
          {href: '/community', label: 'Community Discussions'},
          {href: '/gaming-gear', label: 'Gaming Gear'},
          {href: '/countries', label: 'Discover by Country'},
          ...gameLinks.slice(0, 10),
        ],
        `<section class="pt-4"><h2 class="text-lg font-semibold text-white">Popular Gaming Categories</h2><p class="text-sm text-slate-400">${escapeHtml(GAME_DISCOVERY_CATEGORIES.join(' · '))}</p></section>`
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
        '',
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
        '',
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
        'Discuss patches, esports tournaments, game strategies, setups, and player reviews across global gaming titles.',
        [
          {href: '/games', label: 'Browse All 40 Games'},
          {href: '/live', label: 'Live Streams'},
          {href: '/videos', label: 'Trending Videos'},
          ...gameLinks.slice(0, 8),
        ],
        '',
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
        'Discover gaming videos, regional scenes, languages, and featured creators across StreamWorld.',
        [...countryLinks, {href: '/creators', label: 'Global Gaming Creators'}],
        '',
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
            url: toAbsoluteUrl(siteOrigin, `/country/${country.code}`),
          })),
        },
      ],
      prerenderHtml: renderShellContent(
        'Gaming by Country & Region',
        'Explore international gaming hubs, primary broadcast languages, and regional creators worldwide.',
        countryLinks,
        '',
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
        'Discover competitive players, creative builders, and variety streamers across regions and languages.',
        DEMO_CREATORS.map((c) => ({
          href: `/games/${c.primaryGameSlug}`,
          label: `${c.name} — ${c.primaryGameName} (${c.countryName})`,
        })),
        '',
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
        'StreamWorld is a global gaming discovery platform connecting visitors to live gaming streams, replays, 40 popular game hubs, and regional creator communities.',
        [
          {href: '/live', label: 'Live Streams'},
          {href: '/videos', label: 'Gaming Videos'},
          {href: '/games', label: 'Games Directory'},
        ],
        '',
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
        'Have a question about creator listings, game hubs, or regional discovery on StreamWorld? Reach out through our inquiry form.',
        [{href: '/about', label: 'About StreamWorld'}],
        '',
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
        'Learn how StreamWorld uses Firebase Authentication, Google Sign-In, Firestore profiles, watch history, watchlist, favourites, following, notifications, community content, and external links.',
        [
          {href: '/terms', label: 'Terms of Service'},
          {href: '/affiliate-disclosure', label: 'Affiliate Disclosure'},
        ],
        '',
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
        'Review StreamWorld terms covering stream discovery, user-generated content, moderation, prohibited conduct, account suspension, copyright takedowns, and external links.',
        [
          {href: '/privacy', label: 'Privacy Policy'},
          {href: '/affiliate-disclosure', label: 'Affiliate Disclosure'},
        ],
        '',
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
        'StreamWorld includes outbound affiliate links to third-party retailers on its Gaming Gear directory and may earn a commission on qualifying purchases at no extra cost to you.',
        [
          {href: '/privacy', label: 'Privacy Policy'},
          {href: '/terms', label: 'Terms of Service'},
        ],
        '',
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
    const categoriesLine =
      game.categories.length > 0
        ? `<p class="text-xs text-slate-400">Categories: ${game.categories
            .map(
              (c) =>
                `<a href="/games?category=${encodeURIComponent(c)}" class="text-violet-300">${escapeHtml(c)}</a>`
            )
            .join(', ')}</p>`
        : '';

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
        gameContent.description,
        [{href: '/games', label: `All ${DEMO_GAMES.length} Games`}, ...related],
        `<p class="text-xs font-medium text-violet-300">${escapeHtml(gameContent.metaLine)}</p><p class="text-sm font-medium text-slate-200">${escapeHtml(gameContent.semanticSubtitle)}</p>${categoriesLine}<img src="${escapeHtml(artworkUrl)}" alt="${escapeHtml(game.name)} — ${escapeHtml(game.genre)} official game artwork" width="640" height="360" />`,
        gameBreadcrumbs
      ),
    };
  });

  const countryPages: StaticSeoRoute[] = DEMO_COUNTRIES.map((country) => {
    const countryRoutePath = `/country/${country.code}`;
    const countryCanonicalUrl = toAbsoluteUrl(siteOrigin, countryRoutePath);
    const countryBreadcrumbId = `${countryCanonicalUrl}#breadcrumb`;
    const countryPageTitle = `Gaming in ${country.name} — Streams & Creators | StreamWorld`;
    const countryPageDescription = getCountrySeoDescription(country);
    const countryBreadcrumbs = [
      {name: 'Home', path: '/'},
      {name: 'Countries', path: '/countries'},
      {name: country.name, path: countryRoutePath},
    ];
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
        `${country.region} · Primary Language: ${country.primaryLanguage}. ${country.description}`,
        [{href: '/countries', label: 'All Countries'}, ...gameLinks.slice(0, 8)],
        '',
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
