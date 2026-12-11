import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { getFirestoreDb } from '../lib/firebase';
import type { AdminRole } from '../types';
import { APP_CONFIG } from './config';

export const AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL = 'muhammadkamran4122@gmail.com';

/**
 * Verifies the signed-in user's admin allowlist record (`admin_users/{uid}`).
 * Client writes to `admin_users` are strictly denied in firestore.rules.
 */
export async function fetchMyAdminRole(user: User): Promise<AdminRole> {
  const db = getFirestoreDb();
  if (!db || !user?.uid || !user.emailVerified || !user.email) {
    return null;
  }

  const col = APP_CONFIG.firestoreCollections.adminUsers;
  const authEmailLower = user.email.trim().toLowerCase();

  try {
    const snap = await getDoc(doc(db, col, user.uid));
    if (!snap.exists()) {
      return null;
    }

    const data = snap.data() as {
      email?: unknown;
      role?: unknown;
      active?: unknown;
    };

    if (data.active !== true || typeof data.email !== 'string') {
      return null;
    }

    const allowlistEmailLower = data.email.trim().toLowerCase();
    if (allowlistEmailLower !== authEmailLower) {
      return null;
    }

    if (
      data.role === 'super_admin' &&
      authEmailLower === AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL
    ) {
      return 'super_admin';
    }

    if (data.role === 'admin') {
      return 'admin';
    }

    return null;
  } catch {
    return null;
  }
}
