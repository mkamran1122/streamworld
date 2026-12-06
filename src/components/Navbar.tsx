import { useEffect, useState, type FormEvent } from 'react';
import { Menu, Search, Tv, X } from 'lucide-react';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

interface NavbarProps {
  currentRoute: PageRoute;
  searchQuery: string;
  onNavigate: (route: PageRoute) => void;
  onSearchSubmit: (query: string) => void;
}

const NAV_ITEMS: Array<{ label: string; route: PageRoute; matchPages: string[] }> = [
  { label: 'Home', route: { page: 'home' }, matchPages: ['home'] },
  { label: 'Live Streams', route: { page: 'live' }, matchPages: ['live'] },
  { label: 'Trending', route: { page: 'videos' }, matchPages: ['videos', 'trending'] },
  { label: 'Games', route: { page: 'games' }, matchPages: ['games', 'game'] },
  {
    label: 'Explore',
    route: { page: 'explore' },
    matchPages: ['explore', 'countries', 'country', 'creators'],
  },
];

export function Navbar({
  currentRoute,
  searchQuery,
  onNavigate,
  onSearchSubmit,
}: NavbarProps) {
  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setDraftQuery(searchQuery);
  }, [searchQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftQuery.trim());
    setMobileOpen(false);
  };

  const handleNavClick = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090B10]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick({ page: 'home' });
          }}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white">
            <Tv className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            StreamWorld
          </span>
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {NAV_ITEMS.map((item) => {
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
                className={`relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Prominent search bar + mobile drawer toggle */}
        <div className="flex flex-1 items-center justify-end gap-2 md:max-w-xs lg:max-w-sm">
          <form onSubmit={handleSubmit} className="relative w-full max-w-[260px] sm:max-w-xs">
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
              aria-label="Search games, streams, or creators"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#111624] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 transition-colors duration-150 focus:border-violet-500 focus:outline-none"
            />
          </form>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111624] text-slate-200 transition-colors hover:bg-[#192033] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#0C0F17] px-4 py-3 md:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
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
          </nav>
        </div>
      )}
    </header>
  );
}
