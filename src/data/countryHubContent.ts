import type { GameSlug } from '../types';

export interface CountryHubFaqItem {
  question: string;
  answer: string;
}

export interface CountryHubEditorialContent {
  intro: string;
  communityOverview: string;
  discoveryNote: string;
  relatedGameSlugs: readonly GameSlug[];
  faqs: readonly CountryHubFaqItem[];
}

/**
 * Unique, factual editorial content for all 11 StreamWorld country hub pages.
 * Shared identically by runtime rendering (src/pages/CatalogPages.tsx) and
 * Vite prerendered HTML (vite.config.ts).
 *
 * Guidelines:
 * - Strictly verifiable regional context; no invented statistics, rankings,
 *   market shares, player counts, audience figures, or unverified events.
 * - Describes only real StreamWorld features and stays honest about empty
 *   states when no regional highlights or creators are currently listed.
 */
export const COUNTRY_HUB_CONTENT: Record<string, CountryHubEditorialContent> = {
  US: {
    intro:
      'Explore English-language gaming highlights, featured creators, and regional discovery links for the United States on StreamWorld. This hub brings together North American entries spanning competitive shooters, sandboxes, and sports simulation.',
    communityOverview:
      'Players and creators across the United States cover a wide spectrum of PC, console, and mobile genres—from tactical shooters like VALORANT and Fortnite ranked climbs to Minecraft building, Roblox community worlds, and major story-driven releases.',
    discoveryNote:
      'Use this page to browse currently listed US highlights and featured creators, switch between countries from the header dropdown, or visit Live Streams, Videos, and Explore to filter across languages and game hubs. Each game page also includes a country filter for videos.',
    relatedGameSlugs: ['valorant', 'fortnite', 'roblox', 'gta-6'],
    faqs: [
      {
        question: 'Which broadcast language is primary on the United States gaming hub?',
        answer:
          'English is listed as the primary language for United States entries on StreamWorld, making it easy to pair this hub with the English filter in Explore.',
      },
      {
        question: 'How do I find live US gaming streams beyond the highlights shown here?',
        answer:
          'Open the Live Streams page for active broadcasts as they load, or visit individual game hubs like VALORANT and Fortnite and filter videos by United States.',
      },
    ],
  },
  IN: {
    intro:
      'Discover Hindi-language gaming highlights, featured creators, and mobile-first esports discovery links for India on StreamWorld. This regional hub highlights competitive battle royale play alongside tactical shooters and variety content.',
    communityOverview:
      'India’s gaming scene has strong roots in accessible mobile multiplayer titles—especially battle royale squads and custom-room scrims—alongside a growing PC and console audience exploring tactical FPS games, sports simulations, and Hindi creator commentary.',
    discoveryNote:
      'Browse any India-tagged highlights and featured creators listed on this page, jump into relevant game hubs like PUBG Mobile and Free Fire below, or use the Videos and Explore pages to filter available entries by country and language.',
    relatedGameSlugs: ['pubg-mobile', 'free-fire', 'call-of-duty-mobile', 'valorant'],
    faqs: [
      {
        question: 'What genres are highlighted on the India hub on StreamWorld?',
        answer:
          'The India hub highlights mobile battle royale competition, tactical squad scrims, and Hindi variety gaming, linking directly to hubs such as PUBG Mobile and Free Fire.',
      },
      {
        question: 'Can I filter individual game pages specifically for India videos?',
        answer:
          'Yes. Open any game hub—such as PUBG Mobile or VALORANT—and select India in the video country dropdown to view matching recorded videos when available.',
      },
    ],
  },
  BR: {
    intro:
      'Follow Portuguese-language gaming highlights, creators, and community hubs representing Brazil on StreamWorld. From open-world roleplay and tactical shooters to football simulations, this page organizes South American discovery in one spot.',
    communityOverview:
      'Brazilian gaming communities are known for energetic watch parties, competitive shooter fans, passionate Free Fire mobile scenes, and long-running enthusiasm for football simulations and Grand Theft Auto roleplay servers.',
    discoveryNote:
      'Check listed highlights and featured creators from Brazil above, explore related game hubs below, or switch to the Explore and Creators directories to filter across regions and broadcast languages.',
    relatedGameSlugs: ['gta-5', 'free-fire', 'counter-strike-2', 'ea-sports-fc-26'],
    faqs: [
      {
        question: 'What language is associated with Brazil on StreamWorld?',
        answer:
          'Portuguese is listed as the primary language for Brazil on StreamWorld, helping fans locate regional roleplay, FPS, and mobile gaming content.',
      },
      {
        question: 'How can I explore more South American or global gaming regions?',
        answer:
          'Use the country selector at the top of this page or visit the Countries directory to switch between all 11 regional hubs on StreamWorld.',
      },
    ],
  },
  JP: {
    intro:
      'Browse Japanese-language gaming highlights, featured creators, and regional discovery links for Japan on StreamWorld. This East Asian hub spotlights tactical FPS ranked climbs, movement-heavy battle royales, and creative sandbox streams.',
    communityOverview:
      'Japan blends deep console and handheld gaming traditions with active PC competitive communities covering Apex Legends, VALORANT, action RPGs, and collaborative sandbox builds. Detailed strategy guides and methodical solo play are common broadcast staples.',
    discoveryNote:
      'View listed Japan highlights and featured creators above, jump directly to popular game hubs like Apex Legends and Elden Ring below, or browse the Videos and Explore sections to narrow results by country or game.',
    relatedGameSlugs: ['apex-legends', 'valorant', 'elden-ring', 'minecraft'],
    faqs: [
      {
        question: 'Which game hubs pair well with the Japan country page?',
        answer:
          'Fans exploring Japan often browse Apex Legends, VALORANT, Elden Ring, and Minecraft, alongside RPG hubs linked from the main Games directory.',
      },
      {
        question: 'Are Japanese-language videos playable directly inside StreamWorld?',
        answer:
          'Yes. Watch pages play matching videos through YouTube’s official embedded player, while links to external creator channels remain available when provided.',
      },
    ],
  },
  KR: {
    intro:
      'Discover Korean-language gaming highlights, featured creators, and competitive discovery links for South Korea on StreamWorld. This hub focuses on high-level MOBA play, tactical FPS precision, and structured strategy coverage.',
    communityOverview:
      'South Korea has a longstanding competitive gaming culture shaped by organized team play, sharp mechanical fundamentals, and disciplined macro analysis—especially across MOBAs like League of Legends, tactical shooters, and PC esports titles.',
    discoveryNote:
      'Explore South Korea highlights and featured creators listed on this page, open related hubs such as League of Legends and VALORANT below, or use Explore to combine country, language, and game filters.',
    relatedGameSlugs: ['league-of-legends', 'valorant', 'pubg-battlegrounds', 'dota-2'],
    faqs: [
      {
        question: 'Why does the South Korea hub focus strongly on MOBAs and tactical play?',
        answer:
          'Competitive team strategy, ranked solo-queue coaching, and draft analysis across MOBAs and tactical shooters are core themes of Korea’s listed gaming hub on StreamWorld.',
      },
      {
        question: 'How do I browse Korean creators alongside creators from other regions?',
        answer:
          'Visit the Creators directory from the main navigation to compare featured directory profiles and browse dynamic YouTube gaming channels as they load.',
      },
    ],
  },
  GB: {
    intro:
      'Explore English-language gaming highlights, featured creators, and European regional links for the United Kingdom on StreamWorld. This hub covers football simulations, sandbox storytelling, and competitive tournament commentary.',
    communityOverview:
      'Gaming creators in the United Kingdom regularly blend relaxed community-focused series—like Minecraft SMP adventures and variety playthroughs—with competitive EA Sports FC runs, tactical shooters, and analytical commentary.',
    discoveryNote:
      'Browse listed UK highlights and featured creators above, navigate to linked game hubs like EA Sports FC 26 and Minecraft below, or check Live Streams and Videos to discover recent broadcasts by game.',
    relatedGameSlugs: ['ea-sports-fc-26', 'minecraft', 'counter-strike-2', 'rocket-league'],
    faqs: [
      {
        question: 'What types of UK gaming content are featured on StreamWorld?',
        answer:
          'Listed United Kingdom highlights include football simulation broadcasts like EA Sports FC 26 alongside Minecraft survival building and community commentary.',
      },
      {
        question: 'Can I save games featured on the United Kingdom hub?',
        answer:
          'Yes. Open any linked game hub—such as Minecraft or EA Sports FC 26—and use the Favorite button when signed in to track it in your personal feed.',
      },
    ],
  },
  DE: {
    intro:
      'Browse German-language gaming highlights, featured creators, and regional links for Germany on StreamWorld. This European hub connects tactical PC shooters, MOBA strategy streams, and community-driven events.',
    communityOverview:
      'Germany maintains an active PC and esports audience with strong interest in Counter-Strike 2, Dota 2 drafting, strategy and simulation titles, and cooperative European community play across languages.',
    discoveryNote:
      'Review Germany-tagged highlights and featured creators above, jump directly to hubs like Counter-Strike 2 and Dota 2 below, or filter recorded videos on individual game pages by choosing Germany.',
    relatedGameSlugs: ['counter-strike-2', 'dota-2', 'league-of-legends', 'world-of-warcraft'],
    faqs: [
      {
        question: 'Which competitive games are currently represented on the Germany hub?',
        answer:
          'Germany’s listed highlights include Counter-Strike 2 and Dota 2, with related links to League of Legends and World of Warcraft for broader European PC discovery.',
      },
      {
        question: 'How does the Germany page organize live vs. recorded content?',
        answer:
          'Highlights & Videos groups catalog entries tagged with Germany, while active real-time broadcasts load on the Live Streams page and on individual game hubs.',
      },
    ],
  },
  ID: {
    intro:
      'Follow Indonesian-language gaming highlights, featured creators, and Southeast Asian discovery links for Indonesia on StreamWorld. This hub showcases mobile esports customs, squad shooters, and vibrant watch-party culture.',
    communityOverview:
      'Indonesia’s gaming community is heavily anchored in mobile multiplayer games—including battle royales like Free Fire and PUBG Mobile alongside 5v5 mobile MOBAs—paired with enthusiastic creator watch parties and local squad scrims.',
    discoveryNote:
      'Check listed Indonesia highlights and featured creators above, browse relevant mobile game hubs below, or head to Explore and Countries to compare Southeast Asian and global regional hubs.',
    relatedGameSlugs: ['free-fire', 'mobile-legends-bang-bang', 'pubg-mobile', 'honor-of-kings'],
    faqs: [
      {
        question: 'Which mobile game hubs are most relevant to Indonesia?',
        answer:
          'Free Fire, Mobile Legends: Bang Bang, PUBG Mobile, and Honor of Kings are linked directly below to match mobile-focused gaming discovery across Indonesia.',
      },
      {
        question: 'Where can I join discussions with other mobile gaming fans?',
        answer:
          'Visit the Community Hub from the main navigation or click Discuss on any game page to browse categories such as Mobile Gaming and Esports.',
      },
    ],
  },
  FR: {
    intro:
      'Discover French-language gaming highlights and European regional links for France on StreamWorld. This hub connects tactical shooters, MOBA play, creative building communities, and competitive arena coverage.',
    communityOverview:
      'Players across France embrace a broad mix of PC, console, and mobile titles—ranging from Call of Duty Warzone and League of Legends to creative sandbox streams, fighting games, and lively French-language community broadcasts.',
    discoveryNote:
      'Highlights tagged with France appear above when listed; featured creator cards appear here once France-based directory profiles are added. In the meantime, browse the linked game hubs below or visit Videos, Creators, and Explore.',
    relatedGameSlugs: ['call-of-duty-warzone', 'league-of-legends', 'valorant', 'minecraft'],
    faqs: [
      {
        question: 'Are featured directory creator cards currently listed for France?',
        answer:
          'Not yet—the France hub currently includes regional gaming highlights without dedicated featured directory creator profiles. The section will display automatically if profiles are added.',
      },
      {
        question: 'What is the easiest way to browse French-language videos across games?',
        answer:
          'Open the Explore page to filter entries by France or French, or select France in the country dropdown on any individual game hub page.',
      },
    ],
  },
  TR: {
    intro:
      'Explore Turkish-language gaming highlights and Eurasian discovery links for Turkey on StreamWorld. This hub brings together tactical FPS competition, battle royale squads, and football gaming across regional communities.',
    communityOverview:
      'Turkey’s gaming audience shows strong enthusiasm for competitive shooters—including VALORANT, Counter-Strike 2, and PUBG Battlegrounds—alongside football simulations and energetic Turkish-language stream watchalongs.',
    discoveryNote:
      'Turkey-tagged highlights appear above when listed; featured directory creator profiles are not currently populated for Turkey, so that section stays hidden until profiles exist. Use the game links below or Explore to discover more.',
    relatedGameSlugs: ['pubg-battlegrounds', 'valorant', 'counter-strike-2', 'ea-sports-fc-26'],
    faqs: [
      {
        question: 'Why are no featured creator cards shown on the Turkey page right now?',
        answer:
          'StreamWorld only displays creator cards when verified directory profiles exist for that country. No Turkish directory profiles are currently listed, so none are fabricated here.',
      },
      {
        question: 'Which games connect closely with the Turkey gaming hub?',
        answer:
          'PUBG Battlegrounds, VALORANT, Counter-Strike 2, and EA Sports FC 26 are linked below for quick navigation to live streams, replays, and community reviews.',
      },
    ],
  },
  PK: {
    intro:
      'Welcome to the Pakistan gaming hub on StreamWorld, designed for Urdu-speaking players and fans across South Asia. Use this page as a starting point to explore relevant game hubs, regional discovery tools, and community discussions.',
    communityOverview:
      'Gaming communities across Pakistan span competitive mobile battle royale squads, tactical PC shooters, fighting games, and relaxed Urdu variety streams. Many players follow both handheld squad tournaments and console or PC competitive scenes.',
    discoveryNote:
      'No Pakistan-specific highlights or featured creator profiles are currently listed in the directory yet. Instead of showing placeholder entries, this hub connects you directly to relevant game pages where you can check live streams, filter videos by Pakistan when available, and join community discussions.',
    relatedGameSlugs: ['pubg-mobile', 'valorant', 'counter-strike-2', 'free-fire'],
    faqs: [
      {
        question: 'Why are there no highlights or creators listed on the Pakistan hub yet?',
        answer:
          'StreamWorld avoids fabricated listings. Until real Pakistan-tagged streams, videos, or creator profiles are added to the catalog, the hub honestly shows an empty state alongside relevant game links.',
      },
      {
        question: 'How can I still discover streams and games from the Pakistan hub?',
        answer:
          'Open linked hubs such as PUBG Mobile, VALORANT, Counter-Strike 2, or Free Fire to watch active streams and replays, filter videos by Pakistan as entries arrive, or browse the Countries and Community pages.',
      },
    ],
  },
};

export function getCountryHubContent(
  code: string
): CountryHubEditorialContent | undefined {
  return COUNTRY_HUB_CONTENT[code.trim().toUpperCase()];
}
