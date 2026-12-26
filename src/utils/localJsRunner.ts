import type { ExecutionResponse } from '../shared/types';

/**
 * Executes JavaScript 100% locally on-device inside an isolated sandboxed iframe
 * with external network requests blocked via Content-Security-Policy (connect-src 'none').
 */
export function runJavaScriptLocally(code: string, timeoutMs = 4500): Promise<ExecutionResponse> {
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
        language: 'javascript',
        compileError: null,
        compileErrorLine: null,
        compileDurationMs: 0,
        run: {
          stdout: stdoutLines.join('\n'),
          stderr: stderrLines.join('\n'),
          exitCode: opts.timedOut ? null : opts.exitCode,
          signal: opts.timedOut ? 'TIMEOUT' : null,
          timedOut: Boolean(opts.timedOut),
          outputTruncated: false,
          durationMs,
          errorLine: opts.errorLine ?? null,
        },
      });
    };

    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || data.__akisJsRunId !== runId) return;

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

    const safeCodeJson = JSON.stringify(code).replace(/<\/script/gi, '<\\/script');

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
    parent.postMessage(Object.assign({ __akisJsRunId: RUN_ID, type: type }, payload), '*');
  }
  console.log = function () { send('stdout', { text: fmt(arguments) }); };
  console.info = function () { send('stdout', { text: fmt(arguments) }); };
  console.warn = function () { send('stderr', { text: '[warn] ' + fmt(arguments) }); };
  console.error = function () { send('stderr', { text: fmt(arguments) }); };

  // Block network APIs explicitly in addition to CSP connect-src 'none'
  window.fetch = function () { return Promise.reject(new Error('Network access is disabled during isolated local execution.')); };
  window.XMLHttpRequest = function () { throw new Error('Network access is disabled during isolated local execution.'); };
  window.WebSocket = function () { throw new Error('Network access is disabled during isolated local execution.'); };

  var userCode = ${safeCodeJson};
  try {
    var fn = new Function(userCode);
    var result = fn();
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
