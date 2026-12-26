import { useEffect, useState } from 'react';
import { FilePlus2, X, Check } from 'lucide-react';
import {
  BUILTIN_LANGUAGES,
  BUILTIN_PRO_LANGUAGES,
  FREE_PACK_LANGUAGES,
  PRO_PACK_LANGUAGES,
  LANGUAGE_MAP,
} from '../data/languages';
import type { LanguageId } from '../shared/types';

interface NewFileModalProps {
  open: boolean;
  defaultLanguage?: LanguageId;
  onCreateFile: (name: string, language: LanguageId) => void;
  onClose: () => void;
}

const EXTENSION_GROUPS: Array<{
  title: string;
  items: typeof BUILTIN_LANGUAGES;
}> = [
  { title: 'Instant Web & Games', items: BUILTIN_LANGUAGES },
  { title: 'Bundled React & TypeScript (Pro)', items: BUILTIN_PRO_LANGUAGES },
  { title: 'Offline Scripting (Free)', items: FREE_PACK_LANGUAGES },
  { title: 'Offline Scripting (Pro)', items: PRO_PACK_LANGUAGES },
];

function stripKnownExtension(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.endsWith('.game.js')) {
    return raw.slice(0, -'.game.js'.length);
  }
  const dotIdx = raw.lastIndexOf('.');
  if (dotIdx > 0) {
    return raw.slice(0, dotIdx);
  }
  return raw;
}

export function NewFileModal({
  open,
  defaultLanguage = 'html',
  onCreateFile,
  onClose,
}: NewFileModalProps) {
  const [stem, setStem] = useState('');
  const [selectedLang, setSelectedLang] = useState<LanguageId>(defaultLanguage);

  useEffect(() => {
    if (!open) return;
    setStem('');
    setSelectedLang(defaultLanguage);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, defaultLanguage, onClose]);

  if (!open) return null;

  const activeMeta = LANGUAGE_MAP[selectedLang];
  const cleanedStem = stripKnownExtension(stem.trim());
  const previewFilename = `${cleanedStem || 'untitled'}${activeMeta.extension}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateFile(previewFilename, selectedLang);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-file-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px] overflow-hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-h-[94dvh] sm:max-w-lg flex flex-col bg-[#FFFFFF] dark:bg-[#161B22] rounded-t-2xl sm:rounded-2xl border-t sm:border border-[#D0D7DE] dark:border-[#30363D] shadow-2xl overflow-hidden overflow-x-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2F81F7]/15 text-[#0969DA] dark:text-[#58A6FF] flex items-center justify-center shrink-0">
              <FilePlus2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="new-file-modal-title"
                className="font-display text-base font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
              >
                Create New File
              </h2>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E] truncate">
                Name your file and tap a language extension
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close new file modal"
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col min-h-0">
          <div className="p-4 space-y-5 flex-1">
            {/* Filename input (>= 16px text-base prevents Android WebView auto-zoom) */}
            <div className="space-y-2">
              <label
                htmlFor="new-file-name-input"
                className="block text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC]"
              >
                File Name
              </label>
              <div className="flex items-center rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] focus-within:border-[#2F81F7] overflow-hidden">
                <input
                  id="new-file-name-input"
                  type="text"
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={stem}
                  onChange={(e) => setStem(e.target.value)}
                  placeholder="my_project"
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 text-base font-mono bg-transparent text-[#1F2328] dark:text-[#F0F6FC] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none"
                />
                <span className="px-3 py-2 font-mono text-sm font-semibold text-[#0969DA] dark:text-[#58A6FF] bg-[#2F81F7]/10 border-l border-[#D0D7DE] dark:border-[#30363D] shrink-0">
                  {activeMeta.extension}
                </span>
              </div>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
                Will create{' '}
                <code className="font-mono font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                  {previewFilename}
                </code>
              </p>
            </div>

            {/* Tappable Extension Chips */}
            <div className="space-y-3.5">
              <div className="text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC]">
                Choose Extension
              </div>
              {EXTENSION_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#656D76] dark:text-[#8B949E]">
                    {group.title}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {group.items.map((lang) => {
                      const active = selectedLang === lang.id;
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => setSelectedLang(lang.id)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3 rounded-xl border font-mono text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2F81F7] border-[#2F81F7] text-white'
                              : 'bg-[#F6F8FA] dark:bg-[#21262D] border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#F0F6FC] hover:border-[#2F81F7]/60'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span>{lang.extension}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sticky Bottom Actions with Safe Area */}
          <div className="px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117]/60 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#2F81F7] hover:bg-[#1F6FEB] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Create File</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
