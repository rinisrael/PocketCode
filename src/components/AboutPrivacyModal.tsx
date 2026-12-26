import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  FolderLock,
  ExternalLink,
  Copy,
  Check,
  Users,
  Database,
  X,
} from 'lucide-react';

interface AboutPrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

const CONFIGURED_PRIVACY_URL = (
  import.meta.env.VITE_PRIVACY_POLICY_URL as string | undefined
)?.trim();

function getPrivacyPolicyUrl(): string {
  if (CONFIGURED_PRIVACY_URL) {
    return CONFIGURED_PRIVACY_URL;
  }
  if (typeof window !== 'undefined' && window.location.href) {
    try {
      return new URL('privacy.html', window.location.href).toString();
    } catch {
      return './privacy.html';
    }
  }
  return './privacy.html';
}

export function AboutPrivacyModal({ open, onClose }: AboutPrivacyModalProps) {
  const [copied, setCopied] = useState(false);
  const privacyPolicyUrl = getPrivacyPolicyUrl();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!open) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(privacyPolicyUrl);
      setCopied(true);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-privacy-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="about-privacy-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate"
              >
                About &amp; Privacy
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                PocketCode · Fast, Private &amp; Ad-Free
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close about and privacy dialog"
            className="p-1.5 -mr-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed overflow-y-auto">
          <p>
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              PocketCode
            </strong>{' '}
            is an offline mobile IDE for web, games, Python &amp; React—built with privacy first. We
            collect zero personal data, analytics, crash reports, or telemetry.
          </p>

          <ul className="space-y-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5">
            <li className="flex items-start gap-2.5">
              <FolderLock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">
                  Your code stays on your device:
                </strong>{' '}
                Files live strictly inside browser storage or the single local folder you explicitly
                grant access to.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">
                  Isolated sandbox execution:
                </strong>{' '}
                Built-in web, shader, canvas, and JavaScript execution runs inside a network-isolated
                sandbox with external requests disabled.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium text-slate-900 dark:text-slate-100">
                  SHA-256 verified runtime packs:
                </strong>{' '}
                Downloadable packs only allow <code className="font-mono">.wasm</code>,{' '}
                <code className="font-mono">.js</code>, and <code className="font-mono">.json</code>{' '}
                assets with SHA-256 integrity checks—never native binaries.
              </span>
            </li>
          </ul>

          {/* Store Declarations */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900/60">
            <div className="p-3 flex items-start gap-2.5">
              <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  Data Safety Declaration
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Does not collect user data. Does not share user data with third parties.
                </p>
              </div>
            </div>
            <div className="p-3 flex items-start gap-2.5">
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  Target Audience
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Ages 13+ (13–15, 16–17, and 18+). General developer tool not directed to children
                  under 13.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Hosted Privacy Policy
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
                <a
                  href={privacyPolicyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <span>View Policy</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            <div className="px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate select-all">
              {privacyPolicyUrl}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
