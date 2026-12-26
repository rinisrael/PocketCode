import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Code2,
  Database,
  Download,
  FileCode2,
  Gamepad2,
  Globe,
  Lock,
  Palette,
  Play,
  Shapes,
  Sparkles,
  Terminal,
  X,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { LANGUAGE_MAP, STARTER_TEMPLATES } from '../data/languages';
import { isInstantBundledLanguage, type InstalledRuntimeRecord } from '../utils/runtimeManager';
import { isProGatedLanguage } from '../utils/proEntitlement';
import type { LanguageId, StarterTemplate } from '../shared/types';

type TemplateCategory = 'all' | 'web_games' | 'react_ts' | 'scripting';

interface StarterTemplatesModalProps {
  open: boolean;
  installedRuntimes: Record<string, InstalledRuntimeRecord>;
  proAccess: boolean;
  onSelectTemplate: (template: StarterTemplate) => void;
  onOpenRuntimesManager: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: TemplateCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'web_games', label: 'Instant Web & Games' },
  { id: 'react_ts', label: 'React & TypeScript' },
  { id: 'scripting', label: 'Offline Scripting' },
];

const WEB_GAME_IDS = new Set<LanguageId>(['html', 'css', 'svg', 'javascript', 'canvas', 'glsl']);
const REACT_TS_IDS = new Set<LanguageId>(['jsx', 'react', 'typescript']);
const SCRIPTING_IDS = new Set<LanguageId>(['python', 'sql', 'lua', 'perl', 'awk']);

function getLanguageCategory(lang: LanguageId): TemplateCategory {
  if (WEB_GAME_IDS.has(lang)) return 'web_games';
  if (REACT_TS_IDS.has(lang)) return 'react_ts';
  return 'scripting';
}

function getLanguageBadgeStyle(lang: LanguageId): {
  classes: string;
  Icon: typeof Code2;
} {
  switch (lang) {
    case 'html':
      return {
        classes:
          'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/30',
        Icon: Globe,
      };
    case 'css':
      return {
        classes:
          'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30',
        Icon: Palette,
      };
    case 'svg':
      return {
        classes:
          'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
        Icon: Shapes,
      };
    case 'canvas':
      return {
        classes:
          'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        Icon: Gamepad2,
      };
    case 'glsl':
      return {
        classes:
          'bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30',
        Icon: Sparkles,
      };
    case 'jsx':
    case 'react':
    case 'typescript':
      return {
        classes:
          'bg-[#A371F7]/15 text-[#7C3AED] dark:text-[#D2A8FF] border-[#A371F7]/35',
        Icon: Code2,
      };
    case 'sql':
      return {
        classes:
          'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
        Icon: Database,
      };
    case 'python':
    case 'lua':
    case 'perl':
    case 'awk':
      return {
        classes:
          'bg-[#2F81F7]/12 text-[#0969DA] dark:text-[#58A6FF] border-[#2F81F7]/30',
        Icon: Terminal,
      };
    default:
      return {
        classes:
          'bg-yellow-500/12 text-yellow-800 dark:text-yellow-300 border-yellow-500/30',
        Icon: FileCode2,
      };
  }
}

export function StarterTemplatesModal({
  open,
  installedRuntimes,
  proAccess,
  onSelectTemplate,
  onOpenRuntimesManager,
  onClose,
}: StarterTemplatesModalProps) {
  const [category, setCategory] = useState<TemplateCategory>('all');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const filteredTemplates = useMemo(() => {
    if (category === 'all') return STARTER_TEMPLATES;
    return STARTER_TEMPLATES.filter((tpl) => getLanguageCategory(tpl.language) === category);
  }, [category]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="starter-templates-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px] overflow-hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-3xl flex flex-col bg-[#FFFFFF] dark:bg-[#0D1117] sm:rounded-2xl sm:border sm:border-[#D0D7DE] sm:dark:border-[#30363D] shadow-2xl overflow-hidden overflow-x-hidden">
        {/* Sticky Header with Android Safe-Area Top Padding */}
        <div className="sticky top-0 z-20 shrink-0 pt-[env(safe-area-inset-top)] bg-[#F6F8FA] dark:bg-[#161B22] border-b border-[#D0D7DE] dark:border-[#30363D]">
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#238636]/15 text-[#1A7F37] dark:text-[#3FB950] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="starter-templates-title"
                  className="font-display text-base font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
                >
                  Starter Templates
                </h2>
                <p className="text-xs text-[#656D76] dark:text-[#8B949E] truncate">
                  Tap any ready-to-run script to start coding offline
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Starter Templates"
              className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all duration-150 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Horizontal Scrollable Category Filter Pills (44px min tap height) */}
          <div
            role="tablist"
            aria-label="Filter starter templates by category"
            className="px-4 pb-3 flex items-center gap-2 overflow-x-auto no-scrollbar"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-[#2F81F7] text-white shadow-xs'
                      : 'bg-[#FFFFFF] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#2F81F7]/60'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Card Grid (1 column on phones, 2 columns on tablets) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredTemplates.map((tpl) => {
              const meta = LANGUAGE_MAP[tpl.language];
              const { classes: badgeClasses, Icon: LangIcon } = getLanguageBadgeStyle(tpl.language);
              const needsWasmDownload =
                !isInstantBundledLanguage(tpl.language) && !installedRuntimes[tpl.language];
              const isInstalledWasm =
                SCRIPTING_IDS.has(tpl.language) && Boolean(installedRuntimes[tpl.language]);
              const isPro = isProGatedLanguage(tpl.language);

              return (
                <article
                  key={tpl.id}
                  className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2.5 min-w-0">
                    {/* Top Row: Monospace Language Extension Pill + Status Badges (Icon + Text) */}
                    <div className="flex items-center flex-wrap gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-xs font-semibold shrink-0 ${badgeClasses}`}
                      >
                        <LangIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{meta.extension}</span>
                      </span>

                      {isPro && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#A371F7]/35 bg-[#A371F7]/12 text-[#7C3AED] dark:text-[#D2A8FF] text-[11px] font-semibold shrink-0">
                          {proAccess ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>{proAccess ? 'Pro Ready' : 'Pro'}</span>
                        </span>
                      )}

                      {needsWasmDownload && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#D29922]/40 bg-[#D29922]/15 text-[#9A6700] dark:text-[#E3B341] text-[11px] font-semibold shrink-0">
                          <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Requires Runtime</span>
                        </span>
                      )}

                      {isInstalledWasm && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#3FB950]/35 bg-[#3FB950]/12 text-[#1A7F37] dark:text-[#3FB950] text-[11px] font-semibold shrink-0">
                          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Offline Ready</span>
                        </span>
                      )}
                    </div>

                    {/* Title + Concise 1-Line Beginner Description */}
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate">
                        {tpl.title}
                      </h3>
                      <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 line-clamp-2 leading-relaxed">
                        {tpl.summary}
                      </p>
                    </div>
                  </div>

                  {/* Card Actions (44px min targets, 8px spacing) */}
                  <div className="flex flex-col gap-2 pt-1">
                    {needsWasmDownload && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRuntimesManager();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#D29922]/40 bg-[#D29922]/10 hover:bg-[#D29922]/18 text-[#9A6700] dark:text-[#E3B341] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Install {meta.label} in Runtimes Manager</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSelectTemplate(tpl);
                        onClose();
                      }}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-[#238636] hover:bg-[#2EA043] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                      <span>Open in Editor</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
