import { useEffect, useState } from 'react';
import {
  X,
  Download,
  Trash2,
  CheckCircle2,
  RefreshCw,
  HardDrive,
  Loader2,
  Zap,
  Sparkles,
  Lock,
  RotateCcw,
  ShieldCheck,
  AlertCircle,
  Wifi,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  DEFAULT_MANIFEST_URL,
  formatBytes,
  formatMegabytes,
  validateManifestUrl,
  type InstalledRuntimeRecord,
  type RuntimeDownloadProgress,
  type RuntimePackSpec,
  type RuntimeVerificationSummary,
} from '../utils/runtimeManager';
import type { LanguageId } from '../shared/types';

interface RuntimesManagerModalProps {
  open: boolean;
  packs: RuntimePackSpec[];
  installedMap: Record<string, InstalledRuntimeRecord>;
  proAccess: boolean;
  manifestUrl: string;
  manifestLoading: boolean;
  manifestError: string | null;
  activeDownloads: Record<string, RuntimeDownloadProgress>;
  verifyingAll: boolean;
  verifyingPackId: LanguageId | null;
  verificationSummary: RuntimeVerificationSummary | null;
  onVerifyAll: () => void;
  onSaveManifestUrl: (nextUrl: string) => void;
  onRefreshManifest: () => void;
  onDownloadPack: (pack: RuntimePackSpec) => void;
  onCancelDownload: (languageId: LanguageId) => void;
  onDeletePack: (languageId: LanguageId) => void;
  onRequestProUnlock: (languageId: LanguageId) => void;
  onClose: () => void;
}

const BUILTIN_INSTANT_ITEMS = [
  { ext: '.html', label: 'HTML5', detail: 'Live web document preview' },
  { ext: '.css', label: 'CSS3', detail: 'Live stylesheet studio' },
  { ext: '.svg', label: 'SVG', detail: 'Scalable vector viewer' },
  { ext: '.js', label: 'JavaScript', detail: 'Sandboxed JS console' },
  { ext: '.game.js', label: 'Canvas 2D Game', detail: '60fps HTML5 game loop' },
  { ext: '.glsl', label: 'GLSL Shader', detail: 'WebGL2 fragment shaders' },
] as const;

const BUNDLED_PRO_ITEMS: { id: LanguageId; ext: string; label: string; detail: string }[] = [
  { id: 'jsx', ext: '.jsx', label: 'React JSX', detail: 'Offline React 19 + Babel' },
  { id: 'react', ext: '.tsx', label: 'React TSX', detail: 'Typed React + TSX compiler' },
  { id: 'typescript', ext: '.ts', label: 'TypeScript', detail: 'Instant offline TS runner' },
];

export function RuntimesManagerModal({
  open,
  packs,
  installedMap,
  proAccess,
  manifestUrl,
  manifestLoading,
  manifestError,
  activeDownloads,
  verifyingAll,
  verifyingPackId,
  verificationSummary,
  onVerifyAll,
  onSaveManifestUrl,
  onRefreshManifest,
  onDownloadPack,
  onCancelDownload,
  onDeletePack,
  onRequestProUnlock,
  onClose,
}: RuntimesManagerModalProps) {
  const [urlDraft, setUrlDraft] = useState(manifestUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [manifestPanelOpen, setManifestPanelOpen] = useState(false);
  const [pendingDeletePack, setPendingDeletePack] = useState<RuntimePackSpec | null>(null);

  useEffect(() => {
    setUrlDraft(manifestUrl);
    setUrlError(null);
  }, [manifestUrl, open]);

  useEffect(() => {
    if (!open) {
      setPendingDeletePack(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingDeletePack) {
          setPendingDeletePack(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, pendingDeletePack, onClose]);

  if (!open) return null;

  const installedList = Object.values(installedMap);
  const totalUsedBytes = installedList.reduce(
    (sum, item) => sum + (item.storedBytes || item.displaySizeBytes || 0),
    0,
  );
  const hasVerificationFailure = Boolean(
    verificationSummary && verificationSummary.failedIds.length > 0,
  );

  // Sort on-demand packs cleanly: Free packs first (Python, SQLite), then Pro packs (Lua, Perl, AWK)
  const orderedWasmPacks = [...packs].sort((a, b) => {
    if (a.tier !== b.tier) return a.tier === 'free' ? -1 : 1;
    return 0;
  });

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateManifestUrl(urlDraft);
    if (!check.valid) {
      setUrlError(check.error || 'Invalid manifest URL.');
      return;
    }
    setUrlError(null);
    onSaveManifestUrl(check.normalized);
  };

  const renderWasmPackCard = (pack: RuntimePackSpec) => {
    const installed = installedMap[pack.id];
    const downloadProgress = activeDownloads[pack.id];
    const isPro = pack.tier === 'pro';
    const isVerifying =
      downloadProgress?.phase === 'verifying' || verifyingPackId === pack.id;
    const isDownloading = downloadProgress?.phase === 'downloading';
    const packVerifyResult = verificationSummary?.results[pack.id];
    const packFailedVerify = Boolean(packVerifyResult && !packVerifyResult.ok);

    return (
      <article
        key={pack.id}
        className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] p-4 flex flex-col gap-3 transition-colors duration-150"
      >
        {/* Top Row: Identity, Extension, Tier, and Pack Size */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center flex-wrap gap-2">
              <h4 className="font-display text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                {pack.name}
              </h4>
              <span className="font-mono text-xs text-[#656D76] dark:text-[#8B949E]">
                {pack.extension}
              </span>
              {isPro ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#A371F7]/15 text-[#7c3aed] dark:text-[#A371F7] border border-[#A371F7]/35">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Pro</span>
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#3FB950]/12 text-[#1a7f37] dark:text-[#3FB950] border border-[#3FB950]/35">
                  Free
                </span>
              )}
            </div>
            <p className="text-xs text-[#656D76] dark:text-[#8B949E] leading-relaxed">
              {pack.description}
            </p>
          </div>

          <span className="font-mono text-xs font-medium text-[#656D76] dark:text-[#8B949E] tabular-nums whitespace-nowrap shrink-0 pt-0.5">
            {installed
              ? formatBytes(installed.storedBytes || installed.displaySizeBytes)
              : `~${formatBytes(pack.displaySizeBytes)}`}
          </span>
        </div>

        {/* Bottom Row: 4 Explicit Pack States */}
        {isVerifying ? (
          /* STATE 3: Verifying SHA-256 */
          <div className="flex items-center justify-between gap-3 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D29922]/40 bg-[#D29922]/10 text-[#9a6700] dark:text-[#D29922]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span className="text-xs font-semibold truncate">Verifying SHA-256...</span>
            </div>
            <span className="font-mono text-xs tabular-nums shrink-0">100%</span>
          </div>
        ) : isDownloading && downloadProgress ? (
          /* STATE 2: Downloading (0-100% bar, MB counter, 44px Cancel button) */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#656D76] dark:text-[#8B949E] font-mono tabular-nums truncate">
                {formatMegabytes(downloadProgress.downloadedBytes)} /{' '}
                {formatMegabytes(downloadProgress.totalBytes || pack.displaySizeBytes)}
              </span>
              <span className="font-mono font-semibold text-[#2F81F7] tabular-nums shrink-0">
                {downloadProgress.percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={downloadProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Downloading ${pack.name}`}
              className="h-2 w-full rounded-full bg-[#D0D7DE] dark:bg-[#21262D] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[#2F81F7] transition-[width] duration-150 ease-out"
                style={{ width: `${Math.min(100, Math.max(4, downloadProgress.percent))}%` }}
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onCancelDownload(pack.id)}
                className="min-h-[44px] min-w-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#F6F8FA] dark:hover:bg-[#30363D] text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] inline-flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer"
              >
                <X className="w-4 h-4 shrink-0" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        ) : installed ? (
          /* STATE 4: Installed (Verified Offline green pill + 44x44 Delete button with confirm) */
          <div className="flex items-center justify-between gap-2 pt-1">
            {packFailedVerify ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F85149]/15 text-[#cf222e] dark:text-[#F85149] border border-[#F85149]/40 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {packVerifyResult?.reason || 'SHA-256 Check Failed'}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#3FB950]/15 text-[#1a7f37] dark:text-[#3FB950] border border-[#3FB950]/35">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Verified Offline</span>
              </span>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {packFailedVerify && (
                <button
                  type="button"
                  onClick={() => onDownloadPack(pack)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#2F81F7] hover:bg-[#388BFD] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Reinstall</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPendingDeletePack(pack)}
                aria-label={`Delete ${pack.name} runtime pack`}
                className="min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#656D76] dark:text-[#8B949E] hover:text-[#F85149] dark:hover:text-[#F85149] hover:border-[#F85149]/50 hover:bg-[#F85149]/10 inline-flex items-center justify-center transition-colors duration-150 active:scale-95 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          /* STATE 1: Not Installed (Estimated size + Wi-Fi hint + 44px Download or Unlock Pro CTA) */
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap sm:flex-nowrap">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#656D76] dark:text-[#8B949E]">
              <Wifi className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">{formatBytes(pack.displaySizeBytes)}</span>
              <span>· Download once</span>
            </span>

            {isPro && !proAccess ? (
              <button
                type="button"
                onClick={() => onRequestProUnlock(pack.id)}
                className="w-full sm:w-auto min-h-[44px] min-w-[44px] px-4 rounded-xl border border-[#A371F7]/45 bg-[#A371F7]/15 hover:bg-[#A371F7]/25 text-[#7c3aed] dark:text-[#A371F7] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer shrink-0"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>Unlock Pro</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDownloadPack(pack)}
                className="w-full sm:w-auto min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#238636] hover:bg-[#2EA043] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Download</span>
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="runtimes-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px] overflow-x-hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !pendingDeletePack) {
          onClose();
        }
      }}
    >
      <div className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-2xl border-0 sm:border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#F0F6FC] shadow-2xl flex flex-col overflow-hidden overflow-x-hidden">
        {/* Top Modal Bar (Android safe-area top inset) */}
        <header className="pt-[env(safe-area-inset-top)] bg-[#F6F8FA] dark:bg-[#161B22] border-b border-[#D0D7DE] dark:border-[#30363D] shrink-0">
          <div className="h-14 px-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="runtimes-manager-title"
                className="font-display text-base font-semibold text-[#1F2328] dark:text-[#F0F6FC] truncate"
              >
                Runtimes Manager
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close runtimes manager"
              className="min-h-[44px] min-w-[44px] w-11 h-11 -mr-1.5 rounded-xl text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#D0D7DE]/40 dark:hover:bg-[#21262D] inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Content with Sticky Storage Summary Header & Android Safe-Area Bottom Padding */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {/* 1. Sticky Storage Summary Header */}
          <div className="sticky top-0 z-20 px-4 py-3 bg-[#FFFFFF]/95 dark:bg-[#0D1117]/95 backdrop-blur-md border-b border-[#D0D7DE] dark:border-[#30363D]">
            <div className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <HardDrive className="w-4 h-4 text-[#2F81F7] shrink-0" />
                  <span className="font-mono text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC] tabular-nums">
                    {formatBytes(totalUsedBytes)} used on device
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {verifyingAll ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#9a6700] dark:text-[#D29922]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Verifying SHA-256...</span>
                    </span>
                  ) : hasVerificationFailure ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#cf222e] dark:text-[#F85149]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {verificationSummary?.failedIds.length} pack mismatch detected
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#1a7f37] dark:text-[#3FB950]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Offline Ready</span>
                    </span>
                  )}
                  <span className="text-[#656D76] dark:text-[#8B949E]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#656D76] dark:text-[#8B949E] font-mono tabular-nums">
                    {installedList.length} of {packs.length || 5} WASM packs
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onVerifyAll}
                disabled={verifyingAll}
                className="w-full sm:w-auto min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#2F81F7] hover:bg-[#388BFD] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {verifyingAll ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Verify All SHA-256</span>
                  </>
                )}
              </button>
            </div>

            {verificationSummary && !verifyingAll && (
              <div
                className={`mt-2.5 px-3 py-2 rounded-lg text-xs flex items-center gap-2 ${
                  hasVerificationFailure
                    ? 'bg-[#F85149]/12 text-[#cf222e] dark:text-[#F85149] border border-[#F85149]/35'
                    : 'bg-[#3FB950]/12 text-[#1a7f37] dark:text-[#3FB950] border border-[#3FB950]/35'
                }`}
              >
                {hasVerificationFailure ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                )}
                <span className="min-w-0">
                  {verificationSummary.checkedCount === 0
                    ? 'No downloaded WASM packs yet — all 9 built-in engines are verified and ready offline.'
                    : hasVerificationFailure
                      ? `Verified ${verificationSummary.passedCount}/${verificationSummary.checkedCount} packs. Reinstall failed packs below.`
                      : `All ${verificationSummary.passedCount} installed WASM ${
                          verificationSummary.passedCount === 1 ? 'pack' : 'packs'
                        } passed Web Crypto SHA-256 verification.`}
                </span>
              </div>
            )}
          </div>

          <div className="p-4 space-y-6">
            {/* 2A. Built-In Instant (6) */}
            <section aria-labelledby="section-builtin-instant" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Zap className="w-4 h-4 text-[#3FB950] shrink-0" />
                  <h3
                    id="section-builtin-instant"
                    className="font-display text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC] truncate"
                  >
                    Built-In Instant ({BUILTIN_INSTANT_ITEMS.length})
                  </h3>
                </div>
                <span className="text-xs text-[#656D76] dark:text-[#8B949E] shrink-0">
                  No download needed
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BUILTIN_INSTANT_ITEMS.map((item) => (
                  <div
                    key={item.ext}
                    className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] truncate">
                          {item.label}
                        </span>
                        <span className="font-mono text-xs text-[#656D76] dark:text-[#8B949E] shrink-0">
                          {item.ext}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] truncate mt-0.5">
                        {item.detail}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold font-mono tabular-nums bg-[#3FB950]/14 text-[#1a7f37] dark:text-[#3FB950] border border-[#3FB950]/35 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Ready • 0 KB</span>
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* 2B. Bundled Offline Pro (3) */}
            <section aria-labelledby="section-bundled-pro" className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#A371F7] shrink-0" />
                  <h3
                    id="section-bundled-pro"
                    className="font-display text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC] truncate"
                  >
                    Bundled Offline Pro ({BUNDLED_PRO_ITEMS.length})
                  </h3>
                </div>
                <span className="text-xs text-[#656D76] dark:text-[#8B949E]">
                  {proAccess ? 'Pre-bundled in app' : 'Requires Pro unlock'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {BUNDLED_PRO_ITEMS.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#A371F7]/35 bg-[#F6F8FA] dark:bg-[#161B22] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] truncate">
                          {item.label}
                        </span>
                        <span className="font-mono text-xs text-[#7c3aed] dark:text-[#A371F7] shrink-0">
                          {item.ext}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] mt-0.5 truncate">
                        {item.detail}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#A371F7]/15 text-[#7c3aed] dark:text-[#A371F7] border border-[#A371F7]/35 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Bundled • Ready</span>
                      </span>

                      {!proAccess && (
                        <button
                          type="button"
                          onClick={() => onRequestProUnlock(item.id)}
                          aria-label={`Unlock ${item.label}`}
                          className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#A371F7]/40 bg-[#A371F7]/12 hover:bg-[#A371F7]/20 text-[#7c3aed] dark:text-[#A371F7] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 2C. On-Demand WebAssembly Packs (5) */}
            <section aria-labelledby="section-wasm-packs" className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3
                  id="section-wasm-packs"
                  className="font-display text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC]"
                >
                  On-Demand WebAssembly Packs ({orderedWasmPacks.length || 5})
                </h3>
                <span className="text-xs text-[#656D76] dark:text-[#8B949E]">
                  Download once, run offline forever
                </span>
              </div>

              {manifestError && (
                <div className="rounded-xl border border-[#F85149]/40 bg-[#F85149]/10 px-3.5 py-2.5 text-xs text-[#cf222e] dark:text-[#F85149] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="min-w-0">{manifestError}</span>
                </div>
              )}

              {manifestLoading && orderedWasmPacks.length === 0 ? (
                <div className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] p-6 flex items-center justify-center gap-2 text-xs text-[#656D76] dark:text-[#8B949E]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2F81F7]" />
                  <span>Loading runtime manifest...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {orderedWasmPacks.map(renderWasmPackCard)}
                </div>
              )}
            </section>

            {/* Advanced: Configurable Manifest JSON URL (Collapsible to keep screen scannable on phones) */}
            <section className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] overflow-hidden">
              <button
                type="button"
                onClick={() => setManifestPanelOpen((v) => !v)}
                aria-expanded={manifestPanelOpen}
                className="w-full min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 text-left text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#D0D7DE]/25 dark:hover:bg-[#21262D] transition-colors cursor-pointer"
              >
                <span className="truncate">Runtime Manifest Source (HTTPS)</span>
                {manifestPanelOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#656D76] dark:text-[#8B949E] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#656D76] dark:text-[#8B949E] shrink-0" />
                )}
              </button>

              {manifestPanelOpen && (
                <form
                  onSubmit={handleSubmitUrl}
                  className="px-4 pb-4 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D] space-y-3"
                >
                  <label
                    htmlFor="manifest-url-input"
                    className="block text-xs text-[#656D76] dark:text-[#8B949E]"
                  >
                    Manifest JSON URL (only SHA-256 verified <code className="font-mono">.wasm</code>,{' '}
                    <code className="font-mono">.js</code>, <code className="font-mono">.json</code>, and{' '}
                    <code className="font-mono">python_stdlib.zip</code> entries are accepted)
                  </label>
                  <input
                    id="manifest-url-input"
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder={DEFAULT_MANIFEST_URL}
                    className="w-full min-h-[44px] px-3.5 py-2 text-base font-mono rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#F0F6FC] focus:outline-none focus:border-[#2F81F7]"
                  />
                  {urlError && (
                    <p className="text-xs text-[#cf222e] dark:text-[#F85149]">{urlError}</p>
                  )}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-[#2F81F7] hover:bg-[#388BFD] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Save URL
                    </button>
                    <button
                      type="button"
                      onClick={onRefreshManifest}
                      disabled={manifestLoading}
                      className="min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#F6F8FA] dark:hover:bg-[#30363D] text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className={`w-4 h-4 ${manifestLoading ? 'animate-spin' : ''}`} />
                      <span>Reload</span>
                    </button>
                    {manifestUrl !== DEFAULT_MANIFEST_URL && (
                      <button
                        type="button"
                        onClick={() => {
                          setUrlDraft(DEFAULT_MANIFEST_URL);
                          onSaveManifestUrl(DEFAULT_MANIFEST_URL);
                        }}
                        aria-label="Reset manifest URL to default"
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </form>
              )}
            </section>
          </div>
        </div>

        {/* Delete Pack Confirmation Dialog */}
        {pendingDeletePack && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-pack-title"
            aria-describedby="delete-pack-desc"
            className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setPendingDeletePack(null);
            }}
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] p-5 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F85149]/15 text-[#F85149] flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h3
                    id="delete-pack-title"
                    className="font-display text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC]"
                  >
                    Delete {pendingDeletePack.name} Pack?
                  </h3>
                  <p
                    id="delete-pack-desc"
                    className="text-xs text-[#656D76] dark:text-[#8B949E] leading-relaxed"
                  >
                    Removes the offline {pendingDeletePack.extension} runtime from this device and
                    frees{' '}
                    <span className="font-mono font-semibold text-[#1F2328] dark:text-[#F0F6FC] tabular-nums">
                      {formatBytes(
                        installedMap[pendingDeletePack.id]?.storedBytes ||
                          pendingDeletePack.displaySizeBytes,
                      )}
                    </span>
                    . Your code files stay untouched and you can re-download anytime.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingDeletePack(null)}
                  className="min-h-[44px] min-w-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] hover:bg-[#D0D7DE]/40 dark:hover:bg-[#30363D] text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = pendingDeletePack.id;
                    setPendingDeletePack(null);
                    onDeletePack(targetId);
                  }}
                  className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#F85149] hover:bg-[#da3633] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Delete Pack
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
