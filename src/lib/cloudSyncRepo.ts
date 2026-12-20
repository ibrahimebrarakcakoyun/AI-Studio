import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {ThemeMode, coerceThinkingLevel, resolveFreeRunModel} from '../types/studio';
import {OperationType, db, handleFirestoreError} from './firebase';
import {
  CachedStudioNote,
  computePreviewText,
  normalizeColorId,
  sanitizeNoteId,
} from './offlineStore';

function notesCollectionPath(uid: string): string {
  return `users/${uid}/notes`;
}

function prefsDocPath(uid: string): string {
  return `users/${uid}/meta/preferences`;
}

function sanitizeNotePayload(uid: string, note: CachedStudioNote) {
  const safeChunks = note.chunks.slice(-100).map((c, idx) => ({
    id: String(c.id || `chunk_${idx}`).slice(0, 64),
    role: c.role === 'user' ? 'user' : 'model',
    text: String(c.text || '').slice(0, 8000),
    isThought: Boolean(c.isThought),
  }));

  // Guard total document size cleanly beneath Firestore's 1MB ceiling.
  let totalLen = 0;
  const boundedChunks: typeof safeChunks = [];
  for (let i = safeChunks.length - 1; i >= 0; i--) {
    const ch = safeChunks[i];
    totalLen += ch.text.length + 80;
    if (totalLen > 450000) break;
    boundedChunks.unshift(ch);
  }

  const runModel = resolveFreeRunModel(note.model);

  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: (note.title.trim() || 'Yeni Sohbet').slice(0, 160),
    model: (note.model || runModel).slice(0, 80),
    systemInstruction: String(note.systemInstruction || '').slice(0, 8000),
    thinkingLevel: coerceThinkingLevel(runModel, note.thinkingLevel),
    responseMimeType:
      note.responseMimeType === 'application/json'
        ? 'application/json'
        : 'text/plain',
    enableSearchAsATool: Boolean(note.enableSearchAsATool),
    enableBrowseAsATool: Boolean(note.enableBrowseAsATool),
    colorId: normalizeColorId(note.colorId),
    starred: Boolean(note.starred),
    trashed: Boolean(note.trashed),
    previewText: computePreviewText(note.chunks, note.systemInstruction).slice(0, 300),
    chunks: boundedChunks,
  };

  if (note.driveFileId && note.driveFileId.trim()) {
    payload.driveFileId = note.driveFileId.trim().slice(0, 128);
  }
  if (note.driveMimeType && note.driveMimeType.trim()) {
    payload.driveMimeType = note.driveMimeType.trim().slice(0, 120);
  }

  return payload;
}

function docToCachedNote(id: string, data: Record<string, unknown>): CachedStudioNote {
  const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
  const updatedTs = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : createdTs;
  const rawChunks = Array.isArray(data.chunks) ? data.chunks : [];
  const chunks = rawChunks
    .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
    .map((c, idx) => ({
      id: typeof c.id === 'string' ? c.id : `chunk_${idx}`,
      role: c.role === 'user' ? ('user' as const) : ('model' as const),
      text: typeof c.text === 'string' ? c.text : '',
      isThought: Boolean(c.isThought),
    }));
  const model = typeof data.model === 'string' ? data.model : 'gemini-helium';
  const runModel = resolveFreeRunModel(model);

  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Sohbet',
    model,
    systemInstruction:
      typeof data.systemInstruction === 'string' ? data.systemInstruction : '',
    thinkingLevel: coerceThinkingLevel(
      runModel,
      typeof data.thinkingLevel === 'string' ? data.thinkingLevel : undefined,
    ),
    responseMimeType:
      data.responseMimeType === 'application/json'
        ? 'application/json'
        : 'text/plain',
    enableSearchAsATool: Boolean(data.enableSearchAsATool),
    enableBrowseAsATool: Boolean(data.enableBrowseAsATool),
    colorId: normalizeColorId(
      typeof data.colorId === 'string' ? data.colorId : undefined,
    ),
    starred: Boolean(data.starred),
    trashed: Boolean(data.trashed),
    driveFileId:
      typeof data.driveFileId === 'string' ? data.driveFileId : undefined,
    driveMimeType:
      typeof data.driveMimeType === 'string' ? data.driveMimeType : undefined,
    previewText: typeof data.previewText === 'string' ? data.previewText : '',
    chunks,
    createdAtMs: createdTs,
    updatedAtMs: updatedTs,
    syncStatus: 'synced',
  };
}

export async function fetchCloudNotes(uid: string): Promise<CachedStudioNote[]> {
  const path = notesCollectionPath(uid);
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      docToCachedNote(d.id, d.data() as Record<string, unknown>),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudNote(
  uid: string,
  note: CachedStudioNote,
): Promise<void> {
  const safeId = sanitizeNoteId(note.id);
  const path = `${notesCollectionPath(uid)}/${safeId}`;
  const ref = doc(db, notesCollectionPath(uid), safeId);
  const basePayload = sanitizeNotePayload(uid, note);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload: Record<string, unknown> = {
        ...basePayload,
        updatedAt: serverTimestamp(),
      };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudNote(uid: string, noteId: string): Promise<void> {
  const safeId = sanitizeNoteId(noteId);
  const path = `${notesCollectionPath(uid)}/${safeId}`;
  try {
    await deleteDoc(doc(db, notesCollectionPath(uid), safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudPreferences(
  uid: string,
  theme: ThemeMode,
  viewMode: 'grid' | 'list',
): Promise<void> {
  const path = prefsDocPath(uid);
  const ref = doc(db, `users/${uid}/meta`, 'preferences');
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        theme,
        viewMode,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        theme,
        viewMode,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudPreferences(
  uid: string,
): Promise<{theme: ThemeMode; viewMode: 'grid' | 'list'} | null> {
  const path = prefsDocPath(uid);
  try {
    const snap = await getDoc(doc(db, `users/${uid}/meta`, 'preferences'));
    if (!snap.exists()) return null;
    const data = snap.data() as {theme?: string; viewMode?: string};
    return {
      theme: data.theme === 'light' ? 'light' : 'dark',
      viewMode: data.viewMode === 'list' ? 'list' : 'grid',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
