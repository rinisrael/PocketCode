import { useEffect, useState } from 'react';
import {
  FileCode2,
  Plus,
  Search,
  Trash2,
  Pencil,
  Copy,
  X,
  FolderOpen,
  FolderCheck,
  FolderLock,
  RefreshCw,
  Unlink,
  Archive,
  MoreVertical,
  AlertTriangle,
  Check,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { LANGUAGE_MAP } from '../data/languages';
import { formatBytes } from '../utils/runtimeManager';
import { PWAInstallButton } from './PWAInstallButton';
import type { CodeFile } from '../shared/types';

export type DiskSaveState = 'idle' | 'saving' | 'saved' | 'error';

interface FileSidebarProps {
  files: CodeFile[];
  activeFileId: string;
  folderName: string | null;
  rememberedFolderName: string | null;
  diskSaveState: DiskSaveState;
  showCloseButton?: boolean;
  onCloseDrawer?: () => void;
  onRequestNewFile: () => void;
  onRequestOpenFolder: () => void;
  onRequestReconnectFolder: () => void;
  onRefreshFolder: () => void;
  onDisconnectFolder: () => void;
  onExportWorkspaceZip: () => void;
  onSelectFile: (id: string) => void;
  onRenameFile: (id: string, nextName: string) => void;
  onDuplicateFile: (id: string) => void;
  onDeleteFile: (id: string) => void;
}

function getFileSizeBytes(code: string): number {
  return new TextEncoder().encode(code).byteLength;
}

export function FileSidebar({
  files,
  activeFileId,
  folderName,
  rememberedFolderName,
  diskSaveState,
  showCloseButton = false,
  onCloseDrawer,
  onRequestNewFile,
  onRequestOpenFolder,
  onRequestReconnectFolder,
  onRefreshFolder,
  onDisconnectFolder,
  onExportWorkspaceZip,
  onSelectFile,
  onRenameFile,
  onDuplicateFile,
  onDeleteFile,
}: FileSidebarProps) {
  const [query, setQuery] = useState('');
  const [menuFileId, setMenuFileId] = useState<string | null>(null);
  const [renamingFile, setRenamingFile] = useState<CodeFile | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<CodeFile | null>(null);

  useEffect(() => {
    if (!menuFileId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuFileId(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [menuFileId]);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredFiles = normalizedQuery
    ? files.filter(
        (f) =>
          f.name.toLowerCase().includes(normalizedQuery) ||
          LANGUAGE_MAP[f.language].label.toLowerCase().includes(normalizedQuery),
      )
    : files;

  const handleOpenRename = (file: CodeFile) => {
    setMenuFileId(null);
    setRenamingFile(file);
    setRenameDraft(file.name);
  };

  const handleCommitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingFile) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameFile(renamingFile.id, trimmed);
    }
    setRenamingFile(null);
    setRenameDraft('');
  };

  return (
    <>
      <aside
        aria-label="Project files and folder drawer"
        className="flex h-full w-[310px] max-w-[85vw] lg:w-72 shrink-0 flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] border-r border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] select-none overflow-hidden"
      >
        {/* Top Drawer Title & 44px Close Button */}
        <div className="px-4 py-2.5 border-b border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate">
              Project Explorer
            </h2>
            <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] tabular-nums">
              {files.length} {files.length === 1 ? 'file' : 'files'}
            </p>
          </div>

          {showCloseButton && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close file explorer"
              className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Workspace Folder Header (Scoped Storage Explanation + 44px Choose Folder Button) */}
        <div className="px-4 py-3 border-b border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF]/70 dark:bg-[#0D1117]/40 space-y-2.5 shrink-0">
          {folderName ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderCheck
                    className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div
                      title={folderName}
                      className="font-mono text-xs font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
                    >
                      {folderName}
                    </div>
                    <div
                      className={`text-[11px] font-medium flex items-center gap-1 mt-0.5 ${
                        diskSaveState === 'error'
                          ? 'text-[#CF222E] dark:text-[#F85149]'
                          : diskSaveState === 'saving'
                            ? 'text-[#0969DA] dark:text-[#58A6FF]'
                            : 'text-[#1A7F37] dark:text-[#3FB950]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {diskSaveState === 'saving'
                          ? 'Saving to folder...'
                          : diskSaveState === 'error'
                            ? 'Save failed'
                            : 'Scoped Folder Synced'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestOpenFolder}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Choose Folder</span>
                </button>
                <button
                  type="button"
                  onClick={onRefreshFolder}
                  aria-label="Reload files from folder"
                  className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onDisconnectFolder}
                  aria-label="Disconnect local folder"
                  className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#656D76] dark:text-[#8B949E] hover:text-[#CF222E] dark:hover:text-[#F85149] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Unlink className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : rememberedFolderName ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <FolderLock
                  className="w-4 h-4 text-[#9A6700] dark:text-[#D29922] shrink-0"
                  aria-hidden="true"
                />
                <span
                  title={rememberedFolderName}
                  className="font-mono text-xs font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
                >
                  {rememberedFolderName}
                </span>
              </div>
              <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] leading-relaxed">
                Tap below to reconnect access to your chosen private project folder.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestReconnectFolder}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#2F81F7] hover:bg-[#1F6FEB] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Reconnect Folder</span>
                </button>
                <button
                  type="button"
                  onClick={onDisconnectFolder}
                  aria-label="Forget saved folder"
                  className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] text-[#656D76] dark:text-[#8B949E] hover:text-[#CF222E] dark:hover:text-[#F85149] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  className="w-4 h-4 text-[#0969DA] dark:text-[#58A6FF] shrink-0"
                  aria-hidden="true"
                />
                <span className="font-display text-xs font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate">
                  Sandbox Scratchpad
                </span>
              </div>
              <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] leading-relaxed">
                Scoped Storage keeps your files private. Pick one folder on your device to auto-save projects there.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestOpenFolder}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:border-[#2F81F7] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 shrink-0 text-[#2F81F7]" aria-hidden="true" />
                  <span>Choose Folder</span>
                </button>
                <button
                  type="button"
                  onClick={onExportWorkspaceZip}
                  aria-label="Export all project files as ZIP"
                  className="min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:border-[#2F81F7] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>ZIP</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Prominent 44px + New File Button (#2F81F7) & Zoom-Safe Search */}
        <div className="px-4 py-3 border-b border-[#D0D7DE] dark:border-[#30363D] space-y-2.5 shrink-0">
          <button
            type="button"
            onClick={onRequestNewFile}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#2F81F7] hover:bg-[#1F6FEB] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>New File</span>
          </button>

          <div className="relative">
            <Search
              className="w-4 h-4 text-[#656D76] dark:text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files..."
              aria-label="Filter project files"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base rounded-xl bg-[#FFFFFF] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#F0F6FC] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#2F81F7] transition-colors"
            />
          </div>
        </div>

        {/* Touch-Safe File List (min-h-[48px] rows, 44px overflow menu spaced 8px from tap area) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-2.5 space-y-1">
          {filteredFiles.length === 0 ? (
            <div className="px-3 py-8 text-center space-y-1">
              <p className="text-xs font-medium text-[#1F2328] dark:text-[#F0F6FC]">
                {files.length === 0 ? 'No files yet' : `No files match "${query}"`}
              </p>
              <p className="text-[11px] text-[#656D76] dark:text-[#8B949E]">
                {files.length === 0
                  ? 'Tap New File above to create your first script.'
                  : 'Try another filename or clear the filter.'}
              </p>
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isActive = file.id === activeFileId;
              const meta = LANGUAGE_MAP[file.language];
              const sizeBytes = getFileSizeBytes(file.code);
              const menuOpen = menuFileId === file.id;

              return (
                <div key={file.id} className="relative">
                  <div
                    className={`min-h-[48px] flex items-center gap-2 pl-2.5 pr-1 py-1 rounded-xl transition-colors ${
                      isActive
                        ? 'bg-[#EAEFF5] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC]'
                        : 'text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5]/70 dark:hover:bg-[#21262D]/60'
                    }`}
                  >
                    {/* Main Row Tap Target */}
                    <button
                      type="button"
                      onClick={() => {
                        setMenuFileId(null);
                        onSelectFile(file.id);
                      }}
                      className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className={`inline-flex items-center justify-center px-1.5 py-1 rounded-md font-mono text-[10px] font-bold shrink-0 border ${
                          isActive
                            ? 'bg-[#2F81F7]/15 text-[#0969DA] dark:text-[#58A6FF] border-[#2F81F7]/35'
                            : 'bg-[#FFFFFF] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        <FileCode2 className="w-3 h-3 mr-1 shrink-0" aria-hidden="true" />
                        <span>{meta.shortLabel}</span>
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-xs font-semibold truncate">{file.name}</div>
                        <div className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E] tabular-nums">
                          {formatBytes(sizeBytes)}
                        </div>
                      </div>
                    </button>

                    {/* 44px x 44px Overflow Menu Trigger (spaced 8px via gap-2) */}
                    <button
                      type="button"
                      onClick={() => setMenuFileId(menuOpen ? null : file.id)}
                      aria-label={`File options for ${file.name}`}
                      aria-expanded={menuOpen}
                      aria-haspopup="menu"
                      className={`min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        menuOpen
                          ? 'bg-[#2F81F7] text-white'
                          : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#D0D7DE]/40 dark:hover:bg-[#30363D]'
                      }`}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Touch-Safe Inline Action Menu (44px buttons) */}
                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label={`Actions for ${file.name}`}
                      className="mt-1 mb-1.5 mx-1 p-1.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#0D1117] shadow-lg space-y-1"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleOpenRename(file)}
                        className="w-full min-h-[44px] px-3 rounded-lg text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#F6F8FA] dark:hover:bg-[#21262D] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4 text-[#656D76] dark:text-[#8B949E]" aria-hidden="true" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuFileId(null);
                          onDuplicateFile(file.id);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-lg text-xs font-semibold text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#F6F8FA] dark:hover:bg-[#21262D] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Copy className="w-4 h-4 text-[#656D76] dark:text-[#8B949E]" aria-hidden="true" />
                        <span>Duplicate</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuFileId(null);
                          setConfirmDeleteFile(file);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-lg text-xs font-semibold text-[#CF222E] dark:text-[#F85149] hover:bg-[#F85149]/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer ZIP Export when folder connected + PWA Install */}
        {folderName && (
          <div className="px-4 py-2.5 border-t border-[#D0D7DE] dark:border-[#30363D] shrink-0">
            <button
              type="button"
              onClick={onExportWorkspaceZip}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#21262D] hover:border-[#2F81F7] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Export Project (.zip)</span>
            </button>
          </div>
        )}

        <PWAInstallButton />
      </aside>

      {/* Rename File Modal (>= 16px input) */}
      {renamingFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-file-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRenamingFile(null);
          }}
        >
          <form
            onSubmit={handleCommitRename}
            className="w-full max-w-sm rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#161B22] shadow-2xl p-5 space-y-4"
          >
            <div className="space-y-1">
              <h3
                id="rename-file-title"
                className="font-display text-base font-bold text-[#1F2328] dark:text-[#F0F6FC]"
              >
                Rename File
              </h3>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
                Include the file extension (for example{' '}
                <code className="font-mono">{LANGUAGE_MAP[renamingFile.language].extension}</code>).
              </p>
            </div>

            <input
              type="text"
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              aria-label="New file name"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] text-base font-mono text-[#1F2328] dark:text-[#F0F6FC] focus:outline-none focus:border-[#2F81F7]"
            />

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRenamingFile(null)}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#2F81F7] hover:bg-[#1F6FEB] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Save Name</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete File Confirmation Dialog */}
      {confirmDeleteFile && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-file-title"
          aria-describedby="delete-file-desc"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteFile(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#161B22] shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F85149]/15 text-[#CF222E] dark:text-[#F85149] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3
                  id="delete-file-title"
                  className="font-display text-base font-bold text-[#1F2328] dark:text-[#F0F6FC]"
                >
                  Delete {confirmDeleteFile.name}?
                </h3>
                <p
                  id="delete-file-desc"
                  className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 leading-relaxed"
                >
                  This permanently removes the file from your workspace.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteFile(null)}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDeleteFile.id;
                  setConfirmDeleteFile(null);
                  onDeleteFile(id);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#CF222E] hover:bg-[#B91C1C] dark:bg-[#F85149] dark:hover:bg-[#E03E36] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
