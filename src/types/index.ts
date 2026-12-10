export type DataSourceOrigin = 'demo' | 'youtube_api_v3' | 'firestore_cache' | 'firestore';

export type GameDiscoveryCategory =
  | 'Action & Adventure'
  | 'Battle Royale'
  | 'FPS & Tactical Shooter'
  | 'MOBA'
  | 'Sports & Racing'
  | 'RPG & MMORPG'
  | 'Survival & Sandbox'
  | 'Mobile Gaming';

export type GameSlug =
  | 'gta-6'
  | 'gta-5'
  | 'minecraft'
  | 'roblox'
  | 'fortnite'
  | 'pubg-battlegrounds'
  | 'pubg-mobile'
  | 'free-fire'
  | 'call-of-duty-warzone'
  | 'call-of-duty-mobile'
  | 'counter-strike-2'
  | 'valorant'
  | 'league-of-legends'
  | 'dota-2'
  | 'mobile-legends-bang-bang'
  | 'honor-of-kings'
  | 'apex-legends'
  | 'overwatch-2'
  | 'rainbow-six-siege'
  | 'rocket-league'
  | 'ea-sports-fc-26'
  | 'efootball'
  | 'genshin-impact'
  | 'honkai-star-rail'
  | 'wuthering-waves'
  | 'world-of-warcraft'
  | 'final-fantasy-xiv'
  | 'rust'
  | 'ark-survival-ascended'
  | 'palworld'
  | 'marvel-rivals'
  | 'dead-by-daylight'
  | 'brawl-stars'
  | 'clash-royale'
  | 'clash-of-clans'
  | 'stumble-guys'
  | 'among-us'
  | 'terraria'
  | 'elden-ring'
  | 'red-dead-redemption-2';

export type PageRoute =
  | { page: 'home' }
  | { page: 'live' }
  | { page: 'videos' }
  | { page: 'trending' }
  | { page: 'games' }
  | { page: 'game'; slug: GameSlug }
  | { page: 'countries' }
  | { page: 'country'; code: string }
  | { page: 'creators' }
  | { page: 'explore' }
  | { page: 'watch'; id: string }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'privacy' }
  | { page: 'terms' }
  | { page: 'login' }
  | { page: 'signup' }
  | { page: 'forgotPassword' }
  | { page: 'profile' }
  | { page: 'editProfile' }
  | { page: 'account' }
  | { page: 'admin' }
  | { page: 'feed' }
  | { page: 'notifications' }
  | { page: 'community' }
  | { page: 'communityPost'; postId: string }
  | { page: 'publicProfile'; username: string }
  | { page: 'affiliateProducts' }
  | { page: 'notFound'; path: string };

export interface GameCategory {
  id: string;
  slug: GameSlug;
  name: string;
  genre: string;
  categories: GameDiscoveryCategory[];
  publisher: string;
  summary: string;
  artworkUrl?: string;
  fallbackArtworkUrl?: string;
  themeGradient: string;
  accentHex: string;
  emblemCode: string;
  aliases?: string[];
  isPopular: boolean;
}

export interface CountryInfo {
  code: string;
  name: string;
  region: string;
  primaryLanguage: string;
  description: string;
  accentHex: string;
}

export interface CreatorProfile {
  id: string;
  name: string;
  handle: string;
  countryCode: string;
  countryName: string;
  language: string;
  primaryGameSlug: GameSlug;
  primaryGameName: string;
  channelUrl: string;
  initials: string;
  accentHex: string;
  bio: string;
  dataSource: DataSourceOrigin;
}

export interface StreamItem {
  id: string;
  youtubeVideoId: string;
  youtubeUrl: string;
  title: string;
  channelName: string;
  creatorId: string;
  gameSlug: GameSlug;
  gameName: string;
  isLive: boolean;
  isFeatured?: boolean;
  isRecentlyStarted?: boolean;
  sampleViewerCount?: number;
  durationLabel: string;
  durationMinutes: number;
  startedAgoLabel?: string;
  publishedLabel: string;
  countryCode: string;
  countryName: string;
  language: string;
  thumbnailUrl?: string;
  accentHex: string;
  description: string;
  dataSource: DataSourceOrigin;
}

/**
 * Raw Firestore document structure stored in `live_streams` collection.
 */
export interface FirestoreLiveStreamDoc {
  videoId?: string;
  title?: string;
  channelId?: string;
  channelTitle?: string;
  gameCategory?: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  status?: string;
  discoveredAt?: unknown;
  publishedAt?: unknown;
  actualEndTime?: unknown;
  archivedAt?: unknown;
}

/**
 * Normalized livestream record mapped from Firestore `live_streams`.
 */
export interface LiveStreamRecord {
  id: string;
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  gameCategory: string;
  matchedGameSlug?: GameSlug;
  thumbnailUrl: string;
  videoUrl: string;
  status: string;
  discoveredAt: Date | null;
  publishedAt: Date | null;
  discoveredAtIso: string;
  publishedAtIso: string;
}

/**
 * Raw Firestore document structure stored in `videos` collection.
 */
export interface FirestoreVideoDoc {
  videoId?: string;
  title?: string;
  channelId?: string;
  channelTitle?: string;
  gameCategory?: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  publishedAt?: unknown;
  actualStartTime?: unknown;
  actualEndTime?: unknown;
  archivedAt?: unknown;
  status?: string;
  source?: string;
}

/**
 * Normalized video record mapped from Firestore `videos` (or curated catalog fallback).
 */
export interface VideoRecord {
  id: string;
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  gameCategory: string;
  matchedGameSlug?: GameSlug;
  thumbnailUrl: string;
  videoUrl: string;
  publishedAt: Date | null;
  actualStartTime: Date | null;
  actualEndTime: Date | null;
  archivedAt: Date | null;
  publishedAtIso: string;
  actualEndTimeIso: string;
  archivedAtIso: string;
  publishedLabel?: string;
  durationLabel?: string;
  description?: string;
  countryCode?: string;
  countryName?: string;
  language?: string;
  status: string;
  source: string;
  origin: 'firestore' | 'catalog';
}

export type SortOption = 'popular' | 'recent' | 'duration';

export type LiveSortOption = 'latest_discovery' | 'latest_published' | 'title_asc';

export type VideoSortOption = 'latest_published' | 'latest_archived' | 'title_asc';

export interface StreamFilterState {
  searchQuery: string;
  gameSlug: string;
  countryCode: string;
  language: string;
  liveOnly: boolean;
  sortBy: SortOption;
}

export interface LiveStreamFilterState {
  searchQuery: string;
  gameCategory: string;
  sortBy: LiveSortOption;
}

export interface VideoFilterState {
  searchQuery: string;
  gameCategory: string;
  sortBy: VideoSortOption;
}

export interface YouTubeBackendQuery {
  q?: string;
  gameName?: string;
  regionCode?: string;
  relevanceLanguage?: string;
  eventType?: 'live' | 'completed';
  order?: 'viewCount' | 'date' | 'relevance';
  maxResults?: number;
}

export interface FirestoreCollectionPaths {
  liveStreams: string;
  videos: string;
  games: string;
  streams: string;
  creators: string;
  countries: string;
  syncStatus: string;
  users: string;
  publicProfiles: string;
  usernames: string;
  creatorFollowers: string;
  adminUsers: string;
  adminAuditLogs: string;
  communityPosts: string;
  gameReviews: string;
  contentReports: string;
  communityBotConfig: string;
  communityBotTopics: string;
  communityBotActivity: string;
  affiliateProducts: string;
  gearDiscoveryConfig: string;
  gearDiscoveryCandidates: string;
  gearDiscoveryLogs: string;
}

export interface FirestoreUserDoc {
  uid?: string;
  username?: string;
  usernameLower?: string;
  displayName?: string;
  email?: string;
  photoURL?: string;
  bio?: string;
  country?: string;
  favoriteGames?: string[];
  showFavoriteGamesPublic?: boolean;
  showFollowingPublic?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  emailVerified?: boolean;
}

export interface UserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  email: string;
  photoURL: string;
  bio: string;
  country: string;
  favoriteGames: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
  createdAtIso: string;
  updatedAtIso: string;
  emailVerified: boolean;
}

export interface PublicUserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  photoURL: string;
  bio: string;
  country: string;
  favoriteGames: string[];
  showFavoriteGamesPublic: boolean;
  showFollowingPublic: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface UsernameReservationDoc {
  uid: string;
  username: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EditableProfileInput {
  username: string;
  displayName: string;
  bio: string;
  country: string;
  photoURL: string;
}

export interface RegisterWithEmailInput {
  email: string;
  password: string;
  username: string;
  country?: string;
}

export type AdminRole = 'super_admin' | 'admin' | null;

export interface AdminDashboardStats {
  totalUsers: number;
  activeLiveStreams: number;
  endedStreams: number;
  hiddenStreams: number;
  publishedVideos: number;
  hiddenVideos: number;
}

export interface AdminAuditEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAtIso: string;
}

export interface AdminUserItem {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  photoURL: string;
  country: string;
  bio: string;
  emailVerified: boolean;
  role: 'super_admin' | 'admin' | 'user';
  createdAtIso: string;
  updatedAtIso: string;
}

export type AdminStreamStatus = 'live' | 'ended' | 'hidden' | 'unavailable';
export type AdminVideoStatus = 'published' | 'hidden';

export interface AdminStreamItem {
  id: string;
  videoId: string;
  title: string;
  channelTitle: string;
  gameCategory: string;
  thumbnailUrl: string;
  status: string;
  discoveredAtIso: string;
  publishedAtIso: string;
  actualEndTimeIso: string;
}

export interface AdminVideoItem {
  id: string;
  videoId: string;
  title: string;
  channelTitle: string;
  gameCategory: string;
  thumbnailUrl: string;
  status: string;
  source: string;
  publishedAtIso: string;
  archivedAtIso: string;
}

export type CreatorEntityType = 'directory' | 'youtube' | 'user';

export interface CreatorFollowTarget {
  creatorKey: string;
  creatorType: CreatorEntityType;
  creatorName: string;
  handle: string;
  channelId: string;
  channelUrl: string;
  targetUid: string;
  primaryGame: string;
  avatarUrl: string;
  accentHex: string;
}

export interface FollowedCreatorItem extends CreatorFollowTarget {
  uid: string;
  createdAtIso: string;
}

export interface FavoriteGameItem {
  uid: string;
  itemId: string;
  itemType: 'game';
  gameSlug: GameSlug;
  title: string;
  genre: string;
  artworkUrl: string;
  accentHex: string;
  createdAtIso: string;
}

export interface WatchlistEntryInput {
  videoId: string;
  title: string;
  channelTitle: string;
  channelId?: string;
  creatorKey?: string;
  gameCategory: string;
  matchedGameSlug?: string;
  thumbnailUrl: string;
  videoUrl: string;
  contentType: 'live' | 'video';
  publishedAtIso?: string;
}

export interface WatchlistItem {
  uid: string;
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  creatorKey: string;
  gameCategory: string;
  matchedGameSlug: string;
  thumbnailUrl: string;
  videoUrl: string;
  contentType: 'live' | 'video';
  publishedAtIso: string;
  createdAtIso: string;
}

export interface WatchHistoryInput {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  channelTitle: string;
  channelId?: string;
  creatorKey?: string;
  gameCategory: string;
  matchedGameSlug?: string;
  videoUrl: string;
  contentType: 'live' | 'video';
}

export interface WatchHistoryItem {
  uid: string;
  videoId: string;
  title: string;
  thumbnailUrl: string;
  channelTitle: string;
  channelId: string;
  creatorKey: string;
  gameCategory: string;
  matchedGameSlug: string;
  videoUrl: string;
  contentType: 'live' | 'video';
  watchedAtIso: string;
  viewCount: number;
}

export type UserNotificationType = 'creator_live' | 'creator_video' | 'account';

export interface UserNotificationItem {
  id: string;
  uid: string;
  type: UserNotificationType;
  title: string;
  message: string;
  creatorKey: string;
  creatorName: string;
  videoId: string;
  read: boolean;
  createdAtIso: string;
}

export interface UserPreferences {
  uid: string;
  notifyCreatorLive: boolean;
  notifyCreatorVideo: boolean;
  notifyAccount: boolean;
  showFavoriteGamesPublic: boolean;
  showFollowingPublic: boolean;
  processedEventKeys: string[];
  updatedAtIso: string;
}

// ---------------------------------------------------------------------------
// Phase 4: Gaming Community, Comments, Reactions, Reviews & Moderation
// ---------------------------------------------------------------------------

export type CommunityCategory =
  | 'General Gaming'
  | 'PC Gaming'
  | 'PlayStation'
  | 'Xbox'
  | 'Mobile Gaming'
  | 'Esports'
  | 'Gaming News'
  | 'Game Help & Guides'
  | 'Looking for Teammates';

export type CommunityContentStatus = 'published' | 'hidden' | 'removed';

export type CommunitySortOption = 'latest' | 'trending';

export type BotPersonaId =
  | 'gamepulse'
  | 'esportsx'
  | 'techgamer'
  | 'mobilearena';

export interface BotPersonaInfo {
  botId: BotPersonaId;
  authorUid: string;
  username: string;
  displayName: string;
  specialty: string;
  bio: string;
  discussionStyle: string;
  interests: string[];
  primaryCategory: CommunityCategory;
  accentHex: string;
  avatarInitials: string;
  defaultAvatarUrl: string;
}

export interface CommunityPostItem {
  id: string;
  postId: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  isBot: boolean;
  botId: string;
  botLabel: string;
  sourceType: 'human' | 'bot_automation';
  topicId: string;
  sourceTitle: string;
  sourceUrl: string;
  sourcePublishedAtIso: string;
  isEvergreenFallback: boolean;
  botReplyCount: number;
  title: string;
  body: string;
  category: CommunityCategory;
  gameSlug: string;
  gameName: string;
  status: CommunityContentStatus;
  moderationReason: string;
  moderatedBy: string;
  moderatedAtIso: string;
  likeCount: number;
  commentCount: number;
  engagementScore: number;
  createdAtIso: string;
  updatedAtIso: string;
  editedAtIso: string;
  createdAtMs: number;
}

export interface CommunityCommentItem {
  id: string;
  commentId: string;
  postId: string;
  parentCommentId: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  isBot: boolean;
  botId: string;
  botLabel: string;
  sourceType: 'human' | 'bot_automation';
  body: string;
  status: CommunityContentStatus;
  moderationReason: string;
  moderatedBy: string;
  moderatedAtIso: string;
  likeCount: number;
  createdAtIso: string;
  updatedAtIso: string;
  editedAtIso: string;
  createdAtMs: number;
}

export type GameReviewSortOption = 'newest' | 'helpful';

export interface GameReviewItem {
  id: string;
  reviewId: string;
  gameSlug: string;
  gameName: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  rating: number;
  title: string;
  body: string;
  helpfulCount: number;
  status: CommunityContentStatus;
  moderationReason: string;
  moderatedBy: string;
  moderatedAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
  editedAtIso: string;
  createdAtMs: number;
}

export interface GameReviewSummary {
  averageRating: number;
  totalCount: number;
}

export type ContentReportTargetType = 'post' | 'comment' | 'review';

export type ContentReportReason =
  | 'spam'
  | 'harassment'
  | 'hate_or_abuse'
  | 'inappropriate'
  | 'misleading'
  | 'other';

export type ContentReportStatus =
  | 'open'
  | 'under_review'
  | 'resolved_hidden'
  | 'resolved_removed'
  | 'dismissed';

export interface ContentReportItem {
  id: string;
  reportId: string;
  targetType: ContentReportTargetType;
  targetId: string;
  parentId: string;
  targetAuthorUid: string;
  targetAuthorName: string;
  targetPreview: string;
  reporterUid: string;
  reporterUsername: string;
  reason: ContentReportReason;
  details: string;
  status: ContentReportStatus;
  resolutionNote: string;
  reviewedBy: string;
  reviewedAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export type BotRunFetchStatus = 'idle' | 'success' | 'partial' | 'error' | 'paused';
export type BotQuotaStatus = 'ok' | 'warning' | 'exceeded';

export interface CommunityBotConfig {
  masterEnabled: boolean;
  paused: boolean;
  bots: Record<BotPersonaId, boolean>;
  dailyPostLimit: number;
  dailyReplyLimit: number;
  maxBotRepliesPerThread: number;
  lastTopicFetchAtIso: string;
  lastTopicFetchStatus: BotRunFetchStatus;
  lastRunDate: string;
  topicsCollectedToday: number;
  postsCreatedToday: number;
  repliesCreatedToday: number;
  urlFetchCallsToday: number;
  lastErrorMessage: string;
  lastQuotaStatus: BotQuotaStatus;
  updatedAtIso: string;
  updatedBy: string;
  existsInFirestore: boolean;
}

export type BotTopicStatus =
  | 'collected'
  | 'used'
  | 'rejected_duplicate'
  | 'rejected_stale'
  | 'rejected_irrelevant';

export interface CommunityBotTopicItem {
  id: string;
  topicId: string;
  title: string;
  sourceTitle: string;
  sourceUrl: string;
  publishedAtIso: string;
  retrievedDate: string;
  retrievedAtIso: string;
  category: CommunityCategory;
  botId: BotPersonaId;
  gameSlug: string;
  gameName: string;
  isEvergreen: boolean;
  status: BotTopicStatus;
  usedPostId: string;
}

export type BotActivityActionType =
  | 'topic_fetch'
  | 'bot_post'
  | 'bot_reply'
  | 'paused_skip'
  | 'error';

export interface CommunityBotActivityItem {
  id: string;
  activityId: string;
  runDate: string;
  actionType: BotActivityActionType;
  botId: string;
  summary: string;
  postId: string;
  topicId: string;
  urlFetchCalls: number;
  status: 'success' | 'skipped' | 'error';
  errorMessage: string;
  createdAtIso: string;
}

// ---------------------------------------------------------------------------
// Phase 5: Affiliate Products System
// ---------------------------------------------------------------------------

export type AffiliateNetwork = 'AliExpress' | 'Amazon' | 'eBay' | 'Other';

export type AffiliateProductStatus = 'published' | 'unpublished';

export interface AffiliateProductItem {
  id: string;
  productId: string;
  title: string;
  description: string;
  affiliateUrl: string;
  imageUrl: string;
  category: string;
  price: string;
  currency: string;
  originalPrice: string;
  network: AffiliateNetwork;
  targetRegion: string;
  tags: string[];
  status: AffiliateProductStatus;
  createdBy: string;
  updatedBy: string;
  createdAtIso: string;
  updatedAtIso: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AffiliateProductInput {
  title: string;
  description?: string;
  affiliateUrl: string;
  imageUrl: string;
  category: string;
  price?: string;
  currency?: string;
  originalPrice?: string;
  network: AffiliateNetwork;
  targetRegion?: string;
  tags?: string[];
  status: AffiliateProductStatus;
}

// ---------------------------------------------------------------------------
// Phase 6: Gaming Gear Auto Discovery (Phase 1 - API-Ready + Demo Mode)
// ---------------------------------------------------------------------------

export type GearDiscoveryCategoryId =
  | 'gaming_mice_keyboards'
  | 'headsets_microphones'
  | 'controllers_gamepads'
  | 'gaming_chairs_desks'
  | 'pc_components_accessories'
  | 'rgb_lighting_streaming'
  | 'console_gaming_accessories'
  | 'mobile_gaming_accessories';

export type GearDiscoveryProviderId = 'demo_mock' | 'aliexpress_api';

export type GearDiscoveryCandidateStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'published';

export type GearDiscoveryScanStatus =
  | 'idle'
  | 'success'
  | 'partial'
  | 'error'
  | 'not_configured';

export type GearDiscoveryConfidence = 'high' | 'medium' | 'low';

export interface GearDiscoveryCategoryDefinition {
  id: GearDiscoveryCategoryId;
  label: string;
  mappedCatalogCategory: string;
}

export interface GearDiscoveryRelevanceResult {
  score: number;
  matchedCategory: GearDiscoveryCategoryId | null;
  matchedCategoryLabel: string;
  mappedCatalogCategory: string;
  confidence: GearDiscoveryConfidence;
  matchedKeywords: string[];
  negativeKeywords: string[];
  scoreReasons: string[];
  passedFilter: boolean;
  filterFailureReason: string;
}

export interface GearDiscoveryMetricSignal {
  available: boolean;
  value: number | null;
  points: number;
  maxPoints: number;
  displayValue: string;
}

export interface GearDiscoveryPopularityResult {
  score: number;
  availableSignalsCount: number;
  totalSignalsCount: number;
  completenessLabel: string;
  ordersSignal: GearDiscoveryMetricSignal;
  ratingSignal: GearDiscoveryMetricSignal;
  reviewsSignal: GearDiscoveryMetricSignal;
  discountSignal: GearDiscoveryMetricSignal;
}

export interface GearDiscoveryDuplicateStatus {
  isDuplicate: boolean;
  duplicateReason: string;
  matchedExistingProductId: string;
  matchedCandidateId: string;
}

export interface GearDiscoveryRawCandidate {
  externalProductId: string;
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  title: string;
  description: string;
  productUrl: string;
  affiliateUrl: string;
  imageUrl: string;
  sourceCategory: string;
  price: string;
  originalPrice: string;
  currency: string;
  network: AffiliateNetwork;
  targetRegion: string;
  tags: string[];
  ordersCount: number | null;
  rating: number | null;
  reviewCount: number | null;
  commissionRate: number | null;
}

export interface GearDiscoveryCandidateItem {
  id: string;
  candidateId: string;
  externalProductId: string;
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  title: string;
  description: string;
  productUrl: string;
  affiliateUrl: string;
  imageUrl: string;
  sourceCategory: string;
  discoveryCategoryId: GearDiscoveryCategoryId | '';
  category: string;
  price: string;
  originalPrice: string;
  currency: string;
  network: AffiliateNetwork;
  targetRegion: string;
  tags: string[];
  ordersCount: number | null;
  rating: number | null;
  reviewCount: number | null;
  commissionRate: number | null;
  relevanceScore: number;
  relevanceConfidence: GearDiscoveryConfidence;
  matchedKeywords: string[];
  scoreReasons: string[];
  popularityScore: number;
  availableMetricsCount: number;
  reviewStatus: GearDiscoveryCandidateStatus;
  rejectionReason: string;
  duplicateWarning: string;
  publishedProductId: string;
  lastScanId: string;
  createdBy: string;
  updatedBy: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface GearDiscoveryCandidateEditInput {
  title: string;
  description: string;
  category: string;
  discoveryCategoryId: GearDiscoveryCategoryId | '';
  productUrl: string;
  affiliateUrl: string;
  imageUrl: string;
  price: string;
  originalPrice: string;
  currency: string;
  network: AffiliateNetwork;
  targetRegion: string;
  tags: string[];
}

export interface GearDiscoveryValidationSummary {
  isValidForApproval: boolean;
  isReadyToPublish: boolean;
  blockingErrors: string[];
  incompleteWarnings: string[];
  unavailableMetrics: string[];
  publishBlockReasons: string[];
  duplicateStatus: GearDiscoveryDuplicateStatus;
}

export type GearProviderErrorCode =
  | 'NONE'
  | 'NOT_CONFIGURED'
  | 'API_APPROVAL_PENDING'
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'UNSUPPORTED_IN_DEMO'
  | 'PROVIDER_UNAVAILABLE';

export interface GearDiscoveryConfig {
  enabled: boolean;
  enabledCategories: GearDiscoveryCategoryId[];
  minRelevanceScore: number;
  minRating: number | null;
  maxCandidatesPerScan: number;
  requireApprovalBeforePublish: boolean;
  preferredCurrency: string;
  activeProvider: GearDiscoveryProviderId;
  scheduleEnabled: boolean;
  scheduleHourUtc: number;
  lastScanAtIso: string;
  lastScanStatus: GearDiscoveryScanStatus;
  lastScanMode: 'demo' | 'aliexpress_api' | 'none';
  lastScanSummary: string;
  lastScanError: string;
  updatedAtIso: string;
  updatedBy: string;
  existsInFirestore: boolean;
}

export interface GearDiscoveryConfigInput {
  enabled: boolean;
  enabledCategories: GearDiscoveryCategoryId[];
  minRelevanceScore: number;
  minRating: number | null;
  maxCandidatesPerScan: number;
  requireApprovalBeforePublish: boolean;
  preferredCurrency: string;
  activeProvider: GearDiscoveryProviderId;
  scheduleEnabled: boolean;
  scheduleHourUtc: number;
}

export interface GearDiscoveryLogItem {
  id: string;
  logId: string;
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  status: GearDiscoveryScanStatus;
  scannedCount: number;
  acceptedCount: number;
  filteredOutCount: number;
  duplicateCount: number;
  summary: string;
  errorMessage: string;
  actorEmail: string;
  createdAtIso: string;
}



