import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  Info,
  KeyRound,
  LayoutDashboard,
  Loader2,
  MailCheck,
  MailWarning,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL,
  fetchAdminDashboardOverview,
  fetchAdminStreams,
  fetchAdminUsers,
  fetchAdminVideos,
  mapAdminServiceError,
  updateAdminStreamStatus,
  updateAdminVideoStatus,
} from '../services/adminService';
import type {
  AdminAuditEntry,
  AdminDashboardStats,
  AdminStreamItem,
  AdminStreamStatus,
  AdminUserItem,
  AdminVideoItem,
  AdminVideoStatus,
  PageRoute,
} from '../types';
import { routeToPath } from '../utils/routes';

type AdminSection = 'overview' | 'users' | 'content';
type ContentTab = 'live' | 'ended' | 'videos' | 'hidden';

interface AdminDashboardPageProps {
  onNavigate: (route: PageRoute) => void;
}

interface ConfirmActionState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  onConfirm: () => Promise<void>;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function RoleBadge({ role }: { role: 'super_admin' | 'admin' | 'user' }) {
  if (role === 'super_admin') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-200">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Super Admin
      </span>
    );
  }
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/40 bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-200">
        <Shield className="h-3 w-3" aria-hidden="true" />
        Admin
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-300">
      User
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  if (normalized === 'live' || normalized === 'published') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 capitalize">
        {normalized}
      </span>
    );
  }
  if (normalized === 'hidden' || normalized === 'unavailable') {
    return (
      <span className="inline-flex items-center rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300 capitalize">
        {normalized}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200 capitalize">
      {normalized}
    </span>
  );
}

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const {
    user,
    role,
    isAdmin,
    authLoading,
    roleLoading,
    emailVerified,
    refreshAdminRole,
  } = useAuth();

  const [section, setSection] = useState<AdminSection>('overview');
  const [contentTab, setContentTab] = useState<ContentTab>('live');
  const [checkingRole, setCheckingRole] = useState(false);

  // Overview state
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<AdminAuditEntry[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Users state
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);

  // Content moderation state
  const [streams, setStreams] = useState<AdminStreamItem[]>([]);
  const [videos, setVideos] = useState<AdminVideoItem[]>([]);
  const [contentSearch, setContentSearch] = useState('');
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);

  // Shared feedback & confirmation dialog
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmActionState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await fetchAdminDashboardOverview();
      setStats(data.stats);
      setRecentActivity(data.recentActivity);
    } catch (err) {
      setOverviewError(mapAdminServiceError(err));
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async (searchTerm = '') => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const list = await fetchAdminUsers({ search: searchTerm });
      setUsers(list);
    } catch (err) {
      setUsersError(mapAdminServiceError(err));
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadContent = useCallback(
    async (tab: ContentTab, searchTerm = '') => {
      setContentLoading(true);
      setContentError(null);
      try {
        if (tab === 'live') {
          const list = await fetchAdminStreams({ statusFilter: 'live', search: searchTerm });
          setStreams(list);
        } else if (tab === 'ended') {
          const list = await fetchAdminStreams({ statusFilter: 'ended', search: searchTerm });
          setStreams(list);
        } else if (tab === 'videos') {
          const list = await fetchAdminVideos({
            statusFilter: 'published',
            search: searchTerm,
          });
          setVideos(list);
        } else {
          const [hiddenStreams, unavailableStreams, hiddenVideos] = await Promise.all([
            fetchAdminStreams({ statusFilter: 'hidden', search: searchTerm }),
            fetchAdminStreams({ statusFilter: 'unavailable', search: searchTerm }),
            fetchAdminVideos({ statusFilter: 'hidden', search: searchTerm }),
          ]);
          setStreams([...hiddenStreams, ...unavailableStreams]);
          setVideos(hiddenVideos);
        }
      } catch (err) {
        setContentError(mapAdminServiceError(err));
      } finally {
        setContentLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'overview') {
      void loadOverview();
    } else if (section === 'users') {
      void loadUsers(userSearch);
    } else if (section === 'content') {
      void loadContent(contentTab, contentSearch);
    }
  }, [
    contentSearch,
    contentTab,
    isAdmin,
    loadContent,
    loadOverview,
    loadUsers,
    section,
    userSearch,
  ]);

  const handleRecheckRole = async () => {
    setCheckingRole(true);
    setActionError(null);
    try {
      const resolved = await refreshAdminRole();
      if (resolved) {
        setActionSuccess(`Admin allowlist verified (role: ${resolved}).`);
      }
    } catch (err) {
      setActionError(mapAdminServiceError(err));
    } finally {
      setCheckingRole(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      setActionError(mapAdminServiceError(err));
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestStreamModeration = (stream: AdminStreamItem, nextStatus: AdminStreamStatus) => {
    if (!user || !role) return;
    setConfirmState({
      title: `Update Stream Status to "${nextStatus}"`,
      description: `Change status of "${stream.title}" (${stream.videoId}) from "${stream.status}" to "${nextStatus}"? Apps Script metadata remains preserved.`,
      confirmLabel: `Set ${nextStatus}`,
      tone: nextStatus === 'hidden' || nextStatus === 'unavailable' ? 'danger' : 'primary',
      onConfirm: async () => {
        await updateAdminStreamStatus({
          videoId: stream.videoId,
          status: nextStatus,
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
          streamTitle: stream.title,
        });
        setActionSuccess(`Stream "${stream.title}" updated to "${nextStatus}".`);
        await loadContent(contentTab, contentSearch);
      },
    });
  };

  const requestVideoModeration = (video: AdminVideoItem, nextStatus: AdminVideoStatus) => {
    if (!user || !role) return;
    setConfirmState({
      title: nextStatus === 'hidden' ? 'Hide Published Video' : 'Restore Video to Published',
      description:
        nextStatus === 'hidden'
          ? `Hide "${video.title}" from public video feeds? You can restore it anytime.`
          : `Restore "${video.title}" back to public "published" status?`,
      confirmLabel: nextStatus === 'hidden' ? 'Hide Video' : 'Publish Video',
      tone: nextStatus === 'hidden' ? 'danger' : 'primary',
      onConfirm: async () => {
        await updateAdminVideoStatus({
          videoId: video.videoId,
          status: nextStatus,
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
          videoTitle: video.title,
        });
        setActionSuccess(`Video "${video.title}" updated to "${nextStatus}".`);
        await loadContent(contentTab, contentSearch);
      },
    });
  };

  if (authLoading || (user && roleLoading)) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <div className="h-64 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F]" />
          <div className="h-96 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 text-center sm:p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-violet-400" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Admin Authentication Required
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in with an authorized administrator account to access StreamWorld Admin Controls.
          </p>
          <div className="mt-6 flex justify-center gap-3">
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
              href={routeToPath({ page: 'home' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'home' });
              }}
              className="rounded-lg border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
            >
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  const isDesignatedSuperAdminEmail =
    (user.email ?? '').trim().toLowerCase() === AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL;

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 sm:p-8">
          {isDesignatedSuperAdminEmail ? (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/15 text-violet-300">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Manual Super Admin Initialization Required
                  </h1>
                  <p className="text-xs text-slate-400">
                    Signed in as {user.email}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                To keep StreamWorld 100% zero-cost on Firebase Spark, client code cannot write to
                the protected{' '}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-violet-200">
                  admin_users
                </code>{' '}
                allowlist. Complete the one-time setup below in Firebase Console:
              </p>

              {!emailVerified && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    First verify your email address in{' '}
                    <a
                      href={routeToPath({ page: 'account' })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'account' });
                      }}
                      className="font-semibold underline"
                    >
                      My Account
                    </a>
                    . Firestore security rules require a verified email before granting admin access.
                  </span>
                </div>
              )}

              <ol className="mt-4 list-decimal space-y-2 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-4 pl-8 text-xs leading-relaxed text-slate-300">
                <li>
                  Open <strong>Firebase Console → Firestore Database</strong> for project{' '}
                  <code className="text-violet-300">streamworld-700b6</code>.
                </li>
                <li>
                  Create collection{' '}
                  <code className="text-violet-300">admin_users</code> with Document ID:{' '}
                  <code className="break-all rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white">
                    {user.uid}
                  </code>
                </li>
                <li>
                  Add fields:{' '}
                  <code className="text-slate-200">email: &quot;{AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL}&quot;</code>,{' '}
                  <code className="text-slate-200">role: &quot;super_admin&quot;</code>,{' '}
                  <code className="text-slate-200">active: true</code>,{' '}
                  <code className="text-slate-200">uid: &quot;{user.uid}&quot;</code>.
                </li>
                <li>Click Re-check Admin Status below.</li>
              </ol>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleRecheckRole}
                  disabled={checkingRole}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${checkingRole ? 'animate-spin' : ''}`}
                  />
                  <span>{checkingRole ? 'Checking allowlist...' : 'Re-check Admin Status'}</span>
                </button>
                <a
                  href={routeToPath({ page: 'home' })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'home' });
                  }}
                  className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
                >
                  Back to Home
                </a>
              </div>
            </>
          ) : (
            <div className="text-center">
              <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" aria-hidden="true" />
              <h1 className="mt-4 font-display text-2xl font-bold text-white">
                Access Denied
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Your account is not listed in the StreamWorld admin allowlist.
              </p>
              <a
                href={routeToPath({ page: 'home' })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'home' });
                }}
                className="mt-6 inline-block rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
              >
                Return to StreamWorld
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Admin Dashboard
            </h1>
            <RoleBadge role={role ?? 'admin'} />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Signed in as {user.email} · Secured by Firestore allowlist rules (Firebase Spark)
          </p>
        </div>

        <button
          type="button"
          onClick={handleRecheckRole}
          disabled={checkingRole}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${checkingRole ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Verify Allowlist
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {actionSuccess}
          </span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            aria-label="Dismiss notice"
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Navigation Tabs */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {(
          [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'users', label: 'Users', icon: Users },
            { id: 'content', label: 'Streams & Videos', icon: Radio },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-[#10141F] text-slate-300 hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <nav
            aria-label="Admin Navigation"
            className="sticky top-24 space-y-1.5 rounded-xl border border-white/[0.08] bg-[#10141F] p-3"
          >
            {(
              [
                {
                  id: 'overview',
                  label: 'Overview',
                  desc: 'Stats & recent activity',
                  icon: LayoutDashboard,
                },
                {
                  id: 'users',
                  label: 'User Management',
                  desc: 'Profiles & email verification',
                  icon: Users,
                },
                {
                  id: 'content',
                  label: 'Streams & Videos',
                  desc: 'Moderation & visibility',
                  icon: Radio,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-violet-600/20 text-white ring-1 ring-violet-500/40'
                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? 'text-violet-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="text-[11px] text-slate-400">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Panel */}
        <section className="space-y-6 lg:col-span-9">
          {section === 'overview' && (
            <>
              {overviewError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
                  {overviewError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Registered Users</span>
                    <Users className="h-4 w-4 text-violet-400" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-bold text-white">
                    {overviewLoading ? '—' : (stats?.totalUsers ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Active Live Streams</span>
                    <Radio className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-bold text-white">
                    {overviewLoading ? '—' : (stats?.activeLiveStreams ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Published Videos</span>
                    <Film className="h-4 w-4 text-blue-400" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-bold text-white">
                    {overviewLoading ? '—' : (stats?.publishedVideos ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Ended / Hidden</span>
                    <Activity className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-bold text-white">
                    {overviewLoading
                      ? '—'
                      : `${stats?.endedStreams ?? 0} / ${(stats?.hiddenStreams ?? 0) + (stats?.hiddenVideos ?? 0)}`}
                  </p>
                </div>
              </div>

              {/* Quick Management Shortcuts */}
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                <h2 className="font-display text-base font-semibold text-white">
                  Quick Management Shortcuts
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setSection('users')}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-4 py-3 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white"
                  >
                    <span>Browse Registered Users</span>
                    <Users className="h-4 w-4 text-violet-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContentTab('live');
                      setSection('content');
                    }}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-4 py-3 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white"
                  >
                    <span>Moderate Live Streams</span>
                    <Radio className="h-4 w-4 text-emerald-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContentTab('videos');
                      setSection('content');
                    }}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-4 py-3 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white"
                  >
                    <span>Review Published Videos</span>
                    <Film className="h-4 w-4 text-blue-400" />
                  </button>
                </div>
              </div>

              {/* Recent Platform Activity */}
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-white">
                    Recent Moderation Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => void loadOverview()}
                    disabled={overviewLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${overviewLoading ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>

                {overviewLoading ? (
                  <div className="mt-4 space-y-2.5">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="h-12 animate-pulse rounded-lg bg-white/[0.04]"
                      />
                    ))}
                  </div>
                ) : recentActivity.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-400">
                    No administrative moderation actions recorded yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-white/[0.06]">
                    {recentActivity.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-medium text-slate-200">{item.details}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {item.actorEmail} · {item.action}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {formatDateTime(item.createdAtIso)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {section === 'users' && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/25 bg-blue-500/[0.07] p-4 text-xs leading-relaxed text-slate-300">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-white">
                    Zero-Cost Firebase Spark Mode:
                  </span>{' '}
                  You can inspect registered user profiles, emails, verification statuses, and
                  creation timestamps directly from Firestore. Server-side Firebase Auth account
                  disabling and Custom Claims role assignment require Firebase Admin SDK / Cloud
                  Functions and are unavailable in the zero-cost architecture. Manage{' '}
                  <code className="text-violet-300">admin_users</code> entries or disable Auth users
                  directly from Firebase Console.
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
                <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      Registered Users
                    </h2>
                    <p className="text-xs text-slate-400">
                      Search user profiles by email or username and check verification status.
                    </p>
                  </div>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void loadUsers(userSearch);
                    }}
                    className="flex items-center gap-2"
                  >
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search email or username..."
                        className="h-9 w-56 rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadUsers(userSearch)}
                      disabled={usersLoading}
                      aria-label="Refresh users list"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${usersLoading ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </form>
                </div>

                {usersError && (
                  <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                    {usersError}
                  </div>
                )}

                {usersLoading ? (
                  <div className="mt-4 space-y-2.5">
                    {[1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className="h-14 animate-pulse rounded-lg bg-white/[0.04]"
                      />
                    ))}
                  </div>
                ) : users.length === 0 ? (
                  <p className="mt-6 text-center text-xs text-slate-400">
                    No registered user profiles matched your filter.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.08] text-slate-400">
                          <th className="pb-2.5 font-medium">User</th>
                          <th className="pb-2.5 font-medium">Verification</th>
                          <th className="pb-2.5 font-medium">Country</th>
                          <th className="pb-2.5 font-medium">Created</th>
                          <th className="pb-2.5 text-right font-medium">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {users.map((item) => (
                          <tr key={item.uid} className="hover:bg-white/[0.02]">
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2 font-medium text-white">
                                <span>{item.displayName || item.username || 'Unnamed User'}</span>
                                {item.role === 'super_admin' && <RoleBadge role="super_admin" />}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {item.email}
                                {item.username ? ` · @${item.username}` : ''}
                              </div>
                            </td>
                            <td className="py-3 pr-3">
                              {item.emailVerified ? (
                                <span className="inline-flex items-center gap-1 text-emerald-300">
                                  <MailCheck className="h-3.5 w-3.5" />
                                  Verified
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-300">
                                  <MailWarning className="h-3.5 w-3.5" />
                                  Unverified
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3 text-slate-300">
                              {item.country || '—'}
                            </td>
                            <td className="py-3 pr-3 text-slate-400">
                              {formatShortDate(item.createdAtIso)}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedUser(item)}
                                className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                              >
                                View Profile
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'content' && (
            <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5">
              <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Streams &amp; Videos Moderation
                  </h2>
                  <p className="text-xs text-slate-400">
                    Moderate visibility and broadcast status directly under Firestore security rules while keeping Apps Script automation intact.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="search"
                      value={contentSearch}
                      onChange={(e) => setContentSearch(e.target.value)}
                      placeholder="Filter title, channel, game..."
                      className="h-9 w-56 rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadContent(contentTab, contentSearch)}
                    disabled={contentLoading}
                    aria-label="Refresh content list"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${contentLoading ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {(
                  [
                    { id: 'live', label: 'Live Streams' },
                    { id: 'ended', label: 'Ended Streams' },
                    { id: 'videos', label: 'Published Videos' },
                    { id: 'hidden', label: 'Hidden / Moderated' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setContentTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      contentTab === tab.id
                        ? 'bg-violet-600 text-white'
                        : 'border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {contentError && (
                <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {contentError}
                </div>
              )}

              {contentLoading ? (
                <div className="mt-4 space-y-2.5">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="h-16 animate-pulse rounded-lg bg-white/[0.04]"
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {(contentTab === 'live' ||
                    contentTab === 'ended' ||
                    contentTab === 'hidden') &&
                    streams.map((stream) => (
                      <div
                        key={`stream-${stream.id}`}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={stream.thumbnailUrl}
                            alt={stream.title}
                            className="h-12 w-20 shrink-0 rounded object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={stream.status} />
                              <span className="text-[11px] font-medium text-violet-300">
                                {stream.gameCategory}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-white">
                              {stream.title}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {stream.channelTitle} · ID: {stream.videoId}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <a
                            href={routeToPath({ page: 'watch', id: stream.videoId })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({ page: 'watch', id: stream.videoId });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                          >
                            <Eye className="h-3 w-3" />
                            Watch
                          </a>
                          {stream.status !== 'hidden' ? (
                            <button
                              type="button"
                              onClick={() => requestStreamModeration(stream, 'hidden')}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                            >
                              <EyeOff className="h-3 w-3" />
                              Hide
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => requestStreamModeration(stream, 'live')}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                            >
                              Restore Live
                            </button>
                          )}
                          {stream.status === 'live' && (
                            <button
                              type="button"
                              onClick={() => requestStreamModeration(stream, 'ended')}
                              className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
                            >
                              Mark Ended
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                  {(contentTab === 'videos' || contentTab === 'hidden') &&
                    videos.map((video) => (
                      <div
                        key={`video-${video.id}`}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="h-12 w-20 shrink-0 rounded object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={video.status} />
                              <span className="text-[11px] font-medium text-blue-300">
                                {video.gameCategory}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-white">
                              {video.title}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {video.channelTitle} · Published {formatShortDate(video.publishedAtIso)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <a
                            href={routeToPath({ page: 'watch', id: video.videoId })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({ page: 'watch', id: video.videoId });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                          >
                            <Eye className="h-3 w-3" />
                            Watch
                          </a>
                          {video.status !== 'hidden' ? (
                            <button
                              type="button"
                              onClick={() => requestVideoModeration(video, 'hidden')}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                            >
                              <EyeOff className="h-3 w-3" />
                              Hide Video
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => requestVideoModeration(video, 'published')}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                            >
                              Publish Video
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                  {((contentTab === 'live' && streams.length === 0) ||
                    (contentTab === 'ended' && streams.length === 0) ||
                    (contentTab === 'videos' && videos.length === 0) ||
                    (contentTab === 'hidden' &&
                      streams.length === 0 &&
                      videos.length === 0)) && (
                    <p className="py-8 text-center text-xs text-slate-400">
                      No records found for this filter.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* User Details Modal */}
      {selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="User Profile Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#10141F] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {selectedUser.displayName || selectedUser.username || 'User Account'}
                </h3>
                <p className="text-xs text-violet-300">
                  {selectedUser.username ? `@${selectedUser.username}` : selectedUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-0.5 text-slate-200">{selectedUser.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Email Verification</dt>
                <dd className="mt-0.5 text-slate-200">
                  {selectedUser.emailVerified ? 'Verified' : 'Unverified'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Country</dt>
                <dd className="mt-0.5 text-slate-200">{selectedUser.country || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Created</dt>
                <dd className="mt-0.5 text-slate-200">
                  {formatDateTime(selectedUser.createdAtIso)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Firebase UID</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-slate-300">
                  {selectedUser.uid}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Bio</dt>
                <dd className="mt-0.5 text-slate-300">{selectedUser.bio || '—'}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={confirmState.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#10141F] p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">
              {confirmState.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {confirmState.description}
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void handleConfirmExecute()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                  confirmState.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-violet-600 hover:bg-violet-500'
                }`}
              >
                {confirmBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
