# PocketCode Mobile Design System (`DESIGN_SYSTEM.md`)

> **Target Stack:** React 18, TypeScript, Tailwind CSS, Capacitor (Android WebView)  
> **Product Personality:** Clean, high-contrast, distraction-free, beginner-friendly offline code studio.

---

## 1. Visual Direction & Color Tokens

Use a **Dark-First Developer Palette** engineered for OLED battery savings, long reading sessions, and clear syntax separation, with an optional high-contrast Light Mode.

### Dark Theme (Default)
* **Canvas / Editor Background:** `#0D1117` (Deep slate-charcoal; softer on eyes than pure `#000000`)
* **Surface / Panels / Bottom Sheets:** `#161B22`
* **Elevated Cards / Modals:** `#21262D`
* **Hairline Borders & Dividers:** `#30363D` (`1px solid`)
* **Primary Text:** `#F0F6FC`
* **Secondary / Muted Text:** `#8B949E`
* **Primary Brand Accent (Run / Active Tab):** `#2F81F7` (Electric Blue)
* **Execute / Play Action CTA:** `#238636` with `#FFFFFF` text (High-visibility emerald)
* **Pro / Bundled Badge Accent:** `#A371F7` (Soft Violet)
* **Status & Feedback:**
  * **Ready / Verified (SHA-256 OK):** `#3FB950`
  * **Downloading / Warning:** `#D29922`
  * **Runtime / Syntax Error:** `#F85149`

### Light Theme (Optional)
* **Canvas / Editor Background:** `#FFFFFF`
* **Surface / Panels:** `#F6F8FA`
* **Borders:** `#D0D7DE`
* **Primary Text:** `#1F2328`
* **Secondary Text:** `#656D76`

---

## 2. Typography & Code Legibility

* **UI Font:** `Inter`, `system-ui`, `-apple-system`, `sans-serif`
* **Code & Console Font:** `'JetBrains Mono'`, `'Fira Code'`, `monospace`
* **Strict Mobile Font Rules:**
  * **Editor Code Size:** Minimum `14px` (`0.875rem`) with `1.5` line-height so beginners can easily tap between characters on small screens.
  * **Console / Output Size:** `13px` (`0.8125rem`) with `1.45` line-height and `tabular-nums` for line numbers and file sizes.
  * **Prevent iOS/Android Auto-Zoom:** Keep all `<input>` and `<textarea>` elements at `>= 16px` (`1rem`) on focus.

---

## 3. Android Safe-Area & Viewport Layout

Because PocketCode runs inside an Android Capacitor WebView with a virtual keyboard, enforce strict viewport boundaries:

* **Dynamic Viewport Height:** Always use `100dvh` (`min-h-[100dvh] h-[100dvh]`) instead of `100vh` so the layout resizes cleanly when the Android soft keyboard opens.
* **System Bar Insets:** Apply CSS safe-area padding to top headers and bottom toolbars:
  * Top Header: `pt-[env(safe-area-inset-top)]`
  * Bottom Bars: `pb-[env(safe-area-inset-bottom)]`
* **Zero Horizontal Page Overflow:** Lock the outer shell with `overflow-x-hidden`. Only the code editor canvas, horizontal symbol strip, and console logs may scroll internally.

---

## 4. Touch Targets & Thumb-Zone Ergonomics

* **Minimum Tap Size:** Every interactive button, icon, file tab, and toggle must be at least **`44px × 44px`** (`min-h-[44px] min-w-[44px]`).
* **Target Spacing:** Maintain at least **`8px` (`gap-2`)** between adjacent clickable controls (especially *Run*, *Save*, and *Delete*) to prevent accidental taps.
* **Primary Actions in Bottom Thumb Zone:** Place the **Run ▶** button, **Preview/Console toggle**, and **Quick-Symbol Toolbar** in the lower half of the screen rather than buried in top menus.

---

## 5. Screen-Specific Component Guidelines

### A. Mobile Code Editor & Preview Screen
1. **Compact Top Bar (`48px` height):**
   * Left: Folder/File drawer trigger + Active file name with language icon & unsaved dot indicator (`•`).
   * Right: **Run ▶** pill button (`#238636`), **Templates** icon, and **Settings** icon.
2. **Code Editor Canvas:**
   * Gutter width `36px–44px` with right-aligned muted line numbers (`#484F58`), non-selectable (`select-none`).
   * Highlight the active cursor line subtly (`rgba(56, 139, 253, 0.1)`).
   * Enable horizontal scroll or toggleable word-wrap so deeply indented code stays readable.
3. **Above-Keyboard Quick-Symbol Toolbar (`44px` height):**
   * Horizontal scrollable bar (`overflow-x-auto no-scrollbar`) docked directly above the soft keyboard.
   * Keys: `TAB`, `{`, `}`, `(`, `)`, `<`, `>`, `;`, `=`, `"`, `'`, `/`, `\`, `|`, `&`.
   * Each key button must be at least `40px` wide × `36px` tall with `4px` gap, subtle haptic-style active press state (`active:scale-95 active:bg-[#30363D]`), and `onMouseDown={(e) => e.preventDefault()}` so tapping a symbol **never dismisses the keyboard or loses editor focus**.
4. **Output / Live Preview Drawer:**
   * Use a clean segmented switcher (`Editor` | `Preview` | `Console`) or a resizable bottom drawer (`45%` default height) with a `32px` drag handle, a **Clear Console** button, and distinct error callout cards showing line numbers in plain beginner-friendly language.

### B. Starter Templates Modal / Drawer
* **Card Layout:** 1-column list on phones (`< 640px`), 2-column grid on tablets.
* **Card Contents:** Language badge (e.g., `.html`, `.py`, `.jsx`), template title, 1-line description of what it builds, and an instant **"Open in Editor"** action.
* **Beginner Clarity:** Group by *Instant Web & Games*, *React & TypeScript*, and *Offline Scripting (Python/SQL/Lua)*.

### C. Runtimes Manager Screen (`Settings > Runtimes Manager`)
1. **Storage Summary Banner:** Show total offline runtime disk usage (e.g., *"14.2 MB used on device • 100% Offline Ready"*) and a **"Verify All SHA-256"** action.
2. **Grouped Runtime Cards:**
   * **Built-In Instant (6):** Marked with a green `Ready • 0 KB` pill (no download button needed).
   * **Bundled Offline Pro (3):** Marked with a violet `Bundled • Ready` pill.
   * **On-Demand WASM Packs (5):** Each card shows:
     * Language name, file extension (`.py`, `.sql`, `.lua`, `.pl`, `.awk`), and exact pack size (e.g., `~11.4 MB`).
     * **4 Clear States:**
       1. *Not Installed:* Primary `Download` button with Wi-Fi hint.
       2. *Downloading:* Determinate progress bar (`0–100%`), MB downloaded, and `Cancel` button.
       3. *Verifying:* Spinner with *"Verifying SHA-256..."* label.
       4. *Installed:* Green `Verified Offline` badge + trash icon button (`44px` touch target) with confirmation dialog to free space.

---

## 6. Motion, Accessibility & Anti-Patterns

* **Snappy Transitions:** Keep UI transitions between `150ms–200ms` (`ease-out`). Respect `prefers-reduced-motion`.
* **Color-Blind Safe Status:** Never rely on color alone for runtime status or syntax errors—always pair colors with an icon (`✓`, `!`, `↓`) and clear text label.
* **Strict Anti-Patterns (Never Do These):**
  * Do **not** use hover-only tooltips for essential actions (mobile screens have no hover).
  * Do **not** hide the *Run* button inside a hamburger menu.
  * Do **not** cover the bottom of the code editor with floating action buttons that block the last 3 lines of code.
