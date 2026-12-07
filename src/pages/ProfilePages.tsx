import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Globe2,
  Loader2,
  LogOut,
  MailCheck,
  MailWarning,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  mapAuthErrorMessage,
  requestPasswordReset,
  saveProfileChanges,
} from '../services/authService';
import {
  getPublicProfileByUsername,
  isUsernameAvailable,
  validateBio,
  validateDisplayName,
  validatePhotoUrl,
  validateUsername,
} from '../services/userProfileService';
import type { PageRoute, PublicUserProfile } from '../types';
import { routeToPath } from '../utils/routes';
import { GLOBAL_COUNTRY_OPTIONS } from './AuthPages';

interface ProfilePageProps {
  onNavigate: (route: PageRoute) => void;
}

interface PublicProfilePageProps extends ProfilePageProps {
  username: string;
}

function AvatarCircle({
  photoURL,
  displayName,
  size = 'lg',
}: {
  photoURL?: string;
  displayName: string;
  size?: 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'SW';

  const dimensions = size === 'lg' ? 'h-20 w-20 text-2xl' : 'h-12 w-12 text-base';

  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={`${displayName} avatar`}
        onError={() => setImgError(true)}
        className={`${dimensions} shrink-0 rounded-xl border border-white/15 object-cover bg-[#090B10]`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dimensions} flex shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-gradient-to-br from-violet-600/30 to-blue-600/30 font-display font-bold text-white`}
    >
      {initials}
    </div>
  );
}

function SignInRequiredCard({
  title,
  onNavigate,
}: {
  title: string;
  onNavigate: (route: PageRoute) => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 text-center sm:p-8">
        <UserIcon className="mx-auto h-10 w-10 text-violet-400" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold text-white">{title}</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in or create a StreamWorld account to view and manage your gamer profile.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={routeToPath({ page: 'login' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'login' });
            }}
            className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
          >
            Sign In
          </a>
          <a
            href={routeToPath({ page: 'signup' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'signup' });
            }}
            className="rounded-lg border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/[0.08]"
          >
            Create Account
          </a>
        </div>
      </div>
    </div>
  );
}

function formatJoinedDate(date: Date | null): string {
  if (!date) return 'Member';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function MyProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, authLoading, profileLoading, emailVerified } = useAuth();

  if (authLoading || (user && profileLoading && !profile)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-52 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
      </div>
    );
  }

  if (!user) {
    return <SignInRequiredCard title="Sign in to view your profile" onNavigate={onNavigate} />;
  }

  const displayName = profile?.displayName || user.displayName || 'StreamWorld Gamer';
  const username = profile?.username || '';
  const photoURL = profile?.photoURL || user.photoURL || '';
  const country = profile?.country || '';
  const bio = profile?.bio || '';

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <AvatarCircle photoURL={photoURL} displayName={displayName} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  {displayName}
                </h1>
                {emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                    <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                    <MailWarning className="h-3.5 w-3.5" aria-hidden="true" />
                    Unverified
                  </span>
                )}
              </div>

              {username && (
                <p className="mt-1 text-sm font-medium text-violet-300">@{username}</p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                {country && (
                  <span className="inline-flex items-center gap-1.5">
                    <Globe2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {country}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Joined {formatJoinedDate(profile?.createdAt ?? null)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href={routeToPath({ page: 'editProfile' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'editProfile' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Profile
            </a>
            <a
              href={routeToPath({ page: 'account' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'account' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.08]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              My Account
            </a>
          </div>
        </div>

        <div className="mt-6 border-t border-white/[0.08] pt-6">
          <h2 className="font-display text-sm font-semibold text-white">About</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {bio || 'No gamer bio added yet. Add a bio to share your favorite genres and playstyle.'}
          </p>
        </div>

        {username && (
          <div className="mt-6 border-t border-white/[0.08] pt-5 text-xs text-slate-400">
            Public profile link:{' '}
            <a
              href={routeToPath({ page: 'publicProfile', username })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'publicProfile', username });
              }}
              className="font-medium text-violet-400 hover:text-violet-300"
            >
              /u/{username}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export function PublicProfilePage({ username, onNavigate }: PublicProfilePageProps) {
  const [publicProfile, setPublicProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    getPublicProfileByUsername(username)
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setNotFound(true);
          setPublicProfile(null);
        } else {
          setPublicProfile(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [username]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-52 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
      </div>
    );
  }

  if (notFound || !publicProfile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 text-center sm:p-8">
          <h1 className="font-display text-2xl font-bold text-white">
            Player not found
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            No StreamWorld profile exists for @{username}.
          </p>
          <a
            href={routeToPath({ page: 'home' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'home' });
            }}
            className="mt-6 inline-block rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
          >
            Back to Home
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <AvatarCircle
            photoURL={publicProfile.photoURL}
            displayName={publicProfile.displayName}
            size="lg"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              {publicProfile.displayName}
            </h1>
            <p className="mt-1 text-sm font-medium text-violet-300">
              @{publicProfile.username}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              {publicProfile.country && (
                <span className="inline-flex items-center gap-1.5">
                  <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {publicProfile.country}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Joined {formatJoinedDate(publicProfile.createdAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-white/[0.08] pt-6">
          <h2 className="font-display text-sm font-semibold text-white">About</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {publicProfile.bio || 'This StreamWorld player has not written a bio yet.'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function EditProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, authLoading, profileLoading, setProfileData } = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [usernameFeedback, setUsernameFeedback] = useState<{
    available?: boolean;
    message?: string;
  }>({});
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setDisplayName(profile.displayName);
      setBio(profile.bio);
      setCountry(profile.country);
      setPhotoURL(profile.photoURL);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    const trimmed = username.trim();
    if (!trimmed || trimmed.toLowerCase() === profile.usernameLower) {
      setUsernameFeedback({});
      return;
    }

    const syntaxErr = validateUsername(trimmed);
    if (syntaxErr) {
      setUsernameFeedback({ available: false, message: syntaxErr });
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await isUsernameAvailable(trimmed);
        if (!cancelled) {
          setUsernameFeedback({
            available: res.available,
            message: res.available ? 'Username is available.' : res.error,
          });
        }
      } catch {
        if (!cancelled) setUsernameFeedback({});
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [profile, username]);

  if (authLoading || (user && profileLoading && !profile)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
      </div>
    );
  }

  if (!user) {
    return <SignInRequiredCard title="Sign in to edit your profile" onNavigate={onNavigate} />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(null);

    const validationError =
      validateUsername(username) ??
      validateDisplayName(displayName) ??
      validateBio(bio) ??
      validatePhotoUrl(photoURL);

    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSaving(true);
    try {
      const updated = await saveProfileChanges({
        username,
        displayName,
        bio,
        country,
        photoURL,
      });
      setProfileData(updated);
      setSavedNotice('Your StreamWorld profile has been updated.');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Edit Profile</h1>
            <p className="mt-1 text-xs text-slate-400">
              Update your public gamer identity. Account email and UID are protected.
            </p>
          </div>
          <a
            href={routeToPath({ page: 'profile' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'profile' });
            }}
            className="rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
          >
            View Profile
          </a>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div className="flex items-center gap-4">
            <AvatarCircle
              photoURL={photoURL}
              displayName={displayName || username || 'SW'}
              size="md"
            />
            <div className="flex-1">
              <label
                htmlFor="edit-photo-url"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Profile Picture URL (HTTPS)
              </label>
              <input
                id="edit-photo-url"
                type="url"
                maxLength={500}
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-username"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Username
              </label>
              <input
                id="edit-username"
                type="text"
                maxLength={20}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
              <p className="mt-1 min-h-[16px] text-xs">
                {checkingUsername ? (
                  <span className="text-slate-400">Checking username...</span>
                ) : usernameFeedback.message ? (
                  <span
                    className={
                      usernameFeedback.available ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    {usernameFeedback.message}
                  </span>
                ) : (
                  <span className="text-slate-500">3–20 letters, numbers, underscores.</span>
                )}
              </p>
            </div>

            <div>
              <label
                htmlFor="edit-display-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Display Name
              </label>
              <input
                id="edit-display-name"
                type="text"
                maxLength={50}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-country"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Country
            </label>
            <select
              id="edit-country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 transition-colors focus:border-violet-500 focus:outline-none"
            >
              <option value="">Not specified</option>
              {GLOBAL_COUNTRY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="edit-bio"
                className="block text-xs font-medium text-slate-300"
              >
                Bio
              </label>
              <span className="text-xs text-slate-500">{bio.length}/300</span>
            </div>
            <textarea
              id="edit-bio"
              rows={4}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell the community about the games and genres you watch..."
              className="w-full rounded-lg border border-white/10 bg-[#090B10] p-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-white/[0.06] bg-[#090B10]/70 p-4 sm:grid-cols-2">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Account Email (Read-only)
              </span>
              <span className="mt-1 block truncate text-xs text-slate-300">
                {profile?.email || user.email || '—'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Account UID (Read-only)
              </span>
              <span className="mt-1 block truncate font-mono text-xs text-slate-400">
                {user.uid}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'profile' })}
              className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Saving changes...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AccountPage({ onNavigate }: ProfilePageProps) {
  const {
    user,
    profile,
    authLoading,
    emailVerified,
    resendVerification,
    refreshVerificationStatus,
    signOut,
  } = useAuth();
  const [sendingVerification, setSendingVerification] = useState(false);
  const [refreshingVerification, setRefreshingVerification] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
      </div>
    );
  }

  if (!user) {
    return <SignInRequiredCard title="Sign in to manage your account" onNavigate={onNavigate} />;
  }

  const providers = (user.providerData ?? []).map((p) =>
    p.providerId === 'google.com' ? 'Google Sign-In' : 'Email & Password'
  );

  const handleResend = async () => {
    setSendingVerification(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      await resendVerification();
      setStatusMessage(`Verification email sent to ${user.email ?? 'your inbox'}.`);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshingVerification(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const verified = await refreshVerificationStatus();
      setStatusMessage(
        verified
          ? 'Your email address is now verified.'
          : 'Still pending verification. Click the verification link in your email first.'
      );
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setRefreshingVerification(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user.email) return;
    setSendingReset(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      await requestPasswordReset(user.email);
      setStatusMessage(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onNavigate({ page: 'home' });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">My Account</h1>
            <p className="mt-1 text-xs text-slate-400">
              Manage email verification, sign-in methods, and session security.
            </p>
          </div>
          <a
            href={routeToPath({ page: 'editProfile' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'editProfile' });
            }}
            className="rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
          >
            Edit Profile
          </a>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="mt-6 space-y-5">
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium text-slate-400">Email Verification Status</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-white">
                  {profile?.email || user.email}
                </span>
                {emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                    <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                    <MailWarning className="h-3.5 w-3.5" aria-hidden="true" />
                    Not verified
                  </span>
                )}
              </div>
            </div>

            {!emailVerified && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={sendingVerification}
                  className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
                >
                  {sendingVerification ? 'Sending...' : 'Resend Verification'}
                </button>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshingVerification}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingVerification ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Refresh Status
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-400">Username</p>
              <p className="mt-1 text-sm font-medium text-white">
                @{profile?.username || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Sign-In Providers</p>
              <p className="mt-1 text-sm font-medium text-white">
                {providers.length > 0 ? providers.join(', ') : 'Firebase Auth'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
            {user.email ? (
              <button
                type="button"
                onClick={handleSendPasswordReset}
                disabled={sendingReset}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50"
              >
                {sendingReset ? 'Sending reset link...' : 'Send Password Reset Email'}
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
