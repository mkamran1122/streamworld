import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  Bot,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Flag,
  Globe,
  Info,
  KeyRound,
  LayoutDashboard,
  Loader2,
  MailCheck,
  MailWarning,
  MessageSquare,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AffiliateProductForm } from '../components/AffiliateProductForm';
import { useAuth } from '../contexts/AuthContext';
import {
  AFFILIATE_NETWORKS,
  createAffiliateProduct,
  deleteAffiliateProduct,
  fetchAdminAffiliateProducts,
  formatAffiliatePrice,
  isSafeExternalHttpsUrl,
  setAffiliateProductStatus,
  updateAffiliateProduct,
} from '../services/affiliateProductService';
import {
  AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL,
  DEFAULT_COMMUNITY_BOT_CONFIG,
  fetchAdminBotPosts,
  fetchAdminCommunityBotActivity,
  fetchAdminCommunityBotTopics,
  fetchAdminCommunityComments,
  fetchAdminCommunityPosts,
  fetchAdminContentReports,
  fetchAdminDashboardOverview,
  fetchAdminGameReviews,
  fetchAdminStreams,
  fetchAdminUsers,
  fetchAdminVideos,
  fetchCommunityBotConfig,
  fetchOpenContentReportsCount,
  mapAdminServiceError,
  moderateCommunityComment,
  moderateCommunityPost,
  moderateGameReview,
  resolveContentReport,
  saveCommunityBotConfig,
  updateAdminStreamStatus,
  updateAdminVideoStatus,
} from '../services/adminService';
import {
  BOT_PERSONA_IDS,
  BOT_PERSONA_LIST,
  BOT_PERSONAS,
  createDefaultBotToggles,
  createDefaultPersonaProfiles,
  isSafeHttpsUrl,
  resolveBotPersonaInfo,
} from '../services/communityService';
import type {
  AdminAuditEntry,
  AdminDashboardStats,
  AdminStreamItem,
  AdminStreamStatus,
  AdminUserItem,
  AdminVideoItem,
  AdminVideoStatus,
  AffiliateNetwork,
  AffiliateProductInput,
  AffiliateProductItem,
  AffiliateProductStatus,
  BotPersonaId,
  BotPersonaProfileOverride,
  CommunityBotActivityItem,
  CommunityBotConfig,
  CommunityBotTopicItem,
  CommunityCommentItem,
  CommunityContentStatus,
  CommunityPostItem,
  ContentReportItem,
  ContentReportStatus,
  GameSlug,
  GameReviewItem,
  PageRoute,
} from '../types';
import { routeToPath } from '../utils/routes';

type AdminSection = 'overview' | 'users' | 'content' | 'community' | 'bots' | 'affiliates';
type ContentTab = 'live' | 'ended' | 'videos' | 'hidden';
type CommunityAdminTab = 'reports' | 'posts' | 'comments' | 'reviews';
type BotsAdminTab = 'posts' | 'topics' | 'activity';

interface AdminDashboardPageProps {
  onNavigate: (route: PageRoute) => void;
}

interface ConfirmActionState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onConfirm: (reason: string) => Promise<void>;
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
  if (normalized === 'hidden' || normalized === 'unavailable' || normalized === 'removed' || normalized === 'resolved_removed' || normalized === 'resolved_hidden') {
    return (
      <span className="inline-flex items-center rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300 capitalize">
        {normalized.replace(/_/g, ' ')}
      </span>
    );
  }
  if (normalized === 'dismissed') {
    return (
      <span className="inline-flex items-center rounded-md border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[11px] font-semibold text-slate-300 capitalize">
        {normalized}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200 capitalize">
      {normalized.replace(/_/g, ' ')}
    </span>
  );
}

function formatBotTrendLabel(label?: string, corroborationCount?: number): string {
  if (label === 'corroborated_trend') {
    return corroborationCount && corroborationCount > 1
      ? `Corroborated Trend (${corroborationCount} sources)`
      : 'Corroborated Trend';
  }
  if (label === 'official_or_major_event') {
    return 'Official / Major Event';
  }
  if (label === 'evergreen') {
    return 'Evergreen Prompt';
  }
  return 'Recent Gaming News';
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

  const isSuperAdmin = role === 'super_admin';

  const [section, setSection] = useState<AdminSection>('overview');
  const [contentTab, setContentTab] = useState<ContentTab>('live');
  const [communityTab, setCommunityTab] = useState<CommunityAdminTab>('reports');
  const [checkingRole, setCheckingRole] = useState(false);

  // Overview state
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [openReportsCount, setOpenReportsCount] = useState<number>(0);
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

  // Phase 4 Super Admin Community & Reports state
  const [communitySearch, setCommunitySearch] = useState('');
  const [communityStatusFilter, setCommunityStatusFilter] = useState<
    CommunityContentStatus | 'all'
  >('all');
  const [reportStatusFilter, setReportStatusFilter] = useState<
    ContentReportStatus | 'resolved' | 'all'
  >('open');
  const [communityPosts, setCommunityPosts] = useState<CommunityPostItem[]>([]);
  const [communityComments, setCommunityComments] = useState<CommunityCommentItem[]>([]);
  const [gameReviews, setGameReviews] = useState<GameReviewItem[]>([]);
  const [contentReports, setContentReports] = useState<ContentReportItem[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);

  // Phase 4 Enhancement: Daily Trending Community Bots state
  const [botsTab, setBotsTab] = useState<BotsAdminTab>('posts');
  const [botConfig, setBotConfig] = useState<CommunityBotConfig>(
    DEFAULT_COMMUNITY_BOT_CONFIG
  );
  const [botDraft, setBotDraft] = useState<{
    masterEnabled: boolean;
    paused: boolean;
    bots: Record<BotPersonaId, boolean>;
    personaProfiles: Record<BotPersonaId, BotPersonaProfileOverride>;
    dailyPostLimit: number;
    dailyReplyLimit: number;
    maxBotRepliesPerThread: number;
  }>({
    masterEnabled: DEFAULT_COMMUNITY_BOT_CONFIG.masterEnabled,
    paused: DEFAULT_COMMUNITY_BOT_CONFIG.paused,
    bots: createDefaultBotToggles(),
    personaProfiles: createDefaultPersonaProfiles(),
    dailyPostLimit: DEFAULT_COMMUNITY_BOT_CONFIG.dailyPostLimit,
    dailyReplyLimit: DEFAULT_COMMUNITY_BOT_CONFIG.dailyReplyLimit,
    maxBotRepliesPerThread: DEFAULT_COMMUNITY_BOT_CONFIG.maxBotRepliesPerThread,
  });
  const [personaSearch, setPersonaSearch] = useState('');
  const [editingPersonaId, setEditingPersonaId] = useState<BotPersonaId | null>(null);
  const [botPosts, setBotPosts] = useState<CommunityPostItem[]>([]);
  const [botTopics, setBotTopics] = useState<CommunityBotTopicItem[]>([]);
  const [botActivity, setBotActivity] = useState<CommunityBotActivityItem[]>([]);
  const [botsLoading, setBotsLoading] = useState(false);
  const [botsSaving, setBotsSaving] = useState(false);
  const [botsError, setBotsError] = useState<string | null>(null);

  const personaStats = useMemo(() => {
    const stats = {} as Record<
      BotPersonaId,
      {
        postsCount: number;
        repliesCount: number;
        topicsCount: number;
        lastActiveIso: string;
      }
    >;
    for (const id of BOT_PERSONA_IDS) {
      stats[id] = {
        postsCount: 0,
        repliesCount: 0,
        topicsCount: 0,
        lastActiveIso: '',
      };
    }

    const updateLatest = (id: BotPersonaId, iso: string) => {
      if (!iso) return;
      if (!stats[id].lastActiveIso || iso > stats[id].lastActiveIso) {
        stats[id].lastActiveIso = iso;
      }
    };

    for (const post of botPosts) {
      const persona = resolveBotPersonaInfo(post.botId, post.authorUid);
      if (!persona) continue;
      stats[persona.botId].postsCount += 1;
      updateLatest(persona.botId, post.createdAtIso);
    }
    for (const topic of botTopics) {
      const persona = resolveBotPersonaInfo(topic.botId);
      if (!persona) continue;
      stats[persona.botId].topicsCount += 1;
      updateLatest(persona.botId, topic.retrievedAtIso);
    }
    for (const item of botActivity) {
      const persona = resolveBotPersonaInfo(item.botId);
      if (!persona) continue;
      if (item.actionType === 'bot_reply' && item.status === 'success') {
        stats[persona.botId].repliesCount += 1;
      }
      updateLatest(persona.botId, item.createdAtIso);
    }

    return stats;
  }, [botActivity, botPosts, botTopics]);

  // Phase 5: Affiliate Products management state
  const [affiliateProducts, setAffiliateProducts] = useState<AffiliateProductItem[]>([]);
  const [affiliatesLoading, setAffiliatesLoading] = useState(false);
  const [affiliatesError, setAffiliatesError] = useState<string | null>(null);
  const [affiliateSearch, setAffiliateSearch] = useState('');
  const [affiliateStatusFilter, setAffiliateStatusFilter] = useState<
    'all' | AffiliateProductStatus
  >('all');
  const [affiliateNetworkFilter, setAffiliateNetworkFilter] = useState<
    'all' | AffiliateNetwork
  >('all');
  const [affiliateCategoryFilter, setAffiliateCategoryFilter] = useState<string>('all');
  const [affiliateFormOpen, setAffiliateFormOpen] = useState(false);
  const [editingAffiliateProduct, setEditingAffiliateProduct] =
    useState<AffiliateProductItem | null>(null);
  const [affiliateFormSaving, setAffiliateFormSaving] = useState(false);
  const [affiliateFormError, setAffiliateFormError] = useState<string | null>(null);
  const [affiliateTogglingId, setAffiliateTogglingId] = useState<string | null>(null);

  const affiliateCategories = useMemo(() => {
    const unique = new Set<string>();
    for (const item of affiliateProducts) {
      if (item.category) unique.add(item.category);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [affiliateProducts]);

  const filteredAffiliateProducts = useMemo(() => {
    const q = affiliateSearch.trim().toLowerCase();
    return affiliateProducts.filter((item) => {
      if (affiliateStatusFilter !== 'all' && item.status !== affiliateStatusFilter) {
        return false;
      }
      if (affiliateNetworkFilter !== 'all' && item.network !== affiliateNetworkFilter) {
        return false;
      }
      if (affiliateCategoryFilter !== 'all' && item.category !== affiliateCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${item.title} ${item.category} ${item.network} ${item.targetRegion} ${item.tags.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    affiliateCategoryFilter,
    affiliateNetworkFilter,
    affiliateProducts,
    affiliateSearch,
    affiliateStatusFilter,
  ]);

  // Shared feedback & confirmation dialog
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmActionState | null>(null);
  const [confirmReason, setConfirmReason] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const [data, openReports] = await Promise.all([
        fetchAdminDashboardOverview(),
        isSuperAdmin ? fetchOpenContentReportsCount() : Promise.resolve(0),
      ]);
      setStats(data.stats);
      setRecentActivity(data.recentActivity);
      setOpenReportsCount(openReports);
    } catch (err) {
      setOverviewError(mapAdminServiceError(err));
    } finally {
      setOverviewLoading(false);
    }
  }, [isSuperAdmin]);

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

  const loadCommunityModeration = useCallback(
    async (
      tab: CommunityAdminTab,
      searchTerm = '',
      statusFilter: CommunityContentStatus | 'all' = 'all',
      repStatusFilter: ContentReportStatus | 'resolved' | 'all' = 'open'
    ) => {
      if (!isSuperAdmin) return;
      setCommunityLoading(true);
      setCommunityError(null);
      try {
        if (tab === 'reports') {
          const list = await fetchAdminContentReports({ statusFilter: repStatusFilter });
          setContentReports(list);
          if (repStatusFilter === 'open') {
            setOpenReportsCount(list.length);
          }
        } else if (tab === 'posts') {
          const list = await fetchAdminCommunityPosts({
            statusFilter,
            search: searchTerm,
          });
          setCommunityPosts(list);
        } else if (tab === 'comments') {
          const list = await fetchAdminCommunityComments({
            statusFilter,
            search: searchTerm,
          });
          setCommunityComments(list);
        } else {
          const list = await fetchAdminGameReviews({
            statusFilter,
            search: searchTerm,
          });
          setGameReviews(list);
        }
      } catch (err) {
        setCommunityError(mapAdminServiceError(err));
      } finally {
        setCommunityLoading(false);
      }
    },
    [isSuperAdmin]
  );

  const loadBotsPanel = useCallback(async () => {
    if (!isSuperAdmin) return;
    setBotsLoading(true);
    setBotsError(null);
    try {
      const [cfg, posts, topics, activity] = await Promise.all([
        fetchCommunityBotConfig(),
        fetchAdminBotPosts(60),
        fetchAdminCommunityBotTopics(40),
        fetchAdminCommunityBotActivity(40),
      ]);
      setBotConfig(cfg);
      setBotDraft({
        masterEnabled: cfg.masterEnabled,
        paused: cfg.paused,
        bots: { ...cfg.bots },
        personaProfiles: { ...cfg.personaProfiles },
        dailyPostLimit: cfg.dailyPostLimit,
        dailyReplyLimit: cfg.dailyReplyLimit,
        maxBotRepliesPerThread: cfg.maxBotRepliesPerThread,
      });
      setBotPosts(posts);
      setBotTopics(topics);
      setBotActivity(activity);
    } catch (err) {
      setBotsError(mapAdminServiceError(err));
    } finally {
      setBotsLoading(false);
    }
  }, [isSuperAdmin]);

  const loadAffiliateProducts = useCallback(async () => {
    if (!isSuperAdmin) return;
    setAffiliatesLoading(true);
    setAffiliatesError(null);
    try {
      const items = await fetchAdminAffiliateProducts(100);
      setAffiliateProducts(items);
    } catch (err) {
      setAffiliatesError(mapAdminServiceError(err));
    } finally {
      setAffiliatesLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'overview') {
      void loadOverview();
    } else if (section === 'users') {
      void loadUsers(userSearch);
    } else if (section === 'content') {
      void loadContent(contentTab, contentSearch);
    } else if (section === 'community' && isSuperAdmin) {
      void loadCommunityModeration(
        communityTab,
        communitySearch,
        communityStatusFilter,
        reportStatusFilter
      );
    } else if (section === 'bots' && isSuperAdmin) {
      void loadBotsPanel();
    } else if (section === 'affiliates' && isSuperAdmin) {
      void loadAffiliateProducts();
    }
  }, [
    communitySearch,
    communityStatusFilter,
    communityTab,
    contentSearch,
    contentTab,
    isAdmin,
    isSuperAdmin,
    loadAffiliateProducts,
    loadBotsPanel,
    loadCommunityModeration,
    loadContent,
    loadOverview,
    loadUsers,
    reportStatusFilter,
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

  const openConfirmModal = (next: ConfirmActionState) => {
    setConfirmReason('');
    setConfirmState(next);
  };

  const handleConfirmExecute = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await confirmState.onConfirm(confirmReason.trim());
      setConfirmState(null);
      setConfirmReason('');
    } catch (err) {
      setActionError(mapAdminServiceError(err));
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestStreamModeration = (stream: AdminStreamItem, nextStatus: AdminStreamStatus) => {
    if (!user || !role) return;
    openConfirmModal({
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
    openConfirmModal({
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

  const requestCommunityPostModeration = (
    post: CommunityPostItem,
    nextStatus: CommunityContentStatus
  ) => {
    if (!user || !role || !isSuperAdmin) return;
    openConfirmModal({
      title:
        nextStatus === 'published'
          ? 'Restore Community Discussion'
          : `${nextStatus === 'hidden' ? 'Hide' : 'Remove'} Community Discussion`,
      description: `Set discussion "${post.title}" by @${post.authorUsername} to "${nextStatus}"?`,
      confirmLabel:
        nextStatus === 'published'
          ? 'Restore Post'
          : nextStatus === 'hidden'
            ? 'Hide Post'
            : 'Remove Post',
      tone: nextStatus === 'published' ? 'primary' : 'danger',
      reasonLabel: 'Moderation note (optional)',
      reasonPlaceholder: 'Reason for moderation audit log...',
      onConfirm: async (reason) => {
        await moderateCommunityPost({
          postId: post.postId,
          status: nextStatus,
          reason,
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
          postTitle: post.title,
        });
        setActionSuccess(`Discussion "${post.title}" marked "${nextStatus}".`);
        if (section === 'bots') {
          await loadBotsPanel();
        } else {
          await loadCommunityModeration(
            communityTab,
            communitySearch,
            communityStatusFilter,
            reportStatusFilter
          );
        }
      },
    });
  };

  const requestCommentModeration = (
    comment: CommunityCommentItem,
    nextStatus: CommunityContentStatus
  ) => {
    if (!user || !role || !isSuperAdmin) return;
    openConfirmModal({
      title:
        nextStatus === 'published'
          ? 'Restore Comment'
          : `${nextStatus === 'hidden' ? 'Hide' : 'Remove'} Comment`,
      description: `Set comment by @${comment.authorUsername} to "${nextStatus}"? Parent post comment counters will adjust automatically.`,
      confirmLabel:
        nextStatus === 'published'
          ? 'Restore Comment'
          : nextStatus === 'hidden'
            ? 'Hide Comment'
            : 'Remove Comment',
      tone: nextStatus === 'published' ? 'primary' : 'danger',
      reasonLabel: 'Moderation note (optional)',
      reasonPlaceholder: 'Reason for moderation audit log...',
      onConfirm: async (reason) => {
        await moderateCommunityComment({
          postId: comment.postId,
          commentId: comment.commentId,
          currentStatus: comment.status,
          nextStatus,
          reason,
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
        });
        setActionSuccess(`Comment updated to "${nextStatus}".`);
        await loadCommunityModeration(
          communityTab,
          communitySearch,
          communityStatusFilter,
          reportStatusFilter
        );
      },
    });
  };

  const requestReviewModeration = (
    review: GameReviewItem,
    nextStatus: CommunityContentStatus
  ) => {
    if (!user || !role || !isSuperAdmin) return;
    openConfirmModal({
      title:
        nextStatus === 'published'
          ? 'Restore Game Review'
          : `${nextStatus === 'hidden' ? 'Hide' : 'Remove'} Game Review`,
      description: `Set ${review.gameName} review by @${review.authorUsername} to "${nextStatus}"?`,
      confirmLabel:
        nextStatus === 'published'
          ? 'Restore Review'
          : nextStatus === 'hidden'
            ? 'Hide Review'
            : 'Remove Review',
      tone: nextStatus === 'published' ? 'primary' : 'danger',
      reasonLabel: 'Moderation note (optional)',
      reasonPlaceholder: 'Reason for moderation audit log...',
      onConfirm: async (reason) => {
        await moderateGameReview({
          reviewId: review.reviewId,
          status: nextStatus,
          reason,
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
          gameName: review.gameName,
        });
        setActionSuccess(`Review for ${review.gameName} marked "${nextStatus}".`);
        await loadCommunityModeration(
          communityTab,
          communitySearch,
          communityStatusFilter,
          reportStatusFilter
        );
      },
    });
  };

  const requestReportResolution = (
    report: ContentReportItem,
    nextReportStatus: ContentReportStatus,
    targetModerationStatus?: CommunityContentStatus
  ) => {
    if (!user || !role || !isSuperAdmin) return;
    const actionText =
      nextReportStatus === 'resolved_hidden'
        ? 'Hide Content & Resolve'
        : nextReportStatus === 'resolved_removed'
          ? 'Remove Content & Resolve'
          : nextReportStatus === 'under_review'
            ? 'Mark Under Review'
            : 'Dismiss Report';

    openConfirmModal({
      title: actionText,
      description: `${actionText} for reported ${report.targetType} by ${report.targetAuthorName || 'member'} (reason: ${report.reason.replace(/_/g, ' ')})?`,
      confirmLabel: actionText,
      tone: targetModerationStatus ? 'danger' : 'primary',
      reasonLabel: 'Resolution note (optional)',
      reasonPlaceholder: 'Moderator decision summary...',
      onConfirm: async (reason) => {
        await resolveContentReport({
          report,
          nextReportStatus,
          targetModerationStatus,
          resolutionNote: reason,
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
        });
        setActionSuccess(`Report resolved as "${nextReportStatus.replace(/_/g, ' ')}".`);
        await loadCommunityModeration(
          communityTab,
          communitySearch,
          communityStatusFilter,
          reportStatusFilter
        );
      },
    });
  };

  const handleSaveBotSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !role || !isSuperAdmin) return;
    setBotsSaving(true);
    setBotsError(null);
    setActionError(null);
    setActionSuccess(null);
    try {
      const saved = await saveCommunityBotConfig({
        ...botDraft,
        actorUid: user.uid,
        actorEmail: user.email ?? '',
        actorRole: role,
      });
      setBotConfig(saved);
      setBotDraft({
        masterEnabled: saved.masterEnabled,
        paused: saved.paused,
        bots: { ...saved.bots },
        personaProfiles: { ...saved.personaProfiles },
        dailyPostLimit: saved.dailyPostLimit,
        dailyReplyLimit: saved.dailyReplyLimit,
        maxBotRepliesPerThread: saved.maxBotRepliesPerThread,
      });
      setActionSuccess('Daily community bot settings saved.');
    } catch (err) {
      setBotsError(mapAdminServiceError(err));
    } finally {
      setBotsSaving(false);
    }
  };

  const handleTogglePauseAllBots = async () => {
    if (!user || !role || !isSuperAdmin) return;
    const nextPaused = !botDraft.paused;
    setBotsSaving(true);
    setBotsError(null);
    setActionError(null);
    setActionSuccess(null);
    try {
      const saved = await saveCommunityBotConfig({
        ...botDraft,
        paused: nextPaused,
        actorUid: user.uid,
        actorEmail: user.email ?? '',
        actorRole: role,
      });
      setBotConfig(saved);
      setBotDraft({
        masterEnabled: saved.masterEnabled,
        paused: saved.paused,
        bots: { ...saved.bots },
        personaProfiles: { ...saved.personaProfiles },
        dailyPostLimit: saved.dailyPostLimit,
        dailyReplyLimit: saved.dailyReplyLimit,
        maxBotRepliesPerThread: saved.maxBotRepliesPerThread,
      });
      setActionSuccess(
        nextPaused
          ? 'All daily community bots paused.'
          : 'Daily community bots resumed.'
      );
    } catch (err) {
      setBotsError(mapAdminServiceError(err));
    } finally {
      setBotsSaving(false);
    }
  };

  const openAddAffiliateModal = () => {
    setEditingAffiliateProduct(null);
    setAffiliateFormError(null);
    setAffiliateFormOpen(true);
  };

  const openEditAffiliateModal = (product: AffiliateProductItem) => {
    setEditingAffiliateProduct(product);
    setAffiliateFormError(null);
    setAffiliateFormOpen(true);
  };

  const handleAffiliateFormSubmit = async (input: AffiliateProductInput) => {
    if (!user || !role || !isSuperAdmin) return;
    setAffiliateFormSaving(true);
    setAffiliateFormError(null);
    setActionError(null);
    setActionSuccess(null);

    const actor = {
      actorUid: user.uid,
      actorEmail: user.email ?? '',
      actorRole: role,
    };

    try {
      if (editingAffiliateProduct) {
        await updateAffiliateProduct(editingAffiliateProduct.productId, input, actor);
        setActionSuccess(`Affiliate product "${input.title.trim()}" updated.`);
      } else {
        await createAffiliateProduct(input, actor);
        setActionSuccess(`Affiliate product "${input.title.trim()}" created.`);
      }
      setAffiliateFormOpen(false);
      setEditingAffiliateProduct(null);
      await loadAffiliateProducts();
    } catch (err) {
      setAffiliateFormError(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : mapAdminServiceError(err)
      );
    } finally {
      setAffiliateFormSaving(false);
    }
  };

  const handleToggleAffiliateStatus = async (product: AffiliateProductItem) => {
    if (!user || !role || !isSuperAdmin) return;
    const nextStatus: AffiliateProductStatus =
      product.status === 'published' ? 'unpublished' : 'published';
    setAffiliateTogglingId(product.productId);
    setActionError(null);
    setActionSuccess(null);

    try {
      await setAffiliateProductStatus(product.productId, nextStatus, product.title, {
        actorUid: user.uid,
        actorEmail: user.email ?? '',
        actorRole: role,
      });
      setActionSuccess(
        nextStatus === 'published'
          ? `"${product.title}" is now published on Gaming Gear.`
          : `"${product.title}" moved to unpublished draft.`
      );
      await loadAffiliateProducts();
    } catch (err) {
      setActionError(mapAdminServiceError(err));
    } finally {
      setAffiliateTogglingId(null);
    }
  };

  const requestDeleteAffiliateProduct = (product: AffiliateProductItem) => {
    if (!user || !role || !isSuperAdmin) return;
    openConfirmModal({
      title: 'Delete Gear Product',
      description: `Permanently delete "${product.title}" (${product.network})? This cannot be undone.`,
      confirmLabel: 'Delete Product',
      tone: 'danger',
      onConfirm: async () => {
        await deleteAffiliateProduct(product.productId, product.title, {
          actorUid: user.uid,
          actorEmail: user.email ?? '',
          actorRole: role,
        });
        setActionSuccess(`Deleted gear product "${product.title}".`);
        await loadAffiliateProducts();
      },
    });
  };

  if (authLoading || (user && roleLoading)) {
    return (
      <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-4">
          <div className="h-44 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] sm:h-64" />
          <div className="h-72 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] sm:h-96 lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-3.5 py-6 sm:px-6 sm:py-16">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-center sm:p-8">
          <ShieldAlert className="mx-auto h-9 w-9 text-violet-400 sm:h-10 sm:w-10" aria-hidden="true" />
          <h1 className="mt-3 font-display text-xl font-bold text-white sm:mt-4 sm:text-2xl">
            Admin Authentication Required
          </h1>
          <p className="mt-1.5 text-xs text-slate-400 sm:mt-2 sm:text-sm">
            Sign in with an authorized administrator account to access StreamWorld Admin Controls.
          </p>
          <div className="mt-5 flex flex-col items-stretch justify-center gap-2.5 sm:mt-6 sm:flex-row sm:items-center sm:gap-3">
            <a
              href={routeToPath({ page: 'login' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'login' });
              }}
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:min-h-[44px] sm:w-auto sm:py-2.5"
            >
              Sign In
            </a>
            <a
              href={routeToPath({ page: 'home' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'home' });
              }}
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-5 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:min-h-[44px] sm:w-auto sm:py-2.5"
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
      <div className="mx-auto max-w-xl px-3.5 py-6 sm:px-6 sm:py-14">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
          {isDesignatedSuperAdminEmail ? (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/15 text-violet-300">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-bold text-white">
                    Manual Super Admin Initialization Required
                  </h1>
                  <p className="truncate text-xs text-slate-400">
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
                  <code className="break-all text-slate-200">email: &quot;{AUTHORIZED_INITIAL_SUPER_ADMIN_EMAIL}&quot;</code>,{' '}
                  <code className="text-slate-200">role: &quot;super_admin&quot;</code>,{' '}
                  <code className="text-slate-200">active: true</code>,{' '}
                  <code className="break-all text-slate-200">uid: &quot;{user.uid}&quot;</code>.
                </li>
                <li>Click Re-check Admin Status below.</li>
              </ol>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={handleRecheckRole}
                  disabled={checkingRole}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50 sm:w-auto"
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
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:w-auto"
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
                className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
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
    <div className="mx-auto max-w-7xl px-3.5 py-4 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-4 flex flex-row items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5 sm:mb-6 sm:items-center sm:gap-4 sm:pb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <h1 className="font-display text-xl font-bold text-white sm:text-3xl">
              Admin Dashboard
            </h1>
            <RoleBadge role={role ?? 'admin'} />
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-400 sm:mt-1 sm:whitespace-normal">
            <span className="sm:hidden">{user.email}</span>
            <span className="hidden sm:inline">
              Signed in as {user.email} · Secured by Firestore allowlist rules (Firebase Spark)
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleRecheckRole}
          disabled={checkingRole}
          className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:min-h-[36px] sm:px-3.5 sm:py-2"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${checkingRole ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="sm:hidden">Verify</span>
          <span className="hidden sm:inline">Verify Allowlist</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mb-5"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 sm:mb-5"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {actionSuccess}
          </span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            aria-label="Dismiss notice"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Navigation Tabs */}
      <div className="-mx-3.5 mb-4 flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-1 sm:-mx-6 sm:mb-6 sm:gap-2 sm:px-6 lg:hidden">
        {(
          [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'users', label: 'Users', icon: Users },
            { id: 'content', label: 'Streams & Videos', icon: Radio },
            ...(isSuperAdmin
              ? [
                  {
                    id: 'community' as const,
                    label:
                      openReportsCount > 0
                        ? `Community (${openReportsCount})`
                        : 'Community & Reports',
                    icon: Flag,
                  },
                  {
                    id: 'bots' as const,
                    label: 'Community Bots',
                    icon: Bot,
                  },
                  {
                    id: 'affiliates' as const,
                    label: 'Gear Products',
                    icon: ShoppingBag,
                  },
                ]
              : []),
          ] as Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }>
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[44px] sm:gap-2 sm:px-3.5 sm:py-2 ${
                active
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-[#10141F] text-slate-300 hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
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
                ...(isSuperAdmin
                  ? [
                      {
                        id: 'community' as const,
                        label: 'Community & Reports',
                        desc: 'Posts, comments, reviews & flags',
                        icon: Flag,
                        badge: openReportsCount,
                      },
                      {
                        id: 'bots' as const,
                        label: 'Daily Community Bots',
                        desc: '4 personas, limits & RSS logs',
                        icon: Bot,
                      },
                      {
                        id: 'affiliates' as const,
                        label: 'Gear Products',
                        desc: 'Gaming gear, retailers & catalog',
                        icon: ShoppingBag,
                      },
                    ]
                  : []),
              ] as Array<{
                id: AdminSection;
                label: string;
                desc: string;
                icon: typeof LayoutDashboard;
                badge?: number;
              }>
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const badge = item.badge ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-violet-600/20 text-white ring-1 ring-violet-500/40'
                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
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
                  </div>
                  {badge > 0 && (
                    <span className="tabular-nums rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Panel */}
        <section className="space-y-4 sm:space-y-6 lg:col-span-9">
          {section === 'overview' && (
            <>
              {overviewError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 sm:p-4">
                  {overviewError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400 sm:text-xs">
                    <span className="truncate">Registered Users</span>
                    <Users className="h-3.5 w-3.5 shrink-0 text-violet-400 sm:h-4 sm:w-4" aria-hidden="true" />
                  </div>
                  <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {overviewLoading ? '—' : (stats?.totalUsers ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400 sm:text-xs">
                    <span className="truncate">Active Live Streams</span>
                    <Radio className="h-3.5 w-3.5 shrink-0 text-emerald-400 sm:h-4 sm:w-4" aria-hidden="true" />
                  </div>
                  <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {overviewLoading ? '—' : (stats?.activeLiveStreams ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400 sm:text-xs">
                    <span className="truncate">Published Videos</span>
                    <Film className="h-3.5 w-3.5 shrink-0 text-blue-400 sm:h-4 sm:w-4" aria-hidden="true" />
                  </div>
                  <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {overviewLoading ? '—' : (stats?.publishedVideos ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400 sm:text-xs">
                    <span className="truncate">Ended / Hidden</span>
                    <Activity className="h-3.5 w-3.5 shrink-0 text-amber-400 sm:h-4 sm:w-4" aria-hidden="true" />
                  </div>
                  <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-white sm:mt-2 sm:text-2xl">
                    {overviewLoading
                      ? '—'
                      : `${stats?.endedStreams ?? 0} / ${(stats?.hiddenStreams ?? 0) + (stats?.hiddenVideos ?? 0)}`}
                  </p>
                </div>
              </div>

              {/* Quick Management Shortcuts */}
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <h2 className="font-display text-sm font-semibold text-white sm:text-base">
                  Quick Management Shortcuts
                </h2>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-3 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setSection('users')}
                    className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-3.5 py-2 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white sm:min-h-[48px] sm:px-4 sm:py-3"
                  >
                    <span>Browse Registered Users</span>
                    <Users className="h-4 w-4 shrink-0 text-violet-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContentTab('live');
                      setSection('content');
                    }}
                    className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-3.5 py-2 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white sm:min-h-[48px] sm:px-4 sm:py-3"
                  >
                    <span>Moderate Live Streams</span>
                    <Radio className="h-4 w-4 shrink-0 text-emerald-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContentTab('videos');
                      setSection('content');
                    }}
                    className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-3.5 py-2 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white sm:min-h-[48px] sm:px-4 sm:py-3"
                  >
                    <span>Review Published Videos</span>
                    <Film className="h-4 w-4 shrink-0 text-blue-400" />
                  </button>
                  {isSuperAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCommunityTab('reports');
                          setSection('community');
                        }}
                        className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-3.5 py-2 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-rose-500/40 hover:text-white sm:col-span-2 sm:min-h-[48px] sm:px-4 sm:py-3"
                      >
                        <span>
                          Review Community Reports Queue
                          {openReportsCount > 0 ? ` (${openReportsCount} open)` : ''}
                        </span>
                        <Flag className="h-4 w-4 shrink-0 text-rose-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('bots')}
                        className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/10 bg-[#090B10] px-3.5 py-2 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/40 hover:text-white sm:min-h-[48px] sm:px-4 sm:py-3"
                      >
                        <span>Daily Community Bots</span>
                        <Bot className="h-4 w-4 shrink-0 text-cyan-400" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Recent Platform Activity */}
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-sm font-semibold text-white sm:text-base">
                    Recent Moderation Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => void loadOverview()}
                    disabled={overviewLoading}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08] sm:px-3"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${overviewLoading ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>

                {overviewLoading ? (
                  <div className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="h-12 animate-pulse rounded-lg bg-white/[0.04]"
                      />
                    ))}
                  </div>
                ) : recentActivity.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-400 sm:mt-4">
                    No administrative moderation actions recorded yet.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-white/[0.06] sm:mt-4">
                    {recentActivity.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:py-3"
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
            <div className="space-y-3.5 sm:space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/25 bg-blue-500/[0.07] p-3 text-xs leading-relaxed text-slate-300 sm:p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                <div className="line-clamp-3 sm:line-clamp-none">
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

              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center sm:gap-3 sm:pb-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white sm:text-lg">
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
                    className="flex w-full items-center gap-2 sm:w-auto"
                  >
                    <div className="relative flex-1 sm:flex-none">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search email or username..."
                        className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:w-56"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadUsers(userSearch)}
                      disabled={usersLoading}
                      aria-label="Refresh users list"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${usersLoading ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </form>
                </div>

                {usersError && (
                  <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4">
                    {usersError}
                  </div>
                )}

                {usersLoading ? (
                  <div className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                    {[1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className="h-14 animate-pulse rounded-lg bg-white/[0.04]"
                      />
                    ))}
                  </div>
                ) : users.length === 0 ? (
                  <p className="mt-5 text-center text-xs text-slate-400 sm:mt-6">
                    No registered user profiles matched your filter.
                  </p>
                ) : (
                  <>
                    {/* Mobile User Cards */}
                    <div className="mt-3 space-y-2.5 sm:mt-4 md:hidden">
                      {users.map((item) => (
                        <div
                          key={`mobile-${item.uid}`}
                          className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-white">
                                {item.displayName || item.username || 'Unnamed User'}
                              </span>
                              {item.role === 'super_admin' && <RoleBadge role="super_admin" />}
                            </div>
                            {item.emailVerified ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                                <MailCheck className="h-3.5 w-3.5" />
                                Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                                <MailWarning className="h-3.5 w-3.5" />
                                Unverified
                              </span>
                            )}
                          </div>

                          <p className="mt-1 break-all text-xs text-slate-400">
                            {item.email}
                            {item.username ? ` · @${item.username}` : ''}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span>{item.country || 'Country not set'}</span>
                            <span>Joined {formatShortDate(item.createdAtIso)}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedUser(item)}
                            className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
                          >
                            View Profile
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Users Table */}
                    <div className="mt-4 hidden overflow-x-auto md:block">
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
                  </>
                )}
              </div>
            </div>
          )}

          {section === 'content' && (
            <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
              <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center sm:gap-3 sm:pb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white sm:text-lg">
                    Streams &amp; Videos Moderation
                  </h2>
                  <p className="line-clamp-2 text-xs text-slate-400 sm:line-clamp-none">
                    Moderate visibility and broadcast status directly under Firestore security rules while keeping Apps Script automation intact.
                  </p>
                </div>

                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <div className="relative flex-1 sm:flex-none">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="search"
                      value={contentSearch}
                      onChange={(e) => setContentSearch(e.target.value)}
                      placeholder="Filter title, channel, game..."
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:w-56"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadContent(contentTab, contentSearch)}
                    disabled={contentLoading}
                    aria-label="Refresh content list"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${contentLoading ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              <div className="-mx-3.5 mt-3 flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-1 sm:mx-0 sm:mt-4 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pb-0">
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
                    className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-3.5 ${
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
                <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4">
                  {contentError}
                </div>
              )}

              {contentLoading ? (
                <div className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="h-16 animate-pulse rounded-lg bg-white/[0.04]"
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                  {(contentTab === 'live' ||
                    contentTab === 'ended' ||
                    contentTab === 'hidden') &&
                    streams.map((stream) => (
                      <div
                        key={`stream-${stream.id}`}
                        className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                          <img
                            src={stream.thumbnailUrl}
                            alt={stream.title}
                            className="h-11 w-16 shrink-0 rounded object-cover sm:h-12 sm:w-20"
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
                        className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="h-11 w-16 shrink-0 rounded object-cover sm:h-12 sm:w-20"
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

          {section === 'community' && isSuperAdmin && (
            <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
              <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center sm:gap-3 sm:pb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white sm:text-lg">
                    Community &amp; Safety Moderation
                  </h2>
                  <p className="line-clamp-2 text-xs text-slate-400 sm:line-clamp-none">
                    Super Admin moderation queue for reported content, discussions,
                    comments, and game reviews.
                  </p>
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  {communityTab !== 'reports' ? (
                    <>
                      <div className="relative min-w-[150px] flex-1 sm:flex-none">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="search"
                          value={communitySearch}
                          onChange={(e) => setCommunitySearch(e.target.value)}
                          placeholder="Search content or @user..."
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:w-52"
                        />
                      </div>
                      <select
                        value={communityStatusFilter}
                        onChange={(e) =>
                          setCommunityStatusFilter(
                            e.target.value as CommunityContentStatus | 'all'
                          )
                        }
                        aria-label="Filter community content status"
                        className="h-9 flex-1 rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:flex-none"
                      >
                        <option value="all">All Statuses</option>
                        <option value="published">Published</option>
                        <option value="hidden">Hidden</option>
                        <option value="removed">Removed</option>
                      </select>
                    </>
                  ) : (
                    <select
                      value={reportStatusFilter}
                      onChange={(e) =>
                        setReportStatusFilter(
                          e.target.value as ContentReportStatus | 'resolved' | 'all'
                        )
                      }
                      aria-label="Filter report queue status"
                      className="h-9 flex-1 rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:flex-none"
                    >
                      <option value="open">Open Reports</option>
                      <option value="under_review">Under Review</option>
                      <option value="resolved">Resolved / Dismissed</option>
                      <option value="all">All Reports</option>
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void loadCommunityModeration(
                        communityTab,
                        communitySearch,
                        communityStatusFilter,
                        reportStatusFilter
                      )
                    }
                    disabled={communityLoading}
                    aria-label="Refresh community moderation"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${communityLoading ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              <div className="-mx-3.5 mt-3 flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-1 sm:mx-0 sm:mt-4 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pb-0">
                {(
                  [
                    {
                      id: 'reports',
                      label:
                        openReportsCount > 0
                          ? `Report Queue (${openReportsCount})`
                          : 'Report Queue',
                    },
                    { id: 'posts', label: 'Discussions' },
                    { id: 'comments', label: 'Comments' },
                    { id: 'reviews', label: 'Game Reviews' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCommunityTab(tab.id)}
                    className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-3.5 ${
                      communityTab === tab.id
                        ? 'bg-violet-600 text-white'
                        : 'border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {communityError && (
                <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4">
                  {communityError}
                </div>
              )}

              {communityLoading ? (
                <div className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-20 animate-pulse rounded-lg bg-white/[0.04]"
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                  {communityTab === 'reports' &&
                    (contentReports.length > 0 ? (
                      contentReports.map((report) => (
                        <div
                          key={report.id}
                          className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:p-4"
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <StatusBadge status={report.status} />
                                <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium uppercase text-slate-300">
                                  {report.targetType}
                                </span>
                                <span className="font-semibold text-rose-300">
                                  Reason: {report.reason.replace(/_/g, ' ')}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-white">
                                Target preview: &ldquo;{report.targetPreview || '—'}&rdquo;
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Reported by @{report.reporterUsername || report.reporterUid}{' '}
                                · Author: {report.targetAuthorName || report.targetAuthorUid} ·{' '}
                                {formatDateTime(report.createdAtIso)}
                              </p>
                              {report.details && (
                                <p className="rounded border border-white/[0.06] bg-[#10141F] p-2 text-xs text-slate-300">
                                  {report.details}
                                </p>
                              )}
                              {report.resolutionNote && (
                                <p className="text-[11px] text-emerald-300">
                                  Resolution note: {report.resolutionNote}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2">
                              {report.targetType === 'post' && (
                                <a
                                  href={routeToPath({
                                    page: 'communityPost',
                                    postId: report.targetId,
                                  })}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onNavigate({
                                      page: 'communityPost',
                                      postId: report.targetId,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                                >
                                  <Eye className="h-3 w-3" />
                                  View
                                </a>
                              )}
                              {report.targetType === 'comment' && report.parentId && (
                                <a
                                  href={routeToPath({
                                    page: 'communityPost',
                                    postId: report.parentId,
                                  })}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onNavigate({
                                      page: 'communityPost',
                                      postId: report.parentId,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                                >
                                  <Eye className="h-3 w-3" />
                                  Thread
                                </a>
                              )}
                              {report.targetType === 'review' && report.parentId && (
                                <a
                                  href={routeToPath({
                                    page: 'game',
                                    slug: report.parentId as GameSlug,
                                  })}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onNavigate({
                                      page: 'game',
                                      slug: report.parentId as GameSlug,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                                >
                                  <Eye className="h-3 w-3" />
                                  Game Page
                                </a>
                              )}
                              {report.status === 'open' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestReportResolution(report, 'under_review')
                                  }
                                  className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
                                >
                                  Reviewing
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  requestReportResolution(
                                    report,
                                    'resolved_hidden',
                                    'hidden'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                              >
                                <EyeOff className="h-3 w-3" />
                                Hide Target
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestReportResolution(
                                    report,
                                    'resolved_removed',
                                    'removed'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-600/20 px-2.5 py-1.5 text-[11px] font-medium text-rose-100 hover:bg-rose-600/30"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove Target
                              </button>
                              {report.status !== 'dismissed' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestReportResolution(report, 'dismissed')
                                  }
                                  className="rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/[0.08]"
                                >
                                  Dismiss
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="py-8 text-center text-xs text-slate-400">
                        No reports match this status filter.
                      </p>
                    ))}

                  {communityTab === 'posts' &&
                    (communityPosts.length > 0 ? (
                      communityPosts.map((post) => (
                        <div
                          key={post.postId}
                          className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={post.status} />
                              <span className="text-[11px] font-medium text-violet-300">
                                {post.category}
                              </span>
                              {post.gameName && (
                                <span className="text-[11px] text-slate-400">
                                  · {post.gameName}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-white">
                              {post.title}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              @{post.authorUsername} · {post.likeCount} likes ·{' '}
                              {post.commentCount} comments ·{' '}
                              {formatShortDate(post.createdAtIso)}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <a
                              href={routeToPath({
                                page: 'communityPost',
                                postId: post.postId,
                              })}
                              onClick={(e) => {
                                e.preventDefault();
                                onNavigate({
                                  page: 'communityPost',
                                  postId: post.postId,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                            >
                              <MessageSquare className="h-3 w-3" />
                              Open
                            </a>
                            {post.status !== 'hidden' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestCommunityPostModeration(post, 'hidden')
                                }
                                className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                              >
                                Hide
                              </button>
                            )}
                            {post.status !== 'removed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestCommunityPostModeration(post, 'removed')
                                }
                                className="rounded-md border border-rose-500/40 bg-rose-600/20 px-2.5 py-1.5 text-[11px] font-medium text-rose-100 hover:bg-rose-600/30"
                              >
                                Remove
                              </button>
                            )}
                            {post.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestCommunityPostModeration(post, 'published')
                                }
                                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                              >
                                Restore
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="py-8 text-center text-xs text-slate-400">
                        No community discussions matched your filter.
                      </p>
                    ))}

                  {communityTab === 'comments' &&
                    (communityComments.length > 0 ? (
                      communityComments.map((comment) => (
                        <div
                          key={`${comment.postId}-${comment.commentId}`}
                          className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={comment.status} />
                              <span className="text-[11px] text-slate-400">
                                @{comment.authorUsername} · Post {comment.postId}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs text-slate-200">
                              {comment.body}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {comment.postId && (
                              <a
                                href={routeToPath({
                                  page: 'communityPost',
                                  postId: comment.postId,
                                })}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onNavigate({
                                    page: 'communityPost',
                                    postId: comment.postId,
                                  });
                                }}
                                className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                              >
                                Thread
                              </a>
                            )}
                            {comment.status !== 'hidden' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestCommentModeration(comment, 'hidden')
                                }
                                className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                              >
                                Hide
                              </button>
                            )}
                            {comment.status !== 'removed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestCommentModeration(comment, 'removed')
                                }
                                className="rounded-md border border-rose-500/40 bg-rose-600/20 px-2.5 py-1.5 text-[11px] font-medium text-rose-100 hover:bg-rose-600/30"
                              >
                                Remove
                              </button>
                            )}
                            {comment.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestCommentModeration(comment, 'published')
                                }
                                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                              >
                                Restore
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="py-8 text-center text-xs text-slate-400">
                        No comments matched your filter.
                      </p>
                    ))}

                  {communityTab === 'reviews' &&
                    (gameReviews.length > 0 ? (
                      gameReviews.map((review) => (
                        <div
                          key={review.reviewId}
                          className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={review.status} />
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {review.rating}/5
                              </span>
                              <span className="text-[11px] font-medium text-violet-300">
                                {review.gameName}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-white">
                              {review.title || '(No headline)'}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-300">
                              {review.body}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              @{review.authorUsername} · {review.helpfulCount} helpful ·{' '}
                              {formatShortDate(review.createdAtIso)}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {review.gameSlug && (
                              <a
                                href={routeToPath({
                                  page: 'game',
                                  slug: review.gameSlug as GameSlug,
                                })}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onNavigate({
                                    page: 'game',
                                    slug: review.gameSlug as GameSlug,
                                  });
                                }}
                                className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                              >
                                Game Page
                              </a>
                            )}
                            {review.status !== 'hidden' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestReviewModeration(review, 'hidden')
                                }
                                className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                              >
                                Hide
                              </button>
                            )}
                            {review.status !== 'removed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestReviewModeration(review, 'removed')
                                }
                                className="rounded-md border border-rose-500/40 bg-rose-600/20 px-2.5 py-1.5 text-[11px] font-medium text-rose-100 hover:bg-rose-600/30"
                              >
                                Remove
                              </button>
                            )}
                            {review.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestReviewModeration(review, 'published')
                                }
                                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                              >
                                Restore
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="py-8 text-center text-xs text-slate-400">
                        No game reviews matched your filter.
                      </p>
                    ))}
                </div>
              )}
            </div>
          )}

          {section === 'bots' && isSuperAdmin && (
            <div className="space-y-4 sm:space-y-6">
              {/* Header & Pause Controls */}
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                      <Bot className="h-4 w-4 text-cyan-400 sm:h-5 sm:w-5" aria-hidden="true" />
                      <h2 className="font-display text-base font-semibold text-white sm:text-lg">
                        Daily Trending Community Bots
                      </h2>
                      <StatusBadge
                        status={
                          botConfig.paused || !botConfig.masterEnabled
                            ? 'paused'
                            : botConfig.lastTopicFetchStatus === 'error'
                              ? 'error'
                              : 'published'
                        }
                      />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400 sm:line-clamp-none">
                      Transparent AI community bots powered by Google Apps Script + free
                      public gaming RSS feeds on Firebase Spark ($0).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePauseAllBots()}
                      disabled={botsSaving || botsLoading}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 sm:min-h-[36px] sm:px-3.5 sm:py-2 ${
                        botDraft.paused
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      }`}
                    >
                      {botDraft.paused ? (
                        <>
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                          Resume All Bots
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-4 w-4" aria-hidden="true" />
                          Pause All Bots
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void loadBotsPanel()}
                      disabled={botsLoading}
                      aria-label="Refresh bot status and logs"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${botsLoading ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {!botConfig.existsInFirestore && !botsLoading && (
                  <div className="mt-3.5 flex items-start gap-2.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-cyan-200 sm:mt-4">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                    <span>
                      Default bot configuration is shown. Click{' '}
                      <strong>Save Bot Settings</strong> below to initialize{' '}
                      <code className="rounded bg-white/10 px-1 py-0.5">
                        community_bot_config/settings
                      </code>{' '}
                      in Firestore before running the Google Apps Script automation.
                    </span>
                  </div>
                )}

                {botsError && (
                  <div className="mt-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4">
                    {botsError}
                  </div>
                )}

                {botConfig.lastErrorMessage && (
                  <div className="mt-3.5 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>
                      Last automation error: {botConfig.lastErrorMessage}
                    </span>
                  </div>
                )}

                {/* Telemetry Grid */}
                <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3 xl:grid-cols-4">
                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:p-3.5">
                    <p className="text-[11px] text-slate-400">Last Topic Fetch</p>
                    <div className="mt-1 flex items-center gap-2 sm:mt-1.5">
                      <StatusBadge status={botConfig.lastTopicFetchStatus} />
                    </div>
                    <p className="mt-1 truncate text-[11px] text-slate-400 sm:mt-1.5 sm:whitespace-normal">
                      {formatDateTime(botConfig.lastTopicFetchAtIso)}
                    </p>
                  </div>

                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:p-3.5">
                    <p className="text-[11px] text-slate-400">Topics Collected Today</p>
                    <p className="tabular-nums mt-1 font-display text-lg font-bold text-white sm:text-xl">
                      {botConfig.topicsCollectedToday}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-400">
                      Run date: {botConfig.lastRunDate || 'Not run yet'}
                    </p>
                  </div>

                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:p-3.5">
                    <p className="text-[11px] text-slate-400">Bot Posts / Replies Today</p>
                    <p className="tabular-nums mt-1 font-display text-lg font-bold text-white sm:text-xl">
                      {botConfig.postsCreatedToday} / {botConfig.repliesCreatedToday}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-400">
                      Daily caps: {botConfig.dailyPostLimit} posts, {botConfig.dailyReplyLimit} replies
                    </p>
                  </div>

                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:p-3.5">
                    <p className="text-[11px] text-slate-400">UrlFetch & Quota Status</p>
                    <p className="tabular-nums mt-1 font-display text-lg font-bold text-white sm:text-xl">
                      {botConfig.urlFetchCallsToday} calls
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-400 uppercase">
                      Quota: {botConfig.lastQuotaStatus}
                    </p>
                  </div>
                </div>

                {/* Global Game Discovery & Trends Telemetry */}
                <div className="mt-3.5 space-y-3 rounded-xl border border-white/[0.08] bg-[#090B10]/80 p-3 sm:mt-5 sm:space-y-4 sm:p-4">
                  <div className="flex flex-col justify-between gap-1.5 border-b border-white/[0.06] pb-2.5 sm:flex-row sm:items-center sm:gap-2 sm:pb-3">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                      <h3 className="font-display text-xs font-semibold text-white sm:text-sm">
                        Global Game Discovery &amp; Trend Intelligence
                      </h3>
                    </div>
                    <span className="tabular-nums text-[11px] text-slate-400">
                      Last successful collection:{' '}
                      {botConfig.discoveryStats.lastSuccessfulCollectionAtIso
                        ? formatDateTime(botConfig.discoveryStats.lastSuccessfulCollectionAtIso)
                        : 'Pending first live discovery run'}
                    </span>
                  </div>

                  {/* Discovery Pipeline Counts */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                    <div className="rounded-lg border border-white/[0.06] bg-[#10141F]/60 px-2.5 py-2 sm:px-3 sm:py-2.5">
                      <p className="text-[11px] text-slate-400">Sources Scanned</p>
                      <p className="tabular-nums mt-0.5 text-xs font-semibold text-white sm:text-sm">
                        {botConfig.discoveryStats.sourcesScanned} feeds
                        {botConfig.discoveryStats.sourcesErrored > 0 ? (
                          <span className="ml-1.5 text-xs font-normal text-amber-300">
                            ({botConfig.discoveryStats.sourcesErrored} errored)
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#10141F]/60 px-2.5 py-2 sm:px-3 sm:py-2.5">
                      <p className="text-[11px] text-slate-400">Headlines Collected</p>
                      <p className="tabular-nums mt-0.5 text-xs font-semibold text-white sm:text-sm">
                        {botConfig.discoveryStats.headlinesCollected}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#10141F]/60 px-2.5 py-2 sm:px-3 sm:py-2.5">
                      <p className="text-[11px] text-slate-400">Accepted / Rejected</p>
                      <p className="tabular-nums mt-0.5 text-xs font-semibold text-white sm:text-sm">
                        <span className="text-emerald-300">
                          {botConfig.discoveryStats.topicsAccepted}
                        </span>
                        <span className="mx-1 text-slate-500">/</span>
                        <span className="text-slate-300">
                          {botConfig.discoveryStats.topicsRejected}
                        </span>
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#10141F]/60 px-2.5 py-2 sm:px-3 sm:py-2.5">
                      <p className="text-[11px] text-slate-400">Games Discovered</p>
                      <p className="tabular-nums mt-0.5 text-xs font-semibold text-cyan-300 sm:text-sm">
                        {botConfig.discoveryStats.gamesDiscoveredCount} outside catalog
                      </p>
                    </div>
                  </div>

                  {/* Discovered Games Index */}
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">
                      Dynamically Discovered Games (Latest Run)
                    </p>
                    {botConfig.discoveryStats.discoveredGames.length > 0 ? (
                      <p className="mt-1 text-xs leading-relaxed text-slate-200">
                        {botConfig.discoveryStats.discoveredGames.join(' · ')}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        No non-catalog games logged yet — runs discover upcoming, indie, and regional releases dynamically from feed headlines.
                      </p>
                    )}
                  </div>

                  {/* Platform & Genre Distribution */}
                  {(Object.keys(botConfig.discoveryStats.platformCounts).length > 0 ||
                    Object.keys(botConfig.discoveryStats.genreCounts).length > 0) && (
                    <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-[11px] font-medium text-slate-400">
                          Platform Breakdown
                        </p>
                        {(() => {
                          const entries = Object.entries(
                            botConfig.discoveryStats.platformCounts
                          ).sort((a, b) => b[1] - a[1]);
                          const maxVal = entries[0]?.[1] || 1;
                          return entries.slice(0, 6).map(([name, count]) => (
                            <div key={name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-200">{name}</span>
                                <span className="tabular-nums text-slate-400">{count}</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                  className="h-full rounded-full bg-cyan-500/80"
                                  style={{
                                    width: `${Math.max(8, Math.round((count / maxVal) * 100))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ));
                        })()}
                      </div>

                      <div className="space-y-2">
                        <p className="text-[11px] font-medium text-slate-400">
                          Genre Breakdown
                        </p>
                        {(() => {
                          const entries = Object.entries(
                            botConfig.discoveryStats.genreCounts
                          ).sort((a, b) => b[1] - a[1]);
                          const maxVal = entries[0]?.[1] || 1;
                          return entries.slice(0, 6).map(([name, count]) => (
                            <div key={name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-200">{name}</span>
                                <span className="tabular-nums text-slate-400">{count}</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                  className="h-full rounded-full bg-violet-500/80"
                                  style={{
                                    width: `${Math.max(8, Math.round((count / maxVal) * 100))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Honest Trending & Corroborated Topics */}
                  {botConfig.discoveryStats.trendingTopics.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-medium text-slate-400">
                        Top Corroborated &amp; Major Gaming Topics
                      </p>
                      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                        {botConfig.discoveryStats.trendingTopics.map((trend, idx) => (
                          <div
                            key={`${trend.title}-${idx}`}
                            className="rounded-lg border border-white/[0.06] bg-[#10141F]/60 px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={
                                  trend.trendLabel === 'corroborated_trend'
                                    ? 'font-semibold text-emerald-300'
                                    : trend.trendLabel === 'official_or_major_event'
                                      ? 'font-semibold text-cyan-300'
                                      : 'text-slate-400'
                                }
                              >
                                {formatBotTrendLabel(trend.trendLabel, trend.sourceCount)}
                              </span>
                              <span className="tabular-nums text-slate-400">
                                {trend.platformTag} · {trend.genreTag}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-medium text-white">
                              {trend.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {trend.gameName ? `${trend.gameName} · ` : ''}
                              {trend.sourceTitle}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Feed Health / Errors */}
                  <div className="border-t border-white/[0.06] pt-2.5 text-[11px]">
                    {botConfig.discoveryStats.feedErrors.length > 0 ? (
                      <p className="text-amber-300">
                        Feed warnings ({botConfig.discoveryStats.feedErrors.length}):{' '}
                        {botConfig.discoveryStats.feedErrors.join(' | ')}
                      </p>
                    ) : (
                      <p className="text-slate-400">
                        Feed health: All scanned public RSS/Atom sources responded cleanly.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Bot Personas & Limits Configuration Form */}
              <form
                onSubmit={handleSaveBotSettings}
                className="space-y-4 rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:space-y-5 sm:p-5"
              >
                <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center sm:gap-3 sm:pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                      <h3 className="font-display text-sm font-semibold text-white sm:text-base">
                        Community Personas & Daily Limits
                      </h3>
                      <span className="tabular-nums text-xs font-medium text-slate-400">
                        {BOT_PERSONA_IDS.filter((id) => botDraft.bots[id]).length} /{' '}
                        {BOT_PERSONA_IDS.length} enabled
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-400 sm:line-clamp-none">
                      Each daily run selects ~3–5 topic-relevant personas with rotation
                      and never creates fake likes, reviews, or player profiles.
                    </p>
                  </div>

                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 self-start rounded-lg border border-white/10 bg-[#090B10] px-3 py-1.5 text-xs font-semibold text-slate-200 sm:self-auto sm:py-2">
                    <input
                      type="checkbox"
                      checked={botDraft.masterEnabled}
                      onChange={(e) =>
                        setBotDraft((prev) => ({
                          ...prev,
                          masterEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-white/20 bg-[#10141F] text-violet-600 focus:ring-violet-500"
                    />
                    <span>Master Automation Enabled</span>
                  </label>
                </div>

                {/* Persona Filter Bar */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-xs">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={personaSearch}
                      onChange={(e) => setPersonaSearch(e.target.value)}
                      placeholder="Filter 15 personas by name or topic..."
                      aria-label="Filter community personas"
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBotDraft((prev) => ({
                          ...prev,
                          bots: createDefaultBotToggles(),
                        }))
                      }
                      className="inline-flex min-h-[34px] items-center rounded-md border border-white/10 bg-[#090B10] px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white sm:min-h-[32px]"
                    >
                      Enable All 15
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2">
                  {BOT_PERSONA_LIST.filter((persona) => {
                    const q = personaSearch.trim().toLowerCase();
                    if (!q) return true;
                    const profileDraft = botDraft.personaProfiles[persona.botId];
                    return `${profileDraft?.displayName ?? persona.displayName} ${persona.username} ${persona.primaryCategory} ${profileDraft?.bio ?? persona.bio} ${persona.specialty}`
                      .toLowerCase()
                      .includes(q);
                  }).map((persona) => {
                    const enabled = botDraft.bots[persona.botId];
                    const profileOverride = botDraft.personaProfiles[persona.botId] ?? {
                      displayName: persona.displayName,
                      bio: persona.bio,
                      avatarUrl: persona.defaultAvatarUrl,
                    };
                    const statsForPersona = personaStats[persona.botId];
                    const isEditing = editingPersonaId === persona.botId;
                    const hasSafeCustomAvatar = Boolean(
                      profileOverride.avatarUrl &&
                        isSafeHttpsUrl(profileOverride.avatarUrl)
                    );

                    return (
                      <div
                        key={persona.botId}
                        className={`rounded-lg border p-3 transition-colors sm:p-3.5 ${
                          enabled
                            ? 'border-white/15 bg-[#090B10]/90'
                            : 'border-white/[0.06] bg-[#090B10]/45 opacity-70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            {hasSafeCustomAvatar ? (
                              <img
                                src={profileOverride.avatarUrl}
                                alt={`${profileOverride.displayName} avatar`}
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 shrink-0 rounded-full border border-white/15 bg-[#10141F] object-cover"
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-display text-xs font-bold text-white"
                                style={{
                                  background: `linear-gradient(135deg, ${persona.accentHex}44, ${persona.accentHex}1A)`,
                                  borderColor: `${persona.accentHex}55`,
                                }}
                              >
                                {persona.avatarInitials}
                              </span>
                            )}

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-semibold text-white">
                                  {profileOverride.displayName || persona.displayName}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  @{persona.username}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                {persona.primaryCategory} · {persona.specialty}
                              </p>
                              <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                                {profileOverride.bio || persona.bio}
                              </p>

                              <div className="tabular-nums mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                                <span>
                                  Posts:{' '}
                                  <strong className="text-slate-200">
                                    {statsForPersona.postsCount}
                                  </strong>
                                </span>
                                <span>
                                  Replies:{' '}
                                  <strong className="text-slate-200">
                                    {statsForPersona.repliesCount}
                                  </strong>
                                </span>
                                <span>
                                  Topics:{' '}
                                  <strong className="text-slate-200">
                                    {statsForPersona.topicsCount}
                                  </strong>
                                </span>
                                <span>
                                  Last active:{' '}
                                  <strong className="text-slate-200">
                                    {statsForPersona.lastActiveIso
                                      ? formatShortDate(statsForPersona.lastActiveIso)
                                      : 'Never'}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-2">
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={(e) =>
                                setBotDraft((prev) => ({
                                  ...prev,
                                  bots: {
                                    ...prev.bots,
                                    [persona.botId]: e.target.checked,
                                  },
                                }))
                              }
                              aria-label={`Enable ${profileOverride.displayName || persona.displayName}`}
                              className="h-4 w-4 rounded border-white/20 bg-[#10141F] text-violet-500 focus:ring-violet-500"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingPersonaId((prev) =>
                                  prev === persona.botId ? null : persona.botId
                                )
                              }
                              className="inline-flex min-h-[34px] items-center gap-1 rounded border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white sm:min-h-[28px]"
                            >
                              <Edit3 className="h-3 w-3" aria-hidden="true" />
                              {isEditing ? 'Done' : 'Edit'}
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-3">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor={`persona-name-${persona.botId}`}
                                  className="block text-[11px] font-medium text-slate-300"
                                >
                                  Display Name (2–40 chars)
                                </label>
                                <input
                                  id={`persona-name-${persona.botId}`}
                                  type="text"
                                  maxLength={40}
                                  value={profileOverride.displayName}
                                  onChange={(e) =>
                                    setBotDraft((prev) => ({
                                      ...prev,
                                      personaProfiles: {
                                        ...prev.personaProfiles,
                                        [persona.botId]: {
                                          ...profileOverride,
                                          displayName: e.target.value,
                                        },
                                      },
                                    }))
                                  }
                                  className="mt-1 h-8 w-full rounded border border-white/10 bg-[#10141F] px-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor={`persona-avatar-${persona.botId}`}
                                  className="block text-[11px] font-medium text-slate-300"
                                >
                                  Avatar URL (optional https://)
                                </label>
                                <input
                                  id={`persona-avatar-${persona.botId}`}
                                  type="url"
                                  maxLength={500}
                                  placeholder="Leave blank for initials avatar"
                                  value={profileOverride.avatarUrl}
                                  onChange={(e) =>
                                    setBotDraft((prev) => ({
                                      ...prev,
                                      personaProfiles: {
                                        ...prev.personaProfiles,
                                        [persona.botId]: {
                                          ...profileOverride,
                                          avatarUrl: e.target.value,
                                        },
                                      },
                                    }))
                                  }
                                  className="mt-1 h-8 w-full rounded border border-white/10 bg-[#10141F] px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between">
                                <label
                                  htmlFor={`persona-bio-${persona.botId}`}
                                  className="block text-[11px] font-medium text-slate-300"
                                >
                                  Bio (max 240 chars)
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const def = BOT_PERSONAS[persona.botId];
                                    setBotDraft((prev) => ({
                                      ...prev,
                                      personaProfiles: {
                                        ...prev.personaProfiles,
                                        [persona.botId]: {
                                          displayName: def.displayName,
                                          bio: def.bio,
                                          avatarUrl: def.defaultAvatarUrl,
                                        },
                                      },
                                    }));
                                  }}
                                  className="text-[11px] text-slate-400 hover:text-violet-300"
                                >
                                  Reset default
                                </button>
                              </div>
                              <textarea
                                id={`persona-bio-${persona.botId}`}
                                rows={2}
                                maxLength={240}
                                value={profileOverride.bio}
                                onChange={(e) =>
                                  setBotDraft((prev) => ({
                                    ...prev,
                                    personaProfiles: {
                                      ...prev.personaProfiles,
                                      [persona.botId]: {
                                        ...profileOverride,
                                        bio: e.target.value,
                                      },
                                    },
                                  }))
                                }
                                className="mt-1 w-full rounded border border-white/10 bg-[#10141F] px-2.5 py-1.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                  <div>
                    <label
                      htmlFor="bot-daily-post-limit"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Daily Post Limit (1–12)
                    </label>
                    <input
                      id="bot-daily-post-limit"
                      type="number"
                      min={1}
                      max={12}
                      value={botDraft.dailyPostLimit}
                      onChange={(e) =>
                        setBotDraft((prev) => ({
                          ...prev,
                          dailyPostLimit: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums mt-1.5 h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-white focus:border-violet-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bot-daily-reply-limit"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Daily Reply Limit (0–12)
                    </label>
                    <input
                      id="bot-daily-reply-limit"
                      type="number"
                      min={0}
                      max={12}
                      value={botDraft.dailyReplyLimit}
                      onChange={(e) =>
                        setBotDraft((prev) => ({
                          ...prev,
                          dailyReplyLimit: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="tabular-nums mt-1.5 h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-white focus:border-violet-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bot-max-replies-thread"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Max Bot Replies / Thread (1–3)
                    </label>
                    <input
                      id="bot-max-replies-thread"
                      type="number"
                      min={1}
                      max={3}
                      value={botDraft.maxBotRepliesPerThread}
                      onChange={(e) =>
                        setBotDraft((prev) => ({
                          ...prev,
                          maxBotRepliesPerThread: Math.min(
                            3,
                            Math.max(1, Number(e.target.value) || 1)
                          ),
                        }))
                      }
                      className="tabular-nums mt-1.5 h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-white focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 border-t border-white/[0.08] pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:pt-4">
                  <p className="text-[11px] text-slate-400">
                    Changes take effect on the next scheduled or manual Apps Script run
                    and are recorded in the admin audit log.
                  </p>
                  <button
                    type="submit"
                    disabled={botsSaving}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
                  >
                    {botsSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Save Bot Settings
                  </button>
                </div>
              </form>

              {/* Logs & Bot Post Inspection */}
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <div className="-mx-3.5 flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-1 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pb-0">
                  {(
                    [
                      { id: 'posts', label: `Bot Posts (${botPosts.length})` },
                      { id: 'topics', label: `Collected Topics (${botTopics.length})` },
                      { id: 'activity', label: `Activity Log (${botActivity.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBotsTab(tab.id)}
                      className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-3.5 ${
                        botsTab === tab.id
                          ? 'bg-violet-600 text-white'
                          : 'border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {botsLoading ? (
                  <div className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="h-16 animate-pulse rounded-lg bg-white/[0.04]"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                    {botsTab === 'posts' &&
                      (botPosts.length > 0 ? (
                        botPosts.map((post) => (
                          <div
                            key={post.postId}
                            className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={post.status} />
                                <span className="text-xs font-semibold text-slate-200">
                                  {post.authorDisplayName}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  @{post.authorUsername}
                                </span>
                                <span className="text-[11px] font-medium text-violet-300">
                                  · {post.category}
                                </span>
                                {post.gameName && (
                                  <span className="text-[11px] text-slate-400">
                                    · {post.gameName}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 truncate text-xs font-semibold text-white">
                                {post.title}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {post.isEvergreenFallback || !post.sourceUrl
                                  ? 'General Discussion prompt'
                                  : `Source: ${post.sourceTitle || 'Public RSS feed'}`}{' '}
                                · {post.commentCount} comments ({post.botReplyCount} bot
                                replies) · {formatShortDate(post.createdAtIso)}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <a
                                href={routeToPath({
                                  page: 'communityPost',
                                  postId: post.postId,
                                })}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onNavigate({
                                    page: 'communityPost',
                                    postId: post.postId,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                              >
                                <MessageSquare className="h-3 w-3" />
                                Open
                              </a>
                              {post.status !== 'hidden' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestCommunityPostModeration(post, 'hidden')
                                  }
                                  className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                                >
                                  Hide
                                </button>
                              )}
                              {post.status !== 'removed' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestCommunityPostModeration(post, 'removed')
                                  }
                                  className="rounded-md border border-rose-500/40 bg-rose-600/20 px-2.5 py-1.5 text-[11px] font-medium text-rose-100 hover:bg-rose-600/30"
                                >
                                  Remove
                                </button>
                              )}
                              {post.status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestCommunityPostModeration(post, 'published')
                                  }
                                  className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                                >
                                  Restore
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="py-8 text-center text-xs text-slate-400">
                          No bot-created discussions recorded yet.
                        </p>
                      ))}

                    {botsTab === 'topics' &&
                      (botTopics.length > 0 ? (
                        botTopics.map((topic) => (
                          <div
                            key={topic.topicId}
                            className="flex flex-col justify-between gap-2.5 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={topic.status} />
                                <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold uppercase text-cyan-200">
                                  {topic.botId}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {topic.isEvergreen
                                    ? 'Evergreen Prompt'
                                    : topic.sourceTitle || 'RSS Topic'}
                                </span>
                                {topic.gameName && (
                                  <span className="text-[11px] text-violet-300">
                                    · {topic.gameName}
                                  </span>
                                )}
                                {topic.platformTag && (
                                  <span className="text-[11px] text-slate-400">
                                    · {topic.platformTag}
                                  </span>
                                )}
                                {topic.genreTag && (
                                  <span className="text-[11px] text-slate-400">
                                    · {topic.genreTag}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs font-semibold text-white">
                                {topic.title}
                              </p>
                              <p className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                                Collected {formatDateTime(topic.retrievedAtIso)}
                                {topic.publishedAtIso
                                  ? ` · Source published ${formatShortDate(topic.publishedAtIso)}`
                                  : ''}
                                {topic.trendLabel
                                  ? ` · ${formatBotTrendLabel(topic.trendLabel, topic.corroborationCount)}`
                                  : ''}
                                {typeof topic.qualityScore === 'number' && topic.qualityScore > 0
                                  ? ` · Score ${topic.qualityScore}`
                                  : ''}
                                {topic.rejectionReason
                                  ? ` · Filtered (${topic.rejectionReason.replace(/_/g, ' ')})`
                                  : ''}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {topic.sourceUrl && isSafeHttpsUrl(topic.sourceUrl) && (
                                <a
                                  href={topic.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 hover:bg-white/[0.08]"
                                >
                                  Source
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {topic.usedPostId && (
                                <a
                                  href={routeToPath({
                                    page: 'communityPost',
                                    postId: topic.usedPostId,
                                  })}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onNavigate({
                                      page: 'communityPost',
                                      postId: topic.usedPostId,
                                    });
                                  }}
                                  className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                                >
                                  View Post
                                </a>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="py-8 text-center text-xs text-slate-400">
                          No daily topics collected yet.
                        </p>
                      ))}

                    {botsTab === 'activity' &&
                      (botActivity.length > 0 ? (
                        botActivity.map((item) => (
                          <div
                            key={item.activityId}
                            className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 sm:p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={item.status} />
                                <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-200">
                                  {item.actionType.replace(/_/g, ' ')}
                                </span>
                                <span className="text-[11px] font-medium text-cyan-300">
                                  {item.botId}
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400">
                                {formatDateTime(item.createdAtIso)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-slate-200">
                              {item.summary}
                            </p>
                            {(item.urlFetchCalls > 0 || item.errorMessage) && (
                              <p className="mt-1 text-[11px] text-slate-400">
                                {item.urlFetchCalls > 0
                                  ? `UrlFetch calls: ${item.urlFetchCalls}`
                                  : ''}
                                {item.errorMessage
                                  ? ` · Error: ${item.errorMessage}`
                                  : ''}
                              </p>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="py-8 text-center text-xs text-slate-400">
                          No bot automation activity logs recorded yet.
                        </p>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'affiliates' && isSuperAdmin && (
            <div className="space-y-4 sm:space-y-6">
              <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
                <div className="flex flex-col justify-between gap-2.5 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center sm:gap-4 sm:pb-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-white sm:text-lg">
                      Gear Products
                    </h2>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-400 sm:mt-1 sm:line-clamp-none">
                      Create, edit, publish, unpublish, or remove partner deals shown on{' '}
                      <a
                        href={routeToPath({ page: 'affiliateProducts' })}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate({ page: 'affiliateProducts' });
                        }}
                        className="font-semibold text-violet-300 hover:text-violet-200 hover:underline"
                      >
                        Gaming Gear
                      </a>
                      . Exact HTTPS URLs are saved verbatim.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => void loadAffiliateProducts()}
                      disabled={affiliatesLoading}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[36px] sm:flex-none sm:py-2"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${affiliatesLoading ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={openAddAffiliateModal}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 sm:min-h-[36px] sm:flex-none sm:px-4 sm:py-2"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Product
                    </button>
                  </div>
                </div>

                {/* Summary Metrics */}
                <div className="mt-3 grid grid-cols-3 gap-2 sm:mt-4 sm:gap-3">
                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-2.5 sm:p-3.5">
                    <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">
                      <span className="sm:hidden">Total</span>
                      <span className="hidden sm:inline">Total Catalog Items</span>
                    </p>
                    <p className="tabular-nums mt-0.5 font-display text-lg font-bold text-white sm:mt-1 sm:text-xl">
                      {affiliatesLoading ? '—' : affiliateProducts.length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-2.5 sm:p-3.5">
                    <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">
                      <span className="sm:hidden">Published</span>
                      <span className="hidden sm:inline">Published (Live)</span>
                    </p>
                    <p className="tabular-nums mt-0.5 font-display text-lg font-bold text-emerald-300 sm:mt-1 sm:text-xl">
                      {affiliatesLoading
                        ? '—'
                        : affiliateProducts.filter((p) => p.status === 'published').length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-2.5 sm:p-3.5">
                    <p className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">
                      <span className="sm:hidden">Drafts</span>
                      <span className="hidden sm:inline">Unpublished Drafts</span>
                    </p>
                    <p className="tabular-nums mt-0.5 font-display text-lg font-bold text-amber-300 sm:mt-1 sm:text-xl">
                      {affiliatesLoading
                        ? '—'
                        : affiliateProducts.filter((p) => p.status === 'unpublished')
                            .length}
                    </p>
                  </div>
                </div>

                {/* Search & Filters */}
                <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3 md:grid-cols-12">
                  <div className="relative col-span-2 md:col-span-5">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={affiliateSearch}
                      onChange={(e) => setAffiliateSearch(e.target.value)}
                      placeholder="Search title, retailer, category, or tags..."
                      aria-label="Search gear products"
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <select
                      aria-label="Filter by publish status"
                      value={affiliateStatusFilter}
                      onChange={(e) =>
                        setAffiliateStatusFilter(
                          e.target.value as 'all' | AffiliateProductStatus
                        )
                      }
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                    >
                      <option value="all">All Statuses</option>
                      <option value="published">Published</option>
                      <option value="unpublished">Unpublished</option>
                    </select>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <select
                      aria-label="Filter by retailer network"
                      value={affiliateNetworkFilter}
                      onChange={(e) =>
                        setAffiliateNetworkFilter(
                          e.target.value as 'all' | AffiliateNetwork
                        )
                      }
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                    >
                      <option value="all">All Networks</option>
                      {AFFILIATE_NETWORKS.map((net) => (
                        <option key={net} value={net}>
                          {net}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-3">
                    <select
                      aria-label="Filter by product category"
                      value={affiliateCategoryFilter}
                      onChange={(e) => setAffiliateCategoryFilter(e.target.value)}
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                    >
                      <option value="all">All Categories</option>
                      {affiliateCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {affiliatesError && (
                  <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4">
                    {affiliatesError}
                  </div>
                )}

                {affiliatesLoading ? (
                  <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-24 animate-pulse rounded-lg border border-white/[0.06] bg-white/[0.04]"
                      />
                    ))}
                  </div>
                ) : filteredAffiliateProducts.length > 0 ? (
                  <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                    {filteredAffiliateProducts.map((product) => {
                      const priceText = formatAffiliatePrice(
                        product.price,
                        product.currency
                      );
                      const originalText = formatAffiliatePrice(
                        product.originalPrice,
                        product.currency
                      );
                      const isToggling = affiliateTogglingId === product.productId;
                      const safeImg = isSafeExternalHttpsUrl(product.imageUrl)
                        ? product.imageUrl
                        : '';
                      const safeLink = isSafeExternalHttpsUrl(product.affiliateUrl)
                        ? product.affiliateUrl
                        : '';

                      return (
                        <div
                          key={product.productId}
                          className="flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4"
                        >
                          <div className="flex min-w-0 items-start gap-3 sm:gap-3.5">
                            <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/10 bg-[#10141F] sm:h-16 sm:w-20">
                              {safeImg ? (
                                <img
                                  src={safeImg}
                                  alt={product.title}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Package
                                  className="h-5 w-5 text-slate-600"
                                  aria-hidden="true"
                                />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    product.status === 'published'
                                      ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                      : 'border border-amber-500/30 bg-amber-500/15 text-amber-200'
                                  }`}
                                >
                                  {product.status}
                                </span>
                                <span className="text-[11px] font-medium text-slate-300">
                                  {product.network} · {product.category}
                                  {product.targetRegion
                                    ? ` · ${product.targetRegion}`
                                    : ''}
                                </span>
                              </div>

                              <p className="mt-1 truncate text-sm font-semibold text-white">
                                {product.title}
                              </p>

                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                                {priceText && (
                                  <span className="tabular-nums font-semibold text-slate-200">
                                    {priceText}
                                    {originalText ? (
                                      <span className="ml-1.5 font-normal text-slate-500 line-through">
                                        {originalText}
                                      </span>
                                    ) : null}
                                  </span>
                                )}
                                <span>
                                  Updated {formatDateTime(product.updatedAtIso)}
                                </span>
                                {safeLink && (
                                  <a
                                    href={safeLink}
                                    target="_blank"
                                    rel="sponsored noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-violet-300 hover:text-violet-200"
                                  >
                                    Test URL
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditAffiliateModal(product)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] sm:min-h-[32px]"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => void handleToggleAffiliateStatus(product)}
                              className={`inline-flex min-h-[38px] items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-50 sm:min-h-[32px] ${
                                product.status === 'published'
                                  ? 'border border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                                  : 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                              }`}
                            >
                              {isToggling ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : product.status === 'published' ? (
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {product.status === 'published' ? 'Unpublish' : 'Publish'}
                            </button>

                            <button
                              type="button"
                              onClick={() => requestDeleteAffiliateProduct(product)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 sm:min-h-[32px]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-5 rounded-lg border border-white/[0.06] bg-[#090B10]/60 py-10 text-center">
                    <ShoppingBag
                      className="mx-auto h-8 w-8 text-slate-600"
                      aria-hidden="true"
                    />
                    <p className="mt-2.5 text-sm font-semibold text-white">
                      {affiliateProducts.length === 0
                        ? 'No Gear Products Added Yet'
                        : 'No Products Match Current Filters'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {affiliateProducts.length === 0
                        ? 'Click "Add Product" above to publish your first partner deal.'
                        : 'Adjust search keywords or clear filters to see all products.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {affiliateFormOpen && (
        <AffiliateProductForm
          initialProduct={editingAffiliateProduct}
          saving={affiliateFormSaving}
          errorMessage={affiliateFormError}
          onCancel={() => {
            if (affiliateFormSaving) return;
            setAffiliateFormOpen(false);
            setEditingAffiliateProduct(null);
            setAffiliateFormError(null);
          }}
          onSubmit={handleAffiliateFormSubmit}
        />
      )}

      {/* User Details Modal */}
      {selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="User Profile Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-4 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3 sm:pb-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-white sm:text-lg">
                  {selectedUser.displayName || selectedUser.username || 'User Account'}
                </h3>
                <p className="break-all text-xs text-violet-300">
                  {selectedUser.username ? `@${selectedUser.username}` : selectedUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close details"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-3.5 grid grid-cols-1 gap-2.5 text-xs sm:mt-4 sm:grid-cols-2 sm:gap-3">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-0.5 break-all text-slate-200">{selectedUser.email || '—'}</dd>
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
                <dd className="mt-0.5 break-all font-mono text-[11px] text-slate-300">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-4 shadow-2xl sm:p-6">
            <h3 className="font-display text-base font-bold text-white sm:text-lg">
              {confirmState.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:mt-2">
              {confirmState.description}
            </p>
            {confirmState.reasonLabel && (
              <div className="mt-3.5 sm:mt-4">
                <label
                  htmlFor="admin-moderation-reason"
                  className="block text-xs font-semibold text-slate-200"
                >
                  {confirmState.reasonLabel}
                </label>
                <input
                  id="admin-moderation-reason"
                  type="text"
                  maxLength={300}
                  value={confirmReason}
                  onChange={(e) => setConfirmReason(e.target.value)}
                  placeholder={confirmState.reasonPlaceholder ?? 'Reason...'}
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:h-9"
                />
              </div>
            )}
            <div className="mt-4 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => {
                  setConfirmState(null);
                  setConfirmReason('');
                }}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void handleConfirmExecute()}
                className={`inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 sm:min-h-[38px] sm:w-auto ${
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
