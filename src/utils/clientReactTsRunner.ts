import { buildReactSrcDoc } from './previewBuilder';
import { runJavaScriptLocally, runJavaScriptTestsLocally } from './localJsRunner';
import type { ExecutionResponse, TestCase } from '../shared/types';

interface BundledReactEngines {
  babelJs: string;
  reactJs: string;
  reactDomJs: string;
}

let cachedEnginesPromise: Promise<BundledReactEngines> | null = null;

async function fetchOfflineAssetText(relativePath: string): Promise<string> {
  const resolvedUrl =
    typeof window !== 'undefined'
      ? new URL(relativePath, window.location.href).toString()
      : relativePath;
  const res = await fetch(resolvedUrl, { cache: 'force-cache' });
  if (!res.ok) {
    throw new Error(`Could not load bundled offline engine ${relativePath} (HTTP ${res.status}).`);
  }
  const text = await res.text();
  if (text.trimStart().startsWith('<!doctype') || text.trimStart().startsWith('<html')) {
    throw new Error(
      `Bundled engine ${relativePath} is invalid (received HTML instead of JavaScript).`,
    );
  }
  return text;
}

export function loadBundledReactEngines(): Promise<BundledReactEngines> {
  if (!cachedEnginesPromise) {
    cachedEnginesPromise = Promise.all([
      fetchOfflineAssetText('./runtimes/react/babel.min.js'),
      fetchOfflineAssetText('./runtimes/react/react.production.min.js'),
      fetchOfflineAssetText('./runtimes/react/react-dom.production.min.js'),
    ]).then(([babelJs, reactJs, reactDomJs]) => ({ babelJs, reactJs, reactDomJs }));
  }
  return cachedEnginesPromise;
}

interface BabelWorkerResponse {
  id: number;
  code: string | null;
  error: string | null;
  errorLine: number | null;
}

let babelWorkerInstance: Worker | null = null;
let babelWorkerInitPromise: Promise<Worker> | null = null;
let nextBabelReqId = 1;
const pendingBabelRequests = new Map<
  number,
  { resolve: (res: BabelWorkerResponse) => void; reject: (err: Error) => void }
>();

async function getBabelWorker(): Promise<Worker> {
  if (babelWorkerInstance) return babelWorkerInstance;
  if (babelWorkerInitPromise) return babelWorkerInitPromise;

  babelWorkerInitPromise = (async () => {
    const { babelJs } = await loadBundledReactEngines();
    const workerSource = `
      // Isolate transpiler worker from external network access
      self.fetch = function () { return Promise.reject(new Error('Network disabled in offline compiler.')); };
      self.XMLHttpRequest = function () { throw new Error('Network disabled in offline compiler.'); };
      self.WebSocket = function () { throw new Error('Network disabled in offline compiler.'); };

      ${babelJs}

      self.onmessage = function (ev) {
        var msg = ev.data;
        if (!msg || typeof msg.id !== 'number') return;
        try {
          var presets = [];
          if (msg.mode === 'jsx') {
            presets = [['react', { runtime: 'classic' }]];
          } else if (msg.mode === 'tsx') {
            presets = [['typescript', { isTSX: true, allExtensions: true }], ['react', { runtime: 'classic' }]];
          } else {
            presets = [['typescript', { isTSX: false, allExtensions: true }]];
          }
          var plugins = msg.mode === 'ts' ? [] : ['transform-modules-commonjs'];
          var result = self.Babel.transform(msg.code, {
            filename: msg.filename || 'App.tsx',
            presets: presets,
            plugins: plugins,
            retainLines: true,
          });
          self.postMessage({ id: msg.id, code: result.code || '', error: null, errorLine: null });
        } catch (err) {
          var message = err && err.message ? String(err.message) : String(err);
          var line = err && err.loc && typeof err.loc.line === 'number' ? err.loc.line : null;
          if (line === null) {
            var m = message.match(/\\((\\d+):\\d+\\)/);
            if (m) line = Number(m[1]);
          }
          self.postMessage({ id: msg.id, code: null, error: message, errorLine: line });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);

    worker.onmessage = (ev: MessageEvent<BabelWorkerResponse>) => {
      const data = ev.data;
      const entry = pendingBabelRequests.get(data.id);
      if (!entry) return;
      pendingBabelRequests.delete(data.id);
      entry.resolve(data);
    };

    worker.onerror = (ev) => {
      const err = new Error(ev.message || 'Offline Babel transpiler worker failed.');
      for (const [, pending] of pendingBabelRequests) {
        pending.reject(err);
      }
      pendingBabelRequests.clear();
      babelWorkerInstance = null;
      babelWorkerInitPromise = null;
    };

    babelWorkerInstance = worker;
    return worker;
  })();

  return babelWorkerInitPromise;
}

async function transpileWithBundledBabel(
  mode: 'jsx' | 'tsx' | 'ts',
  code: string,
  filename: string,
): Promise<{ code: string | null; error: string | null; errorLine: number | null; durationMs: number }> {
  const start = performance.now();
  const worker = await getBabelWorker();
  const id = nextBabelReqId++;

  const response = await new Promise<BabelWorkerResponse>((resolve, reject) => {
    pendingBabelRequests.set(id, { resolve, reject });
    worker.postMessage({ id, mode, code, filename });
  });

  return {
    code: response.code,
    error: response.error,
    errorLine: response.errorLine,
    durationMs: Math.max(1, Math.round(performance.now() - start)),
  };
}

/**
 * Offline lucide-react icon shim injected into the sandboxed React preview iframe
 * so starter templates and beginner React apps render crisp vector icons with zero network calls.
 */
const OFFLINE_LUCIDE_SHIM_JS = `
(function () {
  var React = globalThis.React;
  var ICON_PATHS = {
    RotateCcw: [
      ['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }],
      ['path', { d: 'M3 3v5h5' }]
    ],
    Trophy: [
      ['path', { d: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6' }],
      ['path', { d: 'M18 9h1.5a2.5 2.5 0 0 0 0-5H18' }],
      ['path', { d: 'M4 22h16' }],
      ['path', { d: 'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22' }],
      ['path', { d: 'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22' }],
      ['path', { d: 'M18 2H6v7a6 6 0 0 0 12 0V2Z' }]
    ],
    Timer: [
      ['line', { x1: '10', x2: '14', y1: '2', y2: '2' }],
      ['line', { x1: '12', x2: '15', y1: '14', y2: '11' }],
      ['circle', { cx: '12', cy: '14', r: '8' }]
    ],
    Play: [['polygon', { points: '6 3 20 12 6 21 6 3' }]],
    Pause: [
      ['rect', { x: '6', y: '4', width: '4', height: '16' }],
      ['rect', { x: '14', y: '4', width: '4', height: '16' }]
    ],
    Square: [['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }]],
    Check: [['path', { d: 'M20 6 9 17l-5-5' }]],
    X: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
    Plus: [['path', { d: 'M5 12h14' }], ['path', { d: 'M12 5v14' }]],
    Minus: [['path', { d: 'M5 12h14' }]],
    Heart: [['path', { d: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z' }]],
    Star: [['polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }]],
    Zap: [['polygon', { points: '13 2 3 14 12 14 11 22 21 10 12 10 13 2' }]],
    RefreshCw: [
      ['path', { d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8' }],
      ['path', { d: 'M21 3v5h-5' }],
      ['path', { d: 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16' }],
      ['path', { d: 'M8 16H3v5' }]
    ],
    Trash2: [
      ['path', { d: 'M3 6h18' }],
      ['path', { d: 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' }],
      ['path', { d: 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' }]
    ],
    Search: [
      ['circle', { cx: '11', cy: '11', r: '8' }],
      ['path', { d: 'm21 21-4.3-4.3' }]
    ],
    Sun: [
      ['circle', { cx: '12', cy: '12', r: '4' }],
      ['path', { d: 'M12 2v2' }], ['path', { d: 'M12 20v2' }],
      ['path', { d: 'm4.93 4.93 1.41 1.41' }], ['path', { d: 'm17.66 17.66 1.41 1.41' }],
      ['path', { d: 'M2 12h2' }], ['path', { d: 'M20 12h2' }],
      ['path', { d: 'm6.34 17.66-1.41 1.41' }], ['path', { d: 'm19.07 4.93-1.41 1.41' }]
    ],
    Moon: [['path', { d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' }]],
    Sparkles: [['path', { d: 'm12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z' }]],
    ArrowUp: [['path', { d: 'm5 12 7-7 7 7' }], ['path', { d: 'M12 19V5' }]],
    ArrowDown: [['path', { d: 'M12 5v14' }], ['path', { d: 'm19 12-7 7-7-7' }]],
    ArrowLeft: [['path', { d: 'm12 19-7-7 7-7' }], ['path', { d: 'M19 12H5' }]],
    ArrowRight: [['path', { d: 'M5 12h14' }], ['path', { d: 'm12 5 7 7-7 7' }]],
  };

  function makeIcon(name) {
    var shapes = ICON_PATHS[name] || [['circle', { cx: '12', cy: '12', r: '8' }]];
    return function LucideOfflineIcon(props) {
      var p = props || {};
      var size = p.size || 20;
      var color = p.color || 'currentColor';
      var strokeWidth = p.strokeWidth || 2;
      var rest = Object.assign({}, p);
      delete rest.size;
      delete rest.color;
      delete rest.strokeWidth;
      return React.createElement(
        'svg',
        Object.assign(
          {
            xmlns: 'http://www.w3.org/2000/svg',
            width: size,
            height: size,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: color,
            strokeWidth: strokeWidth,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          },
          rest,
        ),
        shapes.map(function (entry, idx) {
          return React.createElement(entry[0], Object.assign({ key: idx }, entry[1]));
        }),
      );
    };
  }

  globalThis.__PocketLucide = new Proxy(
    {},
    {
      get: function (_target, prop) {
        if (prop === '__esModule') return true;
        if (typeof prop !== 'string') return undefined;
        return makeIcon(prop);
      },
    },
  );
})();
`;

export interface ClientReactPreviewResult {
  srcDoc: string | null;
  error: string | null;
  errorLine: number | null;
  durationMs: number;
}

/**
 * Compiles React JSX (.jsx) or React TSX (.tsx) 100% client-side using the bundled offline
 * /runtimes/react/babel.min.js, react.production.min.js, and react-dom.production.min.js engines.
 */
export async function compileReactPreviewClientSide(
  language: 'jsx' | 'react',
  code: string,
  theme: 'dark' | 'light',
): Promise<ClientReactPreviewResult> {
  const mode = language === 'jsx' ? 'jsx' : 'tsx';
  const filename = language === 'jsx' ? 'App.jsx' : 'App.tsx';

  const [{ reactJs, reactDomJs }, compiled] = await Promise.all([
    loadBundledReactEngines(),
    transpileWithBundledBabel(mode, code, filename),
  ]);

  if (compiled.error || compiled.code === null) {
    return {
      srcDoc: null,
      error: compiled.error || 'Failed to compile React component.',
      errorLine: compiled.errorLine,
      durationMs: compiled.durationMs,
    };
  }

  const runtimeBundle = `
${reactJs}
;
${reactDomJs}
;
${OFFLINE_LUCIDE_SHIM_JS}
;
(function () {
  var React = globalThis.React;
  var ReactDOM = globalThis.ReactDOM;
  var module = { exports: {} };
  var exports = module.exports;

  function require(specifier) {
    if (specifier === 'react') {
      return Object.assign({ __esModule: true, default: React }, React);
    }
    if (specifier === 'react-dom' || specifier === 'react-dom/client') {
      return Object.assign({ __esModule: true, default: ReactDOM }, ReactDOM);
    }
    if (specifier === 'lucide-react') {
      return globalThis.__PocketLucide;
    }
    throw new Error('Offline module "' + specifier + '" is not bundled. Available offline modules: react, react-dom/client, lucide-react.');
  }

  try {
    (function (require, module, exports, React) {
${compiled.code}
    })(require, module, exports, React);

    var UserApp = module.exports && (module.exports.default || module.exports.App || (typeof module.exports === 'function' ? module.exports : null));
    var mountEl = document.getElementById('root');
    if (!UserApp) {
      throw new Error('Export a default React component (e.g. export default function App() { ... }).');
    }

    class PreviewErrorBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null };
      }
      static getDerivedStateFromError(error) {
        return { error: error };
      }
      componentDidCatch(error) {
        console.error(error && (error.stack || error.message) ? (error.stack || error.message) : String(error));
      }
      render() {
        if (this.state.error) {
          return React.createElement(
            'div',
            {
              style: {
                padding: '20px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                color: '#fca5a5',
                background: '#1c1015',
                minHeight: '100vh',
                whiteSpace: 'pre-wrap',
                fontSize: '13px',
              },
            },
            'Runtime Error:\\n\\n' + (this.state.error.message || String(this.state.error)),
          );
        }
        return this.props.children;
      }
    }

    ReactDOM.createRoot(mountEl).render(
      React.createElement(PreviewErrorBoundary, null, React.createElement(UserApp)),
    );
  } catch (err) {
    console.error(err && (err.stack || err.message) ? (err.stack || err.message) : String(err));
    var el = document.getElementById('root');
    if (el) {
      el.innerHTML = '';
      var pre = document.createElement('pre');
      pre.style.cssText = 'padding:20px;margin:0;color:#fca5a5;background:#1c1015;min-height:100vh;white-space:pre-wrap;font:13px ui-monospace,monospace;';
      pre.textContent = 'Render Error:\\n\\n' + (err && err.message ? err.message : String(err));
      el.appendChild(pre);
    }
  }
})();
`;

  return {
    srcDoc: buildReactSrcDoc(runtimeBundle, theme),
    error: null,
    errorLine: null,
    durationMs: compiled.durationMs,
  };
}

/**
 * Transpiles TypeScript (.ts) offline using bundled /runtimes/react/babel.min.js
 * and executes it inside the network-isolated sandboxed iframe.
 */
export async function runTypeScriptLocally(
  code: string,
  stdin = '',
): Promise<ExecutionResponse> {
  const compiled = await transpileWithBundledBabel('ts', code, 'main.ts');
  if (compiled.error || compiled.code === null) {
    return {
      language: 'typescript',
      compileError: compiled.error || 'TypeScript compilation failed.',
      compileErrorLine: compiled.errorLine,
      compileDurationMs: compiled.durationMs,
    };
  }
  return runJavaScriptLocally(compiled.code, stdin, 'typescript', compiled.durationMs);
}

export async function runTypeScriptTestsLocally(
  code: string,
  testCases: TestCase[],
): Promise<ExecutionResponse> {
  const compiled = await transpileWithBundledBabel('ts', code, 'main.ts');
  if (compiled.error || compiled.code === null) {
    return {
      language: 'typescript',
      compileError: compiled.error || 'TypeScript compilation failed.',
      compileErrorLine: compiled.errorLine,
      compileDurationMs: compiled.durationMs,
    };
  }
  return runJavaScriptTestsLocally(compiled.code, testCases, 'typescript', compiled.durationMs);
}
