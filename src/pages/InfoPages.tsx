import { Mail, MessageSquare, Globe2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs';
import type { PageRoute } from '../types';
import { routeToPath } from '../utils/routes';

interface InfoPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function AboutPage({ onNavigate }: InfoPageProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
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
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <p className="hidden text-xs font-medium text-violet-300 sm:block">Support &amp; Community</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Contact StreamWorld
        </h1>
        <p className="mt-1 max-w-2xl text-xs text-slate-400 sm:mt-2 sm:text-sm">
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

interface OptionalInfoPageProps {
  onNavigate?: (route: PageRoute) => void;
}

function LegalInlineLink({
  route,
  label,
  onNavigate,
}: {
  route: PageRoute;
  label: string;
  onNavigate?: (route: PageRoute) => void;
}) {
  return (
    <a
      href={routeToPath(route)}
      onClick={(e) => {
        if (!onNavigate) return;
        e.preventDefault();
        onNavigate(route);
      }}
      className="font-medium text-violet-300 underline decoration-violet-400/50 underline-offset-2 transition-colors hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
    >
      {label}
    </a>
  );
}

export function PrivacyPolicyPage({ onNavigate }: OptionalInfoPageProps = {}) {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Privacy Policy', path: '/privacy' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <p className="hidden text-xs font-medium text-slate-400 sm:block">Legal</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-1.5 text-xs text-slate-400 sm:mt-2 sm:text-sm">
          How StreamWorld handles account authentication, profiles, saved activity,
          community contributions, and external links.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-xs leading-relaxed text-slate-300 sm:space-y-6 sm:p-8 sm:text-sm">
        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            1. Public Browsing
          </h2>
          <p>
            You can browse StreamWorld live broadcasts, videos, game hubs, creators,
            community discussions, and the Gaming Gear directory without creating an
            account. Creating an account is only required for personalization, saved
            lists, notifications, and posting community content.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            2. Account Authentication &amp; Google Sign-In
          </h2>
          <p>
            StreamWorld uses Firebase Authentication to manage account access. You may
            register or sign in using an email address and password (including password
            reset and email verification flows) or through Google Sign-In using a popup
            authentication window. Authentication sessions persist in your browser so you
            stay signed in until you sign out.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            3. Private Account Records &amp; Public Gamer Profiles
          </h2>
          <p>
            Account records are stored in Cloud Firestore and separated into private and
            public documents:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
            <li>
              <strong className="font-semibold text-white">Private account profile:</strong>{' '}
              Stores your email address, email verification status, username, display
              name, avatar URL, bio, country, and favourite games. This record is only
              accessible to you and authorized StreamWorld administrators and is not
              publicly displayed.
            </li>
            <li>
              <strong className="font-semibold text-white">Public gamer profile:</strong>{' '}
              Accessible at your profile URL and excludes your email address and
              verification status. It displays your public display name, username,
              avatar URL, bio, and country, plus your favourite games and followed
              creators if you keep those sections visible in your privacy settings.
            </li>
            <li>
              <strong className="font-semibold text-white">Username reservation:</strong>{' '}
              Unique lowercase usernames are recorded in a dedicated registry so no two
              accounts share the same handle.
            </li>
          </ul>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            4. Watch History, Watchlist, Favourites &amp; Following
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
            <li>
              <strong className="font-semibold text-white">Watch history:</strong> Kept
              private to your account. You can remove individual entries or clear your
              entire watch history from your library controls.
            </li>
            <li>
              <strong className="font-semibold text-white">Watchlist:</strong> Kept
              private to your account. You can add or remove saved streams and videos at
              any time.
            </li>
            <li>
              <strong className="font-semibold text-white">Favourites:</strong> Your saved
              favourites collection is private to your account. Your selected favourite
              games appear on your public profile by default and can be hidden using the
              public visibility toggle in your privacy settings.
            </li>
            <li>
              <strong className="font-semibold text-white">Following:</strong> Your
              followed creator list is stored with your account and you can unfollow
              creators at any time. Follower edge records (your account ID, creator key,
              and timestamp) are also stored to calculate follower counts. Followed
              creators appear on your public profile by default and can be hidden using
              your privacy settings.
            </li>
          </ul>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            5. Notifications &amp; Preferences
          </h2>
          <p>
            In-app notifications and your notification and privacy preferences are stored
            privately for your account. You can toggle alerts for followed creator
            livestreams, followed creator videos, and account notices, and delete
            individual notifications from your notification view.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            6. Community Posts, Reviews, Reactions &amp; Reports
          </h2>
          <p>
            When you participate in StreamWorld community features, content you publish—such
            as community discussions, comments and replies, likes or reactions, game
            reviews, and helpful votes—is visible to other users alongside your public
            profile information.
          </p>
          <p>
            When you submit a content report, that report is stored separately in a
            non-public moderation collection and is accessible only to StreamWorld
            administrators for review.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            7. Embedded Video &amp; External Links
          </h2>
          <p>
            Watch pages play media through YouTube&apos;s official embedded player.
            StreamWorld does not host video files directly. Interactions with embedded
            YouTube players are governed by Google&apos;s Privacy Policy and
            YouTube&apos;s Terms of Service.
          </p>
          <p>
            StreamWorld also links to external creator channels and third-party retailer
            pages. Outbound affiliate links on Gaming Gear are marked with{' '}
            <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-slate-200 sm:text-xs">
              rel=&quot;sponsored noopener noreferrer&quot;
            </code>
            , and product images are requested with{' '}
            <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-slate-200 sm:text-xs">
              referrerPolicy=&quot;no-referrer&quot;
            </code>
            . External websites operate under their own privacy policies and terms. For
            more detail on retailer links, see our{' '}
            <LegalInlineLink
              route={{ page: 'affiliateDisclosure' }}
              label="Affiliate Disclosure"
              onNavigate={onNavigate}
            />
            .
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            8. Your Controls &amp; Inquiries
          </h2>
          <p>
            Signed-in users can edit their profile details, remove items from their
            watchlist, favourites, and following lists, clear their watch history, delete
            individual notifications, change notification and public profile visibility
            toggles, and delete their own published community posts, comments, and game
            reviews.
          </p>
          <p>
            For other privacy or account-related inquiries, please reach out through the{' '}
            <LegalInlineLink
              route={{ page: 'contact' }}
              label="Contact page"
              onNavigate={onNavigate}
            />
            .
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            9. Policy Updates
          </h2>
          <p>
            We may update this Privacy Policy as StreamWorld features evolve so it
            continues to accurately reflect how the platform operates.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsOfServicePage({ onNavigate }: OptionalInfoPageProps = {}) {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Terms of Service', path: '/terms' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <p className="hidden text-xs font-medium text-slate-400 sm:block">Legal</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Terms of Service
        </h1>
        <p className="mt-1.5 text-xs text-slate-400 sm:mt-2 sm:text-sm">
          Rules governing access to StreamWorld, user accounts, community content,
          moderation, intellectual property, and external links.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-xs leading-relaxed text-slate-300 sm:space-y-6 sm:p-8 sm:text-sm">
        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            1. Platform Purpose
          </h2>
          <p>
            StreamWorld organizes public gaming livestreams, stream replays, videos,
            creator directories, community discussions, and gaming gear listings for
            discovery. StreamWorld does not host video files directly; playback embeds and
            links to public YouTube streams and videos.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            2. Accounts &amp; Security
          </h2>
          <p>
            Certain features—including saved libraries, following creators, notifications,
            community posts, comments, and game reviews—require a StreamWorld account
            created with email/password authentication or Google Sign-In. You are
            responsible for safeguarding your login credentials, choosing a username that
            does not impersonate another person or brand, and for activity carried out
            under your account.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            3. User-Generated Content
          </h2>
          <p>
            You are solely responsible for content you submit to StreamWorld, including
            your public profile details, community discussions, comments and replies,
            reactions, game reviews, and helpful votes. By posting content publicly on
            StreamWorld, you confirm that you have the right to share it and permit
            StreamWorld to display and store it as part of operating the platform. You may
            delete your own published posts, comments, and game reviews directly.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            4. Prohibited Content &amp; Conduct
          </h2>
          <p>You may not post, share, or link to content that falls into any of the following categories:</p>
          <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
            <li>
              <strong className="font-semibold text-white">Spam:</strong> Unsolicited
              promotion, repetitive posts, or scam links.
            </li>
            <li>
              <strong className="font-semibold text-white">Harassment:</strong> Targeted
              bullying, threats, or personal attacks.
            </li>
            <li>
              <strong className="font-semibold text-white">
                Hate or abusive content:
              </strong>{' '}
              Slurs, hate speech, or severe abusive behavior.
            </li>
            <li>
              <strong className="font-semibold text-white">Inappropriate content:</strong>{' '}
              NSFW, graphic, or unsafe content for the gaming community.
            </li>
            <li>
              <strong className="font-semibold text-white">
                Misleading information:
              </strong>{' '}
              Fake patch notes, deceptive links, or impersonation.
            </li>
            <li>
              <strong className="font-semibold text-white">
                Other safety or guidelines violations:
              </strong>{' '}
              Content that compromises platform integrity, user safety, or applicable law.
            </li>
          </ul>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            5. Content Reporting &amp; Moderation
          </h2>
          <p>
            Community members can flag content using StreamWorld&apos;s reporting tool.
            Reports are stored privately and reviewed by StreamWorld administrators.
            Administrators may hide, remove, or moderate community posts, comments, game
            reviews, livestream listings, and video listings that violate these terms or
            pose safety concerns.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            6. Account Suspension &amp; Termination
          </h2>
          <p>
            Repeated or severe violations of these terms may result in content removal as
            well as restriction, suspension, or termination of access to StreamWorld
            accounts or community features.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            7. Copyright, Trademarks &amp; Takedown Requests
          </h2>
          <p>
            All game titles, publisher trademarks, artwork references, and creator channel
            identities remain the property of their respective owners. Embedded video
            streams are served from YouTube and remain controlled by the original creator
            and YouTube. If you are a rights holder or creator and believe a listing or
            user submission infringes your rights or requires removal, please submit a
            takedown inquiry through our{' '}
            <LegalInlineLink
              route={{ page: 'contact' }}
              label="Contact page"
              onNavigate={onNavigate}
            />
            .
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            8. Availability, External Links &amp; Affiliate Links
          </h2>
          <p>
            Broadcast status and video availability depend on the original creator and
            YouTube. Links to external creator channels are provided for convenience and
            attribution. Outbound product links in the Gaming Gear directory point to
            third-party retailers and may be affiliate links; see our{' '}
            <LegalInlineLink
              route={{ page: 'affiliateDisclosure' }}
              label="Affiliate Disclosure"
              onNavigate={onNavigate}
            />{' '}
            and{' '}
            <LegalInlineLink
              route={{ page: 'privacy' }}
              label="Privacy Policy"
              onNavigate={onNavigate}
            />{' '}
            for details.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            9. Updates to These Terms
          </h2>
          <p>
            StreamWorld may update these Terms of Service as features and community
            policies evolve. Continued use of the platform after updates are posted
            indicates acceptance of the revised terms.
          </p>
        </section>
      </div>
    </div>
  );
}

export function AffiliateDisclosurePage({ onNavigate }: OptionalInfoPageProps = {}) {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-white/[0.08] pb-3 sm:border-none sm:pb-0">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Affiliate Disclosure', path: '/affiliate-disclosure' },
          ]}
          onNavigate={onNavigate}
          className="mb-1.5 sm:mb-2"
        />
        <p className="hidden text-xs font-medium text-slate-400 sm:block">Legal</p>
        <h1 className="font-display text-xl font-bold text-white sm:mt-2 sm:text-3xl lg:text-4xl">
          Affiliate Disclosure
        </h1>
        <p className="mt-1.5 text-xs text-slate-400 sm:mt-2 sm:text-sm">
          Transparency notice regarding outbound retailer links featured in the StreamWorld
          Gaming Gear directory.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border border-white/[0.08] bg-[#10141F] p-4 text-xs leading-relaxed text-slate-300 sm:space-y-6 sm:p-8 sm:text-sm">
        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            1. Affiliate &amp; Sponsored Links
          </h2>
          <p>
            StreamWorld&apos;s Gaming Gear directory features outbound links to products
            listed on third-party marketplaces and retailers, including AliExpress,
            Amazon, eBay, and other supported retailers. Some of these outbound links may
            be affiliate links, meaning StreamWorld may earn a commission on qualifying
            purchases made through them at no additional cost to you.
          </p>
          <p>
            In line with standard web transparency practices, outbound product links on
            StreamWorld carry the{' '}
            <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-slate-200 sm:text-xs">
              rel=&quot;sponsored noopener noreferrer&quot;
            </code>{' '}
            link attribute.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            2. Third-Party Sales &amp; Fulfillment
          </h2>
          <p>
            StreamWorld does not sell products directly, hold inventory, process orders,
            operate a shopping cart or checkout, or collect payment information. Clicking a
            product link takes you directly to the external retailer&apos;s website. All
            displayed product details, prices, currency conversions, stock availability,
            shipping options, taxes, warranties, customer support, and return policies are
            determined and fulfilled solely by the third-party retailer and may change
            without notice.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            3. Product Listings &amp; Independence
          </h2>
          <p>
            Inclusion of an item in the Gaming Gear directory does not represent a
            manufacturer endorsement, certification, or guarantee of product quality,
            compatibility, or lowest price. Always confirm final specifications, pricing,
            seller ratings, and terms directly on the destination retailer page before
            completing any purchase.
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            4. External Media &amp; Privacy
          </h2>
          <p>
            Product images displayed in the Gaming Gear directory are loaded from external
            retailer image sources using{' '}
            <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-slate-200 sm:text-xs">
              referrerPolicy=&quot;no-referrer&quot;
            </code>
            . When you follow a link to a third-party retailer, that retailer&apos;s own
            privacy policy and terms of service govern your visit and any transaction. For
            more information about how StreamWorld handles platform data, review our{' '}
            <LegalInlineLink
              route={{ page: 'privacy' }}
              label="Privacy Policy"
              onNavigate={onNavigate}
            />{' '}
            and{' '}
            <LegalInlineLink
              route={{ page: 'terms' }}
              label="Terms of Service"
              onNavigate={onNavigate}
            />
            .
          </p>
        </section>

        <section className="space-y-1.5 sm:space-y-2">
          <h2 className="font-display text-base font-semibold text-white sm:text-lg">
            5. Questions About This Disclosure
          </h2>
          <p>
            If you have questions about an outbound link or product listing on
            StreamWorld, please contact us through the{' '}
            <LegalInlineLink
              route={{ page: 'contact' }}
              label="Contact page"
              onNavigate={onNavigate}
            />
            .
          </p>
        </section>
      </div>
    </div>
  );
}
