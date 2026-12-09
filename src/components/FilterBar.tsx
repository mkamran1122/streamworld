import { useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type {
  CountryInfo,
  GameCategory,
  SortOption,
  StreamFilterState,
} from '../types';

interface FilterBarProps {
  filters: StreamFilterState;
  games: GameCategory[];
  countries: CountryInfo[];
  languages: string[];
  showLiveToggle?: boolean;
  onChange: (next: StreamFilterState) => void;
  onReset: () => void;
}

export function FilterBar({
  filters,
  games,
  countries,
  languages,
  showLiveToggle = true,
  onChange,
  onReset,
}: FilterBarProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeSelectCount =
    (filters.gameSlug !== 'all' ? 1 : 0) +
    (filters.countryCode !== 'all' ? 1 : 0) +
    (filters.language !== 'all' ? 1 : 0) +
    (filters.sortBy !== 'popular' ? 1 : 0);

  const hasActiveFilter =
    filters.searchQuery !== '' ||
    activeSelectCount > 0 ||
    filters.liveOnly;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-6">
        {/* Search by title or creator + mobile Filter toggle */}
        <div className="col-span-2 flex items-center gap-2 lg:col-span-2">
          <div className="relative flex-1">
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
              placeholder="Filter by title or creator..."
              aria-label="Filter by stream title or creator"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors sm:hidden ${
              mobileFiltersOpen || activeSelectCount > 0
                ? 'border-violet-500/50 bg-violet-600/20 text-white'
                : 'border-white/10 bg-[#090B10] text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters</span>
            {activeSelectCount > 0 && (
              <span className="tabular-nums rounded bg-violet-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeSelectCount}
              </span>
            )}
          </button>
        </div>

        {/* Game selection */}
        <div className={mobileFiltersOpen ? 'block' : 'hidden sm:block'}>
          <select
            value={filters.gameSlug}
            onChange={(e) =>
              onChange({ ...filters, gameSlug: e.target.value })
            }
            aria-label="Filter by game"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:px-3 sm:text-sm"
          >
            <option value="all">All Games</option>
            {games.map((game) => (
              <option key={game.slug} value={game.slug}>
                {game.name}
              </option>
            ))}
          </select>
        </div>

        {/* Country selection */}
        <div className={mobileFiltersOpen ? 'block' : 'hidden sm:block'}>
          <select
            value={filters.countryCode}
            onChange={(e) =>
              onChange({ ...filters, countryCode: e.target.value })
            }
            aria-label="Filter by country"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:px-3 sm:text-sm"
          >
            <option value="all">All Countries</option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
        </div>

        {/* Language selection */}
        <div className={mobileFiltersOpen ? 'block' : 'hidden sm:block'}>
          <select
            value={filters.language}
            onChange={(e) =>
              onChange({ ...filters, language: e.target.value })
            }
            aria-label="Filter by language"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:px-3 sm:text-sm"
          >
            <option value="all">All Languages</option>
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        {/* Popularity sorting */}
        <div className={mobileFiltersOpen ? 'block' : 'hidden sm:block'}>
          <select
            value={filters.sortBy}
            onChange={(e) =>
              onChange({ ...filters, sortBy: e.target.value as SortOption })
            }
            aria-label="Sort results"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none sm:px-3 sm:text-sm"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="recent">Sort: Recently Started</option>
            <option value="duration">Sort: Longest Duration</option>
          </select>
        </div>
      </div>

      {/* Secondary control row: Live-only toggle & Reset */}
      <div
        className={`${
          showLiveToggle || hasActiveFilter || mobileFiltersOpen
            ? 'mt-2.5 flex border-t border-white/[0.06] pt-2.5'
            : 'hidden sm:mt-3 sm:flex sm:border-t sm:border-white/[0.06] sm:pt-3'
        } flex-wrap items-center justify-between gap-2 sm:mt-3 sm:pt-3`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {showLiveToggle && (
            <button
              type="button"
              onClick={() =>
                onChange({ ...filters, liveOnly: !filters.liveOnly })
              }
              aria-pressed={filters.liveOnly}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                filters.liveOnly
                  ? 'border-violet-500/60 bg-violet-600/20 text-white'
                  : 'border-white/10 bg-[#090B10] text-slate-300 hover:text-white'
              }`}
            >
              <span>Live Only</span>
              <span className="text-[11px] text-slate-400">
                {filters.liveOnly ? 'On' : 'Off'}
              </span>
            </button>
          )}
          <span className="hidden text-xs text-slate-400 sm:inline">
            Filter gaming videos by title, country, and language
          </span>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        )}
      </div>
    </div>
  );
}
