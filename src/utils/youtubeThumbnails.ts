export const YOUTUBE_THUMBNAIL_VARIANTS = [
  'maxresdefault',
  'sddefault',
  'hqdefault',
  'mqdefault',
] as const;

export type YouTubeThumbnailVariant =
  (typeof YOUTUBE_THUMBNAIL_VARIANTS)[number];

/**
 * Builds a YouTube thumbnail URL for a given video ID and resolution variant.
 */
export function buildYouTubeThumbnailUrl(
  videoId: string,
  variant: YouTubeThumbnailVariant = 'hqdefault'
): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId.trim())}/${variant}.jpg`;
}

/**
 * Extracts a YouTube video ID from an explicit ID or common YouTube/ytimg URL.
 */
export function extractYouTubeVideoId(input?: string): string | undefined {
  if (!input) return undefined;
  const trimmed = input.trim();
  if (!trimmed) return undefined;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const ytimgMatch = trimmed.match(
    /i\d*\.ytimg\.com\/vi(?:_webp)?\/([a-zA-Z0-9_-]{6,32})\//i
  );
  if (ytimgMatch?.[1]) {
    return ytimgMatch[1];
  }

  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{6,32})/i);
  if (watchMatch?.[1]) {
    return watchMatch[1];
  }

  const shortMatch = trimmed.match(
    /(?:youtu\.be|youtube\.com\/(?:embed|live|shorts))\/([a-zA-Z0-9_-]{6,32})/i
  );
  if (shortMatch?.[1]) {
    return shortMatch[1];
  }

  return undefined;
}

/**
 * Returns the initial thumbnail URL for a record, ensuring valid non-empty
 * Firestore/catalog URLs are never overwritten with empty strings and falling
 * back to YouTube's reliable `hqdefault.jpg` derived from `videoId`.
 */
export function resolvePrimaryThumbnailUrl(
  videoId?: string,
  storedUrl?: string
): string {
  const cleanStored = storedUrl?.trim();
  if (cleanStored) {
    return cleanStored;
  }
  const cleanVideoId = videoId?.trim();
  if (cleanVideoId) {
    return buildYouTubeThumbnailUrl(cleanVideoId, 'hqdefault');
  }
  return '';
}

/**
 * Builds an ordered, deduplicated list of image URLs to attempt.
 * When a YouTube video ID is available (or detected in `primaryUrl`),
 * cascades gracefully through `maxresdefault.jpg` -> `sddefault.jpg` ->
 * `hqdefault.jpg` -> `mqdefault.jpg`.
 */
export function getYouTubeThumbnailCandidates(
  videoId?: string,
  primaryUrl?: string,
  extraFallbackSrcs: Array<string | undefined> = [],
  preferredSize: 'sm' | 'md' | 'lg' = 'lg'
): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (url?: string) => {
    const clean = url?.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    candidates.push(clean);
  };

  const cleanPrimary = primaryUrl?.trim();
  const resolvedVideoId =
    videoId?.trim() || extractYouTubeVideoId(cleanPrimary);

  const isLowResYouTubeDefault =
    Boolean(cleanPrimary) &&
    /i\d*\.ytimg\.com\/vi(?:_webp)?\/[^/]+\/default\.(?:jpg|webp)/i.test(
      cleanPrimary!
    );

  if (preferredSize === 'sm' && resolvedVideoId) {
    pushUnique(buildYouTubeThumbnailUrl(resolvedVideoId, 'mqdefault'));
    pushUnique(buildYouTubeThumbnailUrl(resolvedVideoId, 'hqdefault'));
    if (cleanPrimary && !isLowResYouTubeDefault) {
      pushUnique(cleanPrimary);
    }
    for (const extra of extraFallbackSrcs) {
      pushUnique(extra);
    }
    return candidates;
  }

  if (cleanPrimary && !isLowResYouTubeDefault) {
    pushUnique(cleanPrimary);
  }

  if (resolvedVideoId) {
    const primaryVariantMatch = cleanPrimary?.match(
      /\/(maxresdefault|sddefault|hqdefault|mqdefault)\.(?:jpg|webp)(?:\?.*)?$/i
    );
    const startIdx = primaryVariantMatch?.[1]
      ? Math.max(
          0,
          YOUTUBE_THUMBNAIL_VARIANTS.indexOf(
            primaryVariantMatch[1].toLowerCase() as YouTubeThumbnailVariant
          )
        )
      : 0;

    for (let i = startIdx; i < YOUTUBE_THUMBNAIL_VARIANTS.length; i += 1) {
      pushUnique(
        buildYouTubeThumbnailUrl(resolvedVideoId, YOUTUBE_THUMBNAIL_VARIANTS[i])
      );
    }
  }

  if (isLowResYouTubeDefault) {
    pushUnique(cleanPrimary);
  }

  for (const extra of extraFallbackSrcs) {
    pushUnique(extra);
  }

  return candidates;
}

/**
 * YouTube occasionally serves a 120x90 gray placeholder image with HTTP 200
 * when `maxresdefault.jpg` or `sddefault.jpg` does not exist for a video.
 */
export function isYouTubePlaceholderImage(img: HTMLImageElement): boolean {
  const activeSrc = img.currentSrc || img.src || '';
  if (!activeSrc.includes('ytimg.com')) {
    return false;
  }
  if (/\/default\.(?:jpg|webp)/i.test(activeSrc)) {
    return false;
  }
  return (
    img.naturalWidth > 0 &&
    img.naturalWidth <= 120 &&
    img.naturalHeight > 0 &&
    img.naturalHeight <= 90
  );
}
