import type { CodeFile, LanguageId, LanguageMode, StarterTemplate } from '../shared/types';

export interface LanguageMeta {
  id: LanguageId;
  label: string;
  shortLabel: string;
  extension: string;
  defaultFilename: string;
  defaultVersion: string;
  mode: LanguageMode;
}

export const LANGUAGES: LanguageMeta[] = [
  // Web & Game Languages (Live Browser Preview)
  {
    id: 'jsx',
    label: 'React JSX',
    shortLabel: 'JSX',
    extension: '.jsx',
    defaultFilename: 'App.jsx',
    defaultVersion: 'React 19 · JSX',
    mode: 'preview',
  },
  {
    id: 'react',
    label: 'React TSX',
    shortLabel: 'TSX',
    extension: '.tsx',
    defaultFilename: 'App.tsx',
    defaultVersion: 'React 19 · TSX',
    mode: 'preview',
  },
  {
    id: 'html',
    label: 'HTML',
    shortLabel: 'HTML',
    extension: '.html',
    defaultFilename: 'index.html',
    defaultVersion: 'HTML5 Live',
    mode: 'preview',
  },
  {
    id: 'css',
    label: 'CSS',
    shortLabel: 'CSS',
    extension: '.css',
    defaultFilename: 'styles.css',
    defaultVersion: 'CSS3 Studio',
    mode: 'preview',
  },
  {
    id: 'canvas',
    label: 'Canvas Game',
    shortLabel: '2D',
    extension: '.game.js',
    defaultFilename: 'game.game.js',
    defaultVersion: 'HTML5 Canvas 2D',
    mode: 'preview',
  },
  {
    id: 'glsl',
    label: 'GLSL Shader',
    shortLabel: 'GLSL',
    extension: '.glsl',
    defaultFilename: 'shader.glsl',
    defaultVersion: 'WebGL Fragment',
    mode: 'preview',
  },
  {
    id: 'svg',
    label: 'SVG',
    shortLabel: 'SVG',
    extension: '.svg',
    defaultFilename: 'graphic.svg',
    defaultVersion: 'SVG Vector',
    mode: 'preview',
  },

  // Systems, Scripting & Data Languages (CLI Runner + Test Cases)
  {
    id: 'python',
    label: 'Python',
    shortLabel: 'PY',
    extension: '.py',
    defaultFilename: 'main.py',
    defaultVersion: 'Python 3',
    mode: 'cli',
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    shortLabel: 'JS',
    extension: '.js',
    defaultFilename: 'main.js',
    defaultVersion: 'Node 22',
    mode: 'cli',
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    shortLabel: 'TS',
    extension: '.ts',
    defaultFilename: 'main.ts',
    defaultVersion: 'Node 22 TS',
    mode: 'cli',
  },
  {
    id: 'cpp',
    label: 'C++',
    shortLabel: 'C++',
    extension: '.cpp',
    defaultFilename: 'main.cpp',
    defaultVersion: 'C++17',
    mode: 'cli',
  },
  {
    id: 'c',
    label: 'C',
    shortLabel: 'C',
    extension: '.c',
    defaultFilename: 'main.c',
    defaultVersion: 'C11',
    mode: 'cli',
  },
  {
    id: 'sql',
    label: 'SQL',
    shortLabel: 'SQL',
    extension: '.sql',
    defaultFilename: 'query.sql',
    defaultVersion: 'SQLite 3',
    mode: 'cli',
  },
  {
    id: 'lua',
    label: 'Lua',
    shortLabel: 'LUA',
    extension: '.lua',
    defaultFilename: 'main.lua',
    defaultVersion: 'Lua 5.3',
    mode: 'cli',
  },
  {
    id: 'bash',
    label: 'Bash',
    shortLabel: 'SH',
    extension: '.sh',
    defaultFilename: 'script.sh',
    defaultVersion: 'Bash 5',
    mode: 'cli',
  },
  {
    id: 'perl',
    label: 'Perl',
    shortLabel: 'PL',
    extension: '.pl',
    defaultFilename: 'main.pl',
    defaultVersion: 'Perl 5',
    mode: 'cli',
  },
  {
    id: 'awk',
    label: 'AWK',
    shortLabel: 'AWK',
    extension: '.awk',
    defaultFilename: 'filter.awk',
    defaultVersion: 'mawk',
    mode: 'cli',
  },
  {
    id: 'asm',
    label: 'Assembly',
    shortLabel: 'ASM',
    extension: '.s',
    defaultFilename: 'main.s',
    defaultVersion: 'x86-64 GAS',
    mode: 'cli',
  },
];

export const WEB_GAME_LANGUAGES = LANGUAGES.filter((l) => l.mode === 'preview');
export const CLI_LANGUAGES = LANGUAGES.filter((l) => l.mode === 'cli');

const BUILTIN_IDS = new Set<LanguageId>(['html', 'css', 'svg', 'javascript', 'canvas', 'glsl']);
const EXPERIMENTAL_IDS = new Set<LanguageId>(['c', 'cpp', 'bash', 'asm']);

export const BUILTIN_LANGUAGES = LANGUAGES.filter((l) => BUILTIN_IDS.has(l.id));
export const STANDARD_LANGUAGES = LANGUAGES.filter(
  (l) => !BUILTIN_IDS.has(l.id) && !EXPERIMENTAL_IDS.has(l.id),
);
export const EXPERIMENTAL_LANGUAGES = LANGUAGES.filter((l) => EXPERIMENTAL_IDS.has(l.id));

export const LANGUAGE_MAP: Record<LanguageId, LanguageMeta> = LANGUAGES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LanguageId, LanguageMeta>,
);

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'jsx-memory-game',
    title: 'Memory Match Game (JSX)',
    summary: 'Playable React .jsx card matching game with move counter and reset.',
    language: 'jsx',
    filename: 'MemoryGame.jsx',
    code: `import { useState, useEffect } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';

const SYMBOLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function createDeck() {
  const doubled = [...SYMBOLS, ...SYMBOLS].map((symbol, index) => ({
    id: index,
    symbol,
    matched: false,
  }));
  for (let i = doubled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

export default function App() {
  const [cards, setCards] = useState(createDeck);
  const [flipped, setFlipped] = useState([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const matchedPairs = cards.filter((c) => c.matched).length / 2;
  const won = matchedPairs === SYMBOLS.length;

  useEffect(() => {
    if (flipped.length !== 2) return;
    setLocked(true);
    const [firstIdx, secondIdx] = flipped;
    const isMatch = cards[firstIdx].symbol === cards[secondIdx].symbol;

    const timer = setTimeout(() => {
      if (isMatch) {
        setCards((prev) =>
          prev.map((card, idx) =>
            idx === firstIdx || idx === secondIdx ? { ...card, matched: true } : card
          )
        );
      }
      setFlipped([]);
      setLocked(false);
    }, isMatch ? 260 : 680);

    return () => clearTimeout(timer);
  }, [flipped, cards]);

  const handleFlip = (index) => {
    if (locked || cards[index].matched || flipped.includes(index)) return;
    const next = [...flipped, index];
    setFlipped(next);
    if (next.length === 2) setMoves((m) => m + 1);
  };

  const resetGame = () => {
    setCards(createDeck());
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  };

  return (
    <div style={{ minHeight: '100vh', padding: '28px 20px', maxWidth: 460, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Memory Match</h1>
          <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
            Moves: {moves} · Pairs: {matchedPairs}/{SYMBOLS.length}
          </div>
        </div>
        <button
          onClick={resetGame}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid #334155',
            background: '#1e293b',
            color: '#f8fafc',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <RotateCcw size={14} /> Reset
        </button>
      </div>

      {won && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '12px 14px',
            borderRadius: 8,
            background: 'rgba(22, 163, 74, 0.14)',
            border: '1px solid rgba(22, 163, 74, 0.4)',
            color: '#86efac',
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 16,
          }}
        >
          <Trophy size={16} /> Cleared all pairs in {moves} moves!
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {cards.map((card, index) => {
          const revealed = card.matched || flipped.includes(index);
          return (
            <button
              key={card.id}
              onClick={() => handleFlip(index)}
              style={{
                aspectRatio: '1',
                borderRadius: 10,
                border: card.matched ? '1px solid #2563eb' : '1px solid #1e293b',
                background: revealed ? (card.matched ? '#172554' : '#1e293b') : '#0f172a',
                color: revealed ? '#f8fafc' : '#475569',
                fontSize: 24,
                fontWeight: 700,
                cursor: card.matched ? 'default' : 'pointer',
                transition: 'transform 120ms ease, background 150ms ease',
              }}
            >
              {revealed ? card.symbol : '?'}
            </button>
          );
        })}
      </div>
    </div>
  );
}
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'tsx-reaction-bench',
    title: 'Reaction Speed Test (TSX)',
    summary: 'Typed React 19 + TypeScript reaction timer app with best score tracking.',
    language: 'react',
    filename: 'ReactionTest.tsx',
    code: `import { useState, useRef, useEffect } from 'react';
import { Timer, RotateCcw } from 'lucide-react';

type Phase = 'idle' | 'waiting' | 'ready' | 'early' | 'result';

export default function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const readyAtRef = useRef<number>(0);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const startRound = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setPhase('waiting');
    const delay = 1200 + Math.random() * 2200;
    timeoutRef.current = window.setTimeout(() => {
      readyAtRef.current = performance.now();
      setPhase('ready');
    }, delay);
  };

  const handlePadClick = () => {
    if (phase === 'idle' || phase === 'result' || phase === 'early') {
      startRound();
      return;
    }
    if (phase === 'waiting') {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setPhase('early');
      return;
    }
    if (phase === 'ready') {
      const elapsed = Math.round(performance.now() - readyAtRef.current);
      setLastMs(elapsed);
      setHistory((prev) => [elapsed, ...prev].slice(0, 6));
      setPhase('result');
    }
  };

  const bestMs = history.length > 0 ? Math.min(...history) : null;
  const avgMs =
    history.length > 0
      ? Math.round(history.reduce((a, b) => a + b, 0) / history.length)
      : null;

  const padColors: Record<Phase, { bg: string; border: string; label: string; sub: string }> = {
    idle: { bg: '#111c33', border: '#1e293b', label: 'Click to Start', sub: 'Wait for green, then click immediately.' },
    waiting: { bg: '#451a1a', border: '#991b1b', label: 'Wait for Green...', sub: 'Hold steady — do not click early.' },
    ready: { bg: '#14532d', border: '#22c55e', label: 'CLICK NOW!', sub: 'Tap as fast as you can.' },
    early: { bg: '#451a03', border: '#d97706', label: 'Too Early', sub: 'Click to try another round.' },
    result: { bg: '#172554', border: '#3b82f6', label: \`\${lastMs} ms\`, sub: 'Click to run again.' },
  };

  const view = padColors[phase];

  return (
    <div style={{ minHeight: '100vh', padding: '28px 20px', maxWidth: 520, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Timer size={18} color="#60a5fa" />
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Reaction Bench</h1>
        </div>
        {history.length > 0 && (
          <button
            onClick={() => {
              setHistory([]);
              setLastMs(null);
              setPhase('idle');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 6,
              border: '1px solid #334155',
              background: 'transparent',
              color: '#cbd5e1',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={13} /> Clear
          </button>
        )}
      </div>

      <button
        onClick={handlePadClick}
        style={{
          width: '100%',
          height: 240,
          borderRadius: 12,
          border: \`1px solid \${view.border}\`,
          background: view.bg,
          color: '#f8fafc',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          transition: 'background 120ms ease',
        }}
      >
        <span style={{ fontSize: 30, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          {view.label}
        </span>
        <span style={{ fontSize: 13, color: '#cbd5e1' }}>{view.sub}</span>
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 16 }}>
        <div style={{ padding: 14, borderRadius: 10, border: '1px solid #1e293b', background: '#0f172a' }}>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Best Time</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
            {bestMs !== null ? \`\${bestMs} ms\` : '—'}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 10, border: '1px solid #1e293b', background: '#0f172a' }}>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Average ({history.length})</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
            {avgMs !== null ? \`\${avgMs} ms\` : '—'}
          </div>
        </div>
      </div>
    </div>
  );
}
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'html-brick-breaker',
    title: 'Brick Breaker (HTML5 Game)',
    summary: 'Complete HTML + CSS + Canvas arcade brick breaker playable with mouse or arrows.',
    language: 'html',
    filename: 'brick_breaker.html',
    code: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Brick Breaker</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      height: 100%;
      background: #0b1120;
      color: #f8fafc;
      font-family: system-ui, -apple-system, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .hud {
      width: 100%;
      max-width: 520px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      color: #cbd5e1;
    }
    canvas {
      width: 100%;
      max-width: 520px;
      aspect-ratio: 4 / 3;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      display: block;
      cursor: pointer;
    }
    .hint {
      margin-top: 10px;
      font-size: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="hud">
    <strong id="status">Brick Breaker</strong>
    <span id="stats">Score: 0 · Lives: 3</span>
  </div>
  <canvas id="board" width="520" height="390"></canvas>
  <div class="hint">Move mouse or use Left / Right arrows · Click to restart after game over</div>

  <script>
    const canvas = document.getElementById('board');
    const ctx = canvas.getContext('2d');
    const statsEl = document.getElementById('stats');
    const statusEl = document.getElementById('status');

    const W = canvas.width;
    const H = canvas.height;
    const rows = 5;
    const cols = 8;
    const palette = ['#3b82f6', '#0ea5e9', '#14b8a6', '#f59e0b', '#f97316'];

    let paddle, ball, bricks, score, lives, state;
    const keys = { left: false, right: false };

    function init() {
      paddle = { w: 92, h: 12, x: (W - 92) / 2, y: H - 28, speed: 6 };
      ball = { x: W / 2, y: H - 46, r: 7, vx: 3.4, vy: -3.8 };
      score = 0;
      lives = 3;
      state = 'playing';
      bricks = [];
      const pad = 8;
      const bw = (W - pad * (cols + 1)) / cols;
      const bh = 20;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bricks.push({
            x: pad + c * (bw + pad),
            y: 36 + r * (bh + pad),
            w: bw,
            h: bh,
            color: palette[r % palette.length],
            alive: true,
          });
        }
      }
      statusEl.textContent = 'Brick Breaker';
      updateHud();
    }

    function updateHud() {
      statsEl.textContent = \`Score: \${score} · Lives: \${lives}\`;
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.key === ' ' && state !== 'playing') init();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    });
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = W / rect.width;
      const mx = (e.clientX - rect.left) * scaleX;
      paddle.x = Math.max(0, Math.min(W - paddle.w, mx - paddle.w / 2));
    });
    canvas.addEventListener('click', () => {
      if (state !== 'playing') init();
    });

    function step() {
      ctx.clearRect(0, 0, W, H);

      if (state === 'playing') {
        if (keys.left) paddle.x = Math.max(0, paddle.x - paddle.speed);
        if (keys.right) paddle.x = Math.min(W - paddle.w, paddle.x + paddle.speed);

        ball.x += ball.vx;
        ball.y += ball.vy;

        if (ball.x - ball.r < 0 || ball.x + ball.r > W) ball.vx *= -1;
        if (ball.y - ball.r < 0) ball.vy *= -1;

        if (
          ball.vy > 0 &&
          ball.y + ball.r >= paddle.y &&
          ball.y - ball.r <= paddle.y + paddle.h &&
          ball.x >= paddle.x &&
          ball.x <= paddle.x + paddle.w
        ) {
          const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
          ball.vx = hit * 5.2;
          ball.vy = -Math.abs(ball.vy);
        }

        let remaining = 0;
        for (const b of bricks) {
          if (!b.alive) continue;
          remaining++;
          if (
            ball.x + ball.r > b.x &&
            ball.x - ball.r < b.x + b.w &&
            ball.y + ball.r > b.y &&
            ball.y - ball.r < b.y + b.h
          ) {
            b.alive = false;
            ball.vy *= -1;
            score += 10;
            remaining--;
            updateHud();
            break;
          }
        }

        if (remaining === 0) {
          state = 'won';
          statusEl.textContent = 'You Cleared All Bricks!';
        } else if (ball.y - ball.r > H) {
          lives--;
          updateHud();
          if (lives <= 0) {
            state = 'lost';
            statusEl.textContent = 'Game Over — Click to Replay';
          } else {
            ball.x = W / 2;
            ball.y = H - 46;
            ball.vx = 3.4 * (Math.random() > 0.5 ? 1 : -1);
            ball.vy = -3.8;
          }
        }
      }

      for (const b of bricks) {
        if (!b.alive) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 4);
        ctx.fill();
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();

      requestAnimationFrame(step);
    }

    init();
    requestAnimationFrame(step);
  </script>
</body>
</html>
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'css-layout-studio',
    title: 'Editorial Layout (CSS3)',
    summary: 'Style a live interactive website showcase with CSS Grid, custom properties, and motion.',
    language: 'css',
    filename: 'theme.css',
    code: `:root {
  --bg: #0b1120;
  --surface: #111827;
  --border: #1e293b;
  --ink: #f8fafc;
  --muted: #94a3b8;
  --accent: #2563eb;
}

body {
  background: var(--bg);
  color: var(--ink);
}

.stage {
  max-width: 820px;
  margin: 0 auto;
  padding: 28px 24px 48px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}

.brand {
  font-weight: 700;
  letter-spacing: -0.02em;
}

.nav {
  display: flex;
  gap: 20px;
}

.nav a {
  color: var(--muted);
  text-decoration: none;
  font-size: 14px;
  transition: color 150ms ease;
}

.nav a:hover {
  color: var(--ink);
}

.hero {
  padding: 44px 0 36px;
}

.hero h1 {
  margin: 0 0 12px;
  font-size: clamp(26px, 4vw, 38px);
  line-height: 1.15;
  letter-spacing: -0.025em;
  max-width: 18ch;
}

.hero p {
  margin: 0 0 24px;
  color: var(--muted);
  max-width: 52ch;
  line-height: 1.6;
  font-size: 15px;
}

.actions {
  display: flex;
  gap: 10px;
}

.btn-primary,
.btn-secondary {
  padding: 9px 18px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 140ms ease, background 150ms ease;
}

.btn-primary {
  background: var(--accent);
  color: #ffffff;
  border: 1px solid transparent;
}

.btn-primary:hover {
  background: #3b82f6;
  transform: translateY(-1px);
}

.btn-secondary {
  background: transparent;
  color: var(--ink);
  border: 1px solid var(--border);
}

.btn-secondary:hover {
  background: var(--surface);
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}

.card {
  padding: 20px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  transition: border-color 150ms ease, transform 160ms ease;
}

.card:hover {
  border-color: #3b82f6;
  transform: translateY(-2px);
}

.card h3 {
  margin: 0 0 8px;
  font-size: 15px;
}

.card p {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
  line-height: 1.5;
}
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'canvas-asteroid-dodger',
    title: 'Asteroid Dodger (Canvas 2D)',
    summary: '60fps HTML5 Canvas 2D arcade game using built-in ctx, keys, and mouse helpers.',
    language: 'canvas',
    filename: 'asteroid_dodger.game.js',
    code: `// Built-in globals available in Canvas Game mode:
// canvas, ctx, width, height, keys, mouse

const ship = { x: width / 2, y: height - 70, r: 14, speed: 320 };
let asteroids = [];
let stars = Array.from({ length: 65 }, () => ({
  x: Math.random() * width,
  y: Math.random() * height,
  s: 1 + Math.random() * 1.8,
  v: 35 + Math.random() * 75,
}));

let score = 0;
let best = 0;
let spawnTimer = 0;
let gameOver = false;
let lastTime = performance.now();

function reset() {
  ship.x = width / 2;
  ship.y = height - 70;
  asteroids = [];
  score = 0;
  spawnTimer = 0;
  gameOver = false;
}

canvas.addEventListener('click', () => {
  if (gameOver) reset();
});

function spawnAsteroid() {
  const r = 12 + Math.random() * 20;
  asteroids.push({
    x: r + Math.random() * Math.max(40, width - r * 2),
    y: -r,
    r,
    vy: 140 + Math.random() * 140 + Math.min(200, score * 1.5),
    vx: (Math.random() - 0.5) * 60,
  });
}

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, width, height);

  // Starfield
  ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
  for (const st of stars) {
    st.y += st.v * dt;
    if (st.y > height) {
      st.y = 0;
      st.x = Math.random() * width;
    }
    ctx.fillRect(st.x, st.y, st.s, st.s);
  }

  if (!gameOver) {
    if (keys.ArrowLeft || keys.a || keys.A) ship.x -= ship.speed * dt;
    if (keys.ArrowRight || keys.d || keys.D) ship.x += ship.speed * dt;
    if (keys.ArrowUp || keys.w || keys.W) ship.y -= ship.speed * dt;
    if (keys.ArrowDown || keys.s || keys.S) ship.y += ship.speed * dt;
    if (mouse.down) {
      ship.x += (mouse.x - ship.x) * Math.min(1, dt * 10);
      ship.y += (mouse.y - ship.y) * Math.min(1, dt * 10);
    }

    ship.x = Math.max(ship.r, Math.min(width - ship.r, ship.x));
    ship.y = Math.max(ship.r, Math.min(height - ship.r, ship.y));

    score += dt * 10;
    best = Math.max(best, Math.floor(score));

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnAsteroid();
      spawnTimer = Math.max(0.22, 0.72 - score * 0.002);
    }

    for (let i = asteroids.length - 1; i >= 0; i--) {
      const a = asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      const dx = a.x - ship.x;
      const dy = a.y - ship.y;
      if (Math.hypot(dx, dy) < a.r + ship.r - 3) {
        gameOver = true;
      }
      if (a.y - a.r > height + 20) asteroids.splice(i, 1);
    }
  } else if (keys[' '] || keys.Space) {
    reset();
  }

  // Draw asteroids
  for (const a of asteroids) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Draw player ship
  ctx.fillStyle = gameOver ? '#ef4444' : '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y - ship.r - 4);
  ctx.lineTo(ship.x - ship.r, ship.y + ship.r);
  ctx.lineTo(ship.x, ship.y + ship.r * 0.5);
  ctx.lineTo(ship.x + ship.r, ship.y + ship.r);
  ctx.closePath();
  ctx.fill();

  // HUD
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 14px ui-monospace, monospace';
  ctx.fillText(\`SCORE \${Math.floor(score)}   BEST \${best}\`, 16, 28);

  if (gameOver) {
    ctx.fillStyle = 'rgba(9, 14, 26, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Game Over', width / 2, height / 2 - 12);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Click canvas or press Space to play again', width / 2, height / 2 + 18);
    ctx.textAlign = 'left';
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'glsl-wave-shader',
    title: 'Ocean Ripples (GLSL Shader)',
    summary: 'Real-time WebGL fragment shader responding to u_time and u_mouse.',
    language: 'glsl',
    filename: 'ripples.glsl',
    code: `precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    vec2 m = (u_mouse - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    float d1 = length(uv);
    float d2 = length(uv - m * 0.6);

    float wave = sin(d1 * 18.0 - u_time * 3.0) * 0.5
               + cos(d2 * 14.0 - u_time * 2.4) * 0.5;

    vec3 deep = vec3(0.04, 0.08, 0.16);
    vec3 mid  = vec3(0.10, 0.34, 0.62);
    vec3 crest = vec3(0.48, 0.78, 0.96);

    float t = smoothstep(-1.0, 1.0, wave);
    vec3 col = mix(deep, mid, t);
    col = mix(col, crest, smoothstep(0.72, 1.0, t));

    gl_FragColor = vec4(col, 1.0);
}
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'svg-game-emblem',
    title: 'Isometric Cube (SVG)',
    summary: 'Crisp vector graphic with gradients and geometric precision.',
    language: 'svg',
    filename: 'emblem.svg',
    code: `<svg width="320" height="320" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="topFace" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#60a5fa" />
      <stop offset="100%" stop-color="#2563eb" />
    </linearGradient>
    <linearGradient id="leftFace" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1d4ed8" />
      <stop offset="100%" stop-color="#1e3a8a" />
    </linearGradient>
    <linearGradient id="rightFace" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#0284c7" />
    </linearGradient>
  </defs>

  <circle cx="160" cy="160" r="136" fill="none" stroke="#334155" stroke-width="1.5" stroke-dasharray="6 6" />
  <polygon points="160,54 252,107 160,160 68,107" fill="url(#topFace)" />
  <polygon points="68,107 160,160 160,266 68,213" fill="url(#leftFace)" />
  <polygon points="252,107 160,160 160,266 252,213" fill="url(#rightFace)" />
  <polyline points="68,107 160,160 252,107" fill="none" stroke="#bae6fd" stroke-width="2" opacity="0.7" />
  <line x1="160" y1="160" x2="160" y2="266" stroke="#bae6fd" stroke-width="2" opacity="0.6" />
</svg>
`,
    stdin: '',
    testCases: [],
  },
  {
    id: 'py-two-sum',
    title: 'Two Sum Solver',
    summary: 'Reads target and numbers from stdin and prints matching indices.',
    language: 'python',
    filename: 'two_sum.py',
    code: `import sys


def two_sum(nums: list[int], target: int) -> tuple[int, int] | None:
    seen: dict[int, int] = {}
    for index, value in enumerate(nums):
        complement = target - value
        if complement in seen:
            return seen[complement], index
        seen[value] = index
    return None


def main() -> None:
    lines = [line.strip() for line in sys.stdin.read().splitlines() if line.strip()]
    if len(lines) < 2:
        nums = [2, 7, 11, 15]
        target = 9
    else:
        target = int(lines[0])
        nums = [int(x) for x in lines[1].split()]

    result = two_sum(nums, target)
    if result is None:
        print("No solution")
    else:
        print(f"{result[0]} {result[1]}")


if __name__ == "__main__":
    main()
`,
    stdin: `9\n2 7 11 15\n`,
    testCases: [
      {
        id: 'tc-py-1',
        name: 'Basic pair',
        stdin: '9\n2 7 11 15\n',
        expectedOutput: '0 1',
      },
      {
        id: 'tc-py-2',
        name: 'Negative values',
        stdin: '-8\n-1 -2 -3 -4 -5\n',
        expectedOutput: '2 4',
      },
      {
        id: 'tc-py-3',
        name: 'No matching pair',
        stdin: '20\n1 4 6 8\n',
        expectedOutput: 'No solution',
      },
    ],
  },
  {
    id: 'js-word-freq',
    title: 'Word Frequency Counter',
    summary: 'Counts top words from standard input using modern JavaScript.',
    language: 'javascript',
    filename: 'word_freq.js',
    code: `import fs from 'node:fs';

const rawInput = fs.readFileSync(0, 'utf8').trim();
const text =
  rawInput ||
  'Code runs directly in the browser. Test your code fast and verify every case.';

const counts = new Map();
const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

for (const word of words) {
  counts.set(word, (counts.get(word) ?? 0) + 1);
}

const ranked = [...counts.entries()]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .slice(0, 5);

for (const [word, total] of ranked) {
  console.log(\`\${word}: \${total}\`);
}
`,
    stdin: `apple banana apple orange banana apple\n`,
    testCases: [
      {
        id: 'tc-js-1',
        name: 'Fruit tally',
        stdin: 'apple banana apple orange banana apple\n',
        expectedOutput: 'apple: 3\nbanana: 2\norange: 1',
      },
      {
        id: 'tc-js-2',
        name: 'Tie-breaking alphabetically',
        stdin: 'zeta alpha beta alpha beta\n',
        expectedOutput: 'alpha: 2\nbeta: 2\nzeta: 1',
      },
    ],
  },
  {
    id: 'ts-stats',
    title: 'Typed Dataset Summary',
    summary: 'Computes min, max, mean, and median on numeric input.',
    language: 'typescript',
    filename: 'stats.ts',
    code: `import fs from 'node:fs';

interface Summary {
  count: number;
  min: number;
  max: number;
  mean: number;
  median: number;
}

function summarize(values: number[]): Summary {
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];

  return {
    count: sorted.length,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: sum / sorted.length,
    median,
  };
}

const input = fs.readFileSync(0, 'utf8').trim();
const numbers = (input || '12 18 25 30 42 55')
  .split(/[\\s,]+/)
  .map(Number)
  .filter((n) => Number.isFinite(n));

if (numbers.length === 0) {
  console.log('No numbers provided');
} else {
  const stats = summarize(numbers);
  console.log(\`count=\${stats.count} min=\${stats.min} max=\${stats.max} mean=\${stats.mean.toFixed(2)} median=\${stats.median.toFixed(2)}\`);
}
`,
    stdin: `10 20 30 40 50\n`,
    testCases: [
      {
        id: 'tc-ts-1',
        name: 'Odd count sequence',
        stdin: '10 20 30 40 50\n',
        expectedOutput: 'count=5 min=10 max=50 mean=30.00 median=30.00',
      },
      {
        id: 'tc-ts-2',
        name: 'Even count unsorted',
        stdin: '9 1 4 2\n',
        expectedOutput: 'count=4 min=1 max=9 mean=4.00 median=3.00',
      },
    ],
  },
  {
    id: 'cpp-sieve',
    title: 'Prime Sieve (C++17)',
    summary: 'Sieve of Eratosthenes counting primes up to N from stdin.',
    language: 'cpp',
    filename: 'prime_sieve.cpp',
    code: `#include <iostream>
#include <vector>

int main() {
    int limit = 50;
    if (std::cin >> limit) {
        // Read limit from stdin
    }

    if (limit < 2) {
        std::cout << "Count: 0\\n";
        return 0;
    }

    std::vector<bool> is_prime(limit + 1, true);
    is_prime[0] = false;
    is_prime[1] = false;

    for (int p = 2; p * p <= limit; ++p) {
        if (is_prime[p]) {
            for (int m = p * p; m <= limit; m += p) {
                is_prime[m] = false;
            }
        }
    }

    std::vector<int> primes;
    for (int i = 2; i <= limit; ++i) {
        if (is_prime[i]) primes.push_back(i);
    }

    std::cout << "Count: " << primes.size() << "\\n";
    for (size_t i = 0; i < primes.size(); ++i) {
        if (i > 0) std::cout << ' ';
        std::cout << primes[i];
    }
    std::cout << "\\n";
    return 0;
}
`,
    stdin: `30\n`,
    testCases: [
      {
        id: 'tc-cpp-1',
        name: 'Primes up to 10',
        stdin: '10\n',
        expectedOutput: 'Count: 4\n2 3 5 7',
      },
      {
        id: 'tc-cpp-2',
        name: 'Primes up to 30',
        stdin: '30\n',
        expectedOutput: 'Count: 10\n2 3 5 7 11 13 17 19 23 29',
      },
    ],
  },
  {
    id: 'c-fibonacci',
    title: 'Fibonacci Sequence (C11)',
    summary: 'Prints the first N Fibonacci numbers using 64-bit integers.',
    language: 'c',
    filename: 'fibonacci.c',
    code: `#include <stdio.h>

int main(void) {
    int n = 10;
    if (scanf("%d", &n) != 1) {
        n = 10;
    }

    if (n <= 0) {
        printf("Empty\\n");
        return 0;
    }

    unsigned long long a = 0, b = 1;
    for (int i = 0; i < n; i++) {
        if (i > 0) printf(" ");
        printf("%llu", a);
        unsigned long long next = a + b;
        a = b;
        b = next;
    }
    printf("\\n");
    return 0;
}
`,
    stdin: `8\n`,
    testCases: [
      {
        id: 'tc-c-1',
        name: 'First 8 numbers',
        stdin: '8\n',
        expectedOutput: '0 1 1 2 3 5 8 13',
      },
    ],
  },
  {
    id: 'sql-sales',
    title: 'Sales Analytics (SQLite)',
    summary: 'Creates tables, inserts rows, and runs a grouped aggregation query.',
    language: 'sql',
    filename: 'sales_report.sql',
    code: `CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    region TEXT NOT NULL,
    amount REAL NOT NULL
);

INSERT INTO orders (region, amount) VALUES
    ('North', 120.50),
    ('South', 85.00),
    ('North', 210.00),
    ('West',  160.25),
    ('South', 95.50);

SELECT
    region,
    COUNT(*) AS orders,
    ROUND(SUM(amount), 2) AS total_revenue
FROM orders
GROUP BY region
ORDER BY total_revenue DESC;
`,
    stdin: '',
    testCases: [
      {
        id: 'tc-sql-1',
        name: 'Grouped revenue table',
        stdin: '',
        expectedOutput:
          'region | orders | total_revenue\n-------+--------+--------------\nNorth  | 2      | 330.5\nSouth  | 2      | 180.5\nWest   | 1      | 160.25',
      },
    ],
  },
  {
    id: 'lua-rle',
    title: 'Run-Length Encoder (Lua)',
    summary: 'Compresses repeated characters from stdin using Lua 5.3.',
    language: 'lua',
    filename: 'rle.lua',
    code: `local function encode(text)
    if #text == 0 then return "" end
    local out = {}
    local i = 1
    while i <= #text do
        local ch = text:sub(i, i)
        local count = 1
        while i + count <= #text and text:sub(i + count, i + count) == ch do
            count = count + 1
        end
        out[#out + 1] = ch .. tostring(count)
        i = i + count
    end
    return table.concat(out)
end

local input = io.read("*l") or "aaabbcdddd"
print(encode(input))
`,
    stdin: `aaabbcdddd\n`,
    testCases: [
      {
        id: 'tc-lua-1',
        name: 'Repeated runs',
        stdin: 'aaabbcdddd\n',
        expectedOutput: 'a3b2c1d4',
      },
    ],
  },
  {
    id: 'bash-log-summary',
    title: 'Line & Sum Utility (Bash)',
    summary: 'Reads numbers from stdin and computes count and total in Bash.',
    language: 'bash',
    filename: 'sum_lines.sh',
    code: `#!/usr/bin/env bash
set -euo pipefail

sum=0
count=0

while read -r num; do
  if [[ -n "$num" ]]; then
    sum=$((sum + num))
    count=$((count + 1))
  fi
done

echo "count=$count sum=$sum"
`,
    stdin: `12\n8\n25\n5\n`,
    testCases: [
      {
        id: 'tc-bash-1',
        name: 'Four integers',
        stdin: '12\n8\n25\n5\n',
        expectedOutput: 'count=4 sum=50',
      },
    ],
  },
  {
    id: 'perl-palindrome',
    title: 'Palindrome Checker (Perl)',
    summary: 'Checks each stdin line for palindromes ignoring punctuation and case.',
    language: 'perl',
    filename: 'palindrome.pl',
    code: `use strict;
use warnings;

my @lines = <STDIN>;
if (!@lines) {
    @lines = ("A man, a plan, a canal: Panama\\n", "CodeBench\\n");
}

for my $line (@lines) {
    chomp $line;
    next if $line =~ /^\\s*$/;
    (my $clean = lc $line) =~ s/[^a-z0-9]//g;
    my $verdict = ($clean eq reverse $clean) ? "yes" : "no";
    print "$verdict\\n";
}
`,
    stdin: `Racecar\nHello World\nWas it a car or a cat I saw?\n`,
    testCases: [
      {
        id: 'tc-perl-1',
        name: 'Mixed phrases',
        stdin: 'Racecar\nHello World\nWas it a car or a cat I saw?\n',
        expectedOutput: 'yes\nno\nyes',
      },
    ],
  },
  {
    id: 'awk-csv-total',
    title: 'CSV Column Aggregator (AWK)',
    summary: 'Totals item prices from CSV lines piped into standard input.',
    language: 'awk',
    filename: 'csv_total.awk',
    code: `BEGIN {
    FS = ","
    total = 0
    rows = 0
}
NF >= 2 && $2 ~ /^[0-9.]+$/ {
    total += $2
    rows++
}
END {
    printf "items=%d total=%.2f\\n", rows, total
}
`,
    stdin: `item,price\ncoffee,4.50\nsandwich,9.25\njuice,3.75\n`,
    testCases: [
      {
        id: 'tc-awk-1',
        name: 'Cafe receipt',
        stdin: 'item,price\ncoffee,4.50\nsandwich,9.25\njuice,3.75\n',
        expectedOutput: 'items=3 total=17.50',
      },
    ],
  },
  {
    id: 'asm-hello',
    title: 'Sum Loop (x86-64 Assembly)',
    summary: 'Computes the sum of 1..10 in registers and prints via printf.',
    language: 'asm',
    filename: 'sum_loop.s',
    code: `.section .rodata
fmt:
    .asciz "Sum 1..10 = %ld\\n"

.section .text
.globl main
main:
    pushq %rbp
    movq  %rsp, %rbp

    xorq  %rax, %rax
    movq  $1, %rcx
loop_start:
    cmpq  $10, %rcx
    jg    loop_done
    addq  %rcx, %rax
    incq  %rcx
    jmp   loop_start

loop_done:
    leaq  fmt(%rip), %rdi
    movq  %rax, %rsi
    xorl  %eax, %eax
    call  printf

    xorl  %eax, %eax
    popq  %rbp
    ret
`,
    stdin: '',
    testCases: [
      {
        id: 'tc-asm-1',
        name: 'Triangular sum 1..10',
        stdin: '',
        expectedOutput: 'Sum 1..10 = 55',
      },
    ],
  },
];

export function createInitialFiles(): CodeFile[] {
  const now = Date.now();
  const findTpl = (id: string) => STARTER_TEMPLATES.find((t) => t.id === id)!;
  const py = findTpl('py-two-sum');
  const jsx = findTpl('jsx-memory-game');
  const html = findTpl('html-brick-breaker');
  const canvas = findTpl('canvas-asteroid-dodger');
  const cpp = findTpl('cpp-sieve');

  return [
    {
      id: 'file-jsx-default',
      name: jsx.filename,
      language: 'jsx',
      code: jsx.code,
      stdin: jsx.stdin,
      testCases: jsx.testCases,
      updatedAt: now,
    },
    {
      id: 'file-html-default',
      name: html.filename,
      language: 'html',
      code: html.code,
      stdin: html.stdin,
      testCases: html.testCases,
      updatedAt: now - 1000,
    },
    {
      id: 'file-canvas-default',
      name: canvas.filename,
      language: 'canvas',
      code: canvas.code,
      stdin: canvas.stdin,
      testCases: canvas.testCases,
      updatedAt: now - 2000,
    },
    {
      id: 'file-python-default',
      name: py.filename,
      language: 'python',
      code: py.code,
      stdin: py.stdin,
      testCases: py.testCases,
      updatedAt: now - 3000,
    },
    {
      id: 'file-cpp-default',
      name: cpp.filename,
      language: 'cpp',
      code: cpp.code,
      stdin: cpp.stdin,
      testCases: cpp.testCases,
      updatedAt: now - 4000,
    },
  ];
}

export function getBlankTemplateForLanguage(language: LanguageId): string {
  switch (language) {
    case 'jsx':
      return `import { useState } from 'react';\n\nexport default function App() {\n  const [count, setCount] = useState(0);\n\n  return (\n    <div style={{ padding: 32 }}>\n      <h1>Hello React JSX</h1>\n      <button\n        onClick={() => setCount((c) => c + 1)}\n        style={{ padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}\n      >\n        Count: {count}\n      </button>\n    </div>\n  );\n}\n`;
    case 'react':
      return `import { useState } from 'react';\n\nexport default function App() {\n  const [count, setCount] = useState<number>(0);\n\n  return (\n    <div style={{ padding: 32 }}>\n      <h1>Hello React TSX</h1>\n      <button\n        onClick={() => setCount((c) => c + 1)}\n        style={{ padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}\n      >\n        Count: {count}\n      </button>\n    </div>\n  );\n}\n`;
    case 'html':
      return `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <style>\n    body { font-family: system-ui, sans-serif; padding: 32px; background: #0b1120; color: #f8fafc; }\n  </style>\n</head>\n<body>\n  <h1>Hello HTML5</h1>\n  <p>Edit this document to build interactive websites or games.</p>\n</body>\n</html>\n`;
    case 'css':
      return `body {\n  background: #0b1120;\n  color: #f8fafc;\n}\n\n.stage {\n  max-width: 780px;\n  margin: 0 auto;\n  padding: 28px 24px;\n}\n`;
    case 'canvas':
      return `function loop(now) {\n  ctx.fillStyle = '#090e1a';\n  ctx.fillRect(0, 0, width, height);\n  const x = width / 2 + Math.cos(now / 600) * 120;\n  const y = height / 2 + Math.sin(now / 600) * 70;\n  ctx.fillStyle = '#38bdf8';\n  ctx.beginPath();\n  ctx.arc(x, y, 22, 0, Math.PI * 2);\n  ctx.fill();\n  requestAnimationFrame(loop);\n}\nrequestAnimationFrame(loop);\n`;
    case 'glsl':
      return `precision highp float;\n\nuniform vec2 u_resolution;\nuniform float u_time;\n\nvoid main() {\n    vec2 uv = gl_FragCoord.xy / u_resolution.xy;\n    vec3 col = 0.5 + 0.5 * cos(u_time + uv.xyx + vec3(0.0, 2.0, 4.0));\n    gl_FragColor = vec4(col, 1.0);\n}\n`;
    case 'svg':
      return `<svg width="240" height="240" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">\n  <rect x="30" y="30" width="180" height="180" rx="24" fill="#2563eb" />\n  <circle cx="120" cy="120" r="46" fill="#f8fafc" />\n</svg>\n`;
    case 'python':
      return `def main() -> None:\n    print("Hello from Python!")\n\n\nif __name__ == "__main__":\n    main()\n`;
    case 'javascript':
      return `function greet(name) {\n  return \`Hello from \${name}!\`;\n}\n\nconsole.log(greet('JavaScript'));\n`;
    case 'typescript':
      return `function greet(name: string): string {\n  return \`Hello from \${name}!\`;\n}\n\nconsole.log(greet('TypeScript'));\n`;
    case 'cpp':
      return `#include <iostream>\n\nint main() {\n    std::cout << "Hello from C++17!\\n";\n    return 0;\n}\n`;
    case 'c':
      return `#include <stdio.h>\n\nint main(void) {\n    printf("Hello from C11!\\n");\n    return 0;\n}\n`;
    case 'sql':
      return `SELECT 'Hello from SQLite!' AS greeting;\n`;
    case 'lua':
      return `local function greet(name)\n    return "Hello from " .. name .. "!"\nend\n\nprint(greet("Lua 5.3"))\n`;
    case 'bash':
      return `#!/usr/bin/env bash\necho "Hello from Bash!"\n`;
    case 'perl':
      return `use strict;\nuse warnings;\nprint "Hello from Perl!\\n";\n`;
    case 'awk':
      return `BEGIN {\n    print "Hello from AWK!"\n}\n`;
    case 'asm':
      return `.section .rodata\nmsg:\n    .asciz "Hello from x86-64 Assembly!\\n"\n\n.section .text\n.globl main\nmain:\n    pushq %rbp\n    movq  %rsp, %rbp\n    leaq  msg(%rip), %rdi\n    call  puts\n    xorl  %eax, %eax\n    popq  %rbp\n    ret\n`;
  }
}
