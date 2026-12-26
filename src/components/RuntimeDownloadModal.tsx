import { useEffect } from 'react';
import { Download, AlertTriangle, ShieldCheck, X, SlidersHorizontal, Loader2 } from 'lucide-react';
import { formatBytes, type RuntimePackSpec } from '../utils/runtimeManager';

interface RuntimeDownloadModalProps {
  open: boolean;
  pack: RuntimePackSpec | null;
  manifestUrl: string;
  downloading: boolean;
  progress: number;
  stageLabel: string;
  errorMessage: string | null;
  onStartDownload: () => void;
  onOpenManager: () => void;
  onClose: () => void;
}

export function RuntimeDownloadModal({
  open,
  pack,
  manifestUrl,
  downloading,
  progress,
  stageLabel,
  errorMessage,
  onStartDownload,
  onOpenManager,
  onClose,
}: RuntimeDownloadModalProps) {
  useEffect(() => {
    if (!open || downloading) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, downloading, onClose]);

  if (!open || !pack) return null;

  const isExperimental = pack.tier === 'experimental';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="runtime-download-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !downloading) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="runtime-download-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate"
              >
                Download {pack.name} Runtime
              </h2>
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {pack.extension} · {pack.version}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={downloading}
            aria-label="Close download dialog"
            className="p-1.5 -mr-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400">Pack Tier:</span>
              {isExperimental ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                  Experimental
                </span>
              ) : (
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Standard Pack
                </span>
              )}
            </div>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatBytes(pack.displaySizeBytes)}
            </span>
          </div>

          <p className="leading-relaxed">{pack.description}. Download once and run offline anytime.</p>

          {isExperimental && pack.ramWarning && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{pack.ramWarning}</span>
            </div>
          )}

          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span>Fetches only </span>
              <code className="font-mono text-slate-700 dark:text-slate-300">.wasm</code>
              <span>, </span>
              <code className="font-mono text-slate-700 dark:text-slate-300">.js</code>
              <span>, and </span>
              <code className="font-mono text-slate-700 dark:text-slate-300">.json</code>
              <span> assets with SHA-256 checksum verification (never native binaries) from </span>
              <span className="font-mono break-all text-slate-700 dark:text-slate-300">
                {manifestUrl}
              </span>
              .
            </div>
          </div>

          {/* Progress Bar */}
          {downloading && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-300 truncate">{stageLabel}</span>
                <span className="font-mono font-medium text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                  {progress}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenManager}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer disabled:opacity-40"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Runtimes Manager</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={downloading}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onStartDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {downloading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Downloading...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Download &amp; Run</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
