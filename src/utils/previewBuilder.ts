import type { LanguageId } from '../shared/types';

function escapeScriptClose(source: string): string {
  return source.replace(/<\/script/gi, '<\\/script');
}

const SANDBOX_CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none';" />`;

function buildConsoleBridgeScript(): string {
  return `
${SANDBOX_CSP_META}
<script>
(function () {
  function serialize(arg) {
    if (typeof arg === 'string') return arg;
    if (arg instanceof Error) return arg.stack || arg.message || String(arg);
    try {
      return JSON.stringify(arg, null, 2);
    } catch (e) {
      return String(arg);
    }
  }
  function emit(level, args, line) {
    try {
      window.parent.postMessage({
        type: 'codebench-preview-console',
        level: level,
        message: Array.prototype.map.call(args, serialize).join(' '),
        line: typeof line === 'number' ? line : null
      }, '*');
    } catch (e) {}
  }
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    var original = console[level];
    console[level] = function () {
      emit(level, arguments);
      if (original) original.apply(console, arguments);
    };
  });
  // Block external network APIs during isolated user code execution
  window.fetch = function () {
    return Promise.reject(new Error('External network requests are disabled in sandboxed execution.'));
  };
  window.XMLHttpRequest = function () {
    throw new Error('External network requests are disabled in sandboxed execution.');
  };
  window.WebSocket = function () {
    throw new Error('External network requests are disabled in sandboxed execution.');
  };
  window.addEventListener('error', function (event) {
    var msg = event.message || 'Runtime error';
    if (event.lineno) msg += ' (line ' + event.lineno + ')';
    emit('error', [msg], event.lineno || null);
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    emit('error', ['Unhandled Promise Rejection: ' + serialize(reason)], null);
  });
})();
</script>`;
}

export function buildReactSrcDoc(bundleJs: string, theme: 'dark' | 'light'): string {
  const bg = theme === 'dark' ? '#0b1120' : '#ffffff';
  const fg = theme === 'dark' ? '#e2e8f0' : '#0f172a';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body, #root { margin: 0; min-height: 100%; }
    body {
      background: ${bg};
      color: ${fg};
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      -webkit-font-smoothing: antialiased;
    }
  </style>
  ${buildConsoleBridgeScript()}
</head>
<body>
  <div id="root"></div>
  <script>${escapeScriptClose(bundleJs)}</script>
</body>
</html>`;
}

export function buildHtmlSrcDoc(htmlCode: string): string {
  const bridge = buildConsoleBridgeScript();
  if (/<head[\s>]/i.test(htmlCode)) {
    return htmlCode.replace(/<head([^>]*)>/i, `<head$1>${bridge}`);
  }
  if (/<html[\s>]/i.test(htmlCode)) {
    return htmlCode.replace(/<html([^>]*)>/i, `<html$1><head>${bridge}</head>`);
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${bridge}
</head>
<body>
${htmlCode}
</body>
</html>`;
}

export function buildCssSrcDoc(cssCode: string): string {
  const safeCss = cssCode.replace(/<\/style/gi, '<\\/style');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${buildConsoleBridgeScript()}
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
  </style>
  <style>${safeCss}</style>
</head>
<body>
  <div class="stage">
    <header class="topbar">
      <div class="brand">Studio Grid</div>
      <nav class="nav">
        <a href="#features" onclick="return false">Features</a>
        <a href="#pricing" onclick="return false">Pricing</a>
        <a href="#docs" onclick="return false">Docs</a>
      </nav>
      <button class="btn-primary" type="button" onclick="console.log('Primary CTA clicked')">Get Started</button>
    </header>

    <section class="hero">
      <h1>Craft responsive layouts and motion in pure CSS</h1>
      <p>Edit the stylesheet on the left to restyle this live interactive page, cards, typography, and hover transitions.</p>
      <div class="actions">
        <button class="btn-primary" type="button" onclick="console.log('Launch pressed')">Launch Demo</button>
        <button class="btn-secondary" type="button" onclick="console.log('Inspect pressed')">Inspect Grid</button>
      </div>
    </section>

    <section class="cards">
      <article class="card">
        <h3>Flexbox &amp; Grid</h3>
        <p>Test responsive columns, spacing math, and alignment cleanly.</p>
      </article>
      <article class="card">
        <h3>Keyframe Motion</h3>
        <p>Prototype smooth transitions, transforms, and micro-interactions.</p>
      </article>
      <article class="card">
        <h3>Custom Properties</h3>
        <p>Experiment with theme tokens, palettes, and typography scales.</p>
      </article>
    </section>
  </div>
</body>
</html>`;
}

export function buildCanvasGameSrcDoc(jsCode: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #090e1a;
      color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
    }
    canvas#game {
      display: block;
      width: 100%;
      height: 100%;
      outline: none;
    }
  </style>
  ${buildConsoleBridgeScript()}
</head>
<body>
  <canvas id="game" tabindex="0"></canvas>
  <script>
  (function () {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const keys = Object.create(null);
    const mouse = { x: 0, y: 0, down: false };
    let width = window.innerWidth;
    let height = window.innerHeight;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    window.addEventListener('keydown', function (e) {
      keys[e.key] = true;
      keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) {
      keys[e.key] = false;
      keys[e.code] = false;
    });
    canvas.addEventListener('pointermove', function (e) {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    });
    canvas.addEventListener('pointerdown', function () {
      mouse.down = true;
      canvas.focus();
    });
    window.addEventListener('pointerup', function () {
      mouse.down = false;
    });

    window.canvas = canvas;
    window.ctx = ctx;
    window.keys = keys;
    window.mouse = mouse;
    Object.defineProperty(window, 'width', { get: function () { return width; } });
    Object.defineProperty(window, 'height', { get: function () { return height; } });
  })();
  </script>
  <script>
  try {
${escapeScriptClose(jsCode)}
  } catch (err) {
    console.error(err);
  }
  </script>
</body>
</html>`;
}

export function buildGlslSrcDoc(fragmentCode: string): string {
  const serializedFrag = JSON.stringify(fragmentCode);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body, canvas {
      margin: 0;
      width: 100%;
      height: 100%;
      display: block;
      overflow: hidden;
      background: #090e1a;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    #err {
      display: none;
      position: fixed;
      inset: 16px;
      padding: 16px;
      background: rgba(28, 16, 21, 0.94);
      border: 1px solid #7f1d1d;
      color: #fca5a5;
      border-radius: 8px;
      font-size: 12px;
      white-space: pre-wrap;
      overflow: auto;
    }
  </style>
  ${buildConsoleBridgeScript()}
</head>
<body>
  <canvas id="glcanvas"></canvas>
  <pre id="err"></pre>
  <script>
  (function () {
    const canvas = document.getElementById('glcanvas');
    const errEl = document.getElementById('err');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');

    function showError(msg, line) {
      errEl.style.display = 'block';
      errEl.textContent = msg;
      try {
        window.parent.postMessage({
          type: 'codebench-preview-console',
          level: 'error',
          message: msg,
          line: line || null
        }, '*');
      } catch (e) {}
    }

    if (!gl) {
      showError('WebGL is not available in this browser context.');
      return;
    }

    const vertSrc = 'attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }';
    const fragSrc = ${serializedFrag};

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) || 'Shader compilation failed.';
        const match = log.match(/ERROR:\\s*\\d+:(\\d+):/);
        const line = match ? parseInt(match[1], 10) : null;
        showError('GLSL Compile Error:\\n' + log, line);
        return null;
      }
      return shader;
    }

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      showError('WebGL Link Error:\\n' + gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uMouse = gl.getUniformLocation(program, 'u_mouse');

    let mouseX = 0;
    let mouseY = 0;
    canvas.addEventListener('pointermove', function (e) {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      mouseX = (e.clientX - rect.left) * dpr;
      mouseY = (rect.height - (e.clientY - rect.top)) * dpr;
    });

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    function render(now) {
      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, (now - start) / 1000);
      if (uMouse) gl.uniform2f(uMouse, mouseX, mouseY);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  })();
  </script>
</body>
</html>`;
}

export function buildSvgSrcDoc(svgCode: string, theme: 'dark' | 'light'): string {
  const bg = theme === 'dark' ? '#0b1120' : '#f8fafc';
  const dot = theme === 'dark' ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.1)';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body {
      margin: 0;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      box-sizing: border-box;
      background-color: ${bg};
      background-image: radial-gradient(${dot} 1px, transparent 1px);
      background-size: 20px 20px;
    }
    svg {
      max-width: 100%;
      max-height: 100%;
      height: auto;
      display: block;
    }
  </style>
  ${buildConsoleBridgeScript()}
</head>
<body>
${svgCode}
</body>
</html>`;
}

export function isPreviewLanguage(language: LanguageId): boolean {
  return (
    language === 'jsx' ||
    language === 'react' ||
    language === 'html' ||
    language === 'css' ||
    language === 'canvas' ||
    language === 'glsl' ||
    language === 'svg'
  );
}
