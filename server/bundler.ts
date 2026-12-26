import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import type { BundlePreviewResponse } from '../src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const NODE_MODULES_DIR = path.resolve(PROJECT_ROOT, 'node_modules');

const ALLOWED_USER_PACKAGES = new Set([
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'lucide-react',
]);

const ENTRY_BOOTSTRAP = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as UserModule from 'virtual:user-app';

class PreviewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error(error?.message || String(error));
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
            border: '1px solid #7f1d1d',
            borderRadius: '8px',
            margin: '16px',
            fontSize: '13px',
            whiteSpace: 'pre-wrap',
          },
        },
        'React Render Error: ' + (this.state.error?.message || String(this.state.error))
      );
    }
    return this.props.children;
  }
}

const Component = UserModule.default || UserModule.App;
const rootEl = document.getElementById('root');

if (rootEl) {
  if (typeof Component === 'function') {
    createRoot(rootEl).render(
      React.createElement(
        PreviewErrorBoundary,
        null,
        React.createElement(Component)
      )
    );
  } else if (React.isValidElement(Component)) {
    createRoot(rootEl).render(
      React.createElement(PreviewErrorBoundary, null, Component)
    );
  } else if (!rootEl.hasChildNodes()) {
    console.warn('Export a default React component (e.g. export default function App() { ... }) to render in Preview.');
  }
}
`;

export async function bundleReactPreview(
  userCode: string,
  loader: 'jsx' | 'tsx' = 'tsx',
): Promise<BundlePreviewResponse> {
  const start = performance.now();
  const virtualFilename = loader === 'jsx' ? 'App.jsx' : 'App.tsx';

  const importGuardPlugin: esbuild.Plugin = {
    name: 'codebench-import-guard',
    setup(build) {
      build.onResolve({ filter: /^virtual:user-app$/ }, () => ({
        path: virtualFilename,
        namespace: 'codebench-user',
      }));

      build.onLoad({ filter: /.*/, namespace: 'codebench-user' }, () => ({
        contents: userCode,
        loader,
        resolveDir: PROJECT_ROOT,
      }));

      build.onResolve({ filter: /.*/ }, (args) => {
        // Allow entry & internal node_modules resolution
        if (args.kind === 'entry-point') return null;

        const isFromNodeModules =
          args.importer.startsWith(NODE_MODULES_DIR + path.sep) ||
          args.importer === NODE_MODULES_DIR;

        if (isFromNodeModules) {
          return null;
        }

        // Strict allowlist for user code imports
        if (ALLOWED_USER_PACKAGES.has(args.path)) {
          return null;
        }

        return {
          errors: [
            {
              text: `Import "${args.path}" is not allowed in the browser preview sandbox. Allowed packages: react, react-dom, lucide-react.`,
            },
          ],
        };
      });
    },
  };

  try {
    const result = await esbuild.build({
      stdin: {
        contents: ENTRY_BOOTSTRAP,
        resolveDir: PROJECT_ROOT,
        sourcefile: '__entry__.tsx',
        loader: 'tsx',
      },
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: ['es2020'],
      jsx: 'automatic',
      define: {
        'process.env.NODE_ENV': '"development"',
      },
      plugins: [importGuardPlugin],
      logLevel: 'silent',
    });

    const output = result.outputFiles?.[0]?.text ?? '';
    return {
      bundle: output,
      error: null,
      errorLine: null,
      durationMs: Math.max(1, Math.round(performance.now() - start)),
    };
  } catch (err) {
    const durationMs = Math.max(1, Math.round(performance.now() - start));
    const buildErr = err as esbuild.BuildFailure;
    if (buildErr && Array.isArray(buildErr.errors) && buildErr.errors.length > 0) {
      const first = buildErr.errors[0];
      const line =
        first.location?.file?.includes(virtualFilename) &&
        typeof first.location.line === 'number'
          ? first.location.line
          : null;
      const formatted = buildErr.errors
        .map((e) => {
          const loc =
            e.location && e.location.file
              ? `${path.basename(e.location.file)}:${e.location.line}:${e.location.column}: `
              : '';
          return `${loc}${e.text}`;
        })
        .join('\n');

      return {
        bundle: null,
        error: formatted,
        errorLine: line,
        durationMs,
      };
    }

    return {
      bundle: null,
      error: `Failed to compile React ${loader.toUpperCase()} code.`,
      errorLine: null,
      durationMs,
    };
  }
}
