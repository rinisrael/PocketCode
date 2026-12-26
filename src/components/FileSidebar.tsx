import { useState } from 'react';
import {
  FileCode2,
  Plus,
  Search,
  Trash2,
  Pencil,
  Check,
  X,
  Sun,
  Moon,
  BookOpen,
  FolderOpen,
  FolderCheck,
  FolderLock,
  RefreshCw,
  Unlink,
  Cpu,
  ShieldCheck,
  Archive,
} from 'lucide-react';
import {
  BUILTIN_LANGUAGES,
  BUILTIN_PRO_LANGUAGES,
  FREE_PACK_LANGUAGES,
  PRO_PACK_LANGUAGES,
  LANGUAGE_MAP,
  STARTER_TEMPLATES,
} from '../data/languages';
import { PWAInstallButton } from './PWAInstallButton';
import type { CodeFile, LanguageId, StarterTemplate } from '../shared/types';

export type DiskSaveState = 'idle' | 'saving' | 'saved' | 'error';

interface FileSidebarProps {
  files: CodeFile[];
  activeFileId: string;
  theme: 'dark' | 'light';
  fontSize: number;
  folderName: string | null;
  rememberedFolderName: string | null;
  diskSaveState: DiskSaveState;
  installedRuntimeCount: number;
  totalRuntimeCount: number;
  onOpenRuntimesManager: () => void;
  onOpenAboutPrivacy: () => void;
  onRequestOpenFolder: () => void;
  onRequestReconnectFolder: () => void;
  onRefreshFolder: () => void;
  onDisconnectFolder: () => void;
  onExportWorkspaceZip: () => void;
  onSelectFile: (id: string) => void;
  onCreateFile: (name: string, language: LanguageId) => void;
  onRenameFile: (id: string, nextName: string) => void;
  onDeleteFile: (id: string) => void;
  onLoadTemplate: (template: StarterTemplate) => void;
  onToggleTheme: () => void;
  onChangeFontSize: (size: number) => void;
}

export function FileSidebar({
  files,
  activeFileId,
  theme,
  fontSize,
  folderName,
  rememberedFolderName,
  diskSaveState,
  installedRuntimeCount,
  totalRuntimeCount,
  onOpenRuntimesManager,
  onOpenAboutPrivacy,
  onRequestOpenFolder,
  onRequestReconnectFolder,
  onRefreshFolder,
  onDisconnectFolder,
  onExportWorkspaceZip,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  onLoadTemplate,
  onToggleTheme,
  onChangeFontSize,
}: FileSidebarProps) {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLang, setNewLang] = useState<LanguageId>('python');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const normalizedQuery = query.trim().toLowerCase();
  const filteredFiles = normalizedQuery
    ? files.filter(
        (f) =>
          f.name.toLowerCase().includes(normalizedQuery) ||
          LANGUAGE_MAP[f.language].label.toLowerCase().includes(normalizedQuery),
      )
    : files;

  const handleStartCreate = () => {
    setCreating(true);
    setNewName('');
  };

  const handleCommitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const meta = LANGUAGE_MAP[newLang];
    const trimmed = newName.trim();
    const base = trimmed || `untitled${meta.extension}`;
    const finalName = base.includes('.') ? base : `${base}${meta.extension}`;
    onCreateFile(finalName, newLang);
    setCreating(false);
    setNewName('');
  };

  const handleStartRename = (file: CodeFile) => {
    setRenamingId(file.id);
    setRenameDraft(file.name);
  };

  const handleCommitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameFile(id, trimmed);
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  return (
    <aside className="flex h-full w-64 max-w-[85vw] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 select-none">
      {/* Local Folder Sync Section */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-950/30">
        {folderName ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <FolderCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span
                  title={folderName}
                  className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
                >
                  {folderName}
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={onRefreshFolder}
                  title="Reload files from disk"
                  aria-label="Reload files from disk"
                  className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onRequestOpenFolder}
                  title="Switch local folder"
                  aria-label="Switch local folder"
                  className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onDisconnectFolder}
                  title="Disconnect local folder"
                  aria-label="Disconnect local folder"
                  className="p-1 rounded text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Auto-save to disk</span>
              <span
                className={
                  diskSaveState === 'error'
                    ? 'text-red-600 dark:text-red-400 font-medium'
                    : diskSaveState === 'saving'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }
              >
                {diskSaveState === 'saving'
                  ? 'Saving...'
                  : diskSaveState === 'error'
                    ? 'Save failed'
                    : 'Saved'}
              </span>
            </div>
          </div>
        ) : rememberedFolderName ? (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 min-w-0 text-xs">
              <FolderLock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span
                title={rememberedFolderName}
                className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate"
              >
                {rememberedFolderName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRequestReconnectFolder}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Grant Access</span>
              </button>
              <button
                type="button"
                onClick={onDisconnectFolder}
                title="Forget saved folder"
                aria-label="Forget saved folder"
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRequestOpenFolder}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-blue-500 dark:hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer min-w-0"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Local Folder</span>
            </button>
            <button
              type="button"
              onClick={onExportWorkspaceZip}
              title="Export all project files as .zip"
              aria-label="Export project as ZIP"
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 dark:hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
            >
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>ZIP</span>
            </button>
          </div>
        )}
        {folderName && (
          <button
            type="button"
            onClick={onExportWorkspaceZip}
            className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            <Archive className="w-3 h-3 shrink-0" />
            <span>Export Project (.zip)</span>
          </button>
        )}
      </div>

      {/* Files Header & Search */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-display">
            {folderName ? 'Folder Files' : 'Workspace Files'}
          </h2>
          <button
            type="button"
            onClick={handleStartCreate}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter files..."
            aria-label="Filter files"
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-blue-500 transition-colors"
          />
        </div>

        {creating && (
          <form
            onSubmit={handleCommitCreate}
            className="mt-3 p-2.5 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
          >
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`e.g. solver${LANGUAGE_MAP[newLang].extension}`}
              aria-label="New file name"
              className="w-full px-2 py-1.5 text-xs font-mono rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <div className="flex items-center gap-1.5">
              <select
                value={newLang}
                onChange={(e) => setNewLang(e.target.value as LanguageId)}
                aria-label="File language"
                className="flex-1 px-2 py-1 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <optgroup label="Built-In Instant (No Download)">
                  {BUILTIN_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label} ({lang.extension})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Built-In Pro Languages (Instant)">
                  {BUILTIN_PRO_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label} ({lang.extension}) — Pro
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Free On-Demand Packs">
                  {FREE_PACK_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label} ({lang.extension})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Pro On-Demand Packs">
                  {PRO_PACK_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label} ({lang.extension}) — Pro
                    </option>
                  ))}
                </optgroup>
              </select>
              <button
                type="submit"
                aria-label="Create file"
                className="p-1.5 rounded bg-blue-600 text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                aria-label="Cancel new file"
                className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Scrollable Files & Starter Templates */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-5">
        {/* Saved Files */}
        <div className="space-y-0.5">
          {filteredFiles.length === 0 ? (
            <p className="px-2.5 py-3 text-xs text-slate-500 dark:text-slate-400">
              No files match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filteredFiles.map((file) => {
              const isActive = file.id === activeFileId;
              const meta = LANGUAGE_MAP[file.language];

              if (renamingId === file.id) {
                return (
                  <div
                    key={file.id}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-white dark:bg-slate-950 border border-blue-500"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitRename(file.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="flex-1 min-w-0 text-xs font-mono bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleCommitRename(file.id)}
                      aria-label="Save filename"
                      className="p-1 text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={file.id}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs transition-colors ${
                    isActive
                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-slate-50 font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFile(file.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <FileCode2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="truncate font-mono text-[12px]">{file.name}</span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 group-hover:hidden">
                      {meta.shortLabel}
                    </span>
                    <div className="hidden group-hover:flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleStartRename(file)}
                        title="Rename file"
                        aria-label={`Rename ${file.name}`}
                        className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {files.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteFile(file.id)}
                          title="Delete file"
                          aria-label={`Delete ${file.name}`}
                          className="p-1 rounded text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Starter Templates */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1.5 px-2.5 mb-2">
            <BookOpen className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-display">
              Starter Templates
            </h2>
          </div>

          <div className="space-y-0.5">
            {STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onLoadTemplate(tpl)}
                className="w-full text-left px-2.5 py-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                    {tpl.title}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                    {LANGUAGE_MAP[tpl.language].shortLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {tpl.summary}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Settings: Runtimes Manager & About / Privacy */}
      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
        <button
          type="button"
          onClick={onOpenRuntimesManager}
          className="w-full inline-flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 dark:hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Runtimes Manager</span>
          </span>
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
            {installedRuntimeCount}/{totalRuntimeCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAboutPrivacy}
          className="w-full inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="truncate">About &amp; Privacy</span>
        </button>
      </div>

      {/* In-App Chrome/iOS Install Action */}
      <PWAInstallButton />

      {/* Bottom Preferences */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="sr-only">Editor font size</span>
          {[13, 14, 15].map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onChangeFontSize(size)}
              className={`px-1.5 py-1 rounded font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                fontSize === size
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                  : 'hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title={`Set font size to ${size}px`}
            >
              {size}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
