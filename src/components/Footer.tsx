import type { MouseEvent } from 'react';
import { Tv } from 'lucide-react';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
}

const FOOTER_LINKS: Array<{ label: string; route: PageRoute }> = [
  { label: 'Live Streams', route: { page: 'live' } },
  { label: 'Videos', route: { page: 'videos' } },
  { label: 'Games', route: { page: 'games' } },
  { label: 'Countries', route: { page: 'countries' } },
  { label: 'Creators', route: { page: 'creators' } },
  { label: 'Explore', route: { page: 'explore' } },
  { label: 'Community', route: { page: 'community' } },
  { label: 'Gaming Gear', route: { page: 'affiliateProducts' } },
  { label: 'About', route: { page: 'about' } },
  { label: 'Contact', route: { page: 'contact' } },
  { label: 'Privacy', route: { page: 'privacy' } },
  { label: 'Terms', route: { page: 'terms' } },
  { label: 'Affiliate Disclosure', route: { page: 'affiliateDisclosure' } },
];

export function Footer({ onNavigate }: FooterProps) {
  const linkProps = (route: PageRoute) => ({
    href: routeToPath(route),
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onNavigate(route);
    },
    className:
      'inline-flex min-h-[34px] items-center text-xs text-slate-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:min-h-[28px] sm:text-sm',
  });

  return (
    <footer className="mt-6 border-t border-white/[0.08] bg-[#07090E] sm:mt-12">
      <div className="mx-auto max-w-7xl px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:gap-x-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'home' });
              }}
              className="inline-flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white sm:h-7 sm:w-7">
                <Tv className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              </span>
              <span className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                StreamWorld
              </span>
            </a>
            <span className="text-xs text-slate-500" aria-hidden="true">
              ·
            </span>
            <p className="text-[11px] text-slate-400 sm:text-xs">Your Gaming Community</p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-1.5">
              {FOOTER_LINKS.map((item) => (
                <li key={item.label}>
                  <a {...linkProps(item.route)}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-3 border-t border-white/[0.06] pt-3 sm:mt-4 sm:pt-3.5">
          <p className="text-[11px] text-slate-500 sm:text-xs">
            © 2026 StreamWorld. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
