import { Tv } from 'lucide-react';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const linkProps = (route: PageRoute) => ({
    href: routeToPath(route),
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onNavigate(route);
    },
    className: 'inline-flex min-h-[36px] items-center py-0.5 transition-colors hover:text-white sm:min-h-[28px]',
  });

  return (
    <footer className="mt-10 border-t border-white/[0.08] bg-[#07090E] sm:mt-20">
      <div className="mx-auto max-w-7xl px-3.5 py-7 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-2 gap-6 sm:gap-8 md:grid-cols-4 md:gap-10">
          <div className="col-span-2">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'home' });
              }}
              className="inline-flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white">
                <Tv className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                StreamWorld
              </span>
            </a>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-slate-400 sm:mt-3 sm:text-sm">
              One Platform. Every Game. Live Around the World. Discover live gaming
              broadcasts, stream replays, trending videos, popular game hubs, and
              international gaming creators in one place.
            </p>
          </div>

          <div>
            <h2 className="font-display text-sm font-semibold text-white">Discover</h2>
            <ul className="mt-2.5 space-y-1 text-xs text-slate-400 sm:mt-3 sm:text-sm">
              <li>
                <a {...linkProps({ page: 'home' })}>Home</a>
              </li>
              <li>
                <a {...linkProps({ page: 'live' })}>Live Streams</a>
              </li>
              <li>
                <a {...linkProps({ page: 'videos' })}>Gaming Videos</a>
              </li>
              <li>
                <a {...linkProps({ page: 'games' })}>Games Directory</a>
              </li>
              <li>
                <a {...linkProps({ page: 'community' })}>Community Hub</a>
              </li>
              <li>
                <a {...linkProps({ page: 'countries' })}>Browse by Country</a>
              </li>
              <li>
                <a {...linkProps({ page: 'creators' })}>Gaming Creators</a>
              </li>
              <li>
                <a {...linkProps({ page: 'affiliateProducts' })}>Gaming Gear</a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-display text-sm font-semibold text-white">Platform</h2>
            <ul className="mt-2.5 space-y-1 text-xs text-slate-400 sm:mt-3 sm:text-sm">
              <li>
                <a {...linkProps({ page: 'about' })}>About StreamWorld</a>
              </li>
              <li>
                <a {...linkProps({ page: 'contact' })}>Contact</a>
              </li>
              <li>
                <a {...linkProps({ page: 'privacy' })}>Privacy Policy</a>
              </li>
              <li>
                <a {...linkProps({ page: 'terms' })}>Terms of Service</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 border-t border-white/[0.06] pt-5 text-xs text-slate-500 sm:mt-10 sm:flex-row sm:items-center sm:gap-3 sm:pt-6">
          <p>© {new Date().getFullYear()} StreamWorld. Global Gaming Discovery.</p>
          <p>One Platform. Every Game. Live Around the World.</p>
        </div>
      </div>
    </footer>
  );
}
