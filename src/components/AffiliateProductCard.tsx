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
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const safeImageUrl = isSafeExternalHttpsUrl(product.imageUrl) ? product.imageUrl : '';
  const imageError = Boolean(safeImageUrl) && failedImageUrl === safeImageUrl;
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
    <article className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141F] transition-colors duration-200 hover:border-white/[0.18]">
      <div className="flex w-full items-center justify-center border-b border-white/[0.06] bg-[#0B0E17] p-2 sm:p-2.5 lg:p-3">
        <div className="relative flex aspect-square w-full max-h-[450px] max-w-[450px] items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-[#121726]/75 p-2 sm:p-2.5 lg:p-3">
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
              onError={() => setFailedImageUrl(safeImageUrl)}
              className="h-full w-full max-h-full max-w-full rounded-[4px] object-contain object-center transition-transform duration-200 ease-out group-hover:scale-[1.015]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-2 text-center text-slate-500 sm:gap-2 sm:px-4">
              <Package className="h-7 w-7 text-slate-600 sm:h-9 sm:w-9" aria-hidden="true" />
              <span className="line-clamp-2 text-[11px] font-medium text-slate-400 sm:text-xs">
                {product.category}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-4">
        <p className="truncate text-[10px] font-medium text-slate-400 sm:text-xs">
          {metaParts.join(' · ')}
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-[2.125rem] font-display text-xs font-semibold leading-snug text-white sm:mt-1.5 sm:min-h-[2.5rem] sm:text-sm sm:font-bold lg:min-h-[2.625rem] lg:text-[15px]">
          {product.title}
        </h3>

        {product.description && (
          <p className="mt-1.5 hidden text-xs leading-relaxed text-slate-400 sm:line-clamp-2 sm:block">
            {product.description}
          </p>
        )}

        {product.tags.length > 0 && (
          <p className="mt-2 hidden truncate text-[11px] text-slate-500 sm:block">
            {product.tags
              .slice(0, 3)
              .map((tag) => `#${tag}`)
              .join('  ')}
          </p>
        )}

        <div className="mt-auto pt-2.5 sm:pt-3.5">
          <div className="border-t border-white/[0.06] pt-2.5 sm:pt-3">
            {formattedPrice ? (
              <div className="mb-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 sm:mb-2.5 sm:gap-2">
                <span className="tabular-nums font-display text-sm font-bold text-white sm:text-base lg:text-lg">
                  {formattedPrice}
                </span>
                {formattedOriginalPrice && originalNumeric > currentNumeric && (
                  <span className="tabular-nums text-[10px] text-slate-500 line-through sm:text-xs">
                    {formattedOriginalPrice}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="tabular-nums text-[10px] font-semibold text-emerald-400 sm:text-xs">
                    Save {discountPercent}%
                  </span>
                )}
              </div>
            ) : (
              <p className="mb-2 truncate text-[11px] text-slate-400 sm:mb-2.5 sm:text-xs">
                Check {product.network} for live pricing
              </p>
            )}

            {safeAffiliateUrl ? (
              <a
                href={safeAffiliateUrl}
                target="_blank"
                rel="sponsored noopener noreferrer"
                aria-label={`View deal for ${product.title} on ${product.network}`}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:min-h-[42px] sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
              >
                <span>View Deal</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              </a>
            ) : (
              <span className="inline-flex min-h-[38px] w-full items-center justify-center whitespace-nowrap rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-400 sm:min-h-[42px] sm:px-4 sm:py-2 sm:text-sm">
                Link Unavailable
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});
