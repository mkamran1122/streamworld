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
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function toAbsoluteUrl(origin: string, urlPath: string): string {
  if (/^https?:\/\//i.test(urlPath)) {
    return urlPath;
  }
  const normalized = urlPath.startsWith('/') ? urlPath : `/${urlPath}`;
  return origin ? `${origin}${normalized}` : normalized;
}

function buildBreadcrumbJsonLd(
  origin: string,
  items: Array<{name: string; path: string}>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(origin, item.path),
    })),
  };
}

function renderShellContent(
  heading: string,
  summary: string,
  links: Array<{href: string; label: string}>,
  extraHtml = ''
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
  ]
    .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join(' · ');

  const bodyLinks = links
    .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`)
    .join('');

  return `<div class="mx-auto max-w-7xl px-4 py-10 text-slate-100">
  <header class="border-b border-white/10 pb-4 text-sm text-slate-400">
    <nav aria-label="Primary Navigation">${navLinks}</nav>
  </header>
  <main class="py-8 space-y-4">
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
  const organizationSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'StreamWorld',
    url: toAbsoluteUrl(siteOrigin, '/'),
    description:
      'One Platform. Every Game. Live Around the World. Global gaming livestream, video, and creator discovery platform.',
    logo: toAbsoluteUrl(siteOrigin, '/android-chrome-512x512.png'),
  };

  const websiteSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'StreamWorld',
    url: toAbsoluteUrl(siteOrigin, '/'),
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

  const staticPages: StaticSeoRoute[] = [
    {
      routePath: '/',
      title: 'StreamWorld — Live Gaming Streams, Videos & Games',
      description:
        'Watch live gaming streams, trending gaming videos, 40 popular game hubs, community discussions, and gaming gear worldwide on StreamWorld.',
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
      title: 'Live Gaming Streams & Esports Broadcasts | StreamWorld',
      description:
        'Watch active gaming livestreams and esports broadcasts across VALORANT, Minecraft, GTA V, PUBG Mobile, Fortnite, and more from global creators.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Live Streams', path: '/live'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Live Gaming Streams',
        'Watch active gaming livestreams from creators, ranked grinds, and esports broadcasts around the world.',
        gameLinks.slice(0, 16)
      ),
    },
    {
      routePath: '/videos',
      title: 'Trending Gaming Videos & Stream Replays | StreamWorld',
      description:
        'Watch recent gaming videos, archived livestream replays, esports highlights, and gameplay guides across PC, console, and mobile titles.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Videos', path: '/videos'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Trending Gaming Videos',
        'Watch completed livestream replays, tournament highlights, map breakdowns, and creator guides across top games.',
        gameLinks.slice(0, 16)
      ),
    },
    {
      routePath: '/games',
      title: '40 Popular Global Games & Categories | StreamWorld',
      description:
        'Browse 40 popular PC, console, and mobile game hubs across FPS, Battle Royale, MOBA, RPG, Survival, and Sports & Racing on StreamWorld.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Games', path: '/games'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Games Directory',
        'Browse all 40 popular global games across Action & Adventure, Battle Royale, FPS, MOBA, RPG, Sports, Survival, and Mobile Gaming.',
        gameLinks
      ),
    },
    {
      routePath: '/community',
      title: 'Gaming Community Hub — Discussions & Reviews | StreamWorld',
      description:
        'Join PC, console, and mobile gaming discussions, esports threads, game guides, and player reviews on the StreamWorld Community Hub.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Community', path: '/community'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Gaming Community Hub',
        'Discuss patches, esports tournaments, game strategies, setups, and player reviews across global gaming titles.',
        [
          {href: '/games', label: 'Browse All 40 Games'},
          {href: '/live', label: 'Live Streams'},
          {href: '/videos', label: 'Trending Videos'},
          ...gameLinks.slice(0, 8),
        ]
      ),
    },
    {
      routePath: '/gaming-gear',
      title: 'Gaming Gear, Headsets & Peripherals | StreamWorld',
      description:
        'Shop curated gaming gear, headsets, mechanical keyboards, mice, controllers, monitors, and streaming equipment on StreamWorld.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Gaming Gear, Headsets & Peripherals | StreamWorld',
          description:
            'Shop curated gaming gear, headsets, mechanical keyboards, mice, controllers, monitors, and streaming equipment on StreamWorld.',
          url: toAbsoluteUrl(siteOrigin, '/gaming-gear'),
        },
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Gaming Gear', path: '/gaming-gear'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Gaming Gear & Peripherals',
        'Discover curated gaming headsets, mechanical keyboards, esports mice, controllers, monitors, and creator streaming setups.',
        [
          {href: '/live', label: 'Live Streams'},
          {href: '/games', label: 'Games Directory'},
          {href: '/community', label: 'Community Hub'},
          {href: '/creators', label: 'Gaming Creators'},
        ]
      ),
    },
    {
      routePath: '/explore',
      title: 'Explore Global Gaming, Countries & Creators | StreamWorld',
      description:
        'Filter global gaming videos, browse regional country scenes, and discover international gaming creators in one place on StreamWorld.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Explore', path: '/explore'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Explore Global Gaming',
        'Discover gaming videos, regional scenes, languages, and featured creators across StreamWorld.',
        [...countryLinks, {href: '/creators', label: 'Global Gaming Creators'}]
      ),
    },
    {
      routePath: '/countries',
      title: 'Gaming Countries & Regional Scenes | StreamWorld',
      description:
        'Discover gaming broadcasts, local languages, and creator hubs by country across North America, Asia, Europe, and South America.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Countries', path: '/countries'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Gaming by Country & Region',
        'Explore international gaming hubs, primary broadcast languages, and regional creators worldwide.',
        countryLinks
      ),
    },
    {
      routePath: '/creators',
      title: 'Global Gaming Creators Directory | StreamWorld',
      description:
        'Meet featured gaming creators from around the world streaming competitive shooters, battle royales, sandboxes, and MOBAs on StreamWorld.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Creators', path: '/creators'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Global Gaming Creators',
        'Discover competitive players, creative builders, and variety streamers across regions and languages.',
        DEMO_CREATORS.map((c) => ({
          href: `/games/${c.primaryGameSlug}`,
          label: `${c.name} — ${c.primaryGameName} (${c.countryName})`,
        }))
      ),
    },
    {
      routePath: '/about',
      title: 'About StreamWorld — Global Gaming Discovery Platform',
      description:
        'Learn how StreamWorld organizes live gaming streams, recent creator videos, 40 popular game hubs, and regional gaming communities worldwide.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'About', path: '/about'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'About StreamWorld',
        'StreamWorld is a global gaming discovery platform connecting visitors to live gaming streams, replays, 40 popular game hubs, and regional creator communities.',
        [
          {href: '/live', label: 'Live Streams'},
          {href: '/videos', label: 'Gaming Videos'},
          {href: '/games', label: 'Games Directory'},
        ]
      ),
    },
    {
      routePath: '/contact',
      title: 'Contact StreamWorld — Community & Creator Inquiries',
      description:
        'Get in touch with StreamWorld for creator directory inquiries, game category requests, and platform support.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Contact', path: '/contact'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Contact StreamWorld',
        'Have a question about creator listings, game hubs, or regional discovery on StreamWorld? Reach out through our inquiry form.',
        [{href: '/about', label: 'About StreamWorld'}]
      ),
    },
    {
      routePath: '/privacy',
      title: 'Privacy Policy | StreamWorld',
      description:
        'Read the StreamWorld Privacy Policy covering session behavior, public discovery browsing, and embedded YouTube playback.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Privacy Policy', path: '/privacy'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Privacy Policy',
        'StreamWorld allows visitors to discover live broadcasts, gaming videos, and game hubs without creating an account.',
        [{href: '/terms', label: 'Terms of Service'}]
      ),
    },
    {
      routePath: '/terms',
      title: 'Terms of Service | StreamWorld',
      description:
        'Review the StreamWorld Terms of Service governing platform browsing, embedded gaming streams, and creator attribution.',
      ogImage: DEFAULT_HERO_IMAGE,
      ogImageAlt: DEFAULT_HERO_ALT,
      structuredData: [
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Terms of Service', path: '/terms'},
        ]),
      ],
      prerenderHtml: renderShellContent(
        'Terms of Service',
        'StreamWorld organizes public gaming livestreams, stream replays, and creator directories for discovery.',
        [{href: '/privacy', label: 'Privacy Policy'}]
      ),
    },
  ];

  const gamePages: StaticSeoRoute[] = DEMO_GAMES.map((game) => {
    const artworkUrl = game.artworkUrl ?? DEFAULT_HERO_IMAGE;
    const related = DEMO_GAMES.filter(
      (g) =>
        g.slug !== game.slug &&
        g.categories.some((c) => game.categories.includes(c))
    )
      .slice(0, 4)
      .map((g) => ({href: `/games/${g.slug}`, label: g.name}));

    return {
      routePath: `/games/${game.slug}`,
      title: `${game.name} Live Streams, Videos & Reviews | StreamWorld`,
      description: truncateText(
        `Watch ${game.name} live streams, gameplay videos, and player reviews on StreamWorld. ${game.summary}`,
        160
      ),
      ogImage: artworkUrl,
      ogImageAlt: `${game.name} — ${game.genre} official game artwork`,
      structuredData: [
        {
          '@context': 'https://schema.org',
          '@type': 'VideoGame',
          name: game.name,
          description: game.summary,
          genre: game.genre,
          url: toAbsoluteUrl(siteOrigin, `/games/${game.slug}`),
          image: toAbsoluteUrl(siteOrigin, artworkUrl),
          publisher: {
            '@type': 'Organization',
            name: game.publisher,
          },
        },
        buildBreadcrumbJsonLd(siteOrigin, [
          {name: 'Home', path: '/'},
          {name: 'Games', path: '/games'},
          {name: game.name, path: `/games/${game.slug}`},
        ]),
      ],
      prerenderHtml: renderShellContent(
        game.name,
        `${game.genre} · ${game.publisher}. ${game.summary}`,
        [{href: '/games', label: 'All 40 Games'}, ...related],
        `<img src="${escapeHtml(artworkUrl)}" alt="${escapeHtml(game.name)} — ${escapeHtml(game.genre)} official game artwork" width="640" height="360" />`
      ),
    };
  });

  const countryPages: StaticSeoRoute[] = DEMO_COUNTRIES.map((country) => ({
    routePath: `/country/${country.code}`,
    title: `Gaming in ${country.name} — Streams & Creators | StreamWorld`,
    description: truncateText(
      `Explore ${country.primaryLanguage} gaming streams, regional highlights, and featured creators from ${country.name} on StreamWorld.`,
      160
    ),
    ogImage: DEFAULT_HERO_IMAGE,
    ogImageAlt: DEFAULT_HERO_ALT,
    structuredData: [
      buildBreadcrumbJsonLd(siteOrigin, [
        {name: 'Home', path: '/'},
        {name: 'Countries', path: '/countries'},
        {name: country.name, path: `/country/${country.code}`},
      ]),
    ],
    prerenderHtml: renderShellContent(
      `Gaming in ${country.name}`,
      `${country.region} · Primary Language: ${country.primaryLanguage}. ${country.description}`,
      [{href: '/countries', label: 'All Countries'}, ...gameLinks.slice(0, 8)]
    ),
  }));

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
      // JSON-LD/OpenGraph/canonical metadata for all 61 indexable routes + 404.html,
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
                'Watch live gaming broadcasts, completed stream replays, and creator highlights on StreamWorld.',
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
                'Read player replies, share feedback, and join the gaming discussion on StreamWorld Community.',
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
