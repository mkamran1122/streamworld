import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import {
  getYouTubeThumbnailCandidates,
  isYouTubePlaceholderImage,
} from '../utils/youtubeThumbnails';

interface ArtworkMediaProps {
  src?: string;
  youtubeVideoId?: string;
  fallbackSrcs?: Array<string | undefined>;
  alt: string;
  title: string;
  subtitle?: string;
  accentHex?: string;
  className?: string;
  imageClassName?: string;
  fit?: 'cover' | 'contain';
  emblemCode?: string;
  eager?: boolean;
  preferredSize?: 'sm' | 'md' | 'lg';
}

/**
 * Resilient media renderer that cascades through primary artwork and
 * YouTube thumbnail resolution variants (maxres -> sd -> hq -> mq),
 * resets cleanly when source props change, and guards against YouTube's
 * 120x90 missing-thumbnail placeholder.
 */
export function ArtworkMedia({
  src,
  youtubeVideoId,
  fallbackSrcs,
  alt,
  title,
  subtitle,
  accentHex = '#8B5CF6',
  className = '',
  imageClassName = '',
  fit = 'cover',
  emblemCode,
  eager = false,
  preferredSize = 'lg',
}: ArtworkMediaProps) {
  const patternId = useId();
  const imgRef = useRef<HTMLImageElement | null>(null);

  const candidates = useMemo(
    () =>
      getYouTubeThumbnailCandidates(
        youtubeVideoId,
        src,
        fallbackSrcs,
        preferredSize
      ),
    [youtubeVideoId, src, fallbackSrcs, preferredSize]
  );
  const candidateKey = candidates.join('|');

  const [candidateIndex, setCandidateIndex] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  // Reset fallback index and loaded state whenever candidate sources change
  useEffect(() => {
    setCandidateIndex(0);
    setIsLoaded(false);
  }, [candidateKey]);

  const activeSrc =
    candidateIndex < candidates.length ? candidates[candidateIndex] : undefined;

  const advanceCandidate = () => {
    setIsLoaded(false);
    setCandidateIndex((prev) =>
      prev < candidates.length ? prev + 1 : prev
    );
  };

  // Handle cached images that are already complete on mount or source switch
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !activeSrc) return;
    if (img.complete) {
      if (img.naturalWidth === 0 || isYouTubePlaceholderImage(img)) {
        advanceCandidate();
      } else {
        setIsLoaded(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSrc]);

  if (activeSrc) {
    const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover';

    return (
      <div className={`relative overflow-hidden bg-[#0E1320] ${className}`}>
        <img
          ref={imgRef}
          key={activeSrc}
          src={activeSrc}
          alt={alt}
          width={640}
          height={360}
          referrerPolicy="no-referrer"
          loading={eager ? 'eager' : 'lazy'}
          decoding={eager ? 'sync' : 'async'}
          fetchPriority={eager ? 'high' : 'auto'}
          onLoad={(event) => {
            if (isYouTubePlaceholderImage(event.currentTarget)) {
              advanceCandidate();
              return;
            }
            setIsLoaded(true);
          }}
          onError={advanceCandidate}
          className={`h-full w-full ${fitClass} object-center ${
            eager
              ? 'opacity-100'
              : `transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`
          } ${imageClassName}`}
        />
      </div>
    );
  }

  const badge = emblemCode || title.slice(0, 2).toUpperCase();

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#0D121F] ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 22% 20%, ${accentHex}33 0%, transparent 55%), radial-gradient(circle at 82% 85%, #2563EB2E 0%, transparent 55%), linear-gradient(135deg, #0D121F 0%, #131B2E 100%)`,
      }}
      role="img"
      aria-label={alt}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
      >
        <defs>
          <pattern
            id={patternId}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-black/35 text-sm font-semibold tracking-wider text-white shadow-inner"
          style={{ boxShadow: `0 0 24px ${accentHex}28` }}
        >
          {emblemCode ? badge : <Gamepad2 className="h-5 w-5 text-slate-200" />}
        </div>
        <div className="max-w-[220px]">
          <p className="truncate font-display text-sm font-semibold text-white/95">
            {title}
          </p>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-slate-300/80">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}
