import { isFirebaseConfigured } from '../lib/firebase';
import type { CreatorProfile, GameCategory, StreamItem } from '../types';
import { APP_CONFIG } from './config';

export interface FirestoreHealthState {
  configured: boolean;
  projectId: string | null;
  databaseId: string;
  collections: typeof APP_CONFIG.firestoreCollections;
}

/**
 * Firebase Firestore Repository
 * Provides configuration status and collection paths for streamworld-700b6.
 * Live stream reads are served by firestoreStreamsService (`live_streams` collection).
 */
export class FirestoreDiscoveryRepository {
  getStatus(): FirestoreHealthState {
    return {
      configured: isFirebaseConfigured(),
      projectId: APP_CONFIG.firebase.projectId || null,
      databaseId: APP_CONFIG.firebase.databaseId,
      collections: APP_CONFIG.firestoreCollections,
    };
  }

  async getCachedGames(): Promise<GameCategory[]> {
    return [];
  }

  async getCachedStreams(): Promise<StreamItem[]> {
    return [];
  }

  async getCachedCreators(): Promise<CreatorProfile[]> {
    return [];
  }
}

export const firestoreRepository = new FirestoreDiscoveryRepository();
