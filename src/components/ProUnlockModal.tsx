import { useEffect } from 'react';
import { Lock, Sparkles, X, CheckCircle2 } from 'lucide-react';

interface ProUnlockModalProps {
  open: boolean;
  languageLabel: string;
  languageExt: string;
  onUnlockPreview: () => void;
  onClose: () => void;
}

export function ProUnlockModal({
  open,
  languageLabel,
  languageExt,
  onUnlockPreview,
  onClose,
}: ProUnlockModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-unlock-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="pro-unlock-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate"
              >
                PocketCode Pro Required
              </h2>
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {languageLabel} ({languageExt}) · One-time lifetime unlock
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro unlock dialog"
            className="p-1.5 -mr-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            Unlock <strong className="font-semibold text-slate-900 dark:text-slate-100">{languageLabel}</strong>{' '}
            and every Pro language with a single one-time lifetime unlock—no subscriptions and zero ads.
          </p>

          <ul className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">
                  Built-In Pro Languages (Instant):
                </strong>{' '}
                React JSX (.jsx), React TSX (.tsx), and TypeScript (.ts) bundled directly—no download needed.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">
                  Pro On-Demand Packs:
                </strong>{' '}
                Lua (.lua), Perl (.pl), and GNU AWK (.awk) offline runtime packs.
              </span>
            </li>
          </ul>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Not Now
          </button>
          <button
            type="button"
            onClick={onUnlockPreview}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Unlock Pro Lifetime</span>
          </button>
        </div>
      </div>
    </div>
  );
}
