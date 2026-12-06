import { RotateCcw, Search } from 'lucide-react';
import type { LiveSortOption, LiveStreamFilterState } from '../types';

interface LiveFilterBarProps {
  filters: LiveStreamFilterState;
  categories: string[];
  showGeneralOption?: boolean;
  onChange: (next: LiveStreamFilterState) => void;
  onReset: () => void;
}

export function LiveFilterBar({
  filters,
  categories,
  showGeneralOption = false,
  onChange,
  onReset,
}: LiveFilterBarProps) {
  const hasActiveFilter =
    filters.searchQuery !== '' ||
    filters.gameCategory !== 'all' ||
    filters.sortBy !== 'latest_discovery';

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Search by title or channel */}
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.searchQuery}
            onChange={(e) =>
              onChange({ ...filters, searchQuery: e.target.value })
            }
            placeholder="Search live streams by title or channel..."
            aria-label="Search live streams by title or channel"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        {/* Game category selection */}
        <div>
          <select
            value={filters.gameCategory}
            onChange={(e) =>
              onChange({ ...filters, gameCategory: e.target.value })
            }
            aria-label="Filter live streams by game category"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="all">All Game Categories</option>
            {showGeneralOption && (
              <option value="__general__">General Gaming</option>
            )}
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Sorting */}
        <div>
          <select
            value={filters.sortBy}
            onChange={(e) =>
              onChange({ ...filters, sortBy: e.target.value as LiveSortOption })
            }
            aria-label="Sort live streams"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="latest_discovery">Sort: Latest Discovery</option>
            <option value="latest_published">Sort: Latest Published</option>
            <option value="title_asc">Sort: Title (A–Z)</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
        <span className="text-xs text-slate-400">
          Showing active gaming livestreams
        </span>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        )}
      </div>
    </div>
  );
}
