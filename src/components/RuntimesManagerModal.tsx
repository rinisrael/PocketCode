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
} from 'lucide-react';
import {
  DEFAULT_MANIFEST_URL,
  formatBytes,
  validateManifestUrl,
  type InstalledRuntimeRecord,
  type RuntimePackSpec,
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
  activeDownloads: Record<string, { progress: number; stage: string }>;
  onSaveManifestUrl: (nextUrl: string) => void;
  onRefreshManifest: () => void;
  onDownloadPack: (pack: RuntimePackSpec) => void;
  onDeletePack: (languageId: LanguageId) => void;
  onRequestProUnlock: (languageId: LanguageId) => void;
  onClose: () => void;
}

const BUILTIN_SUMMARY = [
  { ext: '.html', label: 'HTML' },
  { ext: '.css', label: 'CSS' },
  { ext: '.svg', label: 'SVG' },
  { ext: '.js', label: 'JavaScript' },
  { ext: '.game.js', label: 'Canvas 2D' },
  { ext: '.glsl', label: 'GLSL Shader' },
];

const BUILTIN_PRO_SUMMARY: { id: LanguageId; ext: string; label: string }[] = [
  { id: 'jsx', ext: '.jsx', label: 'React JSX' },
  { id: 'react', ext: '.tsx', label: 'React TSX' },
  { id: 'typescript', ext: '.ts', label: 'TypeScript' },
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
  onSaveManifestUrl,
  onRefreshManifest,
  onDownloadPack,
  onDeletePack,
  onRequestProUnlock,
  onClose,
}: RuntimesManagerModalProps) {
  const [urlDraft, setUrlDraft] = useState(manifestUrl);
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    setUrlDraft(manifestUrl);
    setUrlError(null);
  }, [manifestUrl, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const freePacks = packs.filter((p) => p.tier === 'free');
  const proPacks = packs.filter((p) => p.tier === 'pro');

  const installedList = Object.values(installedMap);
  const totalUsedBytes = installedList.reduce(
    (sum, item) => sum + (item.displaySizeBytes || item.storedBytes),
    0,
  );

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

  const renderPackRow = (pack: RuntimePackSpec) => {
    const installed = installedMap[pack.id];
    const downloading = activeDownloads[pack.id];
    const isPro = pack.tier === 'pro';

    return (
      <div
        key={pack.id}
        className="p-3.5 flex flex-col gap-2.5 bg-white dark:bg-slate-900/50"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {pack.name}
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {pack.extension}
              </span>
              {isPro && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
                  Pro
                </span>
              )}
              {installed && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Installed
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {pack.description}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {formatBytes(pack.displaySizeBytes)}
            </span>

            {downloading ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="font-mono tabular-nums">{downloading.progress}%</span>
              </span>
            ) : installed ? (
              <button
                type="button"
                onClick={() => onDeletePack(pack.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : isPro && !proAccess ? (
              <button
                type="button"
                onClick={() => onRequestProUnlock(pack.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-blue-200 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Unlock Pro</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDownloadPack(pack)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            )}
          </div>
        </div>

        {downloading && (
          <div className="space-y-1">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {downloading.stage}
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, downloading.progress))}%` }}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="runtimes-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[92dvh] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="runtimes-manager-title"
              className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate"
            >
              Runtimes Manager
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5" />
                {installedList.length} of {packs.length} packs installed
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatBytes(totalUsedBytes)} stored</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close runtimes manager"
            className="inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {/* Configurable Manifest URL */}
          <form onSubmit={handleSubmitUrl} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="manifest-url-input"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-display"
              >
                Manifest JSON URL
              </label>
              <button
                type="button"
                onClick={onRefreshManifest}
                disabled={manifestLoading}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className={`w-3 h-3 ${manifestLoading ? 'animate-spin' : ''}`} />
                <span>Reload Manifest</span>
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <input
                id="manifest-url-input"
                type="text"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder={DEFAULT_MANIFEST_URL}
                className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer shrink-0"
              >
                Save URL
              </button>
              {manifestUrl !== DEFAULT_MANIFEST_URL && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlDraft(DEFAULT_MANIFEST_URL);
                    onSaveManifestUrl(DEFAULT_MANIFEST_URL);
                  }}
                  title="Reset to default manifest"
                  aria-label="Reset to default manifest"
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Zipped packs are verified with Web Crypto SHA-256 and extracted to offline IndexedDB storage. Only{' '}
              <code className="font-mono">.wasm</code>, <code className="font-mono">.js</code>,{' '}
              <code className="font-mono">.json</code>, and <code className="font-mono">python_stdlib.zip</code>{' '}
              entries are allowed—native binaries and path traversal entries are always rejected.
            </p>
            {(urlError || manifestError) && (
              <p className="text-[11px] text-red-600 dark:text-red-400">
                {urlError || manifestError}
              </p>
            )}
          </form>

          {/* Built-In Instant Section */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-display">
                Built-In Instant (No Download Needed)
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BUILTIN_SUMMARY.map((item) => (
                <div
                  key={item.ext}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                    {item.ext}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Built-In Pro Languages Section (Bundled Instant) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-display">
                  Built-In Pro Languages ({BUILTIN_PRO_SUMMARY.length})
                </h3>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
                  Pro · Bundled
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {proAccess ? 'Instant · No download needed' : 'Requires Pro lifetime unlock'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {BUILTIN_PRO_SUMMARY.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-lg border border-blue-200/80 dark:border-blue-900/60 bg-white dark:bg-slate-900/50 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.label}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-600 dark:text-blue-400 shrink-0">
                    <span>{item.ext}</span>
                    {!proAccess && <Lock className="w-3 h-3" />}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Free On-Demand Packs Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-display">
                Free On-Demand Packs ({freePacks.length})
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Download once, run offline forever
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
              {freePacks.map(renderPackRow)}
            </div>
          </div>

          {/* Pro On-Demand Packs Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-display">
                  Pro On-Demand Packs ({proPacks.length})
                </h3>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
                  Pro
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Lightweight WebAssembly &amp; JS packs
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
              {proPacks.map(renderPackRow)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
