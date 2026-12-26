# 📱 PocketCode

A 100% offline, beginner-friendly Android coding sandbox supporting **14 languages**—from HTML/JS and React to Python, SQLite, Lua, Perl, and AWK—powered by sandboxed on-demand WebAssembly runtimes and local Scoped Storage.

---

## ✨ Key Features

* **100% Local & Offline Execution:** Code runs directly on your device inside an isolated browser/WebView sandbox—no cloud compilers, no mandatory accounts, and zero internet required after setup.
* **Lightweight On-Demand Runtime Manager:** Web, game, and React engines work immediately out of the box, while heavier scripting languages download once on demand and run offline forever.
* **Safe Local Folder Storage:** Uses Android's **Storage Access Framework (`ACTION_OPEN_DOCUMENT_TREE`)** / File System Access so learners pick one dedicated project folder without granting broad storage permissions.
* **Beginner-Friendly Mobile Editor:** Features syntax highlighting, line numbers, auto-indentation, built-in starter templates, and a quick-symbol toolbar (`{ } ( ) < > ; = " ' / \ | &`) above the keyboard.
* **Store-Policy Compliant Architecture:** Hardened sandbox isolation, SHA-256 verified `.wasm`/`.js`/`.json` packs (no native binary downloads), and zero telemetry or ads.

---

## 🛠️ Supported Languages & Formats (14)

### ⚡ Built-In Instant (6 — 0 KB Download)

| Format | Extension | Execution Mode |
| :--- | :--- | :--- |
| HTML5 | `.html` | Live Browser Preview |
| CSS3 | `.css` | Live Browser Preview |
| SVG | `.svg` | Live Browser Preview |
| JavaScript | `.js` | Console / Browser Runner |
| HTML5 Canvas 2D Game | `.game.js` | Live Interactive Canvas |
| GLSL Fragment Shader | `.glsl` | Live WebGL2 Canvas |

### 📦 Bundled Offline Pro Engines (3 — Ready Out of the Box)

| Language / Format | Extension | Runtime Engine |
| :--- | :--- | :--- |
| React JSX | `.jsx` | Babel Standalone + React 18 |
| React TSX | `.tsx` | Babel Standalone + React 18 |
| TypeScript | `.ts` | Babel Standalone |

### 🌐 On-Demand WebAssembly Packs (5 — Download Once, Run Offline Forever)

| Language | Extension | Tier | Runtime Engine |
| :--- | :--- | :--- | :--- |
| Python 3 | `.py` | Free | Pyodide (WASM) |
| SQLite 3 | `.sql` | Free | sql.js (WASM) |
| Lua 5.4 | `.lua` | Pro | Wasmoon (WASM) |
| Perl 5 | `.pl` | Pro | WebPerl (WASM) |
| GNU AWK | `.awk` | Pro | WebAWK / gawk (WASM) |

---

## 🔒 Privacy & Security Architecture

* **Zero Data Collection:** No analytics, crash trackers, ads, or user accounts.
* **Network-Blocked Execution:** External HTTP/HTTPS requests are blocked inside the execution sandbox while user code runs.
* **SHA-256 Verified Packs:** On-demand runtime packs are verified against SHA-256 checksums and restricted strictly to `.wasm`, `.js`, and `.json` files.

---

## 🚀 Getting Started

1. Clone this repository:
   ```bash
   git clone https://github.com/rinisrael/PocketCode.git
   ```
2. Ensure the bundled React/TypeScript files (`babel.min.js`, `react.production.min.js`, `react-dom.production.min.js`) are placed in the local `runtimes/react/` assets directory.
3. Open **Settings > Runtimes Manager** in the app to pre-download optional scripting packs (`.py`, `.sql`, `.lua`, `.pl`, `.awk`) from the [PocketCode Releases](https://github.com/rinisrael/PocketCode/releases "PocketCode GitHub Releases") manifest while on Wi-Fi.

---

## 📄 License

This project is open-source under the [MIT License](LICENSE).
