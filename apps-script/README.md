# StreamWorld — Google Apps Script Setup & Archiving Guide

This directory contains the server-side Google Apps Script automation (`StreamWorldAutomation.gs`) for discovering live YouTube gaming broadcasts and automatically archiving completed broadcasts into the Firestore `videos` collection.

## Setup Instructions

1. Open your Google Apps Script project bound to Google Cloud project **`streamworld-700b6`**.
2. Paste `StreamWorldAutomation.gs` into your script editor (or merge `archiveEndedLivestreams()` and its helpers into your existing script).
3. In **Project Settings → Script Properties**, ensure these properties are set:
   - `YOUTUBE_API_KEY`: Your YouTube Data API v3 key (never store this in frontend code or `VITE_*` env vars).
   - `FIREBASE_PROJECT_ID`: `streamworld-700b6`
   - `DISCOVERY_BATCH_INDEX` *(auto-managed by script)*: Zero-based offset across the 40-game catalog (`0`–`39`), advancing by `5` after each discovery run.
4. Enable `appsscript.json` manifest viewing in **Project Settings → Show "appsscript.json" manifest file in editor** and ensure OAuth scopes include:
   ```json
   {
     "timeZone": "Etc/UTC",
     "oauthScopes": [
       "https://www.googleapis.com/auth/datastore",
       "https://www.googleapis.com/auth/script.external_request"
     ],
     "runtimeVersion": "V8"
   }
   ```
5. Run `archiveEndedLivestreams()` manually once to authorize the Firestore (`datastore`) and external request scopes.

## Recommended Time-Driven Triggers

| Function | Recommended Schedule | Purpose |
| --- | --- | --- |
| `discoverGamingLivestreams` | Every **6 hours** | Discovers active livestreams via `search.list` for a rotating batch of **5 games** out of the 40-game catalog (completing a full 40-game cycle every 8 runs / 48 hours) into `live_streams/{videoId}`. |
| `archiveEndedLivestreams` | Every **30 to 60 minutes** | Verifies previously discovered non-ended streams via `videos.list` and archives completed public broadcasts into `videos/{videoId}`. |

## How Ended-Stream Confirmation Works

1. Queries `live_streams` for documents whose `status` is not `ended` or `unavailable`.
2. Batches up to **50 `videoId`s** per YouTube Data API v3 `videos.list` call (`part=snippet,status,liveStreamingDetails`).
3. Never assumes absence from `search.list` means a stream has ended.
4. Only confirms completion when YouTube returns `liveStreamingDetails.actualEndTime`.
5. Skips private, deleted, rejected, or unavailable broadcasts (`status.privacyStatus !== 'public'` or omitted by `videos.list`) so non-public videos are never published to `videos`.
6. Preserves existing non-empty metadata, marks `live_streams/{videoId}` as `status = "ended"` (without deleting the document), and upserts `videos/{videoId}` with `status = "published"` and `source = "completed_livestream"`.

## YouTube Data API v3 Quota Consumption

Default daily free-tier quota: **10,000 units/day**.

- **`discoverGamingLivestreams` (`search.list` = 100 units/call):**
  - 5 games per batch × 100 units = **500 units per run**
  - 4 runs/day (every 6 hours) × 500 units = **2,000 units/day**
  - *(Note: Searching all 40 games in a single run would cost `40 × 100 × 4 = 16,000 units/day`, exceeding the daily limit.)*
- **`archiveEndedLivestreams` (`videos.list` = 1 unit/call, up to 50 video IDs/call):**
  - Example with up to 250 tracked active streams: `5 calls × 1 unit = 5 units/run`
  - Every 30 minutes (48 runs/day) = **240 units/day** (or **120 units/day** at 60-minute intervals)
- **Estimated combined daily total:** **~2,240 units/day** (**22.4%** of the 10,000 units/day free quota), leaving **7,760 units/day** of headroom.
