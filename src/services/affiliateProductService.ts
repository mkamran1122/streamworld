import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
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
  AffiliateProductInput,
  AffiliateProductItem,
  AffiliateProductStatus,
} from '../types';
import { APP_CONFIG } from './config';

export const AFFILIATE_NETWORKS: readonly AffiliateNetwork[] = [
  'AliExpress',
  'Amazon',
  'eBay',
  'Other',
] as const;

export const AFFILIATE_PRODUCT_CATEGORIES: readonly string[] = [
  'Gaming Headsets & Audio',
  'Keyboards & Mice',
  'Controllers & Gamepads',
  'Monitors & Displays',
  'PC Components & GPUs',
  'Streaming Gear & Mics',
  'Gaming Chairs & Desks',
  'Mobile Gaming Accessories',
  'Consoles & Bundles',
  'Other Gear',
] as const;

export const AFFILIATE_CURRENCIES: readonly string[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'PKR',
  'INR',
  'AED',
  'SAR',
  'JPY',
] as const;

export interface AffiliateActorContext {
  actorUid: string;
  actorEmail: string;
  actorRole: 'super_admin' | 'admin';
}

function toTimestampInfo(value: unknown): { iso: string; ms: number } {
  if (!value) return { iso: '', ms: 0 };
  if (value instanceof Timestamp) {
    const d = value.toDate();
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? { iso: '', ms: 0 }
      : { iso: value.toISOString(), ms: value.getTime() };
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? { iso: '', ms: 0 }
      : { iso: d.toISOString(), ms: d.getTime() };
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    const d = new Date((value as { seconds: number }).seconds * 1000);
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  return { iso: '', ms: 0 };
}

/**
 * Validates that a URL is an external HTTPS link with no embedded whitespace.
 * Preserves the trimmed URL verbatim without rewriting query parameters or tracking tokens.
 */
export function validateExactHttpsUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 10 || trimmed.length > 1000) {
    return null;
  }
  if (/\s/.test(trimmed)) {
    return null;
  }
  const lowered = trimmed.toLowerCase();
  if (!lowered.startsWith('https://') || lowered.startsWith('data:')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Validates an external HTTPS image URL. Rejects Base64/data URIs and non-HTTPS URLs.
 */
export function validateExternalImageUrl(raw: string): string | null {
  return validateExactHttpsUrl(raw);
}

export function isSafeExternalHttpsUrl(raw: string): boolean {
  return validateExactHttpsUrl(raw) !== null;
}

function normalizePriceString(raw: string | undefined, fieldLabel: string): string {
  const cleaned = (raw ?? '').trim().replace(/,/g, '');
  if (!cleaned) {
    return '';
  }
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`${fieldLabel} must be a valid positive number (e.g. 49.99).`);
  }
  return cleaned;
}

export function normalizeAffiliateTags(tags: string[] | undefined): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawTag of tags) {
    const clean = String(rawTag ?? '')
      .replace(/^#+/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 10) break;
  }

  return result;
}

export function parseTagsFromCommaInput(raw: string): string[] {
  return normalizeAffiliateTags(raw.split(','));
}

export function formatAffiliatePrice(price: string, currency: string): string {
  const cleanPrice = price.trim();
  if (!cleanPrice) return '';
  const numeric = Number(cleanPrice);
  const cleanCurrency = currency.trim().toUpperCase() || 'USD';

  if (Number.isFinite(numeric)) {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: cleanCurrency,
        minimumFractionDigits: cleanPrice.includes('.') ? 2 : 0,
        maximumFractionDigits: 2,
      }).format(numeric);
    } catch {
      return `${cleanCurrency} ${cleanPrice}`;
    }
  }

  return `${cleanCurrency} ${cleanPrice}`;
}

export interface ValidatedAffiliateProductPayload {
  title: string;
  description: string;
  affiliateUrl: string;
  imageUrl: string;
  category: string;
  price: string;
  currency: string;
  originalPrice: string;
  network: AffiliateNetwork;
  targetRegion: string;
  tags: string[];
  status: AffiliateProductStatus;
}

export function validateAffiliateProductInput(
  input: AffiliateProductInput
): ValidatedAffiliateProductPayload {
  const title = (input.title ?? '').replace(/\s+/g, ' ').trim();
  if (title.length < 2 || title.length > 160) {
    throw new Error('Product title must be between 2 and 160 characters.');
  }

  const affiliateUrl = validateExactHttpsUrl(input.affiliateUrl ?? '');
  if (!affiliateUrl) {
    throw new Error(
      'Affiliate URL must be a valid external https:// link without spaces.'
    );
  }

  const imageUrl = validateExternalImageUrl(input.imageUrl ?? '');
  if (!imageUrl) {
    throw new Error(
      'Image URL must be a valid external https:// image link (no Base64 or file uploads).'
    );
  }

  const category = (input.category ?? '').replace(/\s+/g, ' ').trim();
  if (category.length < 2 || category.length > 64) {
    throw new Error('Category must be between 2 and 64 characters.');
  }

  const network: AffiliateNetwork = AFFILIATE_NETWORKS.includes(input.network)
    ? input.network
    : 'Other';

  const status: AffiliateProductStatus =
    input.status === 'published' ? 'published' : 'unpublished';

  const description = (input.description ?? '').trim().slice(0, 600);
  const price = normalizePriceString(input.price, 'Price');
  const originalPrice = normalizePriceString(input.originalPrice, 'Original price');
  const currency = price || originalPrice
    ? (input.currency ?? 'USD').trim().toUpperCase().slice(0, 10) || 'USD'
    : (input.currency ?? '').trim().toUpperCase().slice(0, 10);
  const targetRegion = (input.targetRegion ?? '').replace(/\s+/g, ' ').trim().slice(0, 64);
  const tags = normalizeAffiliateTags(input.tags);

  return {
    title,
    description,
    affiliateUrl,
    imageUrl,
    category,
    price,
    currency,
    originalPrice,
    network,
    targetRegion,
    tags,
    status,
  };
}

function mapAffiliateProductDoc(
  docSnap: QueryDocumentSnapshot
): AffiliateProductItem {
  const data = docSnap.data();
  const created = toTimestampInfo(data.createdAt);
  const updated = toTimestampInfo(data.updatedAt);

  const rawNetwork = String(data.network ?? 'Other');
  const network: AffiliateNetwork = AFFILIATE_NETWORKS.includes(
    rawNetwork as AffiliateNetwork
  )
    ? (rawNetwork as AffiliateNetwork)
    : 'Other';

  const status: AffiliateProductStatus =
    data.status === 'published' ? 'published' : 'unpublished';

  const safeTags = Array.isArray(data.tags)
    ? data.tags
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 10)
    : [];

  return {
    id: docSnap.id,
    productId: String(data.productId ?? docSnap.id),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    affiliateUrl: String(data.affiliateUrl ?? ''),
    imageUrl: String(data.imageUrl ?? ''),
    category: String(data.category ?? 'Other Gear'),
    price: String(data.price ?? ''),
    currency: String(data.currency ?? ''),
    originalPrice: String(data.originalPrice ?? ''),
    network,
    targetRegion: String(data.targetRegion ?? ''),
    tags: safeTags,
    status,
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
    createdAtIso: created.iso,
    updatedAtIso: updated.iso,
    createdAtMs: created.ms,
    updatedAtMs: updated.ms,
  };
}

export interface AffiliateProductCreateRecord {
  productId: string;
  title: string;
  description: string;
  affiliateUrl: string;
  imageUrl: string;
  category: string;
  price: string;
  currency: string;
  originalPrice: string;
  network: AffiliateNetwork;
  targetRegion: string;
  tags: string[];
  status: AffiliateProductStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: ReturnType<typeof serverTimestamp>;
  updatedAt: ReturnType<typeof serverTimestamp>;
}

export function buildAffiliateProductCreateRecord(
  productId: string,
  input: AffiliateProductInput,
  actor: AffiliateActorContext
): {
  payload: ValidatedAffiliateProductPayload;
  record: AffiliateProductCreateRecord;
} {
  const payload = validateAffiliateProductInput(input);
  return {
    payload,
    record: {
      productId,
      ...payload,
      createdBy: actor.actorUid,
      updatedBy: actor.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  };
}

export async function writeAffiliateAuditLog(
  actor: AffiliateActorContext,
  action: string,
  productId: string,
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
    targetType: 'affiliate_product',
    targetId: productId.slice(0, 180),
    details: details.slice(0, 400),
    createdAt: serverTimestamp(),
  });
}

/**
 * Fetches published affiliate products for public visitors on /affiliate-products.
 */
export async function fetchPublishedAffiliateProducts(
  maxResults = 60
): Promise<AffiliateProductItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const safeLimit = Math.min(Math.max(maxResults, 1), 100);

  try {
    const q = query(
      collection(db, col),
      where('status', '==', 'published'),
      orderBy('updatedAt', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapAffiliateProductDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

/**
 * Fetches all affiliate products (published and unpublished drafts) for Super Admin management.
 */
export async function fetchAdminAffiliateProducts(
  maxResults = 100
): Promise<AffiliateProductItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const safeLimit = Math.min(Math.max(maxResults, 1), 100);

  try {
    const q = query(
      collection(db, col),
      orderBy('updatedAt', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapAffiliateProductDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export const ADMIN_AFFILIATE_PAGE_SIZE = 100;
export const ADMIN_AFFILIATE_MAX_PAGES = 20;

/**
 * Fetches all affiliate products across cursor-paginated pages (limit 100 per query)
 * for accurate admin management and duplicate comparison without unbounded reads.
 */
export async function fetchAllAdminAffiliateProducts(options?: {
  pageSize?: number;
  maxPages?: number;
}): Promise<AffiliateProductItem[]> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const pageSize = Math.min(
    Math.max(Math.round(options?.pageSize ?? ADMIN_AFFILIATE_PAGE_SIZE), 1),
    100
  );
  const maxPages = Math.min(
    Math.max(Math.round(options?.maxPages ?? ADMIN_AFFILIATE_MAX_PAGES), 1),
    50
  );

  try {
    const itemsById = new Map<string, AffiliateProductItem>();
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
        if (!itemsById.has(docSnap.id)) {
          itemsById.set(docSnap.id, mapAffiliateProductDoc(docSnap));
        }
      }

      if (snap.empty || snap.docs.length < pageSize) {
        break;
      }
      lastDoc = snap.docs[snap.docs.length - 1];
    }

    return Array.from(itemsById.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, col);
  }
}

export async function createAffiliateProduct(
  input: AffiliateProductInput,
  actor: AffiliateActorContext
): Promise<string> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const docRef = doc(collection(db, col));
  const productId = docRef.id;
  const { payload, record } = buildAffiliateProductCreateRecord(productId, input, actor);

  try {
    await setDoc(docRef, record);

    await writeAffiliateAuditLog(
      actor,
      'create_affiliate_product',
      productId,
      `Created affiliate product "${payload.title}" (${payload.network}, status: ${payload.status}).`
    );

    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${col}/${productId}`);
  }
}

export async function updateAffiliateProduct(
  productId: string,
  input: AffiliateProductInput,
  actor: AffiliateActorContext
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const payload = validateAffiliateProductInput(input);
  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const docRef = doc(db, col, productId);

  try {
    await updateDoc(docRef, {
      ...payload,
      updatedBy: actor.actorUid,
      updatedAt: serverTimestamp(),
    });

    await writeAffiliateAuditLog(
      actor,
      'update_affiliate_product',
      productId,
      `Updated affiliate product "${payload.title}" (${payload.network}, status: ${payload.status}).`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${col}/${productId}`);
  }
}

export async function setAffiliateProductStatus(
  productId: string,
  nextStatus: AffiliateProductStatus,
  productTitle: string,
  actor: AffiliateActorContext
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const docRef = doc(db, col, productId);

  try {
    await updateDoc(docRef, {
      status: nextStatus,
      updatedBy: actor.actorUid,
      updatedAt: serverTimestamp(),
    });

    await writeAffiliateAuditLog(
      actor,
      nextStatus === 'published'
        ? 'publish_affiliate_product'
        : 'unpublish_affiliate_product',
      productId,
      `Set affiliate product "${productTitle}" status to "${nextStatus}".`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${col}/${productId}`);
  }
}

export async function deleteAffiliateProduct(
  productId: string,
  productTitle: string,
  actor: AffiliateActorContext
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error('Content service environment variables are missing.');
  }

  const col = APP_CONFIG.firestoreCollections.affiliateProducts;
  const docRef = doc(db, col, productId);

  try {
    await deleteDoc(docRef);

    await writeAffiliateAuditLog(
      actor,
      'delete_affiliate_product',
      productId,
      `Deleted affiliate product "${productTitle}".`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${col}/${productId}`);
  }
}
