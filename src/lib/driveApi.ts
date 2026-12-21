import {
  AIStudioChunk,
  AIStudioRunSettings,
  AI_STUDIO_PROMPT_MIME,
  DRIVE_AI_STUDIO_FOLDER_NAME,
  DriveFileItem,
  ParsedAIStudioPrompt,
  PromptDraftState,
  coerceThinkingLevel,
  resolveFreeRunModel,
} from '../types/studio';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive oturum süreniz doldu. Lütfen tekrar giriş yapın.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function driveFetch(
  url: string,
  token: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, {...options, headers});
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    let errMsg = `Google Drive hatası (${res.status})`;
    try {
      const body = (await res.json()) as {error?: {message?: string}};
      if (body?.error?.message) {
        errMsg = body.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new DriveApiError(errMsg, res.status);
  }
  return res;
}

export async function findAIStudioFolder(token: string): Promise<DriveFileItem | null> {
  const q = encodeURIComponent(
    `name = '${DRIVE_AI_STUDIO_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
  );
  const fields = encodeURIComponent('files(id,name,mimeType,modifiedTime,webViewLink)');
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&fields=${fields}&pageSize=10&orderBy=modifiedTime%20desc`,
    token,
  );
  const data = (await res.json()) as {files?: DriveFileItem[]};
  return data.files?.[0] ?? null;
}

export async function createAIStudioFolder(token: string): Promise<DriveFileItem> {
  const res = await driveFetch(
    `${DRIVE_API}/files?fields=id,name,mimeType,modifiedTime,webViewLink`,
    token,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        name: DRIVE_AI_STUDIO_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function listPromptFilesInFolder(
  token: string,
  folderId: string | null,
  options?: {allDrivePrompts?: boolean; searchQuery?: string; starredOnly?: boolean},
): Promise<DriveFileItem[]> {
  const conditions: string[] = ['trashed = false'];
  if (folderId && !options?.allDrivePrompts) {
    conditions.push(`'${folderId}' in parents`);
    conditions.push(`mimeType != 'application/vnd.google-apps.folder'`);
  } else {
    conditions.push(
      `(mimeType = '${AI_STUDIO_PROMPT_MIME}' or mimeType = 'application/json' or name contains 'prompt')`,
    );
    conditions.push(`mimeType != 'application/vnd.google-apps.folder'`);
  }
  if (options?.starredOnly) {
    conditions.push('starred = true');
  }
  if (options?.searchQuery?.trim()) {
    const safe = options.searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    conditions.push(`name contains '${safe}'`);
  }

  const q = encodeURIComponent(conditions.join(' and '));
  const fields = encodeURIComponent(
    'files(id,name,mimeType,modifiedTime,createdTime,size,starred,webViewLink,parents,description)',
  );
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&fields=${fields}&pageSize=100&orderBy=modifiedTime%20desc`,
    token,
  );
  const data = (await res.json()) as {files?: DriveFileItem[]};
  return data.files ?? [];
}

export async function findAppletAccessHistoryFile(
  token: string,
  folderId: string | null,
): Promise<DriveFileItem | null> {
  const fields = encodeURIComponent(
    'files(id,name,mimeType,modifiedTime,createdTime,size,starred,webViewLink,parents,description)',
  );

  if (folderId) {
    const qFolder = encodeURIComponent(
      `'${folderId}' in parents and name = 'applet_access_history.json' and trashed = false`,
    );
    const resFolder = await driveFetch(
      `${DRIVE_API}/files?q=${qFolder}&fields=${fields}&pageSize=5&orderBy=modifiedTime%20desc`,
      token,
    );
    const folderData = (await resFolder.json()) as {files?: DriveFileItem[]};
    if (folderData.files?.[0]) return folderData.files[0];
  }

  const qGlobal = encodeURIComponent(
    `name = 'applet_access_history.json' and trashed = false`,
  );
  const resGlobal = await driveFetch(
    `${DRIVE_API}/files?q=${qGlobal}&fields=${fields}&pageSize=5&orderBy=modifiedTime%20desc`,
    token,
  );
  const globalData = (await resGlobal.json()) as {files?: DriveFileItem[]};
  return globalData.files?.[0] ?? null;
}

export async function listAppletFilesInDrive(
  token: string,
): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(
    `(mimeType contains 'applet' or name contains '.applet') and name != 'applet_access_history.json' and trashed = false`,
  );
  const fields = encodeURIComponent(
    'files(id,name,mimeType,modifiedTime,createdTime,size,starred,webViewLink,parents,description)',
  );
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&fields=${fields}&pageSize=50&orderBy=modifiedTime%20desc`,
    token,
  );
  const data = (await res.json()) as {files?: DriveFileItem[]};
  return data.files ?? [];
}

export async function downloadFileContent(
  token: string,
  fileId: string,
  mimeType: string,
): Promise<string> {
  if (mimeType === 'application/vnd.google-apps.document') {
    const res = await driveFetch(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}/export?mimeType=text/plain`,
      token,
    );
    return res.text();
  }
  const res = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    token,
  );
  return res.text();
}

export async function updateFileContent(
  token: string,
  fileId: string,
  content: string,
  mimeType: string,
): Promise<DriveFileItem> {
  const effectiveMime =
    mimeType === AI_STUDIO_PROMPT_MIME || mimeType === 'application/json'
      ? mimeType
      : 'application/json';
  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,mimeType,modifiedTime,size,starred,webViewLink,parents`,
    token,
    {
      method: 'PATCH',
      headers: {'Content-Type': `${effectiveMime}; charset=UTF-8`},
      body: content,
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function updateFileMetadata(
  token: string,
  fileId: string,
  metadata: {name?: string; starred?: boolean; trashed?: boolean},
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,modifiedTime,size,starred,trashed,webViewLink,parents`,
    token,
    {
      method: 'PATCH',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(metadata),
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function createPromptFileInDrive(
  token: string,
  folderId: string,
  title: string,
  contentObj: Record<string, unknown>,
): Promise<DriveFileItem> {
  const boundary = 'studiocep_boundary_' + Math.random().toString(36).slice(2);
  const metadata = {
    name: title.trim() || 'Yeni Prompt',
    mimeType: AI_STUDIO_PROMPT_MIME,
    parents: [folderId],
  };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(contentObj, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,starred,webViewLink,parents`,
    token,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  return (await res.json()) as DriveFileItem;
}

export async function duplicateFileInDrive(
  token: string,
  fileId: string,
  newName: string,
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}/copy?fields=id,name,mimeType,modifiedTime,size,starred,webViewLink,parents`,
    token,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name: newName}),
    },
  );
  return (await res.json()) as DriveFileItem;
}

function extractSystemInstructionText(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object') {
    const obj = raw as {text?: unknown; parts?: Array<{text?: unknown}>};
    if (typeof obj.text === 'string') return obj.text;
    if (Array.isArray(obj.parts)) {
      return obj.parts
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .filter(Boolean)
        .join('\n');
    }
  }
  return '';
}

function extractChunkText(chunk: Record<string, unknown>): string {
  if (typeof chunk.text === 'string') return chunk.text;
  if (Array.isArray(chunk.parts)) {
    return chunk.parts
      .map((p) => {
        if (typeof p === 'string') return p;
        if (p && typeof p === 'object' && typeof (p as {text?: unknown}).text === 'string') {
          return (p as {text: string}).text;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function makeChunkId(idx: number): string {
  return `chunk_${idx}_${Math.random().toString(36).slice(2, 8)}`;
}

export function parseAIStudioPrompt(rawText: string): ParsedAIStudioPrompt {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      isNativeFormat: true,
      model: 'models/gemini-2.5-flash',
      systemInstruction: '',
      runSettings: {model: 'models/gemini-2.5-flash'},
      chunks: [],
      rawJson: null,
      rawText: '',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      isNativeFormat: false,
      model: 'models/gemini-2.5-flash',
      systemInstruction: '',
      runSettings: {model: 'models/gemini-2.5-flash'},
      chunks: [{id: makeChunkId(0), role: 'user', text: rawText}],
      rawJson: null,
      rawText,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      isNativeFormat: false,
      model: 'models/gemini-2.5-flash',
      systemInstruction: '',
      runSettings: {model: 'models/gemini-2.5-flash'},
      chunks: [{id: makeChunkId(0), role: 'user', text: rawText}],
      rawJson: null,
      rawText,
    };
  }

  const obj = parsed as Record<string, unknown>;
  const rsRaw =
    obj.runSettings && typeof obj.runSettings === 'object'
      ? (obj.runSettings as Record<string, unknown>)
      : {};
  const model =
    typeof rsRaw.model === 'string' && rsRaw.model.trim()
      ? rsRaw.model.trim()
      : 'models/gemini-2.5-flash';

  const runSettings: AIStudioRunSettings = {
    ...rsRaw,
    model,
    temperature: typeof rsRaw.temperature === 'number' ? rsRaw.temperature : undefined,
    topP: typeof rsRaw.topP === 'number' ? rsRaw.topP : undefined,
    topK: typeof rsRaw.topK === 'number' ? rsRaw.topK : undefined,
    maxOutputTokens:
      typeof rsRaw.maxOutputTokens === 'number' ? rsRaw.maxOutputTokens : undefined,
    responseMimeType:
      typeof rsRaw.responseMimeType === 'string' ? rsRaw.responseMimeType : 'text/plain',
    enableSearchAsATool: Boolean(rsRaw.enableSearchAsATool),
    enableBrowseAsATool: Boolean(rsRaw.enableBrowseAsATool),
    enableCodeExecution: Boolean(rsRaw.enableCodeExecution),
    thinkingBudget:
      typeof rsRaw.thinkingBudget === 'number' ? rsRaw.thinkingBudget : undefined,
    thinkingLevel:
      typeof rsRaw.thinkingLevel === 'string' ? rsRaw.thinkingLevel : undefined,
  };

  const systemInstruction = extractSystemInstructionText(obj.systemInstruction);
  const chunks: AIStudioChunk[] = [];

  const chunked = obj.chunkedPrompt as {chunks?: unknown[]} | undefined;
  if (chunked && Array.isArray(chunked.chunks)) {
    chunked.chunks.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const c = entry as Record<string, unknown>;
      const role: 'user' | 'model' = c.role === 'model' ? 'model' : 'user';
      const isThought = Boolean(c.isThought);
      const hasMedia = Boolean(c.driveImage || c.driveDocument || c.inlineImage || c.inlineData || c.driveVideo || c.driveAudio);
      let mediaLabel = '';
      if (c.driveImage || c.inlineImage) mediaLabel = 'Görsel eki';
      else if (c.driveDocument) mediaLabel = 'Belge eki';
      else if (c.driveAudio) mediaLabel = 'Ses eki';
      else if (c.driveVideo) mediaLabel = 'Video eki';
      else if (hasMedia) mediaLabel = 'Dosya eki';
      chunks.push({
        id: makeChunkId(idx),
        role,
        text: extractChunkText(c),
        isThought,
        tokenCount: typeof c.tokenCount === 'number' ? c.tokenCount : undefined,
        hasMedia,
        mediaLabel,
      });
    });
  } else if (Array.isArray(obj.contents)) {
    // Fallback for alternative prompt export formats
    obj.contents.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const c = entry as Record<string, unknown>;
      const role: 'user' | 'model' = c.role === 'model' ? 'model' : 'user';
      chunks.push({
        id: makeChunkId(idx),
        role,
        text: extractChunkText(c),
      });
    });
  } else if (typeof obj.text === 'string' || typeof obj.prompt === 'string') {
    chunks.push({
      id: makeChunkId(0),
      role: 'user',
      text: String(obj.text ?? obj.prompt ?? ''),
    });
  }

  return {
    isNativeFormat: Boolean(obj.runSettings || obj.chunkedPrompt || obj.systemInstruction),
    model,
    systemInstruction,
    runSettings,
    chunks,
    rawJson: obj,
    rawText,
  };
}

export function buildDraftFromParsed(
  fileName: string,
  parsed: ParsedAIStudioPrompt,
): PromptDraftState {
  const rs = parsed.runSettings;
  const runModel = resolveFreeRunModel(parsed.model);
  const thinkingLevel = coerceThinkingLevel(runModel, rs.thinkingLevel);
  return {
    title: fileName,
    systemInstruction: parsed.systemInstruction,
    model: parsed.model || 'models/gemini-2.5-flash',
    runModel,
    thinkingLevel,
    temperature: rs.temperature !== undefined ? String(rs.temperature) : '',
    topP: rs.topP !== undefined ? String(rs.topP) : '',
    maxOutputTokens: rs.maxOutputTokens !== undefined ? String(rs.maxOutputTokens) : '',
    responseMimeType: rs.responseMimeType || 'text/plain',
    enableSearchAsATool: Boolean(rs.enableSearchAsATool),
    enableBrowseAsATool: Boolean(rs.enableBrowseAsATool),
    enableCodeExecution: Boolean(rs.enableCodeExecution),
    chunks: parsed.chunks,
    rawJsonText: parsed.rawJson
      ? JSON.stringify(parsed.rawJson, null, 2)
      : parsed.rawText,
  };
}

export function buildAIStudioJsonPayload(
  draft: PromptDraftState,
  originalJson: Record<string, unknown> | null,
): Record<string, unknown> {
  const base: Record<string, unknown> = originalJson
    ? JSON.parse(JSON.stringify(originalJson))
    : {};

  const prevRunSettings =
    base.runSettings && typeof base.runSettings === 'object'
      ? (base.runSettings as Record<string, unknown>)
      : {};

  const nextRunSettings: Record<string, unknown> = {
    ...prevRunSettings,
    model: draft.model.trim() || draft.runModel,
    thinkingLevel: draft.thinkingLevel,
    responseMimeType: draft.responseMimeType || 'text/plain',
    enableSearchAsATool: draft.enableSearchAsATool,
    enableBrowseAsATool: draft.enableBrowseAsATool,
    enableCodeExecution: draft.enableCodeExecution,
  };

  if (draft.temperature.trim() !== '') {
    const t = Number(draft.temperature);
    if (Number.isFinite(t)) nextRunSettings.temperature = t;
  } else {
    delete nextRunSettings.temperature;
  }

  if (draft.topP.trim() !== '') {
    const p = Number(draft.topP);
    if (Number.isFinite(p)) nextRunSettings.topP = p;
  } else {
    delete nextRunSettings.topP;
  }

  if (draft.maxOutputTokens.trim() !== '') {
    const m = Math.round(Number(draft.maxOutputTokens));
    if (Number.isFinite(m) && m > 0) nextRunSettings.maxOutputTokens = m;
  } else {
    delete nextRunSettings.maxOutputTokens;
  }

  base.runSettings = nextRunSettings;
  base.systemInstruction = draft.systemInstruction.trim()
    ? {parts: [{text: draft.systemInstruction}]}
    : {};

  const prevChunked =
    base.chunkedPrompt && typeof base.chunkedPrompt === 'object'
      ? (base.chunkedPrompt as Record<string, unknown>)
      : {};
  const prevChunks = Array.isArray(prevChunked.chunks)
    ? (prevChunked.chunks as Array<Record<string, unknown>>)
    : [];

  base.chunkedPrompt = {
    ...prevChunked,
    chunks: draft.chunks.map((c, idx) => {
      const origChunk = prevChunks[idx];
      if (origChunk && typeof origChunk === 'object' && origChunk.role === c.role) {
        return {
          ...origChunk,
          text: c.text,
          role: c.role,
        };
      }
      return {
        text: c.text,
        role: c.role,
        ...(c.isThought ? {isThought: true} : {}),
      };
    }),
  };

  return base;
}

export function buildNewAIStudioPromptObject(
  initialPrompt = '',
  systemInstruction = '',
  model = 'models/gemini-2.5-flash',
): Record<string, unknown> {
  return {
    runSettings: {
      model,
      temperature: 1,
      topP: 0.95,
      responseMimeType: 'text/plain',
      enableSearchAsATool: false,
      enableBrowseAsATool: false,
      enableCodeExecution: false,
    },
    systemInstruction: systemInstruction.trim()
      ? {parts: [{text: systemInstruction}]}
      : {},
    chunkedPrompt: {
      chunks: initialPrompt.trim()
        ? [{text: initialPrompt, role: 'user'}]
        : [{text: '', role: 'user'}],
    },
  };
}
