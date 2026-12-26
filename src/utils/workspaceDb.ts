import { strToU8, zipSync } from 'fflate';
import { LANGUAGE_MAP, STARTER_TEMPLATES, createInitialFiles } from '../data/languages';
import type { CodeFile } from '../shared/types';

const WORKSPACE_DB_NAME = 'pocketcode_workspace_idb_v1';
const WORKSPACE_DB_VERSION = 1;
const WORKSPACE_STORE = 'workspace_state';
const FILES_RECORD_KEY = 'files';
const ACTIVE_RECORD_KEY = 'active_file_id';

const LEGACY_FILES_KEY = 'codebench_files_v1';
const LEGACY_ACTIVE_KEY = 'codebench_active_file_v1';

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available.'));
      return;
    }
    const req = indexedDB.open(WORKSPACE_DB_NAME, WORKSPACE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(WORKSPACE_STORE)) {
        db.createObjectStore(WORKSPACE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open workspace database.'));
  });
}

function normalizeAndMigrateFiles(raw: unknown): CodeFile[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const pyTpl = STARTER_TEMPLATES.find((t) => t.id === 'py-fibonacci');
  const valid = (raw as CodeFile[])
    .filter((f) => f && typeof f.id === 'string' && Boolean(LANGUAGE_MAP[f.language]))
    .map((f) => {
      if (
        pyTpl &&
        f.id === 'file-python-default' &&
        f.name === 'two_sum.py' &&
        f.code.includes('def two_sum(')
      ) {
        return {
          ...f,
          name: pyTpl.filename,
          code: pyTpl.code,
          stdin: pyTpl.stdin,
          testCases: pyTpl.testCases,
        };
      }
      return f;
    });
  return valid.length > 0 ? valid : null;
}

export function loadLegacyLocalStorageWorkspace(): { files: CodeFile[]; activeFileId: string } {
  let files: CodeFile[] | null = null;
  let activeId: string | null = null;
  try {
    const raw = localStorage.getItem(LEGACY_FILES_KEY);
    if (raw) {
      files = normalizeAndMigrateFiles(JSON.parse(raw));
    }
    activeId = localStorage.getItem(LEGACY_ACTIVE_KEY);
  } catch {
    // Ignore storage read errors.
  }
  const resolvedFiles = files ?? createInitialFiles();
  const validActive =
    activeId && resolvedFiles.some((f) => f.id === activeId) ? activeId : resolvedFiles[0].id;
  return { files: resolvedFiles, activeFileId: validActive };
}

export async function loadWorkspaceFromIdb(): Promise<{
  files: CodeFile[];
  activeFileId: string;
} | null> {
  try {
    const db = await openWorkspaceDb();
    const [rawFiles, rawActive] = await new Promise<[unknown, unknown]>((resolve, reject) => {
      const tx = db.transaction(WORKSPACE_STORE, 'readonly');
      const store = tx.objectStore(WORKSPACE_STORE);
      const reqFiles = store.get(FILES_RECORD_KEY);
      const reqActive = store.get(ACTIVE_RECORD_KEY);
      tx.oncomplete = () => resolve([reqFiles.result, reqActive.result]);
      tx.onerror = () => reject(tx.error);
    });
    db.close();

    const files = normalizeAndMigrateFiles(rawFiles);
    if (!files) return null;
    const activeId =
      typeof rawActive === 'string' && files.some((f) => f.id === rawActive)
        ? rawActive
        : files[0].id;
    return { files, activeFileId: activeId };
  } catch {
    return null;
  }
}

export async function saveWorkspaceToIdb(files: CodeFile[], activeFileId: string): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(WORKSPACE_STORE, 'readwrite');
      const store = tx.objectStore(WORKSPACE_STORE);
      store.put(files, FILES_RECORD_KEY);
      store.put(activeFileId, ACTIVE_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fall back to localStorage backup if IDB quota/availability fails
  }
  try {
    localStorage.setItem(LEGACY_FILES_KEY, JSON.stringify(files));
    localStorage.setItem(LEGACY_ACTIVE_KEY, activeFileId);
  } catch {
    // Ignore localStorage quota errors.
  }
}

function sanitizeZipPath(name: string): string {
  return name
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..')
    .join('/');
}

/**
 * Packages all workspace files into a single .zip archive client-side and triggers download.
 */
export function exportWorkspaceAsZip(files: CodeFile[], archiveName = 'pocketcode-project.zip'): void {
  const entries: Record<string, Uint8Array> = {};
  const usedPaths = new Set<string>();

  for (const file of files) {
    let cleanPath = sanitizeZipPath(file.name) || `untitled-${file.id}.txt`;
    if (usedPaths.has(cleanPath.toLowerCase())) {
      const dotIdx = cleanPath.lastIndexOf('.');
      const stem = dotIdx > 0 ? cleanPath.slice(0, dotIdx) : cleanPath;
      const ext = dotIdx > 0 ? cleanPath.slice(dotIdx) : '';
      let counter = 2;
      while (usedPaths.has(`${stem}-${counter}${ext}`.toLowerCase())) {
        counter += 1;
      }
      cleanPath = `${stem}-${counter}${ext}`;
    }
    usedPaths.add(cleanPath.toLowerCase());
    entries[cleanPath] = strToU8(file.code);
  }

  const zipped = zipSync(entries, { level: 6 });
  const zipCopy = new Uint8Array(zipped.byteLength);
  zipCopy.set(zipped);
  const blob = new Blob([zipCopy.buffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = archiveName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
