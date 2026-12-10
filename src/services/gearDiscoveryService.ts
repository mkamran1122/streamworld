import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import {
  getFirestoreDb,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  AffiliateNetwork,
  AffiliateProductItem,
  GearDiscoveryCandidateEditInput,
  GearDiscoveryCandidateItem,
  GearDiscoveryCandidateStatus,
  GearDiscoveryCategoryId,
  GearDiscoveryConfidence,
  GearDiscoveryConfig,
  GearDiscoveryConfigInput,
  GearDiscoveryLogItem,
  GearDiscoveryProviderId,
  GearDiscoveryRawCandidate,
  GearDiscoveryScanStatus,
} from '../types';
import {
  AFFILIATE_CURRENCIES,
  AFFILIATE_NETWORKS,
  buildAffiliateProductCreateRecord,
  fetchAllAdminAffiliateProducts,
  normalizeAffiliateTags,
  validateExactHttpsUrl,
  writeAffiliateAuditLog,
  type AffiliateActorContext,
} from './affiliateProductService';
import { APP_CONFIG } from './config';
import {
  getGearDiscoveryProvider,
  type GearAffiliateLinkResponse,
  type GearProductEnrichmentResponse,
  type GearSyncProductsResponse,
} from './gearDiscoveryProvider';
import {
  ALL_GEAR_DISCOVERY_CATEGORY_IDS,
  calculatePopularityScore,
  detectDuplicateCandidate,
  evaluateGamingRelevance,
  getDiscoveryCategoryDefinition,
} from './gearDiscoveryScoring';

export const DEFAULT_GEAR_DISCOVERY_CONFIG: GearDiscoveryConfig = {
  enabled: true,
  enabledCategories: [...ALL_GEAR_DISCOVERY_CATEGORY_IDS],
  minRelevanceScore: 45,
  minRating: null,
  maxCandidatesPerScan: 10,
  requireApprovalBeforePublish: true,
  preferredCurrency: 'USD',
  activeProvider: 'demo_mock',
  scheduleEnabled: false,
  scheduleHourUtc: 9,
  lastScanAtIso: '',
  lastScanStatus: 'idle',
  lastScanMode: 'none',
  lastScanSummary: '',
  lastScanError: '',
  updatedAtIso: '',
  updatedBy: '',
  existsInFirestore: false,
};

function toIsoString(value: unknown): string {
  if (!value) return '';
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    return new Date((value as { seconds: number }).seconds * 1000).toISOString();
  }
  return '';
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return null;
}

function normalizeCategories(raw: unknown): GearDiscoveryCategoryId[] {
  if (!Array.isArray(raw)) {
    return [...ALL_GEAR_DISCOVERY_CATEGORY_IDS];
  }
  const validSet = new Set<string>(ALL_GEAR_DISCOVERY_CATEGORY_IDS);
  const filtered = raw
    .filter((item): item is string => typeof item === 'string')
    .filter((item) => validSet.has(item)) as GearDiscoveryCategoryId[];
  const unique = Array.from(new Set(filtered));
  return unique.length > 0 ? unique : [...ALL_GEAR_DISCOVERY_CATEGORY_IDS];
}

function normalizeProviderId(raw: unknown): GearDiscoveryProviderId {
  return raw === 'aliexpress_api' ? 'aliexpress_api' : 'demo_mock';
}

function normalizeScanStatus(raw: unknown): GearDiscoveryScanStatus {
  if (
    raw === 'success' ||
    raw === 'partial' ||
    raw === 'error' ||
    raw === 'not_configured' ||
    raw === 'idle'
  ) {
    return raw;
  }
  return 'idle';
}

function normalizeCandidateStatus(raw: unknown): GearDiscoveryCandidateStatus {
  if (
    raw === 'approved' ||
    raw === 'rejected' ||
    raw === 'published' ||
    raw === 'pending'
  ) {
    return raw;
  }
  return 'pending';
}

function normalizeConfidence(raw: unknown): GearDiscoveryConfidence {
  if (raw === 'high' || raw === 'medium' || raw === 'low') {
    return raw;
  }
  return 'low';
}

function normalizeNetwork(raw: unknown): AffiliateNetwork {
  return AFFILIATE_NETWORKS.includes(raw as AffiliateNetwork)
    ? (raw as AffiliateNetwork)
    : 'AliExpress';
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? Math.round(val) : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(num, min), max);
}

function buildSafeCandidateDocId(
  providerId: GearDiscoveryProviderId,
  externalProductId: string,
  isDemo: boolean
): string {
  const prefix = isDemo ? 'demo_' : `${providerId}_`;
  const cleanExt = externalProductId
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 90);
  const id = `${prefix}${cleanExt || Date.now().toString(36)}`.slice(0, 120);
  return /^[a-zA-Z0-9_-]+$/.test(id) ? id : `cand_${Date.now().toString(36)}`;
}

export function buildDeterministicCatalogProductId(candidateId: string): string {
  const clean = candidateId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 123);
  return `disc_${clean || 'cand'}`.slice(0, 128);
}

async function writeDiscoveryAuditLog(
  actor: AffiliateActorContext,
  action: string,
  targetType: 'gear_discovery_config' | 'gear_discovery_candidate' | 'affiliate_product',
  targetId: string,
  details: string
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;

  const auditCol = APP_CONFIG.firestoreCollections.adminAuditLogs;
  await addDoc(collection(db, auditCol), {
    actorUid: actor.actorUid,
    actorEmail: actor.actorEmail,
    actorRole: actor.actorRole,
    action: action.slice(0, 80),
    targetType,
    targetId: targetId.slice(0, 180),
    details: details.slice(0, 400),
    createdAt: serverTimestamp(),
  });
}

export async function fetchGearDiscoveryConfig(): Promise<GearDiscoveryConfig> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryConfig;
  const ref = doc(db, col, 'settings');

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ...DEFAULT_GEAR_DISCOVERY_CONFIG };
    }

    const data = snap.data();
    const rawMinRating = toNullableNumber(data.minRating);
    const minRating =
      rawMinRating !== null && rawMinRating >= 1 && rawMinRating <= 5
        ? Math.round(rawMinRating * 10) / 10
        : null;

    const preferredCurrency =
      typeof data.preferredCurrency === 'string' &&
      AFFILIATE_CURRENCIES.includes(data.preferredCurrency.trim().toUpperCase())
        ? data.preferredCurrency.trim().toUpperCase()
        : 'USD';

    const lastScanMode =
      data.lastScanMode === 'demo' || data.lastScanMode === 'aliexpress_api'
        ? data.lastScanMode
        : 'none';

    return {
      enabled: data.enabled !== false,
      enabledCategories: normalizeCategories(data.enabledCategories),
      minRelevanceScore: clampInt(data.minRelevanceScore, 0, 100, 45),
      minRating,
      maxCandidatesPerScan: clampInt(data.maxCandidatesPerScan, 1, 50, 10),
      requireApprovalBeforePublish: data.requireApprovalBeforePublish !== false,
      preferredCurrency,
      activeProvider: normalizeProviderId(data.activeProvider),
      scheduleEnabled: Boolean(data.scheduleEnabled),
      scheduleHourUtc: clampInt(data.scheduleHourUtc, 0, 23, 9),
      lastScanAtIso: toIsoString(data.lastScanAt),
      lastScanStatus: normalizeScanStatus(data.lastScanStatus),
      lastScanMode,
      lastScanSummary: String(data.lastScanSummary ?? ''),
      lastScanError: String(data.lastScanError ?? ''),
      updatedAtIso: toIsoString(data.updatedAt),
      updatedBy: String(data.updatedBy ?? ''),
      existsInFirestore: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${col}/settings`);
  }
}

export async function saveGearDiscoveryConfig(
  input: GearDiscoveryConfigInput,
  actor: AffiliateActorContext
): Promise<GearDiscoveryConfig> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryConfig;
  const ref = doc(db, col, 'settings');

  const enabledCategories = normalizeCategories(input.enabledCategories);
  const minRelevanceScore = clampInt(input.minRelevanceScore, 0, 100, 45);
  const maxCandidatesPerScan = clampInt(input.maxCandidatesPerScan, 1, 50, 10);
  const scheduleHourUtc = clampInt(input.scheduleHourUtc, 0, 23, 9);
  const minRating =
    input.minRating !== null &&
    Number.isFinite(input.minRating) &&
    input.minRating >= 1 &&
    input.minRating <= 5
      ? Math.round(input.minRating * 10) / 10
      : null;
  const preferredCurrency = AFFILIATE_CURRENCIES.includes(
    (input.preferredCurrency || 'USD').trim().toUpperCase()
  )
    ? (input.preferredCurrency || 'USD').trim().toUpperCase()
    : 'USD';
  const activeProvider = normalizeProviderId(input.activeProvider);

  // Firebase Spark has no scheduled Cloud Functions, so unattended scheduled execution remains disabled.
  const scheduleEnabled = false;

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        enabled: Boolean(input.enabled),
        enabledCategories,
        minRelevanceScore,
        minRating,
        maxCandidatesPerScan,
        requireApprovalBeforePublish: Boolean(input.requireApprovalBeforePublish),
        preferredCurrency,
        activeProvider,
        scheduleEnabled,
        scheduleHourUtc,
        lastScanAt: null,
        lastScanStatus: 'idle',
        lastScanMode: 'none',
        lastScanSummary: '',
        lastScanError: '',
        updatedAt: serverTimestamp(),
        updatedBy: actor.actorUid,
      });
    } else {
      await updateDoc(ref, {
        enabled: Boolean(input.enabled),
        enabledCategories,
        minRelevanceScore,
        minRating,
        maxCandidatesPerScan,
        requireApprovalBeforePublish: Boolean(input.requireApprovalBeforePublish),
        preferredCurrency,
        activeProvider,
        scheduleEnabled,
        scheduleHourUtc,
        updatedAt: serverTimestamp(),
        updatedBy: actor.actorUid,
      });
    }

    await writeDiscoveryAuditLog(
      actor,
      'save_gear_discovery_config',
      'gear_discovery_config',
      'settings',
      `Updated Gear Auto Discovery settings (enabled: ${Boolean(input.enabled)}, minScore: ${minRelevanceScore}, approvalRequired: ${Boolean(input.requireApprovalBeforePublish)}, currency: ${preferredCurrency}).`
    );

    return await fetchGearDiscoveryConfig();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${col}/settings`);
  }
}

function mapCandidateData(
  docId: string,
  data: Record<string, unknown>
): GearDiscoveryCandidateItem {
  const created = toIsoString(data.createdAt);
  const updated = toIsoString(data.updatedAt);

  const safeStringArray = (raw: unknown, max: number): string[] =>
    Array.isArray(raw)
      ? raw
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, max)
      : [];

  return {
    id: docId,
    candidateId: String(data.candidateId ?? docId),
    externalProductId: String(data.externalProductId ?? ''),
    providerId: normalizeProviderId(data.providerId),
    isDemo: Boolean(data.isDemo),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    productUrl: String(data.productUrl ?? ''),
    affiliateUrl: String(data.affiliateUrl ?? ''),
    imageUrl: String(data.imageUrl ?? ''),
    sourceCategory: String(data.sourceCategory ?? ''),
    discoveryCategoryId: (typeof data.discoveryCategoryId === 'string'
      ? data.discoveryCategoryId
      : '') as GearDiscoveryCategoryId | '',
    category: String(data.category ?? 'Other Gear'),
    price: String(data.price ?? ''),
    originalPrice: String(data.originalPrice ?? ''),
    currency: String(data.currency ?? 'USD'),
    network: normalizeNetwork(data.network),
    targetRegion: String(data.targetRegion ?? ''),
    tags: safeStringArray(data.tags, 10),
    ordersCount: toNullableNumber(data.ordersCount),
    rating: toNullableNumber(data.rating),
    reviewCount: toNullableNumber(data.reviewCount),
    commissionRate: toNullableNumber(data.commissionRate),
    relevanceScore: clampInt(data.relevanceScore, 0, 100, 0),
    relevanceConfidence: normalizeConfidence(data.relevanceConfidence),
    matchedKeywords: safeStringArray(data.matchedKeywords, 10),
    scoreReasons: safeStringArray(data.scoreReasons, 8),
    popularityScore: clampInt(data.popularityScore, 0, 100, 0),
    availableMetricsCount: clampInt(data.availableMetricsCount, 0, 4, 0),
    reviewStatus: normalizeCandidateStatus(data.reviewStatus),
    rejectionReason: String(data.rejectionReason ?? ''),
    duplicateWarning: String(data.duplicateWarning ?? ''),
    publishedProductId: String(data.publishedProductId ?? ''),
    lastScanId: String(data.lastScanId ?? ''),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
    createdAtIso: created,
    updatedAtIso: updated,
  };
}

function mapCandidateDoc(
  docSnap: QueryDocumentSnapshot
): GearDiscoveryCandidateItem {
  return mapCandidateData(docSnap.id, docSnap.data());
}

export async function fetchGearDiscoveryCandidates(
  maxResults = 100
): Promise<GearDiscoveryCandidateItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;
  const safeLimit = Math.min(Math.max(maxResults, 1), 100);

  try {
    const q = query(
      collection(db, col),
      orderBy('updatedAt', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapCandidateDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export const DISCOVERY_CANDIDATE_PAGE_SIZE = 100;
export const DISCOVERY_CANDIDATE_MAX_PAGES = 20;

/**
 * Fetches all discovery candidates across cursor-paginated pages (limit 100 per query)
 * so duplicate detection, ID lookup, and queue totals cover records beyond #100
 * while staying within Firestore rules and Spark memory bounds.
 */
export async function fetchAllGearDiscoveryCandidates(options?: {
  pageSize?: number;
  maxPages?: number;
}): Promise<GearDiscoveryCandidateItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;
  const pageSize = Math.min(
    Math.max(Math.round(options?.pageSize ?? DISCOVERY_CANDIDATE_PAGE_SIZE), 1),
    100
  );
  const maxPages = Math.min(
    Math.max(Math.round(options?.maxPages ?? DISCOVERY_CANDIDATE_MAX_PAGES), 1),
    50
  );

  try {
    const candidatesById = new Map<string, GearDiscoveryCandidateItem>();
    let lastDoc: QueryDocumentSnapshot | null = null;

    for (let page = 0; page < maxPages; page += 1) {
      const q: Query<DocumentData> = lastDoc
        ? query(
            collection(db, col),
            orderBy('updatedAt', 'desc'),
            startAfter(lastDoc),
            limit(pageSize)
          )
        : query(
            collection(db, col),
            orderBy('updatedAt', 'desc'),
            limit(pageSize)
          );

      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      for (const docSnap of snap.docs) {
        if (!candidatesById.has(docSnap.id)) {
          candidatesById.set(docSnap.id, mapCandidateDoc(docSnap));
        }
      }

      if (snap.empty || snap.docs.length < pageSize) {
        break;
      }
      lastDoc = snap.docs[snap.docs.length - 1];
    }

    return Array.from(candidatesById.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function fetchGearDiscoveryLogs(
  maxResults = 30
): Promise<GearDiscoveryLogItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryLogs;
  const safeLimit = Math.min(Math.max(maxResults, 1), 100);

  try {
    const q = query(
      collection(db, col),
      orderBy('createdAt', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        logId: String(data.logId ?? docSnap.id),
        providerId: normalizeProviderId(data.providerId),
        isDemo: Boolean(data.isDemo),
        status: normalizeScanStatus(data.status),
        scannedCount: clampInt(data.scannedCount, 0, 1000, 0),
        acceptedCount: clampInt(data.acceptedCount, 0, 1000, 0),
        filteredOutCount: clampInt(data.filteredOutCount, 0, 1000, 0),
        duplicateCount: clampInt(data.duplicateCount, 0, 1000, 0),
        summary: String(data.summary ?? ''),
        errorMessage: String(data.errorMessage ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export interface RunGearDiscoveryScanResult {
  log: GearDiscoveryLogItem;
  filteredOutDetails: Array<{
    externalProductId: string;
    title: string;
    relevanceScore: number;
    reason: string;
  }>;
  config: GearDiscoveryConfig;
}

async function recordScanTelemetryOnConfig(params: {
  config: GearDiscoveryConfig;
  status: GearDiscoveryScanStatus;
  mode: 'demo' | 'aliexpress_api' | 'none';
  summary: string;
  errorMessage: string;
  actor: AffiliateActorContext;
}): Promise<GearDiscoveryConfig> {
  const db = getFirestoreDb();
  if (!db) return params.config;

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryConfig;
  const ref = doc(db, col, 'settings');

  const existingSnap = await getDoc(ref);
  if (!existingSnap.exists()) {
    await setDoc(ref, {
      enabled: params.config.enabled,
      enabledCategories: params.config.enabledCategories,
      minRelevanceScore: params.config.minRelevanceScore,
      minRating: params.config.minRating,
      maxCandidatesPerScan: params.config.maxCandidatesPerScan,
      requireApprovalBeforePublish: params.config.requireApprovalBeforePublish,
      preferredCurrency: params.config.preferredCurrency,
      activeProvider: params.config.activeProvider,
      scheduleEnabled: false,
      scheduleHourUtc: params.config.scheduleHourUtc,
      lastScanAt: serverTimestamp(),
      lastScanStatus: params.status,
      lastScanMode: params.mode,
      lastScanSummary: params.summary.slice(0, 300),
      lastScanError: params.errorMessage.slice(0, 300),
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.actorUid,
    });
  } else {
    await updateDoc(ref, {
      lastScanAt: serverTimestamp(),
      lastScanStatus: params.status,
      lastScanMode: params.mode,
      lastScanSummary: params.summary.slice(0, 300),
      lastScanError: params.errorMessage.slice(0, 300),
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.actorUid,
    });
  }

  return await fetchGearDiscoveryConfig();
}

export async function runGearDiscoveryScan(params: {
  providerId: GearDiscoveryProviderId;
  config: GearDiscoveryConfig;
  existingProducts: readonly AffiliateProductItem[];
  existingCandidates: readonly GearDiscoveryCandidateItem[];
  actor: AffiliateActorContext;
}): Promise<RunGearDiscoveryScanResult> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const { providerId, config, existingProducts, existingCandidates, actor } = params;
  const logsCol = APP_CONFIG.firestoreCollections.gearDiscoveryLogs;
  const candidatesCol = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;

  const logRef = doc(collection(db, logsCol));
  const scanId = logRef.id;

  if (!config.enabled) {
    const errorMsg =
      'Discovery module is currently disabled in Discovery Settings. Enable it before running a scan.';
    try {
      await setDoc(logRef, {
        logId: scanId,
        providerId,
        isDemo: providerId === 'demo_mock',
        status: 'error',
        scannedCount: 0,
        acceptedCount: 0,
        filteredOutCount: 0,
        duplicateCount: 0,
        summary: 'Scan blocked because discovery module is disabled.',
        errorMessage: errorMsg,
        actorEmail: actor.actorEmail,
        createdAt: serverTimestamp(),
      });
      const updatedConfig = await recordScanTelemetryOnConfig({
        config,
        status: 'error',
        mode: providerId === 'demo_mock' ? 'demo' : 'aliexpress_api',
        summary: 'Scan blocked: module disabled.',
        errorMessage: errorMsg,
        actor,
      });
      return {
        log: {
          id: scanId,
          logId: scanId,
          providerId,
          isDemo: providerId === 'demo_mock',
          status: 'error',
          scannedCount: 0,
          acceptedCount: 0,
          filteredOutCount: 0,
          duplicateCount: 0,
          summary: 'Scan blocked because discovery module is disabled.',
          errorMessage: errorMsg,
          actorEmail: actor.actorEmail,
          createdAtIso: new Date().toISOString(),
        },
        filteredOutDetails: [],
        config: updatedConfig,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${logsCol}/${scanId}`);
    }
  }

  const adapter = getGearDiscoveryProvider(providerId);
  const response = await adapter.discoverPopularProducts({
    maxResults: config.maxCandidatesPerScan,
    preferredCurrency: config.preferredCurrency,
    enabledCategories: config.enabledCategories,
  });

  if (!response.ok) {
    const summaryText =
      providerId === 'aliexpress_api'
        ? 'AliExpress API scan unavailable (application pending approval).'
        : 'Discovery scan failed.';
    try {
      await setDoc(logRef, {
        logId: scanId,
        providerId,
        isDemo: response.isDemo,
        status: response.status,
        scannedCount: 0,
        acceptedCount: 0,
        filteredOutCount: 0,
        duplicateCount: 0,
        summary: summaryText,
        errorMessage: response.errorMessage.slice(0, 300),
        actorEmail: actor.actorEmail,
        createdAt: serverTimestamp(),
      });
      const updatedConfig = await recordScanTelemetryOnConfig({
        config,
        status: response.status,
        mode: providerId === 'aliexpress_api' ? 'aliexpress_api' : 'demo',
        summary: summaryText,
        errorMessage: response.errorMessage,
        actor,
      });

      return {
        log: {
          id: scanId,
          logId: scanId,
          providerId,
          isDemo: response.isDemo,
          status: response.status,
          scannedCount: 0,
          acceptedCount: 0,
          filteredOutCount: 0,
          duplicateCount: 0,
          summary: summaryText,
          errorMessage: response.errorMessage,
          actorEmail: actor.actorEmail,
          createdAtIso: new Date().toISOString(),
        },
        filteredOutDetails: [],
        config: updatedConfig,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${logsCol}/${scanId}`);
    }
  }

  const filteredOutDetails: RunGearDiscoveryScanResult['filteredOutDetails'] = [];
  const passedEntries: Array<{
    raw: GearDiscoveryRawCandidate;
    relevance: ReturnType<typeof evaluateGamingRelevance>;
    candidateId: string;
    docRef: ReturnType<typeof doc>;
  }> = [];

  for (const raw of response.candidates) {
    const relevance = evaluateGamingRelevance(raw, {
      minRelevanceScore: config.minRelevanceScore,
      allowedCategories: config.enabledCategories,
      minRating: config.minRating,
    });

    if (!relevance.passedFilter) {
      filteredOutDetails.push({
        externalProductId: raw.externalProductId,
        title: raw.title,
        relevanceScore: relevance.score,
        reason: relevance.filterFailureReason,
      });
      continue;
    }

    const candidateId = buildSafeCandidateDocId(
      raw.providerId,
      raw.externalProductId,
      raw.isDemo
    );

    passedEntries.push({
      raw,
      relevance,
      candidateId,
      docRef: doc(db, candidatesCol, candidateId),
    });
  }

  // Verify authoritative existence in Firestore for every accepted candidate ID so
  // candidates beyond paginated memory or created in another session are updated
  // without blindly calling batch.set() and violating immutable createdAt/createdBy rules.
  let existingSnaps;
  try {
    existingSnaps = await Promise.all(
      passedEntries.map((entry) => getDoc(entry.docRef))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, candidatesCol);
  }

  const workingCandidates: GearDiscoveryCandidateItem[] = [...existingCandidates];
  const workingById = new Map(
    workingCandidates.map((item) => [item.candidateId, item])
  );

  for (let idx = 0; idx < passedEntries.length; idx += 1) {
    const snap = existingSnaps[idx];
    if (snap.exists() && !workingById.has(passedEntries[idx].candidateId)) {
      const hydrated = mapCandidateData(snap.id, snap.data());
      workingCandidates.push(hydrated);
      workingById.set(hydrated.candidateId, hydrated);
    }
  }

  let acceptedCount = 0;
  let duplicateCount = 0;

  const batch = writeBatch(db);

  for (let idx = 0; idx < passedEntries.length; idx += 1) {
    const { raw, relevance, candidateId, docRef } = passedEntries[idx];
    const existingSnap = existingSnaps[idx];
    const existingRecord = existingSnap.exists()
      ? mapCandidateData(existingSnap.id, existingSnap.data())
      : workingById.get(candidateId);

    const dupStatus = detectDuplicateCandidate(
      {
        candidateId,
        externalProductId: raw.externalProductId,
        productUrl: raw.productUrl,
        affiliateUrl: raw.affiliateUrl,
        title: raw.title,
      },
      existingProducts,
      workingCandidates
    );

    if (dupStatus.isDuplicate) {
      duplicateCount += 1;
    }

    const popularity = calculatePopularityScore(raw);

    const safeProductUrl = validateExactHttpsUrl(raw.productUrl) ?? '';
    const safeAffiliateUrl = validateExactHttpsUrl(raw.affiliateUrl) ?? '';
    const safeImageUrl = validateExactHttpsUrl(raw.imageUrl) ?? '';
    const cleanTags = normalizeAffiliateTags(raw.tags);

    const nextReviewStatus: GearDiscoveryCandidateStatus = existingRecord
      ? existingRecord.reviewStatus
      : 'pending';

    const updateFields = {
      candidateId,
      externalProductId: raw.externalProductId.slice(0, 128),
      providerId: raw.providerId,
      isDemo: existingRecord ? existingRecord.isDemo : Boolean(raw.isDemo),
      title: raw.title.slice(0, 160),
      description: raw.description.slice(0, 600),
      productUrl: safeProductUrl,
      affiliateUrl: safeAffiliateUrl,
      imageUrl: safeImageUrl,
      sourceCategory: raw.sourceCategory.slice(0, 120),
      discoveryCategoryId: (relevance.matchedCategory ?? '') as
        | GearDiscoveryCategoryId
        | '',
      category: relevance.mappedCatalogCategory.slice(0, 64),
      price: raw.price.slice(0, 32),
      originalPrice: raw.originalPrice.slice(0, 32),
      currency: (raw.currency || config.preferredCurrency || 'USD').slice(0, 10),
      network: raw.network,
      targetRegion: raw.targetRegion.slice(0, 64),
      tags: cleanTags,
      ordersCount: raw.ordersCount,
      rating: raw.rating,
      reviewCount: raw.reviewCount,
      commissionRate: raw.commissionRate,
      relevanceScore: relevance.score,
      relevanceConfidence: relevance.confidence,
      matchedKeywords: relevance.matchedKeywords.slice(0, 10),
      scoreReasons: relevance.scoreReasons.slice(0, 8),
      popularityScore: popularity.score,
      availableMetricsCount: popularity.availableSignalsCount,
      reviewStatus: nextReviewStatus,
      rejectionReason: existingRecord?.rejectionReason ?? '',
      duplicateWarning: dupStatus.isDuplicate ? dupStatus.duplicateReason.slice(0, 240) : '',
      publishedProductId: existingRecord?.publishedProductId ?? '',
      lastScanId: scanId,
      updatedBy: actor.actorUid,
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      batch.update(docRef, updateFields);
    } else {
      batch.set(docRef, {
        ...updateFields,
        createdBy: actor.actorUid,
        createdAt: serverTimestamp(),
      });
      const newCandidate: GearDiscoveryCandidateItem = {
        id: candidateId,
        ...updateFields,
        reviewStatus: nextReviewStatus,
        createdBy: actor.actorUid,
        createdAtIso: new Date().toISOString(),
        updatedAtIso: new Date().toISOString(),
      };
      workingCandidates.push(newCandidate);
      workingById.set(candidateId, newCandidate);
    }

    acceptedCount += 1;
  }

  const summary = response.isDemo
    ? `DEMO scan checked ${response.candidates.length} sample items: ${acceptedCount} passed relevance filter, ${filteredOutDetails.length} filtered out, ${duplicateCount} duplicate flags.`
    : `API scan checked ${response.candidates.length} items: ${acceptedCount} accepted, ${filteredOutDetails.length} filtered out.`;

  batch.set(logRef, {
    logId: scanId,
    providerId,
    isDemo: response.isDemo,
    status: 'success',
    scannedCount: response.candidates.length,
    acceptedCount,
    filteredOutCount: filteredOutDetails.length,
    duplicateCount,
    summary: summary.slice(0, 300),
    errorMessage: '',
    actorEmail: actor.actorEmail,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();

    const updatedConfig = await recordScanTelemetryOnConfig({
      config,
      status: 'success',
      mode: response.isDemo ? 'demo' : 'aliexpress_api',
      summary,
      errorMessage: '',
      actor,
    });

    await writeDiscoveryAuditLog(
      actor,
      response.isDemo ? 'run_gear_discovery_demo_scan' : 'run_gear_discovery_scan',
      'gear_discovery_config',
      'settings',
      summary
    );

    return {
      log: {
        id: scanId,
        logId: scanId,
        providerId,
        isDemo: response.isDemo,
        status: 'success',
        scannedCount: response.candidates.length,
        acceptedCount,
        filteredOutCount: filteredOutDetails.length,
        duplicateCount,
        summary,
        errorMessage: '',
        actorEmail: actor.actorEmail,
        createdAtIso: new Date().toISOString(),
      },
      filteredOutDetails,
      config: updatedConfig,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, candidatesCol);
  }
}

export async function updateDiscoveryCandidateDetails(
  candidate: GearDiscoveryCandidateItem,
  updates: GearDiscoveryCandidateEditInput,
  config: GearDiscoveryConfig,
  existingProducts: readonly AffiliateProductItem[],
  existingCandidates: readonly GearDiscoveryCandidateItem[],
  actor: AffiliateActorContext
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const title = (updates.title ?? '').replace(/\s+/g, ' ').trim();
  if (title.length < 2 || title.length > 160) {
    throw new Error('Product title must be between 2 and 160 characters.');
  }

  const productUrl = validateExactHttpsUrl(updates.productUrl ?? '');
  if (!productUrl) {
    throw new Error('Product URL must be a valid external https:// link without spaces.');
  }

  const affiliateUrl = validateExactHttpsUrl(updates.affiliateUrl ?? '');
  if (!affiliateUrl) {
    throw new Error('Affiliate URL must be a valid external https:// link without spaces.');
  }

  let imageUrl = '';
  if ((updates.imageUrl ?? '').trim()) {
    const validatedImage = validateExactHttpsUrl(updates.imageUrl);
    if (!validatedImage) {
      throw new Error('Image URL must be a valid external https:// link or left blank.');
    }
    imageUrl = validatedImage;
  }

  const cleanPrice = (updates.price ?? '').trim().replace(/,/g, '');
  if (cleanPrice && !/^\d{1,9}(?:\.\d{1,2})?$/.test(cleanPrice)) {
    throw new Error('Price must be a valid positive number (e.g. 49.99).');
  }
  const cleanOriginalPrice = (updates.originalPrice ?? '').trim().replace(/,/g, '');
  if (cleanOriginalPrice && !/^\d{1,9}(?:\.\d{1,2})?$/.test(cleanOriginalPrice)) {
    throw new Error('Original price must be a valid positive number.');
  }
  if (cleanPrice && cleanOriginalPrice) {
    const priceNum = Number(cleanPrice);
    const origNum = Number(cleanOriginalPrice);
    if (Number.isFinite(priceNum) && Number.isFinite(origNum) && origNum <= priceNum) {
      throw new Error('Original price must be greater than current price when both are set.');
    }
  }

  const currency = (updates.currency || 'USD').trim().toUpperCase().slice(0, 10);
  if (currency.length < 2) {
    throw new Error('Currency code must be at least 2 characters (e.g. USD).');
  }

  const tags = normalizeAffiliateTags(updates.tags);
  const relevance = evaluateGamingRelevance(
    {
      title,
      description: (updates.description ?? '').trim(),
      sourceCategory: candidate.sourceCategory,
      tags,
      rating: candidate.rating,
    },
    {
      minRelevanceScore: config.minRelevanceScore,
      allowedCategories: config.enabledCategories,
      minRating: config.minRating,
    }
  );

  const popularity = calculatePopularityScore({
    ordersCount: candidate.ordersCount,
    rating: candidate.rating,
    reviewCount: candidate.reviewCount,
    price: cleanPrice,
    originalPrice: cleanOriginalPrice,
  });

  const dupStatus = detectDuplicateCandidate(
    {
      candidateId: candidate.candidateId,
      externalProductId: candidate.externalProductId,
      productUrl,
      affiliateUrl,
      title,
    },
    existingProducts,
    existingCandidates
  );

  const selectedDef = getDiscoveryCategoryDefinition(updates.discoveryCategoryId);
  const nextCategory =
    (updates.category ?? '').replace(/\s+/g, ' ').trim().slice(0, 64) ||
    selectedDef?.mappedCatalogCategory ||
    relevance.mappedCatalogCategory;
  if (nextCategory.length < 2) {
    throw new Error('Catalog category must be between 2 and 64 characters.');
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;
  const docRef = doc(db, col, candidate.candidateId);

  try {
    await updateDoc(docRef, {
      title: title.slice(0, 160),
      description: (updates.description ?? '').trim().slice(0, 600),
      category: nextCategory,
      discoveryCategoryId: updates.discoveryCategoryId || relevance.matchedCategory || '',
      productUrl,
      affiliateUrl,
      imageUrl,
      price: cleanPrice,
      originalPrice: cleanOriginalPrice,
      currency,
      network: normalizeNetwork(updates.network),
      targetRegion: (updates.targetRegion ?? '').replace(/\s+/g, ' ').trim().slice(0, 64),
      tags,
      relevanceScore: relevance.score,
      relevanceConfidence: relevance.confidence,
      matchedKeywords: relevance.matchedKeywords.slice(0, 10),
      scoreReasons: relevance.scoreReasons.slice(0, 8),
      popularityScore: popularity.score,
      availableMetricsCount: popularity.availableSignalsCount,
      duplicateWarning: dupStatus.isDuplicate ? dupStatus.duplicateReason.slice(0, 240) : '',
      updatedBy: actor.actorUid,
      updatedAt: serverTimestamp(),
    });

    await writeDiscoveryAuditLog(
      actor,
      'edit_discovery_candidate',
      'gear_discovery_candidate',
      candidate.candidateId,
      `Enriched discovery candidate "${title}".`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${col}/${candidate.candidateId}`);
  }
}

export async function setDiscoveryCandidateReviewStatus(params: {
  candidate: GearDiscoveryCandidateItem;
  nextStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  actor: AffiliateActorContext;
}): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  if (params.nextStatus === 'approved') {
    const cleanTitle = (params.candidate.title ?? '').trim();
    const cleanCategory = (params.candidate.category ?? '').trim();
    if (cleanTitle.length < 2 || cleanCategory.length < 2) {
      throw new Error(
        'Cannot approve candidate: title and category are required. Edit details first.'
      );
    }
    if (!validateExactHttpsUrl(params.candidate.affiliateUrl ?? '')) {
      throw new Error(
        'Cannot approve candidate: a valid external https:// Affiliate URL is required.'
      );
    }
    if (!validateExactHttpsUrl(params.candidate.productUrl ?? '')) {
      throw new Error(
        'Cannot approve candidate: a valid external https:// Product URL is required.'
      );
    }
    if (
      params.candidate.imageUrl.trim() &&
      !validateExactHttpsUrl(params.candidate.imageUrl)
    ) {
      throw new Error(
        'Cannot approve candidate: Image URL is invalid. Edit details first.'
      );
    }
  }

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;
  const docRef = doc(db, col, params.candidate.candidateId);

  try {
    await updateDoc(docRef, {
      reviewStatus: params.nextStatus,
      rejectionReason:
        params.nextStatus === 'rejected'
          ? (params.rejectionReason ?? '').trim().slice(0, 300)
          : '',
      updatedBy: params.actor.actorUid,
      updatedAt: serverTimestamp(),
    });

    await writeDiscoveryAuditLog(
      params.actor,
      `mark_discovery_candidate_${params.nextStatus}`,
      'gear_discovery_candidate',
      params.candidate.candidateId,
      `Marked candidate "${params.candidate.title}" as "${params.nextStatus}".`
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${col}/${params.candidate.candidateId}`
    );
  }
}

/**
 * Atomically and idempotently publishes an approved, non-demo candidate to the
 * `affiliate_products` collection inside a Firestore transaction, ensuring
 * concurrent publish attempts or retries cannot create duplicate catalog items.
 */
export async function publishDiscoveryCandidateToCatalog(params: {
  candidate: GearDiscoveryCandidateItem;
  config: GearDiscoveryConfig;
  existingProducts: readonly AffiliateProductItem[];
  actor: AffiliateActorContext;
}): Promise<string> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const { candidate, config, actor } = params;

  if (candidate.isDemo || candidate.providerId === 'demo_mock') {
    throw new Error(
      'Demo candidates cannot be published to the public Gaming Gear page. Real AliExpress API credentials are required for live product publishing.'
    );
  }

  const allCatalogProducts = await fetchAllAdminAffiliateProducts();

  const candidatesCol = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;
  const productsCol = APP_CONFIG.firestoreCollections.affiliateProducts;
  const productId = buildDeterministicCatalogProductId(candidate.candidateId);
  const candidateRef = doc(db, candidatesCol, candidate.candidateId);
  const productRef = doc(db, productsCol, productId);

  let committedSummary: {
    productId: string;
    title: string;
    network: AffiliateNetwork;
    status: 'published';
  };

  try {
    committedSummary = await runTransaction(db, async (tx) => {
      const [candidateSnap, existingProductSnap] = await Promise.all([
        tx.get(candidateRef),
        tx.get(productRef),
      ]);

      if (!candidateSnap.exists()) {
        throw new Error('Discovery candidate no longer exists.');
      }

      const freshCandidate = mapCandidateData(
        candidateSnap.id,
        candidateSnap.data()
      );

      if (freshCandidate.isDemo || freshCandidate.providerId === 'demo_mock') {
        throw new Error(
          'Demo candidates cannot be published to the public Gaming Gear page. Real AliExpress API credentials are required for live product publishing.'
        );
      }

      if (
        freshCandidate.reviewStatus === 'published' ||
        freshCandidate.publishedProductId.trim() !== ''
      ) {
        throw new Error(
          'This discovery candidate has already been published to Gaming Gear.'
        );
      }

      if (freshCandidate.reviewStatus !== 'approved') {
        throw new Error(
          'Only approved discovery candidates can be published. Approve this candidate first.'
        );
      }

      if (existingProductSnap.exists()) {
        throw new Error(
          'A catalog product for this discovery candidate already exists.'
        );
      }

      if (!validateExactHttpsUrl(freshCandidate.productUrl ?? '')) {
        throw new Error(
          'Cannot publish candidate: a valid external https:// Product URL is required. Edit details first.'
        );
      }

      const dupCheck = detectDuplicateCandidate(
        {
          candidateId: freshCandidate.candidateId,
          externalProductId: freshCandidate.externalProductId,
          productUrl: freshCandidate.productUrl,
          affiliateUrl: freshCandidate.affiliateUrl,
          title: freshCandidate.title,
        },
        allCatalogProducts,
        []
      );
      if (dupCheck.isDuplicate) {
        throw new Error(`Duplicate detected: ${dupCheck.duplicateReason}`);
      }

      const { payload, record } = buildAffiliateProductCreateRecord(
        productId,
        {
          title: freshCandidate.title,
          description: freshCandidate.description,
          affiliateUrl: freshCandidate.affiliateUrl,
          imageUrl: freshCandidate.imageUrl,
          category: freshCandidate.category,
          price: freshCandidate.price,
          currency: freshCandidate.currency || config.preferredCurrency || 'USD',
          originalPrice: freshCandidate.originalPrice,
          network: freshCandidate.network,
          targetRegion: freshCandidate.targetRegion,
          tags: freshCandidate.tags,
          status: 'published',
        },
        actor
      );

      if (payload.price && Number(payload.price) <= 0) {
        throw new Error('Price must be greater than zero when provided.');
      }
      if (payload.price && !payload.currency) {
        throw new Error('Currency code is required when price is provided.');
      }
      if (
        payload.price &&
        payload.originalPrice &&
        Number(payload.originalPrice) <= Number(payload.price)
      ) {
        throw new Error(
          'Original price must be greater than current price when both are set.'
        );
      }

      tx.set(productRef, record);
      tx.update(candidateRef, {
        reviewStatus: 'published',
        publishedProductId: productId,
        updatedBy: actor.actorUid,
        updatedAt: serverTimestamp(),
      });

      return {
        productId,
        title: payload.title,
        network: payload.network,
        status: 'published' as const,
      };
    });
  } catch (error) {
    if (error instanceof Error && !('code' in error)) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${candidatesCol}/${candidate.candidateId}`
    );
  }

  try {
    await writeAffiliateAuditLog(
      actor,
      'create_affiliate_product',
      committedSummary.productId,
      `Published affiliate product "${committedSummary.title}" (${committedSummary.network}, status: ${committedSummary.status}) from discovery candidate "${candidate.candidateId}".`
    );
  } catch (auditError) {
    console.warn(
      'Secondary audit log failed after candidate publish commit:',
      auditError
    );
  }

  return committedSummary.productId;
}

export async function inspectCandidateDetailsWithProvider(
  candidate: GearDiscoveryCandidateItem
): Promise<GearProductEnrichmentResponse> {
  const adapter = getGearDiscoveryProvider(candidate.providerId);
  return adapter.enrichProductDetails(candidate.externalProductId, {
    preferredCurrency: candidate.currency,
    targetRegion: candidate.targetRegion,
  });
}

export async function generateAffiliateLinkWithProvider(
  candidate: GearDiscoveryCandidateItem
): Promise<GearAffiliateLinkResponse> {
  const adapter = getGearDiscoveryProvider(candidate.providerId);
  return adapter.generateAffiliateLink(
    candidate.productUrl || candidate.affiliateUrl,
    candidate.externalProductId
  );
}

export async function syncCatalogProductsWithProvider(
  externalProductIds: readonly string[],
  providerId: GearDiscoveryProviderId
): Promise<GearSyncProductsResponse> {
  const adapter = getGearDiscoveryProvider(providerId);
  return adapter.syncProducts(externalProductIds);
}

export async function clearDemoDiscoveryCandidates(
  candidates: readonly GearDiscoveryCandidateItem[],
  actor: AffiliateActorContext
): Promise<number> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const demoItems = candidates.filter((item) => item.isDemo);
  if (demoItems.length === 0) return 0;

  const col = APP_CONFIG.firestoreCollections.gearDiscoveryCandidates;
  try {
    await Promise.all(
      demoItems.map((item) => deleteDoc(doc(db, col, item.candidateId)))
    );
    await writeDiscoveryAuditLog(
      actor,
      'clear_demo_discovery_candidates',
      'gear_discovery_candidate',
      'demo_cleanup',
      `Cleared ${demoItems.length} demo discovery candidates from admin queue.`
    );
    return demoItems.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, col);
  }
}

export function sanitizeRawCandidateToInputSafe(
  raw: GearDiscoveryRawCandidate
): GearDiscoveryRawCandidate {
  return raw;
}
