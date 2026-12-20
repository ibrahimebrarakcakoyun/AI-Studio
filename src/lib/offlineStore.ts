import {
  AIStudioChunk,
  DriveFileItem,
  PromptDraftState,
  ThinkingLevel,
  coerceThinkingLevel,
  resolveFreeRunModel,
} from '../types/studio';
import {NoteColorId} from './noteColors';

export type NoteSyncStatus =
  | 'synced'
  | 'pending_upsert'
  | 'pending_delete'
  | 'local_only';

export interface CachedStudioNote {
  id: string;
  title: string;
  model: string;
  systemInstruction: string;
  thinkingLevel: ThinkingLevel;
  responseMimeType: 'text/plain' | 'application/json';
  enableSearchAsATool: boolean;
  enableBrowseAsATool: boolean;
  colorId: NoteColorId;
  starred: boolean;
  trashed: boolean;
  driveFileId?: string;
  driveMimeType?: string;
  previewText: string;
  chunks: AIStudioChunk[];
  updatedAtMs: number;
  createdAtMs: number;
  syncStatus: NoteSyncStatus;
}

const NOTES_KEY = 'studio_cep_offline_notes_v1';
const DRIVE_CONTENT_CACHE_KEY = 'studio_cep_drive_content_v1';
const LOCAL_PREFIX = 'local_';
const VALID_COLORS: NoteColorId[] = [
  'paper',
  'yellow',
  'sky',
  'mint',
  'peach',
  'lavender',
  'rose',
];

export function sanitizeNoteId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `note_${Date.now()}`;
}

export function generateNoteId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeNoteId(`${LOCAL_PREFIX}${Date.now()}_${rand}`);
}

export function computePreviewText(chunks: AIStudioChunk[], fallback = ''): string {
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    if (!c.isThought && c.text.trim()) {
      return c.text.replace(/\s+/g, ' ').trim().slice(0, 280);
    }
  }
  return fallback.replace(/\s+/g, ' ').trim().slice(0, 280);
}

export function loadOfflineNotes(): CachedStudioNote[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CachedStudioNote =>
        Boolean(item) && typeof item.id === 'string' && typeof item.title === 'string',
    );
  } catch {
    return [];
  }
}

export function saveOfflineNotes(notes: CachedStudioNote[]): void {
  try {
    // Keep at most 150 cached notes to avoid blowing browser localStorage quotas.
    const trimmed = [...notes]
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 150);
    localStorage.setItem(NOTES_KEY, JSON.stringify(trimmed));
  } catch {
    // Gracefully skip if storage is full/restricted.
  }
}

export function upsertOfflineNote(
  notes: CachedStudioNote[],
  next: CachedStudioNote,
): CachedStudioNote[] {
  const idx = notes.findIndex((n) => n.id === next.id);
  const updated =
    idx >= 0 ? notes.map((n, i) => (i === idx ? next : n)) : [next, ...notes];
  saveOfflineNotes(updated);
  return updated;
}

export function removeOfflineNote(
  notes: CachedStudioNote[],
  noteId: string,
): CachedStudioNote[] {
  const updated = notes.filter((n) => n.id !== noteId);
  saveOfflineNotes(updated);
  return updated;
}

export function getPendingSyncCount(notes: CachedStudioNote[]): number {
  return notes.filter(
    (n) =>
      n.syncStatus === 'pending_upsert' ||
      n.syncStatus === 'pending_delete' ||
      n.syncStatus === 'local_only',
  ).length;
}

export function mergeCloudAndLocalNotes(
  localNotes: CachedStudioNote[],
  cloudNotes: CachedStudioNote[],
): CachedStudioNote[] {
  const byId = new Map<string, CachedStudioNote>();

  for (const cloud of cloudNotes) {
    byId.set(cloud.id, {...cloud, syncStatus: 'synced'});
  }

  for (const local of localNotes) {
    const existing = byId.get(local.id);
    if (!existing) {
      // Keep unsynced local notes or pending mutations safely!
      if (
        local.syncStatus === 'pending_upsert' ||
        local.syncStatus === 'local_only' ||
        local.syncStatus === 'pending_delete'
      ) {
        byId.set(local.id, local);
      }
      continue;
    }

    // Never overwrite pending local offline changes with an older cloud snapshot.
    if (
      local.syncStatus === 'pending_upsert' ||
      local.syncStatus === 'pending_delete'
    ) {
      if (local.updatedAtMs >= existing.updatedAtMs) {
        byId.set(local.id, local);
      }
    } else if (existing.updatedAtMs >= local.updatedAtMs) {
      byId.set(local.id, existing);
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export function normalizeColorId(raw?: string): NoteColorId {
  if (raw && VALID_COLORS.includes(raw as NoteColorId)) {
    return raw as NoteColorId;
  }
  return 'yellow';
}

export function cachedNoteToDriveItem(note: CachedStudioNote): DriveFileItem {
  return {
    id: note.id,
    name: note.title,
    mimeType: note.driveMimeType || 'application/x-studio-cep-note',
    modifiedTime: new Date(note.updatedAtMs).toISOString(),
    createdTime: new Date(note.createdAtMs).toISOString(),
    starred: note.starred,
    trashed: note.trashed,
    description: note.previewText,
  };
}

export function cachedNoteToDraft(note: CachedStudioNote): PromptDraftState {
  const runModel = resolveFreeRunModel(note.model);
  return {
    title: note.title,
    systemInstruction: note.systemInstruction,
    model: note.model,
    runModel,
    thinkingLevel: coerceThinkingLevel(runModel, note.thinkingLevel),
    temperature: '',
    topP: '',
    maxOutputTokens: '',
    responseMimeType: note.responseMimeType,
    enableSearchAsATool: note.enableSearchAsATool,
    enableBrowseAsATool: note.enableBrowseAsATool,
    enableCodeExecution: false,
    chunks: note.chunks,
    rawJsonText: JSON.stringify(
      {
        title: note.title,
        model: note.model,
        systemInstruction: note.systemInstruction,
        thinkingLevel: note.thinkingLevel,
        chunks: note.chunks,
      },
      null,
      2,
    ),
  };
}

export function draftToCachedNote(params: {
  id: string;
  draft: PromptDraftState;
  colorId: NoteColorId;
  starred?: boolean;
  trashed?: boolean;
  driveFileId?: string;
  driveMimeType?: string;
  createdAtMs?: number;
  syncStatus: NoteSyncStatus;
}): CachedStudioNote {
  const now = Date.now();
  const title = (params.draft.title.trim() || 'Yeni Sohbet').slice(0, 160);
  const safeChunks = params.draft.chunks.slice(-100).map((c, idx) => ({
    id: String(c.id || `chunk_${idx}`).slice(0, 64),
    role: c.role === 'user' ? ('user' as const) : ('model' as const),
    text: String(c.text || '').slice(0, 12000),
    isThought: Boolean(c.isThought),
  }));

  return {
    id: sanitizeNoteId(params.id),
    title,
    model: (params.draft.runModel || params.draft.model || 'gemini-helium').slice(0, 80),
    systemInstruction: params.draft.systemInstruction.slice(0, 8000),
    thinkingLevel: params.draft.thinkingLevel,
    responseMimeType:
      params.draft.responseMimeType === 'application/json'
        ? 'application/json'
        : 'text/plain',
    enableSearchAsATool: Boolean(params.draft.enableSearchAsATool),
    enableBrowseAsATool: Boolean(params.draft.enableBrowseAsATool),
    colorId: normalizeColorId(params.colorId),
    starred: Boolean(params.starred),
    trashed: Boolean(params.trashed),
    driveFileId: params.driveFileId?.slice(0, 128),
    driveMimeType: params.driveMimeType?.slice(0, 120),
    previewText: computePreviewText(safeChunks, params.draft.systemInstruction),
    chunks: safeChunks,
    createdAtMs: params.createdAtMs ?? now,
    updatedAtMs: now,
    syncStatus: params.syncStatus,
  };
}

// Cache raw Drive prompt text locally so opened Drive files work offline too.
export function saveDriveContentCache(fileId: string, text: string): void {
  try {
    const raw = localStorage.getItem(DRIVE_CONTENT_CACHE_KEY);
    const map: Record<string, {text: string; ts: number}> = raw ? JSON.parse(raw) : {};
    map[fileId] = {text: text.slice(0, 120000), ts: Date.now()};
    // Prune oldest if more than 40 cached files
    const entries = Object.entries(map).sort((a, b) => b[1].ts - a[1].ts).slice(0, 40);
    localStorage.setItem(DRIVE_CONTENT_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore quota errors
  }
}

export function loadDriveContentCache(fileId: string): string | null {
  try {
    const raw = localStorage.getItem(DRIVE_CONTENT_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, {text?: string}>;
    return typeof map[fileId]?.text === 'string' ? map[fileId].text : null;
  } catch {
    return null;
  }
}
