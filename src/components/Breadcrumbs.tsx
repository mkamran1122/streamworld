import { ChevronRight } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { PageRoute } from '../types';
import { parsePathnameToRoute } from '../utils/routes';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[];
  onNavigate?: (route: PageRoute) => void;
  className?: string;
}

export function Breadcrumbs({
  items,
  onNavigate,
  className = '',
}: BreadcrumbsProps) {
  if (items.length === 0) {
    return null;
  }

  const handleClick = (item: BreadcrumbItem) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      !onNavigate ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    onNavigate(parsePathnameToRoute(item.path));
  };

  return (
    <nav aria-label="Breadcrumb" className={className || undefined}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-400 sm:text-xs">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li
              key={`${item.path}-${idx}`}
              className="inline-flex min-w-0 items-center gap-1.5"
            >
              {idx > 0 && (
                <ChevronRight
                  className="h-3 w-3 shrink-0 text-slate-600 sm:h-3.5 sm:w-3.5"
                  aria-hidden="true"
                />
              )}
              {isLast ? (
                <span aria-current="page" className="font-medium text-slate-200">
                  {item.name}
                </span>
              ) : (
                <a
                  href={item.path}
                  onClick={handleClick(item)}
                  className="transition-colors hover:text-white"
                >
                  {item.name}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
