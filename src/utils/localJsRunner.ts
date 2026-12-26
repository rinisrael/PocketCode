import type { ExecutionResponse, LanguageId, SingleRunResult, TestCase, TestCaseResult } from '../shared/types';

function normalizeOutput(text: string): string {
  return text.replace(/\r\n/g, '\n').trimEnd();
}

/**
 * Strips top-level `import fs from 'node:fs'` / `require('fs')` lines so Node-style
 * stdin snippets like `fs.readFileSync(0, 'utf8')` run cleanly inside the offline sandbox.
 */
function prepareOfflineJsCode(code: string): string {
  return code
    .replace(/^\s*import\s+fs\s+from\s+['"](?:node:)?fs['"];?\s*$/gm, '// [offline fs shim]')
    .replace(/^\s*(?:const|let|var)\s+fs\s*=\s*require\(['"](?:node:)?fs['"]\);?\s*$/gm, '// [offline fs shim]');
}

/**
 * Executes JavaScript 100% locally on-device inside an isolated sandboxed iframe
 * with external network requests blocked via Content-Security-Policy (connect-src 'none')
 * and stdin bridged into both `stdin` / `readStdin()` and a `fs.readFileSync(0, 'utf8')` shim.
 */
export function runJavaScriptSingle(
  code: string,
  stdin = '',
  timeoutMs = 4500,
): Promise<SingleRunResult> {
  return new Promise((resolve) => {
    const startTime = performance.now();
    const runId = `js-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    const stdoutLines: string[] = [];
    const stderrLines: string[] = [];
    let finished = false;

    const cleanup = () => {
      window.removeEventListener('message', handleMessage);
      window.clearTimeout(timer);
      iframe.remove();
    };

    const finish = (opts: {
      exitCode: number;
      timedOut?: boolean;
      errorLine?: number | null;
    }) => {
      if (finished) return;
      finished = true;
      cleanup();
      const durationMs = Math.max(1, Math.round(performance.now() - startTime));
      resolve({
        stdout: stdoutLines.join('\n'),
        stderr: stderrLines.join('\n'),
        exitCode: opts.timedOut ? null : opts.exitCode,
        signal: opts.timedOut ? 'TIMEOUT' : null,
        timedOut: Boolean(opts.timedOut),
        outputTruncated: false,
        durationMs,
        errorLine: opts.errorLine ?? null,
      });
    };

    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || data.__pocketJsRunId !== runId) return;

      if (data.type === 'stdout') {
        stdoutLines.push(String(data.text ?? ''));
      } else if (data.type === 'stderr') {
        stderrLines.push(String(data.text ?? ''));
      } else if (data.type === 'done') {
        finish({
          exitCode: typeof data.exitCode === 'number' ? data.exitCode : 0,
          errorLine: typeof data.errorLine === 'number' ? data.errorLine : null,
        });
      }
    };

    const timer = window.setTimeout(() => {
      stderrLines.push('Execution timed out after 4.5 seconds (possible infinite loop).');
      finish({ exitCode: 1, timedOut: true });
    }, timeoutMs);

    window.addEventListener('message', handleMessage);

    const prepared = prepareOfflineJsCode(code);
    const safeCodeJson = JSON.stringify(prepared).replace(/<\/script/gi, '<\\/script');
    const safeStdinJson = JSON.stringify(stdin).replace(/<\/script/gi, '<\\/script');

    iframe.srcdoc = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none'; img-src 'none'; style-src 'none'; frame-src 'none';" />
</head>
<body>
<script>
(function () {
  var RUN_ID = ${JSON.stringify(runId)};
  var STDIN_TEXT = ${safeStdinJson};
  function fmt(args) {
    var out = [];
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (typeof a === 'string') out.push(a);
      else if (a instanceof Error) out.push(a.stack || a.message);
      else {
        try { out.push(JSON.stringify(a)); } catch (e) { out.push(String(a)); }
      }
    }
    return out.join(' ');
  }
  function send(type, payload) {
    parent.postMessage(Object.assign({ __pocketJsRunId: RUN_ID, type: type }, payload), '*');
  }
  console.log = function () { send('stdout', { text: fmt(arguments) }); };
  console.info = function () { send('stdout', { text: fmt(arguments) }); };
  console.warn = function () { send('stderr', { text: '[warn] ' + fmt(arguments) }); };
  console.error = function () { send('stderr', { text: fmt(arguments) }); };

  // Block network APIs explicitly in addition to CSP connect-src 'none'
  window.fetch = function () { return Promise.reject(new Error('Network access is disabled during isolated local execution.')); };
  window.XMLHttpRequest = function () { throw new Error('Network access is disabled during isolated local execution.'); };
  window.WebSocket = function () { throw new Error('Network access is disabled during isolated local execution.'); };

  var fsShim = {
    readFileSync: function (fd) {
      if (fd === 0 || fd === '/dev/stdin') return STDIN_TEXT;
      throw new Error('Filesystem access outside stdin is disabled in offline sandbox.');
    },
  };
  var processShim = {
    stdin: { read: function () { return STDIN_TEXT; } },
    stdout: { write: function (s) { send('stdout', { text: String(s).replace(/\\n$/, '') }); } },
    stderr: { write: function (s) { send('stderr', { text: String(s).replace(/\\n$/, '') }); } },
  };
  var stdinLines = STDIN_TEXT.replace(/\\r\\n/g, '\\n').split('\\n');
  var stdinIdx = 0;
  function readStdin() { return STDIN_TEXT; }
  function promptLine() { return stdinIdx < stdinLines.length ? stdinLines[stdinIdx++] : ''; }

  var userCode = ${safeCodeJson};
  try {
    var fn = new Function('fs', 'process', 'stdin', 'readStdin', 'promptLine', userCode);
    var result = fn(fsShim, processShim, STDIN_TEXT, readStdin, promptLine);
    if (result && typeof result.then === 'function') {
      result.then(
        function () { send('done', { exitCode: 0, errorLine: null }); },
        function (err) {
          send('stderr', { text: (err && (err.stack || err.message)) ? String(err.stack || err.message) : String(err) });
          send('done', { exitCode: 1, errorLine: null });
        }
      );
    } else {
      send('done', { exitCode: 0, errorLine: null });
    }
  } catch (err) {
    var msg = (err && (err.stack || err.message)) ? String(err.stack || err.message) : String(err);
    var lineMatch = msg.match(/<anonymous>:(\\d+):/);
    var errLine = lineMatch ? Math.max(1, Number(lineMatch[1]) - 2) : null;
    send('stderr', { text: msg });
    send('done', { exitCode: 1, errorLine: errLine });
  }
})();
</script>
</body>
</html>`;

    document.body.appendChild(iframe);
  });
}

export async function runJavaScriptLocally(
  code: string,
  stdin = '',
  language: LanguageId = 'javascript',
  compileDurationMs = 0,
): Promise<ExecutionResponse> {
  const run = await runJavaScriptSingle(code, stdin);
  return {
    language,
    compileError: null,
    compileErrorLine: null,
    compileDurationMs,
    run,
  };
}

export async function runJavaScriptTestsLocally(
  code: string,
  testCases: TestCase[],
  language: LanguageId = 'javascript',
  compileDurationMs = 0,
): Promise<ExecutionResponse> {
  const testResults: TestCaseResult[] = [];
  for (const tc of testCases) {
    const single = await runJavaScriptSingle(code, tc.stdin);
    const passed =
      single.exitCode === 0 &&
      !single.timedOut &&
      normalizeOutput(single.stdout) === normalizeOutput(tc.expectedOutput);
    testResults.push({
      ...single,
      id: tc.id,
      name: tc.name,
      stdin: tc.stdin,
      expectedOutput: tc.expectedOutput,
      passed,
    });
  }
  return {
    language,
    compileError: null,
    compileErrorLine: null,
    compileDurationMs,
    testResults,
  };
}
