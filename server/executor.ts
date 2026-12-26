import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ExecutionRequest,
  ExecutionResponse,
  LanguageId,
  RuntimeInfo,
  SingleRunResult,
  TestCaseResult,
} from '../src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_RUNNER_PATH = path.resolve(__dirname, 'runners', 'sql_runner.py');
const LUA_RUNNER_PATH = path.resolve(__dirname, 'runners', 'lua_runner.mjs');

const COMPILE_TIMEOUT_MS = 12_000;
const RUN_TIMEOUT_MS = 5_000;
const MAX_OUTPUT_BYTES = 128 * 1024;
export const MAX_CODE_BYTES = 64 * 1024;
export const MAX_STDIN_BYTES = 32 * 1024;
export const MAX_TEST_CASES = 20;

export const SUPPORTED_LANGUAGES: ReadonlySet<LanguageId> = new Set([
  'python',
  'javascript',
  'typescript',
  'cpp',
  'c',
  'sql',
  'lua',
  'bash',
  'perl',
  'awk',
  'asm',
]);

interface ProcessOutcome {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  outputTruncated: boolean;
  durationMs: number;
}

function buildSafeEnv(tmpDir: string): Record<string, string> {
  return {
    PATH: '/usr/local/bin:/usr/bin:/bin',
    HOME: tmpDir,
    TMPDIR: tmpDir,
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
    PYTHONDONTWRITEBYTECODE: '1',
    PYTHONUNBUFFERED: '1',
    NO_COLOR: '1',
  };
}

function killProcessTree(pid: number | undefined, fallbackKill: () => void): void {
  if (typeof pid === 'number' && pid > 0) {
    try {
      process.kill(-pid, 'SIGKILL');
      return;
    } catch {
      // Process may have already exited or not be a group leader; fall back below.
    }
  }
  try {
    fallbackKill();
  } catch {
    // Ignore if already dead.
  }
}

function spawnSandboxed(
  command: string,
  args: string[],
  options: {
    cwd: string;
    stdin?: string;
    timeoutMs: number;
  },
): Promise<ProcessOutcome> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: buildSafeEnv(options.cwd),
      shell: false,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let totalBytes = 0;
    let timedOut = false;
    let outputTruncated = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child.pid, () => child.kill('SIGKILL'));
    }, options.timeoutMs);

    const handleChunk = (target: Buffer[], chunk: Buffer) => {
      if (outputTruncated) return;
      if (totalBytes + chunk.length > MAX_OUTPUT_BYTES) {
        const remaining = Math.max(0, MAX_OUTPUT_BYTES - totalBytes);
        if (remaining > 0) {
          target.push(chunk.subarray(0, remaining));
          totalBytes += remaining;
        }
        outputTruncated = true;
        killProcessTree(child.pid, () => child.kill('SIGKILL'));
        return;
      }
      target.push(chunk);
      totalBytes += chunk.length;
    };

    child.stdout.on('data', (chunk: Buffer) => handleChunk(stdoutChunks, chunk));
    child.stderr.on('data', (chunk: Buffer) => handleChunk(stderrChunks, chunk));

    child.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        const durationMs = Math.max(1, Math.round(performance.now() - start));
        resolve({
          stdout: Buffer.concat(stdoutChunks).toString('utf8'),
          stderr: Buffer.concat(stderrChunks).toString('utf8'),
          exitCode: code,
          signal: signal ?? null,
          timedOut,
          outputTruncated,
          durationMs,
        });
      }
    });

    child.stdin.on('error', () => {
      // Ignore EPIPE when child exits before reading all of stdin.
    });

    if (options.stdin && options.stdin.length > 0) {
      child.stdin.write(options.stdin, 'utf8');
    }
    child.stdin.end();
  });
}

function sanitizeOutputPaths(text: string, tmpDir: string): string {
  if (!text) return '';
  const escapedDir = tmpDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`${escapedDir}${path.sep === '\\' ? '\\\\' : '/'}`, 'g'), '');
}

function extractErrorLine(language: LanguageId, stderr: string): number | null {
  if (!stderr) return null;

  const parseNum = (raw: string | undefined): number | null => {
    if (!raw) return null;
    const num = Number.parseInt(raw, 10);
    return Number.isFinite(num) ? num : null;
  };

  switch (language) {
    case 'python': {
      const matches = [...stderr.matchAll(/File "main\.py", line (\d+)/g)];
      return matches.length > 0 ? parseNum(matches[matches.length - 1][1]) : null;
    }
    case 'cpp':
    case 'c':
    case 'asm':
      return parseNum(stderr.match(/main\.(?:cpp|c|s):(\d+):/)?.[1]);
    case 'javascript':
    case 'typescript':
      return parseNum(stderr.match(/main\.(?:mjs|js|ts):(\d+)/)?.[1]);
    case 'sql':
      return parseNum(stderr.match(/main\.sql:(\d+):/)?.[1]);
    case 'lua':
      return parseNum(stderr.match(/main\.lua:(\d+):/)?.[1]);
    case 'bash':
      return parseNum(stderr.match(/main\.sh:\s*line\s+(\d+):/)?.[1]);
    case 'perl':
      return parseNum(stderr.match(/at main\.pl line (\d+)/)?.[1]);
    case 'awk':
      return parseNum(stderr.match(/main\.awk:\s*(?:line\s+)?(\d+)/)?.[1]);
    default:
      return null;
  }
}

function normalizeForComparison(output: string): string {
  return output
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trimEnd();
}

function resolveContainedFile(baseDir: string, filename: string): string {
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid file path resolution.');
  }
  return resolved;
}

export async function executeCode(req: ExecutionRequest): Promise<ExecutionResponse> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'codebench-'));

  try {
    let sourceFilename: string;
    let runCommand: string;
    let runArgs: string[];
    let compileCommand: string | null = null;
    let compileArgs: string[] = [];

    switch (req.language) {
      case 'python': {
        sourceFilename = 'main.py';
        runCommand = 'python3';
        runArgs = ['-I', '-u', sourceFilename];
        break;
      }
      case 'javascript': {
        sourceFilename = 'main.mjs';
        runCommand = 'node';
        runArgs = ['--no-warnings', '--max-old-space-size=128', sourceFilename];
        break;
      }
      case 'typescript': {
        sourceFilename = 'main.ts';
        runCommand = 'node';
        runArgs = ['--no-warnings', '--max-old-space-size=128', sourceFilename];
        break;
      }
      case 'cpp': {
        sourceFilename = 'main.cpp';
        const binaryPath = resolveContainedFile(tmpDir, 'program');
        compileCommand = 'g++';
        compileArgs = ['-std=c++17', '-O2', '-Wall', '-Wextra', sourceFilename, '-o', binaryPath];
        runCommand = binaryPath;
        runArgs = [];
        break;
      }
      case 'c': {
        sourceFilename = 'main.c';
        const binaryPath = resolveContainedFile(tmpDir, 'program');
        compileCommand = 'gcc';
        compileArgs = ['-std=c11', '-O2', '-Wall', '-Wextra', sourceFilename, '-o', binaryPath, '-lm'];
        runCommand = binaryPath;
        runArgs = [];
        break;
      }
      case 'sql': {
        sourceFilename = 'main.sql';
        runCommand = 'python3';
        runArgs = ['-I', '-u', SQL_RUNNER_PATH, sourceFilename];
        break;
      }
      case 'lua': {
        sourceFilename = 'main.lua';
        runCommand = 'node';
        runArgs = ['--no-warnings', '--max-old-space-size=128', LUA_RUNNER_PATH, sourceFilename];
        break;
      }
      case 'bash': {
        sourceFilename = 'main.sh';
        runCommand = 'bash';
        runArgs = [sourceFilename];
        break;
      }
      case 'perl': {
        sourceFilename = 'main.pl';
        runCommand = 'perl';
        runArgs = [sourceFilename];
        break;
      }
      case 'awk': {
        sourceFilename = 'main.awk';
        runCommand = 'awk';
        runArgs = ['-f', sourceFilename];
        break;
      }
      case 'asm': {
        sourceFilename = 'main.s';
        const binaryPath = resolveContainedFile(tmpDir, 'program');
        compileCommand = 'gcc';
        compileArgs = ['-no-pie', sourceFilename, '-o', binaryPath];
        runCommand = binaryPath;
        runArgs = [];
        break;
      }
      default: {
        throw new Error(`Language "${req.language}" runs in the browser preview sandbox.`);
      }
    }

    const sourcePath = resolveContainedFile(tmpDir, sourceFilename);
    await fs.writeFile(sourcePath, req.code, 'utf8');

    let compileDurationMs = 0;

    if (compileCommand) {
      const compileResult = await spawnSandboxed(compileCommand, compileArgs, {
        cwd: tmpDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      compileDurationMs = compileResult.durationMs;

      if (compileResult.timedOut) {
        return {
          language: req.language,
          compileError: `Compilation timed out after ${COMPILE_TIMEOUT_MS / 1000}s.`,
          compileErrorLine: null,
          compileDurationMs,
        };
      }

      if (compileResult.exitCode !== 0) {
        const cleanErr = sanitizeOutputPaths(
          compileResult.stderr || compileResult.stdout || 'Compilation failed.',
          tmpDir,
        ).trim();
        return {
          language: req.language,
          compileError: cleanErr,
          compileErrorLine: extractErrorLine(req.language, cleanErr),
          compileDurationMs,
        };
      }
    }

    const runSingle = async (stdinValue: string): Promise<SingleRunResult> => {
      const outcome = await spawnSandboxed(runCommand, runArgs, {
        cwd: tmpDir,
        stdin: stdinValue,
        timeoutMs: RUN_TIMEOUT_MS,
      });

      const cleanStdout = sanitizeOutputPaths(outcome.stdout, tmpDir);
      let cleanStderr = sanitizeOutputPaths(outcome.stderr, tmpDir);

      if (outcome.timedOut) {
        cleanStderr = cleanStderr
          ? `${cleanStderr}\nExecution timed out after ${RUN_TIMEOUT_MS / 1000}s.`
          : `Execution timed out after ${RUN_TIMEOUT_MS / 1000}s.`;
      } else if (outcome.outputTruncated) {
        cleanStderr = cleanStderr
          ? `${cleanStderr}\nOutput exceeded the 128 KB limit and was stopped.`
          : `Output exceeded the 128 KB limit and was stopped.`;
      }

      return {
        stdout: cleanStdout,
        stderr: cleanStderr,
        exitCode: outcome.exitCode,
        signal: outcome.signal,
        timedOut: outcome.timedOut,
        outputTruncated: outcome.outputTruncated,
        durationMs: outcome.durationMs,
        errorLine: extractErrorLine(req.language, cleanStderr),
      };
    };

    if (req.testCases && req.testCases.length > 0) {
      const testResults: TestCaseResult[] = [];
      for (const tc of req.testCases) {
        const result = await runSingle(tc.stdin);
        const passed =
          !result.timedOut &&
          !result.outputTruncated &&
          result.exitCode === 0 &&
          normalizeForComparison(result.stdout) === normalizeForComparison(tc.expectedOutput);

        testResults.push({
          ...result,
          id: tc.id,
          name: tc.name,
          stdin: tc.stdin,
          expectedOutput: tc.expectedOutput,
          passed,
        });
      }

      return {
        language: req.language,
        compileError: null,
        compileErrorLine: null,
        compileDurationMs,
        testResults,
      };
    }

    const run = await runSingle(req.stdin ?? '');
    return {
      language: req.language,
      compileError: null,
      compileErrorLine: null,
      compileDurationMs,
      run,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {
      // Best-effort temp directory cleanup.
    });
  }
}

function probeVersion(command: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: 2500 }, (err, stdout, stderr) => {
      if (err) {
        resolve(null);
        return;
      }
      const line = (stdout || stderr || '').split('\n')[0]?.trim() ?? '';
      resolve(line || null);
    });
  });
}

let cachedRuntimes: RuntimeInfo[] | null = null;

export async function getAvailableRuntimes(): Promise<RuntimeInfo[]> {
  if (cachedRuntimes) return cachedRuntimes;

  const [pyVer, nodeVer, gppVer, gccVer, sqliteVer, bashVer, perlVer, awkVer] = await Promise.all([
    probeVersion('python3', ['--version']),
    probeVersion('node', ['--version']),
    probeVersion('g++', ['--version']),
    probeVersion('gcc', ['--version']),
    probeVersion('python3', ['-c', 'import sqlite3; print(sqlite3.sqlite_version)']),
    probeVersion('bash', ['--version']),
    probeVersion('perl', ['-e', 'print "$^V"']),
    probeVersion('awk', ['-W', 'version']),
  ]);

  const parseSemver = (raw: string | null) => {
    if (!raw) return null;
    const match = raw.match(/(\d+\.\d+(?:\.\d+)?)/);
    return match ? match[1] : null;
  };

  cachedRuntimes = [
    {
      id: 'python',
      name: 'Python',
      extension: '.py',
      version: pyVer ? pyVer.replace(/^Python\s+/i, 'Python ') : 'Unavailable',
      available: Boolean(pyVer),
    },
    {
      id: 'javascript',
      name: 'JavaScript',
      extension: '.js',
      version: nodeVer ? `Node ${nodeVer}` : 'Unavailable',
      available: Boolean(nodeVer),
    },
    {
      id: 'typescript',
      name: 'TypeScript',
      extension: '.ts',
      version: nodeVer ? `Node ${nodeVer} TS` : 'Unavailable',
      available: Boolean(nodeVer),
    },
    {
      id: 'cpp',
      name: 'C++',
      extension: '.cpp',
      version: gppVer ? `C++17 · GCC ${parseSemver(gppVer) ?? ''}`.trim() : 'Unavailable',
      available: Boolean(gppVer),
    },
    {
      id: 'c',
      name: 'C',
      extension: '.c',
      version: gccVer ? `C11 · GCC ${parseSemver(gccVer) ?? ''}`.trim() : 'Unavailable',
      available: Boolean(gccVer),
    },
    {
      id: 'sql',
      name: 'SQL',
      extension: '.sql',
      version: sqliteVer ? `SQLite ${sqliteVer}` : 'Unavailable',
      available: Boolean(sqliteVer),
    },
    {
      id: 'lua',
      name: 'Lua',
      extension: '.lua',
      version: nodeVer ? 'Lua 5.3' : 'Unavailable',
      available: Boolean(nodeVer),
    },
    {
      id: 'bash',
      name: 'Bash',
      extension: '.sh',
      version: bashVer ? `Bash ${parseSemver(bashVer) ?? ''}`.trim() : 'Unavailable',
      available: Boolean(bashVer),
    },
    {
      id: 'perl',
      name: 'Perl',
      extension: '.pl',
      version: perlVer ? `Perl ${perlVer}` : 'Unavailable',
      available: Boolean(perlVer),
    },
    {
      id: 'awk',
      name: 'AWK',
      extension: '.awk',
      version: awkVer ? `mawk ${parseSemver(awkVer) ?? ''}`.trim() : 'Unavailable',
      available: Boolean(awkVer),
    },
    {
      id: 'asm',
      name: 'Assembly',
      extension: '.s',
      version: gccVer ? `x86-64 · GCC ${parseSemver(gccVer) ?? ''}`.trim() : 'Unavailable',
      available: Boolean(gccVer),
    },
    {
      id: 'jsx',
      name: 'React JSX',
      extension: '.jsx',
      version: 'React 19 · JSX',
      available: true,
    },
    {
      id: 'react',
      name: 'React TSX',
      extension: '.tsx',
      version: 'React 19 · TSX',
      available: true,
    },
    {
      id: 'html',
      name: 'HTML',
      extension: '.html',
      version: 'HTML5 Live',
      available: true,
    },
    {
      id: 'css',
      name: 'CSS',
      extension: '.css',
      version: 'CSS3 Studio',
      available: true,
    },
    {
      id: 'canvas',
      name: 'Canvas Game',
      extension: '.game.js',
      version: 'HTML5 Canvas 2D',
      available: true,
    },
    {
      id: 'glsl',
      name: 'GLSL Shader',
      extension: '.glsl',
      version: 'WebGL Fragment',
      available: true,
    },
    {
      id: 'svg',
      name: 'SVG',
      extension: '.svg',
      version: 'SVG Vector',
      available: true,
    },
  ];

  return cachedRuntimes;
}
