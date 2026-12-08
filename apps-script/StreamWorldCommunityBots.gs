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
 * 2. Collects free public gaming RSS/Atom feeds via `UrlFetchApp` + `XmlService` (zero paid APIs).
 * 3. Deduplicates topics deterministically (SHA-256 topicId + URL + normalized title similarity),
 *    rejects stale (>72h) or spam/irrelevant items, and matches StreamWorld's 40-game catalog.
 * 4. Publishes transparent discussion posts with `isBot: true`, `botLabel: "AI Bot"`, and source
 *    attribution (`sourceTitle`, `sourceUrl`, `sourcePublishedAt`). Falls back to approved
 *    "General Discussion" evergreen prompts ONLY if zero fresh topics pass (never claims news).
 * 5. Adds contextual, non-repetitive bot replies up to `maxBotRepliesPerThread` (hard cap 3).
 *    Never adds fake likes, fake reviews, fake human accounts, or replies to self.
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
var BOT_HARD_MAX_REPLIES_PER_THREAD = 3;
var BOT_MAX_POSTS_PER_DAY_CAP = 12;
var BOT_MAX_REPLIES_PER_DAY_CAP = 12;
var BOT_URLFETCH_QUOTA_WARNING = 15000;

/**
 * 4 Transparent StreamWorld Community Bot Personas.
 * Never impersonate humans; always carry `isBot: true` and `botLabel: "AI Bot"`.
 */
var BOT_PERSONAS = {
  gamepulse: {
    botId: 'gamepulse',
    authorUid: 'bot_gamepulse',
    username: 'GamePulse_Bot',
    displayName: 'GamePulse',
    label: 'AI Bot',
    primaryCategory: 'Gaming News',
    accentHex: '#8B5CF6',
  },
  esportsx: {
    botId: 'esportsx',
    authorUid: 'bot_esportsx',
    username: 'EsportsX_Bot',
    displayName: 'EsportsX',
    label: 'AI Bot',
    primaryCategory: 'Esports',
    accentHex: '#3B82F6',
  },
  techgamer: {
    botId: 'techgamer',
    authorUid: 'bot_techgamer',
    username: 'TechGamer_Bot',
    displayName: 'TechGamer',
    label: 'AI Bot',
    primaryCategory: 'PC Gaming',
    accentHex: '#10B981',
  },
  mobilearena: {
    botId: 'mobilearena',
    authorUid: 'bot_mobilearena',
    username: 'MobileArena_Bot',
    displayName: 'MobileArena',
    label: 'AI Bot',
    primaryCategory: 'Mobile Gaming',
    accentHex: '#F59E0B',
  },
};

/**
 * Free public gaming RSS/Atom feeds (no API keys, no paid subscriptions).
 * ~8 UrlFetch calls per daily run (< 0.05% of Google Apps Script 20,000/day free quota).
 */
var BOT_RSS_FEEDS = [
  {
    botId: 'gamepulse',
    sourceTitle: 'PC Gamer News',
    url: 'https://www.pcgamer.com/rss/',
    defaultCategory: 'Gaming News',
  },
  {
    botId: 'gamepulse',
    sourceTitle: 'Google News — Gaming',
    url: 'https://news.google.com/rss/search?q=%22video+game%22+OR+%22PC+gaming%22+OR+%22patch+notes%22+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Gaming News',
  },
  {
    botId: 'esportsx',
    sourceTitle: 'Google News — Esports',
    url: 'https://news.google.com/rss/search?q=esports+OR+VCT+OR+%22CS2+Major%22+OR+%22League+of+Legends+esports%22+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Esports',
  },
  {
    botId: 'esportsx',
    sourceTitle: 'Google News — Competitive Gaming',
    url: 'https://news.google.com/rss/search?q=%22esports+tournament%22+OR+%22Dota+2+esports%22+OR+%22ALGS%22+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Esports',
  },
  {
    botId: 'techgamer',
    sourceTitle: "Tom's Hardware",
    url: 'https://www.tomshardware.com/feeds/all',
    defaultCategory: 'PC Gaming',
  },
  {
    botId: 'techgamer',
    sourceTitle: 'Google News — Gaming Hardware',
    url: 'https://news.google.com/rss/search?q=%22gaming+GPU%22+OR+DLSS+OR+FSR+OR+%22Steam+Deck%22+OR+PS5+performance+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'PC Gaming',
  },
  {
    botId: 'mobilearena',
    sourceTitle: 'Pocket Gamer',
    url: 'https://www.pocketgamer.com/rss/',
    defaultCategory: 'Mobile Gaming',
  },
  {
    botId: 'mobilearena',
    sourceTitle: 'Google News — Mobile Gaming',
    url: 'https://news.google.com/rss/search?q=%22PUBG+Mobile%22+OR+%22Free+Fire%22+OR+%22COD+Mobile%22+OR+%22Mobile+Legends%22+when:2d&hl=en-US&gl=US&ceid=US:en',
    defaultCategory: 'Mobile Gaming',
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
    {
      title: 'Co-op squad night vs. solo story immersion — what are you playing this week?',
      body: 'Every player balances competitive squad sessions and solo adventures differently. Which title has been dominating your free time this week, and would you recommend it to fellow StreamWorld players?',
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
    {
      title: 'Ranked solo queue vs. coordinated 5-stack: how do you climb consistently?',
      body: 'Whether you play tactical shooters or 5v5 MOBAs, team comms and role flexibility change everything. What habits helped your ranked win rate improve the most?',
      category: 'Esports',
      gameSlug: 'counter-strike-2',
      gameName: 'Counter-Strike 2',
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
    {
      title: 'Mouse sensitivity, controller deadzones, and audio EQ: what tweak helped most?',
      body: 'Hardware upgrades help, but clean ergonomic settings and audio clarity often make a bigger difference in competitive play. Share the peripheral or settings change you wish you tried sooner.',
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
    {
      title: 'Best quick-match mobile games when you only have 15 minutes to spare?',
      body: 'Not every session needs a marathon grind. Between mobile MOBAs, Clash Royale, Brawl Stars, and fast battle royale drops, which game gives you the most fun per short session?',
      category: 'Mobile Gaming',
      gameSlug: 'call-of-duty-mobile',
      gameName: 'Call of Duty Mobile',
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
  { slug: 'pubg-mobile', name: 'PUBG Mobile', terms: ['pubg mobile', 'pubgm', 'bgmi'] },
  { slug: 'free-fire', name: 'Free Fire', terms: ['free fire', 'garena free fire'] },
  { slug: 'call-of-duty-warzone', name: 'Call of Duty Warzone', terms: ['warzone', 'call of duty warzone', 'cod warzone'] },
  { slug: 'call-of-duty-mobile', name: 'Call of Duty Mobile', terms: ['call of duty mobile', 'cod mobile', 'codm'] },
  { slug: 'counter-strike-2', name: 'Counter-Strike 2', terms: ['counter-strike 2', 'counter strike 2', 'cs2'] },
  { slug: 'valorant', name: 'VALORANT', terms: ['valorant', 'vct'] },
  { slug: 'league-of-legends', name: 'League of Legends', terms: ['league of legends', 'lck', 'lec', 'lcs'] },
  { slug: 'dota-2', name: 'Dota 2', terms: ['dota 2'] },
  { slug: 'mobile-legends-bang-bang', name: 'Mobile Legends: Bang Bang', terms: ['mobile legends', 'mlbb'] },
  { slug: 'honor-of-kings', name: 'Honor of Kings', terms: ['honor of kings'] },
  { slug: 'apex-legends', name: 'Apex Legends', terms: ['apex legends', 'algs'] },
  { slug: 'overwatch-2', name: 'Overwatch 2', terms: ['overwatch 2', 'owcs'] },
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

var IRRELEVANT_KEYWORDS = [
  'casino',
  'sportsbook',
  'slot machine',
  'promo code',
  'crypto presale',
  'airdrop',
  'betting odds',
  'onlyfans',
  'porn',
  'gambling',
  'loan',
  'mortgage',
];

var HARDWARE_KEYWORDS = ['gpu', 'rtx', 'radeon', 'ryzen', 'intel', 'dlss', 'fsr', 'fps', 'cpu', 'ssd', 'monitor', 'steam deck', 'ps5', 'xbox', 'nintendo', 'benchmark', 'frame'];
var ESPORTS_KEYWORDS = ['esports', 'tournament', 'championship', 'major', 'qualifier', 'playoffs', 'roster', 'vct', 'algs', 'rlcs', 'lck', 'lec', 'finals', 'mpl'];
var MOBILE_KEYWORDS = ['mobile', 'android', 'ios', 'pubg mobile', 'free fire', 'cod mobile', 'codm', 'mobile legends', 'brawl stars', 'clash royale', 'clash of clans', 'honor of kings'];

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
 * Safe dry-run test: fetches RSS feeds, evaluates freshness/relevance/dedup, and logs results
 * WITHOUT writing posts, comments, or updating daily post counters.
 */
function testTopicFetchDryRun() {
  var projectId = getBotProjectId_();
  var cfg = fetchBotConfig_(projectId);
  var dedupIndex = loadExistingDedupIndex_(projectId);
  var fetchResult = collectDailyRssTopics_(cfg, dedupIndex);
  Logger.log(
    'Dry run summary: urlFetchCalls=' +
      fetchResult.urlFetchCalls +
      ', accepted=' +
      fetchResult.accepted.length +
      ', rejected=' +
      fetchResult.rejected.length +
      ', errors=' +
      fetchResult.errors.length
  );
  for (var i = 0; i < fetchResult.accepted.length; i++) {
    Logger.log('ACCEPTED [' + fetchResult.accepted[i].botId + ']: ' + fetchResult.accepted[i].title);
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
    var dedupIndex = loadExistingDedupIndex_(projectId);
    var rssResult = collectDailyRssTopics_(cfg, dedupIndex);
    urlFetchCalls += rssResult.urlFetchCalls;
    errors = errors.concat(rssResult.errors);

    // 1. Persist collected & rejected topic logs (bounded to 24 docs/run to keep Spark writes tiny)
    var topicDocsToWrite = rssResult.accepted.slice(0, 12).concat(rssResult.rejected.slice(0, 12));
    topicsCollected = rssResult.accepted.length;

    var remainingPostBudget = Math.max(0, cfg.dailyPostLimit - cfg.postsCreatedToday);
    var selectedTopicsByBot = pickTopicsForEnabledBots_(cfg, rssResult.accepted, remainingPostBudget);

    // Evergreen General Discussion fallback ONLY if zero real RSS topics matched and 0 posts exist today
    if (
      selectedTopicsByBot.length === 0 &&
      cfg.postsCreatedToday === 0 &&
      remainingPostBudget > 0
    ) {
      var fallbackPick = buildEvergreenFallbackTopic_(cfg, todayStr, dedupIndex);
      if (fallbackPick) {
        selectedTopicsByBot.push(fallbackPick);
        topicDocsToWrite.push(fallbackPick);
        topicsCollected += 1;
      }
    }

    // 2. Publish bot posts (max 1 post per active persona per daily run, strictly within dailyPostLimit)
    var postWrites = [];
    for (var p = 0; p < selectedTopicsByBot.length; p++) {
      var topic = selectedTopicsByBot[p];
      var persona = BOT_PERSONAS[topic.botId];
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
            authorAvatarUrl: botStrVal_(''),
            isBot: { booleanValue: true },
            botId: botStrVal_(persona.botId),
            botLabel: botStrVal_('AI Bot'),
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
        nowIso
      );
      repliesCreated = replyResult.repliesCreated;
      errors = errors.concat(replyResult.errors);
    }

    var totalTopicsToday = cfg.topicsCollectedToday + topicsCollected;
    var totalPostsToday = cfg.postsCreatedToday + postsCreated;
    var totalRepliesToday = cfg.repliesCreatedToday + repliesCreated;
    var fetchStatus = errors.length > 0 ? (postsCreated > 0 || topicsCollected > 0 ? 'partial' : 'error') : 'success';
    var errorMsg = errors.length > 0 ? errors.slice(0, 3).join(' | ').slice(0, 350) : '';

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
    });

    logBotActivity_(
      projectId,
      todayStr,
      'topic_fetch',
      'system',
      'Daily run finished: ' +
        topicsCollected +
        ' accepted topics, ' +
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
  var accepted = [];
  var rejected = [];
  var errors = [];
  var urlFetchCalls = 0;
  var runSeenHashes = {};
  var nowMs = new Date().getTime();
  var maxAgeMs = BOT_TOPIC_MAX_AGE_HOURS * 60 * 60 * 1000;

  for (var f = 0; f < BOT_RSS_FEEDS.length; f++) {
    var feed = BOT_RSS_FEEDS[f];
    if (!cfg.bots[feed.botId]) continue;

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
      for (var i = 0; i < Math.min(entries.length, 8); i++) {
        var entry = entries[i];
        if (!entry.title || !entry.link || !isSafeHttps_(entry.link)) continue;

        var topicId = computeTopicHash_(entry.title, entry.link);
        var normTitle = normalizeTitleForDedup_(entry.title);
        var matchedGame = matchGameInCatalog_(entry.title + ' ' + entry.summary);
        var routedBotId = assignPersonaForTopic_(feed.botId, entry.title, entry.summary, matchedGame);
        var category = resolveCategoryForBot_(routedBotId, feed.defaultCategory, matchedGame);

        var candidate = {
          topicId: topicId,
          title: entry.title.slice(0, 160),
          summary: entry.summary.slice(0, 400),
          sourceTitle: entry.sourceTitle || feed.sourceTitle,
          sourceUrl: entry.link.slice(0, 480),
          publishedAtIso: entry.publishedAtIso || '',
          category: category,
          botId: routedBotId,
          gameSlug: matchedGame ? matchedGame.slug : '',
          gameName: matchedGame ? matchedGame.name : '',
          isEvergreen: false,
          status: 'collected',
          usedPostId: '',
        };

        // 1. Freshness check (reject > 72 hours)
        if (entry.publishedMs > 0 && nowMs - entry.publishedMs > maxAgeMs) {
          candidate.status = 'rejected_stale';
          rejected.push(candidate);
          continue;
        }

        // 2. Spam / irrelevant check
        if (isIrrelevantTopic_(entry.title + ' ' + entry.summary)) {
          candidate.status = 'rejected_irrelevant';
          rejected.push(candidate);
          continue;
        }

        // 3. Deduplication check against Firestore + current run
        if (
          runSeenHashes[topicId] ||
          dedupIndex.topicIds[topicId] ||
          dedupIndex.urls[entry.link] ||
          isSimilarToExisting_(normTitle, dedupIndex.titles)
        ) {
          candidate.status = 'rejected_duplicate';
          rejected.push(candidate);
          continue;
        }

        runSeenHashes[topicId] = true;
        dedupIndex.titles.push(normTitle);
        accepted.push(candidate);
      }
    } catch (err) {
      errors.push(feed.sourceTitle + ': ' + String(err).slice(0, 120));
    }
  }

  return {
    accepted: accepted,
    rejected: rejected,
    errors: errors,
    urlFetchCalls: urlFetchCalls,
  };
}

function parseRssOrAtomItems_(xmlText, defaultSourceTitle) {
  var items = [];
  if (!xmlText) return items;

  try {
    var doc = XmlService.parse(xmlText);
    var root = doc.getRootElement();
    var rootName = root.getName().toLowerCase();

    if (rootName === 'rss') {
      var channel = root.getChild('channel');
      if (!channel) return items;
      var rssItems = channel.getChildren('item');
      for (var i = 0; i < rssItems.length; i++) {
        var el = rssItems[i];
        var title = cleanHtmlText_(getChildText_(el, 'title'));
        var link = getChildText_(el, 'link').trim();
        var desc = cleanHtmlText_(getChildText_(el, 'description'));
        var pubRaw = getChildText_(el, 'pubDate');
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
        var linkEl = entry.getChild('link', ns);
        var aLink = linkEl && linkEl.getAttribute('href') ? linkEl.getAttribute('href').getValue().trim() : '';
        var aSummary = cleanHtmlText_(
          getChildTextNs_(entry, 'summary', ns) || getChildTextNs_(entry, 'content', ns)
        );
        var aDateRaw = getChildTextNs_(entry, 'updated', ns) || getChildTextNs_(entry, 'published', ns);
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

function pickTopicsForEnabledBots_(cfg, acceptedTopics, maxPosts) {
  var picks = [];
  var botOrder = ['gamepulse', 'esportsx', 'techgamer', 'mobilearena'];
  var usedIds = {};

  for (var b = 0; b < botOrder.length; b++) {
    if (picks.length >= maxPosts) break;
    var botId = botOrder[b];
    if (!cfg.bots[botId]) continue;

    for (var t = 0; t < acceptedTopics.length; t++) {
      var topic = acceptedTopics[t];
      if (!usedIds[topic.topicId] && topic.botId === botId) {
        usedIds[topic.topicId] = true;
        picks.push(topic);
        break;
      }
    }
  }
  return picks;
}

function buildEvergreenFallbackTopic_(cfg, todayStr, dedupIndex) {
  var botOrder = ['gamepulse', 'esportsx', 'techgamer', 'mobilearena'];
  var dayIndex = Math.floor(new Date(todayStr + 'T00:00:00Z').getTime() / 86400000);

  for (var offset = 0; offset < botOrder.length; offset++) {
    var botId = botOrder[(dayIndex + offset) % botOrder.length];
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
    esportsx: 'How do you see this impacting upcoming brackets, team prep, or ranked meta?',
    techgamer: 'Are you seeing smooth performance gains on your setup, or holding off before tweaking/upgrading?',
    mobilearena: 'Mobile players: does this change your daily squad rotation, loadout, or ranked grind?',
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

function generateBoundedBotReplies_(projectId, cfg, remainingReplyBudget, todayStr, nowIso) {
  var repliesCreated = 0;
  var errors = [];
  var maxPerThread = Math.min(BOT_HARD_MAX_REPLIES_PER_THREAD, Math.max(1, cfg.maxBotRepliesPerThread));

  var recentPosts = queryRecentPublishedPosts_(projectId, 16);
  var botOrder = ['esportsx', 'techgamer', 'mobilearena', 'gamepulse'];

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
    var chosenPersona = pickReplyPersona_(cfg, post, botAlreadyInThread, botOrder);
    if (!chosenPersona) continue;

    var replyBody = buildPersonaReply_(chosenPersona, post, actualBotReplyCount);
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
              authorAvatarUrl: botStrVal_(''),
              isBot: { booleanValue: true },
              botId: botStrVal_(chosenPersona.botId),
              botLabel: botStrVal_('AI Bot'),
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

function pickReplyPersona_(cfg, post, botAlreadyInThread, botOrder) {
  var text = (post.title + ' ' + post.category + ' ' + post.gameName).toLowerCase();
  var preferredOrder = botOrder.slice();

  if (post.category === 'Mobile Gaming' || containsAny_(text, MOBILE_KEYWORDS)) {
    preferredOrder = ['mobilearena', 'gamepulse', 'esportsx', 'techgamer'];
  } else if (post.category === 'Esports' || containsAny_(text, ESPORTS_KEYWORDS)) {
    preferredOrder = ['esportsx', 'gamepulse', 'techgamer', 'mobilearena'];
  } else if (post.category === 'PC Gaming' || containsAny_(text, HARDWARE_KEYWORDS)) {
    preferredOrder = ['techgamer', 'gamepulse', 'esportsx', 'mobilearena'];
  }

  for (var i = 0; i < preferredOrder.length; i++) {
    var botId = preferredOrder[i];
    if (!cfg.bots[botId]) continue;
    var persona = BOT_PERSONAS[botId];
    if (post.authorUid === persona.authorUid) continue;
    if (botAlreadyInThread[persona.authorUid]) continue;
    return persona;
  }
  return null;
}

function buildPersonaReply_(persona, post, variantSeed) {
  var gameLabel = post.gameName ? post.gameName : (post.category || 'this topic');
  var pools = {
    gamepulse: [
      'Keeping an eye on how players react to ' + gameLabel + ' over the next few days — community feedback usually shapes the follow-up tuning patches.',
      'Good discussion starter around ' + gameLabel + '. Curious whether most StreamWorld players prefer steady balance tweaks or larger seasonal drops.',
    ],
    esportsx: [
      'From a competitive standpoint, changes around ' + gameLabel + ' usually ripple into ranked bans and tournament scrims pretty quickly.',
      'Consistency under pressure matters most here — it will be interesting to see which squads adapt fastest in ' + gameLabel + '.',
    ],
    techgamer: [
      'Worth checking frame-time stability and background shader caching whenever a new ' + gameLabel + ' patch rolls out — smooth pacing beats raw peak FPS.',
      'For anyone tuning ' + gameLabel + ' settings, locking a stable refresh-rate cap and keeping thermals cool usually feels way better in longer sessions.',
    ],
    mobilearena: [
      'Touch layout comfort and stable ping make a huge difference in ' + gameLabel + ' — especially during late-circle fights.',
      'Mobile players always find smart workarounds quickly; curious what sensitivity or device setups are working best for ' + gameLabel + ' right now.',
    ],
  };

  var options = pools[persona.botId] || pools.gamepulse;
  return options[variantSeed % options.length];
}

// ---------------------------------------------------------------------------
// Firestore REST Helpers (App Engine / Apps Script IAM OAuth, zero API keys)
// ---------------------------------------------------------------------------

function fetchBotConfig_(projectId) {
  var defaults = {
    masterEnabled: true,
    paused: false,
    bots: { gamepulse: true, esportsx: true, techgamer: true, mobilearena: true },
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

  return {
    masterEnabled: readBoolField_(fields.masterEnabled, true),
    paused: readBoolField_(fields.paused, false),
    bots: {
      gamepulse: readBoolField_(botsMap.gamepulse, true),
      esportsx: readBoolField_(botsMap.esportsx, true),
      techgamer: readBoolField_(botsMap.techgamer, true),
      mobilearena: readBoolField_(botsMap.mobilearena, true),
    },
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

  commitBotWrites_(projectId, [
    {
      update: {
        name: buildBotDocName_(projectId, BOT_CONFIG_COLLECTION, BOT_CONFIG_DOC_ID),
        fields: {
          lastTopicFetchAt: botTsVal_(stats.lastTopicFetchAt),
          lastTopicFetchStatus: botStrVal_(stats.lastTopicFetchStatus),
          lastRunDate: botStrVal_(stats.lastRunDate),
          topicsCollectedToday: { integerValue: String(stats.topicsCollectedToday || 0) },
          postsCreatedToday: { integerValue: String(stats.postsCreatedToday || 0) },
          repliesCreatedToday: { integerValue: String(stats.repliesCreatedToday || 0) },
          urlFetchCallsToday: { integerValue: String(stats.urlFetchCallsToday || 0) },
          lastErrorMessage: botStrVal_(stats.lastErrorMessage || ''),
          lastQuotaStatus: botStrVal_(stats.lastQuotaStatus || 'ok'),
        },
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

function loadExistingDedupIndex_(projectId) {
  var topicIds = {};
  var urls = {};
  var titles = [];

  var topicRows = runFirestoreQuery_(projectId, null, {
    from: [{ collectionId: BOT_TOPICS_COLLECTION }],
    orderBy: [{ field: { fieldPath: 'retrievedAt' }, direction: 'DESCENDING' }],
    limit: 100,
  });

  for (var i = 0; i < topicRows.length; i++) {
    var f = topicRows[i].fields;
    var tid = readStrField_(f.topicId) || topicRows[i].docId;
    var url = readStrField_(f.sourceUrl);
    var title = readStrField_(f.title);
    if (tid) topicIds[tid] = true;
    if (url) urls[url] = true;
    if (title) titles.push(normalizeTitleForDedup_(title));
  }

  var recentPosts = queryRecentPublishedPosts_(projectId, 20);
  for (var p = 0; p < recentPosts.length; p++) {
    if (recentPosts[p].sourceUrl) urls[recentPosts[p].sourceUrl] = true;
    if (recentPosts[p].title) titles.push(normalizeTitleForDedup_(recentPosts[p].title));
  }

  return { topicIds: topicIds, urls: urls, titles: titles };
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
      title: readStrField_(f.title),
      category: readStrField_(f.category),
      gameSlug: readStrField_(f.gameSlug),
      gameName: readStrField_(f.gameName),
      sourceUrl: readStrField_(f.sourceUrl),
      topicId: readStrField_(f.topicId),
      botReplyCount: readIntField_(f.botReplyCount, 0),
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
  var input = normalizeTitleForDedup_(title) + '|' + String(url || '').trim().toLowerCase();
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    var h = b.toString(16);
    hex += h.length === 1 ? '0' + h : h;
  }
  return 'topic_' + hex.slice(0, 32);
}

function normalizeTitleForDedup_(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSimilarToExisting_(normTitle, existingTitles) {
  if (!normTitle) return false;
  var tokensA = normTitle.split(' ');
  var setA = {};
  var countA = 0;
  for (var a = 0; a < tokensA.length; a++) {
    if (tokensA[a].length >= 3 && !setA[tokensA[a]]) {
      setA[tokensA[a]] = true;
      countA += 1;
    }
  }
  if (countA === 0) return false;

  for (var i = 0; i < existingTitles.length; i++) {
    var other = existingTitles[i];
    if (other === normTitle) return true;
    var tokensB = other.split(' ');
    var setB = {};
    var countB = 0;
    var intersection = 0;
    for (var b = 0; b < tokensB.length; b++) {
      var tok = tokensB[b];
      if (tok.length >= 3 && !setB[tok]) {
        setB[tok] = true;
        countB += 1;
        if (setA[tok]) intersection += 1;
      }
    }
    var union = countA + countB - intersection;
    if (union > 0 && intersection / union >= 0.72) {
      return true;
    }
  }
  return false;
}

function matchGameInCatalog_(text) {
  var lower = ' ' + String(text || '').toLowerCase() + ' ';
  for (var i = 0; i < BOT_GAME_CATALOG.length; i++) {
    var game = BOT_GAME_CATALOG[i];
    for (var t = 0; t < game.terms.length; t++) {
      if (lower.indexOf(game.terms[t]) !== -1) {
        return game;
      }
    }
  }
  return null;
}

function assignPersonaForTopic_(feedBotId, title, summary, matchedGame) {
  var text = (title + ' ' + summary).toLowerCase();
  if (matchedGame && (matchedGame.slug === 'pubg-mobile' || matchedGame.slug === 'free-fire' || matchedGame.slug === 'call-of-duty-mobile' || matchedGame.slug === 'mobile-legends-bang-bang' || matchedGame.slug === 'honor-of-kings' || matchedGame.slug === 'brawl-stars' || matchedGame.slug === 'clash-royale' || matchedGame.slug === 'clash-of-clans')) {
    return 'mobilearena';
  }
  if (containsAny_(text, MOBILE_KEYWORDS)) return 'mobilearena';
  if (containsAny_(text, ESPORTS_KEYWORDS)) return 'esportsx';
  if (containsAny_(text, HARDWARE_KEYWORDS)) return 'techgamer';
  return feedBotId || 'gamepulse';
}

function resolveCategoryForBot_(botId, defaultCategory, matchedGame) {
  if (botId === 'esportsx') return 'Esports';
  if (botId === 'techgamer') return 'PC Gaming';
  if (botId === 'mobilearena') return 'Mobile Gaming';
  if (matchedGame && (matchedGame.slug === 'pubg-mobile' || matchedGame.slug === 'free-fire' || matchedGame.slug === 'call-of-duty-mobile')) {
    return 'Mobile Gaming';
  }
  return defaultCategory || 'Gaming News';
}

function isIrrelevantTopic_(text) {
  var lower = String(text || '').toLowerCase();
  return containsAny_(lower, IRRELEVANT_KEYWORDS);
}

function containsAny_(text, keywords) {
  for (var i = 0; i < keywords.length; i++) {
    if (text.indexOf(keywords[i]) !== -1) return true;
  }
  return false;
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
