/**
 * StreamWorld — Google Apps Script Automation
 *
 * Manages:
 * 1. discoverGamingLivestreams(): Rotates through the 40-game catalog in batches
 *    of 5 games per execution (6-hour trigger = 4 runs/day; full 40-game cycle
 *    every 48 hours / 8 runs) and upserts active YouTube gaming livestreams into
 *    Firestore collection `live_streams/{videoId}`.
 * 2. archiveEndedLivestreams(): Scheduled separate check using YouTube Data API v3
 *    `videos.list` (batched up to 50 IDs/call) to confirm `liveStreamingDetails.actualEndTime`,
 *    mark `live_streams/{videoId}` as `status: "ended"` (without deleting), and upsert public
 *    completed broadcasts into `videos/{videoId}`.
 *
 * Estimated Daily YouTube Data API v3 Quota Consumption (10,000 units/day default free tier):
 * - discoverGamingLivestreams (every 6 hours = 4 runs/day, 5 games/run):
 *     5 search.list calls * 100 units/call * 4 runs/day = 2,000 units/day
 * - archiveEndedLivestreams (every 30 minutes = 48 runs/day, e.g. up to 250 tracked streams):
 *     5 videos.list calls * 1 unit/call * 48 runs/day   =   240 units/day
 * - Total estimated daily quota                          = ~2,240 units/day (~22.4% of free tier)
 *
 * Configuration (Project Settings -> Script Properties):
 * - YOUTUBE_API_KEY       (Required) Your YouTube Data API v3 key
 * - FIREBASE_PROJECT_ID   (Optional, defaults to "streamworld-700b6")
 * - DISCOVERY_BATCH_INDEX (Auto-managed) Rotating offset across the 40-game catalog
 */

var DEFAULT_PROJECT_ID = 'streamworld-700b6';
var YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
var FIRESTORE_DATABASE_ID = '(default)';
var DISCOVERY_BATCH_SIZE = 5;
var BATCH_INDEX_PROPERTY = 'DISCOVERY_BATCH_INDEX';
var MAX_YOUTUBE_IDS_PER_BATCH = 50;
var MAX_FIRESTORE_COMMIT_WRITES = 200; // Safe margin well below Firestore's 500-write commit limit

/**
 * Complete 40-game catalog synchronized with StreamWorld frontend (`src/data/demoCatalog.ts`).
 * `name` values match canonical catalog titles so `matchGameSlug()` maps every record accurately.
 */
var GAME_CATEGORIES = [
  { slug: 'gta-6', name: 'Grand Theft Auto VI', query: '"GTA 6" OR "GTA VI" OR "Grand Theft Auto VI" live' },
  { slug: 'gta-5', name: 'Grand Theft Auto V', query: '"GTA 5" OR "GTA V" OR "GTA Online" live' },
  { slug: 'minecraft', name: 'Minecraft', query: 'Minecraft live' },
  { slug: 'roblox', name: 'Roblox', query: 'Roblox live' },
  { slug: 'fortnite', name: 'Fortnite', query: 'Fortnite live' },
  { slug: 'pubg-battlegrounds', name: 'PUBG Battlegrounds', query: '"PUBG Battlegrounds" OR "PUBG PC" live' },
  { slug: 'pubg-mobile', name: 'PUBG Mobile', query: '"PUBG Mobile" OR BGMI live' },
  { slug: 'free-fire', name: 'Free Fire', query: '"Free Fire" live' },
  { slug: 'call-of-duty-warzone', name: 'Call of Duty Warzone', query: '"Call of Duty Warzone" OR Warzone live' },
  { slug: 'call-of-duty-mobile', name: 'Call of Duty Mobile', query: '"Call of Duty Mobile" OR CODM live' },
  { slug: 'counter-strike-2', name: 'Counter-Strike 2', query: '"Counter-Strike 2" OR CS2 live' },
  { slug: 'valorant', name: 'VALORANT', query: 'Valorant live' },
  { slug: 'league-of-legends', name: 'League of Legends', query: '"League of Legends" live' },
  { slug: 'dota-2', name: 'Dota 2', query: 'Dota 2 live' },
  { slug: 'mobile-legends-bang-bang', name: 'Mobile Legends: Bang Bang', query: '"Mobile Legends" OR MLBB live' },
  { slug: 'honor-of-kings', name: 'Honor of Kings', query: '"Honor of Kings" live' },
  { slug: 'apex-legends', name: 'Apex Legends', query: '"Apex Legends" live' },
  { slug: 'overwatch-2', name: 'Overwatch 2', query: '"Overwatch 2" live' },
  { slug: 'rainbow-six-siege', name: 'Rainbow Six Siege', query: '"Rainbow Six Siege" OR "R6 Siege" live' },
  { slug: 'rocket-league', name: 'Rocket League', query: '"Rocket League" live' },
  { slug: 'ea-sports-fc-26', name: 'EA Sports FC 26', query: '"EA Sports FC 26" OR "FC 26" OR "EA FC" live' },
  { slug: 'efootball', name: 'eFootball', query: 'eFootball live' },
  { slug: 'genshin-impact', name: 'Genshin Impact', query: '"Genshin Impact" live' },
  { slug: 'honkai-star-rail', name: 'Honkai: Star Rail', query: '"Honkai Star Rail" live' },
  { slug: 'wuthering-waves', name: 'Wuthering Waves', query: '"Wuthering Waves" live' },
  { slug: 'world-of-warcraft', name: 'World of Warcraft', query: '"World of Warcraft" live' },
  { slug: 'final-fantasy-xiv', name: 'Final Fantasy XIV', query: '"Final Fantasy XIV" OR FFXIV live' },
  { slug: 'rust', name: 'Rust', query: '"Rust" gameplay OR wipe live' },
  { slug: 'ark-survival-ascended', name: 'ARK: Survival Ascended', query: '"ARK Survival Ascended" live' },
  { slug: 'palworld', name: 'Palworld', query: 'Palworld live' },
  { slug: 'marvel-rivals', name: 'Marvel Rivals', query: '"Marvel Rivals" live' },
  { slug: 'dead-by-daylight', name: 'Dead by Daylight', query: '"Dead by Daylight" live' },
  { slug: 'brawl-stars', name: 'Brawl Stars', query: '"Brawl Stars" live' },
  { slug: 'clash-royale', name: 'Clash Royale', query: '"Clash Royale" live' },
  { slug: 'clash-of-clans', name: 'Clash of Clans', query: '"Clash of Clans" live' },
  { slug: 'stumble-guys', name: 'Stumble Guys', query: '"Stumble Guys" live' },
  { slug: 'among-us', name: 'Among Us', query: '"Among Us" live' },
  { slug: 'terraria', name: 'Terraria', query: 'Terraria live' },
  { slug: 'elden-ring', name: 'Elden Ring', query: '"Elden Ring" live' },
  { slug: 'red-dead-redemption-2', name: 'Red Dead Redemption 2', query: '"Red Dead Redemption 2" OR RDR2 live' }
];

/**
 * Trigger 1 (every 6 hours):
 * Discovers active gaming livestreams for a rotating batch of 5 games from the
 * 40-game catalog via YouTube Data API v3 `search.list` and upserts them into
 * Firestore `live_streams/{videoId}` (keyed by videoId to prevent duplicates).
 */
function discoverGamingLivestreams() {
  var config = getScriptConfig_();
  var batchState = getNextDiscoveryBatch_(DISCOVERY_BATCH_SIZE);
  var batch = batchState.categories;
  var nowIso = new Date().toISOString();
  var writes = [];
  var seenVideoIds = {};

  var batchNames = [];
  for (var b = 0; b < batch.length; b++) {
    batchNames.push(batch[b].name);
  }
  Logger.log(
    'discoverGamingLivestreams: Processing batch of ' +
      batch.length +
      ' games (offset ' +
      batchState.startIndex +
      ' -> ' +
      batchState.nextIndex +
      '): ' +
      batchNames.join(', ')
  );

  for (var i = 0; i < batch.length; i++) {
    var category = batch[i];
    try {
      var searchUrl =
        YOUTUBE_API_BASE +
        '/search?part=snippet' +
        '&eventType=live' +
        '&type=video' +
        '&videoCategoryId=20' +
        '&maxResults=10' +
        '&q=' +
        encodeURIComponent(category.query) +
        '&key=' +
        encodeURIComponent(config.youtubeApiKey);

      var response = UrlFetchApp.fetch(searchUrl, { muteHttpExceptions: true });
      var statusCode = response.getResponseCode();
      var body = safeParseJson_(response.getContentText());

      if (statusCode !== 200 || !body || body.error) {
        Logger.log(
          'YouTube search.list error for "' +
            category.name +
            '" (HTTP ' +
            statusCode +
            '): ' +
            (body && body.error ? body.error.message : response.getContentText())
        );
        continue;
      }

      var items = body.items || [];
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        var videoId = item && item.id && item.id.videoId ? String(item.id.videoId).trim() : '';
        if (!videoId || seenVideoIds[videoId] || !isValidFirestoreId_(videoId)) {
          continue;
        }
        seenVideoIds[videoId] = true;

        var snippet = item.snippet || {};
        var thumbnailUrl = pickBestThumbnail_(snippet.thumbnails, videoId);
        var fields = {
          videoId: strVal_(videoId),
          title: strVal_(snippet.title || 'Untitled Livestream'),
          channelId: strVal_(snippet.channelId || ''),
          channelTitle: strVal_(snippet.channelTitle || 'Unknown Channel'),
          gameCategory: strVal_(category.name),
          thumbnailUrl: strVal_(thumbnailUrl),
          videoUrl: strVal_('https://www.youtube.com/watch?v=' + encodeURIComponent(videoId)),
          status: strVal_('live'),
          discoveredAt: tsVal_(nowIso),
          publishedAt: tsVal_(snippet.publishedAt || nowIso),
        };

        writes.push({
          update: {
            name: buildDocName_(config.projectId, 'live_streams', videoId),
            fields: fields,
          },
          updateMask: {
            fieldPaths: [
              'videoId',
              'title',
              'channelId',
              'channelTitle',
              'gameCategory',
              'thumbnailUrl',
              'videoUrl',
              'status',
              'discoveredAt',
              'publishedAt',
            ],
          },
        });
      }
    } catch (err) {
      Logger.log('Discovery failure for "' + category.name + '": ' + err);
    }
  }

  if (writes.length > 0) {
    commitFirestoreWrites_(config.projectId, writes);
  }

  PropertiesService.getScriptProperties().setProperty(
    BATCH_INDEX_PROPERTY,
    String(batchState.nextIndex)
  );

  Logger.log(
    'discoverGamingLivestreams completed. Upserted ' +
      writes.length +
      ' unique streams; next batch offset = ' +
      batchState.nextIndex +
      '.'
  );
}

/**
 * Computes the next rotating slice of `batchSize` games from `GAME_CATEGORIES`
 * using `DISCOVERY_BATCH_INDEX` in Script Properties.
 */
function getNextDiscoveryBatch_(batchSize) {
  var total = GAME_CATEGORIES.length;
  var safeBatchSize = Math.min(Math.max(batchSize, 1), total);
  var props = PropertiesService.getScriptProperties();
  var rawIndex = props.getProperty(BATCH_INDEX_PROPERTY);
  var startIndex = parseInt(rawIndex || '0', 10);

  if (isNaN(startIndex) || startIndex < 0 || startIndex >= total) {
    startIndex = 0;
  }

  var categories = [];
  for (var i = 0; i < safeBatchSize; i++) {
    categories.push(GAME_CATEGORIES[(startIndex + i) % total]);
  }

  var nextIndex = (startIndex + safeBatchSize) % total;
  return {
    startIndex: startIndex,
    nextIndex: nextIndex,
    categories: categories,
  };
}

/**
 * Trigger 2 (e.g., every 30 or 60 minutes):
 * Checks previously discovered `live_streams` documents whose status is not "ended".
 * Uses YouTube Data API v3 `videos.list` (up to 50 IDs per call) to confirm whether
 * `liveStreamingDetails.actualEndTime` is set and the broadcast remains public/available.
 *
 * - Never treats absence from `search.list` as ended.
 * - Never deletes `live_streams` documents; marks `status = "ended"`.
 * - Upserts confirmed public ended streams into `videos/{videoId}` without duplicates.
 * - Does NOT archive private, deleted, or unavailable videos into `videos`.
 */
function archiveEndedLivestreams() {
  var config = getScriptConfig_();
  var nowIso = new Date().toISOString();

  // 1. Fetch previously discovered livestreams that are not already marked "ended" or "unavailable"
  var activeDocs = queryNonEndedLiveStreams_(config.projectId);
  if (activeDocs.length === 0) {
    Logger.log('archiveEndedLivestreams: No active live_streams documents to verify.');
    return;
  }

  Logger.log('archiveEndedLivestreams: Checking ' + activeDocs.length + ' live_streams records...');

  var docsById = {};
  var allIds = [];
  for (var i = 0; i < activeDocs.length; i++) {
    var d = activeDocs[i];
    if (d.videoId && isValidFirestoreId_(d.videoId) && !docsById[d.videoId]) {
      docsById[d.videoId] = d;
      allIds.push(d.videoId);
    }
  }

  var firestoreWrites = [];
  var archivedCount = 0;
  var unavailableCount = 0;
  var stillLiveCount = 0;

  // 2. Query YouTube Data API videos.list in batches of 50 video IDs (1 quota unit per batch)
  for (var start = 0; start < allIds.length; start += MAX_YOUTUBE_IDS_PER_BATCH) {
    var batchIds = allIds.slice(start, start + MAX_YOUTUBE_IDS_PER_BATCH);
    var ytMap = fetchYouTubeVideosBatch_(config.youtubeApiKey, batchIds);

    if (ytMap === null) {
      // Request-level API failure (e.g., quota exhausted or transient network error).
      // Abort safely without falsely marking streams as ended or unavailable.
      Logger.log('Aborting batch check cleanly due to YouTube API request failure.');
      break;
    }

    for (var k = 0; k < batchIds.length; k++) {
      var videoId = batchIds[k];
      var existing = docsById[videoId];
      var ytItem = ytMap[videoId];

      // Video deleted or completely invisible to API -> do NOT archive into `videos`
      if (!ytItem) {
        unavailableCount++;
        if (existing.status !== 'unavailable') {
          firestoreWrites.push(
            buildLiveStreamStatusUpdate_(config.projectId, videoId, 'unavailable', null, null)
          );
        }
        continue;
      }

      var statusObj = ytItem.status || {};
      var privacyStatus = statusObj.privacyStatus || '';
      var uploadStatus = statusObj.uploadStatus || '';
      var liveDetails = ytItem.liveStreamingDetails || {};
      var snippet = ytItem.snippet || {};

      var isPublicAvailable =
        privacyStatus === 'public' &&
        uploadStatus !== 'deleted' &&
        uploadStatus !== 'rejected' &&
        uploadStatus !== 'failed';

      // Private, unlisted, rejected, or deleted broadcasts must NOT be archived as public VODs
      if (!isPublicAvailable) {
        unavailableCount++;
        if (existing.status !== 'unavailable') {
          firestoreWrites.push(
            buildLiveStreamStatusUpdate_(config.projectId, videoId, 'unavailable', null, null)
          );
        }
        continue;
      }

      // Only confirm completion via YouTube's actualEndTime
      var actualEndTime = liveDetails.actualEndTime ? String(liveDetails.actualEndTime) : '';
      if (!actualEndTime) {
        stillLiveCount++;
        continue;
      }

      // Confirmed completed public livestream -> archive cleanly
      var actualStartTime = liveDetails.actualStartTime ? String(liveDetails.actualStartTime) : '';
      var resolvedTitle = firstNonEmpty_(snippet.title, existing.title, 'Gaming Livestream Replay');
      var resolvedChannelId = firstNonEmpty_(snippet.channelId, existing.channelId, '');
      var resolvedChannelTitle = firstNonEmpty_(snippet.channelTitle, existing.channelTitle, 'Unknown Channel');
      var resolvedGameCategory = firstNonEmpty_(existing.gameCategory, 'Gaming');
      var resolvedThumb = firstNonEmpty_(
        pickBestThumbnail_(snippet.thumbnails, videoId),
        existing.thumbnailUrl,
        'https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/hqdefault.jpg'
      );
      var resolvedVideoUrl = firstNonEmpty_(
        existing.videoUrl,
        'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId)
      );
      var resolvedPublishedAt = firstNonEmpty_(snippet.publishedAt, existing.publishedAt, actualEndTime);

      // Update live_streams/{videoId} -> status = "ended" (preserve document)
      firestoreWrites.push(
        buildLiveStreamStatusUpdate_(config.projectId, videoId, 'ended', actualEndTime, nowIso)
      );

      // Upsert videos/{videoId} -> keyed by original videoId to prevent duplicates
      var videoFields = {
        videoId: strVal_(videoId),
        title: strVal_(resolvedTitle),
        channelId: strVal_(resolvedChannelId),
        channelTitle: strVal_(resolvedChannelTitle),
        gameCategory: strVal_(resolvedGameCategory),
        thumbnailUrl: strVal_(resolvedThumb),
        videoUrl: strVal_(resolvedVideoUrl),
        publishedAt: tsVal_(resolvedPublishedAt),
        actualEndTime: tsVal_(actualEndTime),
        archivedAt: tsVal_(nowIso),
        status: strVal_('published'),
        source: strVal_('completed_livestream'),
      };

      var videoFieldPaths = [
        'videoId',
        'title',
        'channelId',
        'channelTitle',
        'gameCategory',
        'thumbnailUrl',
        'videoUrl',
        'publishedAt',
        'actualEndTime',
        'archivedAt',
        'status',
        'source',
      ];

      if (actualStartTime) {
        videoFields.actualStartTime = tsVal_(actualStartTime);
        videoFieldPaths.push('actualStartTime');
      }

      firestoreWrites.push({
        update: {
          name: buildDocName_(config.projectId, 'videos', videoId),
          fields: videoFields,
        },
        updateMask: {
          fieldPaths: videoFieldPaths,
        },
      });

      archivedCount++;
    }
  }

  if (firestoreWrites.length > 0) {
    commitFirestoreWrites_(config.projectId, firestoreWrites);
  }

  Logger.log(
    'archiveEndedLivestreams summary -> Checked: ' +
      allIds.length +
      ', Still live/upcoming: ' +
      stillLiveCount +
      ', Archived to videos: ' +
      archivedCount +
      ', Unavailable/Private skipped: ' +
      unavailableCount
  );
}

/**
 * Fetches up to 50 YouTube videos in a single videos.list call (1 quota unit).
 * Returns a map of { [videoId]: YouTubeVideoResource } or null if the API request failed.
 */
function fetchYouTubeVideosBatch_(apiKey, videoIds) {
  if (!videoIds || videoIds.length === 0) return {};

  var url =
    YOUTUBE_API_BASE +
    '/videos?part=snippet,status,liveStreamingDetails' +
    '&id=' +
    encodeURIComponent(videoIds.join(',')) +
    '&key=' +
    encodeURIComponent(apiKey);

  try {
    var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var statusCode = response.getResponseCode();
    var json = safeParseJson_(response.getContentText());

    if (statusCode !== 200 || !json || json.error) {
      Logger.log(
        'YouTube videos.list error (HTTP ' +
          statusCode +
          '): ' +
          (json && json.error ? json.error.message : response.getContentText())
      );
      return null;
    }

    var map = {};
    var items = json.items || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item && item.id) {
        map[String(item.id)] = item;
      }
    }
    return map;
  } catch (err) {
    Logger.log('YouTube videos.list network exception: ' + err);
    return null;
  }
}

/**
 * Queries Firestore `live_streams` for documents whose status is currently "live"
 * (or not "ended" / "unavailable") using Firestore REST `runQuery`.
 */
function queryNonEndedLiveStreams_(projectId) {
  var endpoint =
    'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(projectId) +
    '/databases/' +
    encodeURIComponent(FIRESTORE_DATABASE_ID) +
    '/documents:runQuery';

  var payload = {
    structuredQuery: {
      from: [{ collectionId: 'live_streams' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'NOT_IN',
          value: {
            arrayValue: {
              values: [{ stringValue: 'ended' }, { stringValue: 'unavailable' }],
            },
          },
        },
      },
      limit: 500,
    },
  };

  var response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  var code = response.getResponseCode();
  var text = response.getContentText();
  if (code !== 200) {
    throw new Error('Firestore runQuery failed (HTTP ' + code + '): ' + text);
  }

  var rows = safeParseJson_(text) || [];
  var docs = [];

  for (var i = 0; i < rows.length; i++) {
    var doc = rows[i].document;
    if (!doc || !doc.name) continue;
    var docId = doc.name.split('/').pop();
    var fields = doc.fields || {};

    docs.push({
      docId: docId,
      videoId: readStr_(fields.videoId) || docId,
      title: readStr_(fields.title),
      channelId: readStr_(fields.channelId),
      channelTitle: readStr_(fields.channelTitle),
      gameCategory: readStr_(fields.gameCategory),
      thumbnailUrl: readStr_(fields.thumbnailUrl),
      videoUrl: readStr_(fields.videoUrl),
      publishedAt: readTs_(fields.publishedAt),
      status: readStr_(fields.status),
    });
  }

  return docs;
}

/**
 * Commits Firestore write operations in safe chunks via `documents:commit`.
 */
function commitFirestoreWrites_(projectId, writes) {
  var endpoint =
    'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(projectId) +
    '/databases/' +
    encodeURIComponent(FIRESTORE_DATABASE_ID) +
    '/documents:commit';

  for (var i = 0; i < writes.length; i += MAX_FIRESTORE_COMMIT_WRITES) {
    var chunk = writes.slice(i, i + MAX_FIRESTORE_COMMIT_WRITES);
    var response = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
      },
      payload: JSON.stringify({ writes: chunk }),
      muteHttpExceptions: true,
    });

    var code = response.getResponseCode();
    if (code !== 200) {
      throw new Error(
        'Firestore commit failed (HTTP ' + code + '): ' + response.getContentText()
      );
    }
  }
}

function buildLiveStreamStatusUpdate_(
  projectId,
  videoId,
  newStatus,
  actualEndTimeIso,
  archivedAtIso
) {
  var fields = {
    status: strVal_(newStatus),
  };
  var fieldPaths = ['status'];

  if (actualEndTimeIso) {
    fields.actualEndTime = tsVal_(actualEndTimeIso);
    fieldPaths.push('actualEndTime');
  }
  if (archivedAtIso) {
    fields.archivedAt = tsVal_(archivedAtIso);
    fieldPaths.push('archivedAt');
  }

  return {
    update: {
      name: buildDocName_(projectId, 'live_streams', videoId),
      fields: fields,
    },
    updateMask: {
      fieldPaths: fieldPaths,
    },
  };
}

function buildDocName_(projectId, collectionId, docId) {
  return (
    'projects/' +
    projectId +
    '/databases/' +
    FIRESTORE_DATABASE_ID +
    '/documents/' +
    collectionId +
    '/' +
    docId
  );
}

function getScriptConfig_() {
  var props = PropertiesService.getScriptProperties();
  var youtubeApiKey = props.getProperty('YOUTUBE_API_KEY');
  if (!youtubeApiKey) {
    throw new Error(
      'Missing YOUTUBE_API_KEY in Apps Script Project Settings -> Script Properties.'
    );
  }
  var projectId = props.getProperty('FIREBASE_PROJECT_ID') || DEFAULT_PROJECT_ID;
  return {
    youtubeApiKey: youtubeApiKey.trim(),
    projectId: projectId.trim(),
  };
}

function pickBestThumbnail_(thumbnails, videoId) {
  if (thumbnails) {
    if (thumbnails.maxres && thumbnails.maxres.url) return thumbnails.maxres.url;
    if (thumbnails.standard && thumbnails.standard.url) return thumbnails.standard.url;
    if (thumbnails.high && thumbnails.high.url) return thumbnails.high.url;
    if (thumbnails.medium && thumbnails.medium.url) return thumbnails.medium.url;
    if (thumbnails['default'] && thumbnails['default'].url) return thumbnails['default'].url;
  }
  return 'https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/hqdefault.jpg';
}

function isValidFirestoreId_(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(id);
}

function firstNonEmpty_() {
  for (var i = 0; i < arguments.length; i++) {
    var val = arguments[i];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function strVal_(value) {
  return { stringValue: String(value || '') };
}

function tsVal_(isoString) {
  var date = isoString ? new Date(isoString) : new Date();
  if (isNaN(date.getTime())) {
    date = new Date();
  }
  return { timestampValue: date.toISOString() };
}

function readStr_(field) {
  return field && typeof field.stringValue === 'string' ? field.stringValue : '';
}

function readTs_(field) {
  return field && typeof field.timestampValue === 'string' ? field.timestampValue : '';
}

function safeParseJson_(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}
