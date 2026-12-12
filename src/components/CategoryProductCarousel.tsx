import { memo, useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AffiliateProductItem } from '../types';
import { AffiliateProductCard } from './AffiliateProductCard';

export interface DynamicCategoryGroup {
  key: string;
  label: string;
  products: AffiliateProductItem[];
}

interface CategoryProductCarouselProps {
  group: DynamicCategoryGroup;
  carouselIndex: number;
  isFirstSection: boolean;
  onViewAll: (categoryKey: string) => void;
}

const AUTO_SLIDE_INTERVAL_MS = 4800;
const INTERACTION_PAUSE_MS = 6500;

export const CategoryProductCarousel = memo(function CategoryProductCarousel({
  group,
  carouselIndex,
  isFirstSection,
  onViewAll,
}: CategoryProductCarouselProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const resumeTimerRef = useRef<number | null>(null);

  const [canScroll, setCanScroll] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isInteractionPaused, setIsInteractionPaused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const headingId = `gear-cat-heading-${group.key.replace(/[^a-z0-9]+/gi, '-')}-${carouselIndex}`;

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) {
      setCanScroll(false);
      return;
    }
    setCanScroll(track.scrollWidth > track.clientWidth + 4);
  }, []);

  const pauseTemporarily = useCallback(() => {
    setIsInteractionPaused(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setIsInteractionPaused(false);
      resumeTimerRef.current = null;
    }, INTERACTION_PAUSE_MS);
  }, []);

  const scrollByOneCard = useCallback(
    (direction: 'prev' | 'next', isAuto = false) => {
      const track = trackRef.current;
      if (!track) return;

      const maxScrollLeft = track.scrollWidth - track.clientWidth;
      if (maxScrollLeft <= 4) return;

      const firstSlide = track.querySelector<HTMLElement>('[data-carousel-slide="true"]');
      const styles = window.getComputedStyle(track);
      const gap = parseFloat(styles.columnGap || styles.gap || '0') || 0;
      const step = firstSlide
        ? firstSlide.getBoundingClientRect().width + gap
        : Math.max(track.clientWidth * 0.75, 240);

      if (direction === 'next') {
        if (track.scrollLeft >= maxScrollLeft - 4) {
          track.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          track.scrollBy({ left: step, behavior: 'smooth' });
        }
      } else {
        if (track.scrollLeft <= 4) {
          track.scrollTo({ left: maxScrollLeft, behavior: 'smooth' });
        } else {
          track.scrollBy({ left: -step, behavior: 'smooth' });
        }
      }

      if (!isAuto) {
        pauseTemporarily();
      }
    },
    [pauseTemporarily]
  );

  // Respect prefers-reduced-motion preference
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Pause auto-slide when browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    setIsTabHidden(document.hidden);

    const handleVisibilityChange = () => {
      setIsTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Measure horizontal overflow on mount, resize, and product changes
  useEffect(() => {
    updateScrollState();
    const track = trackRef.current;
    if (!track) return;

    const handleResize = () => updateScrollState();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(track);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [group.products.length, updateScrollState]);

  // Reset scroll offset when category product set changes back to fewer items
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScrollLeft = Math.max(track.scrollWidth - track.clientWidth, 0);
    if (track.scrollLeft > maxScrollLeft) {
      track.scrollLeft = 0;
    }
  }, [group.products]);

  // Cleanup cooldown timer on unmount
  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  // Gentle auto-slide with staggered start per category, paused on hover/focus/interaction/hidden/reduced-motion
  useEffect(() => {
    if (
      !canScroll ||
      isHovered ||
      isFocused ||
      isInteractionPaused ||
      isTabHidden ||
      prefersReducedMotion
    ) {
      return;
    }

    let intervalId: number | null = null;
    const staggerMs = Math.min(carouselIndex * 700, 3500);
    const timeoutId = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        scrollByOneCard('next', true);
      }, AUTO_SLIDE_INTERVAL_MS);
    }, staggerMs);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [
    canScroll,
    carouselIndex,
    isHovered,
    isFocused,
    isInteractionPaused,
    isTabHidden,
    prefersReducedMotion,
    scrollByOneCard,
  ]);

  const handleFocusCapture = () => setIsFocused(true);

  const handleBlurCapture = (event: FocusEvent<HTMLElement>) => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !sectionRef.current?.contains(nextFocused)) {
      setIsFocused(false);
    }
  };

  const handleViewAllClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onViewAll(group.key);
  };

  const productCountLabel =
    group.products.length === 1 ? '1 product' : `${group.products.length} products`;

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      className="space-y-3 sm:space-y-4"
    >
      {/* Category Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.06] pb-2.5 sm:gap-4 sm:pb-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="truncate font-display text-base font-bold tracking-tight text-white sm:text-xl"
          >
            {group.label}
          </h2>
          <p className="tabular-nums mt-0.5 text-[11px] font-medium text-slate-400 sm:text-xs">
            {productCountLabel}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <a
            href={`#${headingId}`}
            onClick={handleViewAllClick}
            className="inline-flex min-h-[36px] items-center gap-0.5 whitespace-nowrap text-xs font-semibold text-violet-300 transition-colors hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:text-sm"
          >
            <span>View All</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
          </a>

          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label={`${group.label} carousel controls`}
          >
            <button
              type="button"
              disabled={!canScroll}
              onClick={() => scrollByOneCard('prev')}
              aria-label={`Previous ${group.label} products`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#10141F] text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-[#10141F] sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!canScroll}
              onClick={() => scrollByOneCard('next')}
              aria-label={`Next ${group.label} products`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#10141F] text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-[#10141F] sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Carousel Track (Desktop: 4-up | Tablet: 3-up | Mobile: 2-up, 1-up <360px) */}
      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${group.label} products`}
        onPointerDown={pauseTemporarily}
        onTouchStart={pauseTemporarily}
        onWheel={pauseTemporarily}
        className="flex items-stretch gap-2.5 overflow-x-auto scroll-smooth snap-x snap-mandatory no-scrollbar pb-1 sm:gap-4 lg:gap-5"
      >
        {group.products.map((product, index) => (
          <div
            key={product.id}
            data-carousel-slide="true"
            className="flex shrink-0 snap-start w-[calc((100%-0.625rem)/2)] max-[359px]:w-[88%] sm:w-[calc((100%-1rem)/2)] md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3.75rem)/4)]"
          >
            <AffiliateProductCard
              product={product}
              priority={isFirstSection && index < 4}
            />
          </div>
        ))}
      </div>
    </section>
  );
});
