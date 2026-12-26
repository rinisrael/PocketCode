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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border-t sm:border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#161B22] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        <div className="px-4 py-3 border-b border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#A371F7]/20 text-[#7C3AED] dark:text-[#D2A8FF] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="pro-unlock-title"
                className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
              >
                PocketCode Pro Required
              </h2>
              <p className="font-mono text-xs text-[#656D76] dark:text-[#8B949E] truncate">
                {languageLabel} ({languageExt}) &bull; One-time unlock
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro unlock dialog"
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs text-[#656D76] dark:text-[#8B949E] leading-relaxed">
          <p className="text-[#1F2328] dark:text-[#F0F6FC]">
            Unlock <strong className="font-semibold">{languageLabel}</strong> and every Pro language
            with a single one-time lifetime unlock—no subscriptions and 100% offline.
          </p>

          <ul className="space-y-2.5 rounded-xl border border-[#A371F7]/35 bg-[#A371F7]/8 p-3.5">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#A371F7] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                  Bundled Offline Pro Engines:
                </strong>{' '}
                React JSX (.jsx), React TSX (.tsx), and TypeScript (.ts) run instantly with zero downloads.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#A371F7] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                  Pro WASM Packs:
                </strong>{' '}
                Lua 5.4 (.lua), Perl 5 (.pl), and GNU AWK (.awk) SHA-256 verified offline packs.
              </span>
            </li>
          </ul>
        </div>

        <div className="px-4 py-3 border-t border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117]/60 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] transition-colors cursor-pointer"
          >
            Not Now
          </button>
          <button
            type="button"
            onClick={onUnlockPreview}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#A371F7] hover:bg-[#935AF5] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Unlock Pro</span>
          </button>
        </div>
      </div>
    </div>
  );
}
