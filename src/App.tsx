import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { SeoHead } from './components/SeoHead';
import { VerificationBanner } from './components/VerificationBanner';
import { AuthProvider } from './contexts/AuthContext';
import { EngagementProvider } from './contexts/EngagementContext';
import { GAME_DISCOVERY_CATEGORIES } from './data/routeMetadata';
import { useLiveStreams } from './hooks/useLiveStreams';
import { useVideos } from './hooks/useVideos';
import { HomePage } from './pages/HomePage';
import type {
  GameDiscoveryCategory,
  LiveStreamFilterState,
  PageRoute,
  StreamFilterState,
  VideoFilterState,
} from './types';
import { parsePathnameToRoute, routeToPath } from './utils/routes';

const LiveStreamsPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({ default: mod.LiveStreamsPage }))
);
const VideosPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({ default: mod.VideosPage }))
);
const StreamDirectoryPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({
    default: mod.StreamDirectoryPage,
  }))
);
const GamesDirectoryPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({ default: mod.GamesDirectoryPage }))
);
const IndividualGamePage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({ default: mod.IndividualGamePage }))
);
const CountriesDirectoryPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({
    default: mod.CountriesDirectoryPage,
  }))
);
const CountryPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({ default: mod.CountryPage }))
);
const CreatorsDirectoryPage = lazy(() =>
  import('./pages/CatalogPages').then((mod) => ({
    default: mod.CreatorsDirectoryPage,
  }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((mod) => ({ default: mod.NotFoundPage }))
);

const WatchPage = lazy(() =>
  import('./pages/WatchPage').then((mod) => ({ default: mod.WatchPage }))
);
const AboutPage = lazy(() =>
  import('./pages/InfoPages').then((mod) => ({ default: mod.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/InfoPages').then((mod) => ({ default: mod.ContactPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/InfoPages').then((mod) => ({ default: mod.PrivacyPolicyPage }))
);
const TermsOfServicePage = lazy(() =>
  import('./pages/InfoPages').then((mod) => ({ default: mod.TermsOfServicePage }))
);
const AffiliateDisclosurePage = lazy(() =>
  import('./pages/InfoPages').then((mod) => ({ default: mod.AffiliateDisclosurePage }))
);
const LoginPage = lazy(() =>
  import('./pages/AuthPages').then((mod) => ({ default: mod.LoginPage }))
);
const SignupPage = lazy(() =>
  import('./pages/AuthPages').then((mod) => ({ default: mod.SignupPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/AuthPages').then((mod) => ({ default: mod.ForgotPasswordPage }))
);
const MyProfilePage = lazy(() =>
  import('./pages/ProfilePages').then((mod) => ({ default: mod.MyProfilePage }))
);
const EditProfilePage = lazy(() =>
  import('./pages/ProfilePages').then((mod) => ({ default: mod.EditProfilePage }))
);
const AccountPage = lazy(() =>
  import('./pages/ProfilePages').then((mod) => ({ default: mod.AccountPage }))
);
const PublicProfilePage = lazy(() =>
  import('./pages/ProfilePages').then((mod) => ({ default: mod.PublicProfilePage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((mod) => ({
    default: mod.AdminDashboardPage,
  }))
);
const PersonalizedFeedPage = lazy(() =>
  import('./pages/EngagementPages').then((mod) => ({
    default: mod.PersonalizedFeedPage,
  }))
);
const NotificationsPage = lazy(() =>
  import('./pages/EngagementPages').then((mod) => ({
    default: mod.NotificationsPage,
  }))
);
const CommunityHubPage = lazy(() =>
  import('./pages/CommunityPages').then((mod) => ({
    default: mod.CommunityHubPage,
  }))
);
const CommunityPostDetailPage = lazy(() =>
  import('./pages/CommunityPages').then((mod) => ({
    default: mod.CommunityPostDetailPage,
  }))
);
const AffiliateProductsPage = lazy(() =>
  import('./pages/AffiliateProductsPage').then((mod) => ({
    default: mod.AffiliateProductsPage,
  }))
);

const INITIAL_FILTERS: StreamFilterState = {
  searchQuery: '',
  gameSlug: 'all',
  countryCode: 'all',
  language: 'all',
  liveOnly: false,
  sortBy: 'popular',
};

const INITIAL_LIVE_FILTERS: LiveStreamFilterState = {
  searchQuery: '',
  gameCategory: 'all',
  sortBy: 'latest_discovery',
};

const INITIAL_VIDEO_FILTERS: VideoFilterState = {
  searchQuery: '',
  gameCategory: 'all',
  sortBy: 'latest_published',
};

function resolveInitialRoute(): PageRoute {
  // Preserve legacy hash bookmark compatibility by upgrading `#/...` URLs to clean paths
  if (
    window.location.pathname === '/' &&
    window.location.hash.startsWith('#/')
  ) {
    const legacyPath = window.location.hash.replace(/^#/, '');
    const parsed = parsePathnameToRoute(legacyPath);
    window.history.replaceState(null, '', routeToPath(parsed));
    return parsed;
  }

  const parsed = parsePathnameToRoute(window.location.pathname);
  const canonicalPath = routeToPath(parsed);
  const cleanedCurrent = window.location.pathname.replace(/\/+$/, '') || '/';
  if (parsed.page === 'affiliateProducts' && cleanedCurrent !== canonicalPath) {
    window.history.replaceState(
      null,
      '',
      `${canonicalPath}${window.location.search}${window.location.hash}`
    );
  }
  return parsed;
}

function resolveCategoryFromSearch(search: string): 'All' | GameDiscoveryCategory {
  const raw = new URLSearchParams(search).get('category');
  if (!raw) return 'All';
  const matched = GAME_DISCOVERY_CATEGORIES.find(
    (cat) => cat.toLowerCase() === raw.trim().toLowerCase()
  );
  return matched ?? 'All';
}

function resolveLiveSearchFromSearch(search: string): string {
  return (new URLSearchParams(search).get('q') ?? '').trim();
}

function buildLiveSearchUrl(query: string): string {
  const trimmed = query.trim();
  return trimmed ? `/live?q=${encodeURIComponent(trimmed)}` : '/live';
}

function syncLiveSearchUrl(query: string, mode: 'push' | 'replace'): void {
  const targetUrl = buildLiveSearchUrl(query);
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (currentUrl === targetUrl) {
    return;
  }
  if (mode === 'push') {
    window.history.pushState(null, '', targetUrl);
  } else {
    window.history.replaceState(null, '', targetUrl);
  }
}

function RouteFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="h-6 w-44 animate-pulse rounded bg-white/10 sm:w-48" />
      <div className="aspect-video w-full max-w-4xl animate-pulse rounded-xl bg-[#10141F]" />
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() => resolveInitialRoute());
  const [filters, setFilters] = useState<StreamFilterState>(INITIAL_FILTERS);
  const [liveFilters, setLiveFilters] = useState<LiveStreamFilterState>(() => {
    const initialPathRoute = parsePathnameToRoute(window.location.pathname);
    const initialQuery =
      initialPathRoute.page === 'live'
        ? resolveLiveSearchFromSearch(window.location.search)
        : '';
    return initialQuery
      ? { ...INITIAL_LIVE_FILTERS, searchQuery: initialQuery }
      : INITIAL_LIVE_FILTERS;
  });
  const [videoFilters, setVideoFilters] =
    useState<VideoFilterState>(INITIAL_VIDEO_FILTERS);
  const [selectedGameCategory, setSelectedGameCategory] = useState<
    'All' | GameDiscoveryCategory
  >(() => resolveCategoryFromSearch(window.location.search));

  const needsStreamData =
    route.page === 'home' ||
    route.page === 'live' ||
    route.page === 'videos' ||
    route.page === 'trending' ||
    route.page === 'games' ||
    route.page === 'game' ||
    route.page === 'creators' ||
    route.page === 'watch' ||
    route.page === 'feed' ||
    route.page === 'notifications';

  const liveState = useLiveStreams(needsStreamData);
  const videosState = useVideos(needsStreamData);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parsePathnameToRoute(window.location.pathname);
      const canonicalPath = routeToPath(parsed);
      const cleanedCurrent = window.location.pathname.replace(/\/+$/, '') || '/';
      if (parsed.page === 'affiliateProducts' && cleanedCurrent !== canonicalPath) {
        window.history.replaceState(
          null,
          '',
          `${canonicalPath}${window.location.search}${window.location.hash}`
        );
      }
      setRoute(parsed);
      setSelectedGameCategory(resolveCategoryFromSearch(window.location.search));
      if (parsed.page === 'live') {
        const nextQuery = resolveLiveSearchFromSearch(window.location.search);
        setLiveFilters((prev) =>
          prev.searchQuery === nextQuery ? prev : { ...prev, searchQuery: nextQuery }
        );
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute) => {
    const targetPath = routeToPath(nextRoute);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    if (nextRoute.page === 'games') {
      setSelectedGameCategory('All');
    }
    if (nextRoute.page === 'live') {
      setLiveFilters((prev) =>
        prev.searchQuery ? { ...prev, searchQuery: '' } : prev
      );
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    setRoute(nextRoute);
  }, []);

  const handleSelectGameCategory = useCallback(
    (category: 'All' | GameDiscoveryCategory) => {
      setSelectedGameCategory(category);
      const targetUrl =
        category === 'All'
          ? '/games'
          : `/games?category=${encodeURIComponent(category)}`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
      setRoute({ page: 'games' });
    },
    []
  );

  const handleWatch = useCallback(
    (id: string) => {
      navigate({ page: 'watch', id });
    },
    [navigate]
  );

  const handleGlobalSearch = useCallback(
    (query: string) => {
      const trimmed = query.trim();
      if (route.page === 'live') {
        setLiveFilters((prev) => ({ ...prev, searchQuery: trimmed }));
        syncLiveSearchUrl(trimmed, trimmed ? 'push' : 'replace');
        return;
      }

      if (route.page === 'videos' || route.page === 'trending') {
        setVideoFilters((prev) => ({ ...prev, searchQuery: query }));
        return;
      }

      setLiveFilters((prev) => ({ ...prev, searchQuery: trimmed }));
      setVideoFilters((prev) => ({ ...prev, searchQuery: query }));
      setFilters((prev) => ({ ...prev, searchQuery: query }));

      if (trimmed && route.page !== 'explore') {
        syncLiveSearchUrl(trimmed, 'push');
        window.scrollTo({ top: 0, behavior: 'auto' });
        setRoute({ page: 'live' });
      }
    },
    [route.page]
  );

  const handleLiveFiltersChange = useCallback((next: LiveStreamFilterState) => {
    setLiveFilters(next);
    if (parsePathnameToRoute(window.location.pathname).page === 'live') {
      syncLiveSearchUrl(next.searchQuery, 'replace');
    }
  }, []);

  const handleExploreCreator = useCallback(
    (creatorName: string) => {
      setFilters({
        ...INITIAL_FILTERS,
        searchQuery: creatorName,
      });
      navigate({ page: 'explore' });
    },
    [navigate]
  );

  const handleResetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const handleResetLiveFilters = useCallback(() => {
    setLiveFilters(INITIAL_LIVE_FILTERS);
    const cleanedPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (cleanedPath === '/live' && window.location.search) {
      window.history.replaceState(null, '', '/live');
    }
  }, []);

  const handleResetVideoFilters = useCallback(() => {
    setVideoFilters(INITIAL_VIDEO_FILTERS);
  }, []);

  const activeNavSearch =
    route.page === 'live'
      ? liveFilters.searchQuery
      : route.page === 'videos' || route.page === 'trending'
        ? videoFilters.searchQuery
        : filters.searchQuery;

  return (
    <AuthProvider>
      <EngagementProvider
        liveStreams={liveState.streams}
        videos={videosState.videos}
        onNavigate={navigate}
      >
        <div className="flex min-h-screen flex-col bg-[#090B10] text-slate-100">
          {![
            'watch',
            'game',
            'communityPost',
            'publicProfile',
            'affiliateProducts',
          ].includes(route.page) && <SeoHead route={route} />}

        <Navbar
          currentRoute={route}
          searchQuery={activeNavSearch}
          onNavigate={navigate}
          onSearchSubmit={handleGlobalSearch}
        />

        <VerificationBanner onNavigate={navigate} />

        <main className="flex-1">
        {route.page === 'home' && (
          <HomePage
            liveState={liveState}
            videosState={videosState}
            onNavigate={navigate}
            onWatch={handleWatch}
            onExploreCreator={handleExploreCreator}
            onSelectGameCategory={handleSelectGameCategory}
          />
        )}

        <Suspense fallback={<RouteFallback />}>
        {route.page === 'live' && (
          <LiveStreamsPage
            liveState={liveState}
            filters={liveFilters}
            onFiltersChange={handleLiveFiltersChange}
            onResetFilters={handleResetLiveFilters}
            onWatch={handleWatch}
            onNavigate={navigate}
          />
        )}

        {(route.page === 'videos' || route.page === 'trending') && (
          <VideosPage
            videosState={videosState}
            filters={videoFilters}
            onFiltersChange={setVideoFilters}
            onResetFilters={handleResetVideoFilters}
            onWatch={handleWatch}
            onNavigate={navigate}
          />
        )}

        {route.page === 'explore' && (
          <StreamDirectoryPage
            filters={filters}
            onFiltersChange={setFilters}
            onResetFilters={handleResetFilters}
            onWatch={handleWatch}
            onNavigate={navigate}
            onExploreCreator={handleExploreCreator}
          />
        )}

        {route.page === 'games' && (
          <GamesDirectoryPage
            liveState={liveState}
            videosState={videosState}
            selectedCategory={selectedGameCategory}
            onSelectCategory={handleSelectGameCategory}
            onNavigate={navigate}
          />
        )}

        {route.page === 'game' && (
          <IndividualGamePage
            slug={route.slug}
            liveState={liveState}
            videosState={videosState}
            onNavigate={navigate}
            onWatch={handleWatch}
            onSelectGameCategory={handleSelectGameCategory}
          />
        )}

        {route.page === 'countries' && (
          <CountriesDirectoryPage onNavigate={navigate} />
        )}

        {route.page === 'country' && (
          <CountryPage
            code={route.code}
            onNavigate={navigate}
            onWatch={handleWatch}
            onExploreCreator={handleExploreCreator}
          />
        )}

        {route.page === 'creators' && (
          <CreatorsDirectoryPage
            liveState={liveState}
            videosState={videosState}
            onNavigate={navigate}
            onExploreCreator={handleExploreCreator}
          />
        )}

        {route.page === 'watch' && (
          <WatchPage
            streamId={route.id}
            liveState={liveState}
            videosState={videosState}
            onNavigate={navigate}
            onWatch={handleWatch}
          />
        )}

        {route.page === 'about' && <AboutPage onNavigate={navigate} />}

        {route.page === 'contact' && <ContactPage onNavigate={navigate} />}

        {route.page === 'privacy' && <PrivacyPolicyPage onNavigate={navigate} />}

        {route.page === 'terms' && <TermsOfServicePage onNavigate={navigate} />}

        {route.page === 'affiliateDisclosure' && (
          <AffiliateDisclosurePage onNavigate={navigate} />
        )}

        {route.page === 'login' && <LoginPage onNavigate={navigate} />}

        {route.page === 'signup' && <SignupPage onNavigate={navigate} />}

        {route.page === 'forgotPassword' && (
          <ForgotPasswordPage onNavigate={navigate} />
        )}

        {route.page === 'profile' && <MyProfilePage onNavigate={navigate} />}

        {route.page === 'editProfile' && <EditProfilePage onNavigate={navigate} />}

        {route.page === 'account' && <AccountPage onNavigate={navigate} />}

        {route.page === 'publicProfile' && (
          <PublicProfilePage username={route.username} onNavigate={navigate} />
        )}

        {route.page === 'admin' && <AdminDashboardPage onNavigate={navigate} />}

        {route.page === 'feed' && (
          <PersonalizedFeedPage
            liveState={liveState}
            videosState={videosState}
            onNavigate={navigate}
            onWatch={handleWatch}
          />
        )}

        {route.page === 'notifications' && (
          <NotificationsPage onNavigate={navigate} onWatch={handleWatch} />
        )}

        {route.page === 'community' && <CommunityHubPage onNavigate={navigate} />}

        {route.page === 'communityPost' && (
          <CommunityPostDetailPage postId={route.postId} onNavigate={navigate} />
        )}

        {route.page === 'affiliateProducts' && (
          <AffiliateProductsPage onNavigate={navigate} />
        )}

        {route.page === 'notFound' && <NotFoundPage onNavigate={navigate} />}
        </Suspense>
        </main>

        <Footer onNavigate={navigate} />
        </div>
      </EngagementProvider>
    </AuthProvider>
  );
}
