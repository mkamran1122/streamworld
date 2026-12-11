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
import { fetchMyAdminRole } from '../services/adminRoleService';
import {
  logoutUser,
  mapAuthErrorMessage,
  refreshEmailVerification,
  resendVerificationEmail,
} from '../services/authService';
import { getUserProfile } from '../services/userProfileService';
import type { AdminRole, UserProfile } from '../types';

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: AdminRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  authLoading: boolean;
  roleLoading: boolean;
  profileLoading: boolean;
  emailVerified: boolean;
  error: string | null;
  clearError: () => void;
  setProfileData: (profile: UserProfile | null) => void;
  refreshProfile: () => Promise<UserProfile | null>;
  refreshAdminRole: () => Promise<AdminRole>;
  refreshVerificationStatus: () => Promise<boolean>;
  resendVerification: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<AdminRole>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getFirebaseAuth()));
  const [roleLoading, setRoleLoading] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadAdminRole = useCallback(async (firebaseUser: User | null): Promise<AdminRole> => {
    if (!firebaseUser) {
      setRole(null);
      setRoleLoading(false);
      return null;
    }

    setRoleLoading(true);
    try {
      const resolvedRole = await fetchMyAdminRole(firebaseUser);
      setRole(resolvedRole);
      return resolvedRole;
    } catch {
      setRole(null);
      return null;
    } finally {
      setRoleLoading(false);
    }
  }, []);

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
      setRoleLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        setAuthLoading(false);
        if (firebaseUser) {
          void loadAdminRole(firebaseUser);
          void loadUserProfile(firebaseUser);
        } else {
          setRole(null);
          setRoleLoading(false);
          setProfile(null);
          setProfileLoading(false);
        }
      },
      (err) => {
        setError(mapAuthErrorMessage(err));
        setAuthLoading(false);
        setRoleLoading(false);
      }
    );

    return () => unsubscribe();
  }, [loadAdminRole, loadUserProfile]);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const current = getFirebaseAuth()?.currentUser ?? user;
    if (!current) {
      setProfile(null);
      return null;
    }
    return loadUserProfile(current);
  }, [loadUserProfile, user]);

  const refreshAdminRole = useCallback(async (): Promise<AdminRole> => {
    const current = getFirebaseAuth()?.currentUser ?? user;
    if (current) {
      await current.reload();
      await current.getIdToken(true);
    }
    return loadAdminRole(current);
  }, [loadAdminRole, user]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    const verified = await refreshEmailVerification();
    const current = getFirebaseAuth()?.currentUser ?? null;
    if (current) {
      setUser({ ...current } as User);
      await loadAdminRole(current);
      await loadUserProfile(current);
    }
    return verified;
  }, [loadAdminRole, loadUserProfile]);

  const resendVerification = useCallback(async (): Promise<void> => {
    await resendVerificationEmail();
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    await logoutUser();
    setUser(null);
    setProfile(null);
    setRole(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const emailVerified = Boolean(user?.emailVerified ?? profile?.emailVerified);
  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'super_admin' || role === 'admin';

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role,
      isAdmin,
      isSuperAdmin,
      authLoading,
      roleLoading,
      profileLoading,
      emailVerified,
      error,
      clearError,
      setProfileData: setProfile,
      refreshProfile,
      refreshAdminRole,
      refreshVerificationStatus,
      resendVerification,
      signOut,
    }),
    [
      authLoading,
      clearError,
      emailVerified,
      error,
      isAdmin,
      isSuperAdmin,
      profile,
      profileLoading,
      refreshAdminRole,
      refreshProfile,
      refreshVerificationStatus,
      resendVerification,
      role,
      roleLoading,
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
