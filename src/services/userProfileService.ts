import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirestoreDb, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  EditableProfileInput,
  FirestoreUserDoc,
  PublicUserProfile,
  UserProfile,
} from '../types';
import { APP_CONFIG } from './config';

export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'moderator',
  'mod',
  'staff',
  'support',
  'streamworld',
  'system',
  'root',
  'null',
  'undefined',
  'login',
  'signup',
  'register',
  'profile',
  'account',
  'settings',
  'api',
]);

export interface PasswordRuleStatus {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  isValid: boolean;
  rules: PasswordRuleStatus[];
  error: string | null;
}

export function validateUsername(rawUsername: string): string | null {
  const trimmed = rawUsername.trim();
  if (!trimmed) {
    return 'Username is required.';
  }
  if (trimmed.length < 3 || trimmed.length > 20) {
    return 'Username must be between 3 and 20 characters.';
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return 'Username can only contain letters, numbers, and underscores.';
  }
  if (RESERVED_USERNAMES.has(trimmed.toLowerCase())) {
    return 'This username is reserved. Please choose another one.';
  }
  return null;
}

export function validateDisplayName(rawDisplayName: string): string | null {
  const trimmed = rawDisplayName.trim();
  if (!trimmed) {
    return 'Display name is required.';
  }
  if (trimmed.length > 50) {
    return 'Display name must be 50 characters or fewer.';
  }
  return null;
}

export function validateBio(rawBio: string): string | null {
  if (rawBio.trim().length > 300) {
    return 'Bio must be 300 characters or fewer.';
  }
  return null;
}

export function validateCountry(rawCountry: string): string | null {
  if (rawCountry.trim().length > 80) {
    return 'Country name must be 80 characters or fewer.';
  }
  return null;
}

export function validatePhotoUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 500) {
    return 'Profile picture URL must be 500 characters or fewer.';
  }
  if (!trimmed.startsWith('https://')) {
    return 'Profile picture URL must begin with https://.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return 'Enter a valid https:// image URL.';
    }
    return null;
  } catch {
    return 'Enter a valid https:// image URL.';
  }
}

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const rules: PasswordRuleStatus[] = [
    { id: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { id: 'upper', label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One lowercase letter (a-z)', met: /[a-z]/.test(password) },
    { id: 'number', label: 'One number (0-9)', met: /[0-9]/.test(password) },
    {
      id: 'special',
      label: 'One special character (!@#$...)',
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];
  const unmet = rules.filter((r) => !r.met);
  return {
    isValid: unmet.length === 0,
    rules,
    error: unmet.length > 0 ? `Password requires: ${unmet[0].label.toLowerCase()}.` : null,
  };
}

function parseFirestoreDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  return null;
}

function sanitizeHttpsPhotoUrl(url: string | null | undefined): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed || trimmed.length > 500 || !trimmed.startsWith('https://')) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? trimmed : '';
  } catch {
    return '';
  }
}

export function mapFirestoreUserDoc(uid: string, data: FirestoreUserDoc): UserProfile {
  const createdAt = parseFirestoreDate(data.createdAt);
  const updatedAt = parseFirestoreDate(data.updatedAt);
  const username = (data.username ?? '').trim() || `gamer_${uid.slice(0, 6)}`;
  const usernameLower = (data.usernameLower ?? username).toLowerCase();

  return {
    uid: (data.uid ?? uid).trim(),
    username,
    usernameLower,
    displayName: (data.displayName ?? username).trim(),
    email: (data.email ?? '').trim(),
    photoURL: sanitizeHttpsPhotoUrl(data.photoURL),
    bio: (data.bio ?? '').trim(),
    country: (data.country ?? '').trim(),
    favoriteGames: Array.isArray(data.favoriteGames)
      ? data.favoriteGames.filter((item): item is string => typeof item === 'string')
      : [],
    createdAt,
    updatedAt,
    createdAtIso: createdAt ? createdAt.toISOString() : '',
    updatedAtIso: updatedAt ? updatedAt.toISOString() : '',
    emailVerified: Boolean(data.emailVerified),
  };
}

export function mapFirestorePublicProfileDoc(
  uid: string,
  data: Omit<FirestoreUserDoc, 'email' | 'emailVerified'>
): PublicUserProfile {
  const createdAt = parseFirestoreDate(data.createdAt);
  const updatedAt = parseFirestoreDate(data.updatedAt);
  const username = (data.username ?? '').trim() || `gamer_${uid.slice(0, 6)}`;
  const usernameLower = (data.usernameLower ?? username).toLowerCase();

  return {
    uid: (data.uid ?? uid).trim(),
    username,
    usernameLower,
    displayName: (data.displayName ?? username).trim(),
    photoURL: sanitizeHttpsPhotoUrl(data.photoURL),
    bio: (data.bio ?? '').trim(),
    country: (data.country ?? '').trim(),
    favoriteGames: Array.isArray(data.favoriteGames)
      ? data.favoriteGames.filter((item): item is string => typeof item === 'string')
      : [],
    showFavoriteGamesPublic:
      typeof data.showFavoriteGamesPublic === 'boolean' ? data.showFavoriteGamesPublic : true,
    showFollowingPublic:
      typeof data.showFollowingPublic === 'boolean' ? data.showFollowingPublic : true,
    createdAt,
    updatedAt,
    createdAtIso: createdAt ? createdAt.toISOString() : '',
    updatedAtIso: updatedAt ? updatedAt.toISOString() : '',
  };
}

function buildSanitizedHandleBase(seed: string, fallbackUid: string): string {
  const cleaned = seed
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  let base = cleaned.slice(0, 14);
  if (base.length < 3 || RESERVED_USERNAMES.has(base.toLowerCase())) {
    base = `gamer_${fallbackUid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'player'}`;
  }
  return base.slice(0, 14);
}

function buildCandidateHandles(user: User): string[] {
  const emailLocal = (user.email ?? '').split('@')[0] ?? '';
  const seed = user.displayName || emailLocal || `gamer_${user.uid.slice(0, 6)}`;
  const base = buildSanitizedHandleBase(seed, user.uid);

  const candidates = [base];
  const uidSuffix = user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toLowerCase() || '101';
  candidates.push(`${base.slice(0, 15)}_${uidSuffix}`);
  for (let i = 0; i < 4; i += 1) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    candidates.push(`${base.slice(0, 15)}_${rand}`);
  }
  return Array.from(new Set(candidates)).filter((handle) => validateUsername(handle) === null);
}

export async function isUsernameAvailable(
  rawUsername: string
): Promise<{ available: boolean; error?: string }> {
  const validationError = validateUsername(rawUsername);
  if (validationError) {
    return { available: false, error: validationError };
  }

  const db = getFirestoreDb();
  if (!db) {
    return { available: false, error: 'Database service is not configured.' };
  }

  const usernameLower = rawUsername.trim().toLowerCase();
  const path = `${APP_CONFIG.firestoreCollections.usernames}/${usernameLower}`;

  try {
    const snap = await getDoc(doc(db, APP_CONFIG.firestoreCollections.usernames, usernameLower));
    return {
      available: !snap.exists(),
      error: snap.exists() ? 'This username is already taken.' : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirestoreDb();
  if (!db || !uid) {
    return null;
  }

  const path = `${APP_CONFIG.firestoreCollections.users}/${uid}`;
  try {
    const snap = await getDoc(doc(db, APP_CONFIG.firestoreCollections.users, uid));
    if (!snap.exists()) {
      return null;
    }
    return mapFirestoreUserDoc(uid, snap.data() as FirestoreUserDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPublicProfileByUsername(
  rawUsername: string
): Promise<PublicUserProfile | null> {
  const db = getFirestoreDb();
  const normalized = rawUsername.trim().toLowerCase();
  if (!db || !normalized || validateUsername(normalized) !== null) {
    return null;
  }

  const path = APP_CONFIG.firestoreCollections.publicProfiles;
  try {
    const q = query(
      collection(db, APP_CONFIG.firestoreCollections.publicProfiles),
      where('usernameLower', '==', normalized),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return null;
    }
    const first = snap.docs[0];
    return mapFirestorePublicProfileDoc(
      first.id,
      first.data() as Omit<FirestoreUserDoc, 'email' | 'emailVerified'>
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createInitialUserProfile(params: {
  user: User;
  username: string;
  country?: string;
  displayName?: string;
}): Promise<UserProfile> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const trimmedUsername = params.username.trim();
  const usernameError = validateUsername(trimmedUsername);
  if (usernameError) {
    throw new Error(usernameError);
  }

  const trimmedCountry = (params.country ?? '').trim();
  const countryError = validateCountry(trimmedCountry);
  if (countryError) {
    throw new Error(countryError);
  }

  const safeDisplayName = (params.displayName ?? trimmedUsername).trim().slice(0, 50);
  const safePhotoUrl = sanitizeHttpsPhotoUrl(params.user.photoURL);
  const usernameLower = trimmedUsername.toLowerCase();
  const userEmail = (params.user.email ?? '').trim();

  const usersCol = APP_CONFIG.firestoreCollections.users;
  const publicCol = APP_CONFIG.firestoreCollections.publicProfiles;
  const usernamesCol = APP_CONFIG.firestoreCollections.usernames;

  const profileResult = await runTransaction(db, async (tx) => {
    const userRef = doc(db, usersCol, params.user.uid);
    const publicRef = doc(db, publicCol, params.user.uid);
    const usernameRef = doc(db, usernamesCol, usernameLower);

    const [userSnap, publicSnap, usernameSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(publicRef),
      tx.get(usernameRef),
    ]);

    if (userSnap.exists()) {
      const existingProfile = mapFirestoreUserDoc(
        params.user.uid,
        userSnap.data() as FirestoreUserDoc
      );
      if (!publicSnap.exists()) {
        tx.set(publicRef, {
          uid: existingProfile.uid,
          username: existingProfile.username,
          usernameLower: existingProfile.usernameLower,
          displayName: existingProfile.displayName,
          photoURL: existingProfile.photoURL,
          bio: existingProfile.bio,
          country: existingProfile.country,
          favoriteGames: existingProfile.favoriteGames,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return existingProfile;
    }

    if (usernameSnap.exists() && usernameSnap.data()?.uid !== params.user.uid) {
      const err = new Error('That username is already taken. Please choose another one.');
      err.name = 'UsernameTakenError';
      throw err;
    }

    const now = serverTimestamp();

    tx.set(usernameRef, {
      uid: params.user.uid,
      username: trimmedUsername,
      createdAt: now,
      updatedAt: now,
    });

    tx.set(userRef, {
      uid: params.user.uid,
      username: trimmedUsername,
      usernameLower,
      displayName: safeDisplayName,
      email: userEmail,
      photoURL: safePhotoUrl,
      bio: '',
      country: trimmedCountry,
      favoriteGames: [],
      createdAt: now,
      updatedAt: now,
      emailVerified: Boolean(params.user.emailVerified),
    });

    tx.set(publicRef, {
      uid: params.user.uid,
      username: trimmedUsername,
      usernameLower,
      displayName: safeDisplayName,
      photoURL: safePhotoUrl,
      bio: '',
      country: trimmedCountry,
      favoriteGames: [],
      createdAt: now,
      updatedAt: now,
    });

    const localNow = new Date();
    return {
      uid: params.user.uid,
      username: trimmedUsername,
      usernameLower,
      displayName: safeDisplayName,
      email: userEmail,
      photoURL: safePhotoUrl,
      bio: '',
      country: trimmedCountry,
      favoriteGames: [],
      createdAt: localNow,
      updatedAt: localNow,
      createdAtIso: localNow.toISOString(),
      updatedAtIso: localNow.toISOString(),
      emailVerified: Boolean(params.user.emailVerified),
    } satisfies UserProfile;
  });

  return profileResult;
}

export async function ensureGoogleUserProfile(user: User): Promise<UserProfile> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const usersCol = APP_CONFIG.firestoreCollections.users;
  const publicCol = APP_CONFIG.firestoreCollections.publicProfiles;
  const existingSnap = await getDoc(doc(db, usersCol, user.uid));

  if (existingSnap.exists()) {
    const existing = mapFirestoreUserDoc(user.uid, existingSnap.data() as FirestoreUserDoc);

    if (existing.emailVerified !== Boolean(user.emailVerified)) {
      await updateDoc(doc(db, usersCol, user.uid), {
        emailVerified: Boolean(user.emailVerified),
        updatedAt: serverTimestamp(),
      });
      existing.emailVerified = Boolean(user.emailVerified);
    }

    const publicSnap = await getDoc(doc(db, publicCol, user.uid));
    if (!publicSnap.exists()) {
      await runTransaction(db, async (tx) => {
        const recheckPublic = await tx.get(doc(db, publicCol, user.uid));
        if (!recheckPublic.exists()) {
          tx.set(doc(db, publicCol, user.uid), {
            uid: existing.uid,
            username: existing.username,
            usernameLower: existing.usernameLower,
            displayName: existing.displayName,
            photoURL: existing.photoURL,
            bio: existing.bio,
            country: existing.country,
            favoriteGames: existing.favoriteGames,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    }

    return existing;
  }

  const candidates = buildCandidateHandles(user);
  for (const candidate of candidates) {
    try {
      const displayName = (user.displayName ?? candidate).trim().slice(0, 50) || candidate;
      return await createInitialUserProfile({
        user,
        username: candidate,
        displayName,
        country: '',
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'UsernameTakenError') {
        continue;
      }
      throw error;
    }
  }

  const fallbackHandle = `gamer_${Date.now().toString().slice(-8)}`;
  return createInitialUserProfile({
    user,
    username: fallbackHandle,
    displayName: (user.displayName ?? fallbackHandle).trim().slice(0, 50) || fallbackHandle,
    country: '',
  });
}

export async function updateUserProfile(
  uid: string,
  input: EditableProfileInput
): Promise<UserProfile> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const username = input.username.trim();
  const displayName = input.displayName.trim();
  const bio = input.bio.trim();
  const country = input.country.trim();
  const photoURL = input.photoURL.trim();

  const validationError =
    validateUsername(username) ??
    validateDisplayName(displayName) ??
    validateBio(bio) ??
    validateCountry(country) ??
    validatePhotoUrl(photoURL);

  if (validationError) {
    throw new Error(validationError);
  }

  const newUsernameLower = username.toLowerCase();
  const usersCol = APP_CONFIG.firestoreCollections.users;
  const publicCol = APP_CONFIG.firestoreCollections.publicProfiles;
  const usernamesCol = APP_CONFIG.firestoreCollections.usernames;

  try {
    const updated = await runTransaction(db, async (tx) => {
      const userRef = doc(db, usersCol, uid);
      const publicRef = doc(db, publicCol, uid);
      const userSnap = await tx.get(userRef);

      if (!userSnap.exists()) {
        throw new Error('User profile does not exist.');
      }

      const existing = mapFirestoreUserDoc(uid, userSnap.data() as FirestoreUserDoc);
      const oldUsernameLower = existing.usernameLower;
      const usernameChanged = newUsernameLower !== oldUsernameLower;

      const publicSnap = await tx.get(publicRef);
      const newUsernameRef = doc(db, usernamesCol, newUsernameLower);
      const newUsernameSnap = await tx.get(newUsernameRef);
      const oldUsernameRef = doc(db, usernamesCol, oldUsernameLower);
      const oldUsernameSnap = usernameChanged ? await tx.get(oldUsernameRef) : null;

      if (newUsernameSnap.exists() && newUsernameSnap.data()?.uid !== uid) {
        throw new Error('That username is already taken. Please choose another one.');
      }

      const now = serverTimestamp();

      if (usernameChanged) {
        if (oldUsernameSnap?.exists() && oldUsernameSnap.data()?.uid === uid) {
          tx.delete(oldUsernameRef);
        }
        tx.set(newUsernameRef, {
          uid,
          username,
          createdAt: now,
          updatedAt: now,
        });
      } else if (!newUsernameSnap.exists()) {
        tx.set(newUsernameRef, {
          uid,
          username,
          createdAt: now,
          updatedAt: now,
        });
      }

      tx.update(userRef, {
        username,
        usernameLower: newUsernameLower,
        displayName,
        photoURL,
        bio,
        country,
        updatedAt: now,
      });

      if (publicSnap.exists()) {
        tx.update(publicRef, {
          username,
          usernameLower: newUsernameLower,
          displayName,
          photoURL,
          bio,
          country,
          updatedAt: now,
        });
      } else {
        tx.set(publicRef, {
          uid,
          username,
          usernameLower: newUsernameLower,
          displayName,
          photoURL,
          bio,
          country,
          favoriteGames: existing.favoriteGames,
          createdAt: now,
          updatedAt: now,
        });
      }

      const localNow = new Date();
      return {
        ...existing,
        username,
        usernameLower: newUsernameLower,
        displayName,
        photoURL,
        bio,
        country,
        updatedAt: localNow,
        updatedAtIso: localNow.toISOString(),
      } satisfies UserProfile;
    });

    return updated;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already taken')) {
      throw error;
    }
    if (error instanceof Error && error.message.includes('does not exist')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `${usersCol}/${uid}`);
  }
}

export async function syncEmailVerifiedToProfile(user: User): Promise<boolean> {
  const db = getFirestoreDb();
  if (!db) {
    return user.emailVerified;
  }

  const usersCol = APP_CONFIG.firestoreCollections.users;
  const userRef = doc(db, usersCol, user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const existing = snap.data() as FirestoreUserDoc;
    if (Boolean(existing.emailVerified) !== Boolean(user.emailVerified)) {
      await updateDoc(userRef, {
        emailVerified: Boolean(user.emailVerified),
        updatedAt: serverTimestamp(),
      });
    }
  }

  return Boolean(user.emailVerified);
}
