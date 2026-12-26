const QUICK_SYMBOLS = [
  '{',
  '}',
  '(',
  ')',
  '<',
  '>',
  ';',
  '=',
  '"',
  "'",
  '/',
  '\\',
  '|',
  '&',
] as const;

interface QuickSymbolBarProps {
  onInsertSymbol: (symbol: string) => void;
}

export function QuickSymbolBar({ onInsertSymbol }: QuickSymbolBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Quick code symbols"
      className="h-10 px-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center gap-1 overflow-x-auto shrink-0 select-none"
    >
      {QUICK_SYMBOLS.map((sym) => (
        <button
          key={sym}
          type="button"
          onMouseDown={(e) => {
            // Keep focus inside the CodeMirror editor so mobile soft keyboards stay open
            e.preventDefault();
          }}
          onClick={() => onInsertSymbol(sym)}
          aria-label={`Insert ${sym}`}
          className="min-w-[34px] h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-blue-600 active:text-white active:border-blue-600 font-mono text-xs font-medium flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          {sym}
        </button>
      ))}
    </div>
  );
}
