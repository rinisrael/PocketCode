import { useEffect } from 'react';
import { FolderLock, FolderOpen, ShieldCheck, X, AlertCircle } from 'lucide-react';

interface FolderPermissionModalProps {
  open: boolean;
  mode: 'connect' | 'reconnect';
  rememberedFolderName?: string | null;
  supported: boolean;
  inIframe: boolean;
  errorMessage: string | null;
  busy: boolean;
  onConfirm: () => void;
  onChooseDifferent?: () => void;
  onForget?: () => void;
  onClose: () => void;
}

export function FolderPermissionModal({
  open,
  mode,
  rememberedFolderName,
  supported,
  inIframe,
  errorMessage,
  busy,
  onConfirm,
  onChooseDifferent,
  onForget,
  onClose,
}: FolderPermissionModalProps) {
  useEffect(() => {
    if (!open || busy) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const blockedReason = !supported
    ? 'Local folder sync requires Chrome or Edge on desktop (or the installed Chrome Web App). Your files will continue saving safely in browser storage here.'
    : inIframe
      ? 'Chrome blocks folder access inside embedded preview frames. Open the published Aki’s CodeBench URL in a regular Chrome tab or install it as a Chrome Web App to grant folder access.'
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-perm-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FolderLock className="w-4 h-4" />
            </div>
            <h2
              id="folder-perm-title"
              className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate"
            >
              {mode === 'reconnect'
                ? 'Confirm Folder Permission'
                : 'Allow Local Folder Access'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close permission dialog"
            className="p-1.5 -mr-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {mode === 'reconnect' && rememberedFolderName ? (
            <p>
              Aki&apos;s CodeBench remembers your trusted folder{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {rememberedFolderName}
              </span>
              . Chrome requires you to confirm read and write access before files can be loaded or auto-saved.
            </p>
          ) : (
            <p>
              Before selecting a folder on your computer, please review the permissions Chrome will request for{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Aki&apos;s CodeBench
              </span>
              :
            </p>
          )}

          <ul className="space-y-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5">
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">Read &amp; run files:</strong>{' '}
                Load supported code files from the single folder you pick so you can edit and run them.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">Auto-save to disk:</strong>{' '}
                Automatically save your edits, new files, renames, and deletions directly inside that folder.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">Scoped to one folder:</strong>{' '}
                Access is strictly limited to the folder you approve—never anywhere else on your device.
              </span>
            </li>
          </ul>

          {blockedReason && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{blockedReason}</span>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {mode === 'reconnect' && onForget && (
              <button
                type="button"
                onClick={onForget}
                disabled={busy}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer disabled:opacity-40"
              >
                Forget Folder
              </button>
            )}
            {mode === 'reconnect' && onChooseDifferent && (
              <button
                type="button"
                onClick={onChooseDifferent}
                disabled={busy || !supported}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                Pick Different
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy || !supported}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>
                {busy
                  ? 'Requesting...'
                  : mode === 'reconnect'
                    ? 'Grant Permission'
                    : 'Allow & Choose Folder'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
