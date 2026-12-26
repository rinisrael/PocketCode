# PocketCode Mobile Design System (`DESIGN_SYSTEM.md`)

> **Target Stack:** React 18, TypeScript, Tailwind CSS, Capacitor (Android WebView)  
> **Product Personality:** Clean, high-contrast, distraction-free, beginner-friendly offline code studio.

---

## 1. Visual Direction & Color Tokens (Slate & Cyan)

Use a **Dark-First Slate & Electric Cyan Palette** engineered for Android OLED battery savings, long reading sessions, and crisp syntax separation, paired with a glare-free Soft-Tinted Light Mode (strictly zero `#FFFFFF` surfaces).

### Dark Theme (Default)
* **Canvas / Editor Background:** `#0B0F17` (Deep Midnight Slate; softer on eyes than pure `#000000`)
* **Surface / Panels / Bottom Sheets:** `#131926` (Elevated Slate)
* **Elevated Cards / Modals:** `#1C2436`
* **Hairline Borders & Dividers:** `#263147` (`1px solid`)
* **Primary Text:** `#F1F5F9`
* **Secondary / Muted Text:** `#64748B`
* **Primary Brand Accent (Active Tab / Links):** `#06B6D4` (Electric Cyan)
* **Execute / Run Action CTA:** `#06B6D4` with `#081018` dark text (High-contrast cyan pill)
* **Pro / Bundled Badge Accent:** `#818CF8` (Soft Indigo)
* **Active Cursor Line Tint:** `rgba(6, 182, 212, 0.10)`
* **Status & Feedback:**
  * **Ready / Verified (SHA-256 OK):** `#10B981`
  * **Downloading / Warning:** `#F59E0B`
  * **Runtime / Syntax Error:** `#F43F5E`

### Soft Light Theme (Optional — Zero Pure `#FFFFFF`)
* **Canvas / Editor Background:** `#F1F5F9` (Soft Tinted Slate)
* **Surface / Panels / Bottom Sheets:** `#E2E8F0` (Muted Cool Slate)
* **Elevated Cards / Modals:** `#E6ECF5`
* **Hairline Borders & Dividers:** `#CBD5E1` (`1px solid`)
* **Primary Text:** `#0F172A`
* **Secondary / Muted Text:** `#475569`
* **Primary Brand Accent (Active Tab / Links):** `#0891B2` (Deep Cyan)
* **Execute / Run Action CTA:** `#0891B2` with `#F1F5F9` text
* **Pro / Bundled Badge Accent:** `#4F46E5` (Deep Indigo)
* **Active Cursor Line Tint:** `rgba(8, 145, 178, 0.10)`
* **Status & Feedback:**
  * **Ready / Verified (SHA-256 OK):** `#059669`
  * **Downloading / Warning:** `#D97706`
  * **Runtime / Syntax Error:** `#E11D48`

### CSS Custom Properties (`index.css`)
```css
:root {
  --bg-canvas: #0B0F17;
  --bg-surface: #131926;
  --bg-elevated: #1C2436;
  --border-hairline: #263147;
  --text-primary: #F1F5F9;
  --text-muted: #64748B;
  --accent-primary: #06B6D4;
  --accent-primary-fg: #081018;
  --accent-secondary: #818CF8;
  --line-highlight: rgba(6, 182, 212, 0.10);
  --status-success: #10B981;
  --status-warning: #F59E0B;
  --status-error: #F43F5E;
}

[data-theme="light"] {
  --bg-canvas: #F1F5F9;
  --bg-surface: #E2E8F0;
  --bg-elevated: #E6ECF5;
  --border-hairline: #CBD5E1;
  --text-primary: #0F172A;
  --text-muted: #475569;
  --accent-primary: #0891B2;
  --accent-primary-fg: #F1F5F9;
  --accent-secondary: #4F46E5;
  --line-highlight: rgba(8, 145, 178, 0.10);
  --status-success: #059669;
  --status-warning: #D97706;
  --status-error: #E11D48;
}
```

---

## 2. Typography & Code Legibility

* **UI Font:** `'Google Sans Flex'`, `'Roboto'`, `system-ui`, `sans-serif`
* **Code & Console Font:** `'Google Sans Code'`, `'JetBrains Mono'`, `monospace`
* **Offline Bundling (`public/fonts/`):** Because PocketCode runs 100% offline on Android, bundle local `.woff2` variable font files rather than loading external Google Fonts CDN links.

### Offline `@font-face` Setup (`index.css`)
```css
@font-face {
  font-family: 'Google Sans Flex';
  src: url('/fonts/GoogleSansFlex-Variable.woff2') format('woff2-variations');
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Google Sans Code';
  src: url('/fonts/GoogleSansCode-Variable.woff2') format('woff2-variations');
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Google Sans Code';
  src: url('/fonts/GoogleSansCode-Italic-Variable.woff2') format('woff2-variations');
  font-weight: 400 700;
  font-style: italic;
  font-display: swap;
}
```

### Strict Android Font Rules
* **Editor Code Size:** Minimum `14px` (`0.875rem`) with `1.5` line-height so beginners can easily tap between characters on small screens.
* **Console & Output Size:** `13px` (`0.8125rem`) with `1.45` line-height and `font-variant-numeric: tabular-nums` (`tabular-nums`) for line numbers, runtime sizes, and download progress.
* **Prevent WebView Auto-Zoom:** Keep all `<input>` and `<textarea>` elements at `>= 16px` (`1rem`) on focus.

---

## 3. Android Safe-Area, System Bars & Viewport Layout

Because PocketCode runs natively on Android via Capacitor WebView with edge-to-edge display and Gboard/IME soft keyboards:

* **Dynamic Viewport Height:** Always use `100dvh` (`min-h-[100dvh] h-[100dvh]`) instead of `100vh` so the layout resizes cleanly when the Android IME keyboard opens or closes.
* **Android System Bar & Cutout Insets:**
  * Sync Android Status Bar & Navigation Bar colors with `--bg-surface` (`#131926` dark / `#E2E8F0` light) via Capacitor `@capacitor/status-bar`.
  * Top Header: `pt-[env(safe-area-inset-top)]` (protects against Android punch-hole cameras).
  * Bottom Bars: `pb-[env(safe-area-inset-bottom)]` (protects against Android 3-button and gesture navigation bars).
* **Zero Horizontal Page Overflow:** Lock the outer shell with `overflow-x-hidden`. Only the code editor canvas, horizontal symbol strip, and console logs may scroll internally.

---

## 4. Touch Targets & Thumb-Zone Ergonomics

* **Minimum Tap Size (Android Material Standard):** Every interactive button, icon, file tab, and toggle must be at least **`48px × 48px`** (`min-h-[48px] min-w-[48px]`).
* **Target Spacing:** Maintain at least **`8px` (`gap-2`)** between adjacent clickable controls (especially *Run*, *Save*, and *Delete*) to prevent accidental taps.
* **Primary Actions in Bottom Thumb Zone:** Place the **Run ▶** button, **Preview/Console toggle**, and **Quick-Symbol Toolbar** in the lower half of the screen rather than buried in top menus.

---

## 5. Screen-Specific Component Guidelines

### A. Mobile Code Editor & Preview Screen
1. **Compact Top Bar (`48px` height, `--bg-surface`):**
   * Left: Folder/File drawer trigger + Active file name with language icon & unsaved dot indicator (`•` in `--accent-primary`).
   * Right: **Run ▶** pill button (`bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold`), **Templates** icon, and **Settings** icon.
2. **Code Editor Canvas (`--bg-canvas`):**
   * Gutter width `36px–44px` with right-aligned muted line numbers (`--text-muted`), non-selectable (`select-none`).
   * Highlight the active cursor line subtly (`var(--line-highlight)`).
   * Enable horizontal scroll or toggleable word-wrap so deeply indented code stays readable.
3. **Above-Keyboard Quick-Symbol Toolbar (`44px` height, `--bg-surface`):**
   * Horizontal scrollable bar (`overflow-x-auto no-scrollbar`) docked directly above the Android soft keyboard.
   * Keys: `TAB`, `{`, `}`, `(`, `)`, `<`, `>`, `;`, `=`, `"`, `'`, `/`, `\`, `|`, `&`.
   * Each key button must be at least `40px` wide × `36px` tall (`bg-[var(--bg-elevated)] border-[var(--border-hairline)]`) with `4px` gap, subtle active press state (`active:scale-95`), and `onPointerDown={(e) => e.preventDefault()}` so tapping a symbol **never dismisses the Android keyboard or loses editor focus**.
4. **Output / Live Preview Drawer:**
   * Use a clean segmented switcher (`Editor` | `Preview` | `Console`) or a resizable bottom drawer (`45%` default height) with a `32px` drag handle, a **Clear Console** button, and distinct error callout cards (`--status-error`) showing line numbers in plain beginner-friendly language.

### B. Starter Templates Modal / Drawer
* **Card Layout:** 1-column list on phones (`< 640px`), 2-column grid on tablets/foldables.
* **Card Contents (`--bg-elevated`):** Language badge (e.g., `.html`, `.py`, `.jsx`), template title, 1-line description of what it builds, and an instant **"Open in Editor"** action (`--accent-primary`).
* **Beginner Clarity:** Group by *Instant Web & Games*, *React & TypeScript*, and *Offline Scripting (Python/SQL/Lua)*.

### C. Runtimes Manager Screen (`Settings > Runtimes Manager`)
1. **Storage Summary Banner (`--bg-elevated`):** Show total offline runtime disk usage (e.g., *"14.2 MB used on device • 100% Offline Ready"*) and a **"Verify All SHA-256"** action.
2. **Grouped Runtime Cards:**
   * **Built-In Instant (6):** Marked with a green `Ready • 0 KB` pill (`--status-success`, no download button needed).
   * **Bundled Offline Pro (3):** Marked with an indigo `Bundled • Ready` pill (`--accent-secondary`).
   * **On-Demand WASM Packs (5):** Each card shows:
     * Language name, file extension (`.py`, `.sql`, `.lua`, `.pl`, `.awk`), and exact pack size (e.g., `~11.4 MB`).
     * **4 Clear States:**
       1. *Not Installed:* Primary `Download` button (`--accent-primary`) with Wi-Fi hint.
       2. *Downloading:* Determinate progress bar (`--accent-primary`, `0–100%`), MB downloaded, and `Cancel` button.
       3. *Verifying:* Spinner with *"Verifying SHA-256..."* label (`--status-warning`).
       4. *Installed:* Green `Verified Offline` badge (`--status-success`) + trash icon button (`48px` touch target) with confirmation dialog to free space.

---

## 6. Motion, Accessibility & Android Anti-Patterns

* **Snappy Transitions:** Keep UI transitions between `150ms–200ms` (`ease-out`). Respect `prefers-reduced-motion`.
* **Android Hardware Back Button:** Handle Capacitor's `backButton` listener cleanly—close open modals/drawers first before exiting the app.
* **Color-Blind Safe Status:** Never rely on color alone for runtime status or syntax errors—always pair colors with an icon (`✓`, `!`, `↓`) and clear text label.
* **Strict Anti-Patterns (Never Do These):**
  * Do **not** use pure `#FFFFFF` anywhere in Light Mode surfaces or canvases.
  * Do **not** use hover-only tooltips for essential actions (Android touch screens have no hover).
  * Do **not** hide the *Run* button inside a hamburger menu.
  * Do **not** cover the bottom of the code editor with floating action buttons that block the last 3 lines of code.
