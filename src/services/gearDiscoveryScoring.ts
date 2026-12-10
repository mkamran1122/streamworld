import type {
  AffiliateProductItem,
  GearDiscoveryCandidateItem,
  GearDiscoveryCategoryDefinition,
  GearDiscoveryCategoryId,
  GearDiscoveryConfidence,
  GearDiscoveryConfig,
  GearDiscoveryDuplicateStatus,
  GearDiscoveryMetricSignal,
  GearDiscoveryPopularityResult,
  GearDiscoveryRawCandidate,
  GearDiscoveryRelevanceResult,
  GearDiscoveryValidationSummary,
} from '../types';
import { validateExactHttpsUrl } from './affiliateProductService';

export const GEAR_DISCOVERY_CATEGORIES: readonly GearDiscoveryCategoryDefinition[] = [
  {
    id: 'gaming_mice_keyboards',
    label: 'Gaming mice and keyboards',
    mappedCatalogCategory: 'Keyboards & Mice',
  },
  {
    id: 'headsets_microphones',
    label: 'Headsets and microphones',
    mappedCatalogCategory: 'Gaming Headsets & Audio',
  },
  {
    id: 'controllers_gamepads',
    label: 'Controllers and gamepads',
    mappedCatalogCategory: 'Controllers & Gamepads',
  },
  {
    id: 'gaming_chairs_desks',
    label: 'Gaming chairs and desks',
    mappedCatalogCategory: 'Gaming Chairs & Desks',
  },
  {
    id: 'pc_components_accessories',
    label: 'PC components and accessories',
    mappedCatalogCategory: 'PC Components & GPUs',
  },
  {
    id: 'rgb_lighting_streaming',
    label: 'RGB lighting and streaming equipment',
    mappedCatalogCategory: 'Streaming Gear & Mics',
  },
  {
    id: 'console_gaming_accessories',
    label: 'Console gaming accessories',
    mappedCatalogCategory: 'Consoles & Bundles',
  },
  {
    id: 'mobile_gaming_accessories',
    label: 'Mobile gaming accessories',
    mappedCatalogCategory: 'Mobile Gaming Accessories',
  },
] as const;

export const ALL_GEAR_DISCOVERY_CATEGORY_IDS: readonly GearDiscoveryCategoryId[] =
  GEAR_DISCOVERY_CATEGORIES.map((c) => c.id);

export function getDiscoveryCategoryDefinition(
  categoryId: GearDiscoveryCategoryId | string | null | undefined
): GearDiscoveryCategoryDefinition | null {
  if (!categoryId) return null;
  return GEAR_DISCOVERY_CATEGORIES.find((item) => item.id === categoryId) ?? null;
}

interface CategoryRuleConfig {
  id: GearDiscoveryCategoryId;
  primaryTerms: readonly string[];
  secondaryTerms: readonly string[];
}

const CATEGORY_KEYWORD_RULES: readonly CategoryRuleConfig[] = [
  {
    id: 'gaming_mice_keyboards',
    primaryTerms: [
      'gaming mouse',
      'gaming keyboard',
      'mechanical keyboard',
      'hall effect keyboard',
      'rapid trigger',
      'esports mouse',
      'wireless gaming mouse',
      'mousepad',
      'mouse pad',
      'keycaps',
      'hot swappable',
      'paw3395',
      'paw3950',
      '8k polling',
    ],
    secondaryTerms: [
      'keyboard',
      'mouse',
      'dpi',
      'magnetic switch',
      'ptfe skates',
      'wrist rest',
      '60%',
      '75%',
      'tkl',
    ],
  },
  {
    id: 'headsets_microphones',
    primaryTerms: [
      'gaming headset',
      'gaming earphones',
      'iem gaming',
      'wireless headset',
      'streaming microphone',
      'gaming microphone',
      'usb condenser mic',
      'dynamic microphone',
      'boom arm',
      'audio mixer',
      'xlr interface',
    ],
    secondaryTerms: [
      'headset',
      'headphones',
      'microphone',
      '7.1 surround',
      'low latency',
      'noise cancelling mic',
      'pop filter',
      'dac',
    ],
  },
  {
    id: 'controllers_gamepads',
    primaryTerms: [
      'gaming controller',
      'wireless gamepad',
      'hall effect controller',
      'pc controller',
      'arcade stick',
      'fight stick',
      'racing wheel',
      'flight stick',
      'hotas',
      'pro controller',
    ],
    secondaryTerms: [
      'gamepad',
      'controller',
      'joystick',
      'thumbstick',
      'back paddles',
      'trigger stop',
      'gyro',
      '2.4g receiver',
    ],
  },
  {
    id: 'gaming_chairs_desks',
    primaryTerms: [
      'gaming chair',
      'ergonomic gaming chair',
      'gaming desk',
      'standing gaming desk',
      'monitor arm',
      'desk mat',
      'l-shaped gaming desk',
    ],
    secondaryTerms: [
      'lumbar support',
      'reclining chair',
      'headphone hook',
      'cup holder desk',
      'carbon fiber desk',
      'cable management tray',
    ],
  },
  {
    id: 'pc_components_accessories',
    primaryTerms: [
      'graphics card',
      'gpu',
      'nvme ssd',
      'm.2 heatsink',
      'cpu cooler',
      'aio liquid cooler',
      'gaming motherboard',
      'ddr5 ram',
      'pc case',
      'gaming monitor',
      'gpu bracket',
      'pcie riser',
      'sleeved psu cable',
    ],
    secondaryTerms: [
      'thermal paste',
      'pwm fan',
      'argb fan',
      'displayport 1.4',
      '144hz',
      '240hz',
      '165hz',
      'power supply',
      'cooling fan',
    ],
  },
  {
    id: 'rgb_lighting_streaming',
    primaryTerms: [
      'capture card',
      'stream deck',
      'macro pad',
      'key light',
      'streaming webcam',
      '4k webcam',
      'rgb light bar',
      'monitor light bar',
      'led gaming strip',
      'hexagon led lights',
      'green screen',
    ],
    secondaryTerms: [
      'rgb',
      'argb',
      'streaming',
      'obs',
      'hdmi capture',
      '1080p60',
      'ring light',
      'diffuser',
    ],
  },
  {
    id: 'console_gaming_accessories',
    primaryTerms: [
      'ps5 controller',
      'ps5 charging station',
      'ps5 cooling',
      'playstation 5',
      'xbox series x',
      'xbox series s',
      'nintendo switch dock',
      'switch carrying case',
      'joy-con grip',
      'steam deck dock',
      'rog ally dock',
    ],
    secondaryTerms: [
      'ps5',
      'ps4',
      'xbox',
      'nintendo switch',
      'switch oled',
      'console stand',
      'dual charging dock',
      'handheld dock',
    ],
  },
  {
    id: 'mobile_gaming_accessories',
    primaryTerms: [
      'mobile gaming controller',
      'phone cooler',
      'peltier cooler',
      'magnetic phone cooler',
      'pubg triggers',
      'mobile game triggers',
      'finger sleeves',
      'telescopic controller',
      'type-c gamepad',
    ],
    secondaryTerms: [
      'mobile gaming',
      'ios android controller',
      'phone cooling fan',
      'smartphone heatsink',
      'magsafe cooler',
      'gaming grip',
    ],
  },
] as const;

const GENERAL_GAMING_SIGNALS: readonly string[] = [
  'gaming',
  'gamer',
  'esports',
  'fps',
  'mmo',
  'rpg',
  'low latency',
  '2.4ghz',
  'wireless',
  'ergonomic',
  'tournament',
];

const NON_GAMING_EXCLUSION_KEYWORDS: readonly string[] = [
  'blender',
  'juicer',
  'smoothie',
  'kitchen',
  'cookware',
  'frying pan',
  'makeup',
  'lipstick',
  'eyelash',
  'nail polish',
  'dress',
  'skirt',
  'handbag',
  'jewelry',
  'necklace',
  'baby',
  'stroller',
  'pet collar',
  'dog leash',
  'cat litter',
  'garden hose',
  'flower pot',
  'toothpick',
  'wall clock',
];

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(haystack: string, keyword: string): boolean {
  if (!haystack || !keyword) return false;
  const escaped = escapeRegex(keyword.toLowerCase());
  const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return pattern.test(haystack);
}

export interface EvaluateRelevanceOptions {
  minRelevanceScore?: number;
  allowedCategories?: readonly GearDiscoveryCategoryId[];
  minRating?: number | null;
}

export function evaluateGamingRelevance(
  candidate: Pick<
    GearDiscoveryRawCandidate,
    'title' | 'description' | 'sourceCategory' | 'tags' | 'rating'
  >,
  options?: EvaluateRelevanceOptions
): GearDiscoveryRelevanceResult {
  const titleLower = (candidate.title ?? '').toLowerCase();
  const categoryLower = (candidate.sourceCategory ?? '').toLowerCase();
  const tagsLower = (candidate.tags ?? []).join(' ').toLowerCase();
  const descriptionLower = (candidate.description ?? '').toLowerCase();
  const combined = `${titleLower} ${categoryLower} ${tagsLower} ${descriptionLower}`;

  const categoryScores = new Map<
    GearDiscoveryCategoryId,
    { score: number; matched: string[] }
  >();

  for (const rule of CATEGORY_KEYWORD_RULES) {
    let catScore = 0;
    const matched: string[] = [];

    for (const term of rule.primaryTerms) {
      if (containsKeyword(titleLower, term)) {
        catScore += 28;
        matched.push(term);
      } else if (containsKeyword(categoryLower, term) || containsKeyword(tagsLower, term)) {
        catScore += 18;
        matched.push(term);
      } else if (containsKeyword(descriptionLower, term)) {
        catScore += 10;
        matched.push(term);
      }
    }

    for (const term of rule.secondaryTerms) {
      if (containsKeyword(titleLower, term)) {
        catScore += 14;
        matched.push(term);
      } else if (containsKeyword(categoryLower, term) || containsKeyword(tagsLower, term)) {
        catScore += 10;
        matched.push(term);
      } else if (containsKeyword(descriptionLower, term)) {
        catScore += 5;
        matched.push(term);
      }
    }

    categoryScores.set(rule.id, {
      score: catScore,
      matched: Array.from(new Set(matched)),
    });
  }

  let bestCategory: GearDiscoveryCategoryId | null = null;
  let bestScore = 0;
  let bestMatched: string[] = [];

  for (const [catId, data] of categoryScores.entries()) {
    if (data.score > bestScore) {
      bestScore = data.score;
      bestCategory = catId;
      bestMatched = data.matched;
    }
  }

  const generalMatches: string[] = [];
  let generalBonus = 0;
  for (const signal of GENERAL_GAMING_SIGNALS) {
    if (containsKeyword(titleLower, signal)) {
      generalBonus += 8;
      generalMatches.push(signal);
    } else if (containsKeyword(combined, signal)) {
      generalBonus += 4;
      generalMatches.push(signal);
    }
  }
  generalBonus = Math.min(generalBonus, 24);

  const negativeMatches: string[] = [];
  for (const excluded of NON_GAMING_EXCLUSION_KEYWORDS) {
    if (containsKeyword(combined, excluded)) {
      negativeMatches.push(excluded);
    }
  }

  const negativePenalty = Math.min(negativeMatches.length * 40, 80);
  const rawScore = Math.max(0, Math.min(100, bestScore + generalBonus - negativePenalty));

  const categoryDef = getDiscoveryCategoryDefinition(bestCategory);
  const confidence: GearDiscoveryConfidence =
    rawScore >= 70 ? 'high' : rawScore >= 40 ? 'medium' : 'low';

  const scoreReasons: string[] = [];
  if (categoryDef && bestMatched.length > 0) {
    scoreReasons.push(
      `Matched "${categoryDef.label}" signals (${bestMatched.slice(0, 4).join(', ')})`
    );
  } else {
    scoreReasons.push('No strong gaming hardware category match detected');
  }
  if (generalMatches.length > 0) {
    scoreReasons.push(
      `Gaming context signals: ${generalMatches.slice(0, 4).join(', ')}`
    );
  }
  if (negativeMatches.length > 0) {
    scoreReasons.push(
      `Non-gaming exclusion penalty applied (${negativeMatches.slice(0, 3).join(', ')})`
    );
  }

  const minScore = options?.minRelevanceScore ?? 45;
  const allowedCategories = options?.allowedCategories;
  const minRating = options?.minRating ?? null;

  let passedFilter = true;
  let filterFailureReason = '';

  if (negativeMatches.length > 0 && rawScore < minScore) {
    passedFilter = false;
    filterFailureReason = `Excluded non-gaming product (${negativeMatches.slice(0, 2).join(', ')})`;
  } else if (rawScore < minScore) {
    passedFilter = false;
    filterFailureReason = `Relevance score ${rawScore}/100 is below minimum threshold (${minScore})`;
  } else if (
    allowedCategories &&
    allowedCategories.length > 0 &&
    (!bestCategory || !allowedCategories.includes(bestCategory))
  ) {
    passedFilter = false;
    filterFailureReason = bestCategory
      ? `Category "${categoryDef?.label ?? bestCategory}" is disabled in Discovery Settings`
      : 'No enabled gaming category matched';
  } else if (
    minRating !== null &&
    candidate.rating !== null &&
    Number.isFinite(candidate.rating) &&
    candidate.rating < minRating
  ) {
    passedFilter = false;
    filterFailureReason = `Product rating ${candidate.rating.toFixed(1)} is below minimum rating (${minRating.toFixed(1)})`;
  }

  if (minRating !== null && candidate.rating === null) {
    scoreReasons.push(
      `Rating unavailable from source; minimum rating check (${minRating.toFixed(1)}) skipped rather than inventing a rating`
    );
  }

  return {
    score: rawScore,
    matchedCategory: bestCategory,
    matchedCategoryLabel: categoryDef?.label ?? 'Unclassified / Non-Gaming',
    mappedCatalogCategory: categoryDef?.mappedCatalogCategory ?? 'Other Gear',
    confidence,
    matchedKeywords: Array.from(new Set([...bestMatched, ...generalMatches])).slice(0, 10),
    negativeKeywords: negativeMatches.slice(0, 6),
    scoreReasons: scoreReasons.slice(0, 8),
    passedFilter,
    filterFailureReason,
  };
}

export function calculatePopularityScore(
  candidate: Pick<
    GearDiscoveryRawCandidate,
    'ordersCount' | 'rating' | 'reviewCount' | 'price' | 'originalPrice'
  >
): GearDiscoveryPopularityResult {
  const unavailableSignal = (maxPoints: number): GearDiscoveryMetricSignal => ({
    available: false,
    value: null,
    points: 0,
    maxPoints,
    displayValue: 'Unavailable',
  });

  // 1. Orders / Sales volume signal (max 35)
  const ordersMax = 35;
  let ordersSignal: GearDiscoveryMetricSignal;
  if (
    typeof candidate.ordersCount === 'number' &&
    Number.isFinite(candidate.ordersCount) &&
    candidate.ordersCount >= 0
  ) {
    const orders = Math.round(candidate.ordersCount);
    const pts =
      orders === 0
        ? 0
        : Math.min(ordersMax, Math.round((Math.log10(orders + 1) / Math.log10(10001)) * ordersMax));
    ordersSignal = {
      available: true,
      value: orders,
      points: pts,
      maxPoints: ordersMax,
      displayValue: `${orders.toLocaleString('en-US')} orders`,
    };
  } else {
    ordersSignal = unavailableSignal(ordersMax);
  }

  // 2. Rating signal (max 30)
  const ratingMax = 30;
  let ratingSignal: GearDiscoveryMetricSignal;
  if (
    typeof candidate.rating === 'number' &&
    Number.isFinite(candidate.rating) &&
    candidate.rating > 0 &&
    candidate.rating <= 5
  ) {
    const ratingVal = Math.round(candidate.rating * 10) / 10;
    const pts =
      ratingVal < 3.0
        ? Math.round((ratingVal / 5) * 10)
        : Math.round(((ratingVal - 2.5) / 2.5) * ratingMax);
    ratingSignal = {
      available: true,
      value: ratingVal,
      points: Math.max(0, Math.min(ratingMax, pts)),
      maxPoints: ratingMax,
      displayValue: `${ratingVal.toFixed(1)} / 5.0`,
    };
  } else {
    ratingSignal = unavailableSignal(ratingMax);
  }

  // 3. Review count signal (max 20)
  const reviewsMax = 20;
  let reviewsSignal: GearDiscoveryMetricSignal;
  if (
    typeof candidate.reviewCount === 'number' &&
    Number.isFinite(candidate.reviewCount) &&
    candidate.reviewCount >= 0
  ) {
    const reviews = Math.round(candidate.reviewCount);
    const pts =
      reviews === 0
        ? 0
        : Math.min(
            reviewsMax,
            Math.round((Math.log10(reviews + 1) / Math.log10(2501)) * reviewsMax)
          );
    reviewsSignal = {
      available: true,
      value: reviews,
      points: pts,
      maxPoints: reviewsMax,
      displayValue: `${reviews.toLocaleString('en-US')} reviews`,
    };
  } else {
    reviewsSignal = unavailableSignal(reviewsMax);
  }

  // 4. Price / discount signal (max 15)
  const discountMax = 15;
  let discountSignal: GearDiscoveryMetricSignal;
  const priceNum = Number(String(candidate.price ?? '').trim());
  const originalNum = Number(String(candidate.originalPrice ?? '').trim());
  if (
    candidate.price &&
    candidate.originalPrice &&
    Number.isFinite(priceNum) &&
    Number.isFinite(originalNum) &&
    priceNum > 0 &&
    originalNum > priceNum
  ) {
    const discountPct = Math.round(((originalNum - priceNum) / originalNum) * 100);
    const pts = Math.min(discountMax, Math.round((Math.min(discountPct, 60) / 60) * discountMax));
    discountSignal = {
      available: true,
      value: discountPct,
      points: pts,
      maxPoints: discountMax,
      displayValue: `${discountPct}% off`,
    };
  } else if (candidate.price && Number.isFinite(priceNum) && priceNum > 0) {
    // Price is known, no original-price discount advertised
    discountSignal = {
      available: true,
      value: 0,
      points: 4,
      maxPoints: discountMax,
      displayValue: 'Standard price (no discount)',
    };
  } else {
    discountSignal = unavailableSignal(discountMax);
  }

  const allSignals = [ordersSignal, ratingSignal, reviewsSignal, discountSignal];
  const availableSignals = allSignals.filter((s) => s.available);
  const availableSignalsCount = availableSignals.length;
  const totalMaxAvailable = availableSignals.reduce((sum, s) => sum + s.maxPoints, 0);
  const totalEarnedPoints = availableSignals.reduce((sum, s) => sum + s.points, 0);

  const normalizedScore =
    availableSignalsCount === 0 || totalMaxAvailable === 0
      ? 0
      : Math.round((totalEarnedPoints / totalMaxAvailable) * 100);

  const completenessLabel =
    availableSignalsCount === 0
      ? 'Metrics unavailable'
      : availableSignalsCount === allSignals.length
        ? '4/4 metrics available'
        : `${availableSignalsCount}/4 metrics available (partial)`;

  return {
    score: normalizedScore,
    availableSignalsCount,
    totalSignalsCount: allSignals.length,
    completenessLabel,
    ordersSignal,
    ratingSignal,
    reviewsSignal,
    discountSignal,
  };
}

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'aff_fcid',
  'aff_fsk',
  'aff_platform',
  'aff_trace_key',
  'sk',
  'terminal_id',
  'tag',
  'ref',
  'ref_',
  'pdp_npi',
  'algo_exp_id',
  'algo_pvid',
  'spm',
]);

export function normalizeProductUrlKey(rawUrl: string): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const cleanHost = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    const keptParams: string[] = [];
    parsed.searchParams.forEach((val, key) => {
      if (!TRACKING_QUERY_PARAMS.has(key.toLowerCase())) {
        keptParams.push(`${key.toLowerCase()}=${val}`);
      }
    });
    keptParams.sort();
    const qs = keptParams.length > 0 ? `?${keptParams.join('&')}` : '';
    return `${cleanHost}${cleanPath}${qs}`.toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

export function extractExternalProductIdentifier(
  rawUrl: string,
  explicitExternalId?: string
): string {
  const cleanExplicit = (explicitExternalId ?? '').trim().toLowerCase();
  if (cleanExplicit) return cleanExplicit;

  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return '';

  // AliExpress item URL pattern: /item/1005001234567890.html
  const aliMatch = trimmed.match(/\/item\/([a-zA-Z0-9_-]+)\.html/i);
  if (aliMatch?.[1]) {
    return `aliexpress:${aliMatch[1].toLowerCase()}`;
  }

  // Amazon ASIN pattern: /dp/B0XXXXXXX or /gp/product/B0XXXXXXX
  const amazonMatch = trimmed.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?]|$)/i);
  if (amazonMatch?.[1]) {
    return `amazon:${amazonMatch[1].toLowerCase()}`;
  }

  // eBay item ID: /itm/123456789012
  const ebayMatch = trimmed.match(/\/itm\/(?:[^/]+\/)?(\d{9,14})/i);
  if (ebayMatch?.[1]) {
    return `ebay:${ebayMatch[1].toLowerCase()}`;
  }

  return '';
}

function tokenizeNormalizedTitle(title: string): Set<string> {
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
  return new Set(tokens);
}

function computeTokenJaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function detectDuplicateCandidate(
  target: {
    candidateId?: string;
    externalProductId?: string;
    productUrl?: string;
    affiliateUrl: string;
    title: string;
  },
  existingProducts: readonly AffiliateProductItem[],
  existingCandidates: readonly GearDiscoveryCandidateItem[]
): GearDiscoveryDuplicateStatus {
  const urlKeys = new Set<string>(
    [target.productUrl ?? '', target.affiliateUrl]
      .map(normalizeProductUrlKey)
      .filter(Boolean)
  );
  const extKeys = new Set<string>(
    [
      extractExternalProductIdentifier(target.affiliateUrl, target.externalProductId),
      extractExternalProductIdentifier(target.productUrl ?? '', target.externalProductId),
    ].filter(Boolean)
  );
  const normalizedTitle = target.title.replace(/\s+/g, ' ').trim().toLowerCase();
  const targetTokens = tokenizeNormalizedTitle(normalizedTitle);

  for (const product of existingProducts) {
    const prodUrlKey = normalizeProductUrlKey(product.affiliateUrl);
    const prodExtKey = extractExternalProductIdentifier(product.affiliateUrl);
    if (prodUrlKey && urlKeys.has(prodUrlKey)) {
      return {
        isDuplicate: true,
        duplicateReason: `Matches existing Gear Catalog URL ("${product.title}")`,
        matchedExistingProductId: product.productId,
        matchedCandidateId: '',
      };
    }
    if (prodExtKey && extKeys.has(prodExtKey)) {
      return {
        isDuplicate: true,
        duplicateReason: `Matches existing Gear Catalog product identifier (${prodExtKey})`,
        matchedExistingProductId: product.productId,
        matchedCandidateId: '',
      };
    }
    const productTitleNorm = product.title.replace(/\s+/g, ' ').trim().toLowerCase();
    if (normalizedTitle.length >= 12 && productTitleNorm === normalizedTitle) {
      return {
        isDuplicate: true,
        duplicateReason: `Exact title match with existing Gear Catalog item ("${product.title}")`,
        matchedExistingProductId: product.productId,
        matchedCandidateId: '',
      };
    }
    if (targetTokens.size >= 4) {
      const prodTokens = tokenizeNormalizedTitle(productTitleNorm);
      if (prodTokens.size >= 4 && computeTokenJaccard(targetTokens, prodTokens) >= 0.85) {
        return {
          isDuplicate: true,
          duplicateReason: `High title similarity with existing Gear Catalog item ("${product.title}")`,
          matchedExistingProductId: product.productId,
          matchedCandidateId: '',
        };
      }
    }
  }

  for (const other of existingCandidates) {
    if (target.candidateId && other.candidateId === target.candidateId) {
      continue;
    }
    const otherUrlKeys = [
      normalizeProductUrlKey(other.affiliateUrl),
      normalizeProductUrlKey(other.productUrl),
    ].filter(Boolean);
    const otherExtKeys = [
      extractExternalProductIdentifier(other.affiliateUrl, other.externalProductId),
      extractExternalProductIdentifier(other.productUrl, other.externalProductId),
    ].filter(Boolean);

    if (otherUrlKeys.some((key) => urlKeys.has(key))) {
      return {
        isDuplicate: true,
        duplicateReason: `Matches candidate queue URL ("${other.title}")`,
        matchedExistingProductId: '',
        matchedCandidateId: other.candidateId,
      };
    }
    if (otherExtKeys.some((key) => extKeys.has(key))) {
      return {
        isDuplicate: true,
        duplicateReason: `Matches candidate queue product ID (${other.externalProductId || otherExtKeys[0]})`,
        matchedExistingProductId: '',
        matchedCandidateId: other.candidateId,
      };
    }
    const otherTitleNorm = other.title.replace(/\s+/g, ' ').trim().toLowerCase();
    if (normalizedTitle.length >= 12 && otherTitleNorm === normalizedTitle) {
      return {
        isDuplicate: true,
        duplicateReason: `Exact title match with queued candidate ("${other.title}")`,
        matchedExistingProductId: '',
        matchedCandidateId: other.candidateId,
      };
    }
  }

  return {
    isDuplicate: false,
    duplicateReason: '',
    matchedExistingProductId: '',
    matchedCandidateId: '',
  };
}

export function evaluateCandidateCompleteness(
  candidate: GearDiscoveryCandidateItem,
  existingProducts: readonly AffiliateProductItem[],
  existingCandidates: readonly GearDiscoveryCandidateItem[],
  config?: Pick<GearDiscoveryConfig, 'minRelevanceScore' | 'requireApprovalBeforePublish'>
): GearDiscoveryValidationSummary {
  const blockingErrors: string[] = [];
  const incompleteWarnings: string[] = [];
  const unavailableMetrics: string[] = [];
  const publishBlockReasons: string[] = [];

  const cleanTitle = (candidate.title ?? '').replace(/\s+/g, ' ').trim();
  if (cleanTitle.length < 2 || cleanTitle.length > 160) {
    blockingErrors.push('Product title must be between 2 and 160 characters.');
  }

  const cleanCategory = (candidate.category ?? '').replace(/\s+/g, ' ').trim();
  if (cleanCategory.length < 2 || cleanCategory.length > 64) {
    blockingErrors.push('Catalog category must be between 2 and 64 characters.');
  }

  const cleanAffiliateUrl = (candidate.affiliateUrl ?? '').trim();
  if (!cleanAffiliateUrl) {
    blockingErrors.push('Affiliate URL is missing.');
  } else if (!validateExactHttpsUrl(cleanAffiliateUrl)) {
    blockingErrors.push('Affiliate URL is not a valid external https:// link.');
  }

  const cleanProductUrl = (candidate.productUrl ?? '').trim();
  if (!cleanProductUrl) {
    incompleteWarnings.push('Source product URL is missing.');
  } else if (!validateExactHttpsUrl(cleanProductUrl)) {
    blockingErrors.push('Source product URL is not a valid external https:// link.');
  }

  const cleanImageUrl = (candidate.imageUrl ?? '').trim();
  if (!cleanImageUrl) {
    incompleteWarnings.push(
      'Missing product image URL (required before publishing to Gaming Gear).'
    );
  } else if (!validateExactHttpsUrl(cleanImageUrl)) {
    blockingErrors.push('Image URL is not a valid external https:// image link.');
  }

  const cleanPrice = (candidate.price ?? '').trim().replace(/,/g, '');
  const cleanOriginalPrice = (candidate.originalPrice ?? '').trim().replace(/,/g, '');
  if (cleanPrice && !/^\d{1,9}(?:\.\d{1,2})?$/.test(cleanPrice)) {
    blockingErrors.push('Price has an invalid numeric format.');
  }
  if (cleanOriginalPrice && !/^\d{1,9}(?:\.\d{1,2})?$/.test(cleanOriginalPrice)) {
    blockingErrors.push('Original price has an invalid numeric format.');
  }
  if (!cleanPrice) {
    incompleteWarnings.push('Product price is missing.');
  } else if (!(candidate.currency ?? '').trim()) {
    blockingErrors.push('Currency code is required when price is provided.');
  }

  if (cleanPrice && cleanOriginalPrice) {
    const priceNum = Number(cleanPrice);
    const origNum = Number(cleanOriginalPrice);
    if (Number.isFinite(priceNum) && Number.isFinite(origNum) && origNum <= priceNum) {
      incompleteWarnings.push('Original price is not higher than current price.');
    }
  }

  const cleanDesc = (candidate.description ?? '').trim();
  if (cleanDesc.length < 10) {
    incompleteWarnings.push('Description is missing or shorter than 10 characters.');
  }

  if (!(candidate.targetRegion ?? '').trim()) {
    incompleteWarnings.push('Target region is not specified.');
  }

  if (!Array.isArray(candidate.tags) || candidate.tags.length === 0) {
    incompleteWarnings.push('No discovery tags assigned.');
  }

  if (candidate.ordersCount === null) unavailableMetrics.push('Orders');
  if (candidate.rating === null) unavailableMetrics.push('Rating');
  if (candidate.reviewCount === null) unavailableMetrics.push('Reviews');
  if (candidate.commissionRate === null) unavailableMetrics.push('Commission');

  if (unavailableMetrics.length > 0) {
    incompleteWarnings.push(
      `API-derived metrics unavailable: ${unavailableMetrics.join(', ')}`
    );
  }

  const minScore = config?.minRelevanceScore ?? 45;
  if (candidate.relevanceScore < minScore) {
    blockingErrors.push(
      `Relevance score (${candidate.relevanceScore}/100) is below the configured minimum (${minScore}).`
    );
  }

  const duplicateStatus = detectDuplicateCandidate(
    {
      candidateId: candidate.candidateId,
      externalProductId: candidate.externalProductId,
      productUrl: candidate.productUrl,
      affiliateUrl: candidate.affiliateUrl,
      title: candidate.title,
    },
    existingProducts,
    existingCandidates
  );

  if (candidate.isDemo || candidate.providerId === 'demo_mock') {
    publishBlockReasons.push(
      'Demo data candidates are permanently blocked from publishing to Gaming Gear.'
    );
  }
  if (candidate.reviewStatus === 'published') {
    publishBlockReasons.push('Candidate has already been published.');
  }
  if (candidate.reviewStatus === 'rejected') {
    publishBlockReasons.push('Rejected candidates cannot be published.');
  }
  if (
    (config?.requireApprovalBeforePublish ?? true) &&
    candidate.reviewStatus !== 'approved'
  ) {
    publishBlockReasons.push('Super Admin approval is required before publishing.');
  }
  if (!cleanImageUrl) {
    publishBlockReasons.push('External HTTPS image URL is required before publishing.');
  }
  if (blockingErrors.length > 0) {
    publishBlockReasons.push(...blockingErrors);
  }
  if (duplicateStatus.isDuplicate) {
    publishBlockReasons.push(`Duplicate conflict: ${duplicateStatus.duplicateReason}`);
  }

  return {
    isValidForApproval: blockingErrors.length === 0,
    isReadyToPublish: publishBlockReasons.length === 0,
    blockingErrors,
    incompleteWarnings,
    unavailableMetrics,
    publishBlockReasons,
    duplicateStatus,
  };
}
