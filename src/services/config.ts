import type { DataSourceOrigin, FirestoreCollectionPaths } from '../types';

export interface AppRuntimeConfig {
  appName: string;
  tagline: string;
  siteUrl: string;
  activeDataSource: DataSourceOrigin;
  youtubeBackendProxyBase: string;
  firebase: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    databaseId: string;
  };
  firestoreCollections: FirestoreCollectionPaths;
}

/**
 * Environment-safe frontend configuration.
 * Private secrets such as YOUTUBE_API_KEY are never included in frontend code.
 */
const DEFAULT_CANONICAL_SITE_URL = 'https://streamworld.online';
const LEGACY_FIREBASE_HOSTING_ORIGIN = 'https://streamworld-700b6.web.app';
const rawConfiguredSiteUrl = (import.meta.env.VITE_SITE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const APP_CONFIG: AppRuntimeConfig = {
  appName: 'StreamWorld',
  tagline: 'One Platform. Every Game. Live Around the World.',
  siteUrl:
    !rawConfiguredSiteUrl || rawConfiguredSiteUrl === LEGACY_FIREBASE_HOSTING_ORIGIN
      ? DEFAULT_CANONICAL_SITE_URL
      : rawConfiguredSiteUrl,
  activeDataSource: 'firestore',
  youtubeBackendProxyBase: '/api/youtube',
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
    authDomain:
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'streamworld-700b6.firebaseapp.com',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'streamworld-700b6',
    storageBucket:
      import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'streamworld-700b6.firebasestorage.app',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
    databaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)',
  },
  firestoreCollections: {
    liveStreams: 'live_streams',
    videos: 'videos',
    games: 'games',
    streams: 'streams',
    creators: 'creators',
    countries: 'countries',
    syncStatus: 'syncMetadata',
    users: 'users',
    publicProfiles: 'public_profiles',
    usernames: 'usernames',
    creatorFollowers: 'creator_followers',
    adminUsers: 'admin_users',
    adminAuditLogs: 'admin_audit_logs',
    communityPosts: 'community_posts',
    gameReviews: 'game_reviews',
    contentReports: 'content_reports',
    communityBotConfig: 'community_bot_config',
    communityBotTopics: 'community_bot_topics',
    communityBotActivity: 'community_bot_activity',
    affiliateProducts: 'affiliate_products',
  },
};
