export type LanguageId =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'cpp'
  | 'c'
  | 'sql'
  | 'lua'
  | 'bash'
  | 'perl'
  | 'awk'
  | 'asm'
  | 'jsx'
  | 'react'
  | 'html'
  | 'css'
  | 'canvas'
  | 'glsl'
  | 'svg';

export type LanguageMode = 'cli' | 'preview';

export interface TestCase {
  id: string;
  name: string;
  stdin: string;
  expectedOutput: string;
}

export interface ExecutionRequest {
  language: LanguageId;
  code: string;
  stdin?: string;
  testCases?: TestCase[];
}

export interface SingleRunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
  errorLine: number | null;
}

export interface TestCaseResult extends SingleRunResult {
  id: string;
  name: string;
  stdin: string;
  expectedOutput: string;
  passed: boolean;
}

export interface ExecutionResponse {
  language: LanguageId;
  compileError: string | null;
  compileErrorLine: number | null;
  compileDurationMs: number;
  run?: SingleRunResult;
  testResults?: TestCaseResult[];
}

export interface BundlePreviewResponse {
  bundle: string | null;
  error: string | null;
  errorLine: number | null;
  durationMs: number;
}

export interface PreviewConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: string;
  line?: number | null;
}

export interface RuntimeInfo {
  id: LanguageId;
  name: string;
  extension: string;
  version: string;
  available: boolean;
}

export interface CodeFile {
  id: string;
  name: string;
  language: LanguageId;
  code: string;
  stdin: string;
  testCases: TestCase[];
  updatedAt: number;
}

export interface StarterTemplate {
  id: string;
  title: string;
  summary: string;
  language: LanguageId;
  filename: string;
  code: string;
  stdin: string;
  testCases: TestCase[];
}
