import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  Edit3,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Tv,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useEngagement } from '../contexts/EngagementContext';
import type { PageRoute } from '../types';
import { formatRelativeTimestamp } from '../utils/format';
import { routeToPath } from '../utils/routes';

interface NavbarProps {
  currentRoute: PageRoute;
  searchQuery: string;
  onNavigate: (route: PageRoute) => void;
  onSearchSubmit: (query: string) => void;
}

const NAV_ITEMS: Array<{
  label: string;
  route: PageRoute;
  matchPages: string[];
  featured?: boolean;
}> = [
  { label: 'Home', route: { page: 'home' }, matchPages: ['home'] },
  { label: 'Live Streams', route: { page: 'live' }, matchPages: ['live'] },
  { label: 'Trending', route: { page: 'videos' }, matchPages: ['videos', 'trending'] },
  { label: 'Games', route: { page: 'games' }, matchPages: ['games', 'game'] },
  {
    label: 'Community',
    route: { page: 'community' },
    matchPages: ['community', 'communityPost'],
  },
  {
    label: 'Explore',
    route: { page: 'explore' },
    matchPages: ['explore', 'countries', 'country', 'creators'],
  },
  {
    label: 'Gaming Gear',
    route: { page: 'affiliateProducts' },
    matchPages: ['affiliateProducts'],
    featured: true,
  },
];

function UserAvatarChip({
  photoURL,
  name,
}: {
  photoURL?: string;
  name: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'SW';

  if (photoURL && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={`${name} avatar`}
        width={28}
        height={28}
        decoding="async"
        onError={() => setImgFailed(true)}
        className="h-7 w-7 rounded-md border border-white/15 object-cover lg:h-6 lg:w-6 lg:rounded-full"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-violet-600 to-blue-600 text-xs font-bold text-white lg:h-6 lg:w-6 lg:rounded-full lg:bg-none lg:bg-violet-600 lg:text-[11px]"
    >
      {initials}
    </span>
  );
}

export function Navbar({
  currentRoute,
  searchQuery,
  onNavigate,
  onSearchSubmit,
}: NavbarProps) {
  const { user, profile, isAdmin, authLoading, signOut } = useAuth();
  const {
    notifications,
    unreadCount,
    markNotificationAsRead,
    markAllRead,
    removeNotification,
  } = useEngagement();
  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const moreContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    if (!accountMenuOpen && !notifMenuOpen && !moreMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifMenuOpen(false);
      }
      if (
        moreContainerRef.current &&
        !moreContainerRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setNotifMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen, notifMenuOpen, moreMenuOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftQuery.trim());
    setMobileOpen(false);
    setMobileSearchOpen(false);
  };

  const handleNavClick = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
    setMobileSearchOpen(false);
    setAccountMenuOpen(false);
    setNotifMenuOpen(false);
    setMoreMenuOpen(false);
  };

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setNotifMenuOpen(false);
    setMoreMenuOpen(false);
    setMobileOpen(false);
    await signOut();
    onNavigate({ page: 'home' });
  };

  const displayName =
    profile?.displayName || profile?.username || user?.displayName || 'Account';
  const avatarUrl = profile?.photoURL || user?.photoURL || '';

  const desktopMainItems = NAV_ITEMS.filter((item) => item.label !== 'Gaming Gear');
  const primaryLgItems = desktopMainItems.filter(
    (item) => item.label !== 'Community' && item.label !== 'Explore'
  );
  const secondaryLgItems = desktopMainItems.filter(
    (item) => item.label === 'Community' || item.label === 'Explore'
  );
  const gamingGearItem = NAV_ITEMS.find((item) => item.label === 'Gaming Gear');
  const isSecondaryLgActive = secondaryLgItems.some((item) =>
    item.matchPages.includes(currentRoute.page)
  );
  const isGamingGearActive = gamingGearItem
    ? gamingGearItem.matchPages.includes(currentRoute.page)
    : false;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090B10]/95 backdrop-blur-md lg:bg-[#090B10]/90 lg:backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3.5 sm:h-16 sm:gap-3 sm:px-6 lg:h-[68px] lg:gap-4 lg:px-6 xl:gap-8 xl:px-8">
        {/* Group 1: Logo + Main Menu */}
        <div className="flex min-w-0 items-center lg:gap-3 xl:gap-7">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick({ page: 'home' });
            }}
            className="flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:min-h-[44px] sm:gap-2.5"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white sm:h-8 sm:w-8 lg:ring-1 lg:ring-white/15">
              <Tv className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
              StreamWorld
            </span>
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center lg:flex"
          >
            {/* Compact Desktop (1024px–1279px): primary menu links + More dropdown */}
            <div className="flex items-center gap-0.5 xl:hidden">
              {primaryLgItems.map((item) => {
                const isActive = item.matchPages.includes(currentRoute.page);
                return (
                  <a
                    key={item.label}
                    href={routeToPath(item.route)}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.route);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative shrink-0 whitespace-nowrap rounded-lg px-1.5 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                      isActive
                        ? 'bg-white/[0.06] text-white'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-1.5 bottom-0.5 h-[2px] rounded-full bg-violet-400"
                      />
                    )}
                  </a>
                );
              })}

              <div ref={moreContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen((prev) => !prev);
                    setAccountMenuOpen(false);
                    setNotifMenuOpen(false);
                  }}
                  aria-expanded={moreMenuOpen}
                  aria-haspopup="menu"
                  className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    isSecondaryLgActive || moreMenuOpen
                      ? 'bg-white/[0.06] text-white'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  <span>More</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
                      moreMenuOpen ? 'rotate-180 text-white' : ''
                    }`}
                    aria-hidden="true"
                  />
                  {isSecondaryLgActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1.5 bottom-0.5 h-[2px] rounded-full bg-violet-400"
                    />
                  )}
                </button>

                {moreMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Additional navigation"
                    className="absolute right-0 mt-2 w-44 rounded-xl border border-white/10 bg-[#10141F]/95 p-1.5 shadow-2xl backdrop-blur-xl"
                  >
                    {secondaryLgItems.map((item) => {
                      const isActive = item.matchPages.includes(currentRoute.page);
                      return (
                        <a
                          key={item.label}
                          role="menuitem"
                          href={routeToPath(item.route)}
                          onClick={(e) => {
                            e.preventDefault();
                            handleNavClick(item.route);
                          }}
                          aria-current={isActive ? 'page' : undefined}
                          className={`flex min-h-[36px] items-center justify-between rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                            isActive
                              ? 'bg-violet-500/15 text-white'
                              : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          <span>{item.label}</span>
                          {isActive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" aria-hidden="true" />
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Full Desktop (1280px+): all 6 main navigation links */}
            <div className="hidden items-center gap-0.5 xl:flex">
              {desktopMainItems.map((item) => {
                const isActive = item.matchPages.includes(currentRoute.page);
                return (
                  <a
                    key={item.label}
                    href={routeToPath(item.route)}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.route);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative shrink-0 whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                      isActive
                        ? 'bg-white/[0.06] text-white'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-0.5 h-[2px] rounded-full bg-violet-400"
                      />
                    )}
                  </a>
                );
              })}
            </div>

            {/* Highlighted Animated Gaming Gear in Main Menu (with breathing space) */}
            {gamingGearItem && (
              <a
                href={routeToPath(gamingGearItem.route)}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(gamingGearItem.route);
                }}
                aria-current={isGamingGearActive ? 'page' : undefined}
                className="sw-gaming-btn group ml-2 inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg text-[13px] font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 xl:ml-3.5 xl:h-9"
              >
                <span
                  className={`relative z-10 flex h-full w-full items-center gap-1.5 rounded-[6.5px] px-2.5 transition-colors duration-150 xl:px-3 ${
                    isGamingGearActive
                      ? 'bg-[#171936]/95 text-white'
                      : 'bg-[#0E1322]/95 text-slate-100 group-hover:bg-[#141A31]/95 group-hover:text-white'
                  }`}
                >
                  <ShoppingBag
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110 group-hover:-rotate-6 ${
                      isGamingGearActive ? 'text-cyan-300' : 'text-violet-300 group-hover:text-cyan-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{gamingGearItem.label}</span>
                </span>
              </a>
            )}
          </nav>
        </div>

        {/* Right: Search + Notifications + User Profile */}
        <div className="flex shrink-0 items-center justify-end gap-2 lg:gap-2.5">
          <form
            onSubmit={handleSubmit}
            className="relative hidden sm:block sm:w-48 md:w-52 lg:w-36 xl:w-48"
          >
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 lg:left-3.5 lg:h-3.5 lg:w-3.5"
              aria-hidden="true"
            />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => {
                setDraftQuery(e.target.value);
                if (e.target.value === '') {
                  onSearchSubmit('');
                }
              }}
              placeholder="Search games, streams..."
              aria-label="Search games, streams, or creators"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#111624] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 transition-colors duration-150 focus:border-violet-500 focus:outline-none lg:h-9 lg:rounded-full lg:bg-[#111624]/90 lg:pr-3.5 lg:pl-9 lg:text-[13px] lg:hover:border-white/15 lg:focus:border-violet-400/60 lg:focus:bg-[#141A2B]"
            />
          </form>

          {/* Mobile Search Toggle (<640px) */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setMobileOpen(false);
              setNotifMenuOpen(false);
            }}
            aria-label={mobileSearchOpen ? 'Close search bar' : 'Search streams and games'}
            aria-expanded={mobileSearchOpen}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors sm:hidden ${
              mobileSearchOpen
                ? 'border-violet-500/50 bg-violet-600/20 text-white'
                : 'border-white/10 bg-[#111624] text-slate-200 hover:bg-[#192033]'
            }`}
          >
            {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          {/* Notification Bell (visible on mobile & desktop when signed in) */}
          {!authLoading && user && (
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifMenuOpen((prev) => !prev);
                  setAccountMenuOpen(false);
                  setMoreMenuOpen(false);
                  setMobileOpen(false);
                  setMobileSearchOpen(false);
                }}
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : 'Notifications'
                }
                aria-expanded={notifMenuOpen}
                aria-haspopup="menu"
                className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#111624] text-slate-200 transition-colors hover:border-white/20 hover:bg-[#171E30] hover:text-white lg:h-9 lg:w-9 lg:rounded-full lg:bg-[#111624]/90"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="tabular-nums absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifMenuOpen && (
                <div
                  role="menu"
                  aria-label="Recent notifications"
                  className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-white/10 bg-[#10141F] p-2 shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] px-2.5 py-2">
                    <span className="font-display text-xs font-bold text-white">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllRead()}
                        className="inline-flex min-h-[32px] items-center gap-1 px-1.5 text-[11px] font-medium text-violet-300 hover:text-violet-200"
                      >
                        <CheckCheck className="h-3 w-3" aria-hidden="true" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 space-y-1 overflow-y-auto py-1.5">
                    {notifications.length > 0 ? (
                      notifications.slice(0, 5).map((n) => (
                        <div
                          key={n.id}
                          className={`flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 ${
                            n.read ? 'hover:bg-white/[0.04]' : 'bg-violet-600/10 hover:bg-violet-600/15'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!n.read) void markNotificationAsRead(n.id, true);
                              setNotifMenuOpen(false);
                              if (n.videoId) {
                                onNavigate({ page: 'watch', id: n.videoId });
                              } else if (n.type === 'account') {
                                onNavigate({ page: 'account' });
                              } else {
                                onNavigate({ page: 'notifications' });
                              }
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="line-clamp-1 text-xs font-semibold text-white">
                              {n.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-300">
                              {n.message}
                            </p>
                            {n.createdAtIso && (
                              <p className="mt-1 text-[10px] text-slate-500">
                                {formatRelativeTimestamp(new Date(n.createdAtIso))}
                              </p>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeNotification(n.id)}
                            aria-label="Delete notification"
                            className="shrink-0 rounded p-1.5 text-slate-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="px-3 py-5 text-center text-xs text-slate-400">
                        No notifications yet.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-white/[0.08] pt-1.5">
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'notifications' })}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick({ page: 'notifications' });
                      }}
                      className="flex min-h-[40px] items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-semibold text-violet-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      Open Notification Center
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Desktop Auth Controls */}
          <div className="hidden items-center gap-2 md:flex">
            {authLoading ? (
              <div
                aria-hidden="true"
                className="h-10 w-28 animate-pulse rounded-lg border border-white/[0.06] bg-[#111624] lg:h-9 lg:rounded-full"
              />
            ) : user ? (
              <div ref={menuContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen((prev) => !prev);
                    setNotifMenuOpen(false);
                    setMoreMenuOpen(false);
                  }}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-[#111624] px-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-white/20 hover:bg-[#171E30] lg:h-9 lg:rounded-full lg:bg-[#111624]/90 lg:pr-3 lg:pl-1.5 lg:text-[13px]"
                >
                  <UserAvatarChip photoURL={avatarUrl} name={displayName} />
                  <span className="max-w-[84px] truncate lg:max-w-[76px] xl:max-w-[96px]">{displayName}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform lg:h-3.5 lg:w-3.5 ${
                      accountMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-[#10141F] p-1.5 shadow-xl"
                  >
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'feed' })}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick({ page: 'feed' });
                      }}
                      className="flex min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <Sparkles className="h-4 w-4 text-violet-400" aria-hidden="true" />
                      For You Feed
                    </a>
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'notifications' })}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick({ page: 'notifications' });
                      }}
                      className="flex min-h-[38px] items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell className="h-4 w-4 text-blue-400" aria-hidden="true" />
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <span className="tabular-nums rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </a>
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'profile' })}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick({ page: 'profile' });
                      }}
                      className="flex min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <User className="h-4 w-4 text-violet-400" aria-hidden="true" />
                      My Profile
                    </a>
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'editProfile' })}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick({ page: 'editProfile' });
                      }}
                      className="flex min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <Edit3 className="h-4 w-4 text-blue-400" aria-hidden="true" />
                      Edit Profile
                    </a>
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'account' })}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick({ page: 'account' });
                      }}
                      className="flex min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <Settings className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      My Account
                    </a>
                    {isAdmin && (
                      <a
                        role="menuitem"
                        href={routeToPath({ page: 'admin' })}
                        onClick={(e) => {
                          e.preventDefault();
                          handleNavClick({ page: 'admin' });
                        }}
                        className="flex min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-violet-300 transition-colors hover:bg-violet-500/15 hover:text-white"
                      >
                        <ShieldCheck className="h-4 w-4 text-violet-400" aria-hidden="true" />
                        Admin Dashboard
                      </a>
                    )}
                    <div className="my-1 border-t border-white/[0.08]" />
                    <button
                      role="menuitem"
                      type="button"
                      onClick={handleSignOut}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <a
                  href={routeToPath({ page: 'login' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'login' });
                  }}
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-lg border border-white/10 bg-[#111624] px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#192033] hover:text-white lg:h-9 lg:rounded-full lg:bg-[#111624]/90 lg:px-3.5 lg:hover:border-white/20"
                >
                  Login
                </a>
                <a
                  href={routeToPath({ page: 'signup' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'signup' });
                  }}
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95 lg:h-9 lg:rounded-full lg:bg-none lg:bg-violet-600 lg:px-4 lg:transition-colors lg:hover:bg-violet-500 lg:hover:opacity-100"
                >
                  Sign Up
                </a>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileOpen((prev) => !prev);
              setMobileSearchOpen(false);
              setNotifMenuOpen(false);
            }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111624] text-slate-200 transition-colors hover:bg-[#192033] sm:h-11 sm:w-11 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Search Bar (<640px) */}
      {mobileSearchOpen && (
        <div className="border-t border-white/[0.08] bg-[#0C0F17] px-3.5 py-2.5 sm:hidden">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={mobileSearchInputRef}
                type="search"
                value={draftQuery}
                onChange={(e) => {
                  setDraftQuery(e.target.value);
                  if (e.target.value === '') {
                    onSearchSubmit('');
                  }
                }}
                placeholder="Search games, streams, creators..."
                aria-label="Search games, streams, or creators"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#111624] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
            >
              Go
            </button>
          </form>
        </div>
      )}

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-white/[0.08] bg-[#0C0F17] px-3.5 py-2.5 sm:max-h-[calc(100dvh-4rem)] sm:px-4 sm:py-3 lg:hidden">
          <form onSubmit={handleSubmit} className="mb-3 flex items-center gap-2 sm:hidden">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={draftQuery}
                onChange={(e) => {
                  setDraftQuery(e.target.value);
                  if (e.target.value === '') {
                    onSearchSubmit('');
                  }
                }}
                placeholder="Search games, streams, creators..."
                aria-label="Search in menu"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#111624] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-500"
            >
              Go
            </button>
          </form>

          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = item.matchPages.includes(currentRoute.page);
              if (item.featured) {
                return (
                  <a
                    key={item.label}
                    href={routeToPath(item.route)}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.route);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 text-left text-sm font-semibold transition-colors ${
                      isActive
                        ? 'border-violet-400/60 bg-violet-600/25 text-white'
                        : 'border-violet-500/35 bg-violet-500/10 text-violet-100 hover:bg-violet-500/20'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShoppingBag
                        className="h-4 w-4 text-violet-300"
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    {isActive && (
                      <span className="text-xs font-medium text-violet-300">Active</span>
                    )}
                  </a>
                );
              }
              return (
                <a
                  key={item.label}
                  href={routeToPath(item.route)}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.route);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center justify-between rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-violet-600/15 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="text-xs font-medium text-violet-400">Active</span>
                  )}
                </a>
              );
            })}

            <div className="my-2 border-t border-white/[0.08]" />

            {authLoading ? (
              <div className="h-11 animate-pulse rounded-lg bg-white/5" />
            ) : user ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 px-3 py-2">
                  <UserAvatarChip photoURL={avatarUrl} name={displayName} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {displayName}
                    </p>
                    {profile?.username && (
                      <p className="truncate text-xs text-violet-300">
                        @{profile.username}
                      </p>
                    )}
                  </div>
                </div>
                <a
                  href={routeToPath({ page: 'feed' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'feed' });
                  }}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  <Sparkles className="h-4 w-4 text-violet-400" />
                  For You Feed
                </a>
                <a
                  href={routeToPath({ page: 'notifications' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'notifications' });
                  }}
                  className="flex min-h-[44px] items-center justify-between gap-2.5 rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-blue-400" />
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="tabular-nums rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </a>
                <a
                  href={routeToPath({ page: 'profile' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'profile' });
                  }}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  <User className="h-4 w-4 text-violet-400" />
                  My Profile
                </a>
                <a
                  href={routeToPath({ page: 'editProfile' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'editProfile' });
                  }}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  <Edit3 className="h-4 w-4 text-blue-400" />
                  Edit Profile
                </a>
                <a
                  href={routeToPath({ page: 'account' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'account' });
                  }}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  My Account
                </a>
                {isAdmin && (
                  <a
                    href={routeToPath({ page: 'admin' })}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick({ page: 'admin' });
                    }}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-violet-300 hover:bg-violet-500/15"
                  >
                    <ShieldCheck className="h-4 w-4 text-violet-400" />
                    Admin Dashboard
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <a
                  href={routeToPath({ page: 'login' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'login' });
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-sm font-semibold text-slate-100"
                >
                  Login
                </a>
                <a
                  href={routeToPath({ page: 'signup' })}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick({ page: 'signup' });
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 text-sm font-semibold text-white"
                >
                  Sign Up
                </a>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
