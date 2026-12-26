import { useRef } from 'react';

interface SymbolKey {
  id: string;
  label: string;
  ariaLabel: string;
  isTab?: boolean;
}

const SYMBOL_KEYS: SymbolKey[] = [
  { id: 'tab', label: 'TAB', ariaLabel: 'Insert tab indentation', isTab: true },
  { id: 'lbrace', label: '{', ariaLabel: 'Insert left curly brace' },
  { id: 'rbrace', label: '}', ariaLabel: 'Insert right curly brace' },
  { id: 'lparen', label: '(', ariaLabel: 'Insert left parenthesis' },
  { id: 'rparen', label: ')', ariaLabel: 'Insert right parenthesis' },
  { id: 'lt', label: '<', ariaLabel: 'Insert less than symbol' },
  { id: 'gt', label: '>', ariaLabel: 'Insert greater than symbol' },
  { id: 'semi', label: ';', ariaLabel: 'Insert semicolon' },
  { id: 'eq', label: '=', ariaLabel: 'Insert equals sign' },
  { id: 'dquote', label: '"', ariaLabel: 'Insert double quote' },
  { id: 'squote', label: "'", ariaLabel: 'Insert single quote' },
  { id: 'slash', label: '/', ariaLabel: 'Insert forward slash' },
  { id: 'bslash', label: '\\', ariaLabel: 'Insert backslash' },
  { id: 'pipe', label: '|', ariaLabel: 'Insert pipe' },
  { id: 'amp', label: '&', ariaLabel: 'Insert ampersand' },
];

interface QuickSymbolBarProps {
  tabSize?: 2 | 4;
  onInsertSymbol: (text: string) => void;
}

export function QuickSymbolBar({ tabSize = 2, onInsertSymbol }: QuickSymbolBarProps) {
  // Tracks touch interactions so mobile taps never dismiss the keyboard and never double-fire on click
  const lastTouchInsertRef = useRef<number>(0);
  const touchMovedRef = useRef<boolean>(false);
  const touchStartXRef = useRef<number>(0);

  const emitSymbol = (item: SymbolKey) => {
    onInsertSymbol(item.isTab ? ' '.repeat(tabSize) : item.label);
  };

  return (
    <div
      role="toolbar"
      aria-label="Quick symbol toolbar"
      className="h-[44px] min-h-[44px] px-2 border-t border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 select-none"
    >
      {SYMBOL_KEYS.map((item) => (
        <button
          key={item.id}
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            // Keep focus inside the code editor so Android soft keyboards stay open
            e.preventDefault();
          }}
          onTouchStart={(e) => {
            touchMovedRef.current = false;
            touchStartXRef.current = e.touches[0]?.clientX ?? 0;
          }}
          onTouchMove={(e) => {
            const x = e.touches[0]?.clientX ?? 0;
            if (Math.abs(x - touchStartXRef.current) > 8) {
              touchMovedRef.current = true;
            }
          }}
          onTouchEnd={(e) => {
            if (touchMovedRef.current) return;
            // Prevent default focus shift while still allowing horizontal swipe scrolling above
            e.preventDefault();
            lastTouchInsertRef.current = Date.now();
            emitSymbol(item);
          }}
          onClick={() => {
            if (Date.now() - lastTouchInsertRef.current < 400) return;
            emitSymbol(item);
          }}
          aria-label={item.ariaLabel}
          className={`min-w-[40px] h-[36px] ${
            item.isTab ? 'px-2.5 text-[11px] tracking-wide' : 'px-2 text-sm'
          } rounded-lg border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] active:scale-95 active:bg-[#D0D7DE] dark:active:bg-[#30363D] font-mono font-medium flex items-center justify-center shrink-0 transition-transform duration-150 ease-out cursor-pointer`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
