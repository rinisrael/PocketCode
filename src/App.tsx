import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Copy,
  Check,
  WrapText,
  Columns2,
  Menu,
  X,
  BookOpen,
  Settings,
  Save,
  FileCode2,
  FilePlus2,
  Terminal,
  Eye,
  Code2,
  PanelBottomOpen,
  AlertCircle,
} from 'lucide-react';
import { CodeEditor, type CodeEditorHandle } from './components/CodeEditor';
import { QuickSymbolBar } from './components/QuickSymbolBar';
import { FileSidebar, type DiskSaveState } from './components/FileSidebar';
import { ExecutionPanel, type PanelTab } from './components/ExecutionPanel';
import { WebPreviewPanel, type PreviewTab } from './components/WebPreviewPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FolderPermissionModal } from './components/FolderPermissionModal';
import { RuntimeDownloadModal } from './components/RuntimeDownloadModal';
import { RuntimesManagerModal } from './components/RuntimesManagerModal';
import { StarterTemplatesModal } from './components/StarterTemplatesModal';
import { SettingsModal } from './components/SettingsModal';
import { NewFileModal } from './components/NewFileModal';
import { AboutPrivacyModal } from './components/AboutPrivacyModal';
import { ProUnlockModal } from './components/ProUnlockModal';
import {
  clearSavedFolderHandle,
  deleteFileFromFolder,
  detectLanguageFromFilename,
  isFileSystemAccessSupported,
  isRunningInIframe,
  loadSavedFolderHandle,
  pickTrustedDirectory,
  queryFolderPermission,
  readSupportedFilesFromFolder,
  renameFileInFolder,
  requestFolderPermission,
  sanitizeLocalFilename,
  saveFolderHandle,
  writeFileToFolder,
  type LocalDirectoryHandle,
} from './utils/localFolder';
import {
  deleteInstalledRuntimePack,
  downloadAndInstallRuntimePack,
  fetchRuntimesManifest,
  getConfiguredManifestUrl,
  isInstantBundledLanguage,
  loadInstalledRuntimes,
  loadInstalledRuntimesFromIdb,
  setConfiguredManifestUrl,
  verifyAllInstalledRuntimePacks,
  type InstalledRuntimeRecord,
  type RuntimeDownloadProgress,
  type RuntimePackSpec,
  type RuntimeVerificationSummary,
} from './utils/runtimeManager';
import {
  hasProAccess,
  isProGatedLanguage,
  loadProLifetimeUnlock,
  saveProLifetimeUnlock,
} from './utils/proEntitlement';
import {
  runJavaScriptLocally,
  runJavaScriptTestsLocally,
} from './utils/localJsRunner';
import {
  compileReactPreviewClientSide,
  runTypeScriptLocally,
  runTypeScriptTestsLocally,
} from './utils/clientReactTsRunner';
import {
  runWasmPackInWorker,
  runWasmPackTestsInWorker,
} from './utils/clientWasmRunner';
import {
  exportWorkspaceAsZip,
  loadLegacyLocalStorageWorkspace,
  loadWorkspaceFromIdb,
  saveWorkspaceToIdb,
} from './utils/workspaceDb';
import {
  LANGUAGE_MAP,
  getBlankTemplateForLanguage,
} from './data/languages';
import {
  buildCanvasGameSrcDoc,
  buildCssSrcDoc,
  buildGlslSrcDoc,
  buildHtmlSrcDoc,
  buildSvgSrcDoc,
  isPreviewLanguage,
} from './utils/previewBuilder';
import type {
  CodeFile,
  ExecutionResponse,
  LanguageId,
  PreviewConsoleEntry,
  StarterTemplate,
  TestCase,
} from './shared/types';

type WorkspaceMode = 'editor' | 'preview' | 'console';

const STORAGE_THEME_KEY = 'codebench_theme';
const STORAGE_FONT_KEY = 'codebench_font_size';
const STORAGE_TAB_SIZE_KEY = 'codebench_tab_size';
const STORAGE_WORD_WRAP_KEY = 'codebench_word_wrap';

function makeUniqueFilename(desiredName: string, existingFiles: CodeFile[]): string {
  const existing = new Set(existingFiles.map((f) => f.name.toLowerCase()));
  if (!existing.has(desiredName.toLowerCase())) return desiredName;

  const isGameJs = desiredName.toLowerCase().endsWith('.game.js');
  const dotIdx = isGameJs ? desiredName.length - '.game.js'.length : desiredName.lastIndexOf('.');
  const stem = dotIdx > 0 ? desiredName.slice(0, dotIdx) : desiredName;
  const ext = dotIdx > 0 ? desiredName.slice(dotIdx) : '';

  let counter = 2;
  while (existing.has(`${stem}-${counter}${ext}`.toLowerCase())) {
    counter += 1;
  }
  return `${stem}-${counter}${ext}`;
}

export default function App() {
  const initialWorkspace = useMemo(() => loadLegacyLocalStorageWorkspace(), []);
  const [files, setFiles] = useState<CodeFile[]>(initialWorkspace.files);
  const [activeFileId, setActiveFileId] = useState<string>(initialWorkspace.activeFileId);
  const [workspaceHydrated, setWorkspaceHydrated] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      const val = Number(localStorage.getItem(STORAGE_FONT_KEY));
      return Number.isFinite(val) && val >= 14 && val <= 18 ? val : 14;
    } catch {
      return 14;
    }
  });

  const [tabSize, setTabSize] = useState<2 | 4>(() => {
    try {
      return localStorage.getItem(STORAGE_TAB_SIZE_KEY) === '4' ? 4 : 2;
    } catch {
      return 2;
    }
  });

  const [wordWrap, setWordWrap] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_WORD_WRAP_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Responsive layout: < 768px full-width tabs; >= 768px split view (with toggle + modal runner)
  const [isWideScreen, setIsWideScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );
  const [splitEnabled, setSplitEnabled] = useState<boolean>(true);
  const [splitPercent, setSplitPercent] = useState(52);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('editor');
  const [consoleUnread, setConsoleUnread] = useState(false);
  const [consoleHasError, setConsoleHasError] = useState(false);

  // Modals & Drawers
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newFileModalOpen, setNewFileModalOpen] = useState(false);
  const [runnerModalOpen, setRunnerModalOpen] = useState(false);
  const [runtimesManagerOpen, setRuntimesManagerOpen] = useState(false);
  const [aboutPrivacyOpen, setAboutPrivacyOpen] = useState(false);

  // Execution & Editor state
  const [activePanelTab, setActivePanelTab] = useState<PanelTab>('output');
  const [activePreviewTab, setActivePreviewTab] = useState<PreviewTab>('preview');
  const [autoRunPreview, setAutoRunPreview] = useState(true);
  const [result, setResult] = useState<ExecutionResponse | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runningMode, setRunningMode] = useState<'single' | 'tests' | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [unsavedIds, setUnsavedIds] = useState<Record<string, boolean>>({});
  const [justSaved, setJustSaved] = useState(false);

  // Local trusted folder sync (File System Access API / Scoped Storage)
  const [localFolderHandle, setLocalFolderHandle] = useState<LocalDirectoryHandle | null>(null);
  const [rememberedFolderHandle, setRememberedFolderHandle] = useState<LocalDirectoryHandle | null>(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderModalMode, setFolderModalMode] = useState<'connect' | 'reconnect'>('connect');
  const [folderError, setFolderError] = useState<string | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const [diskSaveState, setDiskSaveState] = useState<DiskSaveState>('idle');

  // On-demand offline Runtime Packs Manager (IndexedDB)
  const [manifestUrl, setManifestUrl] = useState<string>(getConfiguredManifestUrl);
  const [resolvedManifestUrl, setResolvedManifestUrl] = useState<string>(getConfiguredManifestUrl);
  const [manifestPacks, setManifestPacks] = useState<RuntimePackSpec[]>([]);
  const [manifestLoading, setManifestLoading] = useState(false);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [installedRuntimes, setInstalledRuntimes] = useState<Record<string, InstalledRuntimeRecord>>(
    loadInstalledRuntimes,
  );
  const [activeDownloads, setActiveDownloads] = useState<Record<string, RuntimeDownloadProgress>>(
    {},
  );
  const [verifyingAll, setVerifyingAll] = useState(false);
  const [verifyingPackId, setVerifyingPackId] = useState<LanguageId | null>(null);
  const [verificationSummary, setVerificationSummary] = useState<RuntimeVerificationSummary | null>(
    null,
  );

  // Pro entitlement
  const [proLifetimeUnlocked, setProLifetimeUnlocked] = useState<boolean>(loadProLifetimeUnlock);
  const [proUnlockPromptLang, setProUnlockPromptLang] = useState<LanguageId | null>(null);
  const proAccess = hasProAccess(proLifetimeUnlocked);

  // Pending runtime download modal
  const [pendingDownload, setPendingDownload] = useState<{
    pack: RuntimePackSpec;
    runMode: 'single' | 'tests' | null;
  } | null>(null);
  const [downloadModalError, setDownloadModalError] = useState<string | null>(null);

  // Live Web & Game Preview state
  const [previewSrcDoc, setPreviewSrcDoc] = useState('');
  const [previewRevision, setPreviewRevision] = useState(0);
  const [isBundling, setIsBundling] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [bundleErrorLine, setBundleErrorLine] = useState<number | null>(null);
  const [bundleDurationMs, setBundleDurationMs] = useState<number | null>(null);
  const [consoleEntries, setConsoleEntries] = useState<PreviewConsoleEntry[]>([]);

  const editorRef = useRef<CodeEditorHandle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bundleAbortRef = useRef<AbortController | null>(null);
  const downloadControllersRef = useRef<Record<string, AbortController>>({});
  const saveTimerRef = useRef<number | null>(null);
  const pendingDiskWriteRef = useRef<{ name: string; code: string; id: string } | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const fsSupported = isFileSystemAccessSupported();
  const inIframe = isRunningInIframe();

  const activeFile = useMemo(
    () => (files.length === 0 ? null : files.find((f) => f.id === activeFileId) ?? files[0]),
    [files, activeFileId],
  );

  const inPreviewMode = activeFile ? isPreviewLanguage(activeFile.language) : false;
  const showSideBySide = isWideScreen && splitEnabled && !runnerModalOpen;

  // Responsive breakpoint listener (>= 768px allows side-by-side split view)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsWideScreen(e.matches);
    };
    setIsWideScreen(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Keep workspaceMode valid when switching between preview and scripting files
  useEffect(() => {
    if (!inPreviewMode && workspaceMode === 'preview') {
      setWorkspaceMode('editor');
    }
  }, [inPreviewMode, workspaceMode]);

  // Clear unread console indicator when viewing console
  useEffect(() => {
    const viewingConsole =
      workspaceMode === 'console' ||
      (showSideBySide && (!inPreviewMode || activePreviewTab === 'console')) ||
      (runnerModalOpen && (!inPreviewMode || activePreviewTab === 'console'));
    if (viewingConsole) {
      setConsoleUnread(false);
    }
  }, [workspaceMode, showSideBySide, inPreviewMode, activePreviewTab, runnerModalOpen]);

  // Close runner modal on Escape
  useEffect(() => {
    if (!runnerModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRunnerModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [runnerModalOpen]);

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore quota errors.
    }
  }, [theme]);

  // Persist editor preferences
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FONT_KEY, String(fontSize));
      localStorage.setItem(STORAGE_TAB_SIZE_KEY, String(tabSize));
      localStorage.setItem(STORAGE_WORD_WRAP_KEY, String(wordWrap));
    } catch {
      // Ignore quota errors.
    }
  }, [fontSize, tabSize, wordWrap]);

  // Hydrate offline workspace and installed WASM packs from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    void loadWorkspaceFromIdb().then((saved) => {
      if (cancelled) return;
      if (saved) {
        setFiles(saved.files);
        setActiveFileId(saved.activeFileId);
      }
      setWorkspaceHydrated(true);
    });
    void loadInstalledRuntimesFromIdb().then((idbRuntimes) => {
      if (!cancelled) {
        setInstalledRuntimes(idbRuntimes);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist files and active file selection to IndexedDB (when not synced to a local folder)
  useEffect(() => {
    if (localFolderHandle || !workspaceHydrated) return;
    void saveWorkspaceToIdb(files, activeFile?.id ?? '');
  }, [files, activeFile, localFolderHandle, workspaceHydrated]);

  const loadFilesFromTrustedFolder = useCallback(async (handle: LocalDirectoryHandle) => {
    const { files: diskFiles } = await readSupportedFilesFromFolder(handle);
    if (diskFiles.length > 0) {
      setFiles(diskFiles);
      setActiveFileId(diskFiles[0].id);
    } else {
      setFiles([]);
      setActiveFileId('');
    }
    setUnsavedIds({});
    setResult(null);
    setNetworkError(null);
    setDiskSaveState('saved');
  }, []);

  // Check IndexedDB for a remembered trusted folder on startup
  useEffect(() => {
    if (!fsSupported) return;
    let cancelled = false;
    loadSavedFolderHandle().then(async (saved) => {
      if (cancelled || !saved) return;
      const perm = await queryFolderPermission(saved, 'readwrite');
      if (cancelled) return;
      if (perm === 'granted') {
        try {
          setLocalFolderHandle(saved);
          setRememberedFolderHandle(null);
          await loadFilesFromTrustedFolder(saved);
        } catch {
          setLocalFolderHandle(null);
          setRememberedFolderHandle(saved);
        }
      } else {
        setRememberedFolderHandle(saved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fsSupported, loadFilesFromTrustedFolder]);

  // Flush any queued debounced disk write immediately
  const flushPendingDiskSave = useCallback(
    async (explicitFile?: { name: string; code: string; id?: string }) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const handle = localFolderHandle;
      const target = explicitFile ?? pendingDiskWriteRef.current;
      pendingDiskWriteRef.current = null;
      if (!handle || !target) return;

      setDiskSaveState('saving');
      try {
        await writeFileToFolder(handle, target.name, target.code);
        setDiskSaveState('saved');
        if (target.id) {
          setUnsavedIds((prev) => {
            if (!prev[target.id!]) return prev;
            const next = { ...prev };
            delete next[target.id!];
            return next;
          });
        }
      } catch {
        setDiskSaveState('error');
      }
    },
    [localFolderHandle],
  );

  const scheduleDiskSave = useCallback(
    (id: string, name: string, code: string) => {
      if (!localFolderHandle) return;
      pendingDiskWriteRef.current = { id, name, code };
      setDiskSaveState('saving');
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushPendingDiskSave();
      }, 550);
    },
    [localFolderHandle, flushPendingDiskSave],
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleManualSave = useCallback(async () => {
    if (!activeFile) return;
    if (localFolderHandle) {
      await flushPendingDiskSave({
        id: activeFile.id,
        name: activeFile.name,
        code: activeFile.code,
      });
    } else {
      await saveWorkspaceToIdb(files, activeFile.id);
    }
    setUnsavedIds((prev) => {
      const next = { ...prev };
      delete next[activeFile.id];
      return next;
    });
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1400);
  }, [activeFile, files, flushPendingDiskSave, localFolderHandle]);

  // Folder Modal Handlers
  const handleOpenFolderModal = () => {
    setFolderError(null);
    setFolderModalMode('connect');
    setFolderModalOpen(true);
  };

  const handleOpenReconnectModal = () => {
    setFolderError(null);
    setFolderModalMode('reconnect');
    setFolderModalOpen(true);
  };

  const handleConfirmFolderPermission = async () => {
    setFolderError(null);
    setFolderBusy(true);
    try {
      if (folderModalMode === 'reconnect' && rememberedFolderHandle) {
        const perm = await requestFolderPermission(rememberedFolderHandle, 'readwrite');
        if (perm !== 'granted') {
          setFolderError(
            'Folder permission was not granted. You can grant permission anytime to sync files.',
          );
          return;
        }
        await saveFolderHandle(rememberedFolderHandle);
        setLocalFolderHandle(rememberedFolderHandle);
        setRememberedFolderHandle(null);
        await loadFilesFromTrustedFolder(rememberedFolderHandle);
        setFolderModalOpen(false);
        setDrawerOpen(false);
        return;
      }

      const picked = await pickTrustedDirectory();
      await saveFolderHandle(picked);
      setLocalFolderHandle(picked);
      setRememberedFolderHandle(null);
      await loadFilesFromTrustedFolder(picked);
      setFolderModalOpen(false);
      setDrawerOpen(false);
    } catch (err) {
      const errorObj = err as Error;
      if (errorObj.name === 'AbortError') {
        // User canceled native folder picker
      } else if (errorObj.message === 'PERMISSION_DENIED') {
        setFolderError(
          'Read and write permission is required to load and auto-save files in that folder.',
        );
      } else if (errorObj.name === 'SecurityError') {
        setFolderError(
          'Folder picker is blocked inside an embedded preview frame. Open PocketCode directly in your browser or Android app.',
        );
      } else {
        setFolderError('Could not open that folder. Please try choosing another folder.');
      }
    } finally {
      setFolderBusy(false);
    }
  };

  const handleChooseDifferentFolder = () => {
    setFolderError(null);
    setFolderModalMode('connect');
  };

  const handleRefreshFolder = async () => {
    if (!localFolderHandle) return;
    await flushPendingDiskSave();
    try {
      await loadFilesFromTrustedFolder(localFolderHandle);
    } catch {
      setDiskSaveState('error');
    }
  };

  const handleDisconnectFolder = async () => {
    await flushPendingDiskSave();
    await clearSavedFolderHandle();
    setLocalFolderHandle(null);
    setRememberedFolderHandle(null);
    setDiskSaveState('idle');
    setFolderModalOpen(false);
    const restored = (await loadWorkspaceFromIdb()) ?? loadLegacyLocalStorageWorkspace();
    setFiles(restored.files);
    setActiveFileId(restored.activeFileId);
    setResult(null);
    setNetworkError(null);
  };

  // Runtime Manifest & Download Manager
  const refreshManifest = useCallback(
    async (targetUrl?: string) => {
      const urlToLoad = targetUrl ?? manifestUrl;
      setManifestLoading(true);
      setManifestError(null);
      try {
        const { manifest, resolvedUrl } = await fetchRuntimesManifest(urlToLoad);
        setManifestPacks(manifest.packs);
        setResolvedManifestUrl(resolvedUrl);
      } catch (err) {
        setManifestError((err as Error).message || 'Could not load runtime manifest.');
      } finally {
        setManifestLoading(false);
      }
    },
    [manifestUrl],
  );

  useEffect(() => {
    void refreshManifest();
  }, [refreshManifest]);

  const handleSaveManifestUrl = (nextUrl: string) => {
    try {
      const saved = setConfiguredManifestUrl(nextUrl);
      setManifestUrl(saved);
      void refreshManifest(saved);
    } catch (err) {
      setManifestError((err as Error).message || 'Invalid manifest URL.');
    }
  };

  const handleDownloadRuntimePack = useCallback(
    async (pack: RuntimePackSpec): Promise<boolean> => {
      downloadControllersRef.current[pack.id]?.abort();
      const controller = new AbortController();
      downloadControllersRef.current[pack.id] = controller;

      setDownloadModalError(null);
      setManifestError(null);
      setActiveDownloads((prev) => ({
        ...prev,
        [pack.id]: {
          phase: 'downloading',
          percent: 4,
          downloadedBytes: 0,
          totalBytes: pack.zipBytes || pack.displaySizeBytes,
          stage: 'Preparing download...',
        },
      }));

      try {
        const record = await downloadAndInstallRuntimePack(
          pack,
          resolvedManifestUrl,
          (progress) => {
            setActiveDownloads((prev) => ({
              ...prev,
              [pack.id]: progress,
            }));
          },
          controller.signal,
        );
        setInstalledRuntimes((prev) => ({ ...prev, [pack.id]: record }));
        setVerificationSummary(null);
        return true;
      } catch (err) {
        const errorObj = err as Error;
        if (errorObj.name === 'AbortError') {
          return false;
        }
        const msg = errorObj.message || 'Failed to download runtime pack.';
        setDownloadModalError(msg);
        setManifestError(msg);
        return false;
      } finally {
        if (downloadControllersRef.current[pack.id] === controller) {
          delete downloadControllersRef.current[pack.id];
        }
        setActiveDownloads((prev) => {
          const next = { ...prev };
          delete next[pack.id];
          return next;
        });
      }
    },
    [resolvedManifestUrl],
  );

  const handleCancelRuntimeDownload = useCallback((languageId: LanguageId) => {
    downloadControllersRef.current[languageId]?.abort();
  }, []);

  const handleDeleteRuntimePack = useCallback(async (languageId: LanguageId) => {
    await deleteInstalledRuntimePack(languageId);
    setInstalledRuntimes((prev) => {
      const next = { ...prev };
      delete next[languageId];
      return next;
    });
    setVerificationSummary(null);
  }, []);

  const handleVerifyAllRuntimes = useCallback(async () => {
    if (verifyingAll) return;
    setVerifyingAll(true);
    setVerificationSummary(null);
    try {
      const summary = await verifyAllInstalledRuntimePacks((langId) => {
        setVerifyingPackId(langId);
      });
      setVerificationSummary(summary);
    } finally {
      setVerifyingPackId(null);
      setVerifyingAll(false);
    }
  }, [verifyingAll]);

  // Build live preview document 100% client-side
  const compileAndRenderPreview = useCallback(
    async (file: CodeFile, currentTheme: 'dark' | 'light') => {
      if (!isPreviewLanguage(file.language)) return;

      bundleAbortRef.current?.abort();
      setConsoleEntries([]);
      setConsoleHasError(false);
      setBundleError(null);
      setBundleErrorLine(null);

      if (file.language === 'jsx' || file.language === 'react') {
        const controller = new AbortController();
        bundleAbortRef.current = controller;
        setIsBundling(true);

        try {
          const compiled = await compileReactPreviewClientSide(
            file.language,
            file.code,
            currentTheme,
          );
          if (controller.signal.aborted) return;

          if (compiled.error || !compiled.srcDoc) {
            setBundleError(compiled.error || 'Failed to compile React preview.');
            setBundleErrorLine(compiled.errorLine ?? null);
            setBundleDurationMs(compiled.durationMs ?? null);
            setConsoleHasError(true);
            setConsoleUnread(true);
          } else {
            setBundleError(null);
            setBundleErrorLine(null);
            setBundleDurationMs(compiled.durationMs);
            setPreviewSrcDoc(compiled.srcDoc);
            setPreviewRevision((r) => r + 1);
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            setBundleError(
              (err as Error).message || 'Could not compile React preview offline.',
            );
            setBundleErrorLine(null);
            setConsoleHasError(true);
            setConsoleUnread(true);
          }
        } finally {
          if (bundleAbortRef.current === controller) {
            setIsBundling(false);
            bundleAbortRef.current = null;
          }
        }
        return;
      }

      setIsBundling(false);
      setBundleDurationMs(null);
      let nextDoc = '';
      switch (file.language) {
        case 'html':
          nextDoc = buildHtmlSrcDoc(file.code);
          break;
        case 'css':
          nextDoc = buildCssSrcDoc(file.code);
          break;
        case 'canvas':
          nextDoc = buildCanvasGameSrcDoc(file.code);
          break;
        case 'glsl':
          nextDoc = buildGlslSrcDoc(file.code);
          break;
        case 'svg':
          nextDoc = buildSvgSrcDoc(file.code, currentTheme);
          break;
      }
      setPreviewSrcDoc(nextDoc);
      setPreviewRevision((r) => r + 1);
    },
    [],
  );

  // Auto-update preview when visible
  const lastPreviewFileIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeFile || !inPreviewMode) {
      lastPreviewFileIdRef.current = null;
      return;
    }

    if (isProGatedLanguage(activeFile.language) && !proAccess) {
      return;
    }

    if (!isInstantBundledLanguage(activeFile.language) && !installedRuntimes[activeFile.language]) {
      return;
    }

    const previewVisible = showSideBySide || runnerModalOpen || workspaceMode === 'preview';
    if (!previewVisible) return;

    const isFileSwitch = lastPreviewFileIdRef.current !== activeFile.id;
    lastPreviewFileIdRef.current = activeFile.id;

    if (isFileSwitch) {
      void compileAndRenderPreview(activeFile, theme);
      return;
    }

    if (!autoRunPreview) return;

    const delay = activeFile.language === 'jsx' || activeFile.language === 'react' ? 450 : 250;
    const timer = window.setTimeout(() => {
      void compileAndRenderPreview(activeFile, theme);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    activeFile,
    inPreviewMode,
    autoRunPreview,
    theme,
    compileAndRenderPreview,
    showSideBySide,
    runnerModalOpen,
    workspaceMode,
    installedRuntimes,
    proAccess,
  ]);

  // Resizable split pane drag handlers (wide screen >= 768px)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(72, Math.max(30, pct)));
    };

    const handleMouseUp = () => {
      if (draggingRef.current) {
        draggingRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const startResize = () => {
    draggingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // File CRUD operations
  const updateActiveFile = useCallback(
    (patch: Partial<CodeFile>) => {
      if (!activeFile) return;
      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeFile.id ? { ...f, ...patch, updatedAt: Date.now() } : f,
        ),
      );
      if (typeof patch.code === 'string') {
        setUnsavedIds((prev) => ({ ...prev, [activeFile.id]: true }));
        if (localFolderHandle) {
          scheduleDiskSave(activeFile.id, activeFile.name, patch.code);
        }
      }
    },
    [activeFile, localFolderHandle, scheduleDiskSave],
  );

  const handleCreateFile = (name: string, language: LanguageId) => {
    void flushPendingDiskSave();
    const safeBase = sanitizeLocalFilename(name) ?? `untitled${LANGUAGE_MAP[language].extension}`;
    const finalName = makeUniqueFilename(safeBase, files);
    const code = getBlankTemplateForLanguage(language);
    const created: CodeFile = {
      id: localFolderHandle
        ? `local:${finalName}`
        : `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      language,
      code,
      stdin: '',
      testCases: [],
      updatedAt: Date.now(),
    };
    setFiles((prev) => [created, ...prev]);
    setActiveFileId(created.id);
    setResult(null);
    setNetworkError(null);
    setConsoleEntries([]);
    setConsoleUnread(false);
    setConsoleHasError(false);
    setWorkspaceMode('editor');
    setActivePreviewTab('preview');
    setDrawerOpen(false);

    if (localFolderHandle) {
      void flushPendingDiskSave({ id: created.id, name: created.name, code: created.code });
    }
  };

  const handleRenameFile = (id: string, nextName: string) => {
    const target = files.find((f) => f.id === id);
    if (!target) return;
    const safeNext = sanitizeLocalFilename(nextName);
    if (!safeNext || safeNext === target.name) return;
    const duplicate = files.some(
      (f) => f.id !== id && f.name.toLowerCase() === safeNext.toLowerCase(),
    );
    if (duplicate) return;

    const detectedLang = detectLanguageFromFilename(safeNext) ?? target.language;
    const nextId = localFolderHandle ? `local:${safeNext}` : target.id;

    setFiles((prev) =>
      prev.map((f) =>
        f.id === id
          ? { ...f, id: nextId, name: safeNext, language: detectedLang, updatedAt: Date.now() }
          : f,
      ),
    );
    if (activeFileId === id && nextId !== id) {
      setActiveFileId(nextId);
    }

    if (localFolderHandle) {
      setDiskSaveState('saving');
      void renameFileInFolder(localFolderHandle, target.name, safeNext, target.code)
        .then(() => setDiskSaveState('saved'))
        .catch(() => setDiskSaveState('error'));
    }
  };

  const handleDuplicateFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    if (!target) return;
    void flushPendingDiskSave();
    const finalName = makeUniqueFilename(target.name, files);
    const copy: CodeFile = {
      ...target,
      id: localFolderHandle
        ? `local:${finalName}`
        : `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      testCases: target.testCases.map((tc) => ({ ...tc })),
      updatedAt: Date.now(),
    };
    setFiles((prev) => [copy, ...prev]);
    setActiveFileId(copy.id);
    setWorkspaceMode('editor');
    setDrawerOpen(false);

    if (localFolderHandle) {
      void flushPendingDiskSave({ id: copy.id, name: copy.name, code: copy.code });
    }
  };

  const handleDeleteFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (id === activeFileId) {
        setActiveFileId(next[0]?.id ?? '');
        setResult(null);
        setNetworkError(null);
        setConsoleEntries([]);
        setConsoleUnread(false);
        setConsoleHasError(false);
      }
      return next;
    });
    setUnsavedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (localFolderHandle && target) {
      void deleteFileFromFolder(localFolderHandle, target.name);
    }
  };

  const handleLoadTemplate = (template: StarterTemplate) => {
    void flushPendingDiskSave();
    const finalName = makeUniqueFilename(template.filename, files);
    const created: CodeFile = {
      id: localFolderHandle ? `local:${finalName}` : `tpl-${template.id}-${Date.now()}`,
      name: finalName,
      language: template.language,
      code: template.code,
      stdin: template.stdin,
      testCases: template.testCases.map((tc) => ({ ...tc })),
      updatedAt: Date.now(),
    };
    setFiles((prev) => [created, ...prev]);
    setActiveFileId(created.id);
    setResult(null);
    setNetworkError(null);
    setConsoleEntries([]);
    setConsoleUnread(false);
    setConsoleHasError(false);
    setWorkspaceMode('editor');
    if (isPreviewLanguage(template.language)) {
      setActivePreviewTab('preview');
    } else {
      setActivePanelTab('output');
    }
    setDrawerOpen(false);

    if (localFolderHandle) {
      void flushPendingDiskSave({ id: created.id, name: created.name, code: created.code });
    }
  };

  // Run code locally (WebView sandbox or offline WASM worker)
  const runFileDirectly = useCallback(
    async (file: CodeFile, mode: 'single' | 'tests') => {
      if (localFolderHandle) {
        void flushPendingDiskSave({ id: file.id, name: file.name, code: file.code });
      }

      if (isPreviewLanguage(file.language)) {
        setActivePreviewTab('preview');
        if (!showSideBySide) {
          setWorkspaceMode('preview');
        }
        await compileAndRenderPreview(file, theme);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setRunningMode(mode);
      setNetworkError(null);
      setActivePanelTab('output');
      if (!showSideBySide) {
        setWorkspaceMode('console');
      }

      try {
        let localResponse: ExecutionResponse;

        if (file.language === 'javascript') {
          localResponse =
            mode === 'tests'
              ? await runJavaScriptTestsLocally(file.code, file.testCases)
              : await runJavaScriptLocally(file.code, file.stdin);
        } else if (file.language === 'typescript') {
          localResponse =
            mode === 'tests'
              ? await runTypeScriptTestsLocally(file.code, file.testCases)
              : await runTypeScriptLocally(file.code, file.stdin);
        } else {
          localResponse =
            mode === 'tests'
              ? await runWasmPackTestsInWorker(
                  file.language,
                  file.code,
                  file.testCases,
                  controller.signal,
                )
              : await runWasmPackInWorker(
                  file.language,
                  file.code,
                  file.stdin,
                  controller.signal,
                );
        }

        if (!controller.signal.aborted) {
          setResult(localResponse);
          const hasErr = Boolean(
            localResponse.compileError ||
              localResponse.run?.stderr ||
              (localResponse.run && localResponse.run.exitCode !== 0),
          );
          setConsoleHasError(hasErr);
          if (!showSideBySide && workspaceMode !== 'console') {
            setConsoleUnread(true);
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setNetworkError((err as Error).message || 'Local execution failed. Please try again.');
          setResult(null);
          setConsoleHasError(true);
          setConsoleUnread(true);
        }
      } finally {
        if (abortRef.current === controller) {
          setIsRunning(false);
          setRunningMode(null);
          abortRef.current = null;
        }
      }
    },
    [
      compileAndRenderPreview,
      theme,
      showSideBySide,
      localFolderHandle,
      flushPendingDiskSave,
      workspaceMode,
    ],
  );

  const executeLocally = useCallback(
    async (mode: 'single' | 'tests') => {
      if (!activeFile) return;

      if (isProGatedLanguage(activeFile.language) && !proAccess) {
        setProUnlockPromptLang(activeFile.language);
        return;
      }

      if (!isInstantBundledLanguage(activeFile.language) && !installedRuntimes[activeFile.language]) {
        let pack = manifestPacks.find((p) => p.id === activeFile.language) ?? null;
        if (!pack) {
          try {
            const { manifest, resolvedUrl } = await fetchRuntimesManifest(manifestUrl);
            setManifestPacks(manifest.packs);
            setResolvedManifestUrl(resolvedUrl);
            pack = manifest.packs.find((p) => p.id === activeFile.language) ?? null;
          } catch {
            // Fall through if manifest is unreachable.
          }
        }
        if (pack) {
          setDownloadModalError(null);
          setPendingDownload({ pack, runMode: mode });
          return;
        }
      }

      await runFileDirectly(activeFile, mode);
    },
    [activeFile, installedRuntimes, manifestPacks, manifestUrl, proAccess, runFileDirectly],
  );

  const handleConfirmPendingDownload = async () => {
    if (!pendingDownload) return;
    const { pack, runMode } = pendingDownload;
    const ok = await handleDownloadRuntimePack(pack);
    if (ok) {
      setPendingDownload(null);
      if (runMode && activeFile && activeFile.language === pack.id) {
        await runFileDirectly(activeFile, runMode);
      }
    }
  };

  const handleStopExecution = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setRunningMode(null);
  };

  const handleAppendConsole = useCallback(
    (entry: PreviewConsoleEntry) => {
      setConsoleEntries((prev) => [...prev.slice(-149), entry]);
      if (entry.level === 'error') {
        setConsoleHasError(true);
        if (typeof entry.line === 'number') {
          setBundleErrorLine(entry.line);
        }
      }
      if (workspaceMode !== 'console' && !(showSideBySide && activePreviewTab === 'console')) {
        setConsoleUnread(true);
      }
    },
    [workspaceMode, showSideBySide, activePreviewTab],
  );

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Clipboard may be unavailable.
    }
  };

  const errorLine = inPreviewMode
    ? bundleErrorLine
    : result?.compileErrorLine ?? result?.run?.errorLine ?? null;
  const lineCount = activeFile ? activeFile.code.split('\n').length : 0;
  const activeMeta = activeFile ? LANGUAGE_MAP[activeFile.language] : null;
  const activeIsUnsaved = activeFile ? Boolean(unsavedIds[activeFile.id]) : false;

  const pendingDownloadState = pendingDownload ? activeDownloads[pendingDownload.pack.id] : undefined;

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-hidden flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-[#FFFFFF] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#F0F6FC]">
      {/* Compact Top Header (48px height, 44px touch targets, 8px spacing) */}
      <header className="h-[48px] min-h-[48px] px-2 sm:px-3 border-b border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] flex items-center justify-between gap-2 shrink-0 overflow-hidden">
        {/* Left: 44px Drawer Toggle + Active Filename with Icon & Unsaved Dot + 44px Save */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label={drawerOpen ? 'Close file explorer' : 'Open file explorer'}
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all cursor-pointer shrink-0 lg:hidden"
          >
            {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {activeFile && activeMeta ? (
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#2F81F7]/15 text-[#0969DA] dark:text-[#58A6FF] shrink-0">
                <FileCode2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  title={activeFile.name}
                  className="font-mono text-xs sm:text-sm font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate"
                >
                  {activeFile.name}
                </span>
                {activeIsUnsaved && (
                  <span
                    aria-label="Unsaved changes"
                    title="Unsaved changes"
                    className="text-base leading-none font-bold text-[#D29922] shrink-0"
                  >
                    &bull;
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleManualSave()}
                aria-label="Save current file"
                className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all cursor-pointer shrink-0"
              >
                {justSaved ? (
                  <Check className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950]" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          ) : (
            <span className="font-display text-sm sm:text-base font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate pl-1">
              PocketCode
            </span>
          )}
        </div>

        {/* Right: Run Pill CTA (#238636) + 44px Templates + 44px Settings (gap-2 = 8px) */}
        <div className="flex items-center gap-2 shrink-0">
          {activeFile &&
            (!inPreviewMode && isRunning ? (
              <button
                type="button"
                onClick={handleStopExecution}
                className="min-h-[40px] px-4 rounded-full bg-[#CF222E] dark:bg-[#F85149] hover:opacity-90 active:scale-95 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void executeLocally('single')}
                className="min-h-[40px] px-4 rounded-full bg-[#238636] hover:bg-[#2EA043] active:scale-95 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Run</span>
              </button>
            ))}

          <button
            type="button"
            onClick={() => setTemplatesOpen(true)}
            aria-label="Open Starter Templates"
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open Settings"
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-xl flex items-center justify-center text-[#1F2328] dark:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mode Switcher Bar (44px height: Editor | Preview | Console on phones; Split/Modal toggle on >= 768px) */}
      {activeFile && (
        <div className="h-[44px] min-h-[44px] px-2 sm:px-3 border-b border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#0D1117] flex items-center justify-between gap-2 shrink-0 overflow-hidden">
          {/* Segmented Mode Tabs */}
          <div
            role="tablist"
            aria-label="Workspace view mode"
            className="flex items-center gap-1 flex-1 md:flex-initial min-w-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={showSideBySide ? true : workspaceMode === 'editor'}
              onClick={() => {
                setWorkspaceMode('editor');
                if (isWideScreen && !splitEnabled) setSplitEnabled(false);
              }}
              className={`flex-1 md:flex-initial min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                (!showSideBySide && workspaceMode === 'editor') || showSideBySide
                  ? 'bg-[#2F81F7] text-white'
                  : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#F6F8FA] dark:hover:bg-[#161B22]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Editor</span>
            </button>

            {inPreviewMode && (
              <button
                type="button"
                role="tab"
                aria-selected={!showSideBySide && workspaceMode === 'preview'}
                onClick={() => {
                  if (showSideBySide) {
                    setActivePreviewTab('preview');
                  } else {
                    setWorkspaceMode('preview');
                  }
                  if (activeFile) {
                    void compileAndRenderPreview(activeFile, theme);
                  }
                }}
                className={`flex-1 md:flex-initial min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  (!showSideBySide && workspaceMode === 'preview') ||
                  (showSideBySide && activePreviewTab === 'preview')
                    ? 'bg-[#2F81F7] text-white'
                    : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#F6F8FA] dark:hover:bg-[#161B22]'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Preview</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={
                (!showSideBySide && workspaceMode === 'console') ||
                (showSideBySide && (!inPreviewMode || activePreviewTab === 'console'))
              }
              onClick={() => {
                setConsoleUnread(false);
                if (showSideBySide) {
                  if (inPreviewMode) setActivePreviewTab('console');
                } else {
                  setWorkspaceMode('console');
                }
              }}
              className={`flex-1 md:flex-initial min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                (!showSideBySide && workspaceMode === 'console') ||
                (showSideBySide && (!inPreviewMode || activePreviewTab === 'console'))
                  ? 'bg-[#2F81F7] text-white'
                  : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#F6F8FA] dark:hover:bg-[#161B22]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Console</span>
              {consoleUnread && (
                <span
                  aria-label={consoleHasError ? 'Unread console error' : 'Unread console output'}
                  className="inline-flex items-center gap-0.5 shrink-0"
                >
                  {consoleHasError ? (
                    <AlertCircle className="w-3.5 h-3.5 text-[#F85149]" aria-hidden="true" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#3FB950]" aria-hidden="true" />
                  )}
                </span>
              )}
            </button>
          </div>

          {/* Wide-Screen Controls (>= 768px): Split View Toggle & Run in Modal */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSplitEnabled((s) => !s)}
              aria-pressed={splitEnabled}
              className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                splitEnabled
                  ? 'bg-[#2F81F7]/12 border-[#2F81F7]/40 text-[#0969DA] dark:text-[#58A6FF]'
                  : 'bg-[#F6F8FA] dark:bg-[#161B22] border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Split View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunnerModalOpen(true);
                if (inPreviewMode) {
                  void compileAndRenderPreview(activeFile, theme);
                }
              }}
              aria-label="Open output in modal"
              className="min-h-[36px] px-3 rounded-lg border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] text-[#1F2328] dark:text-[#F0F6FC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <PanelBottomOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Modal</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Workbench Area */}
      <div className="flex-1 flex min-h-0 min-w-0 w-full relative overflow-hidden">
        {/* Desktop Persistent Sidebar (>= 1024px) */}
        <div className="hidden lg:flex h-full shrink-0">
          <FileSidebar
            files={files}
            activeFileId={activeFile?.id ?? ''}
            folderName={localFolderHandle?.name ?? null}
            rememberedFolderName={rememberedFolderHandle?.name ?? null}
            diskSaveState={diskSaveState}
            onRequestNewFile={() => setNewFileModalOpen(true)}
            onRequestOpenFolder={handleOpenFolderModal}
            onRequestReconnectFolder={handleOpenReconnectModal}
            onRefreshFolder={handleRefreshFolder}
            onDisconnectFolder={handleDisconnectFolder}
            onExportWorkspaceZip={() => exportWorkspaceAsZip(files)}
            onSelectFile={(id) => {
              void flushPendingDiskSave();
              setActiveFileId(id);
              setResult(null);
              setNetworkError(null);
              setWorkspaceMode('editor');
            }}
            onRenameFile={handleRenameFile}
            onDuplicateFile={handleDuplicateFile}
            onDeleteFile={handleDeleteFile}
          />
        </div>

        {/* Slide-Over Mobile/Tablet File Explorer Drawer */}
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <FileSidebar
              files={files}
              activeFileId={activeFile?.id ?? ''}
              folderName={localFolderHandle?.name ?? null}
              rememberedFolderName={rememberedFolderHandle?.name ?? null}
              diskSaveState={diskSaveState}
              showCloseButton
              onCloseDrawer={() => setDrawerOpen(false)}
              onRequestNewFile={() => {
                setDrawerOpen(false);
                setNewFileModalOpen(true);
              }}
              onRequestOpenFolder={handleOpenFolderModal}
              onRequestReconnectFolder={handleOpenReconnectModal}
              onRefreshFolder={handleRefreshFolder}
              onDisconnectFolder={handleDisconnectFolder}
              onExportWorkspaceZip={() => {
                exportWorkspaceAsZip(files);
                setDrawerOpen(false);
              }}
              onSelectFile={(id) => {
                void flushPendingDiskSave();
                setActiveFileId(id);
                setResult(null);
                setNetworkError(null);
                setWorkspaceMode('editor');
                setDrawerOpen(false);
              }}
              onRenameFile={handleRenameFile}
              onDuplicateFile={handleDuplicateFile}
              onDeleteFile={handleDeleteFile}
            />
            <button
              type="button"
              aria-label="Close file explorer backdrop"
              onClick={() => setDrawerOpen(false)}
              className="flex-1 bg-black/60 backdrop-blur-[1px]"
            />
          </div>
        )}

        {/* Workspace Content: Beginner Empty State OR Editor + Output/Preview */}
        {!activeFile ? (
          <main className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#FFFFFF] dark:bg-[#0D1117] overflow-y-auto">
            <div className="max-w-sm w-full space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] flex items-center justify-center text-[#2F81F7]">
                <Code2 className="w-8 h-8" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-xl font-bold text-[#1F2328] dark:text-[#F0F6FC]">
                  Ready to code offline
                </h1>
                <p className="text-sm text-[#656D76] dark:text-[#8B949E] leading-relaxed">
                  Open a ready-to-run starter script or create a blank file to begin coding right on your device.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setTemplatesOpen(true)}
                  className="w-full min-h-[44px] px-5 rounded-xl bg-[#238636] hover:bg-[#2EA043] active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Browse Starter Templates</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewFileModalOpen(true)}
                  className="w-full min-h-[44px] px-5 rounded-xl bg-[#F6F8FA] dark:bg-[#21262D] hover:bg-[#EAEFF5] dark:hover:bg-[#30363D] active:scale-[0.98] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#F0F6FC] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Create Blank File</span>
                </button>
              </div>
            </div>
          </main>
        ) : (
          <div
            ref={workspaceRef}
            className="flex-1 flex flex-row min-w-0 min-h-0 overflow-hidden"
          >
            {/* Code Editor Pane (always mounted in split view or when workspaceMode === 'editor') */}
            <main
              className={`${
                showSideBySide || workspaceMode === 'editor' ? 'flex' : 'hidden'
              } flex-col min-w-0 min-h-0 bg-[#FFFFFF] dark:bg-[#0D1117] ${
                showSideBySide ? 'flex-none' : 'flex-1'
              }`}
              style={
                showSideBySide
                  ? { flexBasis: `${splitPercent}%`, flexGrow: 0, flexShrink: 0 }
                  : undefined
              }
            >
              {/* Compact Editor Sub-bar: Language info + Quick Word Wrap Toggle & Copy */}
              <div className="h-[44px] min-h-[44px] px-3 border-b border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA]/70 dark:bg-[#161B22]/70 flex items-center justify-between gap-2 shrink-0 overflow-hidden">
                <div className="flex items-center gap-2 min-w-0 text-xs text-[#656D76] dark:text-[#8B949E]">
                  <span className="font-mono font-semibold text-[#1F2328] dark:text-[#F0F6FC] truncate">
                    {activeMeta?.label}
                  </span>
                  <span aria-hidden="true">&bull;</span>
                  <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                    {lineCount} {lineCount === 1 ? 'line' : 'lines'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setWordWrap((w) => !w)}
                    aria-pressed={wordWrap}
                    aria-label={wordWrap ? 'Disable word wrap' : 'Enable word wrap'}
                    className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      wordWrap
                        ? 'bg-[#2F81F7]/15 border-[#2F81F7]/40 text-[#0969DA] dark:text-[#58A6FF]'
                        : 'bg-transparent border-transparent text-[#656D76] dark:text-[#8B949E] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D]'
                    }`}
                  >
                    <WrapText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Wrap</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    aria-label="Copy code"
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedCode ? (
                      <Check className="w-4 h-4 text-[#1A7F37] dark:text-[#3FB950]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* CodeMirror Canvas */}
              <div className="flex-1 min-h-0 min-w-0 w-full overflow-hidden">
                <CodeEditor
                  ref={editorRef}
                  value={activeFile.code}
                  language={activeFile.language}
                  theme={theme}
                  fontSize={fontSize}
                  tabSize={tabSize}
                  wordWrap={wordWrap}
                  errorLine={errorLine}
                  onChange={(nextCode) => updateActiveFile({ code: nextCode })}
                  onRun={() => void executeLocally('single')}
                  onSave={() => void handleManualSave()}
                />
              </div>

              {/* Above-Keyboard Quick-Symbol Toolbar (44px height) */}
              <QuickSymbolBar
                tabSize={tabSize}
                onInsertSymbol={(sym) => editorRef.current?.insertText(sym)}
              />
            </main>

            {/* Resizable Divider (Wide Screen Split View) */}
            {showSideBySide && (
              <div
                role="separator"
                aria-orientation="vertical"
                onMouseDown={startResize}
                className="w-1.5 shrink-0 bg-[#D0D7DE] dark:bg-[#30363D] hover:bg-[#2F81F7] transition-colors cursor-col-resize"
              />
            )}

            {/* Preview / Console Pane (Side-by-side on >= 768px OR full-width tab on phones) */}
            {(showSideBySide || workspaceMode === 'preview' || workspaceMode === 'console') && (
              <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                {inPreviewMode ? (
                  <WebPreviewPanel
                    srcDoc={previewSrcDoc}
                    revision={previewRevision}
                    activeTab={
                      showSideBySide
                        ? activePreviewTab
                        : workspaceMode === 'console'
                          ? 'console'
                          : 'preview'
                    }
                    onChangeTab={(tab) => {
                      setActivePreviewTab(tab);
                      if (!showSideBySide) {
                        setWorkspaceMode(tab);
                      }
                    }}
                    hideInternalTabs={!showSideBySide}
                    autoRun={autoRunPreview}
                    onToggleAutoRun={() => setAutoRunPreview((a) => !a)}
                    isBundling={isBundling}
                    bundleError={bundleError}
                    bundleErrorLine={bundleErrorLine}
                    bundleDurationMs={bundleDurationMs}
                    consoleEntries={consoleEntries}
                    onAppendConsole={handleAppendConsole}
                    onClearConsole={() => {
                      setConsoleEntries([]);
                      setBundleError(null);
                      setConsoleHasError(false);
                      setConsoleUnread(false);
                    }}
                    onReload={() => void compileAndRenderPreview(activeFile, theme)}
                  />
                ) : (
                  <ExecutionPanel
                    activeTab={activePanelTab}
                    onChangeTab={setActivePanelTab}
                    stdin={activeFile.stdin}
                    onChangeStdin={(nextStdin) => updateActiveFile({ stdin: nextStdin })}
                    testCases={activeFile.testCases}
                    onChangeTestCases={(nextTests: TestCase[]) =>
                      updateActiveFile({ testCases: nextTests })
                    }
                    result={result}
                    networkError={networkError}
                    isRunning={isRunning}
                    runningMode={runningMode}
                    onRunSingle={() => void executeLocally('single')}
                    onRunTests={() => void executeLocally('tests')}
                    onClearOutput={() => {
                      setResult(null);
                      setNetworkError(null);
                      setConsoleHasError(false);
                      setConsoleUnread(false);
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tablet / Landscape Optional Runner Modal */}
      {runnerModalOpen && activeFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={inPreviewMode ? 'Live preview modal' : 'Code execution output modal'}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setRunnerModalOpen(false);
            }
          }}
        >
          <div className="w-full h-full max-w-full sm:max-w-4xl max-h-full sm:max-h-[92dvh] rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#0D1117] shadow-2xl flex flex-col overflow-hidden">
            <div className="min-h-[48px] px-4 border-b border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#161B22] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <span className="font-mono font-bold text-[#1F2328] dark:text-[#F0F6FC] truncate">
                  {activeFile.name}
                </span>
                <span className="text-[#656D76] dark:text-[#8B949E]" aria-hidden="true">
                  &bull;
                </span>
                <span className="text-[#656D76] dark:text-[#8B949E] whitespace-nowrap shrink-0">
                  {inPreviewMode ? 'Live Preview' : 'Console Output'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setRunnerModalOpen(false)}
                aria-label="Close preview modal"
                className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#F0F6FC] hover:bg-[#EAEFF5] dark:hover:bg-[#21262D] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0">
              {inPreviewMode ? (
                <WebPreviewPanel
                  srcDoc={previewSrcDoc}
                  revision={previewRevision}
                  activeTab={activePreviewTab}
                  onChangeTab={setActivePreviewTab}
                  autoRun={autoRunPreview}
                  onToggleAutoRun={() => setAutoRunPreview((a) => !a)}
                  isBundling={isBundling}
                  bundleError={bundleError}
                  bundleErrorLine={bundleErrorLine}
                  bundleDurationMs={bundleDurationMs}
                  consoleEntries={consoleEntries}
                  onAppendConsole={handleAppendConsole}
                  onClearConsole={() => {
                    setConsoleEntries([]);
                    setBundleError(null);
                  }}
                  onReload={() => void compileAndRenderPreview(activeFile, theme)}
                />
              ) : (
                <ExecutionPanel
                  activeTab={activePanelTab}
                  onChangeTab={setActivePanelTab}
                  stdin={activeFile.stdin}
                  onChangeStdin={(nextStdin) => updateActiveFile({ stdin: nextStdin })}
                  testCases={activeFile.testCases}
                  onChangeTestCases={(nextTests: TestCase[]) =>
                    updateActiveFile({ testCases: nextTests })
                  }
                  result={result}
                  networkError={networkError}
                  isRunning={isRunning}
                  runningMode={runningMode}
                  onRunSingle={() => void executeLocally('single')}
                  onRunTests={() => void executeLocally('tests')}
                  onClearOutput={() => {
                    setResult(null);
                    setNetworkError(null);
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals & Sheets */}
      <StarterTemplatesModal
        open={templatesOpen}
        installedRuntimes={installedRuntimes}
        proAccess={proAccess}
        onSelectTemplate={handleLoadTemplate}
        onOpenRuntimesManager={() => setRuntimesManagerOpen(true)}
        onClose={() => setTemplatesOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        theme={theme}
        fontSize={fontSize}
        tabSize={tabSize}
        wordWrap={wordWrap}
        proAccess={proAccess}
        installedRuntimeCount={Object.keys(installedRuntimes).length}
        totalRuntimeCount={manifestPacks.length || 5}
        onChangeTheme={setTheme}
        onChangeFontSize={setFontSize}
        onChangeTabSize={setTabSize}
        onToggleWordWrap={() => setWordWrap((w) => !w)}
        onUnlockPro={() => {
          saveProLifetimeUnlock(true);
          setProLifetimeUnlocked(true);
        }}
        onRestorePurchase={() => {
          const restored = loadProLifetimeUnlock();
          if (restored) {
            setProLifetimeUnlocked(true);
            return true;
          }
          return hasProAccess(false);
        }}
        onOpenRuntimesManager={() => setRuntimesManagerOpen(true)}
        onOpenAboutPrivacy={() => setAboutPrivacyOpen(true)}
        onClose={() => setSettingsOpen(false)}
      />

      <NewFileModal
        open={newFileModalOpen}
        defaultLanguage={activeFile?.language ?? 'html'}
        onCreateFile={handleCreateFile}
        onClose={() => setNewFileModalOpen(false)}
      />

      <FolderPermissionModal
        open={folderModalOpen}
        mode={folderModalMode}
        rememberedFolderName={rememberedFolderHandle?.name ?? null}
        supported={fsSupported}
        inIframe={inIframe}
        errorMessage={folderError}
        busy={folderBusy}
        onConfirm={handleConfirmFolderPermission}
        onChooseDifferent={handleChooseDifferentFolder}
        onForget={handleDisconnectFolder}
        onClose={() => setFolderModalOpen(false)}
      />

      <RuntimeDownloadModal
        open={Boolean(pendingDownload)}
        pack={pendingDownload?.pack ?? null}
        manifestUrl={manifestUrl}
        downloading={Boolean(pendingDownloadState)}
        progress={pendingDownloadState?.percent ?? 0}
        stageLabel={pendingDownloadState?.stage ?? ''}
        errorMessage={downloadModalError}
        onStartDownload={handleConfirmPendingDownload}
        onCancelDownload={
          pendingDownload
            ? () => handleCancelRuntimeDownload(pendingDownload.pack.id)
            : undefined
        }
        onOpenManager={() => {
          setPendingDownload(null);
          setRuntimesManagerOpen(true);
        }}
        onClose={() => {
          setPendingDownload(null);
          setDownloadModalError(null);
        }}
      />

      <RuntimesManagerModal
        open={runtimesManagerOpen}
        packs={manifestPacks}
        installedMap={installedRuntimes}
        proAccess={proAccess}
        manifestUrl={manifestUrl}
        manifestLoading={manifestLoading}
        manifestError={manifestError}
        activeDownloads={activeDownloads}
        verifyingAll={verifyingAll}
        verifyingPackId={verifyingPackId}
        verificationSummary={verificationSummary}
        onVerifyAll={() => void handleVerifyAllRuntimes()}
        onSaveManifestUrl={handleSaveManifestUrl}
        onRefreshManifest={() => void refreshManifest()}
        onDownloadPack={(pack) => void handleDownloadRuntimePack(pack)}
        onCancelDownload={handleCancelRuntimeDownload}
        onDeletePack={(langId) => void handleDeleteRuntimePack(langId)}
        onRequestProUnlock={(langId) => {
          setRuntimesManagerOpen(false);
          setProUnlockPromptLang(langId);
        }}
        onClose={() => setRuntimesManagerOpen(false)}
      />

      <ProUnlockModal
        open={Boolean(proUnlockPromptLang)}
        languageLabel={proUnlockPromptLang ? LANGUAGE_MAP[proUnlockPromptLang].label : 'Pro'}
        languageExt={proUnlockPromptLang ? LANGUAGE_MAP[proUnlockPromptLang].extension : ''}
        onUnlockPreview={() => {
          saveProLifetimeUnlock(true);
          setProLifetimeUnlocked(true);
          setProUnlockPromptLang(null);
        }}
        onClose={() => setProUnlockPromptLang(null)}
      />

      <AboutPrivacyModal
        open={aboutPrivacyOpen}
        onClose={() => setAboutPrivacyOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
