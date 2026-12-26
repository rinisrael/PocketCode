import { useEffect } from 'react';
import { Download, ShieldCheck, X, SlidersHorizontal, Loader2, Lock, CheckCircle2 } from 'lucide-react';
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
  onCancelDownload?: () => void;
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
  onCancelDownload,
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

  const isPro = pack.tier === 'pro';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="runtime-download-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !downloading) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border-t sm:border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#161B22] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2F81F7]/15 text-[#0969DA] dark:text-[#58A6FF] flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="runtime-download-title"
                className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
              >
                Download {pack.name} Runtime
              </h2>
              <p className="font-mono text-xs text-[#656D76] dark:text-[#8B949E] truncate">
                {pack.extension} &bull; {pack.version}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={downloading}
            aria-label="Close download dialog"
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 text-xs text-[#656D76] dark:text-[#8B949E]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D0D7DE] dark:border-[#30363D]">
            <div className="flex items-center gap-2">
              <span>Pack Tier:</span>
              {isPro ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#A371F7]/15 text-[#7C3AED] dark:text-[#D2A8FF] border border-[#A371F7]/35">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Pro Pack</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#3FB950]/15 text-[#1A7F37] dark:text-[#3FB950] border border-[#3FB950]/35">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>Free Pack</span>
                </span>
              )}
            </div>
            <span className="font-mono font-bold text-[#1F2328] dark:text-[#F0F6FC] tabular-nums">
              ~{formatBytes(pack.displaySizeBytes)}
            </span>
          </div>

          <p className="leading-relaxed text-[#1F2328] dark:text-[#F0F6FC]">
            {pack.description}. Download once and run offline forever.
          </p>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[11px]">
            <ShieldCheck className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 leading-relaxed">
              <span>Verifies SHA-256 and extracts only </span>
              <code className="font-mono text-[#1F2328] dark:text-[#F0F6FC]">.wasm</code>
              <span>, </span>
              <code className="font-mono text-[#1F2328] dark:text-[#F0F6FC]">.js</code>
              <span>, and </span>
              <code className="font-mono text-[#1F2328] dark:text-[#F0F6FC]">.json</code>
              <span> into offline storage from </span>
              <span className="font-mono break-all text-[#1F2328] dark:text-[#F0F6FC]">
                {manifestUrl}
              </span>
              .
            </div>
          </div>

          {/* Progress Bar */}
          {downloading && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#1F2328] dark:text-[#F0F6FC] truncate">{stageLabel}</span>
                <span className="font-mono font-bold text-[#2F81F7] tabular-nums shrink-0">
                  {progress}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#D0D7DE] dark:bg-[#21262D] overflow-hidden">
                <div
                  className="h-full bg-[#2F81F7] transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-[#F85149]/50 bg-[#F85149]/10 text-[#CF222E] dark:text-[#FFDCD7]"
            >
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer (44px buttons spaced gap-2) */}
        <div className="px-4 py-3 border-t border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117]/60 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloading && onCancelDownload ? onCancelDownload : onClose}
              className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onStartDownload}
              disabled={downloading}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#238636] hover:bg-[#2EA043] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              {downloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Installing...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download &amp; Run</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenManager}
            disabled={downloading}
            className="w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Open Runtimes Manager</span>
          </button>
        </div>
      </div>
    </div>
  );
}
