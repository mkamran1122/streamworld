import { memo, useState } from 'react';
import { ExternalLink, Package } from 'lucide-react';
import {
  formatAffiliatePrice,
  isSafeExternalHttpsUrl,
} from '../services/affiliateProductService';
import type { AffiliateProductItem } from '../types';

interface AffiliateProductCardProps {
  product: AffiliateProductItem;
  priority?: boolean;
}

export const AffiliateProductCard = memo(function AffiliateProductCard({
  product,
  priority = false,
}: AffiliateProductCardProps) {
  const [imageError, setImageError] = useState(false);

  const safeImageUrl = isSafeExternalHttpsUrl(product.imageUrl) ? product.imageUrl : '';
  const safeAffiliateUrl = isSafeExternalHttpsUrl(product.affiliateUrl)
    ? product.affiliateUrl
    : '';

  const formattedPrice = formatAffiliatePrice(product.price, product.currency);
  const formattedOriginalPrice = formatAffiliatePrice(
    product.originalPrice,
    product.currency
  );

  const currentNumeric = Number(product.price);
  const originalNumeric = Number(product.originalPrice);
  const discountPercent =
    product.price &&
    product.originalPrice &&
    Number.isFinite(currentNumeric) &&
    Number.isFinite(originalNumeric) &&
    originalNumeric > currentNumeric &&
    currentNumeric > 0
      ? Math.round(((originalNumeric - currentNumeric) / originalNumeric) * 100)
      : 0;

  const metaParts = [product.category, product.network, product.targetRegion].filter(
    Boolean
  );

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] transition-colors duration-150 hover:border-white/20">
      <div className="w-full overflow-hidden border-b border-white/[0.06] bg-[#0B0E17] lg:flex lg:justify-center">
        <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#0B0E17] sm:aspect-[4/3] lg:aspect-square lg:h-[450px] lg:w-[450px]">
          {safeImageUrl && !imageError ? (
            <img
              src={safeImageUrl}
              alt={`${product.title} — ${product.category}`}
              width={450}
              height={450}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="h-full w-full object-contain object-center"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-slate-500">
              <Package className="h-9 w-9 text-slate-600" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-400">
                {product.category}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-5">
        <p className="truncate text-[11px] font-medium text-slate-400 sm:text-xs">
          {metaParts.join(' · ')}
        </p>

        <h3 className="mt-1 line-clamp-2 font-display text-[13px] font-semibold leading-snug text-white sm:mt-1.5 sm:text-base sm:font-bold">
          {product.title}
        </h3>

        {product.description && (
          <p className="hidden text-xs leading-relaxed text-slate-400 sm:mt-2 sm:line-clamp-2 sm:block">
            {product.description}
          </p>
        )}

        {product.tags.length > 0 && (
          <p className="hidden truncate text-[11px] text-slate-500 sm:mt-3 sm:block">
            {product.tags
              .slice(0, 3)
              .map((tag) => `#${tag}`)
              .join('  ')}
          </p>
        )}

        <div className="mt-auto pt-2.5 sm:pt-4">
          {formattedPrice ? (
            <div className="mb-2 flex flex-wrap items-baseline gap-1.5 sm:mb-3 sm:gap-2">
              <span className="tabular-nums font-display text-sm font-bold text-white sm:text-lg">
                {formattedPrice}
              </span>
              {formattedOriginalPrice && originalNumeric > currentNumeric && (
                <span className="tabular-nums text-[11px] text-slate-500 line-through sm:text-xs">
                  {formattedOriginalPrice}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="tabular-nums text-[11px] font-semibold text-emerald-400 sm:text-xs">
                  Save {discountPercent}%
                </span>
              )}
            </div>
          ) : (
            <p className="mb-2 text-[11px] text-slate-400 sm:mb-3 sm:text-xs">
              Check {product.network} for live pricing
            </p>
          )}

          {safeAffiliateUrl ? (
            <a
              href={safeAffiliateUrl}
              target="_blank"
              rel="sponsored noopener noreferrer"
              aria-label={`View deal for ${product.title} on ${product.network}`}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:min-h-[44px] sm:gap-2 sm:bg-gradient-to-r sm:from-violet-600 sm:to-blue-600 sm:px-4 sm:py-2.5 sm:text-sm sm:transition-opacity sm:hover:opacity-95"
            >
              <span>View Deal</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex min-h-[38px] w-full items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-400 sm:min-h-[44px] sm:px-4 sm:py-2.5">
              Link Unavailable
            </span>
          )}
        </div>
      </div>
    </article>
  );
});
