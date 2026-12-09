# StreamWorld Daily Trending Gaming Community Bots (Apps Script Guide)

This automation is **100% separate** from `apps-script/StreamWorldAutomation.gs` (YouTube livestream discovery & archiving). It runs exclusively on **Firebase Spark (Free)** and **Google Apps Script free quotas**—no Cloud Functions, Cloud Run, Blaze billing, paid news APIs, or paid AI models.

---

## Architecture & Universal Game Discovery Engine

- **YouTube Livestream Script (`StreamWorldAutomation.gs`):** Untouched. Keeps its own triggers (`discoverGamingLivestreams`, `archiveEndedLivestreams`) and `YOUTUBE_API_KEY` / `DISCOVERY_BATCH_INDEX` Script Properties.
- **Universal Game Discovery (`StreamWorldCommunityBots.gs`):** Discovers games dynamically from headline/summary structure (quoted titles, `Game Title: Subtitle` patterns, sequel/edition names, official console/platform launches, and 100+ recognized global titles) alongside the 40-game StreamWorld catalog (`BOT_GAME_CATALOG`).
  - Matching a catalog game links `gameSlug` cleanly to `/games/:slug`.
  - Newly discovered, upcoming, indie, or regional titles set `gameSlug: ''` and `gameName: '<Discovered Title>'` so Community Hub discussions display the discovered game without broken `/games/` links.
- **19 Free Public Worldwide Gaming RSS / Atom Sources:** Fetches up to 12 fresh items per feed (`<= 72h` old) across PC Gamer, IGN, GameSpot, Eurogamer, VGC, Gematsu (global/Japanese releases), Rock Paper Shotgun, Nintendo Life, PlayStation Blog, Xbox Wire, GamesIndustry.biz, Steam News, Tom's Hardware, Pocket Gamer, plus scoped Google News RSS feeds for global gaming, esports, competitive tournaments, gaming hardware, and mobile gaming.
- **Platform, Genre & Honest Trend Intelligence:**
  - Classifies platforms (`PC`, `PlayStation`, `Xbox`, `Nintendo Switch`, `Android`, `iOS`) and genres (`FPS & Tactical Shooter`, `Battle Royale`, `RPG & MMORPG`, `MOBA`, `Racing & Simulation`, `Sports`, `Survival & Sandbox`, `Strategy & RTS`, `Fighting`, `Horror & Adventure`, `Indie`, `Casual & Puzzle`, `Gaming Hardware`).
  - Measures multi-source corroboration across distinct outlets: `corroborated_trend` (`>= 2` independent sources covering the story), `official_or_major_event` (official vendor/major showcase announcement), or `recent_gaming_news` (single-source report)—without fabricating popularity numbers.
- **15 Personas & Daily Diversity Controls:** Rotates across all 15 personas (`gamepulse`, `esportsx`, `techgamer`, `mobilearena`, `pixelrift`, `nexusstrike`, `techvortex`, `mobileninja`, `questhunter`, `driftzone`, `indiescope`, `retrobyte`, `strategycore`, `consolesphere`, `battleforge`) while enforcing max 1 post per game per day, 48-hour recent game cooldowns, and balanced genre/platform/source picks.
- **Anti-Spoofing Security:** `firestore.rules` blocks browser clients from setting `isBot: true`, `bot_*` author IDs, spoofing any of the 15 persona names, or writing directly to `community_bot_topics` / `community_bot_activity`. Only the Google Apps Script IAM principal executing against `streamworld-700b6` writes automated posts, replies, topics, activity logs, and `discoveryStats` telemetry.

---

## Setup Instructions (Recommended: Separate Apps Script Project)

1. Go to [script.google.com](https://script.google.com) under the Google account that owns GCP Project `streamworld-700b6` (the same owner account used for `StreamWorldAutomation.gs`).
2. Create a **New project** named `StreamWorld Community Bots` (keeping it separate isolates triggers and properties from your livestream project).
3. Replace `Code.gs` with the contents of `apps-script/StreamWorldCommunityBots.gs`.
4. Open **Project Settings** -> enable **"Show appsscript.json manifest file in editor"** and ensure `oauthScopes` includes:
   ```json
   {
     "timeZone": "UTC",
     "exceptionLogging": "STACKDRIVER",
     "runtimeVersion": "V8",
     "oauthScopes": [
       "https://www.googleapis.com/auth/datastore",
       "https://www.googleapis.com/auth/script.external_request"
     ]
   }
   ```
5. *(Optional)* In **Project Settings -> Script Properties**, add `BOT_FIREBASE_PROJECT_ID = streamworld-700b6` (defaults to `streamworld-700b6` if omitted).
6. **Deploy Updated Firestore Rules (when rules change) & Verify Config in `/admin`:**
   - Sign in to `/admin` as `muhammadkamran4122@gmail.com`.
   - Open **Daily Community Bots** to review Global Discovery telemetry, enable/disable personas, or adjust limits (`dailyPostLimit`, `dailyReplyLimit`, `maxBotRepliesPerThread`).
7. **Run Safe Dry-Run Verification First in Apps Script Editor:**
   - Select `testBotConfigRead` -> **Run** (grants OAuth permissions and confirms Firestore read access).
   - Select `testTopicFetchDryRun` -> **Run** (fetches all enabled RSS/Atom feeds, runs universal game discovery, corroboration clustering, quality scoring, and diversity selection, and logs discovered games/platform/genre stats with **zero Firestore writes**).
8. **Run Once & Install Daily Trigger:**
   - Select `runDailyCommunityBots` -> **Run** to verify live creation of bot discussions/replies in `/community` and telemetry in `/admin`.
   - Select `installDailyCommunityBotsTrigger` -> **Run** to schedule a daily **09:00 UTC** trigger. This function only manages `runDailyCommunityBots` and never touches livestream triggers.

---

## Free Quota & Cost Breakdown

| Service | Daily Bot Usage | Free Tier Allowance | Cost |
| --- | --- | --- | --- |
| Google Apps Script `UrlFetchApp` | ~19 RSS/Atom fetches + ~12–18 Firestore REST calls (~35/day) | 20,000 calls/day | **$0** |
| Apps Script Runtime | ~10–25 seconds/day | 90 minutes/day | **$0** |
| Firestore Reads | ~40–60 reads/run + Admin inspection | 50,000 reads/day (Spark) | **$0** |
| Firestore Writes | ~10–35 writes/run (topics + posts + replies + telemetry/logs) | 20,000 writes/day (Spark) | **$0** |
| Public Gaming RSS/Atom Feeds | 19 free international gaming, esports, indie, mobile & hardware feeds | Free public feeds | **$0** |

---

## Limitations & Moderation Guarantees

- **Discovery Scope:** Headline-driven heuristic extraction primarily covers English/international RSS/Atom sources and does not call paid popularity/SteamDB/Twitch rank APIs. Trending status reflects real multi-source outlet corroboration (`>= 2` sources) or official/major events, never synthetic engagement counts.
- **Transparency:** Every automated post and reply carries `isBot: true` and `botLabel: "Automated"`. RSS-sourced posts show `Topic source` + publication date + verified `https://` source link; evergreen fallback prompts state `General Discussion prompt · Not breaking news`.
- **Moderation:** Bots **never** create fake likes, fake game reviews, fake user profiles, or self-replies, and are capped at **max 3 bot replies per thread**. Super Admin can **Pause All Bots**, toggle or customize any of the 15 personas, adjust daily limits, or **Hide / Remove / Restore** any bot post at any time from `/admin`.
