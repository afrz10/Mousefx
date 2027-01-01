import fs from 'fs';
import path from 'path';
import type { PersistedAppData } from '../../src/types/mousefx';

const MAX_STORAGE_BYTES = 2 * 1024 * 1024; // 2 MB sanity limit

export function getStorageFilePath(userDataDir: string): string {
  return path.join(userDataDir, 'mousefx-config.json');
}

export function loadConfigFromDisk(userDataDir: string): {
  exists: boolean;
  data: PersistedAppData | null;
  path: string;
  error?: string;
} {
  const filePath = getStorageFilePath(userDataDir);
  try {
    if (!fs.existsSync(filePath)) {
      return { exists: false, data: null, path: filePath };
    }
    const stats = fs.statSync(filePath);
    if (stats.size > MAX_STORAGE_BYTES) {
      return {
        exists: true,
        data: null,
        path: filePath,
        error: 'Configuration file exceeded 2 MB limit and was skipped.',
      };
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        exists: true,
        data: null,
        path: filePath,
        error: 'Configuration file root is not a valid JSON object.',
      };
    }
    return {
      exists: true,
      data: parsed as PersistedAppData,
      path: filePath,
    };
  } catch (err) {
    return {
      exists: fs.existsSync(filePath),
      data: null,
      path: filePath,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const ALLOWED_TOP_KEYS = new Set([
  'schemaVersion',
  'updatedAt',
  'profiles',
  'activeProfileId',
  'rgbPresets',
  'customColors',
  'buttonPresets',
  'settings',
]);

/**
 * Atomically merges and persists validated configuration JSON to disk.
 * Uses write-to-temp + rename so power loss cannot corrupt user profiles.
 */
export function saveConfigToDisk(
  userDataDir: string,
  payload: unknown
): { ok: boolean; error?: string } {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Invalid storage payload: expected JSON object.' };
  }

  const sanitizedIncoming: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
    if (ALLOWED_TOP_KEYS.has(k)) {
      sanitizedIncoming[k] = v;
    }
  }

  const filePath = getStorageFilePath(userDataDir);
  const tmpPath = `${filePath}.tmp`;
  try {
    const existingResult = loadConfigFromDisk(userDataDir);
    const base = existingResult.data && typeof existingResult.data === 'object'
      ? { ...existingResult.data }
      : { schemaVersion: 1 };

    const merged = {
      ...base,
      ...sanitizedIncoming,
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
    };

    const serialized = JSON.stringify(merged, null, 2);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_STORAGE_BYTES) {
      return { ok: false, error: 'Configuration payload exceeds 2 MB limit.' };
    }

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, filePath);
    return { ok: true };
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup failure
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
