import {DriveFileItem} from '../types/studio';
import {AI_STUDIO_APPS_URL, isSafeHttpUrl} from './projectsStore';

export interface ParsedAIStudioApplet {
  id: string;
  name: string;
  description: string;
  sourceType?: string;
  aiStudioUrl: string;
  liveUrl?: string;
  lastAccessTime: string;
}

const CACHE_KEY_PREFIX = 'studio_cep_drive_applets_v1_';
const STARRED_KEY_PREFIX = 'studio_cep_starred_applets_v1_';

export function isAppletAccessHistoryFile(
  file: Pick<DriveFileItem, 'name' | 'mimeType'>,
): boolean {
  const name = (file.name || '').trim().toLowerCase();
  return name === 'applet_access_history.json';
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function normalizeTimestamp(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw.trim());
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (typeof o.seconds === 'number' || typeof o.seconds === 'string') {
      const sec = Number(o.seconds);
      if (Number.isFinite(sec)) {
        const d = new Date(sec * 1000);
        if (!Number.isNaN(d.getTime())) return d.toISOString();
      }
    }
  }
  return '';
}

function pickTimestamp(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const ts = normalizeTimestamp(obj[key]);
    if (ts) return ts;
  }
  return '';
}

function buildAIStudioAppUrl(
  obj: Record<string, unknown>,
  id: string,
  sourceType: string,
): string {
  const explicitUrl = pickString(obj, [
    'aiStudioUrl',
    'studioUrl',
    'appletUrl',
    'editorUrl',
  ]);
  if (isSafeHttpUrl(explicitUrl)) return explicitUrl;

  const driveId = pickString(obj, ['driveFileId', 'driveId', 'fileId']);
  if (driveId) {
    return `https://aistudio.google.com/apps/drive/${encodeURIComponent(driveId)}`;
  }

  if (id && !id.startsWith('name_')) {
    const st = sourceType.toUpperCase();
    if (st.includes('DRIVE')) {
      return `https://aistudio.google.com/apps/drive/${encodeURIComponent(id)}`;
    }
    return `https://aistudio.google.com/apps/${encodeURIComponent(id)}`;
  }

  return AI_STUDIO_APPS_URL;
}

function looksLikeAppletRecord(obj: Record<string, unknown>): boolean {
  const name = pickString(obj, [
    'appName',
    'appletName',
    'displayName',
    'title',
    'name',
  ]);
  const id = pickString(obj, [
    'appletId',
    'spannerId',
    'driveFileId',
    'driveId',
    'appId',
    'id',
  ]);
  const hasAccessTime = Boolean(
    pickTimestamp(obj, [
      'lastAccessTime',
      'lastAccessedAt',
      'lastOpenedAt',
      'firstAccessTime',
      'updatedAt',
      'modifiedTime',
    ]),
  );
  const hasPreview = Boolean(
    pickString(obj, ['previewUrl', 'cloudRunUrl', 'deployedUrl', 'webUrl']),
  );
  const hasSourceType =
    typeof obj.sourceType === 'string' && obj.sourceType.trim().length > 0;

  if (!name && !id) return false;
  if (name && (hasAccessTime || hasPreview || hasSourceType || id)) return true;
  if (id && (hasAccessTime || hasPreview || hasSourceType)) return true;
  return false;
}

function extractEntry(
  obj: Record<string, unknown>,
  fallbackKey?: string,
): ParsedAIStudioApplet | null {
  if (!looksLikeAppletRecord(obj)) return null;

  const rawId =
    pickString(obj, [
      'appletId',
      'spannerId',
      'driveFileId',
      'driveId',
      'appId',
      'id',
    ]) || (fallbackKey && fallbackKey.length > 4 ? fallbackKey : '');

  const rawName = pickString(obj, [
    'appName',
    'appletName',
    'displayName',
    'title',
    'name',
  ]);

  if (!rawName && !rawId) return null;

  const name = rawName || 'Adsız Uygulama';
  const id =
    rawId ||
    `name_${name
      .toLowerCase()
      .replace(/[^a-z0-9ğüşıöç]+/gi, '_')
      .slice(0, 64)}`;

  const description = pickString(obj, ['description', 'summary', 'subtitle']);
  const sourceType = pickString(obj, ['sourceType', 'source', 'storageType']);

  const rawLive = pickString(obj, [
    'previewUrl',
    'cloudRunUrl',
    'deployedUrl',
    'liveUrl',
    'webUrl',
    'url',
  ]);
  const liveUrl =
    isSafeHttpUrl(rawLive) && !rawLive.includes('aistudio.google.com')
      ? rawLive
      : undefined;

  const lastAccessTime =
    pickTimestamp(obj, [
      'lastAccessTime',
      'lastAccessedAt',
      'lastOpenedAt',
      'updatedAt',
      'modifiedTime',
      'firstAccessTime',
      'createdAt',
      'createTime',
    ]) || new Date().toISOString();

  const aiStudioUrl = buildAIStudioAppUrl(obj, rawId, sourceType);

  return {
    id,
    name,
    description,
    sourceType: sourceType || undefined,
    aiStudioUrl,
    liveUrl,
    lastAccessTime,
  };
}

/**
 * Parses Google AI Studio's `applet_access_history.json` stored in Google Drive
 * across array, wrapper-object, and map-by-ID schema variations.
 */
export function parseAppletAccessHistory(rawText: string): ParsedAIStudioApplet[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  let root: unknown;
  try {
    root = JSON.parse(trimmed);
  } catch {
    return [];
  }

  const collected: ParsedAIStudioApplet[] = [];
  const visited = new Set<unknown>();

  const walk = (node: unknown, parentKey?: string, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 6) return;
    if (visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, undefined, depth + 1);
      }
      return;
    }

    const obj = node as Record<string, unknown>;
    const candidate = extractEntry(obj, parentKey);
    if (candidate) {
      collected.push(candidate);
      return;
    }

    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object') {
        walk(v, k, depth + 1);
      }
    }
  };

  walk(root);

  // Deduplicate by ID (or normalized name when ID is synthetic), keep newest timestamp.
  const byKey = new Map<string, ParsedAIStudioApplet>();
  for (const item of collected) {
    const key = item.id.startsWith('name_')
      ? `name:${item.name.toLowerCase()}`
      : `id:${item.id.toLowerCase()}`;
    const existing = byKey.get(key);
    if (
      !existing ||
      new Date(item.lastAccessTime).getTime() >=
        new Date(existing.lastAccessTime).getTime()
    ) {
      byKey.set(key, item);
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) =>
      new Date(b.lastAccessTime).getTime() -
      new Date(a.lastAccessTime).getTime(),
  );
}

export function loadCachedDriveApplets(uid: string | null): ParsedAIStudioApplet[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ParsedAIStudioApplet[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedDriveApplets(
  uid: string | null,
  applets: ParsedAIStudioApplet[],
): void {
  if (!uid) return;
  try {
    localStorage.setItem(`${CACHE_KEY_PREFIX}${uid}`, JSON.stringify(applets));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStarredAppletIds(uid: string | null): string[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(`${STARRED_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveStarredAppletIds(uid: string | null, ids: string[]): void {
  if (!uid) return;
  try {
    localStorage.setItem(`${STARRED_KEY_PREFIX}${uid}`, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}
