import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { APP_CONFIG } from '../services/config';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | null;
    email: string | null;
    emailVerified: boolean | null;
    isAnonymous: boolean | null;
    tenantId: string | null;
    providerInfo: Array<{
      providerId: string | null;
      email: string | null;
    }>;
  };
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    APP_CONFIG.firebase.apiKey &&
      APP_CONFIG.firebase.projectId &&
      APP_CONFIG.firebase.appId
  );
}

let firebaseAppInstance: FirebaseApp | null = null;
let firestoreInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let persistenceConfigured = false;
let googleProviderInstance: GoogleAuthProvider | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }

  if (firebaseAppInstance) {
    return firebaseAppInstance;
  }

  const existingApps = getApps();
  if (existingApps.length > 0) {
    firebaseAppInstance = existingApps[0];
    return firebaseAppInstance;
  }

  firebaseAppInstance = initializeApp({
    apiKey: APP_CONFIG.firebase.apiKey,
    authDomain: APP_CONFIG.firebase.authDomain,
    projectId: APP_CONFIG.firebase.projectId,
    storageBucket: APP_CONFIG.firebase.storageBucket,
    messagingSenderId: APP_CONFIG.firebase.messagingSenderId || undefined,
    appId: APP_CONFIG.firebase.appId,
  });

  return firebaseAppInstance;
}

export function getFirebaseAuth(): Auth | null {
  if (authInstance) {
    return authInstance;
  }

  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  authInstance = getAuth(app);
  if (!persistenceConfigured && typeof window !== 'undefined') {
    persistenceConfigured = true;
    void setPersistence(authInstance, browserLocalPersistence).catch(() => {
      // Persistence fallback handled silently by Firebase SDK
    });
  }

  return authInstance;
}

export function getGoogleAuthProvider(): GoogleAuthProvider {
  if (!googleProviderInstance) {
    googleProviderInstance = new GoogleAuthProvider();
    googleProviderInstance.setCustomParameters({
      prompt: 'select_account',
    });
  }
  return googleProviderInstance;
}

export function getFirestoreDb(): Firestore | null {
  if (firestoreInstance) {
    return firestoreInstance;
  }

  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  const databaseId = APP_CONFIG.firebase.databaseId;
  const resolvedDatabaseId =
    databaseId && databaseId !== '(default)' ? databaseId : undefined;

  try {
    // Auto-detect long polling when WebChannel streaming stalls behind proxies,
    // strict networks, or sandboxed preview iframes.
    firestoreInstance = initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      resolvedDatabaseId
    );
  } catch {
    firestoreInstance = resolvedDatabaseId
      ? getFirestore(app, resolvedDatabaseId)
      : getFirestore(app);
  }

  return firestoreInstance;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = getFirebaseAuth()?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo: (currentUser?.providerData ?? []).map((provider) => ({
        providerId: provider.providerId ?? null,
        email: provider.email ?? null,
      })),
    },
  };

  console.warn('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFirestoreErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as Partial<FirestoreErrorInfo>;
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
          return 'You do not have permission to perform this action.';
        }
        if (
          parsed.error.toLowerCase().includes('offline') ||
          parsed.error.toLowerCase().includes('could not reach cloud firestore backend')
        ) {
          return 'Unable to connect right now. Check your internet connection and try again.';
        }
        return 'Unable to complete the request right now. Please try again shortly.';
      }
    } catch {
      // Plain error message
    }
    const lowered = err.message.toLowerCase();
    if (lowered.includes('environment variables are missing')) {
      return 'Content service configuration is incomplete.';
    }
    if (
      lowered.includes('offline') ||
      lowered.includes('could not reach cloud firestore backend')
    ) {
      return 'Unable to connect right now. Check your internet connection and try again.';
    }
    return 'Unable to load content right now. Please try again shortly.';
  }
  return 'Unable to load content right now. Please try again shortly.';
}

/**
 * Resolves cleanly without probing unauthorized collections.
 */
export async function validateFirestoreConnection(): Promise<void> {
  return Promise.resolve();
}
