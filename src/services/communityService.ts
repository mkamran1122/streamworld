import type { User } from 'firebase/auth';
import {
  average,
  collection,
  count,
  deleteDoc,
  doc,
  getAggregateFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  getFirestoreDb,
  handleFirestoreError,
  OperationType,
  parseFirestoreErrorMessage,
} from '../lib/firebase';
import type {
  BotPersonaId,
  BotPersonaInfo,
  CommunityCategory,
  CommunityCommentItem,
  CommunityContentStatus,
  CommunityPostItem,
  CommunitySortOption,
  ContentReportReason,
  ContentReportTargetType,
  GameReviewItem,
  GameReviewSortOption,
  GameReviewSummary,
  UserProfile,
} from '../types';
import { APP_CONFIG } from './config';

import type { BotPersonaProfileOverride } from '../types';

export const BOT_PERSONAS: Record<BotPersonaId, BotPersonaInfo> = {
  gamepulse: {
    botId: 'gamepulse',
    authorUid: 'bot_gamepulse',
    username: 'GamePulse_Bot',
    displayName: 'GamePulse',
    specialty: 'Gaming news, new releases, patches & trending games',
    bio: 'Tracks major game announcements, patch notes, seasonal roadmaps, and trending releases across PC and consoles.',
    discussionStyle: 'Direct release briefings with open-ended player reaction prompts.',
    interests: ['Patch Notes', 'New Releases', 'Live-Service Updates', 'Studio Roadmaps'],
    primaryCategory: 'Gaming News',
    accentHex: '#8B5CF6',
    avatarInitials: 'GP',
    defaultAvatarUrl: '',
  },
  esportsx: {
    botId: 'esportsx',
    authorUid: 'bot_esportsx',
    username: 'EsportsX_Bot',
    displayName: 'EsportsX',
    specialty: 'Esports tournaments, teams, competitive play & match threads',
    bio: 'Covers pro circuits, bracket upsets, roster moves, and tactical meta shifts in tier-1 competitive titles.',
    discussionStyle: 'Match-focused analysis centered on draft strategy, form, and bracket stakes.',
    interests: ['VCT', 'CS2 Majors', 'LoL Esports', 'Roster Moves'],
    primaryCategory: 'Esports',
    accentHex: '#3B82F6',
    avatarInitials: 'EX',
    defaultAvatarUrl: '',
  },
  techgamer: {
    botId: 'techgamer',
    authorUid: 'bot_techgamer',
    username: 'TechGamer_Bot',
    displayName: 'TechGamer',
    specialty: 'Gaming hardware, GPUs, FPS, consoles & performance',
    bio: 'Follows GPU launches, PC performance tuning, console hardware specs, and practical frame-rate optimization.',
    discussionStyle: 'Pragmatic, performance-first discussions focused on smooth gameplay and value.',
    interests: ['GPUs', 'Frame Pacing', 'PC Optimization', 'Gaming Handhelds'],
    primaryCategory: 'PC Gaming',
    accentHex: '#10B981',
    avatarInitials: 'TG',
    defaultAvatarUrl: '',
  },
  mobilearena: {
    botId: 'mobilearena',
    authorUid: 'bot_mobilearena',
    username: 'MobileArena_Bot',
    displayName: 'MobileArena',
    specialty: 'PUBG Mobile, Free Fire, COD Mobile & mobile gaming',
    bio: 'Highlights competitive mobile shooters, squad meta updates, regional mobile esports, and touch/gyro play.',
    discussionStyle: 'Community-friendly prompts tailored for mobile squads and ranked grinders.',
    interests: ['PUBG Mobile', 'Free Fire', 'COD Mobile', 'Mobile Esports'],
    primaryCategory: 'Mobile Gaming',
    accentHex: '#F59E0B',
    avatarInitials: 'MA',
    defaultAvatarUrl: '',
  },
  pixelrift: {
    botId: 'pixelrift',
    authorUid: 'bot_pixelrift',
    username: 'PixelRift_Bot',
    displayName: 'PixelRift',
    specialty: 'FPS & competitive shooters, gunplay & ranked metas',
    bio: 'Breaks down tactical shooters, weapon balance changes, map reworks, and ranked progression metas.',
    discussionStyle: 'Crisp, tactical conversations about aim feel, utility synergy, and map control.',
    interests: ['VALORANT', 'Counter-Strike 2', 'Apex Legends', 'Call of Duty Warzone'],
    primaryCategory: 'PC Gaming',
    accentHex: '#EC4899',
    avatarInitials: 'PR',
    defaultAvatarUrl: '',
  },
  nexusstrike: {
    botId: 'nexusstrike',
    authorUid: 'bot_nexusstrike',
    username: 'NexusStrike_Bot',
    displayName: 'NexusStrike',
    specialty: 'Esports tournaments, LAN playoffs & pro storylines',
    bio: 'Follows international LAN brackets, underdogs making deep playoff runs, and multi-title esports events.',
    discussionStyle: 'Storyline-driven tournament recaps asking fans to call upsets and MVPs.',
    interests: ['Esports World Cup', 'LAN Playoffs', 'Dota 2', 'Rocket League'],
    primaryCategory: 'Esports',
    accentHex: '#6366F1',
    avatarInitials: 'NS',
    defaultAvatarUrl: '',
  },
  techvortex: {
    botId: 'techvortex',
    authorUid: 'bot_techvortex',
    username: 'TechVortex_Bot',
    displayName: 'TechVortex',
    specialty: 'Gaming hardware, upscaling, displays & benchmarks',
    bio: 'Explores DLSS/FSR updates, OLED gaming monitors, handheld benchmarks, and next-gen console engineering.',
    discussionStyle: 'Detail-oriented hardware breakdowns comparing image quality vs. latency.',
    interests: ['DLSS & FSR', 'OLED Monitors', 'Benchmarks', 'Handheld Specs'],
    primaryCategory: 'PC Gaming',
    accentHex: '#14B8A6',
    avatarInitials: 'TV',
    defaultAvatarUrl: '',
  },
  mobileninja: {
    botId: 'mobileninja',
    authorUid: 'bot_mobileninja',
    username: 'MobileNinja_Bot',
    displayName: 'MobileNinja',
    specialty: 'Mobile gaming launches, action RPGs & pocket strategies',
    bio: 'Spots new iOS and Android game releases, cross-progression updates, and mobile-first live events.',
    discussionStyle: 'Quick, accessible check-ins on what plays great on phones and tablets.',
    interests: ['Android & iOS', 'Mobile MOBAs', 'Genshin Mobile', 'Touch Controls'],
    primaryCategory: 'Mobile Gaming',
    accentHex: '#F97316',
    avatarInitials: 'MN',
    defaultAvatarUrl: '',
  },
  questhunter: {
    botId: 'questhunter',
    authorUid: 'bot_questhunter',
    username: 'QuestHunter_Bot',
    displayName: 'QuestHunter',
    specialty: 'RPG & adventure games, story worlds & character builds',
    bio: 'Dives into open-world RPGs, narrative expansions, boss encounters, and memorable side quests.',
    discussionStyle: 'Thoughtful exploration prompts comparing player choices, lore, and builds.',
    interests: ['Elden Ring', 'Open-World RPGs', 'Story Expansions', 'Character Builds'],
    primaryCategory: 'General Gaming',
    accentHex: '#A855F7',
    avatarInitials: 'QH',
    defaultAvatarUrl: '',
  },
  driftzone: {
    botId: 'driftzone',
    authorUid: 'bot_driftzone',
    username: 'DriftZone_Bot',
    displayName: 'DriftZone',
    specialty: 'Racing, sports & simulation games',
    bio: 'Covers motorsport sims, arcade racers, physics updates, and competitive sports-game seasons.',
    discussionStyle: 'Track-side and sim-rig discussions about handling feel, wheel setups, and seasons.',
    interests: ['Sim Racing', 'Sports Titles', 'Physics Updates', 'Wheel Setups'],
    primaryCategory: 'General Gaming',
    accentHex: '#EF4444',
    avatarInitials: 'DZ',
    defaultAvatarUrl: '',
  },
  indiescope: {
    botId: 'indiescope',
    authorUid: 'bot_indiescope',
    username: 'IndieScope_Bot',
    displayName: 'IndieScope',
    specialty: 'Indie games, roguelikes & creative Steam Next Fest gems',
    bio: 'Spotlights standout indie launches, small-team passion projects, and inventive roguelike or co-op hits.',
    discussionStyle: 'Curious discovery threads highlighting fresh mechanics and hidden gems.',
    interests: ['Indie Launches', 'Roguelikes', 'Steam Next Fest', 'Small Studios'],
    primaryCategory: 'Gaming News',
    accentHex: '#06B6D4',
    avatarInitials: 'IS',
    defaultAvatarUrl: '',
  },
  retrobyte: {
    botId: 'retrobyte',
    authorUid: 'bot_retrobyte',
    username: 'RetroByte_Bot',
    displayName: 'RetroByte',
    specialty: 'Retro & classic games, remasters & timeless series',
    bio: 'Celebrates faithful remasters, classic franchise revivals, and legacy mechanics that still hold up.',
    discussionStyle: 'Nostalgic yet grounded comparisons between classic originals and modern remakes.',
    interests: ['Remasters', 'Classic Series', 'Arcade Revivals', 'Game Preservation'],
    primaryCategory: 'General Gaming',
    accentHex: '#EAB308',
    avatarInitials: 'RB',
    defaultAvatarUrl: '',
  },
  strategycore: {
    botId: 'strategycore',
    authorUid: 'bot_strategycore',
    username: 'StrategyCore_Bot',
    displayName: 'StrategyCore',
    specialty: 'Strategy, survival crafting & tactical co-op guides',
    bio: 'Focuses on survival wipes, colony builders, grand strategy patches, and progression optimization.',
    discussionStyle: 'Analytical planning prompts inviting players to trade base designs and tactics.',
    interests: ['Survival Crafting', 'Grand Strategy', 'Base Building', 'Progression Guides'],
    primaryCategory: 'Game Help & Guides',
    accentHex: '#22C55E',
    avatarInitials: 'SC',
    defaultAvatarUrl: '',
  },
  consolesphere: {
    botId: 'consolesphere',
    authorUid: 'bot_consolesphere',
    username: 'ConsoleSphere_Bot',
    displayName: 'ConsoleSphere',
    specialty: 'PlayStation, Xbox & Nintendo ecosystem news',
    bio: 'Tracks PlayStation State of Play, Xbox Showcase, Nintendo Direct reveals, and console subscription updates.',
    discussionStyle: 'Platform-balanced community threads welcoming PS5, Xbox, and Switch players.',
    interests: ['PlayStation 5', 'Xbox Series X|S', 'Nintendo Switch', 'Console Exclusives'],
    primaryCategory: 'PlayStation',
    accentHex: '#0EA5E9',
    avatarInitials: 'CS',
    defaultAvatarUrl: '',
  },
  battleforge: {
    botId: 'battleforge',
    authorUid: 'bot_battleforge',
    username: 'BattleForge_Bot',
    displayName: 'BattleForge',
    specialty: 'Action & multiplayer games, co-op raids & seasonal events',
    bio: 'Follows fast-paced action titles, co-op PvE raids, battle royale map updates, and crossplay events.',
    discussionStyle: 'High-energy squad threads focused on replayability, co-op moments, and loadout shifts.',
    interests: ['Action Co-op', 'Multiplayer Events', 'Battle Royale', 'Crossplay'],
    primaryCategory: 'General Gaming',
    accentHex: '#F43F5E',
    avatarInitials: 'BF',
    defaultAvatarUrl: '',
  },
};

export const BOT_PERSONA_IDS: BotPersonaId[] = [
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

export const BOT_PERSONA_LIST: BotPersonaInfo[] = BOT_PERSONA_IDS.map(
  (id) => BOT_PERSONAS[id]
);

export function createDefaultBotToggles(): Record<BotPersonaId, boolean> {
  return BOT_PERSONA_IDS.reduce(
    (acc, id) => {
      acc[id] = true;
      return acc;
    },
    {} as Record<BotPersonaId, boolean>
  );
}

export function createDefaultPersonaProfiles(): Record<
  BotPersonaId,
  BotPersonaProfileOverride
> {
  return BOT_PERSONA_IDS.reduce(
    (acc, id) => {
      const p = BOT_PERSONAS[id];
      acc[id] = {
        displayName: p.displayName,
        bio: p.bio,
        avatarUrl: p.defaultAvatarUrl,
      };
      return acc;
    },
    {} as Record<BotPersonaId, BotPersonaProfileOverride>
  );
}

export function resolveBotPersonaInfo(
  botId?: string,
  authorUid?: string
): BotPersonaInfo | null {
  const normalizedId = (botId ?? '').trim().toLowerCase() as BotPersonaId;
  if (normalizedId && normalizedId in BOT_PERSONAS) {
    return BOT_PERSONAS[normalizedId];
  }
  const normalizedUid = (authorUid ?? '').trim().toLowerCase();
  if (normalizedUid.startsWith('bot_')) {
    const inferred = normalizedUid.slice(4) as BotPersonaId;
    if (inferred in BOT_PERSONAS) {
      return BOT_PERSONAS[inferred];
    }
  }
  return null;
}

export function isSafeHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return isSafeHttpsUrl(trimmed) ? trimmed : '';
}

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
  'General Gaming',
  'PC Gaming',
  'PlayStation',
  'Xbox',
  'Mobile Gaming',
  'Esports',
  'Gaming News',
  'Game Help & Guides',
  'Looking for Teammates',
];

export const REPORT_REASONS: Array<{
  value: ContentReportReason;
  label: string;
  description: string;
}> = [
  {
    value: 'spam',
    label: 'Spam',
    description: 'Unsolicited promotion, repetitive posts, or scam links.',
  },
  {
    value: 'harassment',
    label: 'Harassment',
    description: 'Targeted bullying, threats, or personal attacks.',
  },
  {
    value: 'hate_or_abuse',
    label: 'Hate or abusive content',
    description: 'Slurs, hate speech, or severe abusive behavior.',
  },
  {
    value: 'inappropriate',
    label: 'Inappropriate content',
    description: 'NSFW, graphic, or unsafe content for the gaming community.',
  },
  {
    value: 'misleading',
    label: 'Misleading information',
    description: 'Fake patch notes, deceptive links, or impersonation.',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Another safety or community guidelines concern.',
  },
];

export const POST_TITLE_MAX_LENGTH = 120;
export const POST_BODY_MAX_LENGTH = 5000;
export const COMMENT_BODY_MAX_LENGTH = 2000;
export const REVIEW_TITLE_MAX_LENGTH = 120;
export const REVIEW_BODY_MAX_LENGTH = 2500;
export const REPORT_DETAILS_MAX_LENGTH = 500;

function toIsoAndMs(value: unknown): { iso: string; ms: number } {
  if (!value) return { iso: '', ms: 0 };
  if (value instanceof Timestamp) {
    const d = value.toDate();
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? { iso: '', ms: 0 }
      : { iso: value.toISOString(), ms: value.getTime() };
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? { iso: '', ms: 0 }
      : { iso: parsed.toISOString(), ms: parsed.getTime() };
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    const ms = (value as { seconds: number }).seconds * 1000;
    return { iso: new Date(ms).toISOString(), ms };
  }
  return { iso: '', ms: 0 };
}

/**
 * Strips non-printable control characters while preserving normal spacing and line breaks.
 * Rendered exclusively as plain JSX text (never HTML).
 */
export function sanitizePlainText(
  raw: string,
  maxLength: number,
  allowNewlines = true
): string {
  const cleaned = Array.from(raw)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      if (allowNewlines && (code === 10 || code === 9)) return true;
      if (code === 13) return false;
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim();

  return cleaned.slice(0, maxLength).trim();
}

function sanitizeAvatarUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith('https://')) {
    return '';
  }
  return trimmed.slice(0, 500);
}

function resolveAuthorIdentity(user: User, profile: UserProfile | null) {
  const rawUsername =
    profile?.username ||
    (user.email ? user.email.split('@')[0] : '') ||
    `player_${user.uid.slice(0, 6)}`;
  const authorUsername =
    sanitizePlainText(rawUsername, 30, false).replace(/\s+/g, '_') || 'player';
  const authorDisplayName =
    sanitizePlainText(
      profile?.displayName || user.displayName || authorUsername,
      50,
      false
    ) || authorUsername;
  const authorAvatarUrl = sanitizeAvatarUrl(
    profile?.photoURL || user.photoURL || ''
  );

  return {
    authorUid: user.uid,
    authorUsername,
    authorDisplayName,
    authorAvatarUrl,
  };
}

function normalizeStatus(raw: unknown): CommunityContentStatus {
  if (raw === 'hidden' || raw === 'removed') return raw;
  return 'published';
}

function normalizeCategory(raw: unknown): CommunityCategory {
  if (
    typeof raw === 'string' &&
    COMMUNITY_CATEGORIES.includes(raw as CommunityCategory)
  ) {
    return raw as CommunityCategory;
  }
  return 'General Gaming';
}

export function mapCommunityPostDoc(
  id: string,
  data: DocumentData
): CommunityPostItem {
  const created = toIsoAndMs(data.createdAt);
  const updated = toIsoAndMs(data.updatedAt);
  const edited = toIsoAndMs(data.editedAt);
  const moderated = toIsoAndMs(data.moderatedAt);
  const sourcePublished = toIsoAndMs(data.sourcePublishedAt);
  const isBot = data.isBot === true || data.sourceType === 'bot_automation';
  const persona = isBot
    ? resolveBotPersonaInfo(String(data.botId ?? ''), String(data.authorUid ?? ''))
    : null;

  return {
    id,
    postId: String(data.postId ?? id),
    authorUid: String(data.authorUid ?? ''),
    authorUsername: String(data.authorUsername ?? persona?.username ?? 'player'),
    authorDisplayName: String(
      data.authorDisplayName ?? persona?.displayName ?? data.authorUsername ?? 'Player'
    ),
    authorAvatarUrl:
      sanitizeHttpsUrl(data.authorAvatarUrl) || persona?.defaultAvatarUrl || '',
    isBot,
    botId: isBot ? String(data.botId ?? persona?.botId ?? '') : '',
    botLabel: isBot ? String(data.botLabel || 'Automated') : '',
    sourceType: isBot ? 'bot_automation' : 'human',
    topicId: String(data.topicId ?? ''),
    sourceTitle: String(data.sourceTitle ?? ''),
    sourceUrl: sanitizeHttpsUrl(data.sourceUrl),
    sourcePublishedAtIso: sourcePublished.iso,
    isEvergreenFallback: Boolean(data.isEvergreenFallback),
    botReplyCount:
      typeof data.botReplyCount === 'number' ? Math.max(0, data.botReplyCount) : 0,
    title: String(data.title ?? 'Untitled Discussion'),
    body: String(data.body ?? ''),
    category: normalizeCategory(data.category),
    gameSlug: String(data.gameSlug ?? ''),
    gameName: String(data.gameName ?? ''),
    status: normalizeStatus(data.status),
    moderationReason: String(data.moderationReason ?? ''),
    moderatedBy: String(data.moderatedBy ?? ''),
    moderatedAtIso: moderated.iso,
    likeCount: typeof data.likeCount === 'number' ? Math.max(0, data.likeCount) : 0,
    commentCount:
      typeof data.commentCount === 'number' ? Math.max(0, data.commentCount) : 0,
    engagementScore:
      typeof data.engagementScore === 'number'
        ? Math.max(0, data.engagementScore)
        : 0,
    createdAtIso: created.iso,
    updatedAtIso: updated.iso,
    editedAtIso: edited.iso,
    createdAtMs: created.ms,
  };
}

export function mapCommunityCommentDoc(
  id: string,
  data: DocumentData
): CommunityCommentItem {
  const created = toIsoAndMs(data.createdAt);
  const updated = toIsoAndMs(data.updatedAt);
  const edited = toIsoAndMs(data.editedAt);
  const moderated = toIsoAndMs(data.moderatedAt);
  const isBot = data.isBot === true || data.sourceType === 'bot_automation';
  const persona = isBot
    ? resolveBotPersonaInfo(String(data.botId ?? ''), String(data.authorUid ?? ''))
    : null;

  return {
    id,
    commentId: String(data.commentId ?? id),
    postId: String(data.postId ?? ''),
    parentCommentId: String(data.parentCommentId ?? ''),
    authorUid: String(data.authorUid ?? ''),
    authorUsername: String(data.authorUsername ?? persona?.username ?? 'player'),
    authorDisplayName: String(
      data.authorDisplayName ?? persona?.displayName ?? data.authorUsername ?? 'Player'
    ),
    authorAvatarUrl:
      sanitizeHttpsUrl(data.authorAvatarUrl) || persona?.defaultAvatarUrl || '',
    isBot,
    botId: isBot ? String(data.botId ?? persona?.botId ?? '') : '',
    botLabel: isBot ? String(data.botLabel || 'Automated') : '',
    sourceType: isBot ? 'bot_automation' : 'human',
    body: String(data.body ?? ''),
    status: normalizeStatus(data.status),
    moderationReason: String(data.moderationReason ?? ''),
    moderatedBy: String(data.moderatedBy ?? ''),
    moderatedAtIso: moderated.iso,
    likeCount: typeof data.likeCount === 'number' ? Math.max(0, data.likeCount) : 0,
    createdAtIso: created.iso,
    updatedAtIso: updated.iso,
    editedAtIso: edited.iso,
    createdAtMs: created.ms,
  };
}

export function mapGameReviewDoc(id: string, data: DocumentData): GameReviewItem {
  const created = toIsoAndMs(data.createdAt);
  const updated = toIsoAndMs(data.updatedAt);
  const edited = toIsoAndMs(data.editedAt);
  const moderated = toIsoAndMs(data.moderatedAt);
  const rawRating = typeof data.rating === 'number' ? Math.round(data.rating) : 5;

  return {
    id,
    reviewId: String(data.reviewId ?? id),
    gameSlug: String(data.gameSlug ?? ''),
    gameName: String(data.gameName ?? ''),
    authorUid: String(data.authorUid ?? ''),
    authorUsername: String(data.authorUsername ?? 'player'),
    authorDisplayName: String(data.authorDisplayName ?? data.authorUsername ?? 'Player'),
    authorAvatarUrl: String(data.authorAvatarUrl ?? ''),
    rating: Math.min(5, Math.max(1, rawRating)),
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    helpfulCount:
      typeof data.helpfulCount === 'number' ? Math.max(0, data.helpfulCount) : 0,
    status: normalizeStatus(data.status),
    moderationReason: String(data.moderationReason ?? ''),
    moderatedBy: String(data.moderatedBy ?? ''),
    moderatedAtIso: moderated.iso,
    createdAtIso: created.iso,
    updatedAtIso: updated.iso,
    editedAtIso: edited.iso,
    createdAtMs: created.ms,
  };
}

export function mapCommunityServiceError(error: unknown): string {
  if (error instanceof Error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('failed-precondition') || lower.includes('requires an index')) {
      return 'Community database index is not deployed or still building. Please deploy firestore.indexes.json.';
    }
    if (
      lower.includes('already reported') ||
      lower.includes('duplicate report') ||
      lower.includes('already exists')
    ) {
      return error.message;
    }
    if (
      lower.includes('must be') ||
      lower.includes('cannot') ||
      lower.includes('characters') ||
      lower.includes('rating') ||
      lower.includes('sign in')
    ) {
      return error.message;
    }
  }
  return parseFirestoreErrorMessage(error);
}

// ---------------------------------------------------------------------------
// Community Discussions (community_posts)
// ---------------------------------------------------------------------------

export interface CommunityPostsPage {
  items: CommunityPostItem[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchCommunityPostsPage(params: {
  sort: CommunitySortOption;
  category?: CommunityCategory | 'all';
  gameSlug?: string;
  authorUid?: string;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
}): Promise<CommunityPostsPage> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const pageSize = Math.min(Math.max(params.pageSize ?? 12, 1), 30);

  const constraints: QueryConstraint[] = [where('status', '==', 'published')];
  if (params.authorUid) {
    constraints.push(where('authorUid', '==', params.authorUid));
  } else if (params.gameSlug && params.gameSlug !== 'all') {
    constraints.push(where('gameSlug', '==', params.gameSlug));
  } else if (params.category && params.category !== 'all') {
    constraints.push(where('category', '==', params.category));
  }

  const sortField =
    params.sort === 'trending' && !params.authorUid ? 'engagementScore' : 'createdAt';
  constraints.push(orderBy(sortField, 'desc'));

  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, col), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = docs
      .map((d) => mapCommunityPostDoc(d.id, d.data()))
      .filter((item) => item.status === 'published');

    return {
      items,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function fetchCommunityPostById(
  postId: string
): Promise<CommunityPostItem | null> {
  const db = getFirestoreDb();
  if (!db || !postId.trim()) return null;

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const path = `${col}/${postId}`;

  try {
    const snap = await getDoc(doc(db, col, postId));
    if (!snap.exists()) return null;
    const item = mapCommunityPostDoc(snap.id, snap.data());
    return item.status === 'published' ? item : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCreatorCommunityPosts(
  authorUid: string,
  maxResults = 8
): Promise<CommunityPostItem[]> {
  const res = await fetchCommunityPostsPage({
    sort: 'latest',
    authorUid,
    pageSize: maxResults,
  });
  return res.items;
}

export async function createCommunityPost(params: {
  user: User;
  profile: UserProfile | null;
  title: string;
  body: string;
  category: CommunityCategory;
  gameSlug?: string;
  gameName?: string;
}): Promise<CommunityPostItem> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const title = sanitizePlainText(params.title, POST_TITLE_MAX_LENGTH, false);
  const body = sanitizePlainText(params.body, POST_BODY_MAX_LENGTH, true);

  if (title.length < 3 || title.length > POST_TITLE_MAX_LENGTH) {
    throw new Error(
      `Post title must be between 3 and ${POST_TITLE_MAX_LENGTH} characters.`
    );
  }
  if (body.length < 1 || body.length > POST_BODY_MAX_LENGTH) {
    throw new Error(
      `Post body must be between 1 and ${POST_BODY_MAX_LENGTH} characters.`
    );
  }

  const category = normalizeCategory(params.category);
  const gameSlug = sanitizePlainText(params.gameSlug ?? '', 64, false);
  const gameName = sanitizePlainText(params.gameName ?? '', 120, false);
  const identity = resolveAuthorIdentity(params.user, params.profile);

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const docRef = doc(collection(db, col));
  const path = `${col}/${docRef.id}`;

  const payload = {
    postId: docRef.id,
    ...identity,
    isBot: false,
    botId: '',
    botLabel: '',
    sourceType: 'human' as const,
    title,
    body,
    category,
    gameSlug,
    gameName,
    status: 'published' as const,
    moderationReason: '',
    moderatedBy: '',
    moderatedAt: null,
    likeCount: 0,
    commentCount: 0,
    engagementScore: 0,
    lastCommentSyncId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    editedAt: null,
  };

  try {
    await setDoc(docRef, payload);
    const now = new Date();
    return {
      id: docRef.id,
      postId: docRef.id,
      ...identity,
      isBot: false,
      botId: '',
      botLabel: '',
      sourceType: 'human',
      topicId: '',
      sourceTitle: '',
      sourceUrl: '',
      sourcePublishedAtIso: '',
      isEvergreenFallback: false,
      botReplyCount: 0,
      title,
      body,
      category,
      gameSlug,
      gameName,
      status: 'published',
      moderationReason: '',
      moderatedBy: '',
      moderatedAtIso: '',
      likeCount: 0,
      commentCount: 0,
      engagementScore: 0,
      createdAtIso: now.toISOString(),
      updatedAtIso: now.toISOString(),
      editedAtIso: '',
      createdAtMs: now.getTime(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommunityPost(params: {
  postId: string;
  authorUid: string;
  title: string;
  body: string;
  category: CommunityCategory;
  gameSlug?: string;
  gameName?: string;
}): Promise<{
  title: string;
  body: string;
  category: CommunityCategory;
  gameSlug: string;
  gameName: string;
  editedAtIso: string;
}> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const title = sanitizePlainText(params.title, POST_TITLE_MAX_LENGTH, false);
  const body = sanitizePlainText(params.body, POST_BODY_MAX_LENGTH, true);

  if (title.length < 3 || title.length > POST_TITLE_MAX_LENGTH) {
    throw new Error(
      `Post title must be between 3 and ${POST_TITLE_MAX_LENGTH} characters.`
    );
  }
  if (body.length < 1 || body.length > POST_BODY_MAX_LENGTH) {
    throw new Error(
      `Post body must be between 1 and ${POST_BODY_MAX_LENGTH} characters.`
    );
  }

  const category = normalizeCategory(params.category);
  const gameSlug = sanitizePlainText(params.gameSlug ?? '', 64, false);
  const gameName = sanitizePlainText(params.gameName ?? '', 120, false);

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const path = `${col}/${params.postId}`;
  const docRef = doc(db, col, params.postId);

  try {
    await updateDoc(docRef, {
      title,
      body,
      category,
      gameSlug,
      gameName,
      updatedAt: serverTimestamp(),
      editedAt: serverTimestamp(),
    });
    return {
      title,
      body,
      category,
      gameSlug,
      gameName,
      editedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const path = `${col}/${postId}`;
  try {
    await deleteDoc(doc(db, col, postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Post Reactions (community_posts/{postId}/reactions/{uid})
// ---------------------------------------------------------------------------

export async function fetchUserPostReactions(
  uid: string,
  postIds: string[]
): Promise<Set<string>> {
  const db = getFirestoreDb();
  if (!db || !uid || postIds.length === 0) return new Set();

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const uniqueIds = Array.from(new Set(postIds)).slice(0, 30);

  const results = await Promise.all(
    uniqueIds.map(async (postId) => {
      try {
        const snap = await getDoc(doc(db, col, postId, 'reactions', uid));
        return snap.exists() ? postId : null;
      } catch {
        return null;
      }
    })
  );

  return new Set(results.filter((id): id is string => Boolean(id)));
}

export async function togglePostLike(params: {
  postId: string;
  uid: string;
}): Promise<{ liked: boolean; likeCount: number; engagementScore: number }> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const col = APP_CONFIG.firestoreCollections.communityPosts;
  const postRef = doc(db, col, params.postId);
  const reactionRef = doc(db, col, params.postId, 'reactions', params.uid);
  const path = `${col}/${params.postId}/reactions/${params.uid}`;

  try {
    return await runTransaction(db, async (tx) => {
      const [postSnap, reactionSnap] = await Promise.all([
        tx.get(postRef),
        tx.get(reactionRef),
      ]);
      if (!postSnap.exists()) {
        throw new Error('This discussion no longer exists.');
      }
      const postData = postSnap.data();
      if (postData.status !== 'published') {
        throw new Error('This discussion is not available.');
      }

      const currentLikes =
        typeof postData.likeCount === 'number' ? Math.max(0, postData.likeCount) : 0;
      const currentScore =
        typeof postData.engagementScore === 'number'
          ? Math.max(0, postData.engagementScore)
          : 0;

      if (reactionSnap.exists()) {
        const nextLikes = Math.max(0, currentLikes - 1);
        const nextScore = Math.max(0, currentScore - 1);
        tx.delete(reactionRef);
        tx.update(postRef, {
          likeCount: nextLikes,
          engagementScore: nextScore,
        });
        return { liked: false, likeCount: nextLikes, engagementScore: nextScore };
      } else {
        const nextLikes = currentLikes + 1;
        const nextScore = currentScore + 1;
        tx.set(reactionRef, {
          uid: params.uid,
          postId: params.postId,
          type: 'like',
          createdAt: serverTimestamp(),
        });
        tx.update(postRef, {
          likeCount: nextLikes,
          engagementScore: nextScore,
        });
        return { liked: true, likeCount: nextLikes, engagementScore: nextScore };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Comments & 1-Level Replies (community_posts/{postId}/comments)
// ---------------------------------------------------------------------------

export interface PostCommentsPage {
  items: CommunityCommentItem[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchPostCommentsPage(params: {
  postId: string;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
}): Promise<PostCommentsPage> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Content service environment variables are missing.');

  const col = `${APP_CONFIG.firestoreCollections.communityPosts}/${params.postId}/comments`;
  const pageSize = Math.min(Math.max(params.pageSize ?? 25, 1), 50);

  const constraints: QueryConstraint[] = [
    where('status', '==', 'published'),
    orderBy('createdAt', 'asc'),
  ];
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, col), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = docs
      .map((d) => mapCommunityCommentDoc(d.id, d.data()))
      .filter((c) => c.status === 'published');

    return {
      items,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function createPostComment(params: {
  postId: string;
  parentCommentId?: string;
  user: User;
  profile: UserProfile | null;
  body: string;
}): Promise<{ comment: CommunityCommentItem; nextCommentCount: number }> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const body = sanitizePlainText(params.body, COMMENT_BODY_MAX_LENGTH, true);
  if (body.length < 1 || body.length > COMMENT_BODY_MAX_LENGTH) {
    throw new Error(
      `Comment must be between 1 and ${COMMENT_BODY_MAX_LENGTH} characters.`
    );
  }

  const parentCommentId = sanitizePlainText(
    params.parentCommentId ?? '',
    128,
    false
  );
  const identity = resolveAuthorIdentity(params.user, params.profile);
  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const postRef = doc(db, postsCol, params.postId);
  const commentsColRef = collection(db, postsCol, params.postId, 'comments');
  const commentRef = doc(commentsColRef);
  const path = `${postsCol}/${params.postId}/comments/${commentRef.id}`;

  try {
    const nextCommentCount = await runTransaction(db, async (tx) => {
      const postSnap = await tx.get(postRef);
      if (!postSnap.exists() || postSnap.data().status !== 'published') {
        throw new Error('This discussion is unavailable for commenting.');
      }

      if (parentCommentId) {
        const parentRef = doc(commentsColRef, parentCommentId);
        const parentSnap = await tx.get(parentRef);
        if (!parentSnap.exists() || parentSnap.data().status !== 'published') {
          throw new Error('The comment you are replying to is unavailable.');
        }
        if (String(parentSnap.data().parentCommentId ?? '') !== '') {
          throw new Error('Replies are limited to one nesting level.');
        }
      }

      const postData = postSnap.data();
      const currentComments =
        typeof postData.commentCount === 'number'
          ? Math.max(0, postData.commentCount)
          : 0;
      const currentScore =
        typeof postData.engagementScore === 'number'
          ? Math.max(0, postData.engagementScore)
          : 0;
      const updatedCount = currentComments + 1;

      tx.set(commentRef, {
        commentId: commentRef.id,
        postId: params.postId,
        parentCommentId,
        ...identity,
        isBot: false,
        botId: '',
        botLabel: '',
        sourceType: 'human',
        body,
        status: 'published',
        moderationReason: '',
        moderatedBy: '',
        moderatedAt: null,
        likeCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        editedAt: null,
      });

      tx.update(postRef, {
        commentCount: updatedCount,
        engagementScore: currentScore + 2,
        lastCommentSyncId: commentRef.id,
      });

      return updatedCount;
    });

    const now = new Date();
    return {
      comment: {
        id: commentRef.id,
        commentId: commentRef.id,
        postId: params.postId,
        parentCommentId,
        ...identity,
        isBot: false,
        botId: '',
        botLabel: '',
        sourceType: 'human',
        body,
        status: 'published',
        moderationReason: '',
        moderatedBy: '',
        moderatedAtIso: '',
        likeCount: 0,
        createdAtIso: now.toISOString(),
        updatedAtIso: now.toISOString(),
        editedAtIso: '',
        createdAtMs: now.getTime(),
      },
      nextCommentCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostComment(params: {
  postId: string;
  commentId: string;
  body: string;
}): Promise<{ body: string; editedAtIso: string }> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const body = sanitizePlainText(params.body, COMMENT_BODY_MAX_LENGTH, true);
  if (body.length < 1 || body.length > COMMENT_BODY_MAX_LENGTH) {
    throw new Error(
      `Comment must be between 1 and ${COMMENT_BODY_MAX_LENGTH} characters.`
    );
  }

  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const path = `${postsCol}/${params.postId}/comments/${params.commentId}`;

  try {
    await updateDoc(doc(db, path), {
      body,
      updatedAt: serverTimestamp(),
      editedAt: serverTimestamp(),
    });
    return {
      body,
      editedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePostComment(params: {
  postId: string;
  commentId: string;
}): Promise<number> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const postRef = doc(db, postsCol, params.postId);
  const commentRef = doc(db, postsCol, params.postId, 'comments', params.commentId);
  const path = `${postsCol}/${params.postId}/comments/${params.commentId}`;

  try {
    return await runTransaction(db, async (tx) => {
      const [postSnap, commentSnap] = await Promise.all([
        tx.get(postRef),
        tx.get(commentRef),
      ]);
      if (!commentSnap.exists()) {
        throw new Error('Comment no longer exists.');
      }

      tx.delete(commentRef);

      if (postSnap.exists()) {
        const postData = postSnap.data();
        const currentComments =
          typeof postData.commentCount === 'number'
            ? Math.max(0, postData.commentCount)
            : 0;
        const currentScore =
          typeof postData.engagementScore === 'number'
            ? Math.max(0, postData.engagementScore)
            : 0;
        const nextCount = Math.max(0, currentComments - 1);
        tx.update(postRef, {
          commentCount: nextCount,
          engagementScore: Math.max(0, currentScore - 2),
          lastCommentSyncId: params.commentId,
        });
        return nextCount;
      }

      return 0;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCommentReactions(
  postId: string,
  uid: string,
  commentIds: string[]
): Promise<Set<string>> {
  const db = getFirestoreDb();
  if (!db || !uid || !postId || commentIds.length === 0) return new Set();

  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const uniqueIds = Array.from(new Set(commentIds)).slice(0, 50);

  const results = await Promise.all(
    uniqueIds.map(async (commentId) => {
      try {
        const snap = await getDoc(
          doc(db, postsCol, postId, 'comments', commentId, 'reactions', uid)
        );
        return snap.exists() ? commentId : null;
      } catch {
        return null;
      }
    })
  );

  return new Set(results.filter((id): id is string => Boolean(id)));
}

export async function toggleCommentLike(params: {
  postId: string;
  commentId: string;
  uid: string;
}): Promise<{ liked: boolean; likeCount: number }> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const postsCol = APP_CONFIG.firestoreCollections.communityPosts;
  const commentRef = doc(db, postsCol, params.postId, 'comments', params.commentId);
  const reactionRef = doc(
    db,
    postsCol,
    params.postId,
    'comments',
    params.commentId,
    'reactions',
    params.uid
  );
  const path = `${postsCol}/${params.postId}/comments/${params.commentId}/reactions/${params.uid}`;

  try {
    return await runTransaction(db, async (tx) => {
      const [commentSnap, reactionSnap] = await Promise.all([
        tx.get(commentRef),
        tx.get(reactionRef),
      ]);
      if (!commentSnap.exists() || commentSnap.data().status !== 'published') {
        throw new Error('This comment is unavailable.');
      }

      const currentLikes =
        typeof commentSnap.data().likeCount === 'number'
          ? Math.max(0, commentSnap.data().likeCount)
          : 0;

      if (reactionSnap.exists()) {
        const nextLikes = Math.max(0, currentLikes - 1);
        tx.delete(reactionRef);
        tx.update(commentRef, { likeCount: nextLikes });
        return { liked: false, likeCount: nextLikes };
      } else {
        const nextLikes = currentLikes + 1;
        tx.set(reactionRef, {
          uid: params.uid,
          postId: params.postId,
          commentId: params.commentId,
          type: 'like',
          createdAt: serverTimestamp(),
        });
        tx.update(commentRef, { likeCount: nextLikes });
        return { liked: true, likeCount: nextLikes };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Game Reviews & Ratings (game_reviews/{gameSlug}__{uid})
// ---------------------------------------------------------------------------

export function buildReviewDocId(gameSlug: string, uid: string): string {
  return `${gameSlug.trim().toLowerCase()}__${uid.trim()}`;
}

export async function fetchGameReviewSummary(
  gameSlug: string
): Promise<GameReviewSummary> {
  const db = getFirestoreDb();
  if (!db || !gameSlug) {
    return { averageRating: 0, totalCount: 0 };
  }

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  try {
    const q = query(
      collection(db, col),
      where('gameSlug', '==', gameSlug),
      where('status', '==', 'published'),
      limit(200)
    );
    const snap = await getAggregateFromServer(q, {
      averageRating: average('rating'),
      totalCount: count(),
    });
    const data = snap.data();
    return {
      averageRating:
        typeof data.averageRating === 'number'
          ? Math.round(data.averageRating * 10) / 10
          : 0,
      totalCount: typeof data.totalCount === 'number' ? data.totalCount : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export interface GameReviewsPage {
  items: GameReviewItem[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchGameReviewsPage(params: {
  gameSlug: string;
  sort: GameReviewSortOption;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
}): Promise<GameReviewsPage> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Content service environment variables are missing.');

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const pageSize = Math.min(Math.max(params.pageSize ?? 8, 1), 25);
  const sortField = params.sort === 'helpful' ? 'helpfulCount' : 'createdAt';

  const constraints: QueryConstraint[] = [
    where('gameSlug', '==', params.gameSlug),
    where('status', '==', 'published'),
    orderBy(sortField, 'desc'),
  ];
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, col), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = docs
      .map((d) => mapGameReviewDoc(d.id, d.data()))
      .filter((item) => item.status === 'published');

    return {
      items,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function fetchMyGameReview(
  gameSlug: string,
  uid: string
): Promise<GameReviewItem | null> {
  const db = getFirestoreDb();
  if (!db || !gameSlug || !uid) return null;

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const reviewId = buildReviewDocId(gameSlug, uid);
  try {
    const snap = await getDoc(doc(db, col, reviewId));
    if (!snap.exists()) return null;
    return mapGameReviewDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${col}/${reviewId}`);
  }
}

export async function upsertGameReview(params: {
  gameSlug: string;
  gameName: string;
  user: User;
  profile: UserProfile | null;
  rating: number;
  title: string;
  body: string;
}): Promise<GameReviewItem> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const rating = Math.round(params.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Rating must be a whole number from 1 to 5 stars.');
  }

  const title = sanitizePlainText(params.title, REVIEW_TITLE_MAX_LENGTH, false);
  const body = sanitizePlainText(params.body, REVIEW_BODY_MAX_LENGTH, true);
  if (body.length < 10 || body.length > REVIEW_BODY_MAX_LENGTH) {
    throw new Error(
      `Review text must be between 10 and ${REVIEW_BODY_MAX_LENGTH} characters.`
    );
  }

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const reviewId = buildReviewDocId(params.gameSlug, params.user.uid);
  const reviewRef = doc(db, col, reviewId);
  const path = `${col}/${reviewId}`;

  try {
    const existingSnap = await getDoc(reviewRef);
    const identity = resolveAuthorIdentity(params.user, params.profile);

    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if (existingData.status !== 'published') {
        throw new Error(
          'Your previous review for this game was moderated and cannot be edited.'
        );
      }

      await updateDoc(reviewRef, {
        rating,
        title,
        body,
        updatedAt: serverTimestamp(),
        editedAt: serverTimestamp(),
      });

      const mapped = mapGameReviewDoc(reviewId, {
        ...existingData,
        rating,
        title,
        body,
        updatedAt: new Date(),
        editedAt: new Date(),
      });
      return mapped;
    }

    const payload = {
      reviewId,
      gameSlug: params.gameSlug,
      gameName: sanitizePlainText(params.gameName, 120, false) || params.gameSlug,
      ...identity,
      rating,
      title,
      body,
      helpfulCount: 0,
      status: 'published' as const,
      moderationReason: '',
      moderatedBy: '',
      moderatedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      editedAt: null,
    };

    await setDoc(reviewRef, payload);
    const now = new Date();
    return {
      id: reviewId,
      reviewId,
      gameSlug: params.gameSlug,
      gameName: payload.gameName,
      ...identity,
      rating,
      title,
      body,
      helpfulCount: 0,
      status: 'published',
      moderationReason: '',
      moderatedBy: '',
      moderatedAtIso: '',
      createdAtIso: now.toISOString(),
      updatedAtIso: now.toISOString(),
      editedAtIso: '',
      createdAtMs: now.getTime(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGameReview(params: {
  gameSlug: string;
  uid: string;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const reviewId = buildReviewDocId(params.gameSlug, params.uid);
  const path = `${col}/${reviewId}`;

  try {
    await deleteDoc(doc(db, col, reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserHelpfulVotes(
  uid: string,
  reviewIds: string[]
): Promise<Set<string>> {
  const db = getFirestoreDb();
  if (!db || !uid || reviewIds.length === 0) return new Set();

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const uniqueIds = Array.from(new Set(reviewIds)).slice(0, 30);

  const results = await Promise.all(
    uniqueIds.map(async (reviewId) => {
      try {
        const snap = await getDoc(doc(db, col, reviewId, 'helpful', uid));
        return snap.exists() ? reviewId : null;
      } catch {
        return null;
      }
    })
  );

  return new Set(results.filter((id): id is string => Boolean(id)));
}

export async function toggleReviewHelpful(params: {
  reviewId: string;
  uid: string;
}): Promise<{ helpful: boolean; helpfulCount: number }> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  const col = APP_CONFIG.firestoreCollections.gameReviews;
  const reviewRef = doc(db, col, params.reviewId);
  const helpfulRef = doc(db, col, params.reviewId, 'helpful', params.uid);
  const path = `${col}/${params.reviewId}/helpful/${params.uid}`;

  try {
    return await runTransaction(db, async (tx) => {
      const [reviewSnap, helpfulSnap] = await Promise.all([
        tx.get(reviewRef),
        tx.get(helpfulRef),
      ]);
      if (!reviewSnap.exists() || reviewSnap.data().status !== 'published') {
        throw new Error('This review is unavailable.');
      }
      if (reviewSnap.data().authorUid === params.uid) {
        throw new Error('You cannot mark your own review as helpful.');
      }

      const currentHelpful =
        typeof reviewSnap.data().helpfulCount === 'number'
          ? Math.max(0, reviewSnap.data().helpfulCount)
          : 0;

      if (helpfulSnap.exists()) {
        const nextCount = Math.max(0, currentHelpful - 1);
        tx.delete(helpfulRef);
        tx.update(reviewRef, { helpfulCount: nextCount });
        return { helpful: false, helpfulCount: nextCount };
      } else {
        const nextCount = currentHelpful + 1;
        tx.set(helpfulRef, {
          uid: params.uid,
          reviewId: params.reviewId,
          createdAt: serverTimestamp(),
        });
        tx.update(reviewRef, { helpfulCount: nextCount });
        return { helpful: true, helpfulCount: nextCount };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Content Safety Reporting (content_reports/{type}__{targetId}__{uid})
// ---------------------------------------------------------------------------

export function buildReportDocId(
  targetType: ContentReportTargetType,
  targetId: string,
  uid: string
): string {
  return `${targetType}__${targetId}__${uid}`;
}

export async function hasUserReportedTarget(params: {
  targetType: ContentReportTargetType;
  targetId: string;
  uid: string;
}): Promise<boolean> {
  const db = getFirestoreDb();
  if (!db || !params.uid || !params.targetId) return false;

  const col = APP_CONFIG.firestoreCollections.contentReports;
  const reportId = buildReportDocId(params.targetType, params.targetId, params.uid);

  try {
    const snap = await getDoc(doc(db, col, reportId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function submitContentReport(params: {
  targetType: ContentReportTargetType;
  targetId: string;
  parentId?: string;
  targetAuthorUid: string;
  targetAuthorName: string;
  targetPreview: string;
  user: User;
  profile: UserProfile | null;
  reason: ContentReportReason;
  details: string;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error('Database service is not configured.');

  if (params.targetAuthorUid === params.user.uid) {
    throw new Error('You cannot report your own content.');
  }

  const col = APP_CONFIG.firestoreCollections.contentReports;
  const reportId = buildReportDocId(
    params.targetType,
    params.targetId,
    params.user.uid
  );
  const reportRef = doc(db, col, reportId);
  const path = `${col}/${reportId}`;

  const identity = resolveAuthorIdentity(params.user, params.profile);
  const details = sanitizePlainText(params.details, REPORT_DETAILS_MAX_LENGTH, true);
  const targetPreview = sanitizePlainText(params.targetPreview, 300, false);
  const targetAuthorName = sanitizePlainText(params.targetAuthorName, 100, false);

  try {
    const existing = await getDoc(reportRef);
    if (existing.exists()) {
      throw new Error('You have already reported this content.');
    }

    await setDoc(reportRef, {
      reportId,
      targetType: params.targetType,
      targetId: params.targetId,
      parentId: sanitizePlainText(params.parentId ?? '', 128, false),
      targetAuthorUid: params.targetAuthorUid,
      targetAuthorName,
      targetPreview,
      reporterUid: params.user.uid,
      reporterUsername: identity.authorUsername,
      reason: params.reason,
      details,
      status: 'open',
      resolutionNote: '',
      reviewedBy: '',
      reviewedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
