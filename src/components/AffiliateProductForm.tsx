import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Package, X } from 'lucide-react';
import {
  AFFILIATE_CURRENCIES,
  AFFILIATE_NETWORKS,
  AFFILIATE_PRODUCT_CATEGORIES,
  isSafeExternalHttpsUrl,
  parseTagsFromCommaInput,
  validateAffiliateProductInput,
} from '../services/affiliateProductService';
import type {
  AffiliateNetwork,
  AffiliateProductInput,
  AffiliateProductItem,
  AffiliateProductStatus,
} from '../types';

interface AffiliateProductFormProps {
  initialProduct?: AffiliateProductItem | null;
  saving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (input: AffiliateProductInput) => Promise<void>;
}

export function AffiliateProductForm({
  initialProduct,
  saving,
  errorMessage,
  onCancel,
  onSubmit,
}: AffiliateProductFormProps) {
  const isEditing = Boolean(initialProduct);

  const [title, setTitle] = useState(initialProduct?.title ?? '');
  const [affiliateUrl, setAffiliateUrl] = useState(initialProduct?.affiliateUrl ?? '');
  const [imageUrl, setImageUrl] = useState(initialProduct?.imageUrl ?? '');
  const [category, setCategory] = useState(
    initialProduct?.category || AFFILIATE_PRODUCT_CATEGORIES[0]
  );
  const [network, setNetwork] = useState<AffiliateNetwork>(
    initialProduct?.network ?? 'Amazon'
  );
  const [status, setStatus] = useState<AffiliateProductStatus>(
    initialProduct?.status ?? 'published'
  );
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [price, setPrice] = useState(initialProduct?.price ?? '');
  const [currency, setCurrency] = useState(initialProduct?.currency || 'USD');
  const [originalPrice, setOriginalPrice] = useState(
    initialProduct?.originalPrice ?? ''
  );
  const [targetRegion, setTargetRegion] = useState(initialProduct?.targetRegion ?? '');
  const [tagsText, setTagsText] = useState(
    initialProduct?.tags ? initialProduct.tags.join(', ') : ''
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  const categoryOptions = useMemo(() => {
    const trimmedExisting = (initialProduct?.category ?? '').trim();
    if (
      trimmedExisting &&
      !AFFILIATE_PRODUCT_CATEGORIES.includes(trimmedExisting)
    ) {
      return [trimmedExisting, ...AFFILIATE_PRODUCT_CATEGORIES];
    }
    return AFFILIATE_PRODUCT_CATEGORIES;
  }, [initialProduct?.category]);

  const trimmedPreviewImage = imageUrl.trim();
  const hasSafePreviewImage = isSafeExternalHttpsUrl(trimmedPreviewImage);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const payload: AffiliateProductInput = {
      title,
      affiliateUrl,
      imageUrl,
      category,
      network,
      status,
      description,
      price,
      currency,
      originalPrice,
      targetRegion,
      tags: parseTagsFromCommaInput(tagsText),
    };

    try {
      validateAffiliateProductInput(payload);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Please check the product details.'
      );
      return;
    }

    await onSubmit(payload);
  };

  const displayError = validationError || errorMessage;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Gear Product' : 'Add Gear Product'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-4 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3 sm:gap-4 sm:pb-4">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-white sm:text-lg">
              {isEditing ? 'Edit Gear Product' : 'Add Gear Product'}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-400 sm:mt-1 sm:line-clamp-none">
              Manual entry only. External HTTPS affiliate and image URLs are saved verbatim
              without URL scraping or automatic parameter modification.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="Close form"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {displayError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:mt-4"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3 sm:mt-5 sm:space-y-4">
          <div>
            <label
              htmlFor="aff-title"
              className="block text-xs font-semibold text-slate-200"
            >
              Product Title <span className="text-rose-400">*</span>
            </label>
            <input
              id="aff-title"
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. HyperX Cloud III Wireless Gaming Headset"
              className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="aff-url"
              className="block text-xs font-semibold text-slate-200"
            >
              Affiliate URL (HTTPS) <span className="text-rose-400">*</span>
            </label>
            <input
              id="aff-url"
              type="url"
              required
              maxLength={1000}
              value={affiliateUrl}
              onChange={(e) => setAffiliateUrl(e.target.value)}
              placeholder="https://amzn.to/..."
              className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Saved and opened exactly as entered. Only valid https:// URLs are permitted.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label
                htmlFor="aff-image-url"
                className="block text-xs font-semibold text-slate-200"
              >
                External Image URL (HTTPS) <span className="text-rose-400">*</span>
              </label>
              <input
                id="aff-image-url"
                type="url"
                required
                maxLength={1000}
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setPreviewFailed(false);
                }}
                placeholder="https://images.example.com/product.jpg"
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                External HTTPS image URL only. Base64 data URIs and file uploads are blocked.
              </p>
            </div>

            <div className="sm:col-span-4">
              <span className="block text-xs font-semibold text-slate-200">
                Image Preview
              </span>
              <div className="mt-1.5 flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#090B10]">
                {hasSafePreviewImage && !previewFailed ? (
                  <img
                    src={trimmedPreviewImage}
                    alt="Product preview"
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[11px] text-slate-500">
                    <Package className="h-5 w-5 text-slate-600" aria-hidden="true" />
                    <span>{trimmedPreviewImage ? 'Preview unavailable' : 'No image'}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="aff-category"
                className="block text-xs font-semibold text-slate-200"
              >
                Category <span className="text-rose-400">*</span>
              </label>
              <select
                id="aff-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="aff-network"
                className="block text-xs font-semibold text-slate-200"
              >
                Store / Network <span className="text-rose-400">*</span>
              </label>
              <select
                id="aff-network"
                value={network}
                onChange={(e) => setNetwork(e.target.value as AffiliateNetwork)}
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {AFFILIATE_NETWORKS.map((net) => (
                  <option key={net} value={net}>
                    {net}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="aff-status"
                className="block text-xs font-semibold text-slate-200"
              >
                Visibility Status <span className="text-rose-400">*</span>
              </label>
              <select
                id="aff-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AffiliateProductStatus)}
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                <option value="published">Published (Public)</option>
                <option value="unpublished">Unpublished (Draft)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="aff-description"
              className="block text-xs font-semibold text-slate-200"
            >
              Short Description (optional)
            </label>
            <textarea
              id="aff-description"
              rows={2}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Concise summary of key specs or why gamers love this item..."
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#090B10] p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="aff-price"
                className="block text-xs font-semibold text-slate-200"
              >
                Price (optional)
              </label>
              <input
                id="aff-price"
                type="text"
                inputMode="decimal"
                maxLength={32}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 99.99"
                className="tabular-nums mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="aff-currency"
                className="block text-xs font-semibold text-slate-200"
              >
                Currency (optional)
              </label>
              <select
                id="aff-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {AFFILIATE_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="aff-original-price"
                className="block text-xs font-semibold text-slate-200"
              >
                Original Price (optional)
              </label>
              <input
                id="aff-original-price"
                type="text"
                inputMode="decimal"
                maxLength={32}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="e.g. 149.99"
                className="tabular-nums mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="aff-region"
                className="block text-xs font-semibold text-slate-200"
              >
                Target Country / Region (optional)
              </label>
              <input
                id="aff-region"
                type="text"
                maxLength={64}
                value={targetRegion}
                onChange={(e) => setTargetRegion(e.target.value)}
                placeholder="e.g. Global, US, UK, EU"
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="aff-tags"
                className="block text-xs font-semibold text-slate-200"
              >
                Tags (optional, comma-separated)
              </label>
              <input
                id="aff-tags"
                type="text"
                maxLength={240}
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="e.g. wireless, esports, low-latency"
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.08] pt-4 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="min-h-[44px] w-full rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 sm:min-h-[38px] sm:w-auto"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isEditing ? 'Save Product' : 'Create Product'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
