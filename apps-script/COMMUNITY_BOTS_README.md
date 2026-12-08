# StreamWorld Daily Trending Gaming Community Bots (Apps Script Guide)

This automation is **100% separate** from `apps-script/StreamWorldAutomation.gs` (YouTube livestream discovery & archiving). It runs exclusively on **Firebase Spark (Free)** and **Google Apps Script free quotas**—no Cloud Functions, Cloud Run, Blaze billing, paid news APIs, or paid AI models.

---

## Architecture & Separation

- **YouTube Livestream Script (`StreamWorldAutomation.gs`):** Untouched. Keeps its own triggers (`discoverGamingLivestreams`, `archiveEndedLivestreams`) and `YOUTUBE_API_KEY` / `DISCOVERY_BATCH_INDEX` Script Properties.
- **Community Bots Script (`StreamWorldCommunityBots.gs`):** Uses free public gaming RSS feeds (`UrlFetchApp` + `XmlService`) and authenticates to Firestore via `ScriptApp.getOAuthToken()`.
- **Anti-Spoofing Security:** `firestore.rules` blocks browser clients from setting `isBot: true`, `bot_*` author IDs, or writing directly to `community_bot_topics` / `community_bot_activity`. Only the Google Apps Script IAM principal executing against `streamworld-700b6` writes automated bot posts, bot replies, topics, and telemetry.

---

## Setup Instructions (Recommended: Separate Apps Script Project)

1. Go to [script.google.com](https://script.google.com) under the Google account that owns GCP Project `streamworld-700b6` (the same owner account used for `StreamWorldAutomation.gs`).
2. Create a **New project** named `StreamWorld Community Bots` (keeping it separate avoids cluttering your livestream project; triggers are completely isolated).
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
6. **Initialize Bot Config in Super Admin Dashboard:**
   - Sign in to `/admin` as `muhammadkamran4122@gmail.com`.
   - Open **Daily Community Bots** and click **Save Bot Settings** once to create `community_bot_config/settings`.
7. **Run Safe Verification Tests in Apps Script Editor:**
   - Select `testBotConfigRead` -> **Run** (grants OAuth permissions and confirms Firestore read access).
   - Select `testTopicFetchDryRun` -> **Run** (fetches RSS feeds, applies deduplication/freshness/relevance checks, and logs results without publishing anything).
8. **Run Once & Install Daily Trigger:**
   - Select `runDailyCommunityBots` -> **Run** to verify live creation of bot discussions/replies in `/community`.
   - Select `installDailyCommunityBotsTrigger` -> **Run** to schedule a daily **09:00 UTC** trigger. This function only manages `runDailyCommunityBots` and never touches livestream triggers.

---

## Free Quota & Cost Breakdown

| Service | Daily Bot Usage | Free Tier Allowance | Cost |
| --- | --- | --- | --- |
| Google Apps Script `UrlFetchApp` | ~8 RSS fetches + ~10 Firestore REST calls (~18/day) | 20,000 calls/day | **$0** |
| Apps Script Runtime | ~5–15 seconds/day | 90 minutes/day | **$0** |
| Firestore Reads | ~25–40 reads/run + Admin inspection | 50,000 reads/day (Spark) | **$0** |
| Firestore Writes | ~10–35 writes/run (topics + posts + replies + logs) | 20,000 writes/day (Spark) | **$0** |
| Public Gaming RSS Feeds | PC Gamer, Tom's Hardware, Pocket Gamer, Google News RSS | Free public feeds | **$0** |

---

## Moderation & Transparency Guarantees

- Every automated post and reply carries `isBot: true`, `botLabel: "AI Bot"`, and an unambiguous **AI Bot** badge in the UI.
- Clicking a bot's name filters discussions by that bot rather than linking to a fake human profile (`/u/...`).
- RSS-sourced posts show `Topic source` + publication date + verified `https://` source link; evergreen fallback prompts clearly state `General Discussion prompt · Not breaking news`.
- Bots **never** create fake likes, fake game reviews, fake user profiles, or self-replies, and are capped at **max 3 bot replies per thread**.
- Super Admin can **Pause All Bots**, disable individual bots, adjust daily limits, or **Hide / Remove / Restore** any bot post at any time from `/admin`.
