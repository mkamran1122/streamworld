import { DEMO_DISCOVERY_CANDIDATES } from '../data/demoDiscoveryCandidates';
import type {
  GearDiscoveryCategoryId,
  GearDiscoveryProviderId,
  GearDiscoveryRawCandidate,
  GearDiscoveryScanStatus,
  GearProviderErrorCode,
} from '../types';
import { validateExactHttpsUrl } from './affiliateProductService';

export type GearProviderAvailabilityState =
  | 'ready_demo'
  | 'not_configured'
  | 'unavailable'
  | 'error';

export type GearProviderCapabilityKey =
  | 'discoverPopularProducts'
  | 'enrichProductDetails'
  | 'generateAffiliateLink'
  | 'syncProducts';

export interface GearProviderStatus {
  providerId: GearDiscoveryProviderId;
  label: string;
  configured: boolean;
  isDemo: boolean;
  requiresServerProxy: boolean;
  availabilityState: GearProviderAvailabilityState;
  statusMessage: string;
  missingRequirements: string[];
  capabilities: Record<GearProviderCapabilityKey, boolean>;
}

export interface GearDiscoveryProductRequest {
  maxResults: number;
  preferredCurrency: string;
  enabledCategories: readonly GearDiscoveryCategoryId[];
  targetRegion?: string;
}

export interface GearDiscoveryProductResponse {
  ok: boolean;
  status: GearDiscoveryScanStatus;
  errorCode: GearProviderErrorCode;
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  candidates: GearDiscoveryRawCandidate[];
  errorMessage: string;
  notes: string[];
}

export interface GearProductEnrichmentRequest {
  preferredCurrency?: string;
  targetRegion?: string;
}

export interface GearProductEnrichmentResponse {
  ok: boolean;
  status: 'success' | 'not_configured' | 'not_found' | 'unavailable' | 'error';
  errorCode: GearProviderErrorCode;
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  candidate: GearDiscoveryRawCandidate | null;
  errorMessage: string;
}

export interface GearAffiliateLinkRequest {
  trackingId?: string;
  promotionName?: string;
}

export interface GearAffiliateLinkResponse {
  ok: boolean;
  status: 'success' | 'not_configured' | 'unavailable' | 'error';
  errorCode: GearProviderErrorCode;
  providerId: GearDiscoveryProviderId;
  affiliateUrl: string;
  isDemoLink: boolean;
  errorMessage: string;
}

export interface GearSyncProductsRequest {
  preferredCurrency?: string;
  targetRegion?: string;
}

export interface GearSyncProductDelta {
  externalProductId: string;
  inStock: boolean | null;
  price: string;
  originalPrice: string;
  currency: string;
  commissionRate: number | null;
  syncedAtIso: string;
}

export interface GearSyncProductsResponse {
  ok: boolean;
  status: 'success' | 'not_configured' | 'unavailable' | 'error';
  errorCode: GearProviderErrorCode;
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  syncedCount: number;
  failedCount: number;
  updates: GearSyncProductDelta[];
  errorMessage: string;
}

/**
 * Provider adapter contract separating discovery, enrichment, link generation, and sync.
 * Future AliExpress Affiliate API integration plugs into this exact interface without
 * refactoring the relevance filter, popularity scorer, or admin review queue.
 */
export interface GearDiscoveryProviderAdapter {
  readonly providerId: GearDiscoveryProviderId;
  readonly isDemoProvider: boolean;
  getProviderStatus(): GearProviderStatus;
  isCapabilityOperational(capability: GearProviderCapabilityKey): boolean;
  discoverPopularProducts(
    request: GearDiscoveryProductRequest
  ): Promise<GearDiscoveryProductResponse>;
  enrichProductDetails(
    externalProductId: string,
    options?: GearProductEnrichmentRequest
  ): Promise<GearProductEnrichmentResponse>;
  generateAffiliateLink(
    productUrl: string,
    externalProductId?: string,
    options?: GearAffiliateLinkRequest
  ): Promise<GearAffiliateLinkResponse>;
  syncProducts(
    externalProductIds: readonly string[],
    options?: GearSyncProductsRequest
  ): Promise<GearSyncProductsResponse>;
}

function safeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim().slice(0, 300);
  }
  if (typeof error === 'string' && error.trim()) {
    return error.trim().slice(0, 300);
  }
  return fallback;
}

/**
 * Isolated API-independent Demo adapter using bundled, clearly labelled sample data.
 * Never makes external network requests, scrapes HTML, or simulates live AliExpress API output.
 */
export class DemoGearDiscoveryProvider implements GearDiscoveryProviderAdapter {
  readonly providerId: GearDiscoveryProviderId = 'demo_mock';
  readonly isDemoProvider = true;

  getProviderStatus(): GearProviderStatus {
    return {
      providerId: 'demo_mock',
      label: 'Demo Mode (API-Independent Sample Data)',
      configured: true,
      isDemo: true,
      requiresServerProxy: false,
      availabilityState: 'ready_demo',
      statusMessage:
        'Using bundled DEMO DATA candidates to test relevance scoring, popularity metrics, duplicate detection, manual enrichment, and admin approvals. Demo items are permanently blocked from public publishing.',
      missingRequirements: [],
      capabilities: {
        discoverPopularProducts: true,
        enrichProductDetails: true,
        generateAffiliateLink: false,
        syncProducts: false,
      },
    };
  }

  isCapabilityOperational(capability: GearProviderCapabilityKey): boolean {
    return this.getProviderStatus().capabilities[capability];
  }

  async discoverPopularProducts(
    request: GearDiscoveryProductRequest
  ): Promise<GearDiscoveryProductResponse> {
    try {
      const safeMax = Math.min(Math.max(Math.round(request.maxResults || 10), 1), 50);
      const currency = (request.preferredCurrency || 'USD').trim().toUpperCase();
      const candidates = DEMO_DISCOVERY_CANDIDATES.slice(0, safeMax).map((item) => ({
        ...item,
        providerId: 'demo_mock' as const,
        isDemo: true,
        currency: item.currency || currency,
      }));

      return {
        ok: true,
        status: 'success',
        errorCode: 'NONE',
        providerId: 'demo_mock',
        isDemo: true,
        candidates,
        errorMessage: '',
        notes: [
          'DEMO DATA scan executed locally without external API calls or scraping.',
        ],
      };
    } catch (error) {
      return {
        ok: false,
        status: 'error',
        errorCode: 'PROVIDER_UNAVAILABLE',
        providerId: 'demo_mock',
        isDemo: true,
        candidates: [],
        errorMessage: safeErrorMessage(error, 'Demo discovery dataset could not be loaded.'),
        notes: [],
      };
    }
  }

  async enrichProductDetails(
    externalProductId: string
  ): Promise<GearProductEnrichmentResponse> {
    const cleanId = (externalProductId ?? '').trim();
    if (!cleanId) {
      return {
        ok: false,
        status: 'error',
        errorCode: 'INVALID_INPUT',
        providerId: 'demo_mock',
        isDemo: true,
        candidate: null,
        errorMessage: 'External product ID is required to inspect demo details.',
      };
    }

    const found = DEMO_DISCOVERY_CANDIDATES.find(
      (item) => item.externalProductId === cleanId
    );
    if (!found) {
      return {
        ok: false,
        status: 'not_found',
        errorCode: 'NOT_FOUND',
        providerId: 'demo_mock',
        isDemo: true,
        candidate: null,
        errorMessage: 'Demo candidate was not found in the local sample dataset.',
      };
    }
    return {
      ok: true,
      status: 'success',
      errorCode: 'NONE',
      providerId: 'demo_mock',
      isDemo: true,
      candidate: { ...found, providerId: 'demo_mock', isDemo: true },
      errorMessage: '',
    };
  }

  async generateAffiliateLink(productUrl: string): Promise<GearAffiliateLinkResponse> {
    const validUrl = validateExactHttpsUrl(productUrl ?? '');
    if (!validUrl) {
      return {
        ok: false,
        status: 'error',
        errorCode: 'INVALID_INPUT',
        providerId: 'demo_mock',
        affiliateUrl: '',
        isDemoLink: true,
        errorMessage: 'A valid external https:// product URL is required.',
      };
    }

    return {
      ok: false,
      status: 'unavailable',
      errorCode: 'UNSUPPORTED_IN_DEMO',
      providerId: 'demo_mock',
      affiliateUrl: validUrl,
      isDemoLink: true,
      errorMessage:
        'Demo mode never generates real affiliate tracking links. Enter a verified affiliate URL manually or wait for AliExpress API approval.',
    };
  }

  async syncProducts(
    externalProductIds: readonly string[]
  ): Promise<GearSyncProductsResponse> {
    return {
      ok: false,
      status: 'unavailable',
      errorCode: 'UNSUPPORTED_IN_DEMO',
      providerId: 'demo_mock',
      isDemo: true,
      syncedCount: 0,
      failedCount: externalProductIds.length,
      updates: [],
      errorMessage:
        'Live price and availability synchronization is unavailable in Demo Mode and requires an approved AliExpress Affiliate API backend.',
    };
  }
}

/**
 * Isolated future AliExpress Affiliate Open API adapter (Phase 2 integration-ready stub).
 *
 * Prepared methods map cleanly to:
 * - `discoverPopularProducts` -> AliExpress hot/popular affiliate product search
 * - `enrichProductDetails` -> AliExpress product detail & commission lookup
 * - `generateAffiliateLink` -> AliExpress affiliate deep-link generation
 * - `syncProducts` -> AliExpress price, stock, and commission refresh
 *
 * Strictly zero live requests, zero scraping, zero unofficial endpoints,
 * zero simulated live items, and zero frontend API credentials.
 */
export class AliExpressAffiliateApiAdapter implements GearDiscoveryProviderAdapter {
  readonly providerId: GearDiscoveryProviderId = 'aliexpress_api';
  readonly isDemoProvider = false;

  getProviderStatus(): GearProviderStatus {
    return {
      providerId: 'aliexpress_api',
      label: 'AliExpress Affiliate Open API (Pending Approval)',
      configured: false,
      isDemo: false,
      requiresServerProxy: true,
      availabilityState: 'not_configured',
      statusMessage:
        'AliExpress Affiliate API application is pending approval. No live requests run until official API credentials and a server-side signing proxy are configured.',
      missingRequirements: [
        'Approved AliExpress Affiliate Open API account',
        'Server-side App Key, App Secret & Tracking ID (never stored in frontend)',
        'Free server-side request signing proxy endpoint',
      ],
      capabilities: {
        discoverPopularProducts: false,
        enrichProductDetails: false,
        generateAffiliateLink: false,
        syncProducts: false,
      },
    };
  }

  isCapabilityOperational(capability: GearProviderCapabilityKey): boolean {
    return this.getProviderStatus().capabilities[capability];
  }

  async discoverPopularProducts(): Promise<GearDiscoveryProductResponse> {
    return {
      ok: false,
      status: 'not_configured',
      errorCode: 'API_APPROVAL_PENDING',
      providerId: 'aliexpress_api',
      isDemo: false,
      candidates: [],
      errorMessage:
        'AliExpress Affiliate API credentials and server-side proxy are not configured yet (application pending approval).',
      notes: [
        'Demo Mode remains isolated and available for offline workflow testing.',
      ],
    };
  }

  async enrichProductDetails(
    externalProductId: string
  ): Promise<GearProductEnrichmentResponse> {
    if (!(externalProductId ?? '').trim()) {
      return {
        ok: false,
        status: 'error',
        errorCode: 'INVALID_INPUT',
        providerId: 'aliexpress_api',
        isDemo: false,
        candidate: null,
        errorMessage: 'External product ID is required for detail enrichment.',
      };
    }

    return {
      ok: false,
      status: 'not_configured',
      errorCode: 'API_APPROVAL_PENDING',
      providerId: 'aliexpress_api',
      isDemo: false,
      candidate: null,
      errorMessage:
        'AliExpress product-detail enrichment is not configured yet (waiting for API approval and server-side signing).',
    };
  }

  async generateAffiliateLink(productUrl: string): Promise<GearAffiliateLinkResponse> {
    if (!validateExactHttpsUrl(productUrl ?? '')) {
      return {
        ok: false,
        status: 'error',
        errorCode: 'INVALID_INPUT',
        providerId: 'aliexpress_api',
        affiliateUrl: '',
        isDemoLink: false,
        errorMessage:
          'A valid external https:// product URL is required before generating an affiliate link.',
      };
    }

    return {
      ok: false,
      status: 'not_configured',
      errorCode: 'API_APPROVAL_PENDING',
      providerId: 'aliexpress_api',
      affiliateUrl: '',
      isDemoLink: false,
      errorMessage:
        'AliExpress affiliate-link generation is not configured yet (waiting for API approval and tracking ID).',
    };
  }

  async syncProducts(
    externalProductIds: readonly string[]
  ): Promise<GearSyncProductsResponse> {
    if (!Array.isArray(externalProductIds) || externalProductIds.length === 0) {
      return {
        ok: false,
        status: 'error',
        errorCode: 'INVALID_INPUT',
        providerId: 'aliexpress_api',
        isDemo: false,
        syncedCount: 0,
        failedCount: 0,
        updates: [],
        errorMessage: 'Provide at least one external product ID to synchronize.',
      };
    }

    return {
      ok: false,
      status: 'not_configured',
      errorCode: 'API_APPROVAL_PENDING',
      providerId: 'aliexpress_api',
      isDemo: false,
      syncedCount: 0,
      failedCount: externalProductIds.length,
      updates: [],
      errorMessage:
        'AliExpress price and stock synchronization is not configured yet (waiting for API approval).',
    };
  }
}

export function getGearDiscoveryProvider(
  providerId: GearDiscoveryProviderId
): GearDiscoveryProviderAdapter {
  if (providerId === 'aliexpress_api') {
    return new AliExpressAffiliateApiAdapter();
  }
  return new DemoGearDiscoveryProvider();
}

export function getAllGearDiscoveryProviderStatuses(): GearProviderStatus[] {
  return [
    new DemoGearDiscoveryProvider().getProviderStatus(),
    new AliExpressAffiliateApiAdapter().getProviderStatus(),
  ];
}
