import { unzipSync } from 'fflate';
import type { LanguageId } from '../shared/types';

export type RuntimeTier = 'builtin' | 'builtin-pro' | 'free' | 'pro';

export interface RuntimePackSpec {
  id: LanguageId;
  name: string;
  extension: string;
  tier: 'free' | 'pro';
  version: string;
  displaySizeBytes: number;
  extractedBytes?: number;
  description: string;
  zipUrl: string;
  zipBytes: number;
  sha256: string;
  contents?: string[];
}

export interface RuntimesManifest {
  schemaVersion: number;
  updatedAt: string;
  packs: RuntimePackSpec[];
}

export interface InstalledRuntimeRecord {
  id: LanguageId;
  version: string;
  tier: 'free' | 'pro';
  installedAt: number;
  storedBytes: number;
  displaySizeBytes: number;
  assetFilenames: string[];
  manifestUrl: string;
  sha256: string;
  assetSha256s?: Record<string, string>;
}

export interface RuntimeDownloadProgress {
  phase: 'downloading' | 'verifying';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  stage: string;
}

export interface RuntimeVerificationItemResult {
  id: LanguageId;
  ok: boolean;
  reason?: string;
}

export interface RuntimeVerificationSummary {
  checkedCount: number;
  passedCount: number;
  failedIds: LanguageId[];
  results: Record<string, RuntimeVerificationItemResult>;
  verifiedAt: number;
}

export const BUILTIN_INSTANT_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'html',
  'css',
  'svg',
  'javascript',
  'canvas',
  'glsl',
]);

export const BUILTIN_PRO_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'jsx',
  'react',
  'typescript',
]);

export const BUNDLED_REACT_TS_ASSETS = [
  '/runtimes/react/babel.min.js',
  '/runtimes/react/react.production.min.js',
  '/runtimes/react/react-dom.production.min.js',
] as const;

export const FREE_PACK_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'python',
  'sql',
]);

export const PRO_PACK_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'lua',
  'perl',
  'awk',
]);

const SUPPORTED_PACK_LANGUAGES: ReadonlySet<string> = new Set([
  ...FREE_PACK_LANGUAGES,
  ...PRO_PACK_LANGUAGES,
]);

export function getRuntimeTier(language: LanguageId): RuntimeTier {
  if (BUILTIN_INSTANT_LANGUAGES.has(language)) return 'builtin';
  if (BUILTIN_PRO_LANGUAGES.has(language)) return 'builtin-pro';
  if (FREE_PACK_LANGUAGES.has(language)) return 'free';
  return 'pro';
}

export function isInstantBundledLanguage(language: LanguageId): boolean {
  const tier = getRuntimeTier(language);
  return tier === 'builtin' || tier === 'builtin-pro';
}

// Primary remote GitHub Releases manifest URL (with automatic offline local fallback)
export const DEFAULT_MANIFEST_URL =
  'https://github.com/rinisrael/PocketCode/releases/latest/download/runtimes-manifest.json';
export const LOCAL_FALLBACK_MANIFEST_URL = './runtimes-manifest.json';

const MANIFEST_URL_KEY = 'pocketcode_manifest_url_v2';
const INSTALLED_RUNTIMES_KEY = 'pocketcode_installed_runtimes_v2';

// IndexedDB storage for extracted offline WASM/JS runtime packs
const RUNTIME_IDB_NAME = 'pocketcode_runtimes_idb_v1';
const RUNTIME_IDB_VERSION = 1;
const RUNTIME_PACKS_STORE = 'runtime_packs';

// Strict security policy: ONLY .wasm, .js, .json, or python_stdlib.zip are allowed.
// Native binaries (.so, .dex, .apk, .exe, .dll, .dylib, .bin, .elf) and Zip Slip path traversal are strictly rejected.
const BLOCKED_BINARY_EXTENSIONS = [
  '.so',
  '.dex',
  '.apk',
  '.exe',
  '.dll',
  '.dylib',
  '.bin',
  '.elf',
  '.sh',
  '.bat',
  '.cmd',
];

export function isAllowedRuntimeAssetFilename(filename: string): boolean {
  const trimmed = filename.trim();
  if (
    !trimmed ||
    trimmed.startsWith('.') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('\\') ||
    trimmed.includes('..') ||
    /[\\/\0]/.test(trimmed)
  ) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (BLOCKED_BINARY_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return false;
  }
  if (lower === 'python_stdlib.zip') {
    return true;
  }
  return lower.endsWith('.wasm') || lower.endsWith('.js') || lower.endsWith('.json');
}

async function computeSha256Hex(data: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto SHA-256 verification requires a secure (HTTPS) context.');
  }
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function openRuntimeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }
    const req = indexedDB.open(RUNTIME_IDB_NAME, RUNTIME_IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RUNTIME_PACKS_STORE)) {
        db.createObjectStore(RUNTIME_PACKS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open offline runtimes database.'));
  });
}

interface StoredRuntimePackPayload {
  id: LanguageId;
  record: InstalledRuntimeRecord;
  files: Record<string, Uint8Array>;
}

async function savePackToIdb(payload: StoredRuntimePackPayload): Promise<void> {
  const db = await openRuntimeDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(RUNTIME_PACKS_STORE, 'readwrite');
    tx.objectStore(RUNTIME_PACKS_STORE).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save runtime pack to IndexedDB.'));
  });
  db.close();
}

export async function loadPackAssetsFromIdb(
  language: LanguageId,
): Promise<Record<string, Uint8Array> | null> {
  try {
    const db = await openRuntimeDb();
    const record = await new Promise<StoredRuntimePackPayload | undefined>((resolve, reject) => {
      const tx = db.transaction(RUNTIME_PACKS_STORE, 'readonly');
      const req = tx.objectStore(RUNTIME_PACKS_STORE).get(language);
      req.onsuccess = () => resolve(req.result as StoredRuntimePackPayload | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record || !record.files) return null;
    return record.files;
  } catch {
    return null;
  }
}

export async function loadInstalledRuntimesFromIdb(): Promise<Record<string, InstalledRuntimeRecord>> {
  try {
    const db = await openRuntimeDb();
    const all = await new Promise<StoredRuntimePackPayload[]>((resolve, reject) => {
      const tx = db.transaction(RUNTIME_PACKS_STORE, 'readonly');
      const req = tx.objectStore(RUNTIME_PACKS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredRuntimePackPayload[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const map: Record<string, InstalledRuntimeRecord> = {};
    for (const item of all) {
      if (item && item.id && SUPPORTED_PACK_LANGUAGES.has(item.id) && item.record) {
        map[item.id] = item.record;
      }
    }
    saveInstalledRuntimesIndex(map);
    return map;
  } catch {
    return loadInstalledRuntimes();
  }
}

async function deletePackFromIdb(language: LanguageId): Promise<void> {
  try {
    const db = await openRuntimeDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RUNTIME_PACKS_STORE, 'readwrite');
      tx.objectStore(RUNTIME_PACKS_STORE).delete(language);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB deletion errors.
  }
}

export function validateManifestUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalized: DEFAULT_MANIFEST_URL };
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('./')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) {
      return { valid: false, normalized: trimmed, error: 'Relative manifest path must stay on this origin.' };
    }
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, normalized: trimmed, error: 'Remote manifest URL must use HTTPS.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Enter a valid HTTPS URL (e.g. https://github.com/...) or ./runtimes-manifest.json.',
    };
  }
}

export function getConfiguredManifestUrl(): string {
  try {
    const saved = localStorage.getItem(MANIFEST_URL_KEY);
    if (saved) {
      const check = validateManifestUrl(saved);
      if (check.valid) return check.normalized;
    }
  } catch {
    // Fallback to default.
  }
  return DEFAULT_MANIFEST_URL;
}

export function setConfiguredManifestUrl(url: string): string {
  const check = validateManifestUrl(url);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid manifest URL.');
  }
  try {
    localStorage.setItem(MANIFEST_URL_KEY, check.normalized);
  } catch {
    // Ignore storage write errors.
  }
  return check.normalized;
}

export function loadInstalledRuntimes(): Record<string, InstalledRuntimeRecord> {
  try {
    const raw = localStorage.getItem(INSTALLED_RUNTIMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const cleaned: Record<string, InstalledRuntimeRecord> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, InstalledRuntimeRecord>)) {
        if (SUPPORTED_PACK_LANGUAGES.has(key)) {
          cleaned[key] = value;
        }
      }
      return cleaned;
    }
  } catch {
    // Ignore corrupted storage.
  }
  return {};
}

function saveInstalledRuntimesIndex(map: Record<string, InstalledRuntimeRecord>): void {
  try {
    localStorage.setItem(INSTALLED_RUNTIMES_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors.
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMegabytes(bytes: number): string {
  return `${(Math.max(0, bytes) / (1024 * 1024)).toFixed(2)} MB`;
}

function parseManifestData(data: unknown): RuntimesManifest {
  const obj = data as RuntimesManifest | null;
  if (!obj || !Array.isArray(obj.packs)) {
    throw new Error('Manifest JSON is missing a valid "packs" array.');
  }
  return {
    schemaVersion: obj.schemaVersion ?? 2,
    updatedAt: obj.updatedAt ?? new Date().toISOString(),
    packs: obj.packs.filter(
      (p) => SUPPORTED_PACK_LANGUAGES.has(p.id) && typeof p.zipUrl === 'string' && typeof p.sha256 === 'string',
    ),
  };
}

export async function fetchRuntimesManifest(
  manifestUrl?: string,
): Promise<{ manifest: RuntimesManifest; resolvedUrl: string }> {
  const url = manifestUrl ?? getConfiguredManifestUrl();
  const check = validateManifestUrl(url);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid manifest URL.');
  }

  try {
    const response = await fetch(check.normalized, { cache: 'no-cache' });
    if (response.ok) {
      const data = await response.json();
      return { manifest: parseManifestData(data), resolvedUrl: check.normalized };
    }
  } catch {
    // Remote GitHub manifest may be unavailable offline or blocked by CORS — fall back cleanly to local manifest
  }

  if (check.normalized !== LOCAL_FALLBACK_MANIFEST_URL) {
    const fallbackRes = await fetch(LOCAL_FALLBACK_MANIFEST_URL, { cache: 'no-cache' });
    if (fallbackRes.ok) {
      const data = await fallbackRes.json();
      return { manifest: parseManifestData(data), resolvedUrl: LOCAL_FALLBACK_MANIFEST_URL };
    }
  }

  throw new Error('Could not load runtimes-manifest.json. Connect to the internet to fetch packs.');
}

function resolvePackZipUrl(zipUrl: string, resolvedManifestUrl: string): string {
  const base =
    typeof window !== 'undefined'
      ? new URL(resolvedManifestUrl, window.location.href).toString()
      : resolvedManifestUrl;
  const resolved = new URL(zipUrl, base);
  if (
    resolved.protocol !== 'https:' &&
    resolved.protocol !== 'http:' &&
    resolved.protocol !== 'capacitor:' &&
    resolved.protocol !== 'file:'
  ) {
    throw new Error(`Blocked unsafe runtime pack protocol: ${resolved.protocol}`);
  }
  return resolved.toString();
}

export async function downloadAndInstallRuntimePack(
  pack: RuntimePackSpec,
  resolvedManifestUrl: string,
  onProgress: (progress: RuntimeDownloadProgress) => void,
  signal?: AbortSignal,
): Promise<InstalledRuntimeRecord> {
  const expectedSha = typeof pack.sha256 === 'string' ? pack.sha256.trim().toLowerCase() : '';
  if (!/^[a-f0-9]{64}$/.test(expectedSha)) {
    throw new Error(`Runtime pack ${pack.name} is missing a valid SHA-256 checksum in the manifest.`);
  }

  const downloadUrl = resolvePackZipUrl(pack.zipUrl, resolvedManifestUrl);
  const initialTotal = pack.zipBytes || pack.displaySizeBytes || 0;
  onProgress({
    phase: 'downloading',
    percent: 4,
    downloadedBytes: 0,
    totalBytes: initialTotal,
    stage: `Downloading ${pack.name} pack...`,
  });

  let response: Response;
  try {
    response = await fetch(downloadUrl, { signal, cache: 'no-cache' });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    const localUrl = resolvePackZipUrl(`/runtimes/${pack.id}-pack.zip`, LOCAL_FALLBACK_MANIFEST_URL);
    response = await fetch(localUrl, { signal, cache: 'no-cache' });
  }

  if (!response.ok) {
    throw new Error(`Failed to download ${pack.name} pack (HTTP ${response.status}).`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const expectedLen = contentLengthHeader ? Number(contentLengthHeader) : initialTotal;

  let zipBytes: Uint8Array;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new DOMException('Download canceled', 'AbortError');
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        const total = Math.max(expectedLen, received);
        const pct = total > 0 ? Math.min(99, Math.max(5, Math.round((received / total) * 100))) : 50;
        onProgress({
          phase: 'downloading',
          percent: pct,
          downloadedBytes: received,
          totalBytes: total,
          stage: `Downloading ${pack.name}...`,
        });
      }
    }
    zipBytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      zipBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    zipBytes = new Uint8Array(await response.arrayBuffer());
    onProgress({
      phase: 'downloading',
      percent: 100,
      downloadedBytes: zipBytes.byteLength,
      totalBytes: zipBytes.byteLength,
      stage: `Downloaded ${pack.name}`,
    });
  }

  if (signal?.aborted) {
    throw new DOMException('Download canceled', 'AbortError');
  }

  // 1. Verify SHA-256 checksum of the zipped archive before extraction
  onProgress({
    phase: 'verifying',
    percent: 100,
    downloadedBytes: zipBytes.byteLength,
    totalBytes: zipBytes.byteLength,
    stage: 'Verifying SHA-256...',
  });
  const arrayBufferCopy = new ArrayBuffer(zipBytes.byteLength);
  new Uint8Array(arrayBufferCopy).set(zipBytes);
  const actualSha = await computeSha256Hex(arrayBufferCopy);
  if (actualSha !== expectedSha) {
    throw new Error(
      `SHA-256 checksum mismatch for ${pack.name}. Expected ${expectedSha.slice(0, 12)}…, got ${actualSha.slice(0, 12)}…. Rejected for security.`,
    );
  }

  // 2. Extract zip entries in memory with strict Zip Slip & file-type validation
  let extractedMap: Record<string, Uint8Array>;
  try {
    extractedMap = unzipSync(zipBytes);
  } catch {
    throw new Error(`Archive for ${pack.name} is corrupted and could not be unzipped.`);
  }

  const validatedFiles: Record<string, Uint8Array> = {};
  const assetSha256s: Record<string, string> = {};
  let storedBytes = 0;

  for (const [entryName, entryData] of Object.entries(extractedMap)) {
    if (!isAllowedRuntimeAssetFilename(entryName)) {
      throw new Error(
        `Security policy blocked "${entryName}": only .wasm, .js, .json, and python_stdlib.zip entries are permitted (no native binaries or path traversal).`,
      );
    }

    if (entryName.toLowerCase().endsWith('.wasm')) {
      if (
        entryData.byteLength < 8 ||
        entryData[0] !== 0x00 ||
        entryData[1] !== 0x61 ||
        entryData[2] !== 0x73 ||
        entryData[3] !== 0x6d
      ) {
        throw new Error(`Asset "${entryName}" failed WebAssembly (.wasm) binary header verification.`);
      }
    }

    const entryAb = new ArrayBuffer(entryData.byteLength);
    new Uint8Array(entryAb).set(entryData);
    assetSha256s[entryName] = await computeSha256Hex(entryAb);

    validatedFiles[entryName] = entryData;
    storedBytes += entryData.byteLength;
  }

  const savedFilenames = Object.keys(validatedFiles);
  if (savedFilenames.length === 0) {
    throw new Error(`Runtime pack ${pack.name} contained no valid assets.`);
  }

  // 3. Persist extracted assets permanently in IndexedDB for 100% offline execution
  const record: InstalledRuntimeRecord = {
    id: pack.id,
    version: pack.version,
    tier: pack.tier,
    installedAt: Date.now(),
    storedBytes,
    displaySizeBytes: pack.displaySizeBytes,
    assetFilenames: savedFilenames,
    manifestUrl: resolvedManifestUrl,
    sha256: actualSha,
    assetSha256s,
  };

  await savePackToIdb({
    id: pack.id,
    record,
    files: validatedFiles,
  });

  const current = loadInstalledRuntimes();
  current[pack.id] = record;
  saveInstalledRuntimesIndex(current);

  return record;
}

/**
 * Re-verifies every installed runtime pack stored in IndexedDB using Web Crypto SHA-256,
 * filename allowlist checks, and WebAssembly binary magic header checks.
 */
export async function verifyAllInstalledRuntimePacks(
  onPackStart?: (id: LanguageId) => void,
): Promise<RuntimeVerificationSummary> {
  const results: Record<string, RuntimeVerificationItemResult> = {};
  const failedIds: LanguageId[] = [];
  let checkedCount = 0;
  let passedCount = 0;

  let storedPayloads: StoredRuntimePackPayload[] = [];
  try {
    const db = await openRuntimeDb();
    storedPayloads = await new Promise<StoredRuntimePackPayload[]>((resolve, reject) => {
      const tx = db.transaction(RUNTIME_PACKS_STORE, 'readonly');
      const req = tx.objectStore(RUNTIME_PACKS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredRuntimePackPayload[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    return {
      checkedCount: 0,
      passedCount: 0,
      failedIds: [],
      results: {},
      verifiedAt: Date.now(),
    };
  }

  for (const payload of storedPayloads) {
    if (!payload || !payload.id || !SUPPORTED_PACK_LANGUAGES.has(payload.id)) continue;
    checkedCount += 1;
    onPackStart?.(payload.id);

    const files = payload.files || {};
    const expectedMap = payload.record?.assetSha256s;
    const filenames = Object.keys(files);

    if (filenames.length === 0) {
      results[payload.id] = { id: payload.id, ok: false, reason: 'Stored pack contains no files.' };
      failedIds.push(payload.id);
      continue;
    }

    let packOk = true;
    let failureReason: string | undefined;

    for (const filename of filenames) {
      if (!isAllowedRuntimeAssetFilename(filename)) {
        packOk = false;
        failureReason = `Disallowed file "${filename}" detected.`;
        break;
      }
      const data = files[filename];
      if (!data || !(data instanceof Uint8Array)) {
        packOk = false;
        failureReason = `Corrupted binary entry "${filename}".`;
        break;
      }
      if (filename.toLowerCase().endsWith('.wasm')) {
        if (
          data.byteLength < 8 ||
          data[0] !== 0x00 ||
          data[1] !== 0x61 ||
          data[2] !== 0x73 ||
          data[3] !== 0x6d
        ) {
          packOk = false;
          failureReason = `Invalid WebAssembly header in "${filename}".`;
          break;
        }
      }

      const ab = new ArrayBuffer(data.byteLength);
      new Uint8Array(ab).set(data);
      const digest = await computeSha256Hex(ab);
      if (expectedMap && expectedMap[filename] && expectedMap[filename] !== digest) {
        packOk = false;
        failureReason = `SHA-256 mismatch on "${filename}".`;
        break;
      }
    }

    if (packOk) {
      passedCount += 1;
      results[payload.id] = { id: payload.id, ok: true };
    } else {
      failedIds.push(payload.id);
      results[payload.id] = { id: payload.id, ok: false, reason: failureReason };
    }
  }

  return {
    checkedCount,
    passedCount,
    failedIds,
    results,
    verifiedAt: Date.now(),
  };
}

export async function deleteInstalledRuntimePack(language: LanguageId): Promise<void> {
  await deletePackFromIdb(language);
  const current = loadInstalledRuntimes();
  delete current[language];
  saveInstalledRuntimesIndex(current);
}
