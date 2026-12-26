import { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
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
    if (!result && !networkError) return;
    const parts: string[] = [];
    if (networkError) parts.push(networkError);
    if (result?.compileError) parts.push(result.compileError);
    if (result?.run?.stdout) parts.push(result.run.stdout);
    if (result?.run?.stderr) parts.push(result.run.stderr);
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

  const hasContent = Boolean(result || networkError);

  return (
    <section
      className="flex h-full flex-col bg-[#FFFFFF] dark:bg-[#0D1117] min-h-0 min-w-0 overflow-hidden"
      aria-label="Console output"
    >
      {/* Console Header with 44px Clear & Copy Buttons */}
      <div className="min-h-[48px] px-3 sm:px-4 border-b border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-4 h-4 text-[#656D76] dark:text-[#8B949E] shrink-0" aria-hidden="true" />
          <span className="font-display text-xs font-bold text-[#1F2328] dark:text-[#F0F6FC] whitespace-nowrap">
            Console Output
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasContent && (
            <button
              type="button"
              onClick={handleCopyOutput}
              aria-label="Copy console output"
              className="min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClearOutput}
            disabled={!hasContent}
            aria-label="Clear console output"
            className="min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] disabled:opacity-40 text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Console Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 p-4 space-y-4">
        {isRunning && runningMode === 'single' ? (
          <div className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] p-4 space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
              <Loader2 className="w-4 h-4 animate-spin text-[#2F81F7] shrink-0" aria-hidden="true" />
              <span>Running code offline...</span>
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-3/4 rounded bg-[#D0D7DE]/60 dark:bg-[#21262D]" />
              <div className="h-3.5 w-1/2 rounded bg-[#D0D7DE]/60 dark:bg-[#21262D]" />
            </div>
          </div>
        ) : networkError ? (
          <div
            role="alert"
            className="rounded-xl border border-[#F85149]/60 bg-[#F85149]/10 p-4 space-y-2"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#CF222E] dark:text-[#F85149]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Execution Error</span>
            </div>
            <p className="font-mono text-[13px] leading-[1.45] text-[#CF222E] dark:text-[#FFDCD7] whitespace-pre-wrap break-words">
              {networkError}
            </p>
          </div>
        ) : !result ? (
          <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F6F8FA] dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-center mb-3">
              <Terminal className="w-6 h-6 text-[#656D76] dark:text-[#8B949E]" aria-hidden="true" />
            </div>
            <p className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC]">
              Console is ready
            </p>
            <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 max-w-xs leading-relaxed">
              Tap Run to execute your script offline and view printed logs or error callouts here.
            </p>
            <button
              type="button"
              onClick={onRunSingle}
              className="mt-4 min-h-[44px] px-4 rounded-xl bg-[#238636] hover:bg-[#2EA043] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Run Current File</span>
            </button>
          </div>
        ) : result.compileError ? (
          <div role="alert" className="space-y-3">
            <div className="rounded-xl border border-[#F85149]/60 bg-[#F85149]/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#CF222E] dark:text-[#F85149]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Syntax / Build Error</span>
                </span>
                <div className="flex items-center gap-2">
                  {result.compileErrorLine !== null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F85149]/20 text-[#CF222E] dark:text-[#FFDCD7] font-mono text-xs font-bold tabular-nums">
                      <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Line {result.compileErrorLine}</span>
                    </span>
                  )}
                  <span className="font-mono text-xs text-[#656D76] dark:text-[#8B949E] tabular-nums">
                    {result.compileDurationMs} ms
                  </span>
                </div>
              </div>
              <pre className="font-mono text-[13px] leading-[1.45] text-[#CF222E] dark:text-[#FFDCD7] whitespace-pre-wrap break-words overflow-x-auto">
                {result.compileError}
              </pre>
            </div>
          </div>
        ) : result.run ? (
          <div className="space-y-4">
            {/* Run Status Summary Strip */}
            <div className="flex items-center flex-wrap gap-2 text-xs pb-3 border-b border-[#D0D7DE] dark:border-[#30363D]">
              {result.run.timedOut ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#9A6700] dark:text-[#D29922]">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Timed Out</span>
                </span>
              ) : result.run.exitCode === 0 ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A7F37] dark:text-[#3FB950]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Finished</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#CF222E] dark:text-[#F85149]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Runtime Error</span>
                </span>
              )}

              <span className="text-[#D0D7DE] dark:text-[#30363D]" aria-hidden="true">
                &bull;
              </span>
              <span className="font-mono text-[#656D76] dark:text-[#8B949E] tabular-nums">
                Exit {result.run.exitCode ?? result.run.signal ?? '—'}
              </span>

              <span className="text-[#D0D7DE] dark:text-[#30363D]" aria-hidden="true">
                &bull;
              </span>
              <span className="font-mono text-[#656D76] dark:text-[#8B949E] tabular-nums">
                {result.run.durationMs} ms
              </span>

              {result.run.errorLine !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F85149]/15 border border-[#F85149]/40 text-[#CF222E] dark:text-[#F85149] font-mono text-xs font-bold tabular-nums">
                  <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Line {result.run.errorLine}</span>
                </span>
              )}
            </div>

            {/* Distinct #F85149 Error Card if stderr or non-zero exit */}
            {result.run.stderr && (
              <div
                role="alert"
                className="rounded-xl border border-[#F85149]/60 bg-[#F85149]/10 p-4 space-y-2"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-[#CF222E] dark:text-[#F85149]">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Error Details</span>
                  </span>
                  {result.run.errorLine !== null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F85149]/20 text-[#CF222E] dark:text-[#FFDCD7] font-mono text-xs font-bold tabular-nums">
                      <span>Check Line {result.run.errorLine}</span>
                    </span>
                  )}
                </div>
                <pre className="font-mono text-[13px] leading-[1.45] text-[#CF222E] dark:text-[#FFDCD7] whitespace-pre-wrap break-words overflow-x-auto">
                  {result.run.stderr}
                </pre>
              </div>
            )}

            {/* Standard Output (13px monospace) */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                Output
              </div>
              {result.run.stdout ? (
                <pre className="p-3.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] font-mono text-[13px] leading-[1.45] text-[#1F2328] dark:text-[#F0F6FC] whitespace-pre-wrap break-words overflow-x-auto tabular-nums">
                  {result.run.stdout}
                </pre>
              ) : (
                <p className="text-xs text-[#656D76] dark:text-[#8B949E] italic py-1">
                  No standard output printed.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
