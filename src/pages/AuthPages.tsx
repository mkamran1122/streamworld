import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  loginWithEmail,
  loginWithGoogle,
  mapAuthErrorMessage,
  registerWithEmail,
  requestPasswordReset,
  validateEmailAddress,
} from '../services/authService';
import {
  isUsernameAvailable,
  validatePasswordStrength,
  validateUsername,
} from '../services/userProfileService';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

export const GLOBAL_COUNTRY_OPTIONS = [
  'Australia',
  'Bangladesh',
  'Brazil',
  'Canada',
  'Egypt',
  'France',
  'Germany',
  'India',
  'Indonesia',
  'Italy',
  'Japan',
  'Malaysia',
  'Mexico',
  'Netherlands',
  'Nigeria',
  'Pakistan',
  'Philippines',
  'Poland',
  'Saudi Arabia',
  'Singapore',
  'South Africa',
  'South Korea',
  'Spain',
  'Sweden',
  'Thailand',
  'Turkey',
  'United Arab Emirates',
  'United Kingdom',
  'United States',
  'Vietnam',
];

interface AuthPageProps {
  onNavigate: (route: PageRoute) => void;
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.4 7.3l3.2 2.4C7.5 7.4 9.6 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2c-3.8 0-7.1 2.1-8.6 5.1z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.2 4.8 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.5-2 3.2l3 2.5c1.8-1.6 3-4.2 3-8z"
      />
    </svg>
  );
}

export function LoginPage({ onNavigate }: AuthPageProps) {
  const { user, authLoading, setProfileData } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      onNavigate({ page: 'profile' });
    }
  }, [authLoading, onNavigate, user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginWithEmail(email, password);
      if (result.profile) {
        setProfileData(result.profile);
      }
      onNavigate({ page: 'profile' });
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleSubmitting(true);
    try {
      const result = await loginWithGoogle();
      setProfileData(result.profile);
      onNavigate({ page: 'profile' });
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-3.5 py-4 sm:px-6 sm:py-12 lg:py-16">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
        <div className="mb-4 sm:mb-6">
          <p className="hidden text-xs font-medium text-violet-300 sm:block">StreamWorld Account</p>
          <h1 className="font-display text-xl font-bold text-white sm:mt-1.5 sm:text-3xl">
            Sign in to StreamWorld
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:mt-1.5 sm:text-sm">
            Access your gamer profile and account settings across devices.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mb-5"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting || googleSubmitting}
          className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white transition-colors hover:bg-white/[0.09] disabled:opacity-50 sm:h-11"
        >
          {googleSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleIcon />
          )}
          <span>{googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </button>

        <div className="my-4 flex items-center gap-3 sm:my-6">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-xs text-slate-500">or sign in with email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3.5 pl-10 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-300"
              >
                Password
              </label>
              <a
                href={routeToPath({ page: 'forgotPassword' })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'forgotPassword' });
                }}
                className="text-xs font-medium text-violet-400 transition-colors hover:text-violet-300"
              >
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] pr-11 pl-10 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || googleSubmitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          New to StreamWorld?{' '}
          <a
            href={routeToPath({ page: 'signup' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'signup' });
            }}
            className="font-semibold text-violet-400 transition-colors hover:text-violet-300"
          >
            Create an account
          </a>
        </p>
      </div>
    </div>
  );
}

export function SignupPage({ onNavigate }: AuthPageProps) {
  const { user, authLoading, setProfileData } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [usernameChecking, setUsernameChecking] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    available?: boolean;
    message?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      onNavigate({ page: 'profile' });
    }
  }, [authLoading, onNavigate, user]);

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus({});
      return;
    }

    const syntaxErr = validateUsername(trimmed);
    if (syntaxErr) {
      setUsernameStatus({ available: false, message: syntaxErr });
      return;
    }

    let cancelled = false;
    setUsernameChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await isUsernameAvailable(trimmed);
        if (!cancelled) {
          setUsernameStatus({
            available: res.available,
            message: res.available ? 'Username is available.' : res.error,
          });
        }
      } catch {
        if (!cancelled) {
          setUsernameStatus({});
        }
      } finally {
        if (!cancelled) {
          setUsernameChecking(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username]);

  const passwordStrength = validatePasswordStrength(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const usernameErr = validateUsername(username);
    if (usernameErr) {
      setErrorMsg(usernameErr);
      return;
    }

    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }

    if (!passwordStrength.isValid) {
      setErrorMsg(passwordStrength.error ?? 'Please choose a stronger password.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerWithEmail({
        email,
        password,
        username,
        country,
      });
      setProfileData(result.profile);
      onNavigate({ page: 'profile' });
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
    setErrorMsg(null);
    setGoogleSubmitting(true);
    try {
      const result = await loginWithGoogle();
      setProfileData(result.profile);
      onNavigate({ page: 'profile' });
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-lg flex-col px-3.5 py-4 sm:px-6 sm:py-12">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
        <div className="mb-4 sm:mb-6">
          <p className="hidden text-xs font-medium text-violet-300 sm:block">Join StreamWorld</p>
          <h1 className="font-display text-xl font-bold text-white sm:mt-1.5 sm:text-3xl">
            Create your gamer account
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:mt-1.5 sm:text-sm">
            Claim your unique StreamWorld handle and customize your public profile.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mb-5"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignup}
          disabled={submitting || googleSubmitting}
          className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white transition-colors hover:bg-white/[0.09] disabled:opacity-50 sm:h-11"
        >
          {googleSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleIcon />
          )}
          <span>{googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </button>

        <div className="my-4 flex items-center gap-3 sm:my-6">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-xs text-slate-500">or register with email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="signup-username"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Username
            </label>
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              required
              maxLength={20}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. shadow_striker"
              className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
            />
            <div className="mt-1.5 flex min-h-[16px] items-center justify-between text-xs">
              {usernameChecking ? (
                <span className="text-slate-400">Checking availability...</span>
              ) : usernameStatus.message ? (
                <span
                  className={
                    usernameStatus.available ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {usernameStatus.message}
                </span>
              ) : (
                <span className="text-slate-500">
                  3–20 characters: letters, numbers, underscores.
                </span>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="signup-country"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Country <span className="text-slate-500">(optional)</span>
            </label>
            <select
              id="signup-country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 transition-colors focus:border-violet-500 focus:outline-none"
            >
              <option value="">Select country (optional)</option>
              {GLOBAL_COUNTRY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] pr-11 pl-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {password.length > 0 && (
              <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {passwordStrength.rules.map((rule) => (
                  <li
                    key={rule.id}
                    className={`flex items-center gap-1.5 text-xs ${
                      rule.met ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        rule.met ? 'opacity-100' : 'opacity-35'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-confirm-password"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="signup-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] pr-11 pl-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                }
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {confirmPassword.length > 0 && password !== confirmPassword && (
              <p className="mt-1.5 text-xs text-rose-400">Passwords do not match.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || googleSubmitting}
            className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <a
            href={routeToPath({ page: 'login' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'login' });
            }}
            className="font-semibold text-violet-400 transition-colors hover:text-violet-300"
          >
            Sign in
          </a>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage({ onNavigate }: AuthPageProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSent(false);

    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-3.5 py-4 sm:px-6 sm:py-12 lg:py-16">
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
        <a
          href={routeToPath({ page: 'login' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'login' });
          }}
          className="mb-3 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white sm:mb-4 sm:min-h-[40px]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </a>

        <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
          Reset your password
        </h1>
        <p className="mt-1 text-xs text-slate-400 sm:mt-1.5 sm:text-sm">
          Enter the email linked to your StreamWorld account and we will send a password reset link.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {sent && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              If an account exists for <strong>{email.trim()}</strong>, a password reset email has been sent. Check your inbox and spam folder.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Email Address
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Sending reset link...' : 'Send Reset Email'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
