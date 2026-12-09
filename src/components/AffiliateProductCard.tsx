import { useState } from 'react';
import { ExternalLink, Package } from 'lucide-react';
import {
  formatAffiliatePrice,
  isSafeExternalHttpsUrl,
} from '../services/affiliateProductService';
import type { AffiliateProductItem } from '../types';

interface AffiliateProductCardProps {
  product: AffiliateProductItem;
}

export function AffiliateProductCard({ product }: AffiliateProductCardProps) {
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
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] bg-[#0B0E17] sm:aspect-[4/3]">
        {safeImageUrl && !imageError ? (
          <img
            src={safeImageUrl}
            alt={product.title}
            width={640}
            height={480}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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

      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        <p className="truncate text-[11px] font-medium text-slate-400 sm:text-xs">
          {metaParts.join(' · ')}
        </p>

        <h2 className="mt-1 line-clamp-2 font-display text-sm font-bold leading-snug text-white sm:mt-1.5 sm:text-base">
          {product.title}
        </h2>

        {product.description && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400 sm:mt-2">
            {product.description}
          </p>
        )}

        {product.tags.length > 0 && (
          <p className="mt-2 truncate text-[11px] text-slate-500 sm:mt-3">
            {product.tags
              .slice(0, 3)
              .map((tag) => `#${tag}`)
              .join('  ')}
          </p>
        )}

        <div className="mt-auto pt-3 sm:pt-4">
          {formattedPrice ? (
            <div className="mb-2.5 flex flex-wrap items-baseline gap-2 sm:mb-3">
              <span className="tabular-nums font-display text-base font-bold text-white sm:text-lg">
                {formattedPrice}
              </span>
              {formattedOriginalPrice && originalNumeric > currentNumeric && (
                <span className="tabular-nums text-xs text-slate-500 line-through">
                  {formattedOriginalPrice}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="tabular-nums text-xs font-semibold text-emerald-400">
                  Save {discountPercent}%
                </span>
              )}
            </div>
          ) : (
            <p className="mb-2.5 text-xs text-slate-400 sm:mb-3">
              Check {product.network} for live pricing
            </p>
          )}

          {safeAffiliateUrl ? (
            <a
              href={safeAffiliateUrl}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:min-h-[44px] sm:py-2.5 sm:text-sm"
            >
              <span>View Deal</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-400 sm:min-h-[44px] sm:py-2.5">
              Link Unavailable
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
