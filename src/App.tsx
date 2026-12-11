import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { SeoHead } from './components/SeoHead';
import { VerificationBanner } from './components/VerificationBanner';
import { AuthProvider } from './contexts/AuthContext';
import { EngagementProvider } from './contexts/EngagementContext';
import { GAME_DISCOVERY_CATEGORIES } from './data/demoCatalog';
import { useLiveStreams } from './hooks/useLiveStreams';
import { useVideos } from './hooks/useVideos';
import {
  CountriesDirectoryPage,
  CountryPage,
  CreatorsDirectoryPage,
  GamesDirectoryPage,
  IndividualGamePage,
  LiveStreamsPage,
  NotFoundPage,
  StreamDirectoryPage,
  VideosPage,
} from './pages/CatalogPages';
import { HomePage } from './pages/HomePage';
import type {
  GameDiscoveryCategory,
  LiveStreamFilterState,
  PageRoute,
  StreamFilterState,
  VideoFilterState,
} from './types';
import { parsePathnameToRoute, routeToPath } from './utils/routes';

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
  const [liveFilters, setLiveFilters] =
    useState<LiveStreamFilterState>(INITIAL_LIVE_FILTERS);
  const [videoFilters, setVideoFilters] =
    useState<VideoFilterState>(INITIAL_VIDEO_FILTERS);
  const [selectedGameCategory, setSelectedGameCategory] = useState<
    'All' | GameDiscoveryCategory
  >(() => resolveCategoryFromSearch(window.location.search));

  const liveState = useLiveStreams();
  const videosState = useVideos();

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
      if (route.page === 'live') {
        setLiveFilters((prev) => ({ ...prev, searchQuery: query }));
        return;
      }

      if (route.page === 'videos' || route.page === 'trending') {
        setVideoFilters((prev) => ({ ...prev, searchQuery: query }));
        return;
      }

      setLiveFilters((prev) => ({ ...prev, searchQuery: query }));
      setVideoFilters((prev) => ({ ...prev, searchQuery: query }));
      setFilters((prev) => ({ ...prev, searchQuery: query }));

      if (query && route.page !== 'explore') {
        navigate({ page: 'live' });
      }
    },
    [navigate, route.page]
  );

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

        {route.page === 'live' && (
          <LiveStreamsPage
            liveState={liveState}
            filters={liveFilters}
            onFiltersChange={setLiveFilters}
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
          <Suspense fallback={<RouteFallback />}>
            <WatchPage
              streamId={route.id}
              liveState={liveState}
              videosState={videosState}
              onNavigate={navigate}
              onWatch={handleWatch}
            />
          </Suspense>
        )}

        {route.page === 'about' && (
          <Suspense fallback={<RouteFallback />}>
            <AboutPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'contact' && (
          <Suspense fallback={<RouteFallback />}>
            <ContactPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'privacy' && (
          <Suspense fallback={<RouteFallback />}>
            <PrivacyPolicyPage />
          </Suspense>
        )}

        {route.page === 'terms' && (
          <Suspense fallback={<RouteFallback />}>
            <TermsOfServicePage />
          </Suspense>
        )}

        {route.page === 'login' && (
          <Suspense fallback={<RouteFallback />}>
            <LoginPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'signup' && (
          <Suspense fallback={<RouteFallback />}>
            <SignupPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'forgotPassword' && (
          <Suspense fallback={<RouteFallback />}>
            <ForgotPasswordPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'profile' && (
          <Suspense fallback={<RouteFallback />}>
            <MyProfilePage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'editProfile' && (
          <Suspense fallback={<RouteFallback />}>
            <EditProfilePage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'account' && (
          <Suspense fallback={<RouteFallback />}>
            <AccountPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'publicProfile' && (
          <Suspense fallback={<RouteFallback />}>
            <PublicProfilePage username={route.username} onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'admin' && (
          <Suspense fallback={<RouteFallback />}>
            <AdminDashboardPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'feed' && (
          <Suspense fallback={<RouteFallback />}>
            <PersonalizedFeedPage
              liveState={liveState}
              videosState={videosState}
              onNavigate={navigate}
              onWatch={handleWatch}
            />
          </Suspense>
        )}

        {route.page === 'notifications' && (
          <Suspense fallback={<RouteFallback />}>
            <NotificationsPage onNavigate={navigate} onWatch={handleWatch} />
          </Suspense>
        )}

        {route.page === 'community' && (
          <Suspense fallback={<RouteFallback />}>
            <CommunityHubPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'communityPost' && (
          <Suspense fallback={<RouteFallback />}>
            <CommunityPostDetailPage postId={route.postId} onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'affiliateProducts' && (
          <Suspense fallback={<RouteFallback />}>
            <AffiliateProductsPage onNavigate={navigate} />
          </Suspense>
        )}

        {route.page === 'notFound' && <NotFoundPage onNavigate={navigate} />}
        </main>

        <Footer onNavigate={navigate} />
        </div>
      </EngagementProvider>
    </AuthProvider>
  );
}
