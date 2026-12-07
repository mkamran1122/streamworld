import {
  createUserWithEmailAndPassword,
  deleteUser,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, getGoogleAuthProvider } from '../lib/firebase';
import type { EditableProfileInput, RegisterWithEmailInput, UserProfile } from '../types';
import {
  createInitialUserProfile,
  ensureGoogleUserProfile,
  isUsernameAvailable,
  syncEmailVerifiedToProfile,
  updateUserProfile,
  validateCountry,
  validatePasswordStrength,
  validateUsername,
} from './userProfileService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmailAddress(rawEmail: string): string | null {
  const trimmed = rawEmail.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function mapAuthErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Try signing in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password is too weak. Choose a stronger password with uppercase, lowercase, numbers, and symbols.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Please check your credentials and try again.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Contact support for assistance.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'auth/network-request-failed':
        return 'Network error detected. Check your connection and try again.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Google sign-in was cancelled before completion.';
      case 'auth/popup-blocked':
        return 'Sign-in popup was blocked by your browser. Allow popups for StreamWorld and try again.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email using a different sign-in method.';
      case 'auth/requires-recent-login':
        return 'For your security, please sign out and sign in again before making this change.';
      default:
        break;
    }
  }

  if (error instanceof Error && error.message) {
    if (error.message.includes('Firebase:')) {
      return 'Authentication could not be completed. Please try again.';
    }
    return error.message;
  }

  return 'An unexpected authentication error occurred. Please try again.';
}

export interface RegisterResult {
  user: User;
  profile: UserProfile;
  verificationEmailSent: boolean;
}

export async function registerWithEmail(
  input: RegisterWithEmailInput
): Promise<RegisterResult> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Authentication service is not configured.');
  }

  const email = input.email.trim();
  const username = input.username.trim();
  const country = (input.country ?? '').trim();

  const emailErr = validateEmailAddress(email);
  if (emailErr) throw new Error(emailErr);

  const usernameErr = validateUsername(username);
  if (usernameErr) throw new Error(usernameErr);

  const passwordCheck = validatePasswordStrength(input.password);
  if (!passwordCheck.isValid) {
    throw new Error(passwordCheck.error ?? 'Password does not meet security requirements.');
  }

  const countryErr = validateCountry(country);
  if (countryErr) throw new Error(countryErr);

  const availability = await isUsernameAvailable(username);
  if (!availability.available) {
    throw new Error(availability.error ?? 'This username is already taken.');
  }

  const credential = await createUserWithEmailAndPassword(auth, email, input.password);
  const createdUser = credential.user;

  try {
    await updateProfile(createdUser, { displayName: username });
    await createdUser.getIdToken(true);

    const profile = await createInitialUserProfile({
      user: createdUser,
      username,
      displayName: username,
      country,
    });

    let verificationEmailSent = false;
    try {
      await sendEmailVerification(createdUser);
      verificationEmailSent = true;
    } catch {
      verificationEmailSent = false;
    }

    return { user: createdUser, profile, verificationEmailSent };
  } catch (error) {
    if (error instanceof Error && error.name === 'UsernameTakenError') {
      try {
        await deleteUser(createdUser);
      } catch {
        // Best-effort rollback if user account was just created
      }
      throw new Error('That username was just claimed. Please choose another username.');
    }
    throw error;
  }
}

export async function loginWithEmail(
  rawEmail: string,
  password: string
): Promise<{ user: User; profile: UserProfile | null }> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Authentication service is not configured.');
  }

  const email = rawEmail.trim();
  const emailErr = validateEmailAddress(email);
  if (emailErr) throw new Error(emailErr);

  if (!password) {
    throw new Error('Password is required.');
  }

  const credential = await signInWithEmailAndPassword(auth, email, password);
  await syncEmailVerifiedToProfile(credential.user);
  const profile = await ensureExistingOrCreateIfNeededAfterEmailLogin(credential.user);
  return { user: credential.user, profile };
}

async function ensureExistingOrCreateIfNeededAfterEmailLogin(
  user: User
): Promise<UserProfile | null> {
  // Reuses existing user profile without overwriting user-edited fields;
  // creates a fallback profile only if an Auth user previously lacked a Firestore profile doc.
  return ensureGoogleUserProfile(user);
}

export async function loginWithGoogle(): Promise<{
  user: User;
  profile: UserProfile;
}> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Authentication service is not configured.');
  }

  const provider = getGoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  await credential.user.getIdToken(true);
  const profile = await ensureGoogleUserProfile(credential.user);
  return { user: credential.user, profile };
}

export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Authentication service is not configured.');
  }

  const email = rawEmail.trim();
  const emailErr = validateEmailAddress(email);
  if (emailErr) {
    throw new Error(emailErr);
  }

  await sendPasswordResetEmail(auth, email);
}

export async function resendVerificationEmail(): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('You must be signed in to send a verification email.');
  }
  await sendEmailVerification(user);
}

export async function refreshEmailVerification(): Promise<boolean> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('You must be signed in to refresh verification status.');
  }

  await reload(user);
  await user.getIdToken(true);
  return syncEmailVerifiedToProfile(user);
}

export async function saveProfileChanges(
  input: EditableProfileInput
): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('You must be signed in to edit your profile.');
  }

  const updatedProfile = await updateUserProfile(user.uid, input);

  await updateProfile(user, {
    displayName: updatedProfile.displayName,
    photoURL: updatedProfile.photoURL || null,
  });

  return updatedProfile;
}

export async function logoutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}
