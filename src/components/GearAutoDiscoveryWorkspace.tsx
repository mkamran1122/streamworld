import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  Filter,
  History,
  Info,
  Layers,
  Loader2,
  Package,
  Play,
  Plug,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import {
  AFFILIATE_CURRENCIES,
  AFFILIATE_NETWORKS,
  AFFILIATE_PRODUCT_CATEGORIES,
  formatAffiliatePrice,
  isSafeExternalHttpsUrl,
  parseTagsFromCommaInput,
  type AffiliateActorContext,
} from '../services/affiliateProductService';
import { mapAdminServiceError } from '../services/adminService';
import {
  getAllGearDiscoveryProviderStatuses,
  type GearProviderStatus,
} from '../services/gearDiscoveryProvider';
import {
  ALL_GEAR_DISCOVERY_CATEGORY_IDS,
  GEAR_DISCOVERY_CATEGORIES,
  calculatePopularityScore,
  evaluateCandidateCompleteness,
  getDiscoveryCategoryDefinition,
} from '../services/gearDiscoveryScoring';
import {
  clearDemoDiscoveryCandidates,
  DEFAULT_GEAR_DISCOVERY_CONFIG,
  fetchAllGearDiscoveryCandidates,
  fetchGearDiscoveryConfig,
  fetchGearDiscoveryLogs,
  generateAffiliateLinkWithProvider,
  inspectCandidateDetailsWithProvider,
  publishDiscoveryCandidateToCatalog,
  runGearDiscoveryScan,
  saveGearDiscoveryConfig,
  setDiscoveryCandidateReviewStatus,
  syncCatalogProductsWithProvider,
  updateDiscoveryCandidateDetails,
  type RunGearDiscoveryScanResult,
} from '../services/gearDiscoveryService';
import type {
  AffiliateNetwork,
  AffiliateProductItem,
  GearDiscoveryCandidateEditInput,
  GearDiscoveryCandidateItem,
  GearDiscoveryCandidateStatus,
  GearDiscoveryCategoryId,
  GearDiscoveryConfig,
  GearDiscoveryLogItem,
  GearDiscoveryProviderId,
  GearDiscoveryValidationSummary,
} from '../types';

type DiscoverySubTab = 'queue' | 'settings' | 'logs';
type QueueStatusFilter = 'all' | 'needs_attention' | GearDiscoveryCandidateStatus;

interface GearAutoDiscoveryWorkspaceProps {
  existingProducts: readonly AffiliateProductItem[];
  actor: AffiliateActorContext;
  onProductPublished: () => Promise<void>;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

function formatDateTime(iso: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function CandidateStatusLabel({ status }: { status: GearDiscoveryCandidateStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center rounded border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
        Approved
      </span>
    );
  }
  if (status === 'published') {
    return (
      <span className="inline-flex items-center rounded border border-blue-500/30 bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-200">
        Published
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center rounded border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-200">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
      Pending Approval
    </span>
  );
}

function ScanStatusLabel({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === 'success') {
    return (
      <span className="inline-flex items-center rounded border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
        Success
      </span>
    );
  }
  if (s === 'not_configured') {
    return (
      <span className="inline-flex items-center rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
        API Pending
      </span>
    );
  }
  if (s === 'error') {
    return (
      <span className="inline-flex items-center rounded border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-200">
        Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
      {s || 'Idle'}
    </span>
  );
}

export function GearAutoDiscoveryWorkspace({
  existingProducts,
  actor,
  onProductPublished,
  onNotice,
  onError,
}: GearAutoDiscoveryWorkspaceProps) {
  const [subTab, setSubTab] = useState<DiscoverySubTab>('queue');

  const [config, setConfig] = useState<GearDiscoveryConfig>(DEFAULT_GEAR_DISCOVERY_CONFIG);
  const [candidates, setCandidates] = useState<GearDiscoveryCandidateItem[]>([]);
  const [logs, setLogs] = useState<GearDiscoveryLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState({
    enabled: DEFAULT_GEAR_DISCOVERY_CONFIG.enabled,
    enabledCategories: [...DEFAULT_GEAR_DISCOVERY_CONFIG.enabledCategories],
    minRelevanceScore: DEFAULT_GEAR_DISCOVERY_CONFIG.minRelevanceScore,
    minRating: DEFAULT_GEAR_DISCOVERY_CONFIG.minRating,
    maxCandidatesPerScan: DEFAULT_GEAR_DISCOVERY_CONFIG.maxCandidatesPerScan,
    requireApprovalBeforePublish:
      DEFAULT_GEAR_DISCOVERY_CONFIG.requireApprovalBeforePublish,
    preferredCurrency: DEFAULT_GEAR_DISCOVERY_CONFIG.preferredCurrency,
    activeProvider: DEFAULT_GEAR_DISCOVERY_CONFIG.activeProvider,
    scheduleEnabled: DEFAULT_GEAR_DISCOVERY_CONFIG.scheduleEnabled,
    scheduleHourUtc: DEFAULT_GEAR_DISCOVERY_CONFIG.scheduleHourUtc,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Scan execution state
  const [scanningProvider, setScanningProvider] =
    useState<GearDiscoveryProviderId | null>(null);
  const [lastFilteredOut, setLastFilteredOut] = useState<
    RunGearDiscoveryScanResult['filteredOutDetails']
  >([]);
  const [clearingDemo, setClearingDemo] = useState(false);

  // Queue filters
  const [queueStatusFilter, setQueueStatusFilter] = useState<QueueStatusFilter>('all');
  const [queueCategoryFilter, setQueueCategoryFilter] = useState<string>('all');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueMinScore, setQueueMinScore] = useState<number>(0);

  // Action busy / modal state
  const [busyCandidateId, setBusyCandidateId] = useState<string | null>(null);
  const [previewCandidate, setPreviewCandidate] =
    useState<GearDiscoveryCandidateItem | null>(null);
  const [previewAdapterMessage, setPreviewAdapterMessage] = useState<{
    tone: 'info' | 'warning';
    text: string;
  } | null>(null);
  const [previewAdapterBusy, setPreviewAdapterBusy] = useState(false);
  const [syncCheckBusy, setSyncCheckBusy] = useState(false);
  const [syncCheckResult, setSyncCheckResult] = useState<string | null>(null);
  const [editingCandidate, setEditingCandidate] =
    useState<GearDiscoveryCandidateItem | null>(null);
  const [rejectingCandidate, setRejectingCandidate] =
    useState<GearDiscoveryCandidateItem | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');

  // Edit / manual enrichment form state
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDiscoveryCatId, setEditDiscoveryCatId] = useState<
    GearDiscoveryCategoryId | ''
  >('');
  const [editProductUrl, setEditProductUrl] = useState('');
  const [editAffiliateUrl, setEditAffiliateUrl] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editImageBroken, setEditImageBroken] = useState(false);
  const [editPrice, setEditPrice] = useState('');
  const [editOriginalPrice, setEditOriginalPrice] = useState('');
  const [editCurrency, setEditCurrency] = useState('USD');
  const [editNetwork, setEditNetwork] = useState<AffiliateNetwork>('AliExpress');
  const [editTargetRegion, setEditTargetRegion] = useState('');
  const [editTagsText, setEditTagsText] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [cfg, candidateList, logList] = await Promise.all([
        fetchGearDiscoveryConfig(),
        fetchAllGearDiscoveryCandidates(),
        fetchGearDiscoveryLogs(30),
      ]);
      setConfig(cfg);
      setSettingsDraft({
        enabled: cfg.enabled,
        enabledCategories: [...cfg.enabledCategories],
        minRelevanceScore: cfg.minRelevanceScore,
        minRating: cfg.minRating,
        maxCandidatesPerScan: cfg.maxCandidatesPerScan,
        requireApprovalBeforePublish: cfg.requireApprovalBeforePublish,
        preferredCurrency: cfg.preferredCurrency,
        activeProvider: cfg.activeProvider,
        scheduleEnabled: cfg.scheduleEnabled,
        scheduleHourUtc: cfg.scheduleHourUtc,
      });
      setCandidates(candidateList);
      setLogs(logList);
    } catch (err) {
      setLoadError(mapAdminServiceError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const providerStatuses = useMemo<GearProviderStatus[]>(
    () => getAllGearDiscoveryProviderStatuses(),
    []
  );
  const aliExpressStatus = useMemo(
    () =>
      providerStatuses.find((p) => p.providerId === 'aliexpress_api') ??
      providerStatuses[0],
    [providerStatuses]
  );

  const validationByCandidateId = useMemo(() => {
    const map = new Map<string, GearDiscoveryValidationSummary>();
    for (const item of candidates) {
      map.set(
        item.candidateId,
        evaluateCandidateCompleteness(item, existingProducts, candidates, config)
      );
    }
    return map;
  }, [candidates, config, existingProducts]);

  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let published = 0;
    let rejected = 0;
    let demoCount = 0;
    let needsAttention = 0;

    for (const item of candidates) {
      if (item.isDemo) demoCount += 1;
      if (item.reviewStatus === 'pending') pending += 1;
      else if (item.reviewStatus === 'approved') approved += 1;
      else if (item.reviewStatus === 'published') published += 1;
      else if (item.reviewStatus === 'rejected') rejected += 1;

      const validation = validationByCandidateId.get(item.candidateId);
      if (
        validation &&
        (validation.blockingErrors.length > 0 ||
          validation.incompleteWarnings.length > 0 ||
          validation.duplicateStatus.isDuplicate)
      ) {
        needsAttention += 1;
      }
    }

    return {
      total: candidates.length,
      pending,
      approved,
      published,
      rejected,
      demoCount,
      needsAttention,
    };
  }, [candidates, validationByCandidateId]);

  const filteredCandidates = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return candidates.filter((item) => {
      if (queueStatusFilter === 'needs_attention') {
        const validation = validationByCandidateId.get(item.candidateId);
        const hasFlag =
          Boolean(validation) &&
          (validation!.blockingErrors.length > 0 ||
            validation!.incompleteWarnings.length > 0 ||
            validation!.duplicateStatus.isDuplicate);
        if (!hasFlag) return false;
      } else if (
        queueStatusFilter !== 'all' &&
        item.reviewStatus !== queueStatusFilter
      ) {
        return false;
      }
      if (
        queueCategoryFilter !== 'all' &&
        item.discoveryCategoryId !== queueCategoryFilter
      ) {
        return false;
      }
      if (item.relevanceScore < queueMinScore) {
        return false;
      }
      if (!q) return true;
      const haystack =
        `${item.title} ${item.category} ${item.sourceCategory} ${item.externalProductId} ${item.tags.join(' ')} ${item.matchedKeywords.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [
    candidates,
    queueCategoryFilter,
    queueMinScore,
    queueSearch,
    queueStatusFilter,
    validationByCandidateId,
  ]);

  const handleRunScan = async (providerId: GearDiscoveryProviderId) => {
    setScanningProvider(providerId);
    onError('');
    try {
      const result = await runGearDiscoveryScan({
        providerId,
        config,
        existingProducts,
        existingCandidates: candidates,
        actor,
      });
      setConfig(result.config);
      setLastFilteredOut(result.filteredOutDetails);
      await loadWorkspace();
      if (result.log.status === 'success') {
        onNotice(result.log.summary);
      } else {
        onError(result.log.errorMessage || result.log.summary);
      }
    } catch (err) {
      onError(mapAdminServiceError(err));
    } finally {
      setScanningProvider(null);
    }
  };

  const handleClearDemoData = async () => {
    setClearingDemo(true);
    try {
      const removed = await clearDemoDiscoveryCandidates(candidates, actor);
      setLastFilteredOut([]);
      await loadWorkspace();
      onNotice(
        removed > 0
          ? `Cleared ${removed} DEMO DATA candidates from the review queue.`
          : 'No demo candidates to clear.'
      );
    } catch (err) {
      onError(mapAdminServiceError(err));
    } finally {
      setClearingDemo(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (settingsDraft.enabledCategories.length === 0) {
      onError('Select at least one gaming gear category.');
      return;
    }
    setSavingSettings(true);
    try {
      const saved = await saveGearDiscoveryConfig(settingsDraft, actor);
      setConfig(saved);
      onNotice('Gaming Gear Auto Discovery settings saved to Firestore.');
    } catch (err) {
      onError(mapAdminServiceError(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleDraftCategory = (categoryId: GearDiscoveryCategoryId) => {
    setSettingsDraft((prev) => {
      const exists = prev.enabledCategories.includes(categoryId);
      if (exists && prev.enabledCategories.length === 1) {
        return prev;
      }
      return {
        ...prev,
        enabledCategories: exists
          ? prev.enabledCategories.filter((id) => id !== categoryId)
          : [...prev.enabledCategories, categoryId],
      };
    });
  };

  const handleStatusChange = async (
    candidate: GearDiscoveryCandidateItem,
    nextStatus: 'pending' | 'approved' | 'rejected',
    reason = ''
  ) => {
    setBusyCandidateId(candidate.candidateId);
    try {
      await setDiscoveryCandidateReviewStatus({
        candidate,
        nextStatus,
        rejectionReason: reason,
        actor,
      });
      await loadWorkspace();
      onNotice(`Marked "${candidate.title}" as ${nextStatus}.`);
    } catch (err) {
      onError(mapAdminServiceError(err));
    } finally {
      setBusyCandidateId(null);
    }
  };

  const handlePublishCandidate = async (candidate: GearDiscoveryCandidateItem) => {
    if (candidate.isDemo) {
      onError(
        'Demo candidates cannot be published to the public Gaming Gear page.'
      );
      return;
    }
    setBusyCandidateId(candidate.candidateId);
    try {
      await publishDiscoveryCandidateToCatalog({
        candidate,
        config,
        existingProducts,
        actor,
      });
      await Promise.all([loadWorkspace(), onProductPublished()]);
      onNotice(`Published "${candidate.title}" to public Gaming Gear catalog.`);
    } catch (err) {
      onError(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : mapAdminServiceError(err)
      );
    } finally {
      setBusyCandidateId(null);
    }
  };

  const openEditModal = (candidate: GearDiscoveryCandidateItem) => {
    setEditingCandidate(candidate);
    setEditTitle(candidate.title);
    setEditDescription(candidate.description);
    setEditCategory(candidate.category || AFFILIATE_PRODUCT_CATEGORIES[0]);
    setEditDiscoveryCatId(candidate.discoveryCategoryId);
    setEditProductUrl(candidate.productUrl);
    setEditAffiliateUrl(candidate.affiliateUrl);
    setEditImageUrl(candidate.imageUrl);
    setEditImageBroken(false);
    setEditPrice(candidate.price);
    setEditOriginalPrice(candidate.originalPrice);
    setEditCurrency(candidate.currency || config.preferredCurrency || 'USD');
    setEditNetwork(candidate.network);
    setEditTargetRegion(candidate.targetRegion);
    setEditTagsText(candidate.tags.join(', '));
    setEditError(null);
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCandidate) return;

    const cleanTitle = editTitle.replace(/\s+/g, ' ').trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 160) {
      setEditError('Product title must be between 2 and 160 characters.');
      return;
    }
    if (!isSafeExternalHttpsUrl(editProductUrl)) {
      setEditError('Source Product URL must be a valid external https:// link without spaces.');
      return;
    }
    if (!isSafeExternalHttpsUrl(editAffiliateUrl)) {
      setEditError('Affiliate URL must be a valid external https:// link without spaces.');
      return;
    }
    if (editImageUrl.trim() && !isSafeExternalHttpsUrl(editImageUrl)) {
      setEditError('Image URL must be a valid external https:// image link or left blank.');
      return;
    }

    setEditSaving(true);
    setEditError(null);

    const payload: GearDiscoveryCandidateEditInput = {
      title: editTitle,
      description: editDescription,
      category: editCategory,
      discoveryCategoryId: editDiscoveryCatId,
      productUrl: editProductUrl,
      affiliateUrl: editAffiliateUrl,
      imageUrl: editImageUrl,
      price: editPrice,
      originalPrice: editOriginalPrice,
      currency: editCurrency,
      network: editNetwork,
      targetRegion: editTargetRegion,
      tags: parseTagsFromCommaInput(editTagsText),
    };

    try {
      await updateDiscoveryCandidateDetails(
        editingCandidate,
        payload,
        config,
        existingProducts,
        candidates,
        actor
      );
      setEditingCandidate(null);
      await loadWorkspace();
      onNotice(`Enriched and updated candidate "${cleanTitle}".`);
    } catch (err) {
      setEditError(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : mapAdminServiceError(err)
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleTestProviderDetailEnrichment = async (
    candidate: GearDiscoveryCandidateItem
  ) => {
    setPreviewAdapterBusy(true);
    setPreviewAdapterMessage(null);
    try {
      const res = await inspectCandidateDetailsWithProvider(candidate);
      setPreviewAdapterMessage({
        tone: res.ok ? 'info' : 'warning',
        text: res.ok
          ? `Provider enrichment check passed (${res.providerId}${res.isDemo ? ' · DEMO DATA' : ''}).`
          : `[${res.errorCode}] ${res.errorMessage}`,
      });
    } finally {
      setPreviewAdapterBusy(false);
    }
  };

  const handleTestProviderLinkGen = async (
    candidate: GearDiscoveryCandidateItem
  ) => {
    setPreviewAdapterBusy(true);
    setPreviewAdapterMessage(null);
    try {
      const res = await generateAffiliateLinkWithProvider(candidate);
      setPreviewAdapterMessage({
        tone: res.ok ? 'info' : 'warning',
        text: res.ok
          ? `Affiliate link generated: ${res.affiliateUrl}`
          : `[${res.errorCode}] ${res.errorMessage}`,
      });
    } finally {
      setPreviewAdapterBusy(false);
    }
  };

  const handleTestAliExpressSyncReadiness = async () => {
    setSyncCheckBusy(true);
    setSyncCheckResult(null);
    try {
      const ids = candidates.slice(0, 3).map((c) => c.externalProductId);
      const res = await syncCatalogProductsWithProvider(
        ids.length > 0 ? ids : ['sample-check-id'],
        'aliexpress_api'
      );
      setSyncCheckResult(`[${res.errorCode}] ${res.errorMessage}`);
    } finally {
      setSyncCheckBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Workspace Header & Provider Status */}
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-3.5 sm:flex-row sm:items-start sm:gap-4 sm:pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                Auto Discovery Workspace
              </h2>
              <span className="inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200">
                DEMO DATA &amp; API-READY
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Test gaming relevance scoring, popularity weighting, duplicate detection, and
              approval workflows offline while AliExpress Affiliate API approval is pending.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRunScan('demo_mock')}
              disabled={loading || scanningProvider !== null}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50 sm:min-h-[36px]"
            >
              {scanningProvider === 'demo_mock' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Run Demo Scan
            </button>

            <button
              type="button"
              onClick={() => void handleRunScan('aliexpress_api')}
              disabled={loading || scanningProvider !== null}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[36px]"
            >
              {scanningProvider === 'aliexpress_api' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plug className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Check AliExpress API
            </button>

            {stats.demoCount > 0 && (
              <button
                type="button"
                onClick={() => void handleClearDemoData()}
                disabled={clearingDemo || loading}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 sm:min-h-[36px]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Demo ({stats.demoCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadWorkspace()}
              disabled={loading}
              aria-label="Refresh auto discovery workspace"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Limitations & Safeguards Notice */}
        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:mt-4 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.08] p-3 text-xs text-amber-100">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">AliExpress API Pending &amp; Demo Isolation</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-200/85">
                {aliExpressStatus.statusMessage} Sample items created via Demo Scan carry a{' '}
                <strong>DEMO DATA</strong> marker and can never be published to the public
                Gaming Gear page.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-blue-500/25 bg-blue-500/[0.07] p-3 text-xs text-slate-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">
                Firebase Spark Automation Status
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                Unattended daily Cloud Functions cron execution is unavailable on the free
                Firebase Spark plan. Scheduled scanning stays disabled until a free scheduler
                and approved API proxy are connected.
              </p>
            </div>
          </div>
        </div>

        {/* Overview KPI Grid */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-4 sm:grid-cols-5 sm:gap-3">
          <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3">
            <p className="text-[11px] text-slate-400">Discovered</p>
            <p className="tabular-nums mt-1 font-display text-lg font-bold text-white sm:text-xl">
              {loading ? '—' : stats.total}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3">
            <p className="text-[11px] text-slate-400">Pending Approval</p>
            <p className="tabular-nums mt-1 font-display text-lg font-bold text-amber-300 sm:text-xl">
              {loading ? '—' : stats.pending}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3">
            <p className="text-[11px] text-slate-400">Approved / Published</p>
            <p className="tabular-nums mt-1 font-display text-lg font-bold text-emerald-300 sm:text-xl">
              {loading ? '—' : `${stats.approved} / ${stats.published}`}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3">
            <p className="text-[11px] text-slate-400">Rejected</p>
            <p className="tabular-nums mt-1 font-display text-lg font-bold text-rose-300 sm:text-xl">
              {loading ? '—' : stats.rejected}
            </p>
          </div>
          <div className="col-span-2 rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3 sm:col-span-1">
            <p className="text-[11px] text-slate-400">Last Scan</p>
            <div className="mt-1 flex items-center gap-1.5">
              <ScanStatusLabel status={config.lastScanStatus} />
              {config.lastScanMode === 'demo' && (
                <span className="text-[10px] font-bold uppercase text-amber-300">
                  Demo
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-400">
              {formatDateTime(config.lastScanAtIso)}
            </p>
          </div>
        </div>

        {config.lastScanSummary && (
          <p className="mt-3 text-xs text-slate-300">
            <span className="font-semibold text-white">Latest Scan:</span>{' '}
            {config.lastScanSummary}
          </p>
        )}

        {lastFilteredOut.length > 0 && (
          <div className="mt-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3">
            <p className="text-xs font-semibold text-slate-200">
              Filtered Out During Last Scan ({lastFilteredOut.length})
            </p>
            <ul className="mt-1.5 space-y-1 text-[11px] text-slate-400">
              {lastFilteredOut.map((item) => (
                <li key={item.externalProductId} className="flex flex-wrap gap-1.5">
                  <span className="font-medium text-slate-200">{item.title}</span>
                  <span>·</span>
                  <span className="tabular-nums">Score {item.relevanceScore}/100</span>
                  <span>·</span>
                  <span className="text-rose-300">{item.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mt-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            {loadError}
          </div>
        )}
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="rounded-xl border border-white/[0.08] bg-[#10141F] p-3.5 sm:p-5">
        <div
          role="tablist"
          aria-label="Auto discovery workspace views"
          className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-white/[0.08] pb-3 sm:gap-2"
        >
          {[
            {
              id: 'queue' as const,
              label: `Review Queue (${candidates.length})`,
              icon: Layers,
            },
            {
              id: 'settings' as const,
              label: 'Discovery Settings',
              icon: Settings,
            },
            {
              id: 'logs' as const,
              label: `Scan Logs & API Readiness (${logs.length})`,
              icon: History,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[36px] ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'border border-white/10 bg-[#090B10] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* SUB-TAB 1: CANDIDATE REVIEW QUEUE */}
        {subTab === 'queue' && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${stats.total})` },
                  { id: 'pending', label: `Pending (${stats.pending})` },
                  { id: 'needs_attention', label: `Needs Attention (${stats.needsAttention})` },
                  { id: 'approved', label: `Approved (${stats.approved})` },
                  { id: 'published', label: `Published (${stats.published})` },
                  { id: 'rejected', label: `Rejected (${stats.rejected})` },
                ] as const
              ).map((chip) => {
                const active = queueStatusFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setQueueStatusFilter(chip.id)}
                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'border border-white/10 bg-[#090B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:gap-3">
              <div className="relative sm:col-span-5">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search title, keywords, or external ID..."
                  aria-label="Search discovery candidates"
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <select
                  aria-label="Filter by gaming category"
                  value={queueCategoryFilter}
                  onChange={(e) => setQueueCategoryFilter(e.target.value)}
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                >
                  <option value="all">All 8 Gaming Categories</option>
                  {GEAR_DISCOVERY_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  aria-label="Filter by minimum relevance score"
                  value={String(queueMinScore)}
                  onChange={(e) => setQueueMinScore(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                >
                  <option value="0">Any Relevance Score</option>
                  <option value="40">Relevance ≥ 40</option>
                  <option value="60">Relevance ≥ 60</option>
                  <option value="75">Relevance ≥ 75</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-lg border border-white/[0.06] bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : filteredCandidates.length > 0 ? (
              <div className="space-y-3">
                {filteredCandidates.map((candidate) => {
                  const busy = busyCandidateId === candidate.candidateId;
                  const safeImg = isSafeExternalHttpsUrl(candidate.imageUrl)
                    ? candidate.imageUrl
                    : '';
                  const priceText = formatAffiliatePrice(
                    candidate.price,
                    candidate.currency
                  );
                  const originalText = formatAffiliatePrice(
                    candidate.originalPrice,
                    candidate.currency
                  );
                  const validation =
                    validationByCandidateId.get(candidate.candidateId) ??
                    evaluateCandidateCompleteness(
                      candidate,
                      existingProducts,
                      candidates,
                      config
                    );
                  const liveDupWarning =
                    validation.duplicateStatus.duplicateReason ||
                    candidate.duplicateWarning;
                  const discoveryCat = getDiscoveryCategoryDefinition(
                    candidate.discoveryCategoryId
                  );
                  const canApprove = validation.isValidForApproval;
                  const canPublish = validation.isReadyToPublish;

                  return (
                    <div
                      key={candidate.candidateId}
                      className="rounded-lg border border-white/[0.08] bg-[#090B10]/85 p-3.5 sm:p-4"
                    >
                      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start lg:gap-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#10141F] sm:h-20 sm:w-20">
                            {safeImg ? (
                              <img
                                src={safeImg}
                                alt={candidate.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center gap-1 p-1 text-center">
                                <Package
                                  className="h-5 w-5 text-violet-400"
                                  aria-hidden="true"
                                />
                                <span className="text-[9px] font-semibold uppercase text-slate-400">
                                  {candidate.isDemo ? 'Demo' : 'No Image'}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {candidate.isDemo && (
                                <span className="inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                                  DEMO DATA
                                </span>
                              )}
                              <CandidateStatusLabel status={candidate.reviewStatus} />
                              <span className="text-[11px] font-medium text-slate-400">
                                {candidate.network} ·{' '}
                                {discoveryCat?.label ?? candidate.category}
                                {candidate.targetRegion
                                  ? ` · ${candidate.targetRegion}`
                                  : ''}
                              </span>
                            </div>

                            <h3 className="mt-1.5 text-sm font-semibold text-white">
                              {candidate.title}
                            </h3>

                            {candidate.description && (
                              <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                                {candidate.description}
                              </p>
                            )}

                            {/* Transparent Metrics & Scores (never inventing unavailable data) */}
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
                              <span className="tabular-nums font-semibold text-violet-300">
                                Relevance: {candidate.relevanceScore}/100 (
                                {candidate.relevanceConfidence})
                              </span>
                              <span className="tabular-nums font-semibold text-cyan-300">
                                Popularity:{' '}
                                {candidate.availableMetricsCount > 0
                                  ? `${candidate.popularityScore}/100 (${candidate.availableMetricsCount}/4 metrics)`
                                  : 'Unavailable (0/4 metrics)'}
                              </span>
                              <span className="tabular-nums">
                                Rating:{' '}
                                {candidate.rating !== null
                                  ? `${candidate.rating.toFixed(1)} / 5.0`
                                  : 'Unavailable'}
                              </span>
                              <span className="tabular-nums">
                                Orders:{' '}
                                {candidate.ordersCount !== null
                                  ? candidate.ordersCount.toLocaleString('en-US')
                                  : 'Unavailable'}
                              </span>
                              <span className="tabular-nums">
                                Reviews:{' '}
                                {candidate.reviewCount !== null
                                  ? candidate.reviewCount.toLocaleString('en-US')
                                  : 'Unavailable'}
                              </span>
                              <span className="tabular-nums font-semibold text-white">
                                Price: {priceText || 'Unavailable'}
                                {originalText ? (
                                  <span className="ml-1.5 font-normal text-slate-500 line-through">
                                    {originalText}
                                  </span>
                                ) : null}
                              </span>
                            </div>

                            {/* Phase 2: Invalid Product Blocking Feedback */}
                            {validation.blockingErrors.length > 0 && (
                              <div className="mt-2.5 flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-200">
                                <AlertCircle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="font-semibold">
                                    Invalid product data (approval &amp; publish blocked):
                                  </p>
                                  <p className="mt-0.5 text-rose-200/90">
                                    {validation.blockingErrors.join(' · ')}
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Phase 2: Duplicate Feedback */}
                            {liveDupWarning && (
                              <div className="mt-2 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                                <AlertTriangle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
                                  aria-hidden="true"
                                />
                                <span>
                                  <strong>Duplicate alert:</strong> {liveDupWarning}
                                </span>
                              </div>
                            )}

                            {/* Phase 2: Incomplete-Data Warnings */}
                            {validation.incompleteWarnings.length > 0 && (
                              <div className="mt-2 flex items-start justify-between gap-2 rounded-md border border-white/[0.08] bg-[#10141F] p-2.5 text-[11px] text-slate-300">
                                <div className="flex min-w-0 items-start gap-2">
                                  <Info
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300"
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0">
                                    <span className="font-semibold text-amber-200">
                                      Incomplete data:
                                    </span>{' '}
                                    <span className="text-slate-300">
                                      {validation.incompleteWarnings.join(' · ')}
                                    </span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(candidate)}
                                  className="shrink-0 font-semibold text-violet-300 hover:text-violet-200 hover:underline"
                                >
                                  Enrich
                                </button>
                              </div>
                            )}

                            {candidate.reviewStatus === 'rejected' &&
                              candidate.rejectionReason && (
                                <p className="mt-1.5 text-[11px] text-rose-300">
                                  Rejection note: {candidate.rejectionReason}
                                </p>
                              )}
                          </div>
                        </div>

                        {/* Review Actions */}
                        <div className="flex flex-wrap items-center gap-2 lg:w-64 lg:justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewAdapterMessage(null);
                              setPreviewCandidate(candidate);
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Preview
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(candidate)}
                            disabled={busy}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Enrich / Edit
                          </button>

                          {candidate.reviewStatus !== 'approved' &&
                            candidate.reviewStatus !== 'published' && (
                              <button
                                type="button"
                                disabled={busy || !canApprove}
                                title={
                                  canApprove
                                    ? 'Approve candidate'
                                    : validation.blockingErrors.join(' ')
                                }
                                onClick={() =>
                                  void handleStatusChange(candidate, 'approved')
                                }
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Approve
                              </button>
                            )}

                          {candidate.reviewStatus !== 'rejected' &&
                            candidate.reviewStatus !== 'published' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setRejectionNote('');
                                  setRejectingCandidate(candidate);
                                }}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Reject
                              </button>
                            )}

                          {candidate.reviewStatus === 'rejected' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleStatusChange(candidate, 'pending')
                              }
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
                            >
                              Restore Pending
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busy || !canPublish}
                            title={
                              canPublish
                                ? 'Publish product to Gaming Gear'
                                : validation.publishBlockReasons.join(' ')
                            }
                            onClick={() => void handlePublishCandidate(candidate)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-slate-500"
                          >
                            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                            {candidate.isDemo
                              ? 'Publish Blocked (Demo)'
                              : candidate.reviewStatus === 'published'
                                ? 'Published'
                                : 'Publish to Gear'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-white/[0.06] bg-[#090B10]/60 py-10 text-center">
                <Filter
                  className="mx-auto h-8 w-8 text-slate-600"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-semibold text-white">
                  {candidates.length === 0
                    ? 'No Discovery Candidates Queued Yet'
                    : 'No Candidates Match Current Filters'}
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                  {candidates.length === 0
                    ? 'Click "Run Demo Scan" above to populate clearly labelled DEMO DATA candidates and test the scoring and approval pipeline.'
                    : 'Clear search or status filters to inspect other candidates.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: DISCOVERY SETTINGS */}
        {subTab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="mt-4 space-y-5">
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-white">
                  Discovery Module Status
                </p>
                <p className="text-xs text-slate-400">
                  Controls whether manual/demo discovery scans are permitted.
                </p>
              </div>
              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#10141F] px-3 py-1.5 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={settingsDraft.enabled}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      enabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-white/20 bg-[#090B10] text-violet-600 focus:ring-violet-500"
                />
                <span>Enable Discovery Module</span>
              </label>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Gaming Gear Discovery Categories (
                    {settingsDraft.enabledCategories.length}/
                    {ALL_GEAR_DISCOVERY_CATEGORY_IDS.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Candidates matching disabled categories are automatically filtered out.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      enabledCategories: [...ALL_GEAR_DISCOVERY_CATEGORY_IDS],
                    }))
                  }
                  className="text-xs font-semibold text-violet-300 hover:text-violet-200"
                >
                  Select All 8
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {GEAR_DISCOVERY_CATEGORIES.map((cat) => {
                  const checked = settingsDraft.enabledCategories.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors ${
                        checked
                          ? 'border-violet-500/40 bg-violet-500/[0.08] text-white'
                          : 'border-white/[0.08] bg-[#090B10]/60 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDraftCategory(cat.id)}
                        className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#090B10] text-violet-600 focus:ring-violet-500"
                      />
                      <div>
                        <p className="font-semibold">{cat.label}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Maps to catalog: {cat.mappedCatalogCategory}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="disc-min-score"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Minimum Relevance Score (0–100)
                </label>
                <input
                  id="disc-min-score"
                  type="number"
                  min={0}
                  max={100}
                  value={settingsDraft.minRelevanceScore}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      minRelevanceScore: Number(e.target.value),
                    }))
                  }
                  className="tabular-nums mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="disc-min-rating"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Minimum Rating (when available)
                </label>
                <select
                  id="disc-min-rating"
                  value={
                    settingsDraft.minRating === null
                      ? 'none'
                      : String(settingsDraft.minRating)
                  }
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      minRating:
                        e.target.value === 'none' ? null : Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="none">No rating minimum</option>
                  <option value="3.5">3.5+ stars (if available)</option>
                  <option value="4">4.0+ stars (if available)</option>
                  <option value="4.5">4.5+ stars (if available)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="disc-max-candidates"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Max Candidates Per Scan (1–50)
                </label>
                <input
                  id="disc-max-candidates"
                  type="number"
                  min={1}
                  max={50}
                  value={settingsDraft.maxCandidatesPerScan}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      maxCandidatesPerScan: Number(e.target.value),
                    }))
                  }
                  className="tabular-nums mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="disc-currency"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Preferred Currency
                </label>
                <select
                  id="disc-currency"
                  value={settingsDraft.preferredCurrency}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      preferredCurrency: e.target.value,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {AFFILIATE_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={settingsDraft.requireApprovalBeforePublish}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        requireApprovalBeforePublish: e.target.checked,
                      }))
                    }
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#10141F] text-violet-600 focus:ring-violet-500"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Require Super Admin Approval Before Publishing (Default)
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      Keeps all discovered API candidates in Pending Approval until
                      reviewed. Demo candidates are always blocked from public publish.
                    </span>
                  </div>
                </label>
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Unattended Daily Schedule (Disabled on Spark)
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Disabled
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <label
                    htmlFor="disc-schedule-hour"
                    className="text-[11px] text-slate-400"
                  >
                    Planned Run Hour (UTC):
                  </label>
                  <select
                    id="disc-schedule-hour"
                    value={String(settingsDraft.scheduleHourUtc)}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        scheduleHourUtc: Number(e.target.value),
                      }))
                    }
                    className="h-8 rounded border border-white/10 bg-[#10141F] px-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                  >
                    {Array.from({ length: 24 }).map((_, hr) => (
                      <option key={hr} value={hr}>
                        {String(hr).padStart(2, '0')}:00 UTC
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Firebase Spark does not provide scheduled Cloud Functions. Saved here as
                  configuration for future free scheduler + AliExpress API integration.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
              <p className="text-[11px] text-slate-400">
                {config.existsInFirestore
                  ? `Last saved ${formatDateTime(config.updatedAtIso)}`
                  : 'Default settings shown — click Save Settings to persist to Firestore.'}
              </p>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {savingSettings ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Save Discovery Settings
              </button>
            </div>
          </form>
        )}

        {/* SUB-TAB 3: SCAN HISTORY, ERROR LOGS & API INTEGRATION READINESS */}
        {subTab === 'logs' && (
          <div className="mt-4 space-y-5">
            <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <SlidersHorizontal
                  className="h-4 w-4 text-violet-400"
                  aria-hidden="true"
                />
                Provider Adapter &amp; AliExpress API Readiness
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Provider interfaces separate discovery, detail enrichment, affiliate link
                generation, and catalog synchronization without scraping or client-side API
                secrets.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {providerStatuses.map((provider) => (
                  <div
                    key={provider.providerId}
                    className="rounded-lg border border-white/[0.08] bg-[#10141F] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">
                        {provider.label}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          provider.configured
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            : 'border-amber-500/30 bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {provider.isDemo
                          ? 'Active (Demo)'
                          : provider.configured
                            ? 'Configured'
                            : 'Pending API'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {provider.statusMessage}
                    </p>
                    {provider.missingRequirements.length > 0 && (
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-amber-200/90">
                        {provider.missingRequirements.map((req) => (
                          <li key={req}>{req}</li>
                        ))}
                      </ul>
                    )}
                    <dl className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                      <div>
                        <dt className="text-slate-500">Product Discovery</dt>
                        <dd className="font-medium text-slate-200">
                          {provider.capabilities.discoverPopularProducts
                            ? 'Operational'
                            : 'Waiting for API'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Detail Enrichment</dt>
                        <dd className="font-medium text-slate-200">
                          {provider.capabilities.enrichProductDetails
                            ? 'Operational'
                            : 'Waiting for API'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Affiliate Link Gen</dt>
                        <dd className="font-medium text-slate-200">
                          {provider.capabilities.generateAffiliateLink
                            ? 'Operational'
                            : 'Waiting for API'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Catalog Sync</dt>
                        <dd className="font-medium text-slate-200">
                          {provider.capabilities.syncProducts
                            ? 'Operational'
                            : 'Waiting for API'}
                        </dd>
                      </div>
                    </dl>
                    {!provider.isDemo && (
                      <div className="mt-3 border-t border-white/[0.08] pt-2.5">
                        <button
                          type="button"
                          disabled={syncCheckBusy}
                          onClick={() => void handleTestAliExpressSyncReadiness()}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
                        >
                          {syncCheckBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <Plug className="h-3 w-3" aria-hidden="true" />
                          )}
                          Test Price &amp; Stock Sync Readiness
                        </button>
                        {syncCheckResult && (
                          <p className="mt-2 text-[11px] text-amber-200">
                            {syncCheckResult}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">
                Scan History &amp; Error Logs
              </h3>
              {logs.length > 0 ? (
                <div className="mt-2.5 space-y-2.5">
                  {logs.map((log) => (
                    <div
                      key={log.logId}
                      className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <ScanStatusLabel status={log.status} />
                          {log.isDemo && (
                            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                              DEMO
                            </span>
                          )}
                          <span className="text-[11px] font-medium text-slate-300">
                            {log.providerId === 'aliexpress_api'
                              ? 'AliExpress API'
                              : 'Demo Provider'}
                          </span>
                        </div>
                        <span className="tabular-nums text-[11px] text-slate-400">
                          {formatDateTime(log.createdAtIso)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs text-slate-200">{log.summary}</p>
                      <p className="tabular-nums mt-1 text-[11px] text-slate-400">
                        Scanned: {log.scannedCount} · Accepted: {log.acceptedCount} ·
                        Filtered Out: {log.filteredOutCount} · Duplicate Flags:{' '}
                        {log.duplicateCount}
                        {log.actorEmail ? ` · By ${log.actorEmail}` : ''}
                      </p>

                      {log.errorMessage && (
                        <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-rose-300">
                          <AlertCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          {log.errorMessage}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-white/[0.06] bg-[#090B10]/60 py-8 text-center text-xs text-slate-400">
                  No discovery scans recorded yet.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* PREVIEW MODAL */}
      {previewCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Candidate Product Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-4 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {previewCandidate.isDemo && (
                    <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                      DEMO DATA
                    </span>
                  )}
                  <CandidateStatusLabel status={previewCandidate.reviewStatus} />
                </div>
                <h3 className="mt-1.5 font-display text-base font-bold text-white sm:text-lg">
                  {previewCandidate.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCandidate(null)}
                aria-label="Close preview"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const popularity = calculatePopularityScore({
                ordersCount: previewCandidate.ordersCount,
                rating: previewCandidate.rating,
                reviewCount: previewCandidate.reviewCount,
                price: previewCandidate.price,
                originalPrice: previewCandidate.originalPrice,
              });
              const discoveryCat = getDiscoveryCategoryDefinition(
                previewCandidate.discoveryCategoryId
              );
              const priceText = formatAffiliatePrice(
                previewCandidate.price,
                previewCandidate.currency
              );
              const originalText = formatAffiliatePrice(
                previewCandidate.originalPrice,
                previewCandidate.currency
              );
              const safeProductUrl = isSafeExternalHttpsUrl(previewCandidate.productUrl)
                ? previewCandidate.productUrl
                : '';
              const safeUrl = isSafeExternalHttpsUrl(previewCandidate.affiliateUrl)
                ? previewCandidate.affiliateUrl
                : '';
              const validation =
                validationByCandidateId.get(previewCandidate.candidateId) ??
                evaluateCandidateCompleteness(
                  previewCandidate,
                  existingProducts,
                  candidates,
                  config
                );

              return (
                <div className="mt-4 space-y-4 text-xs">
                  {previewCandidate.isDemo && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        This is sample <strong>DEMO DATA</strong>. It is stored strictly
                        for admin workflow testing and cannot be published publicly.
                      </span>
                    </div>
                  )}

                  {(validation.blockingErrors.length > 0 ||
                    validation.incompleteWarnings.length > 0 ||
                    validation.duplicateStatus.isDuplicate) && (
                    <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5 space-y-2">
                      <p className="font-semibold text-white">
                        Validation &amp; Completeness Summary
                      </p>
                      {validation.blockingErrors.length > 0 && (
                        <p className="text-rose-300">
                          <strong>Blocking issues:</strong>{' '}
                          {validation.blockingErrors.join(' · ')}
                        </p>
                      )}
                      {validation.duplicateStatus.isDuplicate && (
                        <p className="text-amber-300">
                          <strong>Duplicate check:</strong>{' '}
                          {validation.duplicateStatus.duplicateReason}
                        </p>
                      )}
                      {validation.incompleteWarnings.length > 0 && (
                        <p className="text-slate-300">
                          <strong>Incomplete / missing fields:</strong>{' '}
                          {validation.incompleteWarnings.join(' · ')}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="leading-relaxed text-slate-300">
                    {previewCandidate.description || 'No product description provided.'}
                  </p>

                  <dl className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5 sm:grid-cols-3">
                    <div>
                      <dt className="text-slate-500">Discovery Category</dt>
                      <dd className="mt-0.5 font-medium text-white">
                        {discoveryCat?.label ?? 'Unclassified'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Catalog Category</dt>
                      <dd className="mt-0.5 font-medium text-white">
                        {previewCandidate.category}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Retailer / ID</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-slate-200">
                        {previewCandidate.network} · {previewCandidate.externalProductId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Price</dt>
                      <dd className="tabular-nums mt-0.5 font-semibold text-white">
                        {priceText || 'Unavailable'}
                        {originalText ? (
                          <span className="ml-1.5 font-normal text-slate-500 line-through">
                            {originalText}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Target Region</dt>
                      <dd className="mt-0.5 text-slate-200">
                        {previewCandidate.targetRegion || 'Unavailable'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Commission Rate</dt>
                      <dd className="tabular-nums mt-0.5 text-slate-200">
                        {previewCandidate.commissionRate !== null
                          ? `${previewCandidate.commissionRate.toFixed(1)}%`
                          : 'Unavailable (API-derived)'}
                      </dd>
                    </div>
                  </dl>

                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        Popularity Breakdown ({popularity.completenessLabel})
                      </span>
                      <span className="tabular-nums font-bold text-cyan-300">
                        {popularity.availableSignalsCount > 0
                          ? `${popularity.score}/100`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { label: 'Orders', sig: popularity.ordersSignal },
                        { label: 'Rating', sig: popularity.ratingSignal },
                        { label: 'Reviews', sig: popularity.reviewsSignal },
                        { label: 'Discount / Price', sig: popularity.discountSignal },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="rounded border border-white/[0.06] bg-[#10141F] p-2"
                        >
                          <p className="text-[10px] text-slate-500">{row.label}</p>
                          <p
                            className={`tabular-nums mt-0.5 text-[11px] font-semibold ${
                              row.sig.available ? 'text-white' : 'text-slate-500'
                            }`}
                          >
                            {row.sig.displayValue}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        Gaming Relevance Transparency
                      </span>
                      <span className="tabular-nums font-bold text-violet-300">
                        {previewCandidate.relevanceScore}/100 (
                        {previewCandidate.relevanceConfidence})
                      </span>
                    </div>
                    {previewCandidate.matchedKeywords.length > 0 && (
                      <p className="mt-1.5 text-[11px] text-slate-300">
                        Matched keywords: {previewCandidate.matchedKeywords.join(', ')}
                      </p>
                    )}
                    {previewCandidate.scoreReasons.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-slate-400">
                        {previewCandidate.scoreReasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-2 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Product URL:</span>
                      {safeProductUrl ? (
                        <a
                          href={safeProductUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-[70%] items-center gap-1 truncate font-mono text-[11px] text-slate-200 hover:text-white"
                        >
                          <span className="truncate">{safeProductUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-amber-300">Missing or invalid</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Affiliate URL:</span>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="sponsored noopener noreferrer"
                          className="inline-flex max-w-[70%] items-center gap-1 truncate font-mono text-[11px] text-violet-300 hover:text-violet-200"
                        >
                          <span className="truncate">{safeUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-rose-300">Missing or invalid</span>
                      )}
                    </div>
                  </div>

                  {/* Provider Adapter Readiness Actions */}
                  <div className="rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        Provider Adapter Actions
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={previewAdapterBusy}
                          onClick={() =>
                            void handleTestProviderDetailEnrichment(previewCandidate)
                          }
                          className="min-h-[32px] rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
                        >
                          Check Detail Enrichment
                        </button>
                        <button
                          type="button"
                          disabled={previewAdapterBusy}
                          onClick={() =>
                            void handleTestProviderLinkGen(previewCandidate)
                          }
                          className="min-h-[32px] rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
                        >
                          Test Affiliate Link Gen
                        </button>
                      </div>
                    </div>
                    {previewAdapterMessage && (
                      <p
                        className={`mt-2 text-[11px] ${
                          previewAdapterMessage.tone === 'info'
                            ? 'text-emerald-300'
                            : 'text-amber-200'
                        }`}
                      >
                        {previewAdapterMessage.text}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MANUAL ENRICHMENT & EDIT CANDIDATE MODAL */}
      {editingCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enrich and Edit Discovery Candidate"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#10141F] p-4 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-white sm:text-lg">
                  Enrich &amp; Edit Discovery Candidate
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Complete missing details and verify URLs before approval. Relevance and
                  popularity scores recalculate automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !editSaving && setEditingCandidate(null)}
                aria-label="Close edit dialog"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{editError}</span>
              </div>
            )}

            {/* Read-only API-Derived Metrics Notice */}
            <div className="mt-3 rounded-lg border border-white/[0.08] bg-[#090B10]/80 p-3 text-[11px]">
              <p className="font-semibold text-slate-200">
                API-Derived Metrics (Read-Only)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-slate-400">
                <span className="tabular-nums">
                  Orders:{' '}
                  <strong className="text-slate-200">
                    {editingCandidate.ordersCount !== null
                      ? editingCandidate.ordersCount.toLocaleString('en-US')
                      : 'Unavailable (Pending API)'}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Rating:{' '}
                  <strong className="text-slate-200">
                    {editingCandidate.rating !== null
                      ? `${editingCandidate.rating.toFixed(1)} / 5.0`
                      : 'Unavailable (Pending API)'}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Reviews:{' '}
                  <strong className="text-slate-200">
                    {editingCandidate.reviewCount !== null
                      ? editingCandidate.reviewCount.toLocaleString('en-US')
                      : 'Unavailable (Pending API)'}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Commission:{' '}
                  <strong className="text-slate-200">
                    {editingCandidate.commissionRate !== null
                      ? `${editingCandidate.commissionRate.toFixed(1)}%`
                      : 'Unavailable (Pending API)'}
                  </strong>
                </span>
              </div>
            </div>

            <form onSubmit={handleEditSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="cand-edit-title"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Product Title *
                </label>
                <input
                  id="cand-edit-title"
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cand-edit-product-url"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Source Product URL (HTTPS) *
                  </label>
                  <input
                    id="cand-edit-product-url"
                    type="url"
                    required
                    maxLength={1000}
                    value={editProductUrl}
                    onChange={(e) => setEditProductUrl(e.target.value)}
                    placeholder="https://www.aliexpress.com/item/..."
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cand-edit-url"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Affiliate URL (HTTPS) *
                  </label>
                  <input
                    id="cand-edit-url"
                    type="url"
                    required
                    maxLength={1000}
                    value={editAffiliateUrl}
                    onChange={(e) => setEditAffiliateUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="cand-edit-img"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    External Image URL (HTTPS — required before live publish)
                  </label>
                  <input
                    id="cand-edit-img"
                    type="url"
                    maxLength={1000}
                    value={editImageUrl}
                    onChange={(e) => {
                      setEditImageUrl(e.target.value);
                      setEditImageBroken(false);
                    }}
                    placeholder="https://..."
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>

                <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#090B10]">
                  {isSafeExternalHttpsUrl(editImageUrl) && !editImageBroken ? (
                    <img
                      src={editImageUrl.trim()}
                      alt="Candidate image preview"
                      referrerPolicy="no-referrer"
                      onError={() => setEditImageBroken(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-5 w-5 text-slate-600" aria-hidden="true" />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="cand-edit-disc-cat"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Discovery Category
                  </label>
                  <select
                    id="cand-edit-disc-cat"
                    value={editDiscoveryCatId}
                    onChange={(e) => {
                      const nextId = e.target.value as GearDiscoveryCategoryId | '';
                      setEditDiscoveryCatId(nextId);
                      const def = getDiscoveryCategoryDefinition(nextId);
                      if (def) setEditCategory(def.mappedCatalogCategory);
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="">Auto-detect</option>
                    {GEAR_DISCOVERY_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cand-edit-cat"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Catalog Category *
                  </label>
                  <select
                    id="cand-edit-cat"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    {AFFILIATE_PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cand-edit-net"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Retailer Network
                  </label>
                  <select
                    id="cand-edit-net"
                    value={editNetwork}
                    onChange={(e) => setEditNetwork(e.target.value as AffiliateNetwork)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    {AFFILIATE_NETWORKS.map((net) => (
                      <option key={net} value={net}>
                        {net}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cand-edit-desc"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Description
                </label>
                <textarea
                  id="cand-edit-desc"
                  rows={2}
                  maxLength={600}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#090B10] p-2.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="cand-edit-price"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Price
                  </label>
                  <input
                    id="cand-edit-price"
                    type="text"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="e.g. 44.90"
                    className="tabular-nums mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cand-edit-orig"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Original Price
                  </label>
                  <input
                    id="cand-edit-orig"
                    type="text"
                    value={editOriginalPrice}
                    onChange={(e) => setEditOriginalPrice(e.target.value)}
                    placeholder="e.g. 69.99"
                    className="tabular-nums mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cand-edit-curr"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Currency *
                  </label>
                  <select
                    id="cand-edit-curr"
                    value={editCurrency}
                    onChange={(e) => setEditCurrency(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-2.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    {AFFILIATE_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cand-edit-region"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Target Region
                  </label>
                  <input
                    id="cand-edit-region"
                    type="text"
                    maxLength={64}
                    value={editTargetRegion}
                    onChange={(e) => setEditTargetRegion(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cand-edit-tags"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Tags (comma-separated)
                  </label>
                  <input
                    id="cand-edit-tags"
                    type="text"
                    maxLength={240}
                    value={editTagsText}
                    onChange={(e) => setEditTagsText(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-white/[0.08] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={editSaving}
                  onClick={() => setEditingCandidate(null)}
                  className="min-h-[40px] rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                >
                  {editSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Save Enriched Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REJECT CANDIDATE MODAL */}
      {rejectingCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reject Discovery Candidate"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#10141F] p-4 shadow-2xl sm:p-6">
            <h3 className="font-display text-base font-bold text-white">
              Reject Discovery Candidate
            </h3>
            <p className="mt-1.5 text-xs text-slate-300">
              Mark &ldquo;{rejectingCandidate.title}&rdquo; as rejected in the review queue?
            </p>
            <div className="mt-3">
              <label
                htmlFor="cand-reject-reason"
                className="block text-xs font-semibold text-slate-200"
              >
                Rejection reason (optional)
              </label>
              <input
                id="cand-reject-reason"
                type="text"
                maxLength={300}
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                placeholder="e.g. Low quality images, duplicate, non-gaming item..."
                className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#090B10] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setRejectingCandidate(null)}
                className="min-h-[38px] rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = rejectingCandidate;
                  setRejectingCandidate(null);
                  void handleStatusChange(target, 'rejected', rejectionNote);
                }}
                className="min-h-[38px] rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Reject Candidate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
