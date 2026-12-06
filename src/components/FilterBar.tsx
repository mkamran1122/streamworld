import { RotateCcw, Search } from 'lucide-react';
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
  const hasActiveFilter =
    filters.searchQuery !== '' ||
    filters.gameSlug !== 'all' ||
    filters.countryCode !== 'all' ||
    filters.language !== 'all' ||
    filters.sortBy !== 'popular';

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {/* Search by title or creator */}
        <div className="relative sm:col-span-2 lg:col-span-2">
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
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        {/* Game selection */}
        <div>
          <select
            value={filters.gameSlug}
            onChange={(e) =>
              onChange({ ...filters, gameSlug: e.target.value })
            }
            aria-label="Filter by game"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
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
        <div>
          <select
            value={filters.countryCode}
            onChange={(e) =>
              onChange({ ...filters, countryCode: e.target.value })
            }
            aria-label="Filter by country"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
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
        <div>
          <select
            value={filters.language}
            onChange={(e) =>
              onChange({ ...filters, language: e.target.value })
            }
            aria-label="Filter by language"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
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
        <div>
          <select
            value={filters.sortBy}
            onChange={(e) =>
              onChange({ ...filters, sortBy: e.target.value as SortOption })
            }
            aria-label="Sort results"
            className="h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="recent">Sort: Recently Started</option>
            <option value="duration">Sort: Longest Duration</option>
          </select>
        </div>
      </div>

      {/* Secondary control row: Live-only toggle & Reset */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {showLiveToggle && (
            <button
              type="button"
              onClick={() =>
                onChange({ ...filters, liveOnly: !filters.liveOnly })
              }
              aria-pressed={filters.liveOnly}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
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
          <span className="text-xs text-slate-500">
            Filter gaming videos by title, country, and language
          </span>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        )}
      </div>
    </div>
  );
}
