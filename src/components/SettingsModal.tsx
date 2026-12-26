import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Lock,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  WifiOff,
  WrapText,
  X,
  ChevronRight,
  EyeOff,
} from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  theme: 'dark' | 'light';
  fontSize: number;
  tabSize: 2 | 4;
  wordWrap: boolean;
  proAccess: boolean;
  installedRuntimeCount: number;
  totalRuntimeCount: number;
  onChangeTheme: (theme: 'dark' | 'light') => void;
  onChangeFontSize: (size: number) => void;
  onChangeTabSize: (size: 2 | 4) => void;
  onToggleWordWrap: () => void;
  onUnlockPro: () => void;
  onRestorePurchase: () => boolean;
  onOpenRuntimesManager: () => void;
  onOpenAboutPrivacy: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  theme,
  fontSize,
  tabSize,
  wordWrap,
  proAccess,
  installedRuntimeCount,
  totalRuntimeCount,
  onChangeTheme,
  onChangeFontSize,
  onChangeTabSize,
  onToggleWordWrap,
  onUnlockPro,
  onRestorePurchase,
  onOpenRuntimesManager,
  onOpenAboutPrivacy,
  onClose,
}: SettingsModalProps) {
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setRestoreMessage(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleRestoreClick = () => {
    const restored = onRestorePurchase();
    setRestoreMessage(
      restored
        ? 'PocketCode Pro purchase verified and active on this device.'
        : 'No previous purchase found on this device. Tap Unlock Pro above for one-time lifetime access.',
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px] overflow-hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-xl flex flex-col bg-[#FFFFFF] dark:bg-[#0D1117] sm:rounded-2xl sm:border sm:border-[#D0D7DE] sm:dark:border-[#30363D] shadow-2xl overflow-hidden overflow-x-hidden">
        {/* Sticky Header with Safe-Area Top Inset */}
        <div className="sticky top-0 z-20 shrink-0 pt-[env(safe-area-inset-top)] bg-[#F6F8FA] dark:bg-[#161B22] border-b border-[#D0D7DE] dark:border-[#30363D] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2F81F7]/15 text-[#0969DA] dark:text-[#58A6FF] flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="settings-modal-title"
                className="font-display text-base font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
              >
                Settings
              </h2>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E] truncate">
                Editor preferences, offline runtimes &amp; privacy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all duration-150 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body with Safe-Area Bottom Padding */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6">
          {/* 1. Editor Preferences Section */}
          <section aria-labelledby="settings-editor-heading" className="space-y-2.5">
            <h3
              id="settings-editor-heading"
              className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] px-0.5"
            >
              Editor Preferences
            </h3>

            <div className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] divide-y divide-[#D0D7DE] dark:divide-[#30363D] overflow-hidden">
              {/* Theme Row */}
              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1F2328] dark:text-[#F0F6FC]">
                    Theme
                  </div>
                  <div className="text-xs text-[#656D76] dark:text-[#8B949E]">
                    Dark-first OLED palette or high-contrast light
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('dark')}
                    aria-pressed={theme === 'dark'}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-[#2F81F7] text-white'
                        : 'bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] border border-[#D0D7DE] dark:border-[#30363D]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('light')}
                    aria-pressed={theme === 'light'}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      theme === 'light'
                        ? 'bg-[#2F81F7] text-white'
                        : 'bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] border border-[#D0D7DE] dark:border-[#30363D]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Light</span>
                  </button>
                </div>
              </div>

              {/* Editor Font Size Stepper (14px - 18px) */}
              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1F2328] dark:text-[#F0F6FC]">
                    Editor Font Size
                  </div>
                  <div className="text-xs text-[#656D76] dark:text-[#8B949E]">
                    Comfortable touch editing (14px – 18px)
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangeFontSize(Math.max(14, fontSize - 1))}
                    disabled={fontSize <= 14}
                    aria-label="Decrease editor font size"
                    className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] active:scale-95 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center font-mono text-sm font-semibold text-[#1F2328] dark:text-[#F0F6FC] tabular-nums">
                    {fontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeFontSize(Math.min(18, fontSize + 1))}
                    disabled={fontSize >= 18}
                    aria-label="Increase editor font size"
                    className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] active:scale-95 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Tab Size (2 or 4 spaces) */}
              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1F2328] dark:text-[#F0F6FC]">
                    Tab Size
                  </div>
                  <div className="text-xs text-[#656D76] dark:text-[#8B949E]">
                    Spaces inserted by TAB key
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {([2, 4] as const).map((spaces) => (
                    <button
                      key={spaces}
                      type="button"
                      onClick={() => onChangeTabSize(spaces)}
                      aria-pressed={tabSize === spaces}
                      className={`min-h-[44px] min-w-[64px] px-3 rounded-xl font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        tabSize === spaces
                          ? 'bg-[#2F81F7] text-white'
                          : 'bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] border border-[#D0D7DE] dark:border-[#30363D]'
                      }`}
                    >
                      {spaces} sp
                    </button>
                  ))}
                </div>
              </div>

              {/* Word Wrap Toggle */}
              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1F2328] dark:text-[#F0F6FC]">
                    Word Wrap
                  </div>
                  <div className="text-xs text-[#656D76] dark:text-[#8B949E]">
                    Wrap long lines inside the mobile editor
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={wordWrap}
                  onClick={onToggleWordWrap}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 shrink-0 transition-colors cursor-pointer ${
                    wordWrap
                      ? 'bg-[#2F81F7] border-[#2F81F7] text-white'
                      : 'bg-[#FFFFFF] dark:bg-[#21262D] border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
                  }`}
                >
                  <WrapText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{wordWrap ? 'On' : 'Off'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* 2. PocketCode Pro Card (#A371F7 violet accent) */}
          <section aria-labelledby="settings-pro-heading" className="space-y-2.5">
            <h3
              id="settings-pro-heading"
              className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] px-0.5"
            >
              PocketCode Pro
            </h3>

            <div className="rounded-xl border border-[#A371F7]/40 bg-[#A371F7]/8 dark:bg-[#A371F7]/10 p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#A371F7]/20 text-[#7C3AED] dark:text-[#D2A8FF] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <h4 className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC]">
                        {proAccess ? 'PocketCode Pro Active' : 'Unlock PocketCode Pro'}
                      </h4>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#A371F7]/20 text-[#7C3AED] dark:text-[#D2A8FF] text-[11px] font-semibold">
                        {proAccess ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>Unlocked</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>One-Time</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 leading-relaxed">
                      Offline React JSX/TSX &amp; TypeScript engines plus Lua 5.4, Perl 5, and GNU AWK WebAssembly packs.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-medium text-[#7C3AED] dark:text-[#D2A8FF]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>No subscriptions &bull; 100% Offline</span>
              </div>

              {!proAccess ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onUnlockPro}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#A371F7] hover:bg-[#935AF5] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Unlock Pro (One-Time)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestoreClick}
                    className="min-h-[44px] px-4 rounded-xl border border-[#A371F7]/40 bg-[#FFFFFF]/70 dark:bg-[#21262D] text-[#7C3AED] dark:text-[#D2A8FF] hover:bg-[#A371F7]/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Restore Purchase</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-[#1A7F37] dark:text-[#3FB950] font-medium inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>All built-in &amp; WASM Pro languages unlocked</span>
                  </span>
                </div>
              )}

              {restoreMessage && (
                <p className="text-xs text-[#1F2328] dark:text-[#F0F6FC] bg-[#FFFFFF]/80 dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] rounded-lg px-3 py-2">
                  {restoreMessage}
                </p>
              )}
            </div>
          </section>

          {/* 3. Privacy & Architecture Summary + Direct Runtimes Manager Link */}
          <section aria-labelledby="settings-privacy-heading" className="space-y-2.5">
            <h3
              id="settings-privacy-heading"
              className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] px-0.5"
            >
              Offline Runtimes &amp; Privacy
            </h3>

            <div className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] p-4 space-y-4">
              <ul className="space-y-2.5 text-xs text-[#656D76] dark:text-[#8B949E]">
                <li className="flex items-start gap-2.5">
                  <EyeOff
                    className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                      Zero Data Collection:
                    </strong>{' '}
                    Your code stays strictly on your device—no accounts, analytics, or ads.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <WifiOff
                    className="w-4 h-4 text-[#0969DA] dark:text-[#58A6FF] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                      Network-Blocked Sandbox Execution:
                    </strong>{' '}
                    Web previews and scripts execute inside isolated sandboxes with external requests blocked.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                      SHA-256 Verified Runtime Packs:
                    </strong>{' '}
                    On-demand WebAssembly packs verify checksums before storing offline—never native binaries.
                  </span>
                </li>
              </ul>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRuntimesManager();
                  }}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#2F81F7] hover:bg-[#1F6FEB] active:scale-[0.98] text-white text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Open Runtimes Manager</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums opacity-95">
                    <span>
                      {installedRuntimeCount}/{totalRuntimeCount} packs
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAboutPrivacy();
                  }}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck
                      className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Privacy Policy &amp; Store Safety Details</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#656D76] dark:text-[#8B949E] shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
