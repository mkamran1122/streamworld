import type { PageRoute } from '../types';

export function NotFoundPage({
  title = 'Page not found',
  description = 'The page you requested could not be found or has moved.',
  onNavigate,
}: {
  title?: string;
  description?: string;
  onNavigate: (route: PageRoute) => void;
}) {
  return (
    <div className="mx-auto max-w-3xl px-3.5 py-10 text-center sm:px-6 sm:py-20 lg:px-8">
      <p className="font-mono text-xs font-semibold tracking-wider text-violet-400">
        404
      </p>
      <h1 className="mt-1.5 font-display text-2xl font-bold text-white sm:mt-2 sm:text-4xl">
        {title}
      </h1>
      <p className="mt-2 text-xs text-slate-400 sm:mt-3 sm:text-sm">{description}</p>
      <div className="mt-5 flex flex-col items-stretch justify-center gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'home' });
          }}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[38px]"
        >
          Back to Home
        </a>
        <a
          href="/live"
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'live' });
          }}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:min-h-[38px]"
        >
          Live Streams
        </a>
        <a
          href="/videos"
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'videos' });
          }}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] sm:min-h-[38px]"
        >
          Gaming Videos
        </a>
      </div>
    </div>
  );
}
