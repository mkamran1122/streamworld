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
    <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {/* Search by title or channel */}
        <div className="relative col-span-2">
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
            placeholder="Search live streams or channel..."
            aria-label="Search live streams by title or channel"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:text-sm"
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
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:px-3 sm:text-sm"
          >
            <option value="all">All Categories</option>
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
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:px-3 sm:text-sm"
          >
            <option value="latest_discovery">Latest Discovery</option>
            <option value="latest_published">Latest Published</option>
            <option value="title_asc">Title (A–Z)</option>
          </select>
        </div>
      </div>

      <div
        className={`${
          hasActiveFilter ? 'mt-2.5 flex border-t border-white/[0.06] pt-2.5' : 'hidden sm:mt-3 sm:flex sm:border-t sm:border-white/[0.06] sm:pt-3'
        } flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between`}
      >
        <span className="hidden text-xs text-slate-400 sm:inline">
          Showing active gaming livestreams
        </span>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white sm:min-h-[34px] sm:w-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        )}
      </div>
    </div>
  );
}
