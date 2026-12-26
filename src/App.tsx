import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Copy,
  Check,
  Download,
  RotateCcw,
  WrapText,
  Columns2,
  Rows2,
  Menu,
  X,
  ChevronDown,
  PanelBottomOpen,
} from 'lucide-react';
import { CodeEditor } from './components/CodeEditor';
import { FileSidebar, type DiskSaveState } from './components/FileSidebar';
import { ExecutionPanel, type PanelTab } from './components/ExecutionPanel';
import { WebPreviewPanel, type PreviewTab } from './components/WebPreviewPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FolderPermissionModal } from './components/FolderPermissionModal';
import { RuntimeDownloadModal } from './components/RuntimeDownloadModal';
import { RuntimesManagerModal } from './components/RuntimesManagerModal';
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
  type InstalledRuntimeRecord,
  type RuntimePackSpec,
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
  BUILTIN_LANGUAGES,
  BUILTIN_PRO_LANGUAGES,
  FREE_PACK_LANGUAGES,
  PRO_PACK_LANGUAGES,
  LANGUAGE_MAP,
  STARTER_TEMPLATES,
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

const STORAGE_THEME_KEY = 'codebench_theme';
const STORAGE_FONT_KEY = 'codebench_font_size';

function swapFileExtension(filename: string, nextLang: LanguageId): string {
  const nextExt = LANGUAGE_MAP[nextLang].extension;
  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx > 0) {
    return `${filename.slice(0, dotIdx)}${nextExt}`;
  }
  return `${filename}${nextExt}`;
}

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
      return val === 13 || val === 14 || val === 15 ? val : 14;
    } catch {
      return 14;
    }
  });

  const [wordWrap, setWordWrap] = useState(false);
  const [layout, setLayout] = useState<'horizontal' | 'vertical'>('horizontal');
  const [splitPercent, setSplitPercent] = useState(54);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileRunnerOpen, setMobileRunnerOpen] = useState(false);
  const DESKTOP_SPLIT_QUERY = '(min-width: 1280px) and (hover: hover) and (pointer: fine)';
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(DESKTOP_SPLIT_QUERY).matches : true,
  );
  const [activePanelTab, setActivePanelTab] = useState<PanelTab>('output');
  const [activePreviewTab, setActivePreviewTab] = useState<PreviewTab>('preview');
  const [autoRunPreview, setAutoRunPreview] = useState(true);

  const [result, setResult] = useState<ExecutionResponse | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runningMode, setRunningMode] = useState<'single' | 'tests' | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  // Local trusted folder sync (File System Access API)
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
  const [activeDownloads, setActiveDownloads] = useState<
    Record<string, { progress: number; stage: string }>
  >({});
  const [runtimesManagerOpen, setRuntimesManagerOpen] = useState(false);
  const [aboutPrivacyOpen, setAboutPrivacyOpen] = useState(false);
  const [proLifetimeUnlocked, setProLifetimeUnlocked] = useState<boolean>(loadProLifetimeUnlock);
  const [proUnlockPromptLang, setProUnlockPromptLang] = useState<LanguageId | null>(null);
  const proAccess = hasProAccess(proLifetimeUnlocked);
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

  const abortRef = useRef<AbortController | null>(null);
  const bundleAbortRef = useRef<AbortController | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingDiskWriteRef = useRef<{ name: string; code: string } | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const fsSupported = isFileSystemAccessSupported();
  const inIframe = isRunningInIframe();

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) ?? files[0],
    [files, activeFileId],
  );

  const inPreviewMode = isPreviewLanguage(activeFile.language);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px) and (hover: hover) and (pointer: fine)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      if (e.matches) {
        setMobileRunnerOpen(false);
      }
    };
    setIsDesktop(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!mobileRunnerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileRunnerOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileRunnerOpen]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [langMenuOpen]);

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

  // Persist font size
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FONT_KEY, String(fontSize));
    } catch {
      // Ignore quota errors.
    }
  }, [fontSize]);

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
    if (localFolderHandle || !workspaceHydrated || !activeFile) return;
    void saveWorkspaceToIdb(files, activeFile.id);
  }, [files, activeFile, localFolderHandle, workspaceHydrated]);

  const loadFilesFromTrustedFolder = useCallback(async (handle: LocalDirectoryHandle) => {
    const { files: diskFiles } = await readSupportedFilesFromFolder(handle);
    if (diskFiles.length > 0) {
      setFiles(diskFiles);
      setActiveFileId(diskFiles[0].id);
    } else {
      const starter: CodeFile = {
        id: 'local:main.py',
        name: 'main.py',
        language: 'python',
        code: getBlankTemplateForLanguage('python'),
        stdin: '',
        testCases: [],
        updatedAt: Date.now(),
      };
      await writeFileToFolder(handle, starter.name, starter.code);
      setFiles([starter]);
      setActiveFileId(starter.id);
    }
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
    async (explicitFile?: { name: string; code: string }) => {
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
      } catch {
        setDiskSaveState('error');
      }
    },
    [localFolderHandle],
  );

  const scheduleDiskSave = useCallback(
    (name: string, code: string) => {
      if (!localFolderHandle) return;
      pendingDiskWriteRef.current = { name, code };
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
          setFolderError('Folder permission was not granted. You can grant permission anytime to sync files.');
          return;
        }
        await saveFolderHandle(rememberedFolderHandle);
        setLocalFolderHandle(rememberedFolderHandle);
        setRememberedFolderHandle(null);
        await loadFilesFromTrustedFolder(rememberedFolderHandle);
        setFolderModalOpen(false);
        setMobileMenuOpen(false);
        return;
      }

      const picked = await pickTrustedDirectory();
      await saveFolderHandle(picked);
      setLocalFolderHandle(picked);
      setRememberedFolderHandle(null);
      await loadFilesFromTrustedFolder(picked);
      setFolderModalOpen(false);
      setMobileMenuOpen(false);
    } catch (err) {
      const errorObj = err as Error;
      if (errorObj.name === 'AbortError') {
        // User canceled the native Chrome folder picker.
      } else if (errorObj.message === 'PERMISSION_DENIED') {
        setFolderError('Read and write permission is required to load and auto-save files in that folder.');
      } else if (errorObj.name === 'SecurityError') {
        setFolderError(
          'Chrome blocked the folder picker inside this embedded frame. Open the published app directly in a Chrome tab or installed Chrome window.',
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

  // Load downloadable runtime packs from configurable HTTPS manifest JSON URL (with local fallback)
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
      setDownloadModalError(null);
      setActiveDownloads((prev) => ({
        ...prev,
        [pack.id]: { progress: 4, stage: 'Preparing runtime download...' },
      }));
      try {
        const record = await downloadAndInstallRuntimePack(
          pack,
          resolvedManifestUrl,
          (progress, stage) => {
            setActiveDownloads((prev) => ({
              ...prev,
              [pack.id]: { progress, stage },
            }));
          },
        );
        setInstalledRuntimes((prev) => ({ ...prev, [pack.id]: record }));
        return true;
      } catch (err) {
        const msg = (err as Error).message || 'Failed to download runtime pack.';
        setDownloadModalError(msg);
        setManifestError(msg);
        return false;
      } finally {
        setActiveDownloads((prev) => {
          const next = { ...prev };
          delete next[pack.id];
          return next;
        });
      }
    },
    [resolvedManifestUrl],
  );

  const handleDeleteRuntimePack = useCallback(async (languageId: LanguageId) => {
    await deleteInstalledRuntimePack(languageId);
    setInstalledRuntimes((prev) => {
      const next = { ...prev };
      delete next[languageId];
      return next;
    });
  }, []);

  // Build live preview document 100% client-side for Web, Game, and bundled React JSX/TSX
  const compileAndRenderPreview = useCallback(
    async (file: CodeFile, currentTheme: 'dark' | 'light') => {
      if (!isPreviewLanguage(file.language)) return;

      bundleAbortRef.current?.abort();
      setConsoleEntries([]);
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

  // Immediately render preview when switching to a Built-In or installed Web/Game file
  const lastPreviewFileIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!inPreviewMode) {
      lastPreviewFileIdRef.current = null;
      return;
    }

    // Respect pro_lifetime_unlock (and ENABLE_LOCAL_PREVIEW_MODE) for Built-In Pro languages
    if (isProGatedLanguage(activeFile.language) && !proAccess) {
      return;
    }

    // Bundled instant languages (Built-In + Built-In Pro JSX/TSX/TS) run immediately without a download
    if (!isInstantBundledLanguage(activeFile.language) && !installedRuntimes[activeFile.language]) {
      return;
    }

    if (!isDesktop && !mobileRunnerOpen) {
      return;
    }

    const isFileSwitch = lastPreviewFileIdRef.current !== activeFile.id;
    lastPreviewFileIdRef.current = activeFile.id;

    if (isFileSwitch) {
      compileAndRenderPreview(activeFile, theme);
      return;
    }

    if (!autoRunPreview) return;

    const delay = activeFile.language === 'jsx' || activeFile.language === 'react' ? 450 : 250;
    const timer = window.setTimeout(() => {
      compileAndRenderPreview(activeFile, theme);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    activeFile,
    inPreviewMode,
    autoRunPreview,
    theme,
    compileAndRenderPreview,
    isDesktop,
    mobileRunnerOpen,
    installedRuntimes,
    proAccess,
  ]);

  // Resizable split pane drag handlers
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const isSideBySide = layout === 'horizontal' && window.innerWidth >= 1024;
      if (isSideBySide) {
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setSplitPercent(Math.min(70, Math.max(32, pct)));
      } else {
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setSplitPercent(Math.min(72, Math.max(28, pct)));
      }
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
  }, [layout]);

  const startResize = () => {
    draggingRef.current = true;
    const isSideBySide = layout === 'horizontal' && window.innerWidth >= 1024;
    document.body.style.cursor = isSideBySide ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
  };

  const updateActiveFile = useCallback(
    (patch: Partial<CodeFile>) => {
      if (!activeFile) return;
      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeFile.id ? { ...f, ...patch, updatedAt: Date.now() } : f,
        ),
      );
      if (localFolderHandle && typeof patch.code === 'string') {
        scheduleDiskSave(activeFile.name, patch.code);
      }
    },
    [activeFile, localFolderHandle, scheduleDiskSave],
  );

  const handleSelectLanguage = (nextLang: LanguageId) => {
    if (!activeFile || activeFile.language === nextLang) return;
    void flushPendingDiskSave();

    const existing = files.find((f) => f.language === nextLang);
    if (existing) {
      setActiveFileId(existing.id);
      setResult(null);
      setNetworkError(null);
      setActivePreviewTab('preview');
      return;
    }

    const template = STARTER_TEMPLATES.find((t) => t.language === nextLang);
    const desiredName = template ? template.filename : swapFileExtension(activeFile.name, nextLang);
    const finalName = makeUniqueFilename(desiredName, files);
    const code = template ? template.code : getBlankTemplateForLanguage(nextLang);
    const created: CodeFile = {
      id: localFolderHandle ? `local:${finalName}` : `file-${nextLang}-${Date.now()}`,
      name: finalName,
      language: nextLang,
      code,
      stdin: template ? template.stdin : '',
      testCases: template ? template.testCases : [],
      updatedAt: Date.now(),
    };
    setFiles((prev) => [created, ...prev]);
    setActiveFileId(created.id);
    setResult(null);
    setNetworkError(null);
    setActivePreviewTab('preview');

    if (localFolderHandle) {
      void flushPendingDiskSave({ name: created.name, code: created.code });
    }
  };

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
    setActivePreviewTab('preview');
    setMobileMenuOpen(false);

    if (localFolderHandle) {
      void flushPendingDiskSave({ name: created.name, code: created.code });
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

  const handleDeleteFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    setFiles((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((f) => f.id !== id);
      if (id === activeFileId) {
        setActiveFileId(next[0].id);
        setResult(null);
        setNetworkError(null);
      }
      return next;
    });
    if (localFolderHandle && target && files.length > 1) {
      void deleteFileFromFolder(localFolderHandle, target.name);
    }
  };

  const handleLoadTemplate = (template: StarterTemplate) => {
    void flushPendingDiskSave();
    const finalName = localFolderHandle
      ? makeUniqueFilename(template.filename, files)
      : template.filename;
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
    if (isPreviewLanguage(template.language)) {
      setActivePreviewTab('preview');
    } else {
      setActivePanelTab('output');
    }
    setMobileMenuOpen(false);

    if (localFolderHandle) {
      void flushPendingDiskSave({ name: created.name, code: created.code });
    }
  };

  const runFileDirectly = useCallback(
    async (file: CodeFile, mode: 'single' | 'tests') => {
      if (localFolderHandle) {
        void flushPendingDiskSave({ name: file.name, code: file.code });
      }

      if (!isDesktop) {
        setMobileRunnerOpen(true);
      }

      if (isPreviewLanguage(file.language)) {
        setActivePreviewTab('preview');
        compileAndRenderPreview(file, theme);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setRunningMode(mode);
      setNetworkError(null);
      setActivePanelTab('output');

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
          // On-demand WASM/JS offline packs (.py, .sql, .lua, .pl, .awk) execute inside an isolated Web Worker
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
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setNetworkError((err as Error).message || 'Local execution failed. Please try again.');
          setResult(null);
        }
      } finally {
        if (abortRef.current === controller) {
          setIsRunning(false);
          setRunningMode(null);
          abortRef.current = null;
        }
      }
    },
    [compileAndRenderPreview, theme, isDesktop, localFolderHandle, flushPendingDiskSave],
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

  const handleAppendConsole = useCallback((entry: PreviewConsoleEntry) => {
    setConsoleEntries((prev) => [...prev.slice(-149), entry]);
    if (entry.level === 'error' && typeof entry.line === 'number') {
      setBundleErrorLine(entry.line);
    }
  }, []);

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

  const handleDownloadCode = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleResetFile = () => {
    if (!activeFile) return;
    const matchedTemplate = STARTER_TEMPLATES.find(
      (t) => t.filename === activeFile.name && t.language === activeFile.language,
    );
    updateActiveFile({
      code: matchedTemplate
        ? matchedTemplate.code
        : getBlankTemplateForLanguage(activeFile.language),
    });
    setResult(null);
    setNetworkError(null);
    setBundleError(null);
    setBundleErrorLine(null);
  };

  const errorLine = inPreviewMode
    ? bundleErrorLine
    : result?.compileErrorLine ?? result?.run?.errorLine ?? null;
  const lineCount = activeFile ? activeFile.code.split('\n').length : 0;
  const activeMeta = LANGUAGE_MAP[activeFile.language];
  const runtimeVersion = activeMeta.defaultVersion;

  return (
    <div className="fixed inset-0 w-full h-full max-w-full overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar: strict 3-zone contract */}
      <header className="w-full max-w-full h-14 px-2.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6 shrink-0">
        {/* Zone 1: Brand + Breadcrumb */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle files sidebar"
            className="lg:hidden p-1.5 sm:p-2 -ml-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <span className="font-display text-[13px] sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
            PocketCode
          </span>
          <span className="hidden xl:inline text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">
            /
          </span>
          <span className="hidden xl:inline font-mono text-xs text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
            {activeFile.name}
          </span>
        </div>

        {/* Zone 2: Single unified Language dropdown across all viewports */}
        <div ref={langMenuRef} className="relative flex items-center justify-center min-w-0 shrink">
          <button
            type="button"
            onClick={() => setLangMenuOpen((open) => !open)}
            aria-expanded={langMenuOpen}
            aria-haspopup="menu"
            aria-label="Select programming language"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-w-0 max-w-full cursor-pointer"
          >
            <span className="hidden sm:inline text-slate-500 dark:text-slate-400 font-normal">
              Language:
            </span>
            <span className="truncate max-w-[96px] sm:max-w-[160px]">{activeMeta.label}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform ${
                langMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {langMenuOpen && (
            <div
              role="menu"
              className="fixed inset-x-3 top-[60px] sm:absolute sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-full sm:mt-2 sm:w-80 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-50"
            >
              <div className="max-h-[70dvh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                <div className="py-1">
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Built-In Instant ({BUILTIN_LANGUAGES.length})
                  </div>
                  {BUILTIN_LANGUAGES.map((lang) => {
                    const isCurrent = activeFile.language === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleSelectLanguage(lang.id);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-medium'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">{lang.label}</span>
                        <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                          {lang.extension}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="py-1">
                  <div className="px-3 py-1 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>Built-In Pro Languages ({BUILTIN_PRO_LANGUAGES.length})</span>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400">Instant</span>
                  </div>
                  {BUILTIN_PRO_LANGUAGES.map((lang) => {
                    const isCurrent = activeFile.language === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleSelectLanguage(lang.id);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-medium'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{lang.label}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 shrink-0">
                            Pro
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                          {lang.extension}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="py-1">
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Free On-Demand Packs ({FREE_PACK_LANGUAGES.length})
                  </div>
                  {FREE_PACK_LANGUAGES.map((lang) => {
                    const isCurrent = activeFile.language === lang.id;
                    const isInstalled = Boolean(installedRuntimes[lang.id]);
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleSelectLanguage(lang.id);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-medium'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">{lang.label}</span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                          <span>{lang.extension}</span>
                          {isInstalled ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Download className="w-3 h-3 text-slate-400" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="py-1">
                  <div className="px-3 py-1 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>Pro On-Demand Packs ({PRO_PACK_LANGUAGES.length})</span>
                  </div>
                  {PRO_PACK_LANGUAGES.map((lang) => {
                    const isCurrent = activeFile.language === lang.id;
                    const isInstalled = Boolean(installedRuntimes[lang.id]);
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleSelectLanguage(lang.id);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-medium'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{lang.label}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 shrink-0">
                            Pro
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                          <span>{lang.extension}</span>
                          {isInstalled ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Download className="w-3 h-3 text-slate-400" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {!inPreviewMode && isRunning ? (
            <button
              type="button"
              onClick={handleStopExecution}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => executeLocally('single')}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="sm:hidden">Run</span>
              <span className="hidden sm:inline">{inPreviewMode ? 'Run Preview' : 'Run Code'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workbench Area */}
      <div className="flex-1 flex min-h-0 min-w-0 w-full relative overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex h-full">
          <FileSidebar
            files={files}
            activeFileId={activeFile.id}
            theme={theme}
            fontSize={fontSize}
            folderName={localFolderHandle?.name ?? null}
            rememberedFolderName={rememberedFolderHandle?.name ?? null}
            diskSaveState={diskSaveState}
            installedRuntimeCount={Object.keys(installedRuntimes).length}
            totalRuntimeCount={manifestPacks.length || 5}
            onOpenRuntimesManager={() => setRuntimesManagerOpen(true)}
            onOpenAboutPrivacy={() => setAboutPrivacyOpen(true)}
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
            }}
            onCreateFile={handleCreateFile}
            onRenameFile={handleRenameFile}
            onDeleteFile={handleDeleteFile}
            onLoadTemplate={handleLoadTemplate}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onChangeFontSize={setFontSize}
          />
        </div>

        {/* Mobile Sidebar Overlay */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 top-14 z-40 flex">
            <FileSidebar
              files={files}
              activeFileId={activeFile.id}
              theme={theme}
              fontSize={fontSize}
              folderName={localFolderHandle?.name ?? null}
              rememberedFolderName={rememberedFolderHandle?.name ?? null}
              diskSaveState={diskSaveState}
              installedRuntimeCount={Object.keys(installedRuntimes).length}
              totalRuntimeCount={manifestPacks.length || 5}
              onOpenRuntimesManager={() => {
                setMobileMenuOpen(false);
                setRuntimesManagerOpen(true);
              }}
              onOpenAboutPrivacy={() => {
                setMobileMenuOpen(false);
                setAboutPrivacyOpen(true);
              }}
              onRequestOpenFolder={handleOpenFolderModal}
              onRequestReconnectFolder={handleOpenReconnectModal}
              onRefreshFolder={handleRefreshFolder}
              onDisconnectFolder={handleDisconnectFolder}
              onExportWorkspaceZip={() => {
                exportWorkspaceAsZip(files);
                setMobileMenuOpen(false);
              }}
              onSelectFile={(id) => {
                void flushPendingDiskSave();
                setActiveFileId(id);
                setResult(null);
                setNetworkError(null);
                setMobileMenuOpen(false);
              }}
              onCreateFile={handleCreateFile}
              onRenameFile={handleRenameFile}
              onDeleteFile={handleDeleteFile}
              onLoadTemplate={handleLoadTemplate}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              onChangeFontSize={setFontSize}
            />
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 bg-slate-950/40 backdrop-blur-[1px]"
            />
          </div>
        )}

        {/* Split Editor + Output/Preview Canvas (Desktop) | Full Editor + Modal Runner (Tablet Portrait/Landscape & Mobile) */}
        <div
          ref={workspaceRef}
          className={`flex-1 flex min-w-0 min-h-0 ${
            isDesktop && layout === 'horizontal' ? 'flex-row' : 'flex-col'
          }`}
        >
          {/* Editor Pane */}
          <main
            className={`@container flex flex-col min-w-0 min-h-0 bg-white dark:bg-[#0b1120] ${
              isDesktop ? 'flex-none' : 'flex-1'
            }`}
            style={
              isDesktop
                ? {
                    flexBasis: `${splitPercent}%`,
                    flexGrow: 0,
                    flexShrink: 0,
                  }
                : undefined
            }
          >
            {/* Editor Utility Toolbar (container-query responsive so items never overlap) */}
            <div className="h-11 px-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-2 shrink-0 overflow-hidden">
              <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden text-xs">
                <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200 truncate min-w-0">
                  {activeFile.name}
                </span>
                <span className="hidden @[440px]:inline text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="hidden @[440px]:inline text-slate-500 dark:text-slate-400 truncate min-w-0">
                  {runtimeVersion}
                </span>
                <span className="hidden @[340px]:inline text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="hidden @[340px]:inline font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                  {lineCount} {lineCount === 1 ? 'line' : 'lines'}
                </span>
                {localFolderHandle && (
                  <>
                    <span className="hidden @[520px]:inline text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`hidden @[520px]:inline whitespace-nowrap shrink-0 ${
                        diskSaveState === 'error'
                          ? 'text-red-600 dark:text-red-400'
                          : diskSaveState === 'saving'
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {diskSaveState === 'saving'
                        ? 'Saving...'
                        : diskSaveState === 'error'
                          ? 'Save failed'
                          : 'Saved to disk'}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                {!isDesktop && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileRunnerOpen(true);
                      if (inPreviewMode) {
                        compileAndRenderPreview(activeFile, theme);
                      }
                    }}
                    title={inPreviewMode ? 'Open preview modal' : 'Open output modal'}
                    aria-label={inPreviewMode ? 'Open preview modal' : 'Open output modal'}
                    className="inline-flex items-center gap-1 p-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <PanelBottomOpen className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyCode}
                  title="Copy source code"
                  aria-label="Copy source code"
                  className="inline-flex items-center gap-1 p-1.5 @[620px]:px-2 @[620px]:py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden @[620px]:inline">{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCode}
                  title="Download file"
                  aria-label="Download file"
                  className="inline-flex items-center gap-1 p-1.5 @[620px]:px-2 @[620px]:py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden @[620px]:inline">Download</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetFile}
                  title="Reset code to starter template"
                  aria-label="Reset code to starter template"
                  className="inline-flex items-center gap-1 p-1.5 @[620px]:px-2 @[620px]:py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden @[620px]:inline">Reset</span>
                </button>

                <button
                  type="button"
                  onClick={() => setWordWrap((w) => !w)}
                  title={wordWrap ? 'Disable word wrap' : 'Enable word wrap'}
                  aria-label={wordWrap ? 'Disable word wrap' : 'Enable word wrap'}
                  aria-pressed={wordWrap}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    wordWrap
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <WrapText className="w-3.5 h-3.5" />
                </button>

                {isDesktop && (
                  <button
                    type="button"
                    onClick={() =>
                      setLayout((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'))
                    }
                    title={
                      layout === 'horizontal'
                        ? 'Switch to stacked layout'
                        : 'Switch to side-by-side layout'
                    }
                    aria-label={
                      layout === 'horizontal'
                        ? 'Switch to stacked layout'
                        : 'Switch to side-by-side layout'
                    }
                    className="inline-flex p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {layout === 'horizontal' ? (
                      <Rows2 className="w-3.5 h-3.5" />
                    ) : (
                      <Columns2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* CodeMirror Surface */}
            <div className="flex-1 min-h-0 min-w-0 w-full overflow-hidden">
              <CodeEditor
                value={activeFile.code}
                language={activeFile.language}
                theme={theme}
                fontSize={fontSize}
                wordWrap={wordWrap}
                errorLine={errorLine}
                onChange={(nextCode) => updateActiveFile({ code: nextCode })}
                onRun={() => executeLocally('single')}
                onSave={() => {
                  if (localFolderHandle) {
                    void flushPendingDiskSave({ name: activeFile.name, code: activeFile.code });
                  }
                }}
              />
            </div>
          </main>

          {/* Desktop Resizable Divider & Side/Bottom Runner Pane */}
          {isDesktop && (
            <>
              <div
                role="separator"
                aria-orientation={layout === 'horizontal' ? 'vertical' : 'horizontal'}
                onMouseDown={startResize}
                className={`shrink-0 bg-slate-200 dark:bg-slate-800 hover:bg-blue-500/70 dark:hover:bg-blue-500/70 transition-colors ${
                  layout === 'horizontal'
                    ? 'w-1 cursor-col-resize'
                    : 'h-1.5 cursor-row-resize'
                }`}
              />

              <div className="flex-1 min-w-0 min-h-0">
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
                    bundleDurationMs={bundleDurationMs}
                    consoleEntries={consoleEntries}
                    onAppendConsole={handleAppendConsole}
                    onClearConsole={() => setConsoleEntries([])}
                    onReload={() => compileAndRenderPreview(activeFile, theme)}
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
                    onRunSingle={() => executeLocally('single')}
                    onRunTests={() => executeLocally('tests')}
                    onClearOutput={() => {
                      setResult(null);
                      setNetworkError(null);
                    }}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tablet & Mobile Execution / Preview Modal */}
      {!isDesktop && mobileRunnerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={inPreviewMode ? 'Live preview modal' : 'Code execution output modal'}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/65 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setMobileRunnerOpen(false);
            }
          }}
        >
          <div className="w-full h-full max-w-full sm:max-w-4xl max-h-full sm:max-h-[92dvh] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header with Top-Right Close Button */}
            <div className="h-12 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {activeFile.name}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  {inPreviewMode ? 'Live Preview' : 'Execution Output'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMobileRunnerOpen(false)}
                aria-label="Close modal"
                className="inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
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
                  bundleDurationMs={bundleDurationMs}
                  consoleEntries={consoleEntries}
                  onAppendConsole={handleAppendConsole}
                  onClearConsole={() => setConsoleEntries([])}
                  onReload={() => compileAndRenderPreview(activeFile, theme)}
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
                  onRunSingle={() => executeLocally('single')}
                  onRunTests={() => executeLocally('tests')}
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
        downloading={Boolean(pendingDownload && activeDownloads[pendingDownload.pack.id])}
        progress={
          pendingDownload ? (activeDownloads[pendingDownload.pack.id]?.progress ?? 0) : 0
        }
        stageLabel={
          pendingDownload ? (activeDownloads[pendingDownload.pack.id]?.stage ?? '') : ''
        }
        errorMessage={downloadModalError}
        onStartDownload={handleConfirmPendingDownload}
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
        onSaveManifestUrl={handleSaveManifestUrl}
        onRefreshManifest={() => void refreshManifest()}
        onDownloadPack={(pack) => void handleDownloadRuntimePack(pack)}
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
