/**
 * StreamWorld — Daily Trending Gaming Community Bots (Google Apps Script)
 *
 * Strictly Firebase Spark ($0) compatible.
 * Completely separate from `StreamWorldAutomation.gs` (YouTube livestream automation).
 * Does NOT touch `YOUTUBE_API_KEY`, `DISCOVERY_BATCH_INDEX`, `live_streams`, or `videos`.
 *
 * Capabilities:
 * 1. Reads `community_bot_config/settings` from Firestore (respects master toggle, pause flag,
 *    per-bot enable toggles, daily post/reply limits, and max 3 bot replies per thread).
 * 2. Collects free public worldwide gaming RSS/Atom feeds via `UrlFetchApp` + `XmlService` (zero paid APIs).
 * 3. Uses Universal Game Discovery (catalog + recognized titles + headline/summary dynamic game extraction),
 *    strict non-gaming/finance/DIY/comparative filtering, multi-source corroboration clustering,
 *    platform & genre classification, and deterministic deduplication.
 * 4. Publishes transparent discussion posts with `isBot: true`, `botLabel: "Automated"`, and source
 *    attribution (`sourceTitle`, `sourceUrl`, `sourcePublishedAt`). Falls back to approved
 *    "General Discussion" evergreen prompts ONLY if zero fresh topics pass (never claims news).
 * 5. Enforces daily game/genre/platform/source diversity and adds contextual, non-repetitive bot replies
 *    up to `maxBotRepliesPerThread` (hard cap 3). Never adds fake likes, fake reviews, or fake human accounts.
 *
 * Required Apps Script OAuth Scopes (`appsscript.json`):
 * - https://www.googleapis.com/auth/datastore
 * - https://www.googleapis.com/auth/script.external_request
 *
 * Optional Script Property:
 * - BOT_FIREBASE_PROJECT_ID (defaults to FIREBASE_PROJECT_ID or "streamworld-700b6")
 */

var BOT_DEFAULT_PROJECT_ID = 'streamworld-700b6';
var BOT_FIRESTORE_DATABASE_ID = '(default)';
var BOT_CONFIG_COLLECTION = 'community_bot_config';
var BOT_CONFIG_DOC_ID = 'settings';
var BOT_TOPICS_COLLECTION = 'community_bot_topics';
var BOT_ACTIVITY_COLLECTION = 'community_bot_activity';
var POSTS_COLLECTION = 'community_posts';

var BOT_TOPIC_MAX_AGE_HOURS = 72;
var BOT_FUTURE_CLOCK_SKEW_MS = 15 * 60 * 1000;
var BOT_HARD_MAX_REPLIES_PER_THREAD = 3;
var BOT_MAX_POSTS_PER_DAY_CAP = 5;
var BOT_MAX_REPLIES_PER_DAY_CAP = 12;
var BOT_MAX_ENTRIES_PER_FEED = 12;
var BOT_MIN_PUBLISH_QUALITY_SCORE = 48;
var BOT_URLFETCH_QUOTA_WARNING = 15000;

/**
 * 15 Distinct StreamWorld Automated Community Personas.
 * Always carry `isBot: true` and `sourceType: "bot_automation"`.
 */
var BOT_PERSONA_IDS = [
  'gamepulse',
  'esportsx',
  'techgamer',
  'mobilearena',
  'pixelrift',
  'nexusstrike',
  'techvortex',
  'mobileninja',
  'questhunter',
  'driftzone',
  'indiescope',
  'retrobyte',
  'strategycore',
  'consolesphere',
  'battleforge',
];

var BOT_PERSONAS = {
  gamepulse: {
    botId: 'gamepulse',
    authorUid: 'bot_gamepulse',
    username: 'GamePulse_Bot',
    displayName: 'GamePulse',
    label: 'Automated',
    primaryCategory: 'Gaming News',
    accentHex: '#8B5CF6',
    domain: 'gamepulse',
  },
  esportsx: {
    botId: 'esportsx',
    authorUid: 'bot_esportsx',
    username: 'EsportsX_Bot',
    displayName: 'EsportsX',
    label: 'Automated',
    primaryCategory: 'Esports',
    accentHex: '#3B82F6',
    domain: 'esportsx',
  },
  techgamer: {
    botId: 'techgamer',
    authorUid: 'bot_techgamer',
    username: 'TechGamer_Bot',
    displayName: 'TechGamer',
    label: 'Automated',
    primaryCategory: 'PC Gaming',
    accentHex: '#10B981',
    domain: 'techgamer',
  },
  mobilearena: {
    botId: 'mobilearena',
    authorUid: 'bot_mobilearena',
    username: 'MobileArena_Bot',
    displayName: 'MobileArena',
    label: 'Automated',
    primaryCategory: 'Mobile Gaming',
    accentHex: '#F59E0B',
    domain: 'mobilearena',
  },
  pixelrift: {
    botId: 'pixelrift',
    authorUid: 'bot_pixelrift',
    username: 'PixelRift_Bot',
    displayName: 'PixelRift',
    label: 'Automated',
    primaryCategory: 'PC Gaming',
    accentHex: '#EC4899',
    domain: 'gamepulse',
  },
  nexusstrike: {
    botId: 'nexusstrike',
    authorUid: 'bot_nexusstrike',
    username: 'NexusStrike_Bot',
    displayName: 'NexusStrike',
    label: 'Automated',
    primaryCategory: 'Esports',
    accentHex: '#6366F1',
    domain: 'esportsx',
  },
  techvortex: {
    botId: 'techvortex',
    authorUid: 'bot_techvortex',
    username: 'TechVortex_Bot',
    displayName: 'TechVortex',
    label: 'Automated',
    primaryCategory: 'PC Gaming',
    accentHex: '#14B8A6',
    domain: 'techgamer',
  },
  mobileninja: {
    botId: 'mobileninja',
    authorUid: 'bot_mobileninja',
    username: 'MobileNinja_Bot',
    displayName: 'MobileNinja',
    label: 'Automated',
    primaryCategory: 'Mobile Gaming',
    accentHex: '#F97316',
    domain: 'mobilearena',
  },
  questhunter: {
    botId: 'questhunter',
    authorUid: 'bot_questhunter',
    username: 'QuestHunter_Bot',
    displayName: 'QuestHunter',
    label: 'Automated',
    primaryCategory: 'General Gaming',
    accentHex: '#A855F7',
    domain: 'gamepulse',
  },
  driftzone: {
    botId: 'driftzone',
    authorUid: 'bot_driftzone',
    username: 'DriftZone_Bot',
    displayName: 'DriftZone',
    label: 'Automated',
    primaryCategory: 'General Gaming',
    accentHex: '#EF4444',
    domain: 'gamepulse',
  },
  indiescope: {
    botId: 'indiescope',
    authorUid: 'bot_indiescope',
    username: 'IndieScope_Bot',
    displayName: 'IndieScope',
    label: 'Automated',
    primaryCategory: 'Gaming News',
    accentHex: '#06B6D4',
    domain: 'gamepulse',
  },
  retrobyte: {
    botId: 'retrobyte',
    authorUid: 'bot_retrobyte',
    username: 'RetroByte_Bot',
    displayName: 'RetroByte',
    label: 'Automated',
    primaryCategory: 'General Gaming',
    accentHex: '#EAB308',
    domain: 'gamepulse',
  },
  strategycore: {
    botId: 'strategycore',
    authorUid: 'bot_strategycore',
    username: 'StrategyCore_Bot',
    displayName: 'StrategyCore',
    label: 'Automated',
    primaryCategory: 'Game Help & Guides',
    accentHex: '#22C55E',
    domain: 'gamepulse',
  },
  consolesphere: {
    botId: 'consolesphere',
    authorUid: 'bot_consolesphere',
    username: 'ConsoleSphere_Bot',
    displayName: 'ConsoleSphere',
    label: 'Automated',
    primaryCategory: 'PlayStation',
    accentHex: '#0EA5E9',
    domain: 'gamepulse',
  },
  battleforge: {
    botId: 'battleforge',
    authorUid: 'bot_battleforge',
    username: 'BattleForge_Bot',
    displayName: 'BattleForge',
    label: 'Automated',
    primaryCategory: 'General Gaming',
    accentHex: '#F43F5E',
    domain: 'gamepulse',
  },
};

/**
 * Free public worldwide gaming RSS/Atom feeds (no API keys, no paid subscriptions).
 * ~18 UrlFetch calls per daily run (< 0.1% of Google Apps Script 20,000/day free quota).
 */
var BOT_RSS_FEEDS = [
  {
    botId: 'gamepulse',
    sourceTitle: 'PC Gamer News',
    url: 'https://www.pcgamer.com/rss/',
    defaultCategory: 'PC Gaming',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'IGN',
    url: 'https://feeds.feedburner.com/ign/games-all',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'GameSpot',
    url: 'https://www.gamespot.com/feeds/mashup/',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Eurogamer',
    url: 'https://www.eurogamer.net/feed',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'VGC',
    url: 'https://www.videogameschronicle.com/feed/',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Gematsu',
    url: 'https://www.gematsu.com/feed',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Rock Paper Shotgun',
    url: 'https://www.rockpapershotgun.com/feed',
    defaultCategory: 'PC Gaming',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Nintendo Life',
    url: 'https://www.nintendolife.com/feeds/latest',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'PlayStation Blog',
    url: 'https://blog.playstation.com/feed/',
    defaultCategory: 'PlayStation',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Xbox Wire',
    url: 'https://news.xbox.com/en-us/feed/',
    defaultCategory: 'Xbox',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'GamesIndustry.biz',
    url: 'https://www.gamesindustry.biz/feed',
    defaultCategory: 'Gaming News',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Steam News',
    url: 'https://store.steampowered.com/feeds/news.xml',
    defaultCategory: 'PC Gaming',
    isAggregator: false,
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Google News — Global Gaming',
    url: 'https://news.google.com/rss/search?q=(%22video+game%22+OR+%22indie+game%22+OR+%22patch+notes%22+OR+%22game+update%22+OR+%22DLC%22+OR+%22gameplay+trailer%22)+(Steam+OR+PS5+OR+Xbox+OR+Nintendo+OR+Switch+OR+PC)+-railway+-nursing+-casino+-earnings+-datacenter+-arrested+-wordle+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Gaming News',
    isAggregator: true,
  },
  {
    botId: 'esportsx',
    sourceTitle: 'Google News — Esports',
    url: 'https://news.google.com/rss/search?q=(%22Valorant+Champions%22+OR+%22CS2+Major%22+OR+%22League+of+Legends+esports%22+OR+%22Dota+2%22+OR+%22BLAST+Premier%22+OR+%22Esports+World+Cup%22)+(esports+OR+tournament+OR+roster+OR+playoffs)+-railway+-railways+-nursing+-healthcare+-hospital+-stock+-trading+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Esports',
    isAggregator: true,
  },
  {
    botId: 'esportsx',
    sourceTitle: 'Google News — Competitive Gaming',
    url: 'https://news.google.com/rss/search?q=((%22Apex+Legends%22+AND+ALGS)+OR+%22esports+tournament%22+OR+%22RLCS%22+OR+%22OWCS%22+OR+%22Capcom+Cup%22+OR+%22Tekken+World+Tour%22+OR+%22PUBG+Mobile+esports%22+OR+%22Mobile+Legends+esports%22)+-railway+-railways+-nursing+-healthcare+-hospital+-stock+-%22technical+analysis%22+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Esports',
    isAggregator: true,
  },
  {
    botId: 'techgamer',
    sourceTitle: "Tom's Hardware",
    url: 'https://www.tomshardware.com/feeds/all',
    defaultCategory: 'PC Gaming',
    isAggregator: false,
  },
  {
    botId: 'techgamer',
    sourceTitle: 'Google News — Gaming Hardware',
    url: 'https://news.google.com/rss/search?q=(%22gaming+GPU%22+OR+%22RTX+50%22+OR+%22RTX+40%22+OR+%22Radeon+RX%22+OR+DLSS+OR+FSR+OR+%22Steam+Deck%22+OR+(%22Switch+2%22+(hardware+OR+specs+OR+DLSS+OR+performance+OR+teardown+OR+price))+OR+(%22PS5+Pro%22+(specs+OR+PSSR+OR+performance+OR+FPS+OR+hardware))+OR+%22gaming+monitor%22)+-datacenter+-%22data+center%22+-stock+-earnings+-enterprise+-server+-deal+-discount+-repair+-soldering+-review+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'PC Gaming',
    isAggregator: true,
  },
  {
    botId: 'mobilearena',
    sourceTitle: 'Pocket Gamer',
    url: 'https://www.pocketgamer.com/rss/',
    defaultCategory: 'Mobile Gaming',
    isAggregator: false,
  },
  {
    botId: 'mobilearena',
    sourceTitle: 'Google News — Mobile Gaming',
    url: 'https://news.google.com/rss/search?q=(%22PUBG+Mobile%22+OR+%22Free+Fire%22+OR+%22COD+Mobile%22+OR+%22Mobile+Legends%22+OR+%22Honor+of+Kings%22+OR+%22Brawl+Stars%22+OR+%22Pokemon+TCG+Pocket%22+OR+%22mobile+game%22)+(update+OR+patch+OR+esports+OR+release+OR+tournament+OR+ios+OR+android)+-railway+-nursing+-casino+-stock+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Mobile Gaming',
    isAggregator: true,
  },
];

/**
 * Approved Evergreen General Discussion Prompts (used ONLY if zero fresh RSS topics qualify).
 * Explicitly non-news prompts framed honestly as General Discussion.
 */
var EVERGREEN_FALLBACK_PROMPTS = {
  gamepulse: [
    {
      title: 'Which game update or seasonal meta kept you playing the longest this year?',
      body: 'General community check-in: what recent patch, seasonal event, or live-service overhaul genuinely improved one of your favorite games, and what should developers focus on next?',
      category: 'General Gaming',
      gameSlug: '',
      gameName: '',
    },
  ],
  esportsx: [
    {
      title: 'What makes an esports match unforgettable to watch live?',
      body: 'From reverse sweeps and overtime clutches to off-meta comfort picks, competitive tournaments bring out the best crowd energy. Which format or tactical play style keeps you locked into live streams?',
      category: 'Esports',
      gameSlug: 'valorant',
      gameName: 'VALORANT',
    },
  ],
  techgamer: [
    {
      title: '144Hz+ smooth frame pacing vs. maxed-out visuals — where do you draw the line?',
      body: 'Tuning PC graphics or console performance modes always comes down to trade-offs between input responsiveness and visual fidelity. Which settings do you turn down first for locked FPS?',
      category: 'PC Gaming',
      gameSlug: '',
      gameName: '',
    },
  ],
  mobilearena: [
    {
      title: '2-finger thumbs vs. 4-finger claw + gyro: what control layout works best for you?',
      body: 'Mobile shooters and battle royales reward fast peeks, clean recoil control, and comfortable ergonomics. How did you tune your HUD and sensitivity for PUBG Mobile, Free Fire, or COD Mobile?',
      category: 'Mobile Gaming',
      gameSlug: 'pubg-mobile',
      gameName: 'PUBG Mobile',
    },
  ],
  pixelrift: [
    {
      title: 'Ranked solo queue vs. coordinated 5-stack: how do you climb consistently?',
      body: 'Whether you play tactical shooters or hero-based arenas, crosshair discipline and team comms change everything. What habits helped your ranked win rate improve the most?',
      category: 'PC Gaming',
      gameSlug: 'counter-strike-2',
      gameName: 'Counter-Strike 2',
    },
  ],
  nexusstrike: [
    {
      title: 'Which international esports LAN format produces the best bracket storylines?',
      body: 'Swiss stages, double-elimination brackets, and Best-of-5 grand finals all test teams differently. Which tournament structure brings out the highest-level series?',
      category: 'Esports',
      gameSlug: 'league-of-legends',
      gameName: 'League of Legends',
    },
  ],
  techvortex: [
    {
      title: 'Upscaling quality modes vs. native resolution: what looks cleanest on your display?',
      body: 'Modern DLSS, FSR, and console upscalers have come a long way for high-refresh monitors and TVs. Do you prefer quality presets at higher refresh rates or native rendering?',
      category: 'PC Gaming',
      gameSlug: '',
      gameName: '',
    },
  ],
  mobileninja: [
    {
      title: 'Best quick-match mobile games when you only have 15 minutes to spare?',
      body: 'Not every session needs a marathon grind. Between mobile MOBAs, Brawl Stars, and fast battle royale drops, which game gives you the most fun per short session?',
      category: 'Mobile Gaming',
      gameSlug: 'call-of-duty-mobile',
      gameName: 'Call of Duty Mobile',
    },
  ],
  questhunter: [
    {
      title: 'What makes an open-world RPG side quest feel more memorable than the main story?',
      body: 'Great RPGs reward curiosity with unexpected characters, hidden areas, and meaningful choices. Which questline or world detail stuck with you long after rolling credits?',
      category: 'General Gaming',
      gameSlug: 'elden-ring',
      gameName: 'Elden Ring',
    },
  ],
  driftzone: [
    {
      title: 'Controller assists vs. full sim wheel setups — what makes racing games click for you?',
      body: 'Tire grip, braking modulation, and clean overtakes feel completely different depending on your setup. Which track or racing class delivers your favorite close battles?',
      category: 'General Gaming',
      gameSlug: 'rocket-league',
      gameName: 'Rocket League',
    },
  ],
  indiescope: [
    {
      title: 'Which indie game hooked you with one clever mechanic you wish bigger studios tried?',
      body: 'Smaller teams often take bold risks with roguelike loops, deckbuilding, or minimalist co-op design. Which indie title surprised you the most recently?',
      category: 'Gaming News',
      gameSlug: 'terraria',
      gameName: 'Terraria',
    },
  ],
  retrobyte: [
    {
      title: 'Faithful visual remaster or modern gameplay remake — how should classics return?',
      body: 'Revisiting beloved games raises a classic debate: preserve the original feel and quirks, or rebuild systems for modern controls? Which remaster nailed the balance?',
      category: 'General Gaming',
      gameSlug: '',
      gameName: '',
    },
  ],
  strategycore: [
    {
      title: 'Early wipe survival priorities: rush base defenses or explore high-tier loot first?',
      body: 'Whether starting a fresh Rust wipe, Minecraft world, or co-op survival server, the first two hours set the pace. What is your go-to opening blueprint?',
      category: 'Game Help & Guides',
      gameSlug: 'minecraft',
      gameName: 'Minecraft',
    },
  ],
  consolesphere: [
    {
      title: '60 FPS Performance mode or 4K Fidelity mode on console — which do you default to?',
      body: 'Across PlayStation 5, Xbox Series X|S, and handheld consoles, frame rate vs. visual settings spark lively preferences. Which mode feels best on your living room or desk setup?',
      category: 'PlayStation',
      gameSlug: '',
      gameName: '',
    },
  ],
  battleforge: [
    {
      title: 'Co-op squad night vs. solo story immersion — what are you playing this week?',
      body: 'Every player balances high-energy squad matches and solo progression differently. Which action or multiplayer title is dominating your rotation right now?',
      category: 'General Gaming',
      gameSlug: 'fortnite',
      gameName: 'Fortnite',
    },
  ],
};

/**
 * Synchronized 40-game StreamWorld catalog (`src/data/demoCatalog.ts`) for topic matching.
 */
var BOT_GAME_CATALOG = [
  { slug: 'gta-6', name: 'Grand Theft Auto VI', terms: ['gta 6', 'gta vi', 'grand theft auto vi', 'grand theft auto 6'] },
  { slug: 'gta-5', name: 'Grand Theft Auto V', terms: ['gta 5', 'gta v', 'grand theft auto v', 'gta online'] },
  { slug: 'minecraft', name: 'Minecraft', terms: ['minecraft'] },
  { slug: 'roblox', name: 'Roblox', terms: ['roblox'] },
  { slug: 'fortnite', name: 'Fortnite', terms: ['fortnite'] },
  { slug: 'pubg-battlegrounds', name: 'PUBG Battlegrounds', terms: ['pubg battlegrounds', 'pubg pc', 'playerunknown'] },
  { slug: 'pubg-mobile', name: 'PUBG Mobile', terms: ['pubg mobile', 'pubgm', 'bgmi', 'battlegrounds mobile india'] },
  { slug: 'free-fire', name: 'Free Fire', terms: ['free fire', 'garena free fire', 'ffws'] },
  { slug: 'call-of-duty-warzone', name: 'Call of Duty Warzone', terms: ['warzone', 'call of duty warzone', 'cod warzone'] },
  { slug: 'call-of-duty-mobile', name: 'Call of Duty Mobile', terms: ['call of duty mobile', 'cod mobile', 'codm'] },
  { slug: 'counter-strike-2', name: 'Counter-Strike 2', terms: ['counter-strike 2', 'counter strike 2', 'cs2'] },
  { slug: 'valorant', name: 'VALORANT', terms: ['valorant', 'vct americas', 'vct emea', 'vct pacific', 'vct china', 'vct masters', 'valorant champions'] },
  { slug: 'league-of-legends', name: 'League of Legends', terms: ['league of legends', 'lol esports', 'lck', 'lec', 'lcs'] },
  { slug: 'dota-2', name: 'Dota 2', terms: ['dota 2'] },
  { slug: 'mobile-legends-bang-bang', name: 'Mobile Legends: Bang Bang', terms: ['mobile legends', 'mlbb'] },
  { slug: 'honor-of-kings', name: 'Honor of Kings', terms: ['honor of kings'] },
  { slug: 'apex-legends', name: 'Apex Legends', terms: ['apex legends', 'apex legends global series', 'algs split', 'algs championship', 'algs playoffs', 'algs lan', 'algs open'] },
  { slug: 'overwatch-2', name: 'Overwatch 2', terms: ['overwatch 2', 'overwatch champions series', 'owcs'] },
  { slug: 'rainbow-six-siege', name: 'Rainbow Six Siege', terms: ['rainbow six siege', 'r6 siege'] },
  { slug: 'rocket-league', name: 'Rocket League', terms: ['rocket league', 'rlcs'] },
  { slug: 'ea-sports-fc-26', name: 'EA Sports FC 26', terms: ['ea sports fc 26', 'ea fc 26', 'fc 26'] },
  { slug: 'efootball', name: 'eFootball', terms: ['efootball'] },
  { slug: 'genshin-impact', name: 'Genshin Impact', terms: ['genshin impact'] },
  { slug: 'honkai-star-rail', name: 'Honkai: Star Rail', terms: ['honkai: star rail', 'honkai star rail'] },
  { slug: 'wuthering-waves', name: 'Wuthering Waves', terms: ['wuthering waves'] },
  { slug: 'world-of-warcraft', name: 'World of Warcraft', terms: ['world of warcraft'] },
  { slug: 'final-fantasy-xiv', name: 'Final Fantasy XIV', terms: ['final fantasy xiv', 'ffxiv'] },
  { slug: 'rust', name: 'Rust', terms: ['facepunch', 'rust wipe', 'rust survival'] },
  { slug: 'ark-survival-ascended', name: 'ARK: Survival Ascended', terms: ['ark: survival ascended', 'ark survival ascended'] },
  { slug: 'palworld', name: 'Palworld', terms: ['palworld'] },
  { slug: 'marvel-rivals', name: 'Marvel Rivals', terms: ['marvel rivals'] },
  { slug: 'dead-by-daylight', name: 'Dead by Daylight', terms: ['dead by daylight'] },
  { slug: 'brawl-stars', name: 'Brawl Stars', terms: ['brawl stars'] },
  { slug: 'clash-royale', name: 'Clash Royale', terms: ['clash royale'] },
  { slug: 'clash-of-clans', name: 'Clash of Clans', terms: ['clash of clans'] },
  { slug: 'stumble-guys', name: 'Stumble Guys', terms: ['stumble guys'] },
  { slug: 'among-us', name: 'Among Us', terms: ['among us'] },
  { slug: 'terraria', name: 'Terraria', terms: ['terraria'] },
  { slug: 'elden-ring', name: 'Elden Ring', terms: ['elden ring'] },
  { slug: 'red-dead-redemption-2', name: 'Red Dead Redemption 2', terms: ['red dead redemption 2', 'rdr2'] },
];

/**
 * Recognized popular video game titles outside the 40-game catalog for strict relevance
 * and near-duplicate event clustering (e.g. multiple outlets reporting the same Warframe update).
 */
var RECOGNIZED_VIDEO_GAMES = [
  'ananta',
  'warframe',
  'helldivers 2',
  'helldivers',
  'cyberpunk 2077',
  'baldur\'s gate 3',
  'baldurs gate 3',
  'path of exile 2',
  'path of exile',
  'diablo iv',
  'diablo 4',
  'monster hunter wilds',
  'monster hunter',
  'destiny 2',
  'doom: the dark ages',
  'resident evil',
  'silent hill',
  'hollow knight',
  'silksong',
  'hades ii',
  'hades 2',
  'stalker 2',
  'the witcher 4',
  'witcher 3',
  'starfield',
  'halo infinite',
  'god of war',
  'ghost of yotei',
  'assassin\'s creed',
  'assassins creed',
  'dragon age',
  'street fighter 6',
  'tekken 8',
  'mortal kombat 1',
  'fatal fury: city of the wolves',
  'super smash bros',
  'mario kart world',
  'mario kart',
  'legend of zelda',
  'metroid prime 4',
  'donkey kong bananza',
  'splatoon 3',
  'pokemon tcg pocket',
  'pokemon legends z-a',
  'pokemon go',
  'zenless zone zero',
  'wild rift',
  'arena of valor',
  'marvel snap',
  'squad busters',
  'diablo immortal',
  'escape from tarkov',
  'delta force',
  'fragpunk',
  'strinova',
  'the finals',
  'deadlock',
  'smite 2',
  'no man\'s sky',
  'borderlands 4',
  'dying light',
  'death stranding 2',
  'metal gear solid',
  'dune awakening',
  'arc raiders',
  'sea of thieves',
  'phasmophobia',
  'balatro',
  'slay the spire',
  'kingdom come deliverance',
  'clair obscur: expedition 33',
  'clair obscur',
  'split fiction',
  'blue prince',
  'inzoi',
  'elden ring nightreign',
  'oblivion remastered',
  'wuchang: fallen feathers',
  'infinity nikki',
  'solo leveling: arise',
  'naraka: bladepoint',
  'call of duty black ops',
  'battlefield',
  'ea sports fc',
  'football manager',
  'subnautica 2',
  'alan wake 2',
  'black myth wukong',
  'stardew valley',
  'civilization vii',
  'civilization 7',
  'teamfight tactics',
  'forza horizon',
  'gran turismo 7',
];

/**
 * Official publishers/studios & reputable gaming/esports/hardware/mobile publications.
 */
var OFFICIAL_GAMING_SOURCES = [
  'playstation.blog',
  'playstation blog',
  'xbox wire',
  'news.xbox.com',
  'steampowered',
  'steam news',
  'steam',
  'nintendo',
  'riot games',
  'lolesports',
  'playvalorant',
  'valve',
  'mojang',
  'minecraft.net',
  'epic games',
  'fortnite.com',
  'krafton',
  'blizzard',
  'rockstar games',
  'digital extremes',
  'warframe.com',
  'fromsoftware',
  'capcom',
  'square enix',
  'bandai namco',
  'sega',
  'hoyoverse',
  'kuro games',
  'supercell',
  'bungie',
  'cd projekt',
  'larian studios',
  'nvidia',
  'amd',
];

var REPUTABLE_SOURCE_TIER1 = [
  'pc gamer',
  'pcgamer',
  'ign',
  'eurogamer',
  'gamespot',
  'vgc',
  'video games chronicle',
  'videogameschronicle',
  'gematsu',
  'polygon',
  'kotaku',
  'rock paper shotgun',
  'gamesindustry.biz',
  'gamesindustry',
  'pcgamesn',
  'digital foundry',
  'nintendo life',
  'hltv',
  'vlr.gg',
  'vlr',
  'liquipedia',
  'dot esports',
  'dotesports',
  'esports insider',
  'esportsinsider',
  'tom\'s hardware',
  'toms hardware',
  'videocardz',
  'techpowerup',
  'pocket gamer',
  'pocketgamer',
  'pocket tactics',
].concat(OFFICIAL_GAMING_SOURCES);

var REPUTABLE_SOURCE_TIER2 = [
  'gamesradar',
  'gamesradar+',
  'dexerto',
  'destructoid',
  'nintendo life',
  'push square',
  'pure xbox',
  'thegamer',
  'the gamer',
  'dualshockers',
  'shacknews',
  'game informer',
  'dsogaming',
  'gamingonphone',
  'droid gamers',
  'toucharcade',
  'mobilegamer.biz',
  'esports.net',
  'sheep esports',
  'escharts',
  'esports charts',
  'gosugamers',
  'one esports',
  'afk gaming',
  'bo3.gg',
  'ggrecon',
  'esports advocate',
  'kitguru',
  'guru3d',
  'notebookcheck',
  'wccftech',
  'windows central',
  'insider gaming',
  'mp1st',
  'automaton',
  'noisy pixel',
  'rpg site',
  'siliconera',
  'the verge',
  'ars technica',
  'engadget',
  'techradar',
];

var NON_GAMING_SOURCE_BLOCKLIST = [
  'traders union',
  'tradingview',
  'seeking alpha',
  'investing.com',
  'motley fool',
  'benzinga',
  'tipranks',
  'zacks',
  'simply wall st',
  'fxstreet',
  'dailyforex',
  'coindesk',
  'cointelegraph',
  'cbs philadelphia',
  'nbc philadelphia',
  'fox 29',
  'patch.com',
];

/**
 * Hard non-gaming domain exclusions evaluated with phrase boundaries.
 */
var HARD_EXCLUSION_RULES = [
  {
    reason: 'spam_gambling_or_adult',
    terms: [
      'casino',
      'sportsbook',
      'slot machine',
      'online slots',
      'crypto presale',
      'airdrop',
      'betting odds',
      'onlyfans',
      'porn',
      'gambling',
      'loan',
      'mortgage',
      'sweepstakes',
      'forex trading',
      'binary options',
    ],
  },
  {
    reason: 'shopping_deals_or_coupons',
    terms: [
      'promo code',
      'coupon code',
      'discount code',
      'flash sale',
      'amazon deal',
      'best buy deal',
      'walmart deal',
      'target deal',
      'black friday deal',
      'cyber monday deal',
      'lowest price ever',
      'price drop deal',
      'gift guide',
    ],
  },
  {
    reason: 'railway_or_transit',
    terms: [
      'railway',
      'railways',
      'train station',
      'passenger train',
      'freight train',
      'locomotive',
      'rail line',
      'rail corridor',
      'vande bharat',
      'indian railways',
      'northeast frontier railway',
      'assam railway',
      'tripura railway',
      'metro rail',
      'bullet train',
      'railway station',
    ],
  },
  {
    reason: 'nursing_or_healthcare',
    terms: [
      'nursing',
      'nursing home',
      'nursing care',
      'nurse',
      'elder care',
      'eldercare',
      'aged care',
      'hospital',
      'patient care',
      'medical center',
      'healthcare',
      'rehabilitation center',
      'therapy clinic',
      'assisted living',
      'dementia care',
      'senior care',
    ],
  },
  {
    reason: 'finance_or_markets',
    terms: [
      'quarterly earnings',
      'earnings call',
      'stock price',
      'share price',
      'shares surge',
      'shares fall',
      'stock market',
      'stock forecast',
      'stock analysis',
      'technical analysis',
      'price prediction',
      'moving average',
      'market analysis',
      'nasdaq',
      'nyse',
      'wall street',
      'market cap',
      'dividend',
      'hedge fund',
      'venture capital',
      'federal reserve',
      'interest rate',
      'inflation',
      'fiscal quarter',
      'q1 earnings',
      'q2 earnings',
      'q3 earnings',
      'q4 earnings',
      'analyst rating',
      'price target',
      'mutual fund',
      'banking',
      'banking app',
      'fintech',
      'credit card',
      'cryptocurrency',
      'bitcoin',
      'ethereum',
      'insurance',
      'bullish',
      'bearish',
      'securities',
      'shareholder',
      'shares of',
      'stock ticker',
      'etf',
      'etfs',
      'traders union',
    ],
  },
  {
    reason: 'local_crime_or_police',
    terms: [
      'police department',
      'police arrested',
      'suspect arrested',
      'man arrested',
      'woman arrested',
      'teen arrested',
      'carjacking',
      'armed robbery',
      'homicide',
      'mugshot',
      'county jail',
      'state trooper',
      'district attorney',
      'felony charges',
      'indicted on',
      'sentenced to',
      'crime spree',
      '911 call',
      'shooting suspect',
      'fatal shooting',
    ],
  },
  {
    reason: 'local_news_or_human_interest',
    terms: [
      'temple owls',
      'high school students',
      'middle school',
      'elementary school',
      'school district',
      'city council',
      'local residents',
      'community center',
      'charity fundraiser',
      'obituary',
      'traffic alert',
      'weather forecast',
      'college basketball',
      'college football',
      'march madness',
      'ncaa tournament',
      'nfl draft',
      'nba playoffs',
      'premier league',
      'champions league',
    ],
  },
  {
    reason: 'politics_or_government',
    terms: [
      'parliament',
      'senate',
      'congress',
      'prime minister',
      'chief minister',
      'white house',
      'minister of',
      'political party',
      'election campaign',
      'ballot',
      'geopolitics',
      'foreign policy',
      'tariff',
    ],
  },
  {
    reason: 'ai_datacenter_or_enterprise',
    terms: [
      'data center',
      'datacenter',
      'hyperscaler',
      'hyperscale',
      'ai cluster',
      'ai server',
      'enterprise ai',
      'llm training',
      'inference server',
      'inference cluster',
      'rack-scale',
      'rack scale',
      'neocloud',
      'sovereign ai',
      'cloud capex',
      'nvidia h100',
      'nvidia h200',
      'nvidia b200',
      'gb200',
      'blackwell ultra',
      'ai factory',
      'ai infrastructure',
      'supercomputer',
      'server rack',
      'xeon',
      'epyc',
      'enterprise software',
      'kubernetes',
      'ransomware',
      'data breach',
    ],
  },
  {
    reason: 'unrelated_hardware_or_diy',
    terms: [
      'raspberry pi',
      '3d printer',
      '3d printing',
      'iphone repair',
      'macbook repair',
      'screen replacement',
      'battery replacement',
      'smartwatch',
      'fitness tracker',
      'robot vacuum',
      'thermostat',
      'dashcam',
      'ink cartridge',
      'electric vehicle',
      'ev charging',
      'home server',
      'homelab',
      'synology',
      'arduino',
      'wi-fi 7 router',
      'mesh router',
    ],
  },
  {
    reason: 'techgamer_repair_or_diy',
    terms: [
      'gpu repair',
      'card repair',
      'rtx repair',
      'console repair',
      'pcb repair',
      'trace repair',
      'hardware repair',
      'repair shop',
      'nwrepair',
      'northridgefix',
      'soldering',
      'micro-soldering',
      'microsoldering',
      'desolder',
      'desoldering',
      'reball',
      'reballing',
      'vram mod',
      'vram swap',
      'vram upgrade',
      'memory mod',
      'shunt mod',
      'pcb swap',
      'donor board',
      'donor pcb',
      'dead rtx',
      'dead gpu',
      'broken rtx',
      'broken gpu',
      'frankencard',
      'melted connector',
      'burned connector',
      'diy gpu',
    ],
  },
  {
    reason: 'daily_puzzle_or_lottery',
    terms: [
      'wordle',
      'nyt connections',
      'strands hint',
      'quordle',
      'crossword',
      'sudoku',
      'powerball',
      'mega millions',
      'lottery',
    ],
  },
];

/**
 * GamePulse core industry/release/update/development verbs and platform signals.
 */
var GAMEPULSE_INDUSTRY_SIGNALS = [
  'patch',
  'patch notes',
  'hotfix',
  'update',
  'title update',
  'balance patch',
  'dlc',
  'expansion',
  'expansion pack',
  'release',
  'release date',
  'launches',
  'launch trailer',
  'gameplay trailer',
  'reveal trailer',
  'trailer',
  'announced',
  'announces',
  'reveals',
  'revealed',
  'beta',
  'open beta',
  'closed beta',
  'playtest',
  'early access',
  'roadmap',
  'season',
  'battle pass',
  'season pass',
  'delayed',
  'delay',
  'studio',
  'developer',
  'publisher',
  'director',
  'showcase',
  'state of play',
  'nintendo direct',
  'xbox showcase',
  'summer game fest',
  'the game awards',
  'steam',
  'game pass',
  'xbox game pass',
  'ps plus',
  'playstation plus',
  'remake',
  'remaster',
  'mod',
  'modding',
  'player count',
  'concurrent players',
  'sales milestone',
  'sequel',
  'crossover',
  'collab',
  'review',
  'preview',
  'hands-on',
  'crossplay',
  'cross-play',
];

var GAMEPULSE_INCIDENTAL_NON_NEWS_TERMS = [
  'cast in',
  'featured in',
  'cameo in',
  'in real life',
  'wedding cake',
  'birthday cake',
  'halloween costume',
  'gender reveal',
  'tiktok trend',
  'tattoo',
];

var GENERAL_GAMING_SIGNALS = [
  'video game',
  'video games',
  'pc game',
  'pc games',
  'pc gaming',
  'patch notes',
  'balance patch',
  'hotfix',
  'game update',
  'title update',
  'expansion pack',
  'season pass',
  'battle pass',
  'xbox game pass',
  'game pass',
  'playstation plus',
  'ps plus',
  'early access',
  'open beta',
  'closed beta',
  'playtest',
  'gameplay trailer',
  'reveal trailer',
  'launch trailer',
  'release date',
  'crossplay',
  'cross-play',
  'mmorpg',
  'roguelike',
  'soulslike',
  'battle royale',
  'extraction shooter',
  'indie game',
  'steam deck',
  'steam workshop',
  'steam next fest',
  'playstation 5',
  'ps5',
  'ps5 pro',
  'xbox series x',
  'xbox series s',
  'nintendo switch',
  'switch 2',
  'esports',
  'dlc',
];

var ESPORTS_SIGNALS = [
  'esports',
  'esports tournament',
  'esports team',
  'esports roster',
  'pro player',
  'vct americas',
  'vct emea',
  'vct pacific',
  'vct china',
  'vct masters',
  'valorant champions',
  'cs2 major',
  'pgl major',
  'blast premier',
  'iem katowice',
  'iem cologne',
  'iem dallas',
  'esl pro league',
  'esl one',
  'lck',
  'lec',
  'lcs',
  'lpl',
  'the international',
  'riyadh masters',
  'apex legends global series',
  'algs split',
  'algs championship',
  'algs playoffs',
  'algs lan',
  'algs open',
  'rlcs',
  'owcs',
  'fncs',
  'esports world cup',
  'pmgc',
  'pmpl',
  'pmwc',
  'mpl',
  'ffws',
  'capcom cup',
  'tekken world tour',
  'dreamhack',
  'grand finals',
  'lower bracket',
  'upper bracket',
  'lan tournament',
  'world championship',
];

var ESPORTS_CONTEXT_NOUNS = [
  'tournament',
  'roster',
  'playoffs',
  'bracket',
  'qualifier',
  'qualifiers',
  'semifinal',
  'semifinals',
  'grand final',
  'grand finals',
  'championship',
  'lan',
  'scrim',
  'scrims',
  'prize pool',
  'coach',
  'benched',
  'signed',
  'transfer',
  'org',
  'mvp',
  'eliminated',
  'standings',
  'group stage',
  'seed',
  'sweep',
  'reverse sweep',
];

var TECHGAMER_GPU_TERMS = [
  'gaming gpu',
  'graphics card',
  'geforce rtx',
  'rtx 30',
  'rtx 40',
  'rtx 50',
  'radeon rx',
  'rx 7',
  'rx 8',
  'rx 9',
  'intel arc',
  'battlemage',
  'vram',
];

var TECHGAMER_GPU_GAMING_QUALIFIERS = [
  'benchmark',
  'benchmarks',
  'fps',
  'frame rate',
  'frame generation',
  'multi frame generation',
  'dlss',
  'fsr',
  'xess',
  'ray tracing',
  'path tracing',
  'frame pacing',
  'shader compilation',
  'digital foundry',
  'review',
  'tested',
  'testing',
  'launch',
  'launches',
  'announced',
  'release',
  'specs',
  'msrp',
  'price',
  'driver',
  'drivers',
  'game ready',
  'adrenalin',
  'gaming performance',
  'pc gaming',
  'pc port',
  '1440p',
  '4k',
  '1080p',
  'architecture',
  'gaming',
];

var TECHGAMER_NON_GPU_HARD_SIGNALS = [
  'dlss',
  'fsr',
  'xess',
  'frame generation',
  'multi frame generation',
  'ray tracing',
  'path tracing',
  'frame pacing',
  'shader compilation',
  'digital foundry',
  'pc port',
  'system requirements',
  'pc specs',
  'steam deck',
  'rog ally',
  'legion go',
  'msi claw',
  'gaming handheld',
  'handheld gaming',
  'gaming monitor',
  'qd-oled',
  'woled',
  'g-sync',
  'freesync',
  'gaming mouse',
  'gaming keyboard',
  'gaming headset',
  'gaming laptop',
  'gaming pc',
  'dualsense',
  'psvr2',
  '9800x3d',
  'x3d',
];

var TECHGAMER_HARD_SIGNALS = TECHGAMER_GPU_TERMS.concat(TECHGAMER_NON_GPU_HARD_SIGNALS);

var TECHGAMER_PERF_WITH_GAME_SIGNALS = [
  'benchmark',
  'frame rate',
  'fps',
  'stutter',
  'optimization',
];

var TECHGAMER_CONSOLE_TERMS = [
  'ps5',
  'ps5 pro',
  'playstation 5',
  'xbox series x',
  'xbox series s',
  'nintendo switch',
  'switch 2',
];

var TECHGAMER_CONSOLE_SPEC_QUALIFIERS = [
  'performance',
  'specs',
  'hardware',
  'resolution',
  'upscaling',
  'pssr',
  'dlss',
  'fps',
  'frame rate',
  'refresh rate',
  'hz',
  'vrr',
  'controller',
  'joy-con',
  'storage',
  'microsd',
  'ssd',
  'teardown',
  'firmware',
  'optimization',
  'stutter',
  'tegra',
  'battery life',
  'oled',
  'pre-order',
  'price',
  'console sales',
];

var MOBILE_EXCLUSIVE_SIGNALS = [
  'pubg mobile',
  'pubgm',
  'bgmi',
  'battlegrounds mobile india',
  'free fire',
  'garena free fire',
  'call of duty mobile',
  'cod mobile',
  'codm',
  'mobile legends',
  'mlbb',
  'honor of kings',
  'brawl stars',
  'clash royale',
  'clash of clans',
  'wild rift',
  'arena of valor',
  'pokemon tcg pocket',
  'pokemon pocket',
  'pokemon go',
  'stumble guys',
  'valorant mobile',
  'apex legends mobile',
  'warzone mobile',
  'rainbow six mobile',
  'delta force mobile',
  'diablo immortal',
  'marvel snap',
  'squad busters',
  'ea sports fc mobile',
  'efootball mobile',
];

var MOBILE_GAMING_SIGNALS = MOBILE_EXCLUSIVE_SIGNALS.concat([
  'mobile game',
  'mobile games',
  'mobile gaming',
  'mobile esports',
  'ios game',
  'android game',
  'apple arcade',
  'google play pass',
  'mobile port',
  'mobile version',
]);

var MOBILE_CONTEXT_QUALIFIERS = [
  'mobile',
  'ios',
  'android',
  'app store',
  'google play',
  'apple arcade',
  'google play pass',
  'mobile game',
  'mobile gaming',
  'mobile esports',
  'mobile port',
  'mobile version',
];

var MOBILE_SPECIALIST_SOURCES = [
  'pocket gamer',
  'pocketgamer',
  'pocket tactics',
  'droid gamers',
  'gamingonphone',
  'toucharcade',
  'mobilegamer.biz',
];

var ESPORTS_SPECIALIST_SOURCES = [
  'hltv',
  'vlr.gg',
  'vlr',
  'liquipedia',
  'dot esports',
  'dotesports',
  'esports insider',
  'esportsinsider',
  'sheep esports',
  'escharts',
  'esports charts',
  'esports.net',
  'gosugamers',
  'one esports',
  'afk gaming',
  'bo3.gg',
  'ggrecon',
  'esports advocate',
];

var HARDWARE_KEYWORDS = TECHGAMER_HARD_SIGNALS;
var ESPORTS_KEYWORDS = ESPORTS_SIGNALS;
var MOBILE_KEYWORDS = MOBILE_GAMING_SIGNALS;

var DEDUP_STOPWORDS = {
  a: true, an: true, and: true, are: true, as: true, at: true, be: true, been: true, being: true,
  by: true, for: true, from: true, has: true, have: true, how: true, in: true, into: true,
  is: true, it: true, its: true, more: true, new: true, next: true, now: true, of: true, on: true,
  or: true, out: true, over: true, that: true, the: true, their: true, this: true, to: true,
  under: true, up: true, was: true, were: true, what: true, when: true, where: true, who: true,
  why: true, will: true, with: true, you: true, your: true, here: true, all: true, about: true,
  after: true, before: true, first: true, gets: true, getting: true, reveals: true, revealed: true,
  announces: true, announced: true, launches: true, launched: true, drops: true, coming: true,
  adds: true, added: true, update: true, news: true, report: true, says: true, confirms: true,
  confirmed: true, official: true, officially: true, players: true, game: true, games: true,
};

/**
 * Installs a single daily time-driven trigger (09:00 UTC) for `runDailyCommunityBots`.
 * NEVER modifies or deletes livestream automation triggers (`discoverGamingLivestreams`, `archiveEndedLivestreams`).
 */
function installDailyCommunityBotsTrigger() {
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'runDailyCommunityBots') {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }
  ScriptApp.newTrigger('runDailyCommunityBots')
    .timeBased()
    .everyDays(1)
    .atHour(9)
    .inTimezone('UTC')
    .create();

  Logger.log('Installed daily UTC 09:00 trigger for runDailyCommunityBots without affecting existing triggers.');
}

/**
 * Safe read-only test: verifies OAuth + reads `community_bot_config/settings`.
 */
function testBotConfigRead() {
  var projectId = getBotProjectId_();
  var cfg = fetchBotConfig_(projectId);
  Logger.log('Bot config check for project ' + projectId + ': ' + JSON.stringify(cfg));
  return cfg;
}

/**
 * Safe dry-run test: fetches RSS feeds, evaluates freshness/relevance/category/dedup/quality,
 * and logs BOTH accepted and rejected topics with clear reasons WITHOUT publishing anything.
 */
function testTopicFetchDryRun() {
  var projectId = getBotProjectId_();
  var nowIso = new Date().toISOString();
  var todayStr = nowIso.slice(0, 10);
  var cfg = fetchBotConfig_(projectId);
  var dedupIndex = loadExistingDedupIndex_(projectId, todayStr);
  var fetchResult = collectDailyRssTopics_(cfg, dedupIndex);
  var simulatedBudget = Math.min(BOT_MAX_POSTS_PER_DAY_CAP, cfg.dailyPostLimit);
  var simulatedPicks = pickTopicsForEnabledBots_(
    cfg,
    fetchResult.accepted,
    simulatedBudget,
    dedupIndex.recentUsage,
    todayStr
  );

  Logger.log('=== StreamWorld Community Bots Dry Run (NO WRITES) ===');
  Logger.log(
    'Summary: urlFetchCalls=' +
      fetchResult.urlFetchCalls +
      ', sourcesScanned=' +
      fetchResult.sourcesScanned +
      ', headlinesCollected=' +
      fetchResult.headlinesCollected +
      ', accepted=' +
      fetchResult.accepted.length +
      ', rejected=' +
      fetchResult.rejected.length +
      ', gamesDiscovered=' +
      fetchResult.discoveredGames.length +
      ', errors=' +
      fetchResult.errors.length +
      ', wouldPublishToday=' +
      simulatedPicks.length +
      ' (dailyLimit=' +
      simulatedBudget +
      ')'
  );

  if (fetchResult.discoveredGames.length > 0) {
    Logger.log('Discovered games (outside 40-game catalog): ' + JSON.stringify(fetchResult.discoveredGames));
  }
  if (Object.keys(fetchResult.platformCounts).length > 0) {
    Logger.log('Platform distribution: ' + JSON.stringify(fetchResult.platformCounts));
  }
  if (Object.keys(fetchResult.genreCounts).length > 0) {
    Logger.log('Genre distribution: ' + JSON.stringify(fetchResult.genreCounts));
  }
  if (Object.keys(fetchResult.rejectionBreakdown).length > 0) {
    Logger.log('Rejection breakdown: ' + JSON.stringify(fetchResult.rejectionBreakdown));
  }

  Logger.log('--- ACCEPTED TOPICS (' + fetchResult.accepted.length + ') ---');
  for (var i = 0; i < fetchResult.accepted.length; i++) {
    var acc = fetchResult.accepted[i];
    Logger.log(
      'ACCEPTED [' +
        acc.botId +
        '] [score=' +
        acc.qualityScore +
        '] [' +
        (acc.gameName || acc.category) +
        '] [' +
        (acc.primaryPlatform || 'PC') +
        ' | ' +
        (acc.genreTag || 'General') +
        ' | ' +
        (acc.trendLabel || 'recent_gaming_news') +
        (acc.corroborationCount > 1 ? ' x' + acc.corroborationCount : '') +
        '] ' +
        acc.title +
        ' | source=' +
        acc.sourceTitle +
        ' | pub=' +
        acc.publishedAtIso +
        ' | url=' +
        acc.sourceUrl
    );
  }

  Logger.log('--- WOULD PUBLISH TODAY (TOP ' + simulatedPicks.length + ') ---');
  for (var p = 0; p < simulatedPicks.length; p++) {
    var pick = simulatedPicks[p];
    Logger.log(
      'PUBLISH PICK #' +
        (p + 1) +
        ' [' +
        pick.botId +
        '] [score=' +
        pick.qualityScore +
        '] [' +
        (pick.gameName || 'General') +
        ' | ' +
        (pick.primaryPlatform || 'PC') +
        ' | ' +
        (pick.genreTag || 'General') +
        '] ' +
        pick.title +
        ' (' +
        pick.sourceTitle +
        ')'
    );
  }

  Logger.log('--- REJECTED TOPICS (' + fetchResult.rejected.length + ') ---');
  for (var r = 0; r < fetchResult.rejected.length; r++) {
    var rej = fetchResult.rejected[r];
    Logger.log(
      'REJECTED [' +
        rej.botId +
        '] [' +
        rej.status +
        ':' +
        (rej.rejectionReason || 'filtered') +
        '] ' +
        rej.title +
        ' | source=' +
        rej.sourceTitle +
        ' | pub=' +
        (rej.publishedAtIso || 'MISSING/INVALID')
    );
  }

  if (fetchResult.errors.length > 0) {
    Logger.log('--- FEED ERRORS (' + fetchResult.errors.length + ') ---');
    for (var e = 0; e < fetchResult.errors.length; e++) {
      Logger.log('ERROR: ' + fetchResult.errors[e]);
    }
  }

  return fetchResult;
}

/**
 * Main daily automated runner.
 * Reads admin controls from Firestore, enforces pause/limits, collects free gaming topics,
 * posts grounded threads, and adds bounded contextual bot replies (<= 3 per thread).
 */
function runDailyCommunityBots() {
  var projectId = getBotProjectId_();
  var now = new Date();
  var nowIso = now.toISOString();
  var todayStr = nowIso.slice(0, 10);

  var cfg = fetchBotConfig_(projectId);

  // Reset daily counters cleanly if it is a new UTC date
  if (cfg.lastRunDate !== todayStr) {
    cfg.topicsCollectedToday = 0;
    cfg.postsCreatedToday = 0;
    cfg.repliesCreatedToday = 0;
    cfg.urlFetchCallsToday = 0;
    cfg.lastRunDate = todayStr;
  }

  // Respect Super Admin master kill-switch & pause flag immediately
  if (!cfg.masterEnabled || cfg.paused) {
    var skipReason = !cfg.masterEnabled
      ? 'Master community bot switch is disabled.'
      : 'Community bots are paused by Super Admin.';
    updateBotConfigTelemetry_(projectId, {
      lastTopicFetchAt: nowIso,
      lastTopicFetchStatus: 'paused',
      lastRunDate: todayStr,
      topicsCollectedToday: cfg.topicsCollectedToday,
      postsCreatedToday: cfg.postsCreatedToday,
      repliesCreatedToday: cfg.repliesCreatedToday,
      urlFetchCallsToday: cfg.urlFetchCallsToday,
      lastErrorMessage: '',
      lastQuotaStatus: computeQuotaStatus_(cfg.urlFetchCallsToday),
    });
    logBotActivity_(projectId, todayStr, 'paused_skip', 'system', skipReason, '', '', 0, 'skipped', '');
    Logger.log('runDailyCommunityBots skipped: ' + skipReason);
    return;
  }

  var urlFetchCalls = cfg.urlFetchCallsToday;
  var postsCreated = 0;
  var repliesCreated = 0;
  var topicsCollected = 0;
  var errors = [];

  try {
    var dedupIndex = loadExistingDedupIndex_(projectId, todayStr);
    var rssResult = collectDailyRssTopics_(cfg, dedupIndex);
    urlFetchCalls += rssResult.urlFetchCalls;
    errors = errors.concat(rssResult.errors);

    topicsCollected = rssResult.accepted.length;

    var effectivePostLimit = Math.min(BOT_MAX_POSTS_PER_DAY_CAP, cfg.dailyPostLimit);
    var remainingPostBudget = Math.max(0, effectivePostLimit - cfg.postsCreatedToday);
    var selectedTopicsByBot = pickTopicsForEnabledBots_(
      cfg,
      rssResult.accepted,
      remainingPostBudget,
      dedupIndex.recentUsage,
      todayStr
    );

    // 1. Persist selected + top collected & rejected topic logs (bounded to 24 docs/run for Spark quota)
    var topicDocsToWrite = [];
    var writtenTopicIds = {};
    function appendTopicDocUnique_(docItem) {
      if (!docItem || !docItem.topicId || writtenTopicIds[docItem.topicId]) return;
      if (topicDocsToWrite.length >= 24) return;
      writtenTopicIds[docItem.topicId] = true;
      topicDocsToWrite.push(docItem);
    }
    for (var sp = 0; sp < selectedTopicsByBot.length; sp++) {
      appendTopicDocUnique_(selectedTopicsByBot[sp]);
    }
    for (var ac = 0; ac < Math.min(rssResult.accepted.length, 12); ac++) {
      appendTopicDocUnique_(rssResult.accepted[ac]);
    }
    for (var rj = 0; rj < Math.min(rssResult.rejected.length, 12); rj++) {
      appendTopicDocUnique_(rssResult.rejected[rj]);
    }

    // Evergreen General Discussion fallback ONLY if zero real RSS topics matched and 0 posts exist today
    if (
      selectedTopicsByBot.length === 0 &&
      cfg.postsCreatedToday === 0 &&
      remainingPostBudget > 0
    ) {
      var fallbackPick = buildEvergreenFallbackTopic_(
        cfg,
        todayStr,
        dedupIndex,
        dedupIndex.recentUsage
      );
      if (fallbackPick) {
        selectedTopicsByBot.push(fallbackPick);
        appendTopicDocUnique_(fallbackPick);
        topicsCollected += 1;
      }
    }

    // 2. Publish bot posts (max 1 post per active persona per daily run, strictly within dailyPostLimit)
    var postWrites = [];
    for (var p = 0; p < selectedTopicsByBot.length; p++) {
      var topic = selectedTopicsByBot[p];
      var persona = resolveEffectivePersona_(cfg, topic.botId);
      if (!persona) continue;

      var postId = generateBotPostId_(topic.topicId, todayStr);
      var postDoc = buildBotPostContent_(persona, topic);

      postWrites.push({
        update: {
          name: buildBotDocName_(projectId, POSTS_COLLECTION, postId),
          fields: {
            postId: botStrVal_(postId),
            authorUid: botStrVal_(persona.authorUid),
            authorUsername: botStrVal_(persona.username),
            authorDisplayName: botStrVal_(persona.displayName),
            authorAvatarUrl: botStrVal_(persona.avatarUrl || ''),
            isBot: { booleanValue: true },
            botId: botStrVal_(persona.botId),
            botLabel: botStrVal_(persona.label || 'Automated'),
            sourceType: botStrVal_('bot_automation'),
            topicId: botStrVal_(topic.topicId),
            sourceTitle: botStrVal_(topic.isEvergreen ? 'General Discussion prompt' : topic.sourceTitle),
            sourceUrl: botStrVal_(topic.isEvergreen ? '' : topic.sourceUrl),
            sourcePublishedAt: topic.isEvergreen || !topic.publishedAtIso
              ? { nullValue: null }
              : botTsVal_(topic.publishedAtIso),
            isEvergreenFallback: { booleanValue: Boolean(topic.isEvergreen) },
            botReplyCount: { integerValue: '0' },
            title: botStrVal_(postDoc.title),
            body: botStrVal_(postDoc.body),
            category: botStrVal_(postDoc.category),
            gameSlug: botStrVal_(topic.gameSlug || ''),
            gameName: botStrVal_(topic.gameName || ''),
            status: botStrVal_('published'),
            moderationReason: botStrVal_(''),
            moderatedBy: botStrVal_(''),
            moderatedAt: { nullValue: null },
            likeCount: { integerValue: '0' },
            commentCount: { integerValue: '0' },
            engagementScore: { integerValue: '0' },
            lastCommentSyncId: botStrVal_(''),
            createdAt: botTsVal_(nowIso),
            updatedAt: botTsVal_(nowIso),
            editedAt: { nullValue: null },
          },
        },
      });

      topic.status = 'used';
      topic.usedPostId = postId;
      postsCreated += 1;

      logBotActivity_(
        projectId,
        todayStr,
        'bot_post',
        persona.botId,
        'Published ' + (topic.isEvergreen ? 'General Discussion prompt' : 'RSS discussion') + ': "' + postDoc.title.slice(0, 90) + '"',
        postId,
        topic.topicId,
        0,
        'success',
        ''
      );
    }

    if (postWrites.length > 0) {
      commitBotWrites_(projectId, postWrites);
    }

    if (topicDocsToWrite.length > 0) {
      saveBotTopicDocs_(projectId, topicDocsToWrite, nowIso, todayStr);
    }

    // 3. Add contextual bot replies on recent discussions (hard cap 3 bot replies/thread)
    var remainingReplyBudget = Math.max(0, cfg.dailyReplyLimit - cfg.repliesCreatedToday);
    if (remainingReplyBudget > 0) {
      var replyResult = generateBoundedBotReplies_(
        projectId,
        cfg,
        remainingReplyBudget,
        todayStr,
        nowIso,
        dedupIndex.recentUsage
      );
      repliesCreated = replyResult.repliesCreated;
      errors = errors.concat(replyResult.errors);
    }

    var totalTopicsToday = cfg.topicsCollectedToday + topicsCollected;
    var totalPostsToday = cfg.postsCreatedToday + postsCreated;
    var totalRepliesToday = cfg.repliesCreatedToday + repliesCreated;
    var fetchStatus = errors.length > 0 ? (postsCreated > 0 || topicsCollected > 0 ? 'partial' : 'error') : 'success';
    var errorMsg = errors.length > 0 ? errors.slice(0, 3).join(' | ').slice(0, 350) : '';
    var hasSuccessfulCollection = rssResult.headlinesCollected > 0 && rssResult.errors.length < Math.max(1, rssResult.sourcesScanned);

    updateBotConfigTelemetry_(projectId, {
      lastTopicFetchAt: nowIso,
      lastTopicFetchStatus: fetchStatus,
      lastRunDate: todayStr,
      topicsCollectedToday: totalTopicsToday,
      postsCreatedToday: totalPostsToday,
      repliesCreatedToday: totalRepliesToday,
      urlFetchCallsToday: urlFetchCalls,
      lastErrorMessage: errorMsg,
      lastQuotaStatus: computeQuotaStatus_(urlFetchCalls),
      discoveryStats: {
        sourcesScanned: rssResult.sourcesScanned,
        sourcesErrored: rssResult.errors.length,
        headlinesCollected: rssResult.headlinesCollected,
        topicsAccepted: rssResult.accepted.length,
        topicsRejected: rssResult.rejected.length,
        gamesDiscoveredCount: rssResult.discoveredGames.length,
        discoveredGames: rssResult.discoveredGames,
        trendingTopics: rssResult.trendingTopics,
        platformCounts: rssResult.platformCounts,
        genreCounts: rssResult.genreCounts,
        lastSuccessfulCollectionAt: hasSuccessfulCollection ? nowIso : '',
        hasSuccessfulCollection: hasSuccessfulCollection,
        feedErrors: rssResult.errors,
      },
    });

    logBotActivity_(
      projectId,
      todayStr,
      'topic_fetch',
      'system',
      'Daily run finished: ' +
        rssResult.sourcesScanned +
        ' sources, ' +
        topicsCollected +
        ' accepted topics (' +
        rssResult.discoveredGames.length +
        ' discovered games), ' +
        postsCreated +
        ' bot posts, ' +
        repliesCreated +
        ' bot replies (' +
        rssResult.urlFetchCalls +
        ' RSS fetches).',
      '',
      '',
      rssResult.urlFetchCalls,
      errors.length > 0 ? 'error' : 'success',
      errorMsg
    );
  } catch (fatalErr) {
    var fatalMsg = String(fatalErr).slice(0, 350);
    updateBotConfigTelemetry_(projectId, {
      lastTopicFetchAt: nowIso,
      lastTopicFetchStatus: 'error',
      lastRunDate: todayStr,
      topicsCollectedToday: cfg.topicsCollectedToday + topicsCollected,
      postsCreatedToday: cfg.postsCreatedToday + postsCreated,
      repliesCreatedToday: cfg.repliesCreatedToday + repliesCreated,
      urlFetchCallsToday: urlFetchCalls,
      lastErrorMessage: fatalMsg,
      lastQuotaStatus: computeQuotaStatus_(urlFetchCalls),
    });
    logBotActivity_(projectId, todayStr, 'error', 'system', 'Daily community bot run failed.', '', '', 0, 'error', fatalMsg);
    throw fatalErr;
  }
}

function collectDailyRssTopics_(cfg, dedupIndex) {
  var validPool = [];
  var accepted = [];
  var rejected = [];
  var errors = [];
  var rejectionBreakdown = {};
  var urlFetchCalls = 0;
  var sourcesScanned = 0;
  var headlinesCollected = 0;
  var nowMs = new Date().getTime();

  function recordRejection_(candidate, status, reason) {
    candidate.status = status;
    candidate.rejectionReason = reason;
    rejected.push(candidate);
    var key = status + ':' + reason;
    rejectionBreakdown[key] = (rejectionBreakdown[key] || 0) + 1;
  }

  // Stage 1: Fetch all enabled domain feeds, run universal game discovery, date checks, exclusions & relevance
  for (var f = 0; f < BOT_RSS_FEEDS.length; f++) {
    var feed = BOT_RSS_FEEDS[f];
    if (!hasAnyEnabledPersonaForDomain_(cfg, feed.botId)) continue;
    sourcesScanned += 1;

    try {
      urlFetchCalls += 1;
      var resp = UrlFetchApp.fetch(feed.url, {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: {
          'User-Agent': 'StreamWorldCommunityBot/1.0 (+https://streamworld-700b6.web.app)',
        },
      });
      var code = resp.getResponseCode();
      if (code !== 200) {
        errors.push(feed.sourceTitle + ' HTTP ' + code);
        continue;
      }

      var entries = parseRssOrAtomItems_(resp.getContentText(), feed.sourceTitle);
      for (var i = 0; i < Math.min(entries.length, BOT_MAX_ENTRIES_PER_FEED); i++) {
        var entry = entries[i];
        if (!entry.title || !entry.link || !isSafeHttps_(entry.link)) continue;
        headlinesCollected += 1;

        var cleanHeadline = stripPublisherSuffix_(entry.title);
        var sourceTitle = entry.sourceTitle || feed.sourceTitle;
        var canonicalUrl = canonicalizeUrl_(entry.link);
        var topicId = computeTopicHash_(cleanHeadline, canonicalUrl);
        var normTitle = normalizeTitleForDedup_(cleanHeadline);
        var tokens = extractTitleTokens_(normTitle);
        var combinedText = cleanHeadline + ' ' + entry.summary;
        var subjectInfo = analyzeTopicSubject_(cleanHeadline, entry.summary);
        var matchedGame = subjectInfo.matchedGame;
        var entityKey = subjectInfo.entityKey;
        var platformInfo = classifyPlatforms_(cleanHeadline, entry.summary, sourceTitle, matchedGame, feed.defaultCategory);
        var genreTag = classifyGenre_(combinedText, matchedGame, feed.botId);

        var candidate = {
          topicId: topicId,
          title: cleanHeadline.slice(0, 160),
          summary: entry.summary.slice(0, 400),
          sourceTitle: sourceTitle,
          sourceUrl: entry.link.slice(0, 480),
          canonicalUrl: canonicalUrl,
          publishedAtIso: entry.publishedAtIso || '',
          publishedMs: entry.publishedMs || 0,
          category: feed.defaultCategory,
          botId: feed.botId,
          domainBotId: feed.botId,
          gameSlug: matchedGame ? matchedGame.slug : '',
          gameName: subjectInfo.discoveredGameName || (matchedGame ? matchedGame.name : ''),
          primaryPlatform: platformInfo.primaryPlatform,
          platforms: platformInfo.platforms,
          genreTag: genreTag,
          trendLabel: 'recent_gaming_news',
          corroborationCount: 1,
          isEvergreen: false,
          status: 'collected',
          rejectionReason: '',
          qualityScore: 0,
          usedPostId: '',
          _normTitle: normTitle,
          _tokens: tokens,
          _entityKey: entityKey,
          _isAggregator: Boolean(feed.isAggregator),
          _isDiscoveredOutsideCatalog: Boolean(subjectInfo.isDiscoveredOutsideCatalog),
          _subjectInfo: subjectInfo,
          _combinedText: combinedText,
        };

        // 1. Strict Date Validation (reject missing/invalid, >72h old, or future dates)
        var dateRejection = validateTopicDate_(entry.publishedMs, nowMs);
        if (dateRejection) {
          recordRejection_(candidate, 'rejected_stale', dateRejection);
          continue;
        }

        // 2. Hard Non-Gaming Exclusions (finance/tickers, local crime/news, railways, nursing, deals, DIY, spam)
        var exclusionReason = detectHardExclusionReason_(combinedText, sourceTitle);
        if (exclusionReason) {
          recordRejection_(candidate, 'rejected_irrelevant', exclusionReason);
          continue;
        }

        // 3. Reject Minecraft engineering/CPU experiments unless genuine community/Mojang angle
        if (isMinecraftEngineeringNonNews_(cleanHeadline, entry.summary)) {
          recordRejection_(candidate, 'rejected_irrelevant', 'minecraft_engineering_non_news');
          continue;
        }

        // 4. Reject GPU/hardware repair, rescue, soldering, and VRAM modification experiments
        if (isGpuRepairOrDiyExperiment_(cleanHeadline, entry.summary)) {
          recordRejection_(candidate, 'rejected_irrelevant', 'techgamer_repair_or_diy');
          continue;
        }

        // 5. Strict Subject, Gaming Relevance & Domain Validation
        var routing = validateAndRouteCandidate_(
          cfg,
          feed.botId,
          cleanHeadline,
          entry.summary,
          sourceTitle,
          subjectInfo,
          platformInfo,
          genreTag
        );
        if (!routing.ok) {
          recordRejection_(candidate, 'rejected_irrelevant', routing.reason);
          continue;
        }

        candidate.domainBotId = routing.botId;
        candidate.botId = selectPreviewPersonaForCandidate_(cfg, candidate);
        candidate.category = resolveCategoryForBot_(
          candidate.botId,
          feed.defaultCategory,
          matchedGame,
          combinedText
        );
        candidate.qualityScore = computeTopicQualityScore_(candidate, nowMs);

        // 6. Reject low-confidence weak aggregator items before they can crowd or dilute results
        if (candidate._isAggregator && candidate.qualityScore < BOT_MIN_PUBLISH_QUALITY_SCORE) {
          recordRejection_(candidate, 'rejected_irrelevant', 'weak_aggregator_low_quality');
          continue;
        }

        validPool.push(candidate);
      }
    } catch (err) {
      errors.push(feed.sourceTitle + ': ' + String(err).slice(0, 120));
    }
  }

  // Stage 2: Measure multi-source corroboration honestly across valid pool, update trend labels & scores
  annotateTrendCorroboration_(validPool, nowMs);

  // Stage 3: Rank highest-quality, corroborated & freshest topics first so reputable/corroborated outlets win dedup
  validPool.sort(function (a, b) {
    if (b.qualityScore !== a.qualityScore) {
      return b.qualityScore - a.qualityScore;
    }
    if (b.corroborationCount !== a.corroborationCount) {
      return b.corroborationCount - a.corroborationCount;
    }
    return (b.publishedMs || 0) - (a.publishedMs || 0);
  });

  // Stage 4: Global deduplication (against Firestore history + higher-ranked items in this run)
  var runSeenHashes = {};
  var runSeenCanonicalUrls = {};
  var existingEntries = dedupIndex.entries.slice();

  for (var v = 0; v < validPool.length; v++) {
    var cand = validPool[v];

    if (runSeenHashes[cand.topicId] || dedupIndex.topicIds[cand.topicId]) {
      recordRejection_(cand, 'rejected_duplicate', 'duplicate_topic_hash');
      continue;
    }
    if (
      runSeenCanonicalUrls[cand.canonicalUrl] ||
      dedupIndex.urls[cand.sourceUrl] ||
      dedupIndex.canonicalUrls[cand.canonicalUrl]
    ) {
      recordRejection_(cand, 'rejected_duplicate', 'duplicate_url');
      continue;
    }

    var nearDupReason = findDuplicateReason_(cand._normTitle, cand._tokens, cand._entityKey, existingEntries);
    if (nearDupReason) {
      recordRejection_(cand, 'rejected_duplicate', nearDupReason);
      continue;
    }

    runSeenHashes[cand.topicId] = true;
    runSeenCanonicalUrls[cand.canonicalUrl] = true;
    existingEntries.push({
      normTitle: cand._normTitle,
      tokens: cand._tokens,
      entityKey: cand._entityKey,
    });
    accepted.push(cand);
  }

  // Stage 5: Summarize global discovery telemetry across accepted topics
  var discoveredGames = [];
  var discoveredSeen = {};
  var platformCounts = {};
  var genreCounts = {};
  var trendingTopics = [];

  for (var a = 0; a < accepted.length; a++) {
    var item = accepted[a];
    if (item.gameName && item._isDiscoveredOutsideCatalog) {
      var gKey = item.gameName.toLowerCase();
      if (!discoveredSeen[gKey]) {
        discoveredSeen[gKey] = true;
        discoveredGames.push(item.gameName);
      }
    }
    for (var pl = 0; pl < item.platforms.length; pl++) {
      var pName = item.platforms[pl];
      platformCounts[pName] = (platformCounts[pName] || 0) + 1;
    }
    if (item.genreTag) {
      genreCounts[item.genreTag] = (genreCounts[item.genreTag] || 0) + 1;
    }
  }

  var sortedForTrends = accepted.slice().sort(function (x, y) {
    if (y.corroborationCount !== x.corroborationCount) {
      return y.corroborationCount - x.corroborationCount;
    }
    return y.qualityScore - x.qualityScore;
  });

  for (var tr = 0; tr < Math.min(sortedForTrends.length, 8); tr++) {
    var top = sortedForTrends[tr];
    trendingTopics.push({
      title: top.title,
      gameName: top.gameName || '',
      sourceTitle: top.sourceTitle || '',
      sourceCount: top.corroborationCount || 1,
      trendLabel: top.trendLabel || 'recent_gaming_news',
      platformTag: top.primaryPlatform || 'PC',
      genreTag: top.genreTag || 'Action & General',
    });
  }

  return {
    accepted: accepted,
    rejected: rejected,
    errors: errors,
    rejectionBreakdown: rejectionBreakdown,
    urlFetchCalls: urlFetchCalls,
    sourcesScanned: sourcesScanned,
    headlinesCollected: headlinesCollected,
    discoveredGames: discoveredGames.slice(0, 20),
    platformCounts: platformCounts,
    genreCounts: genreCounts,
    trendingTopics: trendingTopics,
  };
}

function parseRssOrAtomItems_(xmlText, defaultSourceTitle) {
  var items = [];
  if (!xmlText) return items;

  try {
    var doc = XmlService.parse(xmlText);
    var root = doc.getRootElement();
    var rootName = root.getName().toLowerCase();
    var dcNs = XmlService.getNamespace('http://purl.org/dc/elements/1.1/');

    if (rootName === 'rss') {
      var channel = root.getChild('channel');
      if (!channel) return items;
      var rssItems = channel.getChildren('item');
      for (var i = 0; i < rssItems.length; i++) {
        var el = rssItems[i];
        var title = cleanHtmlText_(getChildText_(el, 'title'));
        var link = getChildText_(el, 'link').trim();
        var desc = cleanHtmlText_(getChildText_(el, 'description'));
        var pubRaw = getChildText_(el, 'pubDate') || (dcNs ? getChildTextNs_(el, 'date', dcNs) : '');
        var sourceEl = el.getChild('source');
        var pubMs = pubRaw ? Date.parse(pubRaw) : 0;
        items.push({
          title: title,
          link: link,
          summary: desc,
          sourceTitle: sourceEl ? cleanHtmlText_(sourceEl.getText()) : defaultSourceTitle,
          publishedMs: isNaN(pubMs) ? 0 : pubMs,
          publishedAtIso: !isNaN(pubMs) && pubMs > 0 ? new Date(pubMs).toISOString() : '',
        });
      }
    } else if (rootName === 'feed') {
      var ns = root.getNamespace();
      var atomEntries = root.getChildren('entry', ns);
      for (var j = 0; j < atomEntries.length; j++) {
        var entry = atomEntries[j];
        var aTitle = cleanHtmlText_(getChildTextNs_(entry, 'title', ns));
        var linkEls = entry.getChildren('link', ns);
        var aLink = '';
        for (var l = 0; l < linkEls.length; l++) {
          var le = linkEls[l];
          var hrefAttr = le.getAttribute('href');
          if (!hrefAttr) continue;
          var relAttr = le.getAttribute('rel');
          var relVal = relAttr ? String(relAttr.getValue() || '').toLowerCase() : 'alternate';
          if (relVal === 'alternate' || !aLink) {
            aLink = hrefAttr.getValue().trim();
            if (relVal === 'alternate') break;
          }
        }
        var aSummary = cleanHtmlText_(
          getChildTextNs_(entry, 'summary', ns) || getChildTextNs_(entry, 'content', ns)
        );
        var aDateRaw =
          getChildTextNs_(entry, 'published', ns) ||
          getChildTextNs_(entry, 'updated', ns) ||
          (dcNs ? getChildTextNs_(entry, 'date', dcNs) : '');
        var aMs = aDateRaw ? Date.parse(aDateRaw) : 0;
        items.push({
          title: aTitle,
          link: aLink,
          summary: aSummary,
          sourceTitle: defaultSourceTitle,
          publishedMs: isNaN(aMs) ? 0 : aMs,
          publishedAtIso: !isNaN(aMs) && aMs > 0 ? new Date(aMs).toISOString() : '',
        });
      }
    }
  } catch (parseErr) {
    Logger.log('XML parse skipped for ' + defaultSourceTitle + ': ' + parseErr);
  }
  return items;
}

function hasAnyEnabledPersonaForDomain_(cfg, domainBotId) {
  for (var i = 0; i < BOT_PERSONA_IDS.length; i++) {
    var id = BOT_PERSONA_IDS[i];
    if (!cfg.bots[id]) continue;
    var p = BOT_PERSONAS[id];
    if (p && p.domain === domainBotId) return true;
  }
  return false;
}

function resolveEffectivePersona_(cfg, botId) {
  var base = BOT_PERSONAS[botId];
  if (!base) return null;
  var override = cfg && cfg.personaProfiles ? cfg.personaProfiles[botId] : null;
  if (!override) return base;
  return {
    botId: base.botId,
    authorUid: base.authorUid,
    username: base.username,
    displayName: override.displayName && override.displayName.length >= 2 ? override.displayName : base.displayName,
    label: base.label,
    primaryCategory: base.primaryCategory,
    accentHex: base.accentHex,
    domain: base.domain,
    avatarUrl: override.avatarUrl && isSafeHttps_(override.avatarUrl) ? override.avatarUrl : '',
  };
}

function getPersonaRelevanceScore_(botId, textLower, matchedGame, domainBotId, platformTag, genreTag) {
  var slug = matchedGame && matchedGame.slug ? matchedGame.slug : '';
  var plat = String(platformTag || '').toLowerCase();
  var genre = String(genreTag || '');

  if (botId === 'pixelrift') {
    if (
      slug === 'valorant' ||
      slug === 'counter-strike-2' ||
      slug === 'apex-legends' ||
      slug === 'call-of-duty-warzone' ||
      slug === 'overwatch-2' ||
      slug === 'rainbow-six-siege' ||
      slug === 'marvel-rivals'
    ) {
      return 64;
    }
    if (genre === 'FPS & Tactical Shooter') {
      return 60;
    }
    if (
      containsAnyPhrase_(textLower, [
        'fps',
        'tactical shooter',
        'shooter',
        'helldivers',
        'delta force',
        'the finals',
        'deadlock',
        'escape from tarkov',
        'battlefield',
        'call of duty',
        'gunplay',
        'ranked meta',
        'weapon balance',
      ])
    ) {
      return 56;
    }
    return domainBotId === 'esportsx' ? 14 : 0;
  }

  if (botId === 'nexusstrike') {
    if (
      containsAnyPhrase_(textLower, [
        'esports world cup',
        'vct',
        'cs2 major',
        'pgl major',
        'blast premier',
        'iem ',
        'rlcs',
        'owcs',
        'algs',
        'lck',
        'lec',
        'lcs',
        'lpl',
        'the international',
        'grand finals',
        'playoffs',
        'bracket',
        'lan tournament',
        'world championship',
      ])
    ) {
      return 64;
    }
    if (domainBotId === 'esportsx') return 40;
    if (genre === 'MOBA' || genre === 'Fighting') return 30;
    if (containsAnyPhrase_(textLower, ['esports', 'tournament', 'roster', 'pro player'])) return 36;
    return 0;
  }

  if (botId === 'esportsx') {
    if (domainBotId === 'esportsx') return 54;
    if (containsAnyPhrase_(textLower, ESPORTS_SIGNALS)) return 48;
    return 0;
  }

  if (botId === 'techvortex') {
    if (
      containsAnyPhrase_(textLower, [
        'dlss',
        'fsr',
        'xess',
        'frame generation',
        'multi frame generation',
        'ray tracing',
        'path tracing',
        'qd-oled',
        'woled',
        'oled',
        'gaming monitor',
        'digital foundry',
        'benchmark',
        'benchmarks',
        'pssr',
        'switch 2',
        'ps5 pro',
        'rog ally',
        'legion go',
        'msi claw',
        'teardown',
        'hardware specs',
      ])
    ) {
      return 64;
    }
    if (genre === 'Gaming Hardware' || domainBotId === 'techgamer') return 40;
    return 0;
  }

  if (botId === 'techgamer') {
    if (domainBotId === 'techgamer' || genre === 'Gaming Hardware') return 56;
    if (containsAnyPhrase_(textLower, TECHGAMER_HARD_SIGNALS)) return 48;
    return 0;
  }

  if (botId === 'mobileninja') {
    if (
      slug === 'genshin-impact' ||
      slug === 'honkai-star-rail' ||
      slug === 'wuthering-waves' ||
      slug === 'brawl-stars' ||
      slug === 'clash-royale' ||
      slug === 'clash-of-clans' ||
      slug === 'stumble-guys' ||
      containsAnyPhrase_(textLower, [
        'ios',
        'android',
        'apple arcade',
        'google play',
        'pokemon tcg pocket',
        'pokemon go',
        'zenless zone zero',
        'wild rift',
        'diablo immortal',
        'marvel snap',
        'squad busters',
        'mobile game',
        'mobile port',
      ])
    ) {
      return 62;
    }
    if (plat.indexOf('android') !== -1 || plat.indexOf('ios') !== -1 || plat.indexOf('mobile') !== -1) {
      return 48;
    }
    if (domainBotId === 'mobilearena') return 38;
    return 0;
  }

  if (botId === 'mobilearena') {
    if (
      slug === 'pubg-mobile' ||
      slug === 'free-fire' ||
      slug === 'call-of-duty-mobile' ||
      slug === 'mobile-legends-bang-bang' ||
      slug === 'honor-of-kings'
    ) {
      return 64;
    }
    if (domainBotId === 'mobilearena') return 48;
    if (plat.indexOf('android') !== -1 || plat.indexOf('ios') !== -1 || plat.indexOf('mobile') !== -1) return 44;
    if (containsAnyPhrase_(textLower, MOBILE_EXCLUSIVE_SIGNALS)) return 52;
    return 0;
  }

  if (botId === 'questhunter') {
    if (
      slug === 'elden-ring' ||
      slug === 'genshin-impact' ||
      slug === 'honkai-star-rail' ||
      slug === 'wuthering-waves' ||
      slug === 'world-of-warcraft' ||
      slug === 'final-fantasy-xiv' ||
      genre === 'RPG & MMORPG' ||
      containsAnyPhrase_(textLower, [
        'rpg',
        'jrpg',
        'action rpg',
        'open world',
        'baldur',
        'witcher',
        'cyberpunk 2077',
        'dragon age',
        'monster hunter',
        'kingdom come',
        'clair obscur',
        'zelda',
        'god of war',
        'ghost of yotei',
        'alan wake',
        'black myth wukong',
        'story expansion',
        'quest',
        'boss',
      ])
    ) {
      return 62;
    }
    return domainBotId === 'gamepulse' ? 14 : 0;
  }

  if (botId === 'driftzone') {
    if (
      slug === 'rocket-league' ||
      slug === 'ea-sports-fc-26' ||
      slug === 'efootball' ||
      genre === 'Racing & Simulation' ||
      genre === 'Sports' ||
      containsAnyPhrase_(textLower, [
        'racing',
        'sim racing',
        'motorsport',
        'forza',
        'gran turismo',
        'f1 2',
        'iracing',
        'assetto',
        'mario kart',
        'ea sports fc',
        'football manager',
        'drift',
        'rally',
        'simulator',
      ])
    ) {
      return 64;
    }
    return 0;
  }

  if (botId === 'indiescope') {
    if (
      slug === 'terraria' ||
      slug === 'among-us' ||
      genre === 'Indie' ||
      containsAnyPhrase_(textLower, [
        'indie',
        'indie game',
        'roguelike',
        'roguelite',
        'metroidvania',
        'hollow knight',
        'silksong',
        'hades',
        'stardew valley',
        'balatro',
        'slay the spire',
        'steam next fest',
        'solo developer',
        'small studio',
      ])
    ) {
      return 64;
    }
    return domainBotId === 'gamepulse' ? 12 : 0;
  }

  if (botId === 'retrobyte') {
    if (
      genre === 'Horror & Adventure' ||
      genre === 'Fighting' ||
      containsAnyPhrase_(textLower, [
        'remaster',
        'remastered',
        'remake',
        'retro',
        'classic',
        'anniversary edition',
        'collection',
        'pixel art',
        'silent hill',
        'resident evil',
        'metal gear solid',
        'doom',
        'super mario',
        'legacy',
      ])
    ) {
      return genre === 'Horror & Adventure' || genre === 'Fighting' ? 48 : 60;
    }
    return domainBotId === 'gamepulse' ? 10 : 0;
  }

  if (botId === 'strategycore') {
    if (
      slug === 'minecraft' ||
      slug === 'rust' ||
      slug === 'ark-survival-ascended' ||
      slug === 'palworld' ||
      genre === 'Strategy & RTS' ||
      genre === 'Survival & Sandbox' ||
      containsAnyPhrase_(textLower, [
        'strategy',
        'survival',
        'crafting',
        'base building',
        'civilization',
        'colony',
        'subnautica',
        'grand strategy',
        'tactics',
        '4x',
        'rts',
        'patch notes',
        'guide',
        'teamfight tactics',
      ])
    ) {
      return 60;
    }
    return domainBotId === 'gamepulse' ? 12 : 0;
  }

  if (botId === 'consolesphere') {
    if (
      plat.indexOf('playstation') !== -1 ||
      plat.indexOf('xbox') !== -1 ||
      plat.indexOf('nintendo') !== -1 ||
      containsAnyPhrase_(textLower, [
        'playstation',
        'ps5',
        'ps4',
        'state of play',
        'ps plus',
        'xbox',
        'game pass',
        'xbox showcase',
        'nintendo',
        'switch 2',
        'nintendo switch',
        'nintendo direct',
        'console',
        'dualsense',
      ])
    ) {
      return 60;
    }
    return domainBotId === 'gamepulse' ? 14 : 0;
  }

  if (botId === 'battleforge') {
    if (
      slug === 'fortnite' ||
      slug === 'gta-6' ||
      slug === 'gta-5' ||
      slug === 'red-dead-redemption-2' ||
      slug === 'pubg-battlegrounds' ||
      slug === 'dead-by-daylight' ||
      genre === 'Battle Royale' ||
      containsAnyPhrase_(textLower, [
        'warframe',
        'helldivers',
        'destiny 2',
        'sea of thieves',
        'ananta',
        'multiplayer',
        'co-op',
        'battle royale',
        'raid',
        'crossplay',
        'season',
        'action',
      ])
    ) {
      return 58;
    }
    return domainBotId === 'gamepulse' ? 16 : 0;
  }

  if (botId === 'gamepulse') {
    return domainBotId === 'gamepulse' ? 42 : 12;
  }

  return 0;
}

function deterministicPersonaSlotBonus_(botId, dayIndex, seedOffset) {
  var hash = 0;
  var key = String(botId || '') + '|' + String(dayIndex || 0) + '|' + String(seedOffset || 0);
  for (var i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 997;
  }
  return hash % 15;
}

function selectPreviewPersonaForCandidate_(cfg, candidate) {
  var textLower = String(candidate._combinedText || candidate.title || '').toLowerCase();
  var matchedGame = candidate._subjectInfo ? candidate._subjectInfo.matchedGame : null;
  var bestId = candidate.domainBotId || 'gamepulse';
  var bestScore = -1;

  for (var i = 0; i < BOT_PERSONA_IDS.length; i++) {
    var id = BOT_PERSONA_IDS[i];
    if (!cfg.bots[id]) continue;
    var rel = getPersonaRelevanceScore_(
      id,
      textLower,
      matchedGame,
      candidate.domainBotId,
      candidate.primaryPlatform,
      candidate.genreTag
    );
    if (rel > bestScore) {
      bestScore = rel;
      bestId = id;
    }
  }
  return bestId;
}

function chooseRotatedPersonaForTopic_(cfg, candidate, excludedBotIds, recentUsage, dayIndex, slotIndex) {
  var textLower = String(candidate._combinedText || candidate.title || '').toLowerCase();
  var matchedGame = candidate._subjectInfo ? candidate._subjectInfo.matchedGame : null;
  var usageCounts = (recentUsage && recentUsage.countsByBot) || {};
  var postedYesterday = (recentUsage && recentUsage.postedYesterdayByBot) || {};
  var postedToday = (recentUsage && recentUsage.postedTodayByBot) || {};

  var bestId = '';
  var bestComposite = -99999;

  for (var i = 0; i < BOT_PERSONA_IDS.length; i++) {
    var id = BOT_PERSONA_IDS[i];
    if (!cfg.bots[id]) continue;
    if (excludedBotIds[id] || postedToday[id]) continue;

    var relevance = getPersonaRelevanceScore_(
      id,
      textLower,
      matchedGame,
      candidate.domainBotId,
      candidate.primaryPlatform,
      candidate.genreTag
    );
    if (relevance <= 0) continue;

    var recencyPenalty = (usageCounts[id] || 0) * 22 + (postedYesterday[id] ? 32 : 0);
    var rotationBonus = deterministicPersonaSlotBonus_(id, dayIndex, slotIndex);
    var composite = relevance * 10 - recencyPenalty + rotationBonus;

    if (composite > bestComposite) {
      bestComposite = composite;
      bestId = id;
    }
  }

  return bestId;
}

function pickTopicsForEnabledBots_(cfg, acceptedTopics, maxPosts, recentUsage, todayStr) {
  var picks = [];
  var cappedMax = Math.min(BOT_MAX_POSTS_PER_DAY_CAP, Math.max(0, maxPosts));
  var dayIndex = todayStr ? Math.floor(new Date(todayStr + 'T00:00:00Z').getTime() / 86400000) : 0;
  var usedIds = {};
  var usedBots = {};
  var usedEntities = {};
  var pickedEntries = [];
  var genrePickCounts = {};
  var platformPickCounts = {};
  var sourcePickCounts = {};
  var recentEntityCounts = (recentUsage && recentUsage.recentEntityCounts) || {};

  while (picks.length < cappedMax) {
    var bestTopic = null;
    var bestBotId = '';
    var bestSelectionScore = -999999;

    for (var t = 0; t < acceptedTopics.length; t++) {
      var topic = acceptedTopics[t];
      if (!topic || usedIds[topic.topicId]) continue;
      if (typeof topic.qualityScore === 'number' && topic.qualityScore < BOT_MIN_PUBLISH_QUALITY_SCORE) {
        continue;
      }

      // Hard cap: max 1 post per game/entity per daily batch
      if (topic._entityKey && usedEntities[topic._entityKey]) {
        continue;
      }

      if (
        topic._normTitle &&
        findDuplicateReason_(
          topic._normTitle,
          topic._tokens || extractTitleTokens_(normalizeTitleForDedup_(topic.title)),
          topic._entityKey || '',
          pickedEntries
        )
      ) {
        continue;
      }

      var candidateBotId = chooseRotatedPersonaForTopic_(
        cfg,
        topic,
        usedBots,
        recentUsage,
        dayIndex,
        picks.length
      );
      if (!candidateBotId) continue;

      var genreKey = String(topic.genreTag || 'Action & General');
      var platformKey = String(topic.primaryPlatform || 'PC');
      var sourceKey = String(topic.sourceTitle || '').toLowerCase().trim();
      var entityKey = String(topic._entityKey || '');

      // Daily diversity & 48h game cooldown scoring
      var score = Number(topic.qualityScore || 0);
      if (entityKey && recentEntityCounts[entityKey]) {
        score -= Math.min(45, recentEntityCounts[entityKey] * 25);
      }
      if (genrePickCounts[genreKey]) {
        score -= genrePickCounts[genreKey] * 14;
      }
      if (platformPickCounts[platformKey]) {
        score -= platformPickCounts[platformKey] * 12;
      }
      if (sourceKey && sourcePickCounts[sourceKey]) {
        score -= sourcePickCounts[sourceKey] * 10;
      }
      if (topic.corroborationCount && topic.corroborationCount > 1) {
        score += 8;
      }

      if (score > bestSelectionScore) {
        bestSelectionScore = score;
        bestTopic = topic;
        bestBotId = candidateBotId;
      }
    }

    if (!bestTopic || !bestBotId) break;

    bestTopic.botId = bestBotId;
    bestTopic.category = resolveCategoryForBot_(
      bestBotId,
      bestTopic.category,
      bestTopic._subjectInfo ? bestTopic._subjectInfo.matchedGame : null,
      bestTopic._combinedText || bestTopic.title
    );

    usedIds[bestTopic.topicId] = true;
    usedBots[bestBotId] = true;
    if (bestTopic._entityKey) usedEntities[bestTopic._entityKey] = true;
    var gKey = String(bestTopic.genreTag || 'Action & General');
    var pKey = String(bestTopic.primaryPlatform || 'PC');
    var sKey = String(bestTopic.sourceTitle || '').toLowerCase().trim();
    genrePickCounts[gKey] = (genrePickCounts[gKey] || 0) + 1;
    platformPickCounts[pKey] = (platformPickCounts[pKey] || 0) + 1;
    if (sKey) sourcePickCounts[sKey] = (sourcePickCounts[sKey] || 0) + 1;

    pickedEntries.push({
      normTitle: bestTopic._normTitle || normalizeTitleForDedup_(bestTopic.title),
      tokens: bestTopic._tokens || extractTitleTokens_(normalizeTitleForDedup_(bestTopic.title)),
      entityKey: bestTopic._entityKey || '',
    });
    picks.push(bestTopic);
  }
  return picks;
}

function buildEvergreenFallbackTopic_(cfg, todayStr, dedupIndex, recentUsage) {
  var dayIndex = Math.floor(new Date(todayStr + 'T00:00:00Z').getTime() / 86400000);
  var usageCounts = (recentUsage && recentUsage.countsByBot) || {};
  var postedYesterday = (recentUsage && recentUsage.postedYesterdayByBot) || {};

  var rankedPersonas = BOT_PERSONA_IDS.slice().sort(function (a, b) {
    var scoreA = (usageCounts[a] || 0) * 20 + (postedYesterday[a] ? 30 : 0) - deterministicPersonaSlotBonus_(a, dayIndex, 0);
    var scoreB = (usageCounts[b] || 0) * 20 + (postedYesterday[b] ? 30 : 0) - deterministicPersonaSlotBonus_(b, dayIndex, 0);
    return scoreA - scoreB;
  });

  for (var offset = 0; offset < rankedPersonas.length; offset++) {
    var botId = rankedPersonas[(dayIndex + offset) % rankedPersonas.length];
    if (!cfg.bots[botId]) continue;

    var pool = EVERGREEN_FALLBACK_PROMPTS[botId] || [];
    for (var i = 0; i < pool.length; i++) {
      var prompt = pool[(dayIndex + i) % pool.length];
      var topicId = computeTopicHash_(prompt.title, 'evergreen://' + botId + '/' + todayStr);
      if (!isSimilarToExisting_(normalizeTitleForDedup_(prompt.title), dedupIndex.titles)) {
        return {
          topicId: topicId,
          title: prompt.title,
          summary: prompt.body,
          sourceTitle: 'General Discussion prompt',
          sourceUrl: '',
          publishedAtIso: '',
          category: prompt.category,
          botId: botId,
          gameSlug: prompt.gameSlug,
          gameName: prompt.gameName,
          isEvergreen: true,
          status: 'collected',
          usedPostId: '',
        };
      }
    }
  }
  return null;
}

function buildBotPostContent_(persona, topic) {
  if (topic.isEvergreen) {
    return {
      title: topic.title.slice(0, 120),
      body: topic.summary.slice(0, 4500),
      category: topic.category || persona.primaryCategory,
    };
  }

  var safeHeadline = topic.title.replace(/\s+/g, ' ').trim();
  var cleanSummary = topic.summary && topic.summary.length > 25
    ? topic.summary.slice(0, 320).trim() + (topic.summary.length > 320 ? '...' : '')
    : '';

  var promptsByPersona = {
    gamepulse: 'What is your first reaction to this update, and how does it fit what players have been asking for?',
    esportsx: 'How do you see this impacting upcoming brackets, team prep, or competitive standings?',
    techgamer: 'Are you seeing smooth performance gains on your rig, or holding off before tweaking settings?',
    mobilearena: 'Mobile squads: does this change your daily loadout, drop strategy, or ranked grind?',
    pixelrift: 'Shooters community: how do you expect this to affect gunplay feel, map control, or ranked picks?',
    nexusstrike: 'Who do you back in the upcoming bracket, and could this shift the LAN favorite narrative?',
    techvortex: 'How does this stack up on frame pacing, upscaling clarity, or display responsiveness on your setup?',
    mobileninja: 'Phone & tablet players: does this look worth adding to your daily mobile rotation?',
    questhunter: 'RPG fans: does this expand worldbuilding and character progression in the direction you hoped?',
    driftzone: 'Sim and racing players: how does this change handling, seasonal physics, or track competition?',
    indiescope: 'What stands out most about the mechanics or visual style here compared to bigger releases?',
    retrobyte: 'Does this capture what made the classic formula work while feeling smooth on modern hardware?',
    strategycore: 'How would you adapt your build order, base layout, or team co-op plan around this update?',
    consolesphere: 'Console players: are you jumping in on PlayStation, Xbox, or Switch for this one?',
    battleforge: 'Squad check-in: is this bringing your co-op group back together for weekend sessions?',
  };

  var lines = [];
  if (cleanSummary) {
    lines.push(cleanSummary);
  }
  lines.push(promptsByPersona[persona.botId] || 'Share your perspective below!');
  lines.push('Source: ' + topic.sourceTitle + ' (linked in source card below).');

  return {
    title: safeHeadline.slice(0, 120),
    body: lines.join('\n\n').slice(0, 4500),
    category: topic.category || persona.primaryCategory,
  };
}

function generateBoundedBotReplies_(projectId, cfg, remainingReplyBudget, todayStr, nowIso, recentUsage) {
  var repliesCreated = 0;
  var errors = [];
  var maxPerThread = Math.min(BOT_HARD_MAX_REPLIES_PER_THREAD, Math.max(1, cfg.maxBotRepliesPerThread));
  var dayIndex = Math.floor(new Date(todayStr + 'T00:00:00Z').getTime() / 86400000);

  var recentPosts = queryRecentPublishedPosts_(projectId, 16);
  var usedReplyBotsThisRun = {};

  for (var i = 0; i < recentPosts.length; i++) {
    if (repliesCreated >= remainingReplyBudget) break;
    var post = recentPosts[i];
    if (post.botReplyCount >= maxPerThread) continue;

    var existingComments = queryCommentsForPost_(projectId, post.postId, 25);
    var botAlreadyInThread = {};
    var observedBotReplies = 0;

    for (var c = 0; c < existingComments.length; c++) {
      var cUid = existingComments[c].authorUid;
      if (cUid.indexOf('bot_') === 0) {
        botAlreadyInThread[cUid] = true;
        observedBotReplies += 1;
      }
    }

    var actualBotReplyCount = Math.max(post.botReplyCount, observedBotReplies);
    if (actualBotReplyCount >= maxPerThread) continue;

    // Select a different enabled persona that fits the thread and hasn't replied yet
    var chosenPersona = pickReplyPersona_(
      cfg,
      post,
      botAlreadyInThread,
      usedReplyBotsThisRun,
      recentUsage,
      dayIndex,
      i
    );
    if (!chosenPersona) continue;

    var replyBody = buildPersonaReply_(chosenPersona, post, actualBotReplyCount + dayIndex);
    var commentId = 'botrep_' + chosenPersona.botId + '_' + post.postId.slice(0, 16) + '_' + todayStr.replace(/-/g, '');

    try {
      commitBotWrites_(projectId, [
        {
          update: {
            name: buildBotDocName_(projectId, POSTS_COLLECTION + '/' + post.postId + '/comments', commentId),
            fields: {
              commentId: botStrVal_(commentId),
              postId: botStrVal_(post.postId),
              parentCommentId: botStrVal_(''),
              authorUid: botStrVal_(chosenPersona.authorUid),
              authorUsername: botStrVal_(chosenPersona.username),
              authorDisplayName: botStrVal_(chosenPersona.displayName),
              authorAvatarUrl: botStrVal_(chosenPersona.avatarUrl || ''),
              isBot: { booleanValue: true },
              botId: botStrVal_(chosenPersona.botId),
              botLabel: botStrVal_(chosenPersona.label || 'Automated'),
              sourceType: botStrVal_('bot_automation'),
              body: botStrVal_(replyBody),
              status: botStrVal_('published'),
              moderationReason: botStrVal_(''),
              moderatedBy: botStrVal_(''),
              moderatedAt: { nullValue: null },
              likeCount: { integerValue: '0' },
              createdAt: botTsVal_(nowIso),
              updatedAt: botTsVal_(nowIso),
              editedAt: { nullValue: null },
            },
          },
        },
        {
          transform: {
            document: buildBotDocName_(projectId, POSTS_COLLECTION, post.postId),
            fieldTransforms: [
              { fieldPath: 'commentCount', increment: { integerValue: '1' } },
              { fieldPath: 'botReplyCount', increment: { integerValue: '1' } },
              { fieldPath: 'engagementScore', increment: { integerValue: '2' } },
            ],
          },
        },
      ]);

      usedReplyBotsThisRun[chosenPersona.botId] = true;
      repliesCreated += 1;
      logBotActivity_(
        projectId,
        todayStr,
        'bot_reply',
        chosenPersona.botId,
        'Replied on "' + post.title.slice(0, 80) + '"',
        post.postId,
        post.topicId || '',
        0,
        'success',
        ''
      );
    } catch (replyErr) {
      errors.push('Reply on ' + post.postId + ': ' + String(replyErr).slice(0, 120));
    }
  }

  return { repliesCreated: repliesCreated, errors: errors };
}

function pickReplyPersona_(cfg, post, botAlreadyInThread, usedReplyBotsThisRun, recentUsage, dayIndex, slotIndex) {
  var textLower = (post.title + ' ' + post.category + ' ' + post.gameName).toLowerCase();
  var matchedGame = matchGameInCatalog_(textLower);
  var domainHint = 'gamepulse';
  if (post.category === 'Mobile Gaming' || containsAnyPhrase_(textLower, MOBILE_KEYWORDS)) {
    domainHint = 'mobilearena';
  } else if (post.category === 'Esports' || containsAnyPhrase_(textLower, ESPORTS_KEYWORDS)) {
    domainHint = 'esportsx';
  } else if (post.category === 'PC Gaming' || containsAnyPhrase_(textLower, HARDWARE_KEYWORDS)) {
    domainHint = 'techgamer';
  }

  var replyPlatform = classifyPlatforms_(post.title, '', '', matchedGame, post.category);
  var replyGenre = classifyGenre_(textLower, matchedGame, domainHint);
  var usageCounts = (recentUsage && recentUsage.countsByBot) || {};
  var bestId = '';
  var bestScore = -99999;

  for (var i = 0; i < BOT_PERSONA_IDS.length; i++) {
    var id = BOT_PERSONA_IDS[i];
    if (!cfg.bots[id]) continue;
    var base = BOT_PERSONAS[id];
    if (!base) continue;
    if (post.authorUid === base.authorUid) continue;
    if (botAlreadyInThread[base.authorUid]) continue;

    var relevance = getPersonaRelevanceScore_(
      id,
      textLower,
      matchedGame,
      domainHint,
      replyPlatform.primaryPlatform,
      replyGenre
    );
    if (relevance <= 0) {
      relevance = base.domain === domainHint ? 16 : 6;
    }
    var penalty = (usageCounts[id] || 0) * 10 + (usedReplyBotsThisRun && usedReplyBotsThisRun[id] ? 24 : 0);
    var score = relevance * 8 - penalty + deterministicPersonaSlotBonus_(id, dayIndex, (slotIndex || 0) + 7);
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  return bestId ? resolveEffectivePersona_(cfg, bestId) : null;
}

function buildPersonaReply_(persona, post, variantSeed) {
  var gameLabel = post.gameName ? post.gameName : (post.category || 'this topic');
  var pools = {
    gamepulse: [
      'Keeping an eye on how players react to ' + gameLabel + ' over the next few days — community feedback usually shapes follow-up patches.',
      'Solid discussion starter around ' + gameLabel + '. Curious whether players prefer steady balance updates or bigger seasonal drops.',
    ],
    esportsx: [
      'Competitively, changes around ' + gameLabel + ' usually ripple into ranked bans and tournament scrims pretty quickly.',
      'Consistency under pressure matters most here — it will be interesting to see which squads adapt fastest in ' + gameLabel + '.',
    ],
    techgamer: [
      'Worth checking frame-time stability and background shader caching whenever a ' + gameLabel + ' update rolls out — smooth pacing beats raw peak FPS.',
      'For anyone tuning ' + gameLabel + ' settings, locking a stable frame-rate cap and keeping thermals cool usually feels best in longer sessions.',
    ],
    mobilearena: [
      'Touch layout comfort and stable ping make a huge difference in ' + gameLabel + ' — especially during late-circle fights.',
      'Mobile players adapt fast; curious what sensitivity or device setups are working best for ' + gameLabel + ' right now.',
    ],
    pixelrift: [
      'Crosshair placement and disciplined utility trades usually decide tight rounds in ' + gameLabel + ' — curious how the meta settles.',
      'Small recoil or map-timing tweaks in ' + gameLabel + ' can flip entire ranked lobbies within a single weekend.',
    ],
    nexusstrike: [
      'Series momentum on LAN often comes down to mid-tournament adaptation; ' + gameLabel + ' brackets rarely play out on paper.',
      'Watching which rosters stay composed in elimination series makes ' + gameLabel + ' such a fun scene to follow.',
    ],
    techvortex: [
      'With ' + gameLabel + ', testing upscaling presets vs. frame-latency overhead can really clean up motion clarity on 144Hz+ displays.',
      'Curious what resolution and texture budgets feel sharpest in ' + gameLabel + ' without hitting VRAM limits.',
    ],
    mobileninja: [
      'Having smooth 60fps support on mid-range phones is a huge win for ' + gameLabel + ' sessions on the go.',
      'Quick matchmaking and clean touch ergonomics keep ' + gameLabel + ' easy to jump into between longer PC/console runs.',
    ],
    questhunter: [
      'Part of the fun in ' + gameLabel + ' is experimenting with unconventional builds rather than rushing straight down the main path.',
      'Strong pacing and rewarding exploration give ' + gameLabel + ' plenty of replay value across different playthrough choices.',
    ],
    driftzone: [
      'Clean braking zones and consistent corner exits usually shave off more lap time in ' + gameLabel + ' than risky late lunges.',
      'Tuning force-feedback or controller steering curves can make ' + gameLabel + ' feel night-and-day more responsive.',
    ],
    indiescope: [
      'Focused mechanics and tight progression loops are often what let ' + gameLabel + ' stand out even alongside massive releases.',
      'Always fun seeing creative systems in ' + gameLabel + ' spark word-of-mouth recommendations across players.',
    ],
    retrobyte: [
      'Good quality-of-life options paired with faithful game feel go a long way when revisiting ' + gameLabel + '.',
      'Interesting to see how timeless design choices in ' + gameLabel + ' still hold up against newer releases.',
    ],
    strategycore: [
      'Planning resource efficiency early usually pays off tenfold once ' + gameLabel + ' hits mid-game pressure.',
      'Coordinating roles with a small group makes tackling complex ' + gameLabel + ' systems much smoother.',
    ],
    consolesphere: [
      'Solid console optimization and clean controller haptics always make ' + gameLabel + ' easier to recommend on couch or desk setups.',
      'Cross-platform saves and smooth 60fps modes are becoming essential for ' + gameLabel + ' players switching devices.',
    ],
    battleforge: [
      'Co-op chemistry and flexible loadouts make all the difference when a squad dives into ' + gameLabel + ' together.',
      'Fresh seasonal twists keep ' + gameLabel + ' exciting — curious which weapons or roles everyone is running this week.',
    ],
  };

  var options = pools[persona.botId] || pools.gamepulse;
  return options[Math.abs(variantSeed || 0) % options.length];
}

// ---------------------------------------------------------------------------
// Firestore REST Helpers (App Engine / Apps Script IAM OAuth, zero API keys)
// ---------------------------------------------------------------------------

function fetchBotConfig_(projectId) {
  var defaultBots = {};
  var defaultProfiles = {};
  for (var i = 0; i < BOT_PERSONA_IDS.length; i++) {
    var id = BOT_PERSONA_IDS[i];
    defaultBots[id] = true;
    defaultProfiles[id] = {
      displayName: BOT_PERSONAS[id].displayName,
      bio: '',
      avatarUrl: '',
    };
  }

  var defaults = {
    masterEnabled: true,
    paused: false,
    bots: defaultBots,
    personaProfiles: defaultProfiles,
    dailyPostLimit: 4,
    dailyReplyLimit: 4,
    maxBotRepliesPerThread: 3,
    lastRunDate: '',
    topicsCollectedToday: 0,
    postsCreatedToday: 0,
    repliesCreatedToday: 0,
    urlFetchCallsToday: 0,
  };

  var url =
    'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(projectId) +
    '/databases/' +
    encodeURIComponent(BOT_FIRESTORE_DATABASE_ID) +
    '/documents/' +
    BOT_CONFIG_COLLECTION +
    '/' +
    BOT_CONFIG_DOC_ID;

  var resp = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });

  if (resp.getResponseCode() === 404) {
    return defaults;
  }
  if (resp.getResponseCode() !== 200) {
    throw new Error('Failed to read bot config (HTTP ' + resp.getResponseCode() + '): ' + resp.getContentText());
  }

  var json = safeParseBotJson_(resp.getContentText());
  var fields = (json && json.fields) || {};
  var botsMap = (fields.bots && fields.bots.mapValue && fields.bots.mapValue.fields) || {};
  var profilesMap = (fields.personaProfiles && fields.personaProfiles.mapValue && fields.personaProfiles.mapValue.fields) || {};

  var resolvedBots = {};
  var resolvedProfiles = {};
  for (var p = 0; p < BOT_PERSONA_IDS.length; p++) {
    var pid = BOT_PERSONA_IDS[p];
    resolvedBots[pid] = readBoolField_(botsMap[pid], true);
    var pEntry = (profilesMap[pid] && profilesMap[pid].mapValue && profilesMap[pid].mapValue.fields) || {};
    var customName = readStrField_(pEntry.displayName).trim().slice(0, 40);
    var customBio = readStrField_(pEntry.bio).trim().slice(0, 240);
    var customAvatar = readStrField_(pEntry.avatarUrl).trim();
    resolvedProfiles[pid] = {
      displayName: customName.length >= 2 ? customName : BOT_PERSONAS[pid].displayName,
      bio: customBio,
      avatarUrl: isSafeHttps_(customAvatar) ? customAvatar : '',
    };
  }

  return {
    masterEnabled: readBoolField_(fields.masterEnabled, true),
    paused: readBoolField_(fields.paused, false),
    bots: resolvedBots,
    personaProfiles: resolvedProfiles,
    dailyPostLimit: clampInt_(readIntField_(fields.dailyPostLimit, 4), 1, BOT_MAX_POSTS_PER_DAY_CAP),
    dailyReplyLimit: clampInt_(readIntField_(fields.dailyReplyLimit, 4), 0, BOT_MAX_REPLIES_PER_DAY_CAP),
    maxBotRepliesPerThread: clampInt_(readIntField_(fields.maxBotRepliesPerThread, 3), 1, BOT_HARD_MAX_REPLIES_PER_THREAD),
    lastRunDate: readStrField_(fields.lastRunDate),
    topicsCollectedToday: readIntField_(fields.topicsCollectedToday, 0),
    postsCreatedToday: readIntField_(fields.postsCreatedToday, 0),
    repliesCreatedToday: readIntField_(fields.repliesCreatedToday, 0),
    urlFetchCallsToday: readIntField_(fields.urlFetchCallsToday, 0),
  };
}

function buildCountMapValue_(obj) {
  var fields = {};
  if (obj && typeof obj === 'object') {
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var k = String(keys[i] || '').slice(0, 48);
      if (!k) continue;
      fields[k] = { integerValue: String(Math.max(0, Math.round(obj[keys[i]] || 0))) };
    }
  }
  return { mapValue: { fields: fields } };
}

function buildDiscoveryStatsMapValue_(ds) {
  var gameVals = [];
  var games = (ds && ds.discoveredGames) || [];
  for (var i = 0; i < Math.min(games.length, 20); i++) {
    gameVals.push(botStrVal_(String(games[i]).slice(0, 80)));
  }

  var trendVals = [];
  var trends = (ds && ds.trendingTopics) || [];
  for (var j = 0; j < Math.min(trends.length, 8); j++) {
    var tr = trends[j];
    trendVals.push({
      mapValue: {
        fields: {
          title: botStrVal_(String(tr.title || '').slice(0, 160)),
          gameName: botStrVal_(String(tr.gameName || '').slice(0, 80)),
          sourceTitle: botStrVal_(String(tr.sourceTitle || '').slice(0, 80)),
          sourceCount: { integerValue: String(Math.max(1, tr.sourceCount || 1)) },
          trendLabel: botStrVal_(String(tr.trendLabel || 'recent_gaming_news')),
          platformTag: botStrVal_(String(tr.platformTag || '')),
          genreTag: botStrVal_(String(tr.genreTag || '')),
        },
      },
    });
  }

  var errVals = [];
  var errs = (ds && ds.feedErrors) || [];
  for (var e = 0; e < Math.min(errs.length, 10); e++) {
    errVals.push(botStrVal_(String(errs[e]).slice(0, 180)));
  }

  var fields = {
    sourcesScanned: { integerValue: String(Math.max(0, (ds && ds.sourcesScanned) || 0)) },
    sourcesErrored: { integerValue: String(Math.max(0, (ds && ds.sourcesErrored) || 0)) },
    headlinesCollected: { integerValue: String(Math.max(0, (ds && ds.headlinesCollected) || 0)) },
    topicsAccepted: { integerValue: String(Math.max(0, (ds && ds.topicsAccepted) || 0)) },
    topicsRejected: { integerValue: String(Math.max(0, (ds && ds.topicsRejected) || 0)) },
    gamesDiscoveredCount: { integerValue: String(Math.max(0, (ds && ds.gamesDiscoveredCount) || 0)) },
    discoveredGames: { arrayValue: { values: gameVals } },
    trendingTopics: { arrayValue: { values: trendVals } },
    platformCounts: buildCountMapValue_(ds && ds.platformCounts),
    genreCounts: buildCountMapValue_(ds && ds.genreCounts),
    feedErrors: { arrayValue: { values: errVals } },
  };

  if (ds && ds.hasSuccessfulCollection && ds.lastSuccessfulCollectionAt) {
    fields.lastSuccessfulCollectionAt = botTsVal_(ds.lastSuccessfulCollectionAt);
  }

  return { mapValue: { fields: fields } };
}

function updateBotConfigTelemetry_(projectId, stats) {
  var fieldPaths = [
    'lastTopicFetchAt',
    'lastTopicFetchStatus',
    'lastRunDate',
    'topicsCollectedToday',
    'postsCreatedToday',
    'repliesCreatedToday',
    'urlFetchCallsToday',
    'lastErrorMessage',
    'lastQuotaStatus',
  ];

  var fields = {
    lastTopicFetchAt: botTsVal_(stats.lastTopicFetchAt),
    lastTopicFetchStatus: botStrVal_(stats.lastTopicFetchStatus),
    lastRunDate: botStrVal_(stats.lastRunDate),
    topicsCollectedToday: { integerValue: String(stats.topicsCollectedToday || 0) },
    postsCreatedToday: { integerValue: String(stats.postsCreatedToday || 0) },
    repliesCreatedToday: { integerValue: String(stats.repliesCreatedToday || 0) },
    urlFetchCallsToday: { integerValue: String(stats.urlFetchCallsToday || 0) },
    lastErrorMessage: botStrVal_(stats.lastErrorMessage || ''),
    lastQuotaStatus: botStrVal_(stats.lastQuotaStatus || 'ok'),
  };

  if (stats.discoveryStats) {
    fields.discoveryStats = buildDiscoveryStatsMapValue_(stats.discoveryStats);
    fieldPaths = fieldPaths.concat([
      'discoveryStats.sourcesScanned',
      'discoveryStats.sourcesErrored',
      'discoveryStats.headlinesCollected',
      'discoveryStats.topicsAccepted',
      'discoveryStats.topicsRejected',
      'discoveryStats.gamesDiscoveredCount',
      'discoveryStats.discoveredGames',
      'discoveryStats.trendingTopics',
      'discoveryStats.platformCounts',
      'discoveryStats.genreCounts',
      'discoveryStats.feedErrors',
    ]);
    if (stats.discoveryStats.hasSuccessfulCollection && stats.discoveryStats.lastSuccessfulCollectionAt) {
      fieldPaths.push('discoveryStats.lastSuccessfulCollectionAt');
    }
  }

  commitBotWrites_(projectId, [
    {
      update: {
        name: buildBotDocName_(projectId, BOT_CONFIG_COLLECTION, BOT_CONFIG_DOC_ID),
        fields: fields,
      },
      updateMask: { fieldPaths: fieldPaths },
    },
  ]);
}

function saveBotTopicDocs_(projectId, topics, nowIso, todayStr) {
  var writes = [];
  for (var i = 0; i < topics.length; i++) {
    var t = topics[i];
    writes.push({
      update: {
        name: buildBotDocName_(projectId, BOT_TOPICS_COLLECTION, t.topicId),
        fields: {
          topicId: botStrVal_(t.topicId),
          title: botStrVal_(t.title),
          sourceTitle: botStrVal_(t.sourceTitle),
          sourceUrl: botStrVal_(t.sourceUrl || ''),
          publishedAt: t.publishedAtIso ? botTsVal_(t.publishedAtIso) : { nullValue: null },
          retrievedDate: botStrVal_(todayStr),
          retrievedAt: botTsVal_(nowIso),
          category: botStrVal_(t.category),
          botId: botStrVal_(t.botId),
          gameSlug: botStrVal_(t.gameSlug || ''),
          gameName: botStrVal_(t.gameName || ''),
          platformTag: botStrVal_(String(t.primaryPlatform || '')),
          genreTag: botStrVal_(String(t.genreTag || '')),
          trendLabel: botStrVal_(t.isEvergreen ? 'evergreen' : String(t.trendLabel || 'recent_gaming_news')),
          corroborationCount: { integerValue: String(Math.max(1, t.corroborationCount || 1)) },
          qualityScore: { integerValue: String(Math.max(0, Math.round(t.qualityScore || 0))) },
          rejectionReason: botStrVal_(String(t.rejectionReason || '').slice(0, 120)),
          isEvergreen: { booleanValue: Boolean(t.isEvergreen) },
          status: botStrVal_(t.status),
          usedPostId: botStrVal_(t.usedPostId || ''),
        },
      },
    });
  }
  if (writes.length > 0) {
    commitBotWrites_(projectId, writes);
  }
}

function logBotActivity_(projectId, runDate, actionType, botId, summary, postId, topicId, urlFetchCalls, status, errorMessage) {
  var nowIso = new Date().toISOString();
  var activityId =
    'act_' +
    runDate.replace(/-/g, '') +
    '_' +
    actionType +
    '_' +
    Utilities.getUuid().replace(/-/g, '').slice(0, 12);

  try {
    commitBotWrites_(projectId, [
      {
        update: {
          name: buildBotDocName_(projectId, BOT_ACTIVITY_COLLECTION, activityId),
          fields: {
            activityId: botStrVal_(activityId),
            runDate: botStrVal_(runDate),
            actionType: botStrVal_(actionType),
            botId: botStrVal_(botId),
            summary: botStrVal_(String(summary || '').slice(0, 300)),
            postId: botStrVal_(postId || ''),
            topicId: botStrVal_(topicId || ''),
            urlFetchCalls: { integerValue: String(urlFetchCalls || 0) },
            status: botStrVal_(status || 'success'),
            errorMessage: botStrVal_(String(errorMessage || '').slice(0, 350)),
            createdAt: botTsVal_(nowIso),
          },
        },
      },
    ]);
  } catch (err) {
    Logger.log('Activity log write skipped: ' + err);
  }
}

function loadExistingDedupIndex_(projectId, todayStr) {
  var topicIds = {};
  var urls = {};
  var canonicalUrls = {};
  var titles = [];
  var entries = [];
  var countsByBot = {};
  var postedTodayByBot = {};
  var postedYesterdayByBot = {};
  var recentEntityCounts = {};

  var refToday = todayStr || new Date().toISOString().slice(0, 10);
  var yesterdayStr = new Date(new Date(refToday + 'T00:00:00Z').getTime() - 86400000).toISOString().slice(0, 10);

  function addEntry_(rawTitle, rawUrl, gameName, trackRecency) {
    if (rawUrl) {
      urls[rawUrl] = true;
      var cUrl = canonicalizeUrl_(rawUrl);
      if (cUrl) canonicalUrls[cUrl] = true;
    }
    if (rawTitle) {
      var normTitle = normalizeTitleForDedup_(stripPublisherSuffix_(rawTitle));
      if (normTitle) {
        titles.push(normTitle);
        var matchedGame = gameName
          ? { slug: gameName.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: gameName }
          : matchGameInCatalog_(rawTitle);
        var eKey = extractPrimaryEntityKey_(rawTitle, matchedGame);
        if (trackRecency && eKey) {
          recentEntityCounts[eKey] = (recentEntityCounts[eKey] || 0) + 1;
        }
        entries.push({
          normTitle: normTitle,
          tokens: extractTitleTokens_(normTitle),
          entityKey: eKey,
        });
      }
    }
  }

  var topicRows = runFirestoreQuery_(projectId, null, {
    from: [{ collectionId: BOT_TOPICS_COLLECTION }],
    orderBy: [{ field: { fieldPath: 'retrievedAt' }, direction: 'DESCENDING' }],
    limit: 120,
  });

  for (var i = 0; i < topicRows.length; i++) {
    var f = topicRows[i].fields;
    var tid = readStrField_(f.topicId) || topicRows[i].docId;
    var url = readStrField_(f.sourceUrl);
    var title = readStrField_(f.title);
    var gameName = readStrField_(f.gameName);
    if (tid) topicIds[tid] = true;
    addEntry_(title, url, gameName, false);
  }

  var recentPosts = queryRecentPublishedPosts_(projectId, 30);
  for (var p = 0; p < recentPosts.length; p++) {
    var rp = recentPosts[p];
    var rpDate = (rp.createdAtIso || '').slice(0, 10);
    var isRecentDay = rpDate === refToday || rpDate === yesterdayStr;
    addEntry_(rp.title, rp.sourceUrl, rp.gameName, isRecentDay);
    var rpBot = rp.botId || (rp.authorUid && rp.authorUid.indexOf('bot_') === 0 ? rp.authorUid.slice(4) : '');
    if (rpBot && BOT_PERSONAS[rpBot]) {
      countsByBot[rpBot] = (countsByBot[rpBot] || 0) + 1;
      if (rpDate === refToday) postedTodayByBot[rpBot] = true;
      if (rpDate === yesterdayStr) postedYesterdayByBot[rpBot] = true;
    }
  }

  return {
    topicIds: topicIds,
    urls: urls,
    canonicalUrls: canonicalUrls,
    titles: titles,
    entries: entries,
    recentUsage: {
      countsByBot: countsByBot,
      postedTodayByBot: postedTodayByBot,
      postedYesterdayByBot: postedYesterdayByBot,
      recentEntityCounts: recentEntityCounts,
    },
  };
}

function queryRecentPublishedPosts_(projectId, maxRows) {
  var rows = runFirestoreQuery_(projectId, null, {
    from: [{ collectionId: POSTS_COLLECTION }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'published' },
      },
    },
    orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
    limit: maxRows,
  });

  var posts = [];
  for (var i = 0; i < rows.length; i++) {
    var f = rows[i].fields;
    posts.push({
      postId: readStrField_(f.postId) || rows[i].docId,
      authorUid: readStrField_(f.authorUid),
      botId: readStrField_(f.botId),
      title: readStrField_(f.title),
      category: readStrField_(f.category),
      gameSlug: readStrField_(f.gameSlug),
      gameName: readStrField_(f.gameName),
      sourceUrl: readStrField_(f.sourceUrl),
      topicId: readStrField_(f.topicId),
      botReplyCount: readIntField_(f.botReplyCount, 0),
      createdAtIso: (f.createdAt && f.createdAt.timestampValue) ? String(f.createdAt.timestampValue) : '',
    });
  }
  return posts;
}

function queryCommentsForPost_(projectId, postId, maxRows) {
  var rows = runFirestoreQuery_(projectId, POSTS_COLLECTION + '/' + postId, {
    from: [{ collectionId: 'comments' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'published' },
      },
    },
    orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'ASCENDING' }],
    limit: maxRows,
  });

  var comments = [];
  for (var i = 0; i < rows.length; i++) {
    comments.push({
      commentId: rows[i].docId,
      authorUid: readStrField_(rows[i].fields.authorUid),
    });
  }
  return comments;
}

function runFirestoreQuery_(projectId, parentRelativePath, structuredQuery) {
  var parentPrefix = parentRelativePath ? '/' + parentRelativePath : '';
  var endpoint =
    'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(projectId) +
    '/databases/' +
    encodeURIComponent(BOT_FIRESTORE_DATABASE_ID) +
    '/documents' +
    parentPrefix +
    ':runQuery';

  var resp = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ structuredQuery: structuredQuery }),
    muteHttpExceptions: true,
  });

  if (resp.getResponseCode() !== 200) {
    throw new Error('Firestore runQuery failed (HTTP ' + resp.getResponseCode() + '): ' + resp.getContentText());
  }

  var rows = safeParseBotJson_(resp.getContentText()) || [];
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var doc = rows[i].document;
    if (!doc || !doc.name) continue;
    out.push({
      docId: doc.name.split('/').pop(),
      fields: doc.fields || {},
    });
  }
  return out;
}

function commitBotWrites_(projectId, writes) {
  var endpoint =
    'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(projectId) +
    '/databases/' +
    encodeURIComponent(BOT_FIRESTORE_DATABASE_ID) +
    '/documents:commit';

  for (var i = 0; i < writes.length; i += 150) {
    var chunk = writes.slice(i, i + 150);
    var resp = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify({ writes: chunk }),
      muteHttpExceptions: true,
    });
    if (resp.getResponseCode() !== 200) {
      throw new Error('Firestore commit failed (HTTP ' + resp.getResponseCode() + '): ' + resp.getContentText());
    }
  }
}

// ---------------------------------------------------------------------------
// Utility & Matching Helpers
// ---------------------------------------------------------------------------

function getBotProjectId_() {
  var props = PropertiesService.getScriptProperties();
  return (
    props.getProperty('BOT_FIREBASE_PROJECT_ID') ||
    props.getProperty('FIREBASE_PROJECT_ID') ||
    BOT_DEFAULT_PROJECT_ID
  ).trim();
}

function buildBotDocName_(projectId, collectionPath, docId) {
  return 'projects/' + projectId + '/databases/' + BOT_FIRESTORE_DATABASE_ID + '/documents/' + collectionPath + '/' + docId;
}

function generateBotPostId_(topicId, todayStr) {
  return 'botpost_' + todayStr.replace(/-/g, '') + '_' + topicId.replace(/^topic_/, '').slice(0, 20);
}

function computeTopicHash_(title, url) {
  var input = normalizeTitleForDedup_(stripPublisherSuffix_(title)) + '|' + canonicalizeUrl_(url);
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    var h = b.toString(16);
    hex += h.length === 1 ? '0' + h : h;
  }
  return 'topic_' + hex.slice(0, 32);
}

function stripPublisherSuffix_(title) {
  var clean = String(title || '').replace(/\s+/g, ' ').trim();
  // Strip common Google News / syndication trailing " - Publisher" or " | Site"
  return clean.replace(/\s+[-–—|]\s+[^-–—|]{2,45}$/, '').trim();
}

function canonicalizeUrl_(rawUrl) {
  var url = String(rawUrl || '').trim();
  if (!url) return '';
  url = url.replace(/#.*$/, '');
  var qIdx = url.indexOf('?');
  if (qIdx !== -1) {
    var base = url.slice(0, qIdx);
    var query = url.slice(qIdx + 1);
    var kept = [];
    var pairs = query.split('&');
    for (var i = 0; i < pairs.length; i++) {
      var part = pairs[i];
      if (!part) continue;
      var key = part.split('=')[0].toLowerCase();
      if (
        key.indexOf('utm_') === 0 ||
        key === 'fbclid' ||
        key === 'gclid' ||
        key === 'ref' ||
        key === 'oc' ||
        key === 'ocid' ||
        key === 'guccounter' ||
        key === 'cmpid' ||
        key === 'source'
      ) {
        continue;
      }
      kept.push(part);
    }
    url = kept.length > 0 ? base + '?' + kept.join('&') : base;
  }
  return url
    .toLowerCase()
    .replace(/^https:\/\/www\./, 'https://')
    .replace(/\/+$/, '');
}

function normalizeTitleForDedup_(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitleTokens_(normTitle) {
  var parts = String(normTitle || '').split(' ');
  var seen = {};
  var tokens = [];
  for (var i = 0; i < parts.length; i++) {
    var tok = parts[i];
    if (tok.length < 2) continue;
    if (DEDUP_STOPWORDS[tok]) continue;
    if (!seen[tok]) {
      seen[tok] = true;
      tokens.push(tok);
    }
  }
  return tokens;
}

function extractPrimaryEntityKey_(text, matchedGame) {
  if (matchedGame && matchedGame.slug) return matchedGame.slug;
  var recognized = findRecognizedGameDirect_(text);
  return recognized ? recognized.replace(/[^a-z0-9]+/g, '-') : '';
}

function findDuplicateReason_(normTitle, tokensA, entityKeyA, existingEntries) {
  if (!normTitle || !tokensA || tokensA.length === 0) return '';
  var setA = {};
  for (var a = 0; a < tokensA.length; a++) {
    setA[tokensA[a]] = true;
  }

  for (var i = 0; i < existingEntries.length; i++) {
    var entryB = existingEntries[i];
    if (!entryB || !entryB.normTitle) continue;
    if (entryB.normTitle === normTitle) return 'exact_normalized_title';

    var tokensB = entryB.tokens || extractTitleTokens_(entryB.normTitle);
    if (tokensB.length === 0) continue;

    var intersection = 0;
    for (var b = 0; b < tokensB.length; b++) {
      if (setA[tokensB[b]]) intersection += 1;
    }
    if (intersection === 0) continue;

    var union = tokensA.length + tokensB.length - intersection;
    var minLen = Math.min(tokensA.length, tokensB.length);
    var jaccard = union > 0 ? intersection / union : 0;
    var overlap = minLen > 0 ? intersection / minLen : 0;

    if (jaccard >= 0.5) return 'high_token_similarity';
    if (minLen >= 3 && overlap >= 0.65) return 'headline_overlap_match';

    // Catch multiple outlets reporting the same game/hardware/esports event (e.g. Warframe news)
    if (entityKeyA && entryB.entityKey && entityKeyA === entryB.entityKey) {
      if (intersection >= 2 && (overlap >= 0.4 || intersection >= 3)) {
        return 'same_game_story_cluster:' + entityKeyA;
      }
    }
  }
  return '';
}

function isSimilarToExisting_(normTitle, existingTitles) {
  if (!normTitle) return false;
  var entries = [];
  for (var i = 0; i < existingTitles.length; i++) {
    var nt = existingTitles[i];
    entries.push({ normTitle: nt, tokens: extractTitleTokens_(nt), entityKey: '' });
  }
  return Boolean(findDuplicateReason_(normTitle, extractTitleTokens_(normTitle), '', entries));
}

function validateTopicDate_(publishedMs, nowMs) {
  if (!publishedMs || isNaN(publishedMs) || publishedMs <= 0) {
    return 'missing_or_invalid_date';
  }
  if (publishedMs > nowMs + BOT_FUTURE_CLOCK_SKEW_MS) {
    return 'future_published_date';
  }
  var maxAgeMs = BOT_TOPIC_MAX_AGE_HOURS * 60 * 60 * 1000;
  if (nowMs - publishedMs > maxAgeMs) {
    return 'older_than_72h';
  }
  return '';
}

function detectHardExclusionReason_(text, sourceTitle) {
  var lower = String(text || '').toLowerCase();
  var src = String(sourceTitle || '').toLowerCase();
  if (src && containsAnyPhrase_(src, NON_GAMING_SOURCE_BLOCKLIST)) {
    return 'non_gaming_finance_or_local_source';
  }
  for (var r = 0; r < HARD_EXCLUSION_RULES.length; r++) {
    var rule = HARD_EXCLUSION_RULES[r];
    if (containsAnyPhrase_(lower, rule.terms)) {
      return rule.reason;
    }
  }
  return '';
}

function isComparativeOrIncidentalTermAt_(lowerText, startIdx, endIdx) {
  var prefix = lowerText.slice(Math.max(0, startIdx - 40), startIdx);
  var suffix = lowerText.slice(endIdx, Math.min(lowerText.length, endIdx + 28));

  if (/^(\s*-?\s*(inspired|like|style|clone|rival|killer|vibes?|energy|alternative)\b)/.test(suffix)) {
    return true;
  }
  if (/\b(inspired by|similar to|compared to|reminiscent of|channeling|echoes of|spiritual successor to|alternative to|waiting for|fans of|answer to|rival to|competitor to|take on|cast in|featured in|cameo in|appearing in|appeared in|stars in|is in|like)(\s+(a|an|the))?\s*$/.test(prefix)) {
    return true;
  }
  return false;
}

function hasDirectNonComparativePhrase_(lowerText, phrase) {
  var p = String(phrase || '').toLowerCase().trim();
  if (!p) return false;
  var re = new RegExp('(^|[^a-z0-9])(' + escapeRegExp_(p) + ')(?=$|[^a-z0-9])', 'g');
  var match;
  while ((match = re.exec(lowerText)) !== null) {
    var termStart = match.index + match[1].length;
    var termEnd = termStart + match[2].length;
    if (!isComparativeOrIncidentalTermAt_(lowerText, termStart, termEnd)) {
      return true;
    }
  }
  return false;
}

function matchCatalogInTextDirect_(text) {
  var lower = String(text || '').toLowerCase();
  for (var i = 0; i < BOT_GAME_CATALOG.length; i++) {
    var game = BOT_GAME_CATALOG[i];
    for (var t = 0; t < game.terms.length; t++) {
      if (hasDirectNonComparativePhrase_(lower, game.terms[t])) {
        return game;
      }
    }
  }
  return null;
}

function findRecognizedGameDirect_(text) {
  var lower = String(text || '').toLowerCase();
  for (var i = 0; i < RECOGNIZED_VIDEO_GAMES.length; i++) {
    if (hasDirectNonComparativePhrase_(lower, RECOGNIZED_VIDEO_GAMES[i])) {
      return RECOGNIZED_VIDEO_GAMES[i];
    }
  }
  return '';
}

function formatDisplayGameTitle_(rawTitle) {
  var cleaned = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  // If already mixed/title-cased (e.g. from dynamic extraction), return trimmed without trailing punctuation
  if (/[A-Z]/.test(cleaned)) {
    return cleaned.replace(/[\s:\-,;|]+$/, '').slice(0, 100);
  }
  var minor = { of: true, the: true, and: true, in: true, on: true, to: true, for: true, a: true, an: true };
  var words = cleaned.split(' ');
  var out = [];
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (!w) continue;
    if (/^(ii|iii|iv|v|vi|vii|viii|dlc|z-a|fps|rpg)$/i.test(w)) {
      out.push(w.toUpperCase());
    } else if (i > 0 && minor[w.toLowerCase()]) {
      out.push(w.toLowerCase());
    } else {
      out.push(w.charAt(0).toUpperCase() + w.slice(1));
    }
  }
  return out.join(' ').slice(0, 100);
}

var NON_GAME_DISCOVERY_STOPWORDS = [
  'pc', 'ps5', 'ps4', 'ps5 pro', 'playstation', 'playstation 5', 'playstation 4', 'xbox', 'xbox series x', 'xbox series s',
  'xbox game pass', 'game pass', 'ps plus', 'playstation plus', 'nintendo', 'nintendo switch', 'switch 2', 'steam',
  'steam deck', 'rog ally', 'legion go', 'msi claw', 'android', 'ios', 'apple arcade', 'google play',
  'nvidia', 'geforce', 'rtx', 'amd', 'radeon', 'intel', 'dlss', 'fsr', 'xess', 'digital foundry',
  'sony', 'microsoft', 'valve', 'epic games', 'ubisoft', 'capcom', 'square enix', 'bandai namco', 'sega',
  'riot games', 'blizzard', 'bethesda', 'rockstar games', 'electronic arts', 'ea', 'krafton', 'hoyoverse',
  'summer game fest', 'the game awards', 'state of play', 'nintendo direct', 'xbox showcase', 'gamescom', 'tokyo game show',
  'video game', 'video games', 'pc gaming', 'pc gamer', 'console gaming', 'mobile gaming', 'mobile game',
  'indie game', 'indie games', 'esports', 'gaming news', 'patch notes', 'game update', 'release date',
  'review', 'preview', 'hands on', 'hands-on', 'opinion', 'editorial', 'report', 'rumor', 'leak', 'guide',
  'here is why', 'heres why', 'everything we know', 'top 10', 'best games', 'this week', 'weekend',
];

function isValidDynamicGameTitle_(candidate) {
  var c = String(candidate || '').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/\s+/g, ' ').trim();
  if (c.length < 3 || c.length > 52) return false;
  if (!/^[A-Z0-9]/.test(c)) return false;
  var words = c.split(' ');
  if (words.length > 6) return false;
  if (!/[a-zA-Z]{2}/.test(c)) return false;
  if (/^(Why|How|What|When|Where|Who|Here|Top|Best|New|This|That|These|Those|Watch|Check|Report|Rumor|Updated|Breaking|Exclusive|Opinion|Editorial|Review|Preview|Deal|Deals|Launches|Releases|Announces|Reveals|Available|Everything|Worldwide)\b/i.test(c)) {
    return false;
  }
  var lower = c.toLowerCase();
  if (hasComparativeGameFraming_(lower)) return false;
  for (var i = 0; i < NON_GAME_DISCOVERY_STOPWORDS.length; i++) {
    if (lower === NON_GAME_DISCOVERY_STOPWORDS[i]) return false;
  }
  if (/^(ps5|xbox|nintendo|switch|steam|nvidia|amd|intel|sony|microsoft|capcom|ubisoft)\b/i.test(c) && words.length <= 2) {
    return false;
  }
  return true;
}

function discoverDynamicGameFromHeadline_(title, summary) {
  var headline = String(title || '').replace(/\s+/g, ' ').trim();
  if (!headline) return '';

  // 1. Quoted title in headline (e.g. "Blue Prince" hits Steam milestones)
  var quoteRe = /["“'‘]([A-Z0-9][A-Za-z0-9'’&:\-\s]{2,46})["”'’]/g;
  var qMatch;
  while ((qMatch = quoteRe.exec(headline)) !== null) {
    var qCand = qMatch[1].trim();
    if (isValidDynamicGameTitle_(qCand)) {
      return formatDisplayGameTitle_(qCand);
    }
  }

  // 2. Colon-prefixed title (handles multi-colon names like "Clair Obscur: Expedition 33: Review" or "Split Fiction: Patch 1.2")
  var strippedReviewPrefix = headline.replace(/^(?:Review|Preview|Hands-On|Impressions|Opinion|Guide):\s*/i, '');
  var lastColonIdx = strippedReviewPrefix.lastIndexOf(':');
  if (lastColonIdx >= 3 && lastColonIdx <= 54) {
    var beforeColon = strippedReviewPrefix.slice(0, lastColonIdx).trim();
    var afterColon = strippedReviewPrefix.slice(lastColonIdx + 1).trim();
    var afterLower = afterColon.toLowerCase();
    var combinedLower = (headline + ' ' + String(summary || '')).toLowerCase();
    var hasGameContext =
      containsAnyPhrase_(combinedLower, GAMEPULSE_INDUSTRY_SIGNALS) ||
      containsAnyPhrase_(combinedLower, GENERAL_GAMING_SIGNALS) ||
      /\b(review|guide|walkthrough|patch|update|trailer|dlc|expansion|release|steam|ps5|xbox|switch|rpg|indie|shooter|roguelike|survival|beta|demo)\b/.test(afterLower);
    if (hasGameContext && isValidDynamicGameTitle_(beforeColon)) {
      return formatDisplayGameTitle_(beforeColon);
    }
    var firstColonIdx = strippedReviewPrefix.indexOf(':');
    if (firstColonIdx >= 3 && firstColonIdx < lastColonIdx) {
      var firstSegment = strippedReviewPrefix.slice(0, firstColonIdx).trim();
      if (isValidDynamicGameTitle_(firstSegment)) {
        return formatDisplayGameTitle_(firstSegment);
      }
    }
  }

  // 3. Title-cased proper noun phrase immediately preceding clear game release/patch/esports action (case-sensitive on title)
  var actionRe = /\b([A-Z][A-Za-z0-9'’&\-]+(?:\s+(?:of|the|and|in|on|to|for|by|with|II|III|IV|V|VI|2|3|4|5|X|[A-Z][A-Za-z0-9'’&\-]+)){0,4})\s+(?:[Ll]aunches|[Rr]eleases|[Aa]nnounces|[Rr]eveals|[Dd]elays|[Dd]elayed|[Hh]its|[Ss]urpasses|[Rr]eaches|[Cc]rosses|[Aa]dds|[Gg]ets|[Rr]eceives|[Oo]pen [Bb]eta|[Cc]losed [Bb]eta|[Ee]arly [Aa]ccess|[Pp]atch [Nn]otes|[Tt]itle [Uu]pdate|[Rr]elease [Dd]ate|[Ll]aunch [Tt]railer|[Gg]ameplay [Tt]railer|[Rr]eveal [Tt]railer|[Ee]xpansion|DLC|dlc|[Rr]eview|[Pp]review)\b/;
  var aMatch = actionRe.exec(strippedReviewPrefix);
  if (aMatch && aMatch[1] && isValidDynamicGameTitle_(aMatch[1])) {
    return formatDisplayGameTitle_(aMatch[1]);
  }

  // 4. Genre/descriptor followed by strict Title-Cased proper noun ("upcoming RPG <Game>", "indie hit <Game>")
  var descRe = /\b(?:[Uu]pcoming|[Nn]ew|[Cc]o-op|[Ii]ndie|[Ss]urvival|[Ss]trategy|[Rr]acing|[Ff]ighting|[Hh]orror|[Tt]actical|[Rr]oguelike|[Mm]etroidvania|MMORPG|mmorpg|RPG|rpg|[Aa]ction)\s+(?:[Gg]ame|[Tt]itle|[Hh]it|RPG|rpg|[Ss]hooter|[Aa]dventure|[Rr]oguelike|[Mm]etroidvania|[Ss]im)\s+([A-Z][A-Za-z0-9'’&\-]+(?:\s+(?:of|the|and|in|on|to|for|II|III|IV|2|3|4|X|[A-Z][A-Za-z0-9'’&\-]+)){0,3})\b/;
  var dMatch = descRe.exec(headline + ' ' + String(summary || '').slice(0, 180));
  if (dMatch && dMatch[1] && isValidDynamicGameTitle_(dMatch[1])) {
    return formatDisplayGameTitle_(dMatch[1]);
  }

  return '';
}

function analyzeTopicSubject_(title, summary) {
  var headlineGame = matchCatalogInTextDirect_(title);
  var headlineRecognized = findRecognizedGameDirect_(title);
  var summaryGame = headlineGame ? null : matchCatalogInTextDirect_(summary);
  var summaryRecognized = headlineRecognized ? '' : findRecognizedGameDirect_(summary);

  // If the headline already focuses on another game (e.g. Ananta), never override with a summary comparison
  var matchedGame = headlineGame;
  var summaryOnlyGameMatch = false;
  if (!matchedGame && !headlineRecognized && summaryGame) {
    matchedGame = summaryGame;
    summaryOnlyGameMatch = true;
  }

  var recognizedTitle = headlineRecognized || (!headlineGame ? summaryRecognized : '');
  var dynamicGameTitle = (!matchedGame && !recognizedTitle)
    ? discoverDynamicGameFromHeadline_(title, summary)
    : '';

  var discoveredGameName = '';
  if (matchedGame && matchedGame.name) {
    discoveredGameName = matchedGame.name;
  } else if (recognizedTitle) {
    discoveredGameName = formatDisplayGameTitle_(recognizedTitle);
  } else if (dynamicGameTitle) {
    discoveredGameName = dynamicGameTitle;
  }

  var entityKey = '';
  if (matchedGame && matchedGame.slug) {
    entityKey = matchedGame.slug;
  } else if (discoveredGameName) {
    entityKey = discoveredGameName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  return {
    matchedGame: matchedGame,
    headlineGame: headlineGame,
    headlineRecognized: headlineRecognized,
    dynamicGameTitle: dynamicGameTitle,
    discoveredGameName: discoveredGameName,
    isDiscoveredOutsideCatalog: Boolean(!matchedGame && discoveredGameName),
    summaryGame: summaryGame,
    summaryOnlyGameMatch: summaryOnlyGameMatch,
    hasHeadlineGame: Boolean(headlineGame || headlineRecognized || dynamicGameTitle),
    hasAnyGame: Boolean(matchedGame || recognizedTitle || dynamicGameTitle),
    entityKey: entityKey,
  };
}

function matchGameInCatalog_(text) {
  return matchCatalogInTextDirect_(text);
}

function hasRecognizedVideoGame_(text) {
  return Boolean(findRecognizedGameDirect_(text));
}

function isMinecraftEngineeringNonNews_(title, summary) {
  var text = (String(title || '') + ' ' + String(summary || '')).toLowerCase();
  if (!containsPhrase_(text, 'minecraft')) return false;
  var hasEngineeringTerms = containsAnyPhrase_(text, [
    'working cpu',
    '8-bit cpu',
    '16-bit cpu',
    '32-bit cpu',
    'cpu in minecraft',
    'computer in minecraft',
    'processor in minecraft',
    'gpu in minecraft',
    'ram in minecraft',
    'alu in minecraft',
    'redstone cpu',
    'redstone computer',
    'risc-v',
    'turing complete',
    'logic gates',
    'runs doom',
    'running doom',
    'runs linux',
    'running linux',
    'neural network',
    'chatgpt inside',
    'llm inside',
    'calculator in minecraft',
    'built a computer',
    'working computer',
    'working processor',
    'working gpu',
    'inside minecraft',
  ]);
  if (!hasEngineeringTerms) return false;
  var hasCommunityOrOfficialAngle = containsAnyPhrase_(text, [
    'mojang',
    'minecraft live',
    'snapshot',
    'modpack',
    'curseforge',
    'modrinth',
    'official update',
    'patch notes',
  ]);
  return !hasCommunityOrOfficialAngle;
}

function isGpuRepairOrDiyExperiment_(title, summary) {
  var text = (String(title || '') + ' ' + String(summary || '')).toLowerCase();
  var mentionsGpuHardware = containsAnyPhrase_(text, [
    'rtx',
    'geforce',
    'radeon',
    'gpu',
    'graphics card',
    'vram',
    'pcb',
    'power connector',
  ]);
  if (!mentionsGpuHardware) return false;
  return containsAnyPhrase_(text, [
    'repair',
    'repairs',
    'repaired',
    'repairing',
    'rescue',
    'rescues',
    'rescued',
    'resurrect',
    'resurrects',
    'resurrected',
    'modder',
    'modification',
    'modified',
    'soldering',
    'desolder',
    'reball',
    'bga',
    'melted',
    'burned',
    'diy',
    'donor',
    'salvage',
    'salvaged',
    'dead card',
    'broken card',
    'burnt',
    'shorted',
    'corroded',
    'cracked',
    'resolder',
    'resoldered',
    'rebuilt',
    'back to life',
    'from the dead',
    'jumper wire',
    'shunt mod',
    'vram mod',
    'vram swap',
    'vram upgrade',
    'pcb swap',
    'nwrepair',
    'northridgefix',
    'krisfix',
  ]);
}

function hasComparativeGameFraming_(text) {
  var lower = String(text || '').toLowerCase();
  if (
    /\b(gta|grand theft auto|elden ring|zelda|dark souls|pokemon|minecraft|valorant|fortnite|pubg|genshin)(\s+(?:vi|6|v|5|online|ii|2|iii|3))?\s*[-\s]?(inspired|like|style|clone|rival|killer|esques?)\b/.test(
      lower
    )
  ) {
    return true;
  }
  if (
    /\b(inspired by|similar to|compared to|reminiscent of)\s+(?:a |an |the )?(gta|grand theft auto|elden ring|zelda|dark souls|pokemon|minecraft|valorant|fortnite|pubg)\b/.test(
      lower
    )
  ) {
    return true;
  }
  return false;
}

function isOrdinaryGameReviewOrRelease_(title, summary) {
  var headlineLower = String(title || '').toLowerCase();
  var text = (headlineLower + ' ' + String(summary || '')).toLowerCase();

  var looksLikeGameReviewOrRelease =
    /\breview\b/.test(headlineLower) ||
    containsAnyPhrase_(text, [
      'game review',
      'hands-on',
      'preview',
      'launch trailer',
      'release date',
      'dlc',
      'expansion',
    ]);
  if (!looksLikeGameReviewOrRelease) return false;

  var hasHardwareOrPerfTechFocus = containsAnyPhrase_(text, [
    'gaming gpu',
    'graphics card',
    'geforce rtx',
    'rtx 30',
    'rtx 40',
    'rtx 50',
    'radeon rx',
    'rx 7',
    'rx 8',
    'rx 9',
    'intel arc',
    'battlemage',
    'dlss',
    'fsr',
    'xess',
    'frame generation',
    'multi frame generation',
    'ray tracing',
    'path tracing',
    'frame pacing',
    'shader compilation',
    'digital foundry',
    'steam deck',
    'rog ally',
    'legion go',
    'msi claw',
    'gaming handheld',
    'handheld gaming',
    'gaming monitor',
    'qd-oled',
    'woled',
    'g-sync',
    'freesync',
    'gaming mouse',
    'gaming keyboard',
    'gaming headset',
    'gaming laptop',
    'gaming pc',
    'dualsense',
    'psvr2',
    'benchmark',
    'benchmarks',
    'teardown',
    'hardware specs',
    'pssr',
  ]);

  return !hasHardwareOrPerfTechFocus;
}

function isOfficialSource_(sourceTitle, sourceUrl) {
  var s = (String(sourceTitle || '') + ' ' + String(sourceUrl || '')).toLowerCase();
  return containsAnyPhrase_(s, OFFICIAL_GAMING_SOURCES);
}

function isReputableSource_(sourceTitle, sourceUrl) {
  var s = (String(sourceTitle || '') + ' ' + String(sourceUrl || '')).toLowerCase();
  return containsAnyPhrase_(s, REPUTABLE_SOURCE_TIER1) || containsAnyPhrase_(s, REPUTABLE_SOURCE_TIER2);
}

function getSourceTier_(sourceTitle, sourceUrl) {
  var s = (String(sourceTitle || '') + ' ' + String(sourceUrl || '')).toLowerCase();
  if (containsAnyPhrase_(s, REPUTABLE_SOURCE_TIER1)) return 1;
  if (containsAnyPhrase_(s, REPUTABLE_SOURCE_TIER2)) return 2;
  return 3;
}

function classifyPlatforms_(title, summary, sourceTitle, matchedGame, defaultCategory) {
  var textLower = (String(title || '') + ' ' + String(summary || '')).toLowerCase();
  var srcLower = String(sourceTitle || '').toLowerCase();
  var slug = matchedGame && matchedGame.slug ? matchedGame.slug : '';
  var platforms = [];
  var seen = {};

  function addPlat_(name) {
    if (!seen[name]) {
      seen[name] = true;
      platforms.push(name);
    }
  }

  if (
    containsAnyPhrase_(textLower, ['pc', 'steam', 'steam deck', 'epic games store', 'windows', 'pc port', 'rtx', 'radeon', 'dlss', 'fsr', 'gaming monitor']) ||
    srcLower.indexOf('pc gamer') !== -1 ||
    srcLower.indexOf('rock paper shotgun') !== -1 ||
    srcLower.indexOf('steam') !== -1 ||
    srcLower.indexOf("tom's hardware") !== -1 ||
    defaultCategory === 'PC Gaming'
  ) {
    addPlat_('PC');
  }

  if (
    containsAnyPhrase_(textLower, ['playstation', 'ps5', 'ps5 pro', 'ps4', 'ps plus', 'state of play', 'dualsense', 'psvr2']) ||
    srcLower.indexOf('playstation') !== -1 ||
    defaultCategory === 'PlayStation'
  ) {
    addPlat_('PlayStation');
  }

  if (
    containsAnyPhrase_(textLower, ['xbox', 'xbox series x', 'xbox series s', 'game pass', 'xbox game pass', 'xbox showcase']) ||
    srcLower.indexOf('xbox') !== -1 ||
    defaultCategory === 'Xbox'
  ) {
    addPlat_('Xbox');
  }

  if (
    containsAnyPhrase_(textLower, ['nintendo switch', 'switch 2', 'nintendo direct', 'nintendo', 'mario kart', 'zelda', 'metroid', 'splatoon', 'donkey kong']) ||
    srcLower.indexOf('nintendo life') !== -1
  ) {
    addPlat_('Nintendo Switch');
  }

  if (
    containsAnyPhrase_(textLower, ['android', 'google play', 'google play pass']) ||
    slug === 'pubg-mobile' ||
    slug === 'free-fire' ||
    slug === 'call-of-duty-mobile' ||
    slug === 'mobile-legends-bang-bang' ||
    slug === 'honor-of-kings'
  ) {
    addPlat_('Android');
  }

  if (
    containsAnyPhrase_(textLower, ['ios', 'iphone', 'ipad', 'app store', 'apple arcade']) ||
    slug === 'pubg-mobile' ||
    slug === 'free-fire' ||
    slug === 'call-of-duty-mobile' ||
    slug === 'mobile-legends-bang-bang' ||
    slug === 'honor-of-kings'
  ) {
    addPlat_('iOS');
  }

  var isMobileGeneral =
    platforms.length === 0 &&
    (defaultCategory === 'Mobile Gaming' ||
      srcLower.indexOf('pocket gamer') !== -1 ||
      containsAnyPhrase_(textLower, MOBILE_GAMING_SIGNALS));

  var primaryPlatform = 'Multi-Platform';
  if (isMobileGeneral) {
    primaryPlatform = 'Mobile (iOS / Android)';
  } else if (platforms.length === 0) {
    primaryPlatform = 'PC';
    addPlat_('PC');
  } else if (platforms.length === 1) {
    primaryPlatform = platforms[0];
  } else if (platforms.length === 2) {
    primaryPlatform = platforms[0] + ' / ' + platforms[1];
  } else {
    primaryPlatform = 'Multi-Platform';
  }

  return {
    primaryPlatform: primaryPlatform,
    platforms: platforms,
  };
}

function classifyGenre_(combinedText, matchedGame, domainBotId) {
  var lower = String(combinedText || '').toLowerCase();
  var slug = matchedGame && matchedGame.slug ? matchedGame.slug : '';

  if (
    slug === 'valorant' ||
    slug === 'counter-strike-2' ||
    slug === 'overwatch-2' ||
    slug === 'rainbow-six-siege' ||
    slug === 'marvel-rivals' ||
    slug === 'call-of-duty-mobile' ||
    containsAnyPhrase_(lower, ['fps', 'tactical shooter', 'first-person shooter', 'hero shooter', 'extraction shooter', 'escape from tarkov', 'helldivers', 'delta force', 'fragpunk', 'battlefield', 'call of duty', 'doom', 'metroid prime'])
  ) {
    return 'FPS & Tactical Shooter';
  }

  if (
    slug === 'fortnite' ||
    slug === 'pubg-battlegrounds' ||
    slug === 'pubg-mobile' ||
    slug === 'free-fire' ||
    slug === 'call-of-duty-warzone' ||
    slug === 'apex-legends' ||
    containsAnyPhrase_(lower, ['battle royale', 'algs', 'warzone', 'pubg', 'free fire'])
  ) {
    return 'Battle Royale';
  }

  if (
    slug === 'league-of-legends' ||
    slug === 'dota-2' ||
    slug === 'mobile-legends-bang-bang' ||
    slug === 'honor-of-kings' ||
    containsAnyPhrase_(lower, ['moba', 'wild rift', 'arena of valor', 'smite 2', 'deadlock', 'lck', 'lec', 'lcs', 'lpl', 'the international', 'mlbb'])
  ) {
    return 'MOBA';
  }

  if (
    slug === 'rocket-league' ||
    containsAnyPhrase_(lower, ['racing', 'sim racing', 'motorsport', 'forza', 'gran turismo', 'f1 2', 'iracing', 'assetto', 'mario kart', 'rally', 'drift', 'flight simulator'])
  ) {
    return 'Racing & Simulation';
  }

  if (
    slug === 'ea-sports-fc-26' ||
    slug === 'efootball' ||
    containsAnyPhrase_(lower, ['sports game', 'ea sports fc', 'efootball', 'football manager', 'nba 2k', 'mlb the show', 'madden', 'fc 26', 'rematch'])
  ) {
    return 'Sports';
  }

  if (
    containsAnyPhrase_(lower, ['fighting game', 'street fighter', 'tekken', 'mortal kombat', 'fatal fury', 'smash bros', 'guilty gear', 'capcom cup', 'evo '])
  ) {
    return 'Fighting';
  }

  if (
    slug === 'dead-by-daylight' ||
    containsAnyPhrase_(lower, ['horror', 'survival horror', 'resident evil', 'silent hill', 'alan wake', 'phasmophobia', 'dying light'])
  ) {
    return 'Horror & Adventure';
  }

  if (
    slug === 'minecraft' ||
    slug === 'rust' ||
    slug === 'ark-survival-ascended' ||
    slug === 'palworld' ||
    containsAnyPhrase_(lower, ['survival', 'sandbox', 'crafting', 'base building', 'subnautica', 'no man\'s sky', 'dune awakening', 'terraria'])
  ) {
    return 'Survival & Sandbox';
  }

  if (
    slug === 'clash-royale' ||
    slug === 'clash-of-clans' ||
    containsAnyPhrase_(lower, ['strategy', 'rts', 'real-time strategy', '4x', 'civilization', 'grand strategy', 'turn-based tactics', 'teamfight tactics', 'slay the spire'])
  ) {
    return 'Strategy & RTS';
  }

  if (
    slug === 'elden-ring' ||
    slug === 'genshin-impact' ||
    slug === 'honkai-star-rail' ||
    slug === 'wuthering-waves' ||
    slug === 'world-of-warcraft' ||
    slug === 'final-fantasy-xiv' ||
    containsAnyPhrase_(lower, ['rpg', 'jrpg', 'action rpg', 'mmorpg', 'mmo', 'soulslike', 'open-world rpg', 'baldur', 'cyberpunk', 'witcher', 'monster hunter', 'diablo', 'path of exile', 'clair obscur', 'kingdom come', 'oblivion'])
  ) {
    return 'RPG & MMORPG';
  }

  if (
    slug === 'among-us' ||
    containsAnyPhrase_(lower, ['indie', 'indie game', 'roguelike', 'roguelite', 'metroidvania', 'hollow knight', 'silksong', 'hades', 'stardew valley', 'balatro', 'blue prince', 'steam next fest', 'solo developer'])
  ) {
    return 'Indie';
  }

  if (
    slug === 'brawl-stars' ||
    slug === 'stumble-guys' ||
    slug === 'roblox' ||
    containsAnyPhrase_(lower, ['casual', 'puzzle', 'cozy game', 'deckbuilder', 'card game', 'pokemon tcg pocket', 'pokemon go', 'marvel snap', 'inzoi', 'fantasy life'])
  ) {
    return 'Casual & Puzzle';
  }

  if (domainBotId === 'techgamer') {
    return 'Gaming Hardware';
  }

  return 'Action & General';
}

function annotateTrendCorroboration_(validPool, nowMs) {
  for (var i = 0; i < validPool.length; i++) {
    var candA = validPool[i];
    var sourceSet = {};
    var primarySrcKey = String(candA.sourceTitle || '').toLowerCase().trim();
    if (primarySrcKey) sourceSet[primarySrcKey] = true;

    for (var j = 0; j < validPool.length; j++) {
      if (i === j) continue;
      var candB = validPool[j];
      var otherSrcKey = String(candB.sourceTitle || '').toLowerCase().trim();
      if (!otherSrcKey || otherSrcKey === primarySrcKey) continue;

      var entryB = {
        normTitle: candB._normTitle,
        tokens: candB._tokens,
        entityKey: candB._entityKey,
      };
      var sameEntity = Boolean(candA._entityKey && candB._entityKey && candA._entityKey === candB._entityKey);
      var related = false;
      if (sameEntity) {
        // Count multi-source reporting when two distinct outlets cover the same game with topic overlap
        if (findDuplicateReason_(candA._normTitle, candA._tokens, candA._entityKey, [entryB])) {
          related = true;
        }
      } else if (findDuplicateReason_(candA._normTitle, candA._tokens, '', [entryB])) {
        related = true;
      }

      if (related) {
        sourceSet[otherSrcKey] = true;
      }
    }

    candA.corroborationCount = Math.max(1, Object.keys(sourceSet).length);

    var tier = getSourceTier_(candA.sourceTitle, candA.sourceUrl);
    var official = isOfficialSource_(candA.sourceTitle, candA.sourceUrl);
    var lowerTitle = String(candA.title || '').toLowerCase();
    var isMajorShowcaseOrTournament =
      tier === 1 &&
      containsAnyPhrase_(lowerTitle, [
        'world championship',
        'major',
        'masters',
        'state of play',
        'nintendo direct',
        'xbox showcase',
        'summer game fest',
        'the game awards',
        'release date',
        'launches today',
        'patch notes',
      ]);

    if (candA.corroborationCount >= 2) {
      candA.trendLabel = 'corroborated_trend';
    } else if (official || isMajorShowcaseOrTournament) {
      candA.trendLabel = 'official_or_major_event';
    } else {
      candA.trendLabel = 'recent_gaming_news';
    }

    candA.qualityScore = computeTopicQualityScore_(candA, nowMs);
  }
}

function isValidForBotCategory_(botId, title, summary, sourceTitle, subjectInfo, platformInfo, genreTag) {
  var headlineLower = String(title || '').toLowerCase();
  var text = (headlineLower + ' ' + String(summary || '')).toLowerCase();
  var src = String(sourceTitle || '').toLowerCase();
  var matchedGame = subjectInfo.matchedGame;
  var hasHeadlineGame = subjectInfo.hasHeadlineGame;
  var hasAnyGame = subjectInfo.hasAnyGame;
  var hasGeneralGaming = containsAnyPhrase_(text, GENERAL_GAMING_SIGNALS);
  var sourceTier = getSourceTier_(sourceTitle, '');
  var isReputablePub = sourceTier <= 2;

  if (botId === 'esportsx') {
    var isEsportsSpecSource = containsAnyPhrase_(src, ESPORTS_SPECIALIST_SOURCES);
    var hasEsportsSignal = containsAnyPhrase_(text, ESPORTS_SIGNALS);
    var hasEsportsContext = containsAnyPhrase_(text, ESPORTS_CONTEXT_NOUNS);
    if (isEsportsSpecSource && (hasAnyGame || hasEsportsSignal) && hasEsportsContext) return true;
    if (hasEsportsSignal && hasCompetitiveSubject_(headlineLower, text, subjectInfo, isReputablePub) && hasEsportsContext) {
      return true;
    }
    return false;
  }

  if (botId === 'techgamer') {
    if (isGpuRepairOrDiyExperiment_(title, summary)) return false;
    if (isOrdinaryGameReviewOrRelease_(title, summary)) return false;

    var hasGpuTerm = containsAnyPhrase_(text, TECHGAMER_GPU_TERMS);
    var hasGpuGamingFocus = hasGpuTerm && containsAnyPhrase_(text, TECHGAMER_GPU_GAMING_QUALIFIERS);
    var hasNonGpuHardTech = containsAnyPhrase_(text, TECHGAMER_NON_GPU_HARD_SIGNALS);
    var hasPerfWithGame =
      containsAnyPhrase_(text, TECHGAMER_PERF_WITH_GAME_SIGNALS) &&
      (hasAnyGame || containsAnyPhrase_(text, ['gpu', 'geforce', 'radeon', 'pc gaming', 'pc gamer', 'steam deck', 'ps5', 'ps5 pro', 'xbox', 'nintendo switch', 'switch 2', 'gaming monitor', 'gaming pc']));
    var hasConsoleAndSpec =
      containsAnyPhrase_(text, TECHGAMER_CONSOLE_TERMS) &&
      containsAnyPhrase_(text, TECHGAMER_CONSOLE_SPEC_QUALIFIERS);

    return hasGpuGamingFocus || hasNonGpuHardTech || hasPerfWithGame || hasConsoleAndSpec;
  }

  if (botId === 'mobilearena') {
    var isMobileSpecSource = containsAnyPhrase_(src, MOBILE_SPECIALIST_SOURCES);
    var hasExclusiveMobileTitle = containsAnyPhrase_(text, MOBILE_EXCLUSIVE_SIGNALS);
    var hasMobileCatalogGame =
      Boolean(matchedGame) &&
      (matchedGame.slug === 'pubg-mobile' ||
        matchedGame.slug === 'free-fire' ||
        matchedGame.slug === 'call-of-duty-mobile' ||
        matchedGame.slug === 'mobile-legends-bang-bang' ||
        matchedGame.slug === 'honor-of-kings' ||
        matchedGame.slug === 'brawl-stars' ||
        matchedGame.slug === 'clash-royale' ||
        matchedGame.slug === 'clash-of-clans' ||
        matchedGame.slug === 'stumble-guys');
    var hasCrossPlatformMobileGame =
      Boolean(matchedGame) &&
      (matchedGame.slug === 'genshin-impact' ||
        matchedGame.slug === 'honkai-star-rail' ||
        matchedGame.slug === 'wuthering-waves' ||
        matchedGame.slug === 'roblox' ||
        matchedGame.slug === 'among-us');
    var hasMobileContext = containsAnyPhrase_(text, MOBILE_CONTEXT_QUALIFIERS);
    var hasMobileGamingPhrase = containsAnyPhrase_(text, [
      'mobile game',
      'mobile games',
      'mobile gaming',
      'mobile esports',
      'ios game',
      'android game',
      'apple arcade',
      'google play pass',
      'mobile port',
      'mobile version',
    ]);
    var hasConcreteMobileNews = containsAnyPhrase_(text, [
      'update',
      'patch',
      'release',
      'launches',
      'pre-registration',
      'beta',
      'esports',
      'tournament',
      'ios',
      'android',
      'app store',
      'google play',
    ]);

    // Comparative GTA-inspired/GTA-like fluff must NOT pass MobileArena without a true mobile game & mobile news
    if (
      (hasComparativeGameFraming_(headlineLower) || (hasComparativeGameFraming_(text) && !hasMobileContext)) &&
      !hasExclusiveMobileTitle &&
      !hasMobileCatalogGame
    ) {
      return false;
    }

    if (hasExclusiveMobileTitle || hasMobileCatalogGame) return true;
    if (hasCrossPlatformMobileGame && hasMobileContext) return true;
    if (isMobileSpecSource && (hasMobileGamingPhrase || (hasMobileContext && hasConcreteMobileNews) || (hasHeadlineGame && hasConcreteMobileNews))) return true;
    return hasMobileGamingPhrase && hasConcreteMobileNews && (hasAnyGame || isReputablePub);
  }

  // gamepulse: real video game releases, updates, patches, DLC, trailers, studios, indie & worldwide games
  if (containsAnyPhrase_(text, GAMEPULSE_INCIDENTAL_NON_NEWS_TERMS) && !isReputablePub) {
    return false;
  }

  var hasConcreteIndustrySignal = containsAnyPhrase_(text, [
    'patch',
    'patch notes',
    'hotfix',
    'update',
    'title update',
    'balance patch',
    'dlc',
    'expansion',
    'expansion pack',
    'release date',
    'launches',
    'closed beta',
    'open beta',
    'early access',
    'delayed',
    'delay',
    'roadmap',
    'pre-registration',
    'review',
  ]);

  if (hasComparativeGameFraming_(headlineLower) && !hasConcreteIndustrySignal) {
    return false;
  }

  var hasIndustrySignal = containsAnyPhrase_(text, GAMEPULSE_INDUSTRY_SIGNALS);
  var hasHeadlineIndustrySignal = containsAnyPhrase_(headlineLower, GAMEPULSE_INDUSTRY_SIGNALS);
  var hasStrongGamingGenreOrPlatform =
    Boolean(genreTag && genreTag !== 'Action & General' && genreTag !== 'Gaming Hardware') ||
    Boolean(platformInfo && platformInfo.platforms && platformInfo.platforms.length > 0 && containsAnyPhrase_(text, ['steam', 'ps5', 'xbox', 'nintendo switch', 'switch 2', 'game pass', 'ps plus', 'video game', 'indie']));

  // Tier 1/2 reputable gaming sources pass with any identified game OR industry/gaming/platform/genre signal
  if (
    isReputablePub &&
    (hasHeadlineGame ||
      (hasAnyGame && hasIndustrySignal) ||
      (hasGeneralGaming && hasHeadlineIndustrySignal) ||
      (hasStrongGamingGenreOrPlatform && hasIndustrySignal))
  ) {
    return true;
  }

  // Non-specialist / aggregator sources require BOTH headline game AND explicit gaming/industry grounding (never blind unfamiliar strings)
  if (
    hasHeadlineGame &&
    hasIndustrySignal &&
    !subjectInfo.summaryOnlyGameMatch &&
    (Boolean(matchedGame) || Boolean(subjectInfo.headlineRecognized) || hasGeneralGaming || hasStrongGamingGenreOrPlatform)
  ) {
    return true;
  }

  return false;
}

function hasCompetitiveSubject_(headlineLower, fullText, subjectInfo, isReputablePub) {
  if (subjectInfo.hasHeadlineGame) return true;
  if (containsAnyPhrase_(headlineLower, ['esports', 'vct', 'cs2', 'valorant', 'dota 2', 'league of legends', 'rocket league', 'overwatch', 'pubg mobile', 'mobile legends', 'rlcs', 'owcs', 'fncs', 'pmgc', 'iem', 'blast premier', 'pgl major'])) {
    return true;
  }
  return Boolean(subjectInfo.hasAnyGame && isReputablePub && containsAnyPhrase_(fullText, ['esports', 'pro player', 'esports team', 'esports roster']));
}

function validateAndRouteCandidate_(cfg, feedBotId, title, summary, sourceTitle, subjectInfo, platformInfo, genreTag) {
  var matchedGame = subjectInfo.matchedGame;
  var headlineLower = String(title || '').toLowerCase();
  var text = (headlineLower + ' ' + String(summary || '')).toLowerCase();

  // Block comparative-only hype headlines (e.g. "GTA-inspired world") unless headline is directly about a known game's patch/beta/DLC
  if (
    hasComparativeGameFraming_(headlineLower) &&
    (!subjectInfo.hasHeadlineGame ||
      !containsAnyPhrase_(headlineLower, [
        'patch notes',
        'closed beta',
        'open beta',
        'early access',
        'dlc',
        'expansion',
      ]))
  ) {
    return { ok: false, reason: 'comparative_game_comparison_only' };
  }

  var isMobileExclusiveMatch =
    Boolean(matchedGame) &&
    (matchedGame.slug === 'pubg-mobile' ||
      matchedGame.slug === 'free-fire' ||
      matchedGame.slug === 'call-of-duty-mobile' ||
      matchedGame.slug === 'mobile-legends-bang-bang' ||
      matchedGame.slug === 'honor-of-kings' ||
      matchedGame.slug === 'brawl-stars' ||
      matchedGame.slug === 'clash-royale' ||
      matchedGame.slug === 'clash-of-clans');

  if (
    hasAnyEnabledPersonaForDomain_(cfg, 'mobilearena') &&
    (feedBotId === 'mobilearena' || isMobileExclusiveMatch) &&
    isValidForBotCategory_('mobilearena', title, summary, sourceTitle, subjectInfo, platformInfo, genreTag)
  ) {
    return { ok: true, botId: 'mobilearena' };
  }

  // Ordinary game reviews & game releases (e.g. Switch 2 game reviews) must NOT go to TechGamer; route to GamePulse domain if valid
  if (feedBotId === 'techgamer' && isOrdinaryGameReviewOrRelease_(title, summary)) {
    if (hasAnyEnabledPersonaForDomain_(cfg, 'gamepulse') && isValidForBotCategory_('gamepulse', title, summary, sourceTitle, subjectInfo, platformInfo, genreTag)) {
      return { ok: true, botId: 'gamepulse' };
    }
    return { ok: false, reason: 'game_review_or_release_not_techgamer_hardware' };
  }

  if (hasAnyEnabledPersonaForDomain_(cfg, feedBotId) && isValidForBotCategory_(feedBotId, title, summary, sourceTitle, subjectInfo, platformInfo, genreTag)) {
    return { ok: true, botId: feedBotId };
  }

  // Allow cross-routing ONLY if the topic strictly qualifies for another enabled domain
  var crossOrder = ['esportsx', 'mobilearena', 'techgamer', 'gamepulse'];
  for (var i = 0; i < crossOrder.length; i++) {
    var targetBot = crossOrder[i];
    if (targetBot === feedBotId || !hasAnyEnabledPersonaForDomain_(cfg, targetBot)) continue;
    if (isValidForBotCategory_(targetBot, title, summary, sourceTitle, subjectInfo, platformInfo, genreTag)) {
      return { ok: true, botId: targetBot };
    }
  }

  if (containsAnyPhrase_(text, GAMEPULSE_INCIDENTAL_NON_NEWS_TERMS)) {
    return { ok: false, reason: 'incidental_game_mention' };
  }
  if (!subjectInfo.hasAnyGame && !containsAnyPhrase_(text, GENERAL_GAMING_SIGNALS)) {
    return { ok: false, reason: 'no_clear_gaming_subject' };
  }
  return { ok: false, reason: 'failed_' + feedBotId + '_validation' };
}

function computeTopicQualityScore_(candidate, nowMs) {
  var score = 0;
  var tier = getSourceTier_(candidate.sourceTitle, candidate.sourceUrl);
  var official = isOfficialSource_(candidate.sourceTitle, candidate.sourceUrl);

  if (tier === 1) score += 45;
  else if (tier === 2) score += 28;
  else score += 0;

  if (official) score += 12;
  if (!candidate._isAggregator) score += 15;
  else if (tier === 3) score -= 12;

  if (candidate.corroborationCount && candidate.corroborationCount > 1) {
    score += Math.min(20, (candidate.corroborationCount - 1) * 10);
  }

  if (candidate._subjectInfo && candidate._subjectInfo.hasHeadlineGame) {
    score += 18;
  } else if (candidate.gameSlug || candidate._entityKey) {
    score += 10;
  }

  if (candidate.gameSlug) score += 6;
  else if (candidate.gameName) score += 4;

  if (containsAnyPhrase_(String(candidate.title || '').toLowerCase(), GAMEPULSE_INDUSTRY_SIGNALS)) {
    score += 8;
  }

  if (candidate.summary && candidate.summary.length >= 60) score += 6;

  var ageHours = candidate.publishedMs > 0 ? (nowMs - candidate.publishedMs) / (60 * 60 * 1000) : 72;
  if (ageHours <= 12) score += 16;
  else if (ageHours <= 24) score += 10;
  else if (ageHours <= 48) score += 5;
  else score += 1;

  return score;
}

function resolveCategoryForBot_(botId, defaultCategory, matchedGame, combinedText) {
  var lower = String(combinedText || '').toLowerCase();
  if (botId === 'esportsx' || botId === 'nexusstrike') return 'Esports';
  if (botId === 'techgamer' || botId === 'techvortex' || botId === 'pixelrift') return 'PC Gaming';
  if (botId === 'mobilearena' || botId === 'mobileninja') return 'Mobile Gaming';
  if (botId === 'strategycore') return 'Game Help & Guides';
  if (botId === 'consolesphere') {
    if (containsAnyPhrase_(lower, ['xbox', 'game pass', 'xbox series x', 'xbox series s'])) return 'Xbox';
    if (containsAnyPhrase_(lower, ['ps5', 'ps4', 'playstation', 'state of play', 'ps plus'])) return 'PlayStation';
    return 'Gaming News';
  }
  if (matchedGame && (matchedGame.slug === 'pubg-mobile' || matchedGame.slug === 'free-fire' || matchedGame.slug === 'call-of-duty-mobile')) {
    return 'Mobile Gaming';
  }
  if (botId === 'questhunter' || botId === 'driftzone' || botId === 'retrobyte' || botId === 'battleforge') {
    return defaultCategory || 'General Gaming';
  }
  return defaultCategory || 'Gaming News';
}

function escapeRegExp_(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsPhrase_(lowerText, phrase) {
  var p = String(phrase || '').toLowerCase().trim();
  if (!p) return false;
  var pattern = new RegExp('(^|[^a-z0-9])' + escapeRegExp_(p) + '($|[^a-z0-9])');
  return pattern.test(lowerText);
}

function containsAnyPhrase_(lowerText, phrases) {
  for (var i = 0; i < phrases.length; i++) {
    if (containsPhrase_(lowerText, phrases[i])) return true;
  }
  return false;
}

function containsAny_(text, keywords) {
  return containsAnyPhrase_(String(text || '').toLowerCase(), keywords);
}

function isSafeHttps_(url) {
  return typeof url === 'string' && /^https:\/\/[a-z0-9.-]+/i.test(url.trim());
}

function cleanHtmlText_(raw) {
  return String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getChildText_(parent, name) {
  var child = parent.getChild(name);
  return child ? child.getText() || '' : '';
}

function getChildTextNs_(parent, name, ns) {
  var child = parent.getChild(name, ns);
  return child ? child.getText() || '' : '';
}

function computeQuotaStatus_(urlFetchCallsToday) {
  if (urlFetchCallsToday >= 19500) return 'exceeded';
  if (urlFetchCallsToday >= BOT_URLFETCH_QUOTA_WARNING) return 'warning';
  return 'ok';
}

function clampInt_(val, minVal, maxVal) {
  return Math.min(maxVal, Math.max(minVal, Math.round(val)));
}

function botStrVal_(v) {
  return { stringValue: String(v || '') };
}

function botTsVal_(iso) {
  var d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  return { timestampValue: d.toISOString() };
}

function readStrField_(field) {
  return field && typeof field.stringValue === 'string' ? field.stringValue : '';
}

function readBoolField_(field, fallback) {
  return field && typeof field.booleanValue === 'boolean' ? field.booleanValue : fallback;
}

function readIntField_(field, fallback) {
  if (!field || field.integerValue === undefined) return fallback;
  var parsed = parseInt(field.integerValue, 10);
  return isNaN(parsed) ? fallback : parsed;
}

function safeParseBotJson_(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}
