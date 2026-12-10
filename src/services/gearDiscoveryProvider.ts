import { DEMO_DISCOVERY_CANDIDATES } from '../data/demoDiscoveryCandidates';
import type {
  GearDiscoveryCategoryId,
  GearDiscoveryProviderId,
  GearDiscoveryRawCandidate,
  GearDiscoveryScanStatus,
} from '../types';

export interface GearProviderStatus {
  providerId: GearDiscoveryProviderId;
  label: string;
  configured: boolean;
  isDemo: boolean;
  requiresServerProxy: boolean;
  statusMessage: string;
  capabilities: {
    discoverPopularProducts: boolean;
    enrichProductDetails: boolean;
    generateAffiliateLink: boolean;
    syncProducts: boolean;
  };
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
  providerId: GearDiscoveryProviderId;
  isDemo: boolean;
  candidates: GearDiscoveryRawCandidate[];
  errorMessage: string;
  notes: string[];
}

export interface GearProductEnrichmentResponse {
  ok: boolean;
  status: 'success' | 'not_configured' | 'not_found' | 'error';
  providerId: GearDiscoveryProviderId;
  candidate: GearDiscoveryRawCandidate | null;
  errorMessage: string;
}

export interface GearAffiliateLinkResponse {
  ok: boolean;
  status: 'success' | 'not_configured' | 'error';
  providerId: GearDiscoveryProviderId;
  affiliateUrl: string;
  isDemoLink: boolean;
  errorMessage: string;
}

export interface GearSyncProductsResponse {
  ok: boolean;
  status: 'success' | 'not_configured' | 'error';
  providerId: GearDiscoveryProviderId;
  syncedCount: number;
  failedCount: number;
  errorMessage: string;
}

/**
 * Provider adapter contract separating discovery, enrichment, link generation, and sync.
 * Future AliExpress Affiliate API integration plugs into this exact interface without
 * refactoring the relevance filter, popularity scorer, or admin review queue.
 */
export interface GearDiscoveryProviderAdapter {
  readonly providerId: GearDiscoveryProviderId;
  getProviderStatus(): GearProviderStatus;
  discoverPopularProducts(
    request: GearDiscoveryProductRequest
  ): Promise<GearDiscoveryProductResponse>;
  enrichProductDetails(externalProductId: string): Promise<GearProductEnrichmentResponse>;
  generateAffiliateLink(
    productUrl: string,
    externalProductId?: string
  ): Promise<GearAffiliateLinkResponse>;
  syncProducts(externalProductIds: readonly string[]): Promise<GearSyncProductsResponse>;
}

/**
 * API-independent demo adapter using clearly labelled sample data.
 * Never contacts external APIs or pretends AliExpress integration is live.
 */
export class DemoGearDiscoveryProvider implements GearDiscoveryProviderAdapter {
  readonly providerId: GearDiscoveryProviderId = 'demo_mock';

  getProviderStatus(): GearProviderStatus {
    return {
      providerId: 'demo_mock',
      label: 'Demo Mode (API-Independent Sample Data)',
      configured: true,
      isDemo: true,
      requiresServerProxy: false,
      statusMessage:
        'Using bundled DEMO DATA candidates to test relevance scoring, popularity metrics, duplicate detection, and admin approvals. Demo items cannot be published publicly.',
      capabilities: {
        discoverPopularProducts: true,
        enrichProductDetails: true,
        generateAffiliateLink: false,
        syncProducts: false,
      },
    };
  }

  async discoverPopularProducts(
    request: GearDiscoveryProductRequest
  ): Promise<GearDiscoveryProductResponse> {
    const safeMax = Math.min(Math.max(request.maxResults || 10, 1), 50);
    const currency = (request.preferredCurrency || 'USD').trim().toUpperCase();
    const candidates = DEMO_DISCOVERY_CANDIDATES.slice(0, safeMax).map((item) => ({
      ...item,
      currency: item.currency || currency,
    }));

    return {
      ok: true,
      status: 'success',
      providerId: 'demo_mock',
      isDemo: true,
      candidates,
      errorMessage: '',
      notes: [
        'DEMO DATA scan executed locally without external API calls or scraping.',
      ],
    };
  }

  async enrichProductDetails(
    externalProductId: string
  ): Promise<GearProductEnrichmentResponse> {
    const found = DEMO_DISCOVERY_CANDIDATES.find(
      (item) => item.externalProductId === externalProductId
    );
    if (!found) {
      return {
        ok: false,
        status: 'not_found',
        providerId: 'demo_mock',
        candidate: null,
        errorMessage: 'Demo candidate was not found in sample dataset.',
      };
    }
    return {
      ok: true,
      status: 'success',
      providerId: 'demo_mock',
      candidate: { ...found },
      errorMessage: '',
    };
  }

  async generateAffiliateLink(productUrl: string): Promise<GearAffiliateLinkResponse> {
    return {
      ok: false,
      status: 'not_configured',
      providerId: 'demo_mock',
      affiliateUrl: productUrl,
      isDemoLink: true,
      errorMessage:
        'Demo mode does not generate real affiliate tracking links. Wait for AliExpress Affiliate API approval.',
    };
  }

  async syncProducts(): Promise<GearSyncProductsResponse> {
    return {
      ok: false,
      status: 'not_configured',
      providerId: 'demo_mock',
      syncedCount: 0,
      failedCount: 0,
      errorMessage:
        'Live price/availability synchronization requires an approved AliExpress Affiliate API adapter.',
    };
  }
}

/**
 * Future AliExpress Affiliate API adapter (Phase 2 integration point).
 *
 * Designed to map cleanly to:
 * - Popular product discovery (`aliexpress.affiliate.product.query` / hot products across AliExpress)
 * - Product detail enrichment (`aliexpress.affiliate.productdetail.get`)
 * - Affiliate link generation (`aliexpress.affiliate.link.generate`)
 * - Price/stock/commission sync for published catalog products
 *
 * No unofficial endpoints, HTML scraping, or fake/frontend API credentials are used.
 */
export class AliExpressAffiliateApiAdapter implements GearDiscoveryProviderAdapter {
  readonly providerId: GearDiscoveryProviderId = 'aliexpress_api';

  getProviderStatus(): GearProviderStatus {
    return {
      providerId: 'aliexpress_api',
      label: 'AliExpress Affiliate Open API (Pending Approval)',
      configured: false,
      isDemo: false,
      requiresServerProxy: true,
      statusMessage:
        'AliExpress Affiliate API application is pending approval. No backend proxy or signed API credentials are configured.',
      capabilities: {
        discoverPopularProducts: false,
        enrichProductDetails: false,
        generateAffiliateLink: false,
        syncProducts: false,
      },
    };
  }

  async discoverPopularProducts(): Promise<GearDiscoveryProductResponse> {
    return {
      ok: false,
      status: 'not_configured',
      providerId: 'aliexpress_api',
      isDemo: false,
      candidates: [],
      errorMessage:
        'AliExpress Affiliate API credentials and secure server-side proxy are not configured yet (application pending).',
      notes: [
        'Use Demo Mode to test the Gaming Relevance Filter, Popularity Scorer, and review queue.',
      ],
    };
  }

  async enrichProductDetails(): Promise<GearProductEnrichmentResponse> {
    return {
      ok: false,
      status: 'not_configured',
      providerId: 'aliexpress_api',
      candidate: null,
      errorMessage:
        'AliExpress product detail enrichment is waiting for API approval and server-side signing.',
    };
  }

  async generateAffiliateLink(): Promise<GearAffiliateLinkResponse> {
    return {
      ok: false,
      status: 'not_configured',
      providerId: 'aliexpress_api',
      affiliateUrl: '',
      isDemoLink: false,
      errorMessage:
        'AliExpress affiliate link generation is waiting for API approval and tracking ID configuration.',
    };
  }

  async syncProducts(): Promise<GearSyncProductsResponse> {
    return {
      ok: false,
      status: 'not_configured',
      providerId: 'aliexpress_api',
      syncedCount: 0,
      failedCount: 0,
      errorMessage:
        'AliExpress product synchronization is waiting for API approval and scheduled free-tier execution.',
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
