import type { LanguageId } from '../shared/types';

export type RuntimeTier = 'builtin' | 'standard' | 'experimental';

export interface RuntimeAssetSpec {
  filename: string;
  url: string;
  bytes: number;
  sha256: string;
}

export interface RuntimePackSpec {
  id: LanguageId;
  name: string;
  extension: string;
  tier: 'standard' | 'experimental';
  version: string;
  displaySizeBytes: number;
  ramWarning?: string;
  description: string;
  assets: RuntimeAssetSpec[];
}

export interface RuntimesManifest {
  schemaVersion: number;
  updatedAt: string;
  packs: RuntimePackSpec[];
}

export interface InstalledRuntimeRecord {
  id: LanguageId;
  version: string;
  tier: 'standard' | 'experimental';
  installedAt: number;
  storedBytes: number;
  displaySizeBytes: number;
  assetFilenames: string[];
  manifestUrl: string;
}

export const BUILTIN_INSTANT_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'html',
  'css',
  'svg',
  'javascript',
  'canvas',
  'glsl',
]);

export const STANDARD_PACK_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'jsx',
  'react',
  'typescript',
  'python',
  'sql',
  'lua',
  'perl',
  'awk',
]);

export const EXPERIMENTAL_PACK_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'c',
  'cpp',
  'bash',
  'asm',
]);

export function getRuntimeTier(language: LanguageId): RuntimeTier {
  if (BUILTIN_INSTANT_LANGUAGES.has(language)) return 'builtin';
  if (EXPERIMENTAL_PACK_LANGUAGES.has(language)) return 'experimental';
  return 'standard';
}

export const DEFAULT_MANIFEST_URL = '/runtimes-manifest.json';

const MANIFEST_URL_KEY = 'akis_codebench_manifest_url_v1';
const INSTALLED_RUNTIMES_KEY = 'akis_codebench_installed_runtimes_v1';
const RUNTIME_CACHE_NAME = 'akis-codebench-runtimes-v1';

// Strict security policy: only .wasm, .js, and .json files are allowed (never native binaries or path traversal).
const BLOCKED_BINARY_EXTENSIONS = ['.so', '.dex', '.apk', '.exe', '.dll', '.dylib', '.bin', '.elf'];

export function isAllowedRuntimeAssetFilename(filename: string): boolean {
  const trimmed = filename.trim();
  if (!trimmed || trimmed.startsWith('.') || trimmed.includes('..') || /[\\/\0]/.test(trimmed)) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (BLOCKED_BINARY_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return false;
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

export function validateManifestUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalized: DEFAULT_MANIFEST_URL };
  }
  if (trimmed.startsWith('/')) {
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
    return { valid: false, normalized: trimmed, error: 'Enter a valid HTTPS URL or relative path like /runtimes-manifest.json.' };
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
      return parsed as Record<string, InstalledRuntimeRecord>;
    }
  } catch {
    // Ignore corrupted storage.
  }
  return {};
}

function saveInstalledRuntimes(map: Record<string, InstalledRuntimeRecord>): void {
  try {
    localStorage.setItem(INSTALLED_RUNTIMES_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors.
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function fetchRuntimesManifest(manifestUrl?: string): Promise<RuntimesManifest> {
  const url = manifestUrl ?? getConfiguredManifestUrl();
  const check = validateManifestUrl(url);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid manifest URL.');
  }

  const response = await fetch(check.normalized, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Could not fetch manifest (HTTP ${response.status}).`);
  }
  const data = (await response.json()) as RuntimesManifest;
  if (!data || !Array.isArray(data.packs)) {
    throw new Error('Manifest JSON is missing a valid "packs" array.');
  }
  return data;
}

function resolveAssetUrl(assetUrl: string, manifestUrl: string): string {
  const base =
    typeof window !== 'undefined'
      ? new URL(manifestUrl, window.location.origin).toString()
      : manifestUrl;
  const resolved = new URL(assetUrl, base);
  if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') {
    throw new Error(`Blocked unsafe asset protocol: ${resolved.protocol}`);
  }
  return resolved.toString();
}

export async function downloadAndInstallRuntimePack(
  pack: RuntimePackSpec,
  manifestUrl: string,
  onProgress: (percent: number, stageLabel: string) => void,
  signal?: AbortSignal,
): Promise<InstalledRuntimeRecord> {
  // Enforce strict .wasm, .js, and .json allowlist — never allow native binaries or path traversal
  const validAssets = pack.assets.filter((asset) => isAllowedRuntimeAssetFilename(asset.filename));
  if (validAssets.length === 0 || validAssets.length !== pack.assets.length) {
    throw new Error(
      'Security policy blocked this pack: only .wasm, .js, and .json assets are allowed (native binaries and path traversal are rejected).',
    );
  }

  const cache = typeof caches !== 'undefined' ? await caches.open(RUNTIME_CACHE_NAME) : null;
  let storedBytes = 0;
  const savedFilenames: string[] = [];

  for (let i = 0; i < validAssets.length; i += 1) {
    if (signal?.aborted) {
      throw new DOMException('Download canceled', 'AbortError');
    }

    const asset = validAssets[i];
    const expectedSha = typeof asset.sha256 === 'string' ? asset.sha256.trim().toLowerCase() : '';
    if (!/^[a-f0-9]{64}$/.test(expectedSha)) {
      throw new Error(`Asset ${asset.filename} is missing a valid SHA-256 checksum in the manifest.`);
    }

    const assetUrl = resolveAssetUrl(asset.url, manifestUrl);
    const stepBase = Math.round((i / validAssets.length) * 90);
    const stepSpan = Math.round(90 / validAssets.length);

    onProgress(stepBase + 5, `Fetching ${asset.filename}...`);

    const response = await fetch(assetUrl, { signal, cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Failed to download ${asset.filename} (HTTP ${response.status}).`);
    }

    const contentLengthHeader = response.headers.get('content-length');
    const expectedLen = contentLengthHeader ? Number(contentLengthHeader) : asset.bytes;

    let buffer: Uint8Array;
    if (response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          if (expectedLen > 0) {
            const frac = Math.min(1, received / expectedLen);
            onProgress(stepBase + Math.round(frac * stepSpan * 0.8), `Downloading ${asset.filename}...`);
          }
        }
      }
      buffer = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) {
        buffer.set(chunk, offset);
        offset += chunk.byteLength;
      }
    } else {
      const ab = await response.arrayBuffer();
      buffer = new Uint8Array(ab);
    }

    // Verify WebAssembly magic header (\0asm) on .wasm assets
    if (asset.filename.toLowerCase().endsWith('.wasm')) {
      if (
        buffer.byteLength < 8 ||
        buffer[0] !== 0x00 ||
        buffer[1] !== 0x61 ||
        buffer[2] !== 0x73 ||
        buffer[3] !== 0x6d
      ) {
        throw new Error(`Asset ${asset.filename} is not a valid WebAssembly (.wasm) binary.`);
      }
    }

    const arrayBufferCopy = new ArrayBuffer(buffer.byteLength);
    new Uint8Array(arrayBufferCopy).set(buffer);

    // Verify SHA-256 checksum before saving to local offline storage
    onProgress(stepBase + Math.round(stepSpan * 0.9), `Verifying SHA-256 for ${asset.filename}...`);
    const actualSha = await computeSha256Hex(arrayBufferCopy);
    if (actualSha !== expectedSha) {
      throw new Error(
        `SHA-256 checksum mismatch for ${asset.filename}. Download rejected for security.`,
      );
    }

    storedBytes += buffer.byteLength;
    savedFilenames.push(asset.filename);

    if (cache) {
      const cacheKey = `/__local_runtimes__/${pack.id}/${asset.filename}`;
      const lowerName = asset.filename.toLowerCase();
      const mimeType = lowerName.endsWith('.wasm')
        ? 'application/wasm'
        : lowerName.endsWith('.json')
          ? 'application/json; charset=utf-8'
          : 'application/javascript; charset=utf-8';
      await cache.put(
        cacheKey,
        new Response(arrayBufferCopy, {
          headers: {
            'Content-Type': mimeType,
            'X-Runtime-Pack': pack.id,
            'X-Asset-Sha256': actualSha,
          },
        }),
      );
    }

    onProgress(stepBase + stepSpan, `SHA-256 verified: ${asset.filename}`);
  }

  onProgress(100, 'Ready for offline use');

  const record: InstalledRuntimeRecord = {
    id: pack.id,
    version: pack.version,
    tier: pack.tier,
    installedAt: Date.now(),
    storedBytes,
    displaySizeBytes: pack.displaySizeBytes,
    assetFilenames: savedFilenames,
    manifestUrl,
  };

  const current = loadInstalledRuntimes();
  current[pack.id] = record;
  saveInstalledRuntimes(current);

  return record;
}

export async function deleteInstalledRuntimePack(language: LanguageId): Promise<void> {
  const current = loadInstalledRuntimes();
  const existing = current[language];

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(RUNTIME_CACHE_NAME);
      if (existing) {
        for (const filename of existing.assetFilenames) {
          await cache.delete(`/__local_runtimes__/${language}/${filename}`);
        }
      }
      const keys = await cache.keys();
      for (const req of keys) {
        if (new URL(req.url).pathname.startsWith(`/__local_runtimes__/${language}/`)) {
          await cache.delete(req);
        }
      }
    } catch {
      // Ignore cache deletion failures.
    }
  }

  delete current[language];
  saveInstalledRuntimes(current);
}
