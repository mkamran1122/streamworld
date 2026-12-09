import { Mail, MessageSquare, Globe2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

interface InfoPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function AboutPage({ onNavigate }: InfoPageProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <p className="hidden text-xs font-medium text-violet-300 sm:block">
          One Platform. Every Game. Live Around the World.
        </p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          About StreamWorld
        </h1>
      </div>

      <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-xs leading-relaxed text-slate-300 sm:space-y-6 sm:p-8 sm:text-sm">
        <p>
          StreamWorld is a global gaming discovery platform built to help players and
          fans find live gaming broadcasts, recent stream replays, trending videos, and
          international gaming creators across regions and languages.
        </p>

        <div className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-white">
            Live Broadcasts &amp; Stream Replays
          </h2>
          <p>
            From ongoing competitive broadcasts to completed stream replays and highlight
            videos, StreamWorld keeps live and on-demand gaming content organized so you
            never miss a match or creator showcase.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-white">
            Game Hubs, Country Scenes &amp; Watch Experience
          </h2>
          <p>
            Browse dedicated hubs for 40 popular gaming titles, explore regional scenes by
            country and language, and watch videos seamlessly in a focused viewing layout.
          </p>
        </div>

        <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
          <a
            href={routeToPath({ page: 'live' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'live' });
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[38px]"
          >
            Browse Live Streams
          </a>
          <a
            href={routeToPath({ page: 'videos' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'videos' });
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.08] sm:min-h-[38px]"
          >
            Explore Gaming Videos
          </a>
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ onNavigate }: InfoPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Creator Directory');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <p className="hidden text-xs font-medium text-violet-300 sm:block">Support &amp; Community</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Contact StreamWorld
        </h1>
        <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-slate-400 sm:mt-2 sm:line-clamp-none sm:text-sm">
          Have a question about creator listings, game hubs, or regional discovery on
          StreamWorld? Send us a note below.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-6">
        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
          <div className="flex items-center gap-2 md:block">
            <Mail className="h-4 w-4 shrink-0 text-violet-400 sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-white md:mt-3">
              Creator Inquiries
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Suggest channels, regional communities, or tournament events to highlight.
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
          <div className="flex items-center gap-2 md:block">
            <Globe2 className="h-4 w-4 shrink-0 text-blue-400 sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-white md:mt-3">
              Game Categories
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Request coverage for emerging titles, competitive leagues, and new regions.
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3 sm:p-5">
          <div className="flex items-center gap-2 md:block">
            <MessageSquare className="h-4 w-4 shrink-0 text-emerald-400 sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-white md:mt-3">
              Platform Feedback
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Report broken embeds, listing issues, or share ideas to improve discovery.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-4 sm:p-8">
        {submitted ? (
          <div className="space-y-3 py-4 text-center">
            <h2 className="font-display text-lg font-semibold text-white">
              Thanks for reaching out
            </h2>
            <p className="mx-auto max-w-md text-sm text-slate-300">
              Your inquiry under <span className="font-medium text-white">{topic}</span> has
              been recorded in this session.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setMessage('');
                  setSubmitted(false);
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.1] sm:min-h-[38px]"
              >
                Send Another Message
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:h-10"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none sm:h-10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-topic"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Topic
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-sm text-slate-200 focus:border-violet-500 focus:outline-none sm:h-10"
              >
                <option value="Creator Directory">Creator Directory</option>
                <option value="Game Category Request">Game Category Request</option>
                <option value="Content Issue">Content Issue</option>
                <option value="General Feedback">General Feedback</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us how we can help..."
                className="w-full rounded-lg border border-white/10 bg-[#090B10] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <a
                href={routeToPath({ page: 'about' })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'about' });
                }}
                className="inline-flex min-h-[40px] items-center justify-center text-xs font-medium text-slate-400 hover:text-white sm:justify-start"
              >
                Learn more about StreamWorld
              </a>
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 sm:min-h-[40px] sm:w-auto"
              >
                Submit Inquiry
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <p className="hidden text-xs font-medium text-slate-400 sm:block">Legal</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Privacy Policy
        </h1>
      </div>

      <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-xs leading-relaxed text-slate-300 sm:space-y-5 sm:p-8 sm:text-sm">
        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            1. Public Browsing &amp; Search Preferences
          </h2>
          <p>
            StreamWorld allows visitors to discover live broadcasts, gaming videos, and
            game hubs without creating an account. Search queries and filter selections
            stay strictly within your active browser session.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            2. Embedded Video Playback
          </h2>
          <p>
            When you open a video or livestream page and play embedded media, playback is
            provided through YouTube&apos;s official embedded player. Viewing interactions
            are governed by Google&apos;s Privacy Policy and YouTube&apos;s Terms of
            Service.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            3. Policy Updates
          </h2>
          <p>
            If future features introduce optional personalization or user preferences,
            this Privacy Policy will be updated transparently before those features launch.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <p className="hidden text-xs font-medium text-slate-400 sm:block">Legal</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Terms of Service
        </h1>
      </div>

      <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-xs leading-relaxed text-slate-300 sm:space-y-5 sm:p-8 sm:text-sm">
        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            1. Platform Purpose
          </h2>
          <p>
            StreamWorld organizes public gaming livestreams, stream replays, and creator
            directories for discovery. StreamWorld does not directly host video files;
            playback links to and embeds public YouTube streams and videos.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            2. Availability &amp; External Links
          </h2>
          <p>
            Broadcast status and video availability depend on the original creator and
            platform availability. Links to external creator channels are provided for
            convenience and attribution.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            3. Intellectual Property
          </h2>
          <p>
            All game titles, publisher trademarks, and creator channel identities remain
            the property of their respective owners.
          </p>
        </section>
      </div>
    </div>
  );
}
