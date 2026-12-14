import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CornerDownRight,
  Edit3,
  ExternalLink,
  Flame,
  Flag,
  Gamepad2,
  Heart,
  Info,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { ReportTargetPayload } from '../components/ReportContentModal';

const ReportContentModal = lazy(() =>
  import('../components/ReportContentModal').then((mod) => ({
    default: mod.ReportContentModal,
  }))
);
import { Breadcrumbs } from '../components/Breadcrumbs';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement } from '../contexts/EngagementContext';
import {
  COMMENT_BODY_MAX_LENGTH,
  COMMUNITY_CATEGORIES,
  createPostComment,
  createCommunityPost,
  deletePostComment,
  deleteCommunityPost,
  fetchCommunityPostById,
  fetchCommunityPostsPage,
  fetchPostCommentsPage,
  fetchUserCommentReactions,
  fetchUserPostReactions,
  isSafeHttpsUrl,
  mapCommunityServiceError,
  POST_BODY_MAX_LENGTH,
  POST_TITLE_MAX_LENGTH,
  resolveBotPersonaInfo,
  toggleCommentLike,
  togglePostLike,
  updatePostComment,
  updateCommunityPost,
} from '../services/communityService';
import { discoveryService } from '../services/youtubeService';
import type {
  BotPersonaInfo,
  CommunityCategory,
  CommunityCommentItem,
  CommunityPostItem,
  CommunitySortOption,
  PageRoute,
} from '../types';
import { formatPublicDate, formatRelativeTimestamp } from '../utils/format';
import { routeToPath } from '../utils/routes';

type ContributorFilter = 'all' | 'humans' | 'bots';

interface CommunityHubPageProps {
  onNavigate: (route: PageRoute) => void;
}

interface CommunityPostDetailPageProps {
  postId: string;
  onNavigate: (route: PageRoute) => void;
}

interface PostFormState {
  mode: 'create' | 'edit';
  postId?: string;
  title: string;
  body: string;
  category: CommunityCategory;
  gameSlug: string;
}

function AuthorAvatar({
  avatarUrl,
  displayName,
  size = 'md',
  accentHex,
  initialsOverride,
}: {
  avatarUrl?: string;
  displayName: string;
  size?: 'sm' | 'md' | 'lg';
  accentHex?: string;
  initialsOverride?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const initials =
    initialsOverride ||
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') ||
    'SW';
  const dim =
    size === 'lg'
      ? 'h-12 w-12 text-sm'
      : size === 'sm'
        ? 'h-7 w-7 text-[11px]'
        : 'h-9 w-9 text-xs';

  const pixelDim = size === 'lg' ? 48 : size === 'sm' ? 28 : 36;

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={`${displayName} avatar`}
        width={pixelDim}
        height={pixelDim}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dim} shrink-0 rounded-full border border-white/15 bg-[#090B10] object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dim} flex shrink-0 items-center justify-center rounded-full border font-display font-bold text-white ${
        accentHex
          ? 'border-white/15'
          : 'border-violet-500/30 bg-gradient-to-br from-violet-600/30 to-blue-600/30'
      }`}
      style={
        accentHex
          ? {
              background: `linear-gradient(135deg, ${accentHex}44, ${accentHex}1F)`,
              borderColor: `${accentHex}55`,
            }
          : undefined
      }
    >
      {initials}
    </span>
  );
}

function formatPostTimestamp(iso: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return formatRelativeTimestamp(date) || formatPublicDate(date);
}

interface PersonaProfileTarget {
  persona: BotPersonaInfo;
  displayName: string;
  avatarUrl: string;
}

function PersonaProfileModal({
  target,
  onClose,
  onFilterDiscussions,
}: {
  target: PersonaProfileTarget | null;
  onClose: () => void;
  onFilterDiscussions: (persona: BotPersonaInfo, displayName: string) => void;
}) {
  if (!target) return null;
  const { persona, displayName, avatarUrl } = target;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="persona-profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <AuthorAvatar
              avatarUrl={avatarUrl || persona.defaultAvatarUrl}
              displayName={displayName}
              accentHex={persona.accentHex}
              initialsOverride={persona.avatarInitials}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="persona-profile-title"
                  className="truncate font-display text-lg font-bold text-white"
                >
                  {displayName}
                </h2>
                <span className="inline-flex items-center rounded border border-cyan-500/30 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                  AI Bot
                </span>
              </div>
              <p className="truncate text-xs text-slate-400">
                @{persona.username} · {persona.primaryCategory}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close community account details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <p className="leading-relaxed text-slate-200">{persona.bio}</p>

          <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-300">
              Topic Focus & Discussion Style
            </p>
            <p className="text-slate-400">{persona.discussionStyle}</p>
            <p className="text-[11px] text-slate-400">
              <span className="text-slate-300">Topics:</span>{' '}
              {persona.interests.join(' · ')}
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-[11px] text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              AI Bot community account on StreamWorld. Shares curated gaming news
              and discussion prompts; does not represent an individual verified player.
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2.5 border-t border-white/[0.08] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onFilterDiscussions(persona, displayName);
              onClose();
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px] sm:w-auto"
          >
            View Discussions
          </button>
        </div>
      </div>
    </div>
  );
}

function BotTopicAttribution({
  post,
  compact = false,
}: {
  post: CommunityPostItem;
  compact?: boolean;
}) {
  if (!post.isBot) return null;

  const persona = resolveBotPersonaInfo(post.botId, post.authorUid);
  const hasSafeSource = Boolean(post.sourceUrl && isSafeHttpsUrl(post.sourceUrl));
  const publishedDate = post.sourcePublishedAtIso
    ? new Date(post.sourcePublishedAtIso)
    : null;
  const formattedSourceDate =
    publishedDate && !Number.isNaN(publishedDate.getTime())
      ? formatPublicDate(publishedDate)
      : '';

  return (
    <div
      className={`rounded-lg border border-white/[0.08] bg-[#090B10]/80 px-3 py-2 text-[11px] text-slate-300 ${
        compact ? 'mt-3' : 'mt-5'
      }`}
    >
      {post.isEvergreenFallback || !hasSafeSource ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-slate-200">
            Community discussion prompt · Not breaking news
          </span>
          {persona && <span className="text-slate-400">{persona.specialty}</span>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="font-semibold text-slate-200">Source: </span>
            <span className="text-slate-300">
              {post.sourceTitle || 'Public gaming RSS feed'}
            </span>
            {formattedSourceDate && (
              <span className="text-slate-400"> · Published {formattedSourceDate}</span>
            )}
          </div>
          <a
            href={post.sourceUrl}
            target="_blank"
            rel="ugc nofollow noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-violet-300 hover:text-violet-200 hover:underline"
          >
            <span>Read article</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
}

interface DeleteConfirmState {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}

function readCommunityFiltersFromSearch(): {
  category: CommunityCategory | 'all';
  gameSlug: string;
  authorUid: string;
  authorName: string;
} {
  if (typeof window === 'undefined') {
    return { category: 'all', gameSlug: 'all', authorUid: '', authorName: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawCategory = params.get('category') ?? 'all';
  const validCategory = COMMUNITY_CATEGORIES.includes(rawCategory as CommunityCategory)
    ? (rawCategory as CommunityCategory)
    : 'all';
  const rawGame = params.get('game') ?? 'all';
  const validGame =
    rawGame !== 'all' && discoveryService.getGameBySlug(rawGame) ? rawGame : 'all';

  return {
    category: validCategory,
    gameSlug: validGame,
    authorUid: (params.get('author') ?? '').trim(),
    authorName: (params.get('authorName') ?? '').trim(),
  };
}

export function CommunityHubPage({ onNavigate }: CommunityHubPageProps) {
  const { user, profile } = useAuth();
  const { requireAuthPrompt } = useEngagement();
  const games = useMemo(() => discoveryService.getAllGames(), []);

  const initialQuery = useMemo(() => readCommunityFiltersFromSearch(), []);
  const [sort, setSort] = useState<CommunitySortOption>('latest');
  const [category, setCategory] = useState<CommunityCategory | 'all'>(
    initialQuery.category
  );
  const [gameSlug, setGameSlug] = useState<string>(initialQuery.gameSlug);
  const [authorUid, setAuthorUid] = useState<string>(initialQuery.authorUid);
  const [authorName, setAuthorName] = useState<string>(initialQuery.authorName);
  const [contributorFilter, setContributorFilter] =
    useState<ContributorFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [posts, setPosts] = useState<CommunityPostItem[]>([]);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [postForm, setPostForm] = useState<PostFormState | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTargetPayload | null>(null);
  const [personaProfileTarget, setPersonaProfileTarget] =
    useState<PersonaProfileTarget | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const mobileFilterCount =
    (contributorFilter !== 'all' ? 1 : 0) + (gameSlug !== 'all' ? 1 : 0);

  const syncUrlParams = useCallback(
    (next: {
      category?: CommunityCategory | 'all';
      gameSlug?: string;
      authorUid?: string;
      authorName?: string;
    }) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams();
      if (next.category && next.category !== 'all') {
        params.set('category', next.category);
      }
      if (next.gameSlug && next.gameSlug !== 'all') {
        params.set('game', next.gameSlug);
      }
      if (next.authorUid) {
        params.set('author', next.authorUid);
        if (next.authorName) params.set('authorName', next.authorName);
      }
      const qs = params.toString();
      const target = qs ? `/community?${qs}` : '/community';
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== target) {
        window.history.replaceState(null, '', target);
      }
    },
    []
  );

  const loadPosts = useCallback(
    async (append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const res = await fetchCommunityPostsPage({
          sort,
          category,
          gameSlug,
          authorUid: authorUid || undefined,
          cursor: append ? cursor : null,
          pageSize: 12,
        });

        const nextItems = append ? [...posts, ...res.items] : res.items;
        setPosts(nextItems);
        setCursor(res.lastDoc);
        setHasMore(res.hasMore);

        if (user?.uid && res.items.length > 0) {
          const reacted = await fetchUserPostReactions(
            user.uid,
            res.items.map((p) => p.postId)
          );
          setLikedPostIds((prev) => {
            const merged = append ? new Set(prev) : new Set<string>();
            reacted.forEach((id) => merged.add(id));
            return merged;
          });
        } else if (!append) {
          setLikedPostIds(new Set());
        }
      } catch (err) {
        setError(mapCommunityServiceError(err));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [authorUid, category, cursor, gameSlug, posts, sort, user?.uid]
  );

  useEffect(() => {
    void loadPosts(false);
    // Intentionally reset pagination when filter/sort/user changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, category, gameSlug, authorUid, user?.uid]);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (contributorFilter === 'humans' && post.isBot) {
        return false;
      }
      if (contributorFilter === 'bots' && !post.isBot) {
        return false;
      }
      // When gameSlug + category are both selected, Firestore filters gameSlug; enforce category here too
      if (category !== 'all' && post.category !== category) {
        return false;
      }
      if (gameSlug !== 'all' && post.gameSlug !== gameSlug) {
        return false;
      }
      if (!q) return true;
      return `${post.title} ${post.body} ${post.authorDisplayName} ${post.authorUsername} ${post.gameName} ${post.category} ${post.sourceTitle}`
        .toLowerCase()
        .includes(q);
    });
  }, [category, contributorFilter, gameSlug, posts, searchQuery]);

  const handleOpenCreateModal = () => {
    if (!user) {
      requireAuthPrompt('create a community discussion');
      return;
    }
    setFormError(null);
    setPostForm({
      mode: 'create',
      title: '',
      body: '',
      category: category === 'all' ? 'General Gaming' : category,
      gameSlug: gameSlug === 'all' ? '' : gameSlug,
    });
  };

  const handleOpenEditModal = (post: CommunityPostItem) => {
    setFormError(null);
    setPostForm({
      mode: 'edit',
      postId: post.postId,
      title: post.title,
      body: post.body,
      category: post.category,
      gameSlug: post.gameSlug,
    });
  };

  const handleSubmitPostForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !postForm) return;

    setFormSubmitting(true);
    setFormError(null);

    const matchedGame = postForm.gameSlug
      ? discoveryService.getGameBySlug(postForm.gameSlug)
      : undefined;

    try {
      if (postForm.mode === 'create') {
        const created = await createCommunityPost({
          user,
          profile,
          title: postForm.title,
          body: postForm.body,
          category: postForm.category,
          gameSlug: matchedGame?.slug ?? '',
          gameName: matchedGame?.name ?? '',
        });
        setPosts((prev) => [created, ...prev]);
        setNotice('Discussion published to the Community Hub.');
      } else if (postForm.postId) {
        const updated = await updateCommunityPost({
          postId: postForm.postId,
          authorUid: user.uid,
          title: postForm.title,
          body: postForm.body,
          category: postForm.category,
          gameSlug: matchedGame?.slug ?? '',
          gameName: matchedGame?.name ?? '',
        });
        setPosts((prev) =>
          prev.map((p) =>
            p.postId === postForm.postId
              ? {
                  ...p,
                  ...updated,
                }
              : p
          )
        );
        setNotice('Discussion updated.');
      }
      setPostForm(null);
    } catch (err) {
      setFormError(mapCommunityServiceError(err));
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleLike = async (post: CommunityPostItem) => {
    if (!user) {
      requireAuthPrompt('like community discussions');
      return;
    }

    const wasLiked = likedPostIds.has(post.postId);
    const delta = wasLiked ? -1 : 1;

    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(post.postId);
      else next.add(post.postId);
      return next;
    });
    setPosts((prev) =>
      prev.map((item) =>
        item.postId === post.postId
          ? {
              ...item,
              likeCount: Math.max(0, item.likeCount + delta),
              engagementScore: Math.max(0, item.engagementScore + delta),
            }
          : item
      )
    );

    try {
      const result = await togglePostLike({ postId: post.postId, uid: user.uid });
      setPosts((prev) =>
        prev.map((item) =>
          item.postId === post.postId
            ? {
                ...item,
                likeCount: result.likeCount,
                engagementScore: result.engagementScore,
              }
            : item
        )
      );
    } catch (err) {
      setLikedPostIds((prev) => {
        const rollback = new Set(prev);
        if (wasLiked) rollback.add(post.postId);
        else rollback.delete(post.postId);
        return rollback;
      });
      setPosts((prev) =>
        prev.map((item) =>
          item.postId === post.postId
            ? {
                ...item,
                likeCount: post.likeCount,
                engagementScore: post.engagementScore,
              }
            : item
        )
      );
      setError(mapCommunityServiceError(err));
    }
  };

  const handleRequestDeletePost = (post: CommunityPostItem) => {
    setDeleteConfirm({
      title: 'Delete discussion?',
      description: `Permanently delete "${post.title}"? This action cannot be undone.`,
      onConfirm: async () => {
        await deleteCommunityPost(post.postId);
        setPosts((prev) => prev.filter((item) => item.postId !== post.postId));
        setNotice('Discussion deleted.');
      },
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <div className="space-y-1.5 sm:space-y-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Community', path: '/community' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <div className="flex items-center justify-between gap-2.5 sm:items-end sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <MessageSquare className="h-4 w-4 shrink-0 text-violet-400 sm:h-5 sm:w-5" aria-hidden="true" />
              <h1 className="sw-page-title">
                Community Hub
              </h1>
            </div>
            <p className="hidden sm:mt-2 sm:block sm:max-w-2xl sm:text-sm sm:text-slate-400">
              Discuss favorite games, share strategies, find teammates, and follow player
              conversations across StreamWorld.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => void loadPosts(false)}
              disabled={loading}
              aria-label="Refresh discussions"
              className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#10141F] text-xs font-semibold text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white disabled:opacity-50 sm:h-10 sm:w-auto sm:px-3.5"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95 sm:h-10 sm:gap-2 sm:px-4"
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">New Post</span>
              <span className="hidden sm:inline">Create Discussion</span>
            </button>
          </div>
        </div>
        <p className="sw-page-subtitle sm:hidden">
          Discuss favorite games, share strategies, and follow player conversations.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:space-y-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          {/* Search & Mobile Filter Toggle (top on mobile, right on desktop) */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5 lg:order-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search discussions..."
                  aria-label="Search community discussions"
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:pl-9 sm:text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:hidden ${
                  mobileFiltersOpen || mobileFilterCount > 0
                    ? 'border-violet-500/50 bg-violet-600/15 text-violet-200'
                    : 'border-white/10 bg-[#090B10] text-slate-300'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Filters</span>
                {mobileFilterCount > 0 && (
                  <span className="tabular-nums rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {mobileFilterCount}
                  </span>
                )}
              </button>
            </div>

            <select
              value={gameSlug}
              onChange={(e) => {
                const nextSlug = e.target.value;
                setGameSlug(nextSlug);
                syncUrlParams({ category, gameSlug: nextSlug, authorUid, authorName });
              }}
              aria-label="Filter discussions by game"
              className={`${mobileFiltersOpen ? 'block' : 'hidden sm:block'} h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:w-auto`}
            >
              <option value="all">All 40 Games</option>
              {games.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort & Contributor Tabs */}
          <div className="flex flex-wrap items-center gap-2 lg:order-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label="Sort discussions">
              <button
                type="button"
                onClick={() => setSort('latest')}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-[36px] sm:px-3.5 sm:py-2 sm:text-xs ${
                  sort === 'latest'
                    ? 'bg-violet-600 text-white'
                    : 'border border-white/10 bg-[#090B10] text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Latest</span>
                <span className="hidden sm:inline">Latest Discussions</span>
              </button>
              <button
                type="button"
                onClick={() => setSort('trending')}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-[36px] sm:px-3.5 sm:py-2 sm:text-xs ${
                  sort === 'trending'
                    ? 'bg-violet-600 text-white'
                    : 'border border-white/10 bg-[#090B10] text-slate-300 hover:text-white'
                }`}
              >
                <Flame className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                Trending
              </button>
            </div>

            <div
              className={`${mobileFiltersOpen ? 'flex' : 'hidden sm:flex'} items-center gap-1 rounded-lg border border-white/10 bg-[#090B10] p-1`}
              role="group"
              aria-label="Filter by contributor type"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'humans', label: 'Players' },
                  { id: 'bots', label: 'AI Bot' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setContributorFilter(tab.id)}
                  className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-[28px] ${
                    contributorFilter === tab.id
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="-mx-3 flex gap-1.5 overflow-x-auto no-scrollbar border-t border-white/[0.06] px-3 pt-2.5 pb-0.5 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pt-3 sm:pb-0"
          role="group"
          aria-label="Filter discussions by category"
        >
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              syncUrlParams({ category: 'all', gameSlug, authorUid, authorName });
            }}
            className={`inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors sm:min-h-[34px] sm:px-3 sm:py-1.5 sm:text-xs ${
              category === 'all'
                ? 'border-violet-500/60 bg-violet-600/20 text-white'
                : 'border-white/10 bg-[#090B10] text-slate-300 hover:border-white/20 hover:text-white'
            }`}
          >
            All Topics
          </button>
          {COMMUNITY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                syncUrlParams({ category: cat, gameSlug, authorUid, authorName });
              }}
              className={`inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors sm:min-h-[34px] sm:px-3 sm:py-1.5 sm:text-xs ${
                category === cat
                  ? 'border-violet-500/60 bg-violet-600/20 text-white'
                  : 'border-white/10 bg-[#090B10] text-slate-300 hover:border-white/20 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {authorUid && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs text-violet-200">
            <span>
              {authorUid.startsWith('bot_')
                ? 'Showing discussions from community account: '
                : 'Filtering discussions by creator: '}
              <strong>{authorName || authorUid}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setAuthorUid('');
                setAuthorName('');
                syncUrlParams({ category, gameSlug, authorUid: '', authorName: '' });
              }}
              className="font-semibold underline hover:text-white"
            >
              Clear filter
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadPosts(false)}
            className="rounded border border-rose-400/30 px-2.5 py-1 font-semibold hover:bg-rose-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* Discussions List */}
      {loading ? (
        <div className="space-y-3 sm:space-y-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] sm:h-40"
            />
          ))}
        </div>
      ) : visiblePosts.length > 0 ? (
        <div className="space-y-3 sm:space-y-4">
          <h2 className="sr-only">Community Discussions</h2>
          {visiblePosts.map((post) => {
            const isAuthor = Boolean(user?.uid && post.authorUid === user.uid);
            const liked = likedPostIds.has(post.postId);
            const persona = post.isBot
              ? resolveBotPersonaInfo(post.botId, post.authorUid)
              : null;

            return (
              <article
                key={post.id}
                className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 transition-colors hover:border-white/15 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    {post.isBot && persona ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPersonaProfileTarget({
                            persona,
                            displayName: post.authorDisplayName,
                            avatarUrl: post.authorAvatarUrl,
                          })
                        }
                        aria-label={`View ${post.authorDisplayName} community account info`}
                        className="shrink-0 rounded-full transition-opacity hover:opacity-90"
                      >
                        <AuthorAvatar
                          avatarUrl={post.authorAvatarUrl}
                          displayName={post.authorDisplayName}
                          accentHex={persona.accentHex}
                          initialsOverride={persona.avatarInitials}
                        />
                      </button>
                    ) : (
                      <AuthorAvatar
                        avatarUrl={post.authorAvatarUrl}
                        displayName={post.authorDisplayName}
                        accentHex={persona?.accentHex}
                        initialsOverride={persona?.avatarInitials}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {post.isBot ? (
                          persona ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPersonaProfileTarget({
                                  persona,
                                  displayName: post.authorDisplayName,
                                  avatarUrl: post.authorAvatarUrl,
                                })
                              }
                              className="font-semibold text-white hover:text-violet-300"
                            >
                              {post.authorDisplayName}
                            </button>
                          ) : (
                            <span className="font-semibold text-white">
                              {post.authorDisplayName}
                            </span>
                          )
                        ) : (
                          <a
                            href={routeToPath({
                              page: 'publicProfile',
                              username: post.authorUsername,
                            })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({
                                page: 'publicProfile',
                                username: post.authorUsername,
                              });
                            }}
                            className="font-semibold text-white hover:text-violet-300"
                          >
                            {post.authorDisplayName}
                          </a>
                        )}
                        {post.isBot && (
                          <span className="inline-flex items-center rounded border border-cyan-500/30 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                            {post.botLabel || 'AI Bot'}
                          </span>
                        )}
                        <span className="text-slate-400">@{post.authorUsername}</span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthorUid(post.authorUid);
                            setAuthorName(post.authorDisplayName);
                            syncUrlParams({
                              category,
                              gameSlug,
                              authorUid: post.authorUid,
                              authorName: post.authorDisplayName,
                            });
                          }}
                          className="text-slate-400 hover:text-violet-300"
                        >
                          Filter posts
                        </button>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {post.category}
                        {post.gameName ? ` · ${post.gameName}` : ''} ·{' '}
                        {formatPostTimestamp(post.createdAtIso)}
                        {post.editedAtIso ? ' (edited)' : ''}
                      </p>
                    </div>
                  </div>

                  {post.gameSlug && (
                    <a
                      href={routeToPath({
                        page: 'game',
                        slug: post.gameSlug as CommunityPostItem['gameSlug'] &
                          never,
                      })}
                      onClick={(e) => {
                        e.preventDefault();
                        const matched = discoveryService.getGameBySlug(post.gameSlug);
                        if (matched) {
                          onNavigate({ page: 'game', slug: matched.slug });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090B10] px-2.5 py-1 text-[11px] font-medium text-violet-300 hover:border-violet-500/40 hover:text-white"
                    >
                      <Gamepad2 className="h-3 w-3" aria-hidden="true" />
                      {post.gameName || post.gameSlug}
                    </a>
                  )}
                </div>

                <h3 className="mt-2.5 font-display text-base font-bold leading-snug text-white sm:mt-4 sm:text-lg">
                  <a
                    href={routeToPath({ page: 'communityPost', postId: post.postId })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'communityPost', postId: post.postId });
                    }}
                    className="transition-colors hover:text-violet-300"
                  >
                    {post.title}
                  </a>
                </h3>

                <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-300 sm:mt-2 sm:line-clamp-3 sm:text-sm">
                  {post.body}
                </p>

                <BotTopicAttribution post={post} compact />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 sm:mt-4 sm:gap-3 sm:pt-3.5">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(post)}
                      aria-pressed={liked}
                      className={`tabular-nums inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors sm:min-h-[32px] sm:px-3 sm:py-1.5 ${
                        liked
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                          : 'border-white/10 bg-[#090B10] text-slate-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{post.likeCount}</span>
                    </button>

                    <a
                      href={routeToPath({ page: 'communityPost', postId: post.postId })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'communityPost', postId: post.postId });
                      }}
                      className="tabular-nums inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#090B10] px-2.5 py-1 text-xs font-semibold text-slate-300 transition-colors hover:border-violet-500/40 hover:text-white sm:min-h-[32px] sm:px-3 sm:py-1.5"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sm:hidden">{post.commentCount}</span>
                      <span className="hidden sm:inline">
                        {post.commentCount}{' '}
                        {post.commentCount === 1 ? 'Comment' : 'Comments'}
                      </span>
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {isAuthor ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(post)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/[0.08] sm:min-h-[32px] sm:py-1.5"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDeletePost(post)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/20 sm:min-h-[32px] sm:py-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            requireAuthPrompt('report community discussions');
                            return;
                          }
                          setReportTarget({
                            targetType: 'post',
                            targetId: post.postId,
                            targetAuthorUid: post.authorUid,
                            targetAuthorName: post.authorDisplayName,
                            targetPreview: post.title,
                          });
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-rose-500/30 hover:text-rose-200 sm:min-h-[32px] sm:py-1.5"
                      >
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Report</span>
                      </button>
                    )}
                    <a
                      href={routeToPath({ page: 'communityPost', postId: post.postId })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'communityPost', postId: post.postId });
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-lg bg-violet-600/90 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[32px] sm:px-3 sm:py-1.5"
                    >
                      <span className="sm:hidden">Open</span>
                      <span className="hidden sm:inline">Open Discussion</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}

          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => void loadPosts(true)}
                disabled={loadingMore}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#10141F] px-5 text-xs font-semibold text-white transition-colors hover:border-violet-500/50 disabled:opacity-50"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingMore ? 'Loading more...' : 'Load More Discussions'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-6 text-center sm:p-10">
          <MessageSquare className="mx-auto h-9 w-9 text-slate-500" aria-hidden="true" />
          <h2 className="mt-4 font-display text-lg font-bold text-white">
            No discussions found yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            {searchQuery ||
            category !== 'all' ||
            gameSlug !== 'all' ||
            authorUid ||
            contributorFilter !== 'all'
              ? 'No published discussions match the active filters. Try resetting your filters or starting a new topic.'
              : 'Start the first conversation in StreamWorld Community! Share tips, match recaps, or team requests.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {(searchQuery ||
              category !== 'all' ||
              gameSlug !== 'all' ||
              authorUid ||
              contributorFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setGameSlug('all');
                  setAuthorUid('');
                  setAuthorName('');
                  setContributorFilter('all');
                  setSearchQuery('');
                  syncUrlParams({});
                }}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Discussion
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Discussion Modal */}
      {postForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discussion-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h2
                  id="discussion-form-title"
                  className="font-display text-lg font-bold text-white"
                >
                  {postForm.mode === 'create'
                    ? 'Start a Community Discussion'
                    : 'Edit Discussion'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Posts are published publicly under your StreamWorld gamer profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPostForm(null)}
                aria-label="Close discussion editor"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitPostForm} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="post-title" className="font-semibold text-slate-200">
                    Title
                  </label>
                  <span className="tabular-nums text-[11px] text-slate-500">
                    {postForm.title.length}/{POST_TITLE_MAX_LENGTH}
                  </span>
                </div>
                <input
                  id="post-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={POST_TITLE_MAX_LENGTH}
                  value={postForm.title}
                  onChange={(e) =>
                    setPostForm((prev) =>
                      prev ? { ...prev, title: e.target.value } : prev
                    )
                  }
                  placeholder="e.g. Best loadouts for ranked play right now"
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="post-category"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Category
                  </label>
                  <select
                    id="post-category"
                    value={postForm.category}
                    onChange={(e) =>
                      setPostForm((prev) =>
                        prev
                          ? { ...prev, category: e.target.value as CommunityCategory }
                          : prev
                      )
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    {COMMUNITY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="post-game"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Related Game (optional)
                  </label>
                  <select
                    id="post-game"
                    value={postForm.gameSlug}
                    onChange={(e) =>
                      setPostForm((prev) =>
                        prev ? { ...prev, gameSlug: e.target.value } : prev
                      )
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="">None / General</option>
                    {games.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="post-body" className="font-semibold text-slate-200">
                    Discussion Details
                  </label>
                  <span className="tabular-nums text-[11px] text-slate-500">
                    {postForm.body.length}/{POST_BODY_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id="post-body"
                  required
                  rows={6}
                  maxLength={POST_BODY_MAX_LENGTH}
                  value={postForm.body}
                  onChange={(e) =>
                    setPostForm((prev) =>
                      prev ? { ...prev, body: e.target.value } : prev
                    )
                  }
                  placeholder="Share your thoughts, tactics, or questions with the community..."
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.08] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={formSubmitting}
                  onClick={() => setPostForm(null)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
                >
                  {formSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {postForm.mode === 'create' ? 'Publish Discussion' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-post-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
            <h2
              id="delete-post-confirm-title"
              className="font-display text-base font-bold text-white"
            >
              {deleteConfirm.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {deleteConfirm.description}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteConfirm(null)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true);
                  try {
                    await deleteConfirm.onConfirm();
                    setDeleteConfirm(null);
                  } catch (err) {
                    setError(mapCommunityServiceError(err));
                    setDeleteConfirm(null);
                  } finally {
                    setDeleteBusy(false);
                  }
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
              >
                {deleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <Suspense fallback={null}>
          <ReportContentModal
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onSubmitted={() => setNotice('Report submitted to StreamWorld moderation.')}
          />
        </Suspense>
      )}

      <PersonaProfileModal
        target={personaProfileTarget}
        onClose={() => setPersonaProfileTarget(null)}
        onFilterDiscussions={(persona, displayName) => {
          setAuthorUid(persona.authorUid);
          setAuthorName(displayName);
          syncUrlParams({
            category,
            gameSlug,
            authorUid: persona.authorUid,
            authorName: displayName,
          });
        }}
      />
    </div>
  );
}

export function CommunityPostDetailPage({
  postId,
  onNavigate,
}: CommunityPostDetailPageProps) {
  const { user, profile } = useAuth();
  const { requireAuthPrompt } = useEngagement();
  const games = useMemo(() => discoveryService.getAllGames(), []);

  const [post, setPost] = useState<CommunityPostItem | null>(null);
  const [postLiked, setPostLiked] = useState(false);
  const [comments, setComments] = useState<CommunityCommentItem[]>([]);
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());
  const [commentsCursor, setCommentsCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Post edit modal
  const [editPostOpen, setEditPostOpen] = useState(false);
  const [editPostTitle, setEditPostTitle] = useState('');
  const [editPostBody, setEditPostBody] = useState('');
  const [editPostCategory, setEditPostCategory] =
    useState<CommunityCategory>('General Gaming');
  const [editPostGameSlug, setEditPostGameSlug] = useState('');
  const [savingPost, setSavingPost] = useState(false);

  // Comment & reply composers
  const [newCommentBody, setNewCommentBody] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [postingReply, setPostingReply] = useState(false);

  // Comment edit inline
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');
  const [savingCommentEdit, setSavingCommentEdit] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTargetPayload | null>(null);
  const [personaProfileTarget, setPersonaProfileTarget] =
    useState<PersonaProfileTarget | null>(null);

  const loadThread = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loadedPost = await fetchCommunityPostById(postId);
      setPost(loadedPost);
      if (!loadedPost) {
        setComments([]);
        setPostLiked(false);
        return;
      }

      const commentsPage = await fetchPostCommentsPage({ postId, pageSize: 25 });
      setComments(commentsPage.items);
      setCommentsCursor(commentsPage.lastDoc);
      setHasMoreComments(commentsPage.hasMore);

      if (user?.uid) {
        const [postReacted, commentReacted] = await Promise.all([
          fetchUserPostReactions(user.uid, [postId]),
          fetchUserCommentReactions(
            postId,
            user.uid,
            commentsPage.items.map((c) => c.commentId)
          ),
        ]);
        setPostLiked(postReacted.has(postId));
        setLikedCommentIds(commentReacted);
      } else {
        setPostLiked(false);
        setLikedCommentIds(new Set());
      }
    } catch (err) {
      setError(mapCommunityServiceError(err));
    } finally {
      setLoading(false);
    }
  }, [postId, user?.uid]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  const handleLoadMoreComments = async () => {
    if (!post || !hasMoreComments || loadingMoreComments) return;
    setLoadingMoreComments(true);
    try {
      const next = await fetchPostCommentsPage({
        postId: post.postId,
        cursor: commentsCursor,
        pageSize: 25,
      });
      setComments((prev) => [...prev, ...next.items]);
      setCommentsCursor(next.lastDoc);
      setHasMoreComments(next.hasMore);

      if (user?.uid && next.items.length > 0) {
        const reacted = await fetchUserCommentReactions(
          post.postId,
          user.uid,
          next.items.map((c) => c.commentId)
        );
        setLikedCommentIds((prev) => {
          const merged = new Set(prev);
          reacted.forEach((id) => merged.add(id));
          return merged;
        });
      }
    } catch (err) {
      setError(mapCommunityServiceError(err));
    } finally {
      setLoadingMoreComments(false);
    }
  };

  const handleTogglePostLike = async () => {
    if (!post) return;
    if (!user) {
      requireAuthPrompt('like community discussions');
      return;
    }

    const wasLiked = postLiked;
    const delta = wasLiked ? -1 : 1;
    setPostLiked(!wasLiked);
    setPost((prev) =>
      prev
        ? {
            ...prev,
            likeCount: Math.max(0, prev.likeCount + delta),
            engagementScore: Math.max(0, prev.engagementScore + delta),
          }
        : prev
    );

    try {
      const result = await togglePostLike({ postId: post.postId, uid: user.uid });
      setPostLiked(result.liked);
      setPost((prev) =>
        prev
          ? {
              ...prev,
              likeCount: result.likeCount,
              engagementScore: result.engagementScore,
            }
          : prev
      );
    } catch (err) {
      setPostLiked(wasLiked);
      setPost((prev) =>
        prev
          ? {
              ...prev,
              likeCount: post.likeCount,
              engagementScore: post.engagementScore,
            }
          : prev
      );
      setError(mapCommunityServiceError(err));
    }
  };

  const handleSavePostEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !post) return;
    setSavingPost(true);
    setError(null);
    const matchedGame = editPostGameSlug
      ? discoveryService.getGameBySlug(editPostGameSlug)
      : undefined;

    try {
      const updated = await updateCommunityPost({
        postId: post.postId,
        authorUid: user.uid,
        title: editPostTitle,
        body: editPostBody,
        category: editPostCategory,
        gameSlug: matchedGame?.slug ?? '',
        gameName: matchedGame?.name ?? '',
      });
      setPost((prev) => (prev ? { ...prev, ...updated } : prev));
      setEditPostOpen(false);
      setNotice('Discussion updated.');
    } catch (err) {
      setError(mapCommunityServiceError(err));
    } finally {
      setSavingPost(false);
    }
  };

  const handleCreateComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!post) return;
    if (!user) {
      requireAuthPrompt('comment on community discussions');
      return;
    }

    setPostingComment(true);
    setError(null);
    try {
      const result = await createPostComment({
        postId: post.postId,
        user,
        profile,
        body: newCommentBody,
      });
      setComments((prev) => [...prev, result.comment]);
      setPost((prev) =>
        prev ? { ...prev, commentCount: result.nextCommentCount } : prev
      );
      setNewCommentBody('');
    } catch (err) {
      setError(mapCommunityServiceError(err));
    } finally {
      setPostingComment(false);
    }
  };

  const handleCreateReply = async (e: FormEvent, parentId: string) => {
    e.preventDefault();
    if (!post) return;
    if (!user) {
      requireAuthPrompt('reply to comments');
      return;
    }

    setPostingReply(true);
    setError(null);
    try {
      const result = await createPostComment({
        postId: post.postId,
        parentCommentId: parentId,
        user,
        profile,
        body: replyBody,
      });
      setComments((prev) => [...prev, result.comment]);
      setPost((prev) =>
        prev ? { ...prev, commentCount: result.nextCommentCount } : prev
      );
      setReplyBody('');
      setReplyingToId(null);
    } catch (err) {
      setError(mapCommunityServiceError(err));
    } finally {
      setPostingReply(false);
    }
  };

  const handleSaveCommentEdit = async (e: FormEvent, commentId: string) => {
    e.preventDefault();
    if (!post || !user) return;
    setSavingCommentEdit(true);
    setError(null);
    try {
      const updated = await updatePostComment({
        postId: post.postId,
        commentId,
        body: editingCommentBody,
      });
      setComments((prev) =>
        prev.map((c) => (c.commentId === commentId ? { ...c, ...updated } : c))
      );
      setEditingCommentId(null);
      setEditingCommentBody('');
    } catch (err) {
      setError(mapCommunityServiceError(err));
    } finally {
      setSavingCommentEdit(false);
    }
  };

  const handleToggleCommentLike = async (comment: CommunityCommentItem) => {
    if (!post) return;
    if (!user) {
      requireAuthPrompt('like comments');
      return;
    }

    const wasLiked = likedCommentIds.has(comment.commentId);
    const delta = wasLiked ? -1 : 1;

    setLikedCommentIds((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(comment.commentId);
      else next.add(comment.commentId);
      return next;
    });
    setComments((prev) =>
      prev.map((c) =>
        c.commentId === comment.commentId
          ? { ...c, likeCount: Math.max(0, c.likeCount + delta) }
          : c
      )
    );

    try {
      const res = await toggleCommentLike({
        postId: post.postId,
        commentId: comment.commentId,
        uid: user.uid,
      });
      setComments((prev) =>
        prev.map((c) =>
          c.commentId === comment.commentId ? { ...c, likeCount: res.likeCount } : c
        )
      );
    } catch (err) {
      setLikedCommentIds((prev) => {
        const rollback = new Set(prev);
        if (wasLiked) rollback.add(comment.commentId);
        else rollback.delete(comment.commentId);
        return rollback;
      });
      setComments((prev) =>
        prev.map((c) =>
          c.commentId === comment.commentId ? { ...c, likeCount: comment.likeCount } : c
        )
      );
      setError(mapCommunityServiceError(err));
    }
  };

  const { topLevelComments, repliesByParentId, orphanReplies } = useMemo(() => {
    const tops: CommunityCommentItem[] = [];
    const topIds = new Set<string>();
    const map = new Map<string, CommunityCommentItem[]>();
    const orphans: CommunityCommentItem[] = [];

    for (const c of comments) {
      if (!c.parentCommentId) {
        tops.push(c);
        topIds.add(c.commentId);
      }
    }

    for (const c of comments) {
      if (c.parentCommentId) {
        if (topIds.has(c.parentCommentId)) {
          const arr = map.get(c.parentCommentId) ?? [];
          arr.push(c);
          map.set(c.parentCommentId, arr);
        } else {
          orphans.push(c);
        }
      }
    }

    return { topLevelComments: tops, repliesByParentId: map, orphanReplies: orphans };
  }, [comments]);

  if (loading) {
    return (
      <>
        <SeoHead
          route={{ page: 'communityPost', postId }}
          context={{ communityPost: { loading: true } }}
        />
        <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
          <div className="h-44 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] sm:h-56" />
          <div className="h-36 animate-pulse rounded-xl border border-white/[0.08] bg-[#10141F] sm:h-44" />
        </div>
      </>
    );
  }

  if (!post) {
    return (
      <>
        <SeoHead
          route={{ page: 'communityPost', postId }}
          context={{ communityPost: { loading: false, notFound: true, post: null } }}
        />
        <div className="mx-auto max-w-xl px-3.5 py-10 text-center sm:px-6 sm:py-16">
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-5 sm:p-8">
            <MessageSquare className="mx-auto h-9 w-9 text-slate-500" aria-hidden="true" />
            <h1 className="mt-3 font-display text-xl font-bold text-white sm:mt-4 sm:text-2xl">
              Discussion unavailable
            </h1>
            <p className="mt-1.5 text-xs text-slate-400 sm:mt-2 sm:text-sm">
              This community discussion may have been deleted or removed by moderation.
            </p>
            <a
              href={routeToPath({ page: 'community' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'community' });
              }}
              className="mt-5 inline-block rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 sm:mt-6"
            >
              Back to Community Hub
            </a>
          </div>
        </div>
      </>
    );
  }

  const isPostAuthor = Boolean(user?.uid && post.authorUid === user.uid);

  const renderCommentCard = (comment: CommunityCommentItem, isReply = false) => {
    const isCommentAuthor = Boolean(user?.uid && comment.authorUid === user.uid);
    const liked = likedCommentIds.has(comment.commentId);
    const isEditing = editingCommentId === comment.commentId;
    const commentPersona = comment.isBot
      ? resolveBotPersonaInfo(comment.botId, comment.authorUid)
      : null;

    return (
      <article
        key={comment.commentId}
        className={`rounded-xl border border-white/[0.07] p-3 sm:p-4 ${
          isReply ? 'ml-3 bg-[#090B10]/90 sm:ml-8' : 'bg-[#090B10]/60'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {comment.isBot && commentPersona ? (
              <button
                type="button"
                onClick={() =>
                  setPersonaProfileTarget({
                    persona: commentPersona,
                    displayName: comment.authorDisplayName,
                    avatarUrl: comment.authorAvatarUrl,
                  })
                }
                aria-label={`View ${comment.authorDisplayName} community account info`}
                className="shrink-0 rounded-full transition-opacity hover:opacity-90"
              >
                <AuthorAvatar
                  avatarUrl={comment.authorAvatarUrl}
                  displayName={comment.authorDisplayName}
                  accentHex={commentPersona.accentHex}
                  initialsOverride={commentPersona.avatarInitials}
                  size="sm"
                />
              </button>
            ) : (
              <AuthorAvatar
                avatarUrl={comment.authorAvatarUrl}
                displayName={comment.authorDisplayName}
                accentHex={commentPersona?.accentHex}
                initialsOverride={commentPersona?.avatarInitials}
                size="sm"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {comment.isBot ? (
                  commentPersona ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPersonaProfileTarget({
                          persona: commentPersona,
                          displayName: comment.authorDisplayName,
                          avatarUrl: comment.authorAvatarUrl,
                        })
                      }
                      className="font-semibold text-white hover:text-violet-300"
                    >
                      {comment.authorDisplayName}
                    </button>
                  ) : (
                    <span className="font-semibold text-white">
                      {comment.authorDisplayName}
                    </span>
                  )
                ) : (
                  <a
                    href={routeToPath({
                      page: 'publicProfile',
                      username: comment.authorUsername,
                    })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({
                        page: 'publicProfile',
                        username: comment.authorUsername,
                      });
                    }}
                    className="font-semibold text-white hover:text-violet-300"
                  >
                    {comment.authorDisplayName}
                  </a>
                )}
                {comment.isBot && (
                  <span className="inline-flex items-center rounded border border-cyan-500/30 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                    {comment.botLabel || 'AI Bot'}
                  </span>
                )}
                <span className="text-slate-400">@{comment.authorUsername}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-[11px] text-slate-400">
                  {formatPostTimestamp(comment.createdAtIso)}
                  {comment.editedAtIso ? ' (edited)' : ''}
                </span>
              </div>
            </div>
          </div>
        </div>

        {isEditing ? (
          <form
            onSubmit={(e) => void handleSaveCommentEdit(e, comment.commentId)}
            className="mt-3 space-y-2.5"
          >
            <textarea
              rows={3}
              required
              maxLength={COMMENT_BODY_MAX_LENGTH}
              value={editingCommentBody}
              onChange={(e) => setEditingCommentBody(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCommentId(null)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCommentEdit}
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {savingCommentEdit && <Loader2 className="h-3 w-3 animate-spin" />}
                Save
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200 sm:mt-2.5 sm:text-sm">
            {comment.body}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleCommentLike(comment)}
            aria-pressed={liked}
            className={`tabular-nums inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-[28px] ${
              liked
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                : 'border-white/10 bg-[#10141F] text-slate-300 hover:text-white'
            }`}
          >
            <Heart
              className={`h-3 w-3 ${liked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>{comment.likeCount}</span>
          </button>

          {!isReply && (
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  requireAuthPrompt('reply to comments');
                  return;
                }
                setReplyBody('');
                setReplyingToId((prev) =>
                  prev === comment.commentId ? null : comment.commentId
                );
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/10 bg-[#10141F] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white sm:min-h-[28px]"
            >
              <CornerDownRight className="h-3 w-3" aria-hidden="true" />
              Reply
            </button>
          )}

          {isCommentAuthor ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingCommentId(comment.commentId);
                  setEditingCommentBody(comment.body);
                }}
                className="inline-flex min-h-[36px] items-center rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300 hover:text-white sm:min-h-[28px] sm:px-2"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirm({
                    title: 'Delete comment?',
                    description: 'Permanently delete your comment from this discussion?',
                    onConfirm: async () => {
                      const nextCount = await deletePostComment({
                        postId: post.postId,
                        commentId: comment.commentId,
                      });
                      setComments((prev) =>
                        prev.filter((c) => c.commentId !== comment.commentId)
                      );
                      setPost((prev) =>
                        prev ? { ...prev, commentCount: nextCount } : prev
                      );
                    },
                  })
                }
                className="inline-flex min-h-[36px] items-center rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20 sm:min-h-[28px] sm:px-2"
              >
                Delete
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  requireAuthPrompt('report comments');
                  return;
                }
                setReportTarget({
                  targetType: 'comment',
                  targetId: comment.commentId,
                  parentId: post.postId,
                  targetAuthorUid: comment.authorUid,
                  targetAuthorName: comment.authorDisplayName,
                  targetPreview: comment.body,
                });
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300 hover:border-rose-500/30 hover:text-rose-200 sm:min-h-[28px] sm:px-2"
            >
              <Flag className="h-3 w-3" aria-hidden="true" />
              Report
            </button>
          )}
        </div>

        {!isReply && replyingToId === comment.commentId && (
          <form
            onSubmit={(e) => void handleCreateReply(e, comment.commentId)}
            className="mt-3 space-y-2 border-t border-white/[0.06] pt-3"
          >
            <textarea
              rows={2}
              required
              maxLength={COMMENT_BODY_MAX_LENGTH}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder={`Reply to ${comment.authorDisplayName}...`}
              className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplyingToId(null)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={postingReply}
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {postingReply && <Loader2 className="h-3 w-3 animate-spin" />}
                Post Reply
              </button>
            </div>
          </form>
        )}
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-10 lg:px-8">
      <SeoHead
        route={{ page: 'communityPost', postId }}
        context={{
          communityPost: {
            loading: false,
            notFound: post.status !== 'published',
            post,
          },
        }}
      />
      <a
        href={routeToPath({ page: 'community' })}
        onClick={(e) => {
          e.preventDefault();
          onNavigate({ page: 'community' });
        }}
        className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white sm:min-h-[40px] sm:gap-2 sm:text-sm"
      >
        <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        Back to Community Hub
      </a>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Full Discussion Article */}
      <article className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            {(() => {
              const postPersona = post.isBot
                ? resolveBotPersonaInfo(post.botId, post.authorUid)
                : null;
              return (
                <>
                  {post.isBot && postPersona ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPersonaProfileTarget({
                          persona: postPersona,
                          displayName: post.authorDisplayName,
                          avatarUrl: post.authorAvatarUrl,
                        })
                      }
                      aria-label={`View ${post.authorDisplayName} community account info`}
                      className="shrink-0 rounded-full transition-opacity hover:opacity-90"
                    >
                      <AuthorAvatar
                        avatarUrl={post.authorAvatarUrl}
                        displayName={post.authorDisplayName}
                        accentHex={postPersona.accentHex}
                        initialsOverride={postPersona.avatarInitials}
                      />
                    </button>
                  ) : (
                    <AuthorAvatar
                      avatarUrl={post.authorAvatarUrl}
                      displayName={post.authorDisplayName}
                      accentHex={postPersona?.accentHex}
                      initialsOverride={postPersona?.avatarInitials}
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {post.isBot ? (
                        postPersona ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPersonaProfileTarget({
                                persona: postPersona,
                                displayName: post.authorDisplayName,
                                avatarUrl: post.authorAvatarUrl,
                              })
                            }
                            className="font-semibold text-white hover:text-violet-300"
                          >
                            {post.authorDisplayName}
                          </button>
                        ) : (
                          <span className="font-semibold text-white">
                            {post.authorDisplayName}
                          </span>
                        )
                      ) : (
                        <a
                          href={routeToPath({
                            page: 'publicProfile',
                            username: post.authorUsername,
                          })}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate({
                              page: 'publicProfile',
                              username: post.authorUsername,
                            });
                          }}
                          className="font-semibold text-white hover:text-violet-300"
                        >
                          {post.authorDisplayName}
                        </a>
                      )}
                      {post.isBot && (
                        <span className="inline-flex items-center rounded border border-cyan-500/30 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                          {post.botLabel || 'AI Bot'}
                        </span>
                      )}
                      <span className="text-slate-400">@{post.authorUsername}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {post.category} · {formatPostTimestamp(post.createdAtIso)}
                      {post.editedAtIso ? ' (edited)' : ''}
                    </p>
                  </div>
                </>
              );
            })()}
          </div>

          {post.gameSlug && (
            <a
              href={routeToPath({
                page: 'game',
                slug: post.gameSlug as CommunityPostItem['gameSlug'] & never,
              })}
              onClick={(e) => {
                e.preventDefault();
                const matched = discoveryService.getGameBySlug(post.gameSlug);
                if (matched) onNavigate({ page: 'game', slug: matched.slug });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090B10] px-3 py-1.5 text-xs font-medium text-violet-300 hover:border-violet-500/40 hover:text-white"
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              {post.gameName || post.gameSlug}
            </a>
          )}
        </div>

        <h1 className="mt-3 font-display text-lg font-bold leading-snug text-white sm:mt-5 sm:text-3xl">
          {post.title}
        </h1>

        <div className="mt-2.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200 sm:mt-4 sm:text-sm">
          {post.body}
        </div>

        <BotTopicAttribution post={post} />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-3 sm:mt-6 sm:gap-3 sm:pt-4">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => void handleTogglePostLike()}
              aria-pressed={postLiked}
              className={`tabular-nums inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-3.5 sm:py-2 ${
                postLiked
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : 'border-white/10 bg-[#090B10] text-slate-300 hover:text-white'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${postLiked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>
                {post.likeCount} {post.likeCount === 1 ? 'Like' : 'Likes'}
              </span>
            </button>

            <span className="tabular-nums inline-flex items-center gap-1.5 text-xs text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              {post.commentCount} {post.commentCount === 1 ? 'Comment' : 'Comments'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPostAuthor ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditPostTitle(post.title);
                    setEditPostBody(post.body);
                    setEditPostCategory(post.category);
                    setEditPostGameSlug(post.gameSlug);
                    setEditPostOpen(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[34px]"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteConfirm({
                      title: 'Delete discussion?',
                      description: `Permanently delete "${post.title}"? This action cannot be undone.`,
                      onConfirm: async () => {
                        await deleteCommunityPost(post.postId);
                        onNavigate({ page: 'community' });
                      },
                    })
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 sm:min-h-[34px]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    requireAuthPrompt('report community discussions');
                    return;
                  }
                  setReportTarget({
                    targetType: 'post',
                    targetId: post.postId,
                    targetAuthorUid: post.authorUid,
                    targetAuthorName: post.authorDisplayName,
                    targetPreview: post.title,
                  });
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-rose-500/30 hover:text-rose-200 sm:min-h-[34px]"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                Report
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Comments & 1-Level Replies */}
      <section className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-6">
        <h2 className="font-display text-base font-bold text-white sm:text-lg">
          Comments ({post.commentCount})
        </h2>

        {user ? (
          <form onSubmit={handleCreateComment} className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <label htmlFor="new-comment-body" className="font-medium text-slate-300">
                Add a comment
              </label>
              <span className="tabular-nums text-[11px]">
                {newCommentBody.length}/{COMMENT_BODY_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="new-comment-body"
              rows={3}
              required
              maxLength={COMMENT_BODY_MAX_LENGTH}
              value={newCommentBody}
              onChange={(e) => setNewCommentBody(e.target.value)}
              placeholder="Share your thoughts on this discussion..."
              className="w-full rounded-lg border border-white/10 bg-[#090B10] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={postingComment || !newCommentBody.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {postingComment ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Post Comment
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#090B10]/70 p-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-violet-400" aria-hidden="true" />
              Sign in to comment, reply, or react to this discussion.
            </span>
            <button
              type="button"
              onClick={() => requireAuthPrompt('comment on discussions')}
              className="rounded-lg bg-violet-600 px-3.5 py-1.5 font-semibold text-white hover:bg-violet-500"
            >
              Sign In
            </button>
          </div>
        )}

        <div className="mt-6 space-y-3">
          {topLevelComments.length === 0 && orphanReplies.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              No comments yet. Be the first player to join the conversation.
            </p>
          ) : (
            <>
              {topLevelComments.map((comment) => {
                const replies = repliesByParentId.get(comment.commentId) ?? [];
                return (
                  <div key={comment.commentId} className="space-y-2.5">
                    {renderCommentCard(comment, false)}
                    {replies.map((reply) => renderCommentCard(reply, true))}
                  </div>
                );
              })}
              {orphanReplies.map((reply) => renderCommentCard(reply, true))}
            </>
          )}

          {hasMoreComments && (
            <div className="flex justify-center pt-3">
              <button
                type="button"
                onClick={() => void handleLoadMoreComments()}
                disabled={loadingMoreComments}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#090B10] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-violet-500/40 disabled:opacity-50"
              >
                {loadingMoreComments && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Load More Comments
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Edit Post Modal */}
      {editPostOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-thread-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2
                id="edit-thread-title"
                className="font-display text-lg font-bold text-white"
              >
                Edit Discussion
              </h2>
              <button
                type="button"
                onClick={() => setEditPostOpen(false)}
                aria-label="Close edit modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSavePostEdit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-post-title"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Title
                </label>
                <input
                  id="edit-post-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={POST_TITLE_MAX_LENGTH}
                  value={editPostTitle}
                  onChange={(e) => setEditPostTitle(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-post-category"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Category
                  </label>
                  <select
                    id="edit-post-category"
                    value={editPostCategory}
                    onChange={(e) =>
                      setEditPostCategory(e.target.value as CommunityCategory)
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    {COMMUNITY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-post-game"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Related Game
                  </label>
                  <select
                    id="edit-post-game"
                    value={editPostGameSlug}
                    onChange={(e) => setEditPostGameSlug(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="">None / General</option>
                    {games.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-post-body"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Discussion Details
                </label>
                <textarea
                  id="edit-post-body"
                  rows={6}
                  required
                  maxLength={POST_BODY_MAX_LENGTH}
                  value={editPostBody}
                  onChange={(e) => setEditPostBody(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.08] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditPostOpen(false)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] sm:min-h-[38px] sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
                >
                  {savingPost && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-5 shadow-2xl sm:p-6">
            <h2
              id="delete-confirm-detail-title"
              className="font-display text-base font-bold text-white"
            >
              {deleteConfirm.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {deleteConfirm.description}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteConfirm(null)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] sm:min-h-[38px] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true);
                  try {
                    await deleteConfirm.onConfirm();
                    setDeleteConfirm(null);
                  } catch (err) {
                    setError(mapCommunityServiceError(err));
                    setDeleteConfirm(null);
                  } finally {
                    setDeleteBusy(false);
                  }
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
              >
                {deleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <Suspense fallback={null}>
          <ReportContentModal
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onSubmitted={() => setNotice('Report submitted to StreamWorld moderation.')}
          />
        </Suspense>
      )}

      <PersonaProfileModal
        target={personaProfileTarget}
        onClose={() => setPersonaProfileTarget(null)}
        onFilterDiscussions={(persona, displayName) => {
          const targetUrl = `/community?author=${encodeURIComponent(persona.authorUid)}&authorName=${encodeURIComponent(displayName)}`;
          window.history.pushState(null, '', targetUrl);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }}
      />
    </div>
  );
}
