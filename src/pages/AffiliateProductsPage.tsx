import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { AffiliateProductCard } from '../components/AffiliateProductCard';
import {
  CategoryProductCarousel,
  type DynamicCategoryGroup,
} from '../components/CategoryProductCarousel';
import { SeoHead } from '../components/SeoHead';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import {
  AFFILIATE_NETWORKS,
  fetchPublishedAffiliateProducts,
} from '../services/affiliateProductService';
import type { AffiliateNetwork, AffiliateProductItem, PageRoute } from '../types';
import { routeToPath } from '../utils/routes';
import { GAMING_GEAR_FAQS } from '../utils/seo';

interface AffiliateProductsPageProps {
  onNavigate?: (route: PageRoute) => void;
}

function groupProductsByCategory(items: AffiliateProductItem[]): DynamicCategoryGroup[] {
  const seenIds = new Set<string>();
  const buckets = new Map<string, DynamicCategoryGroup>();

  for (const item of items) {
    if (item.status !== 'published') continue;
    if (!item.id || seenIds.has(item.id)) continue;

    const label = item.category.trim();
    if (!label) continue;

    const key = label.toLowerCase();
    seenIds.add(item.id);

    const existing = buckets.get(key);
    if (existing) {
      existing.products.push(item);
    } else {
      buckets.set(key, {
        key,
        label,
        products: [item],
      });
    }
  }

  return Array.from(buckets.values())
    .filter((group) => group.products.length > 0)
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

export function AffiliateProductsPage({ onNavigate }: AffiliateProductsPageProps) {
  const [products, setProducts] = useState<AffiliateProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string>('all');
  const [selectedNetwork, setSelectedNetwork] = useState<'All' | AffiliateNetwork>('All');
  const [openFaqIndices, setOpenFaqIndices] = useState<Set<number>>(() => new Set());

  const toggleFaqItem = (index: number) => {
    setOpenFaqIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const loadProducts = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPublishedAffiliateProducts(100, forceRefresh);
      setProducts(items);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts(false);
  }, [loadProducts]);

  // Dynamically derive all non-empty categories strictly from published Firestore products
  const allCategoryGroups = useMemo(
    () => groupProductsByCategory(products),
    [products]
  );

  // If a previously selected category loses all published products, fall back cleanly to "all"
  const effectiveCategoryKey = useMemo(() => {
    if (selectedCategoryKey === 'all') return 'all';
    const exists = allCategoryGroups.some((group) => group.key === selectedCategoryKey);
    return exists ? selectedCategoryKey : 'all';
  }, [allCategoryGroups, selectedCategoryKey]);

  const activeProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const seenIds = new Set<string>();

    return products.filter((item) => {
      if (item.status !== 'published') return false;
      if (!item.id || seenIds.has(item.id)) return false;

      const normalizedCat = item.category.trim().toLowerCase();
      if (!normalizedCat) return false;

      if (effectiveCategoryKey !== 'all' && normalizedCat !== effectiveCategoryKey) {
        return false;
      }
      if (selectedNetwork !== 'All' && item.network !== selectedNetwork) {
        return false;
      }
      if (q) {
        const haystack =
          `${item.title} ${item.description} ${item.category} ${item.network} ${item.targetRegion} ${item.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      seenIds.add(item.id);
      return true;
    });
  }, [products, searchQuery, effectiveCategoryKey, selectedNetwork]);

  // Dynamic carousel groups reflecting current search & retailer filters (never empty)
  const visibleCategoryGroups = useMemo(
    () => groupProductsByCategory(activeProducts),
    [activeProducts]
  );

  const selectedCategoryGroup = useMemo(() => {
    if (effectiveCategoryKey === 'all') return null;
    return allCategoryGroups.find((group) => group.key === effectiveCategoryKey) ?? null;
  }, [allCategoryGroups, effectiveCategoryKey]);

  const publishedTotalCount = useMemo(
    () =>
      allCategoryGroups.reduce((total, group) => total + group.products.length, 0),
    [allCategoryGroups]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    effectiveCategoryKey !== 'all' ||
    selectedNetwork !== 'All';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategoryKey('all');
    setSelectedNetwork('All');
  };

  const handleViewAllCategory = useCallback((categoryKey: string) => {
    setSelectedCategoryKey(categoryKey);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleBackToAllCategories = useCallback(() => {
    setSelectedCategoryKey('all');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleRouteClick = (route: PageRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <div className="sw-page overflow-x-clip">
      <SeoHead
        route={{ page: 'affiliateProducts' }}
        context={{ affiliate: { products, loaded: !loading } }}
      />

      <header className="sw-page-header">
        <nav
          aria-label="Breadcrumb"
          className="mb-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 sm:mb-2 sm:text-xs"
        >
          <a
            href={routeToPath({ page: 'home' })}
            onClick={handleRouteClick({ page: 'home' })}
            className="transition-colors hover:text-white"
          >
            Home
          </a>
          <ChevronRight
            className="h-3 w-3 text-slate-600 sm:h-3.5 sm:w-3.5"
            aria-hidden="true"
          />
          {selectedCategoryGroup ? (
            <>
              <button
                type="button"
                onClick={handleBackToAllCategories}
                className="transition-colors hover:text-white"
              >
                Gaming Gear
              </button>
              <ChevronRight
                className="h-3 w-3 text-slate-600 sm:h-3.5 sm:w-3.5"
                aria-hidden="true"
              />
              <span aria-current="page" className="truncate font-medium text-slate-200">
                {selectedCategoryGroup.label}
              </span>
            </>
          ) : (
            <span aria-current="page" className="font-medium text-slate-200">
              Gaming Gear
            </span>
          )}
        </nav>

        <div className="flex flex-col justify-between gap-1.5 sm:flex-row sm:items-end sm:gap-4">
          <div className="min-w-0">
            <p className="hidden items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300 sm:inline-flex">
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Gaming Hardware &amp; Accessories
            </p>
            <div className="flex items-baseline justify-between gap-2 sm:mt-1.5 sm:block">
              <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-3xl">
                {selectedCategoryGroup
                  ? selectedCategoryGroup.label
                  : 'Gaming Gear & Peripherals'}
              </h1>
              {!loading && !error && (
                <p className="tabular-nums shrink-0 text-[11px] font-medium text-slate-400 sm:hidden">
                  {activeProducts.length}/{publishedTotalCount}
                </p>
              )}
            </div>
            <p className="mt-1 line-clamp-1 text-xs leading-snug text-slate-400 sm:mt-2 sm:line-clamp-none sm:max-w-2xl sm:text-sm sm:leading-normal">
              {selectedCategoryGroup
                ? `Browse all published ${selectedCategoryGroup.label.toLowerCase()} products curated for StreamWorld gamers.`
                : 'Discover curated gaming gear organized dynamically by category from published StreamWorld products.'}
            </p>
          </div>
          {!loading && !error && (
            <p className="tabular-nums hidden text-xs font-medium text-slate-400 sm:block">
              {effectiveCategoryKey === 'all'
                ? `${visibleCategoryGroups.length} ${
                    visibleCategoryGroups.length === 1 ? 'category' : 'categories'
                  } · ${activeProducts.length} ${
                    activeProducts.length === 1 ? 'product' : 'products'
                  }`
                : `Showing ${activeProducts.length} of ${selectedCategoryGroup?.products.length ?? activeProducts.length} products`}
            </p>
          )}
        </div>
      </header>

      {/* Search & Filter Controls */}
      <section
        aria-label="Search and filter gaming gear"
        className="mt-3 space-y-2 sm:mt-6 sm:space-y-4"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 sm:h-4 sm:w-4"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search gaming gear, categories, stores, or tags..."
              aria-label="Search gaming gear"
              className="h-9 w-full rounded-lg border border-white/10 bg-[#10141F] pr-3 pl-8.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:h-10 sm:pl-9 sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <label htmlFor="affiliate-network-filter" className="sr-only">
              Filter by store
            </label>
            <select
              id="affiliate-network-filter"
              value={selectedNetwork}
              onChange={(e) =>
                setSelectedNetwork(e.target.value as 'All' | AffiliateNetwork)
              }
              className="h-9 w-full min-w-0 flex-1 rounded-lg border border-white/10 bg-[#10141F] px-2.5 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none sm:h-10 sm:w-auto sm:flex-none sm:px-3"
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
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:h-10 sm:px-3"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Dynamic category tabs derived strictly from published Firestore products */}
        {allCategoryGroups.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter gaming gear by category"
            className="-mx-3.5 flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-0.5 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pb-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveCategoryKey === 'all'}
              onClick={() => setSelectedCategoryKey('all')}
              className={`inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors sm:px-3 sm:py-1.5 sm:text-xs ${
                effectiveCategoryKey === 'all'
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-[#10141F] text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              All Categories
            </button>
            {allCategoryGroups.map((group) => {
              const active = effectiveCategoryKey === group.key;
              return (
                <button
                  key={group.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategoryKey(group.key)}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors sm:px-3 sm:py-1.5 sm:text-xs ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'border border-white/10 bg-[#10141F] text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span>{group.label}</span>
                  <span
                    className={`tabular-nums text-[10px] ${
                      active ? 'text-violet-100' : 'text-slate-400'
                    }`}
                  >
                    {group.products.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Dynamic Catalog Area */}
      <div className="mt-5 sm:mt-8">
        {loading ? (
          <div className="space-y-8 sm:space-y-12" aria-label="Loading gaming gear">
            {Array.from({ length: 2 }).map((_, sectionIdx) => (
              <div key={sectionIdx} className="space-y-3 sm:space-y-4">
                <div className="flex items-end justify-between border-b border-white/[0.06] pb-2.5 sm:pb-3">
                  <div className="space-y-1.5">
                    <div className="h-5 w-40 animate-pulse rounded bg-white/[0.08] sm:h-6 sm:w-52" />
                    <div className="h-3 w-20 animate-pulse rounded bg-white/[0.05]" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-16 animate-pulse rounded bg-white/[0.06]" />
                    <div className="h-8 w-8 animate-pulse rounded-lg bg-white/[0.06] sm:h-9 sm:w-9" />
                    <div className="h-8 w-8 animate-pulse rounded-lg bg-white/[0.06] sm:h-9 sm:w-9" />
                  </div>
                </div>
                <div className="flex gap-2.5 overflow-hidden sm:gap-4 lg:gap-5">
                  {Array.from({ length: 4 }).map((__, cardIdx) => (
                    <div
                      key={cardIdx}
                      className="flex shrink-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] w-[calc((100%-0.625rem)/2)] sm:w-[calc((100%-1rem)/2)] md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3.75rem)/4)]"
                    >
                      <div className="flex w-full items-center justify-center border-b border-white/[0.06] bg-[#0B0E17] p-2 sm:p-2.5 lg:p-3">
                        <div className="aspect-square w-full max-h-[450px] max-w-[450px] animate-pulse rounded-lg border border-white/[0.06] bg-white/[0.05]" />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col space-y-2 p-2.5 sm:space-y-3 sm:p-4">
                        <div className="h-2.5 w-1/2 animate-pulse rounded bg-white/[0.06] sm:h-3" />
                        <div className="h-4 w-4/5 animate-pulse rounded bg-white/[0.08] sm:h-5" />
                        <div className="hidden h-3 w-full animate-pulse rounded bg-white/[0.05] sm:block" />
                        <div className="mt-auto pt-2">
                          <div className="h-9 w-full animate-pulse rounded-lg bg-white/[0.06] sm:h-10" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-center sm:p-6">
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
              onClick={() => void loadProducts(true)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 sm:min-h-[38px]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try Again
            </button>
          </div>
        ) : publishedTotalCount === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-8 text-center sm:p-12">
            <Package
              className="mx-auto h-9 w-9 text-slate-600 sm:h-10 sm:w-10"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-base font-bold text-white sm:text-lg">
              No Gaming Gear Published Yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
              Check back soon for curated gaming peripherals, hardware deals, and
              creator gear recommendations.
            </p>
          </div>
        ) : activeProducts.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-7 text-center sm:p-10">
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
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 sm:min-h-[38px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Filters
            </button>
          </div>
        ) : effectiveCategoryKey !== 'all' && selectedCategoryGroup ? (
          /* Expanded View All Grid for a Single Selected Category */
          <section aria-labelledby="selected-category-grid-heading" className="space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackToAllCategories}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#10141F] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>All Categories</span>
                </button>
                <div className="min-w-0">
                  <h2
                    id="selected-category-grid-heading"
                    className="truncate font-display text-base font-bold text-white sm:text-xl"
                  >
                    {selectedCategoryGroup.label}
                  </h2>
                </div>
              </div>
              <p className="tabular-nums text-xs font-medium text-slate-400">
                {activeProducts.length}{' '}
                {activeProducts.length === 1 ? 'product' : 'products'}
              </p>
            </div>

            <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {activeProducts.map((product, index) => (
                <AffiliateProductCard
                  key={product.id}
                  product={product}
                  priority={index < 4}
                />
              ))}
            </div>
          </section>
        ) : (
          /* Dynamic Category-Based Horizontal Carousels (one per non-empty category) */
          <div className="space-y-8 sm:space-y-12">
            {visibleCategoryGroups.map((group, index) => (
              <CategoryProductCarousel
                key={group.key}
                group={group}
                carouselIndex={index}
                isFirstSection={index === 0}
                onViewAll={handleViewAllCategory}
              />
            ))}
          </div>
        )}
      </div>

      {/* Gaming Gear Buying Guide & FAQ Accordion matching FAQPage JSON-LD */}
      <section
        aria-labelledby="gear-faq-heading"
        className="mt-8 border-t border-white/[0.08] pt-6 sm:mt-14 sm:pt-10"
      >
        <div className="max-w-4xl">
          <h2
            id="gear-faq-heading"
            className="font-display text-[15px] font-bold text-white sm:text-xl"
          >
            Frequently Asked Questions
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-400 sm:mt-1 sm:text-sm">
            Quick answers about browsing gaming accessories, platform compatibility, and
            checking product details.
          </p>

          <div className="mt-3 space-y-2 sm:mt-5 sm:space-y-3">
            {GAMING_GEAR_FAQS.map((faq, index) => {
              const isOpen = openFaqIndices.has(index);
              const buttonId = `gear-faq-btn-${index}`;
              const panelId = `gear-faq-panel-${index}`;

              return (
                <div
                  key={faq.question}
                  className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#10141F] transition-colors hover:border-white/15 sm:rounded-xl"
                >
                  <h3 className="m-0">
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleFaqItem(index)}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:min-h-[48px] sm:gap-3 sm:px-5 sm:py-4"
                    >
                      <span className="font-display text-xs font-semibold leading-snug text-white sm:text-sm">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ease-out ${
                          isOpen ? 'rotate-180 text-violet-300' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    aria-hidden={!isOpen}
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                      isOpen
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <p className="border-t border-white/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-slate-300 sm:px-5 sm:py-3.5 sm:text-sm">
                        {faq.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
