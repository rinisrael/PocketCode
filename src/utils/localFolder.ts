import type { CodeFile, LanguageId } from '../shared/types';

export type FolderPermissionState = 'granted' | 'prompt' | 'denied';

export interface LocalFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

export interface LocalDirectoryHandle {
  kind: 'directory';
  name: string;
  entries: () => AsyncIterableIterator<[string, LocalFileHandle | LocalDirectoryHandle]>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<LocalFileHandle>;
  removeEntry: (name: string) => Promise<void>;
  queryPermission?: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<FolderPermissionState>;
  requestPermission?: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<FolderPermissionState>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
    }) => Promise<LocalDirectoryHandle>;
  }
}

const DB_NAME = 'akis_codebench_fs_v1';
const STORE_NAME = 'handles';
const FOLDER_KEY = 'trusted_workspace_folder';
const MAX_LOCAL_FILE_BYTES = 256 * 1024; // 256 KB safety limit per source file

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function sanitizeLocalFilename(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 180) return null;
  if (trimmed.startsWith('.') || trimmed.includes('..')) return null;
  if (/[\\/\0<>:"|?*]/.test(trimmed)) return null;
  return trimmed;
}

export function detectLanguageFromFilename(filename: string): LanguageId | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.game.js')) return 'canvas';

  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const ext = lower.slice(dotIdx);

  switch (ext) {
    case '.jsx':
      return 'jsx';
    case '.tsx':
      return 'react';
    case '.html':
    case '.htm':
      return 'html';
    case '.css':
      return 'css';
    case '.glsl':
    case '.frag':
    case '.vert':
      return 'glsl';
    case '.svg':
      return 'svg';
    case '.py':
      return 'python';
    case '.js':
    case '.mjs':
    case '.cjs':
      return 'javascript';
    case '.ts':
    case '.mts':
      return 'typescript';
    case '.cpp':
    case '.cc':
    case '.cxx':
    case '.hpp':
      return 'cpp';
    case '.c':
    case '.h':
      return 'c';
    case '.sql':
      return 'sql';
    case '.lua':
      return 'lua';
    case '.sh':
    case '.bash':
      return 'bash';
    case '.pl':
    case '.pm':
      return 'perl';
    case '.awk':
      return 'awk';
    case '.s':
    case '.asm':
      return 'asm';
    default:
      return null;
  }
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open folder database'));
  });
}

export async function saveFolderHandle(handle: LocalDirectoryHandle): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(handle, FOLDER_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal: session still works even if IndexedDB persistence fails.
  }
}

export async function loadSavedFolderHandle(): Promise<LocalDirectoryHandle | null> {
  try {
    const db = await openHandleDb();
    const handle = await new Promise<LocalDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(FOLDER_KEY);
      req.onsuccess = () => resolve((req.result as LocalDirectoryHandle | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return handle;
  } catch {
    return null;
  }
}

export async function clearSavedFolderHandle(): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(FOLDER_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors.
  }
}

export async function queryFolderPermission(
  handle: LocalDirectoryHandle,
  mode: 'read' | 'readwrite' = 'readwrite',
): Promise<FolderPermissionState> {
  if (!handle.queryPermission) return 'granted';
  try {
    return await handle.queryPermission({ mode });
  } catch {
    return 'prompt';
  }
}

export async function requestFolderPermission(
  handle: LocalDirectoryHandle,
  mode: 'read' | 'readwrite' = 'readwrite',
): Promise<FolderPermissionState> {
  if (!handle.requestPermission) return 'granted';
  try {
    return await handle.requestPermission({ mode });
  } catch {
    return 'denied';
  }
}

export async function pickTrustedDirectory(): Promise<LocalDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error('UNSUPPORTED');
  }
  const handle = await window.showDirectoryPicker({
    id: 'akis-codebench-workspace',
    mode: 'readwrite',
  });
  const perm = await queryFolderPermission(handle, 'readwrite');
  if (perm !== 'granted') {
    const requested = await requestFolderPermission(handle, 'readwrite');
    if (requested !== 'granted') {
      throw new Error('PERMISSION_DENIED');
    }
  }
  return handle;
}

export async function readSupportedFilesFromFolder(
  handle: LocalDirectoryHandle,
): Promise<{ files: CodeFile[]; skippedCount: number }> {
  const loaded: CodeFile[] = [];
  let skippedCount = 0;

  for await (const [name, entry] of handle.entries()) {
    if (entry.kind !== 'file') continue;
    if (!sanitizeLocalFilename(name)) {
      skippedCount += 1;
      continue;
    }

    const language = detectLanguageFromFilename(name);
    if (!language) {
      skippedCount += 1;
      continue;
    }

    try {
      const file = await entry.getFile();
      if (file.size > MAX_LOCAL_FILE_BYTES) {
        skippedCount += 1;
        continue;
      }
      const code = await file.text();
      loaded.push({
        id: `local:${name}`,
        name,
        language,
        code,
        stdin: '',
        testCases: [],
        updatedAt: file.lastModified || Date.now(),
      });
    } catch {
      skippedCount += 1;
    }
  }

  loaded.sort((a, b) => a.name.localeCompare(b.name));
  return { files: loaded, skippedCount };
}

export async function writeFileToFolder(
  handle: LocalDirectoryHandle,
  filename: string,
  content: string,
): Promise<void> {
  const safeName = sanitizeLocalFilename(filename);
  if (!safeName) {
    throw new Error('Invalid filename for local folder save.');
  }
  const fileHandle = await handle.getFileHandle(safeName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function renameFileInFolder(
  handle: LocalDirectoryHandle,
  oldName: string,
  newName: string,
  content: string,
): Promise<void> {
  const safeOld = sanitizeLocalFilename(oldName);
  const safeNew = sanitizeLocalFilename(newName);
  if (!safeOld || !safeNew) {
    throw new Error('Invalid filename.');
  }
  if (safeOld === safeNew) {
    await writeFileToFolder(handle, safeNew, content);
    return;
  }
  await writeFileToFolder(handle, safeNew, content);
  try {
    await handle.removeEntry(safeOld);
  } catch {
    // Old entry may not have been written yet; safe to ignore.
  }
}

export async function deleteFileFromFolder(
  handle: LocalDirectoryHandle,
  filename: string,
): Promise<void> {
  const safeName = sanitizeLocalFilename(filename);
  if (!safeName) return;
  try {
    await handle.removeEntry(safeName);
  } catch {
    // File may already be removed externally.
  }
}
