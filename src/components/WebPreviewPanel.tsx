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
  XCircle,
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
  autoRun: boolean;
  onToggleAutoRun: () => void;
  isBundling: boolean;
  bundleError: string | null;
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
  autoRun,
  onToggleAutoRun,
  isBundling,
  bundleError,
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
    ? '@container fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-slate-950'
    : '@container flex h-full flex-col bg-slate-50 dark:bg-slate-950 min-h-0 min-w-0';

  const frameWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full h-[94%] rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full h-[96%] rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm'
        : 'w-full h-full';

  return (
    <section className={containerClasses} aria-label="Live web and game preview">
      {/* Top Preview Toolbar */}
      <div className="h-11 px-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-slate-900/60 overflow-hidden">
        <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shrink-0"
            role="tablist"
            aria-label="Preview and console tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'preview'}
              onClick={() => onChangeTab('preview')}
              className={`px-2.5 @[360px]:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'console'}
              onClick={() => onChangeTab('console')}
              className={`px-2.5 @[360px]:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'console'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Console
              {consoleEntries.length > 0 ? ` (${consoleEntries.length})` : ''}
              {errorCount > 0 ? ` · ${errorCount}` : ''}
            </button>
          </div>

          {bundleDurationMs !== null && !bundleError && !isBundling && (
            <span className="hidden @[520px]:inline text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              Built {bundleDurationMs} ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeTab === 'preview' && (
            <>
              <button
                type="button"
                onClick={onToggleAutoRun}
                aria-pressed={autoRun}
                title="Automatically rebuild preview while typing"
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  autoRun
                    ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="hidden @[340px]:inline">Auto {autoRun ? 'On' : 'Off'}</span>
                <span className="@[340px]:hidden">Auto</span>
              </button>

              <div className="hidden @[410px]:inline-flex items-center border-l border-slate-200 dark:border-slate-800 pl-1.5 ml-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setViewport('full')}
                  title="Fill viewport"
                  aria-label="Fill viewport"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewport === 'full'
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('tablet')}
                  title="Tablet viewport (768px)"
                  aria-label="Tablet viewport"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewport === 'tablet'
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  title="Mobile viewport (390px)"
                  aria-label="Mobile viewport"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewport === 'mobile'
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onReload}
                title="Reload preview"
                aria-label="Reload preview"
                className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isBundling ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                title={expanded ? 'Exit fullscreen preview' : 'Expand preview fullscreen'}
                aria-label={expanded ? 'Exit fullscreen preview' : 'Expand preview fullscreen'}
                className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </>
          )}

          {activeTab === 'console' && consoleEntries.length > 0 && (
            <button
              type="button"
              onClick={onClearConsole}
              title="Clear console"
              aria-label="Clear console"
              className="inline-flex items-center gap-1 p-1.5 @[360px]:px-2 @[360px]:py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden @[360px]:inline">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Preview Surface (kept mounted so game/app state stays alive when peeking at Console) */}
      <div
        className={`flex-1 min-h-0 relative ${
          activeTab === 'preview' ? 'flex items-center justify-center' : 'hidden'
        } ${viewport === 'full' ? 'bg-white dark:bg-[#0b1120]' : 'bg-slate-100 dark:bg-slate-900 p-4'}`}
      >
        {bundleError ? (
          <div className="w-full h-full p-5 overflow-y-auto bg-slate-50 dark:bg-slate-950">
            <div className="p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Preview Build Error</span>
              </div>
              <pre className="text-xs font-mono text-red-800 dark:text-red-200 whitespace-pre-wrap break-words leading-relaxed">
                {bundleError}
              </pre>
            </div>
          </div>
        ) : (
          <>
            <iframe
              key={revision}
              ref={iframeRef}
              title="Aki's CodeBench live preview"
              srcDoc={srcDoc}
              sandbox="allow-scripts allow-pointer-lock"
              className={`bg-white dark:bg-[#0b1120] border-0 ${frameWidthClass}`}
            />
            {isBundling && (
              <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/85 text-slate-100 text-xs border border-slate-700/80">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                <span>Updating preview...</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Console Surface */}
      {activeTab === 'console' && (
        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          {consoleEntries.length === 0 ? (
            <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
              <Terminal className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 font-display">
                Console is empty
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Messages from <code className="font-mono">console.log</code>, warnings, and runtime errors inside the preview appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#0b1120] overflow-hidden">
              {consoleEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-3.5 py-2.5 flex items-start gap-2.5 text-xs font-mono ${
                    entry.level === 'error'
                      ? 'bg-red-50/50 dark:bg-red-950/20 text-red-800 dark:text-red-200'
                      : entry.level === 'warn'
                        ? 'bg-amber-50/50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200'
                        : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span className="shrink-0 mt-0.5">
                    {entry.level === 'error' ? (
                      <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    ) : entry.level === 'warn' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    )}
                  </span>
                  <pre className="flex-1 min-w-0 whitespace-pre-wrap break-words leading-relaxed">
                    {entry.message}
                  </pre>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    {entry.timestamp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
