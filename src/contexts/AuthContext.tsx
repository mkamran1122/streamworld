import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getFirebaseAuth } from '../lib/firebase';
import {
  logoutUser,
  mapAuthErrorMessage,
  refreshEmailVerification,
  resendVerificationEmail,
} from '../services/authService';
import { getUserProfile } from '../services/userProfileService';
import type { UserProfile } from '../types';

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  profileLoading: boolean;
  emailVerified: boolean;
  error: string | null;
  clearError: () => void;
  setProfileData: (profile: UserProfile | null) => void;
  refreshProfile: () => Promise<UserProfile | null>;
  refreshVerificationStatus: () => Promise<boolean>;
  resendVerification: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getFirebaseAuth()));
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadUserProfile = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setProfileLoading(false);
      return null;
    }

    setProfileLoading(true);
    try {
      const loaded = await getUserProfile(firebaseUser.uid);
      setProfile(loaded);
      return loaded;
    } catch {
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        setAuthLoading(false);
        if (firebaseUser) {
          void loadUserProfile(firebaseUser);
        } else {
          setProfile(null);
          setProfileLoading(false);
        }
      },
      (err) => {
        setError(mapAuthErrorMessage(err));
        setAuthLoading(false);
      }
    );

    return () => unsubscribe();
  }, [loadUserProfile]);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const current = getFirebaseAuth()?.currentUser ?? user;
    if (!current) {
      setProfile(null);
      return null;
    }
    return loadUserProfile(current);
  }, [loadUserProfile, user]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    const verified = await refreshEmailVerification();
    const current = getFirebaseAuth()?.currentUser ?? null;
    if (current) {
      setUser({ ...current } as User);
      await loadUserProfile(current);
    }
    return verified;
  }, [loadUserProfile]);

  const resendVerification = useCallback(async (): Promise<void> => {
    await resendVerificationEmail();
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    await logoutUser();
    setUser(null);
    setProfile(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const emailVerified = Boolean(user?.emailVerified ?? profile?.emailVerified);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authLoading,
      profileLoading,
      emailVerified,
      error,
      clearError,
      setProfileData: setProfile,
      refreshProfile,
      refreshVerificationStatus,
      resendVerification,
      signOut,
    }),
    [
      authLoading,
      clearError,
      emailVerified,
      error,
      profile,
      profileLoading,
      refreshProfile,
      refreshVerificationStatus,
      resendVerification,
      signOut,
      user,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
