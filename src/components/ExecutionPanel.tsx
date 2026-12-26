import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  Trash2,
  Play,
  Loader2,
  Terminal,
} from 'lucide-react';
import type { ExecutionResponse, TestCase } from '../shared/types';

export type PanelTab = 'output' | 'stdin' | 'tests';

interface ExecutionPanelProps {
  activeTab: PanelTab;
  onChangeTab: (tab: PanelTab) => void;
  stdin: string;
  onChangeStdin: (value: string) => void;
  testCases: TestCase[];
  onChangeTestCases: (next: TestCase[]) => void;
  result: ExecutionResponse | null;
  networkError: string | null;
  isRunning: boolean;
  runningMode: 'single' | 'tests' | null;
  onRunSingle: () => void;
  onRunTests: () => void;
  onClearOutput: () => void;
}

export function ExecutionPanel({
  result,
  networkError,
  isRunning,
  runningMode,
  onRunSingle,
  onClearOutput,
}: ExecutionPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyOutput = async () => {
    if (!result) return;
    const parts: string[] = [];
    if (result.compileError) parts.push(result.compileError);
    if (result.run?.stdout) parts.push(result.run.stdout);
    if (result.run?.stderr) parts.push(result.run.stderr);
    const text = parts.join('\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted frames.
    }
  };

  return (
    <section
      className="@container flex h-full flex-col bg-slate-50 dark:bg-slate-950 min-h-0 min-w-0"
      aria-label="Execution output"
    >
      {/* Top Panel Header & Utility Actions (Input and Tests hidden for now) */}
      <div className="h-11 px-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-slate-900/60 overflow-hidden">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
          Output
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {result && (
            <>
              <button
                type="button"
                onClick={handleCopyOutput}
                title="Copy output"
                aria-label="Copy output"
                className="inline-flex items-center gap-1 p-1.5 @[420px]:px-2 @[420px]:py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden @[420px]:inline">{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={onClearOutput}
                title="Clear output"
                aria-label="Clear output"
                className="inline-flex items-center gap-1 p-1.5 @[420px]:px-2 @[420px]:py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden @[420px]:inline">Clear</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="p-4 space-y-4">
            {isRunning && runningMode === 'single' ? (
              <div className="space-y-3 py-2">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                  <span>Compiling and executing code...</span>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="h-3.5 w-3/4 rounded bg-slate-200/70 dark:bg-slate-800/80" />
                  <div className="h-3.5 w-1/2 rounded bg-slate-200/70 dark:bg-slate-800/80" />
                  <div className="h-3.5 w-2/3 rounded bg-slate-200/70 dark:bg-slate-800/80" />
                </div>
              </div>
            ) : networkError ? (
              <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>Execution Request Failed</span>
                </div>
                <p className="text-xs text-red-700/90 dark:text-red-300/90 font-mono">
                  {networkError}
                </p>
              </div>
            ) : !result ? (
              <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
                <Terminal className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-3" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 font-display">
                  Ready to execute
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                  Run your code with the button above or press{' '}
                  <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                    Ctrl+Enter
                  </kbd>{' '}
                  inside the editor.
                </p>
                <button
                  type="button"
                  onClick={onRunSingle}
                  className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Run Current File</span>
                </button>
              </div>
            ) : result.compileError ? (
              <div className="space-y-3">
                <div className="flex items-center flex-wrap gap-2 text-xs pb-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-red-600 dark:text-red-400">
                    <XCircle className="w-4 h-4" />
                    Compilation Error
                  </span>
                  {result.compileErrorLine !== null && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        Line {result.compileErrorLine}
                      </span>
                    </>
                  )}
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {result.compileDurationMs} ms
                  </span>
                </div>
                <pre className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 text-xs font-mono text-red-800 dark:text-red-200 whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
                  {result.compileError}
                </pre>
              </div>
            ) : result.run ? (
              <div className="space-y-4">
                {/* Clean unboxed metadata summary row */}
                <div className="flex items-center flex-wrap gap-2 text-xs pb-3 border-b border-slate-200 dark:border-slate-800">
                  {result.run.timedOut ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="w-4 h-4" />
                      Timed Out
                    </span>
                  ) : result.run.exitCode === 0 ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-red-600 dark:text-red-400">
                      <XCircle className="w-4 h-4" />
                      Runtime Error
                    </span>
                  )}

                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    Exit {result.run.exitCode ?? result.run.signal ?? '—'}
                  </span>

                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {result.run.durationMs} ms
                  </span>

                  {result.compileDurationMs > 0 && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        Compiled in {result.compileDurationMs} ms
                      </span>
                    </>
                  )}

                  {result.run.errorLine !== null && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-mono text-red-600 dark:text-red-400 tabular-nums">
                        Line {result.run.errorLine}
                      </span>
                    </>
                  )}
                </div>

                {/* Standard Output */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Standard Output
                  </div>
                  {result.run.stdout ? (
                    <pre className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] text-[13px] font-mono text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
                      {result.run.stdout}
                    </pre>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-slate-500 italic py-1">
                      No output written to stdout.
                    </p>
                  )}
                </div>

                {/* Standard Error (only shown if present) */}
                {result.run.stderr && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-red-600 dark:text-red-400">
                      Standard Error
                    </div>
                    <pre className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 text-xs font-mono text-red-800 dark:text-red-200 whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
                      {result.run.stderr}
                    </pre>
                  </div>
                )}
              </div>
            ) : null}
          </div>
      </div>
    </section>
  );
}
