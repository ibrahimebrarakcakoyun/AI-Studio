import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './firebase';
import {NoteColorId, normalizeColorId} from './noteColors';

export const AI_STUDIO_APPS_URL = 'https://aistudio.google.com/apps';
export const AI_STUDIO_HISTORY_URL = 'https://aistudio.google.com/library';
export const AI_STUDIO_NEW_CHAT_URL = 'https://aistudio.google.com/prompts/new_chat';

export type ProjectKind = 'app' | 'prompt';

export interface StudioProjectRecord {
  id: string;
  name: string;
  description: string;
  kind: ProjectKind;
  aiStudioUrl?: string;
  githubUrl?: string;
  githubFullName?: string;
  liveUrl?: string;
  apkUrl?: string;
  colorId: NoteColorId;
  starred: boolean;
  updatedAtMs: number;
  createdAtMs: number;
  syncStatus: 'synced' | 'pending_upsert' | 'pending_delete' | 'local_only';
}

const STORAGE_KEY = 'studio_cep_projects_v1';
const LEGACY_SEEDED_IDS = new Set([
  'aistudio_studio_cep',
  'aistudio_renknot',
  'aistudio_vakithava_android_auto',
]);

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return clean || `proj_${Date.now()}`;
}

function sanitizeOptionalUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return isSafeHttpUrl(trimmed) ? trimmed.slice(0, 500) : undefined;
}

export function createProjectId(prefix = 'proj'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export function loadLocalProjects(): StudioProjectRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed)) return [];
    const normalized = parsed
      .filter(
        (item): item is StudioProjectRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as StudioProjectRecord).id === 'string' &&
          typeof (item as StudioProjectRecord).name === 'string' &&
          !LEGACY_SEEDED_IDS.has((item as StudioProjectRecord).id),
      )
      .map((item) => ({
        ...item,
        id: sanitizeId(item.id),
        name: item.name.slice(0, 120),
        description: String(item.description || '').slice(0, 600),
        kind: item.kind === 'prompt' ? ('prompt' as ProjectKind) : ('app' as ProjectKind),
        aiStudioUrl: sanitizeOptionalUrl(item.aiStudioUrl),
        githubUrl: sanitizeOptionalUrl(item.githubUrl),
        githubFullName:
          typeof item.githubFullName === 'string'
            ? item.githubFullName.trim().slice(0, 120)
            : undefined,
        liveUrl: sanitizeOptionalUrl(item.liveUrl),
        apkUrl: sanitizeOptionalUrl(item.apkUrl),
        colorId: normalizeColorId(item.colorId),
        starred: Boolean(item.starred),
        updatedAtMs:
          typeof item.updatedAtMs === 'number' ? item.updatedAtMs : Date.now(),
        createdAtMs:
          typeof item.createdAtMs === 'number' ? item.createdAtMs : Date.now(),
        syncStatus: (item.syncStatus === 'synced' ||
        item.syncStatus === 'pending_upsert' ||
        item.syncStatus === 'pending_delete'
          ? item.syncStatus
          : 'local_only') as StudioProjectRecord['syncStatus'],
      }));
    if (normalized.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return [];
  }
}

export function saveLocalProjects(list: StudioProjectRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function upsertLocalProject(
  list: StudioProjectRecord[],
  record: StudioProjectRecord,
): StudioProjectRecord[] {
  const next = [...list];
  const idx = next.findIndex((p) => p.id === record.id);
  if (idx >= 0) next[idx] = record;
  else next.unshift(record);
  next.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  saveLocalProjects(next);
  return next;
}

export function removeLocalProject(
  list: StudioProjectRecord[],
  id: string,
): StudioProjectRecord[] {
  const next = list.filter((p) => p.id !== id);
  saveLocalProjects(next);
  return next;
}

function toCloudPayload(uid: string, p: StudioProjectRecord): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: (p.name.trim() || 'Yeni Proje').slice(0, 120),
    description: String(p.description || '').slice(0, 600),
    kind: p.kind === 'prompt' ? 'prompt' : 'app',
    colorId: normalizeColorId(p.colorId),
    starred: Boolean(p.starred),
  };
  const aiStudioUrl = sanitizeOptionalUrl(p.aiStudioUrl);
  const githubUrl = sanitizeOptionalUrl(p.githubUrl);
  const liveUrl = sanitizeOptionalUrl(p.liveUrl);
  const apkUrl = sanitizeOptionalUrl(p.apkUrl);
  if (aiStudioUrl) payload.aiStudioUrl = aiStudioUrl;
  if (githubUrl) payload.githubUrl = githubUrl;
  if (p.githubFullName?.trim()) {
    payload.githubFullName = p.githubFullName.trim().slice(0, 120);
  }
  if (liveUrl) payload.liveUrl = liveUrl;
  if (apkUrl) payload.apkUrl = apkUrl;
  return payload;
}

export async function fetchCloudProjects(uid: string): Promise<StudioProjectRecord[]> {
  const colRef = collection(db, 'users', uid, 'projects');
  const q = query(colRef, where('ownerId', '==', uid), limit(100));
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const createdAtMs =
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      const updatedAtMs =
        data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : createdAtMs;
      return {
        id: d.id,
        name: typeof data.name === 'string' ? data.name : 'Proje',
        description: typeof data.description === 'string' ? data.description : '',
        kind: data.kind === 'prompt' ? 'prompt' : 'app',
        aiStudioUrl: sanitizeOptionalUrl(
          typeof data.aiStudioUrl === 'string' ? data.aiStudioUrl : undefined,
        ),
        githubUrl: sanitizeOptionalUrl(
          typeof data.githubUrl === 'string' ? data.githubUrl : undefined,
        ),
        githubFullName:
          typeof data.githubFullName === 'string' ? data.githubFullName : undefined,
        liveUrl: sanitizeOptionalUrl(
          typeof data.liveUrl === 'string' ? data.liveUrl : undefined,
        ),
        apkUrl: sanitizeOptionalUrl(
          typeof data.apkUrl === 'string' ? data.apkUrl : undefined,
        ),
        colorId: normalizeColorId(
          typeof data.colorId === 'string' ? data.colorId : undefined,
        ),
        starred: Boolean(data.starred),
        createdAtMs,
        updatedAtMs,
        syncStatus: 'synced',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/projects`);
  }
}

export async function upsertCloudProject(
  uid: string,
  project: StudioProjectRecord,
  isExisting: boolean,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'projects', sanitizeId(project.id));
  const payload = toCloudPayload(uid, project);
  try {
    if (isExisting) {
      await setDoc(ref, {...payload, updatedAt: serverTimestamp()}, {merge: true});
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/projects/${project.id}`);
  }
}

export async function deleteCloudProject(uid: string, id: string): Promise<void> {
  const ref = doc(db, 'users', uid, 'projects', sanitizeId(id));
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/projects/${id}`);
  }
}
