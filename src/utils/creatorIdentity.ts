import type {
  CreatorFollowTarget,
  CreatorProfile,
  FollowedCreatorItem,
  LiveStreamRecord,
  PublicUserProfile,
  StreamItem,
  VideoRecord,
} from '../types';

export function sanitizeFirestoreId(raw: string, fallback = 'item'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  return cleaned || fallback;
}

export function buildCreatorKey(params: {
  targetUid?: string;
  creatorId?: string;
  channelId?: string;
  channelTitle: string;
}): string {
  if (params.targetUid && params.targetUid.trim()) {
    return `user_${sanitizeFirestoreId(params.targetUid)}`;
  }
  if (params.creatorId && params.creatorId.trim()) {
    return sanitizeFirestoreId(params.creatorId);
  }
  if (params.channelId && params.channelId.trim()) {
    return `yt_${sanitizeFirestoreId(params.channelId)}`;
  }
  return `ch_${sanitizeFirestoreId(params.channelTitle.toLowerCase(), 'creator')}`;
}

export function buildCreatorTargetFromDirectory(
  creator: CreatorProfile
): CreatorFollowTarget {
  return {
    creatorKey: sanitizeFirestoreId(creator.id, 'creator'),
    creatorType: 'directory',
    creatorName: creator.name.slice(0, 200),
    handle: creator.handle.slice(0, 120),
    channelId: '',
    channelUrl: creator.channelUrl.slice(0, 500),
    targetUid: '',
    primaryGame: creator.primaryGameName.slice(0, 100),
    avatarUrl: '',
    accentHex: creator.accentHex.slice(0, 16),
  };
}

export function buildCreatorTargetFromStream(
  stream: LiveStreamRecord
): CreatorFollowTarget {
  const creatorKey = buildCreatorKey({
    channelId: stream.channelId,
    channelTitle: stream.channelTitle,
  });
  return {
    creatorKey,
    creatorType: 'youtube',
    creatorName: stream.channelTitle.slice(0, 200) || 'Gaming Creator',
    handle: stream.channelId ? `@${stream.channelId.slice(0, 24)}` : '',
    channelId: stream.channelId.slice(0, 128),
    channelUrl: stream.channelId
      ? `https://www.youtube.com/channel/${encodeURIComponent(stream.channelId)}`
      : stream.videoUrl.slice(0, 500),
    targetUid: '',
    primaryGame: stream.gameCategory.slice(0, 100),
    avatarUrl: '',
    accentHex: '#8B5CF6',
  };
}

export function buildCreatorTargetFromVideo(
  video: VideoRecord
): CreatorFollowTarget {
  const creatorKey = buildCreatorKey({
    channelId: video.channelId,
    channelTitle: video.channelTitle,
  });
  return {
    creatorKey,
    creatorType: 'youtube',
    creatorName: video.channelTitle.slice(0, 200) || 'Gaming Creator',
    handle: video.channelId ? `@${video.channelId.slice(0, 24)}` : '',
    channelId: video.channelId.slice(0, 128),
    channelUrl: video.channelId
      ? `https://www.youtube.com/channel/${encodeURIComponent(video.channelId)}`
      : video.videoUrl.slice(0, 500),
    targetUid: '',
    primaryGame: video.gameCategory.slice(0, 100),
    avatarUrl: '',
    accentHex: '#60A5FA',
  };
}

export function buildCreatorTargetFromCatalogItem(
  item: StreamItem,
  directoryCreator?: CreatorProfile
): CreatorFollowTarget {
  if (directoryCreator) {
    return buildCreatorTargetFromDirectory(directoryCreator);
  }
  const creatorKey = buildCreatorKey({
    creatorId: item.creatorId,
    channelTitle: item.channelName,
  });
  return {
    creatorKey,
    creatorType: 'directory',
    creatorName: item.channelName.slice(0, 200) || 'Gaming Creator',
    handle: '',
    channelId: '',
    channelUrl: item.youtubeUrl.slice(0, 500),
    targetUid: '',
    primaryGame: item.gameName.slice(0, 100),
    avatarUrl: '',
    accentHex: item.accentHex.slice(0, 16) || '#8B5CF6',
  };
}

export function buildCreatorTargetFromPublicProfile(
  profile: PublicUserProfile
): CreatorFollowTarget {
  return {
    creatorKey: `user_${sanitizeFirestoreId(profile.uid)}`,
    creatorType: 'user',
    creatorName: (profile.displayName || profile.username).slice(0, 200),
    handle: `@${profile.username}`.slice(0, 120),
    channelId: '',
    channelUrl: '',
    targetUid: profile.uid.slice(0, 128),
    primaryGame: 'StreamWorld Player',
    avatarUrl: profile.photoURL.slice(0, 500),
    accentHex: '#8B5CF6',
  };
}

export function doesRecordMatchFollowedCreator(
  record: { channelId?: string; channelTitle: string; creatorId?: string },
  followed: FollowedCreatorItem
): boolean {
  if (
    followed.channelId &&
    record.channelId &&
    followed.channelId.trim() === record.channelId.trim()
  ) {
    return true;
  }

  const recordKey = buildCreatorKey({
    creatorId: record.creatorId,
    channelId: record.channelId,
    channelTitle: record.channelTitle,
  });

  if (recordKey === followed.creatorKey) {
    return true;
  }

  return (
    record.channelTitle.trim().toLowerCase() ===
    followed.creatorName.trim().toLowerCase()
  );
}
