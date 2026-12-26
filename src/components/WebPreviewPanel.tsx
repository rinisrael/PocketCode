import { useEffect, useRef, useState } from 'react';
import {
  RotateCw,
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Minimize2,
  Trash2,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Info,
  Terminal,
} from 'lucide-react';
import type { PreviewConsoleEntry } from '../shared/types';

export type PreviewTab = 'preview' | 'console';
type ViewportPreset = 'full' | 'tablet' | 'mobile';

interface WebPreviewPanelProps {
  srcDoc: string;
  revision: number;
  activeTab: PreviewTab;
  onChangeTab: (tab: PreviewTab) => void;
  hideInternalTabs?: boolean;
  autoRun: boolean;
  onToggleAutoRun: () => void;
  isBundling: boolean;
  bundleError: string | null;
  bundleErrorLine?: number | null;
  bundleDurationMs: number | null;
  consoleEntries: PreviewConsoleEntry[];
  onAppendConsole: (entry: PreviewConsoleEntry) => void;
  onClearConsole: () => void;
  onReload: () => void;
}

export function WebPreviewPanel({
  srcDoc,
  revision,
  activeTab,
  onChangeTab,
  hideInternalTabs = false,
  autoRun,
  onToggleAutoRun,
  isBundling,
  bundleError,
  bundleErrorLine = null,
  bundleDurationMs,
  consoleEntries,
  onAppendConsole,
  onClearConsole,
  onReload,
}: WebPreviewPanelProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [viewport, setViewport] = useState<ViewportPreset>('full');
  const [expanded, setExpanded] = useState(false);

  // Listen strictly to messages originating from our sandboxed preview iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        return;
      }
      const data = event.data as {
        type?: string;
        level?: PreviewConsoleEntry['level'];
        message?: string;
        line?: number | null;
      } | null;

      if (!data || data.type !== 'codebench-preview-console' || typeof data.message !== 'string') {
        return;
      }

      const level: PreviewConsoleEntry['level'] =
        data.level === 'warn' || data.level === 'error' || data.level === 'info'
          ? data.level
          : 'log';

      onAppendConsole({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level,
        message: data.message,
        timestamp: new Date().toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        line: typeof data.line === 'number' ? data.line : null,
      });
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onAppendConsole]);

  // Escape exits fullscreen preview
  useEffect(() => {
    if (!expanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [expanded]);

  const errorCount = consoleEntries.filter((e) => e.level === 'error').length;

  const containerClasses = expanded
    ? '@container fixed inset-0 z-50 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-[#FFFFFF] dark:bg-[#0D1117]'
    : '@container flex h-full flex-col bg-[#FFFFFF] dark:bg-[#0D1117] min-h-0 min-w-0';

  const frameWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full h-[94%] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] shadow-sm'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full h-[96%] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] shadow-sm'
        : 'w-full h-full';

  return (
    <section className={containerClasses} aria-label="Live web and game preview">
      {/* Top Preview / Console Action Bar (44px touch targets) */}
      <div className="min-h-[48px] px-3 border-b border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-between gap-2 shrink-0 bg-[#F6F8FA] dark:bg-[#161B22] overflow-hidden">
        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
          {!hideInternalTabs ? (
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EAEFF5] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] shrink-0"
              role="tablist"
              aria-label="Preview and console tabs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'preview'}
                onClick={() => onChangeTab('preview')}
                className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'preview'
                    ? 'bg-[#2F81F7] text-white'
                    : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC]'
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'console'}
                onClick={() => onChangeTab('console')}
                className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'console'
                    ? 'bg-[#2F81F7] text-white'
                    : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC]'
                }`}
              >
                <span>Console</span>
                {consoleEntries.length > 0 && (
                  <span className="font-mono text-[11px] tabular-nums">({consoleEntries.length})</span>
                )}
                {errorCount > 0 && (
                  <AlertCircle
                    className={`w-3.5 h-3.5 ${activeTab === 'console' ? 'text-white' : 'text-[#F85149]'}`}
                    aria-label={`${errorCount} errors`}
                  />
                )}
              </button>
            </div>
          ) : (
            <span className="font-display text-xs font-bold text-[#1F2328] dark:text-[#F0F6FC] whitespace-nowrap">
              {activeTab === 'preview' ? 'Live Sandbox Preview' : 'Preview Console'}
            </span>
          )}

          {bundleDurationMs !== null && !bundleError && !isBundling && activeTab === 'preview' && (
            <span className="hidden @[480px]:inline text-[11px] font-mono text-[#656D76] dark:text-[#8B949E] tabular-nums whitespace-nowrap shrink-0">
              {bundleDurationMs} ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'preview' && (
            <>
              <button
                type="button"
                onClick={onToggleAutoRun}
                aria-pressed={autoRun}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
                  autoRun
                    ? 'bg-[#2F81F7]/15 border-[#2F81F7]/40 text-[#0969DA] dark:text-[#58A6FF]'
                    : 'bg-[#FFFFFF] dark:bg-[#21262D] border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
                }`}
              >
                Auto {autoRun ? 'On' : 'Off'}
              </button>

              <div className="hidden @[460px]:inline-flex items-center gap-1 border-l border-[#D0D7DE] dark:border-[#30363D] pl-2">
                <button
                  type="button"
                  onClick={() => setViewport('full')}
                  aria-label="Fill viewport"
                  className={`min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    viewport === 'full'
                      ? 'bg-[#EAEFF5] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC]'
                      : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC]'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('tablet')}
                  aria-label="Tablet viewport"
                  className={`min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    viewport === 'tablet'
                      ? 'bg-[#EAEFF5] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC]'
                      : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC]'
                  }`}
                >
                  <Tablet className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  aria-label="Mobile viewport"
                  className={`min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    viewport === 'mobile'
                      ? 'bg-[#EAEFF5] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC]'
                      : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={onReload}
                aria-label="Reload preview"
                className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCw className={`w-4 h-4 ${isBundling ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                aria-label={expanded ? 'Exit fullscreen preview' : 'Expand preview fullscreen'}
                className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] flex items-center justify-center transition-colors cursor-pointer"
              >
                {expanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </>
          )}

          {activeTab === 'console' && (
            <button
              type="button"
              onClick={onClearConsole}
              disabled={consoleEntries.length === 0 && !bundleError}
              aria-label="Clear console"
              className="min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] disabled:opacity-40 text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Preview Surface (kept mounted so game/app state stays alive when switching to Console) */}
      <div
        className={`flex-1 min-h-0 relative ${
          activeTab === 'preview' ? 'flex items-center justify-center' : 'hidden'
        } ${viewport === 'full' ? 'bg-[#FFFFFF] dark:bg-[#0D1117]' : 'bg-[#F6F8FA] dark:bg-[#161B22] p-4'}`}
      >
        {bundleError ? (
          <div className="w-full h-full p-4 overflow-y-auto bg-[#FFFFFF] dark:bg-[#0D1117]">
            <div
              role="alert"
              className="rounded-xl border border-[#F85149]/60 bg-[#F85149]/10 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#CF222E] dark:text-[#F85149]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Preview Build Error</span>
                </span>
                {bundleErrorLine !== null && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F85149]/20 text-[#CF222E] dark:text-[#FFDCD7] font-mono text-xs font-bold tabular-nums">
                    <span>Line {bundleErrorLine}</span>
                  </span>
                )}
              </div>
              <pre className="font-mono text-[13px] leading-[1.45] text-[#CF222E] dark:text-[#FFDCD7] whitespace-pre-wrap break-words">
                {bundleError}
              </pre>
            </div>
          </div>
        ) : (
          <>
            <iframe
              key={revision}
              ref={iframeRef}
              title="PocketCode live preview"
              srcDoc={srcDoc}
              sandbox="allow-scripts allow-pointer-lock"
              className={`bg-[#FFFFFF] dark:bg-[#0D1117] border-0 ${frameWidthClass}`}
            />
            {isBundling && (
              <div className="absolute top-3 right-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#161B22]/90 text-[#F0F6FC] text-xs font-medium border border-[#30363D]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F81F7]" aria-hidden="true" />
                <span>Updating preview...</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Console Surface (13px monospace logs + #F85149 error cards with line callouts) */}
      {activeTab === 'console' && (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 min-h-0 space-y-3">
          {bundleError && (
            <div
              role="alert"
              className="rounded-xl border border-[#F85149]/60 bg-[#F85149]/10 p-4 space-y-2"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#CF222E] dark:text-[#F85149]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Build Error</span>
                </span>
                {bundleErrorLine !== null && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F85149]/20 text-[#CF222E] dark:text-[#FFDCD7] font-mono text-xs font-bold tabular-nums">
                    <span>Line {bundleErrorLine}</span>
                  </span>
                )}
              </div>
              <pre className="font-mono text-[13px] leading-[1.45] text-[#CF222E] dark:text-[#FFDCD7] whitespace-pre-wrap break-words">
                {bundleError}
              </pre>
            </div>
          )}

          {consoleEntries.length === 0 && !bundleError ? (
            <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F6F8FA] dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-center mb-3">
                <Terminal className="w-6 h-6 text-[#656D76] dark:text-[#8B949E]" aria-hidden="true" />
              </div>
              <p className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC]">
                Console is empty
              </p>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 max-w-xs leading-relaxed">
                Logs from <code className="font-mono">console.log</code>, warnings, and runtime errors inside the preview appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {consoleEntries.map((entry) => {
                if (entry.level === 'error') {
                  return (
                    <div
                      key={entry.id}
                      role="alert"
                      className="rounded-xl border border-[#F85149]/60 bg-[#F85149]/10 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#CF222E] dark:text-[#F85149]">
                          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Runtime Error</span>
                        </span>
                        <div className="flex items-center gap-2">
                          {entry.line !== null && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F85149]/20 text-[#CF222E] dark:text-[#FFDCD7] font-mono text-xs font-bold tabular-nums">
                              Line {entry.line}
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E] tabular-nums">
                            {entry.timestamp}
                          </span>
                        </div>
                      </div>
                      <pre className="font-mono text-[13px] leading-[1.45] text-[#CF222E] dark:text-[#FFDCD7] whitespace-pre-wrap break-words">
                        {entry.message}
                      </pre>
                    </div>
                  );
                }

                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 font-mono text-[13px] leading-[1.45] ${
                      entry.level === 'warn'
                        ? 'border-[#D29922]/45 bg-[#D29922]/10 text-[#9A6700] dark:text-[#E3B341]'
                        : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] text-[#1F2328] dark:text-[#F0F6FC]'
                    }`}
                  >
                    <span className="shrink-0 mt-0.5" aria-hidden="true">
                      {entry.level === 'warn' ? (
                        <AlertTriangle className="w-4 h-4 text-[#D29922]" />
                      ) : (
                        <Info className="w-4 h-4 text-[#656D76] dark:text-[#8B949E]" />
                      )}
                    </span>
                    <pre className="flex-1 min-w-0 whitespace-pre-wrap break-words">
                      {entry.message}
                    </pre>
                    <span className="text-[11px] text-[#656D76] dark:text-[#8B949E] tabular-nums shrink-0">
                      {entry.timestamp}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
