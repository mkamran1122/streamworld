import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Info,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { AffiliateProductCard } from '../components/AffiliateProductCard';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import {
  AFFILIATE_NETWORKS,
  fetchPublishedAffiliateProducts,
} from '../services/affiliateProductService';
import type { AffiliateNetwork, AffiliateProductItem } from '../types';

export function AffiliateProductsPage() {
  const [products, setProducts] = useState<AffiliateProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedNetwork, setSelectedNetwork] = useState<'All' | AffiliateNetwork>('All');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPublishedAffiliateProducts(60);
      setProducts(items);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const item of products) {
      if (item.category) unique.add(item.category);
    }
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedNetwork !== 'All' && item.network !== selectedNetwork) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.title} ${item.description} ${item.category} ${item.network} ${item.targetRegion} ${item.tags.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [products, searchQuery, selectedCategory, selectedNetwork]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'All' ||
    selectedNetwork !== 'All';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedNetwork('All');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-white/[0.08] pb-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Gaming Hardware &amp; Accessories
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Gaming Gear
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Discover gaming accessories, hardware and gear worth checking out.
            </p>
          </div>
          {!loading && !error && (
            <p className="tabular-nums text-xs font-medium text-slate-400">
              Showing {filteredProducts.length} of {products.length} products
            </p>
          )}
        </div>

        <div
          role="note"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#10141F] px-4 py-3 text-xs leading-relaxed text-slate-300"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-blue-400"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-white">Affiliate Disclosure:</strong>{' '}
            StreamWorld may earn an affiliate commission on qualifying purchases made
            through product links on this page at no additional cost to you. Prices and
            availability are provided for reference and may vary on the retailer site.
          </span>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search gaming gear, categories, or tags..."
              aria-label="Search gaming gear"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#10141F] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="affiliate-network-filter" className="sr-only">
              Filter by store
            </label>
            <select
              id="affiliate-network-filter"
              value={selectedNetwork}
              onChange={(e) =>
                setSelectedNetwork(e.target.value as 'All' | AffiliateNetwork)
              }
              className="h-10 rounded-lg border border-white/10 bg-[#10141F] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
            >
              <option value="All">All Retailers</option>
              {AFFILIATE_NETWORKS.map((net) => (
                <option key={net} value={net}>
                  {net}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        {categories.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter gaming gear by category"
            className="flex flex-wrap gap-2"
          >
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'border border-white/10 bg-[#10141F] text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Grid States */}
      <div className="mt-7">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F]"
              >
                <div className="aspect-[4/3] animate-pulse bg-white/[0.05]" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.06]" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-3 w-full animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
            <AlertCircle
              className="mx-auto h-8 w-8 text-rose-400"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-base font-bold text-white">
              Unable to Load Products
            </h2>
            <p className="mt-1 text-xs text-rose-200">{error}</p>
            <button
              type="button"
              onClick={() => void loadProducts()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try Again
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-12 text-center">
            <Package
              className="mx-auto h-10 w-10 text-slate-600"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-lg font-bold text-white">
              No Gaming Gear Published Yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
              Check back soon for curated gaming peripherals, hardware deals, and
              creator gear recommendations.
            </p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-10 text-center">
            <Search
              className="mx-auto h-8 w-8 text-slate-600"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-base font-bold text-white">
              No Matching Products Found
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Try adjusting your search keywords or selected retailer/category filter.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <AffiliateProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
