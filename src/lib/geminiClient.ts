import {
  AIStudioChunk,
  FreeRunModelId,
  LocalAttachment,
  RunErrorState,
  SourceCitation,
  ThinkingLevel,
} from '../types/studio';

export interface StreamGeminiOptions {
  model: FreeRunModelId;
  systemInstruction: string;
  thinkingLevel: ThinkingLevel;
  responseMode: 'text' | 'json';
  useGoogleSearch: boolean;
  useUrlContext: boolean;
  messages: AIStudioChunk[];
  attachments: LocalAttachment[];
  signal: AbortSignal;
  onTextDelta: (chunk: string) => void;
  onThoughtDelta: (chunk: string) => void;
  onDone: (payload: {model: string; sources: SourceCitation[]}) => void;
  onError: (err: RunErrorState) => void;
}

export async function streamGeminiPrompt(opts: StreamGeminiOptions): Promise<void> {
  const historyPayload = opts.messages
    .filter((m) => !m.isThought)
    .map((m) => ({
      role: m.role,
      text: m.text,
    }));

  const attachmentsPayload = opts.attachments.map((a) => ({
    name: a.name,
    mimeType: a.mimeType,
    data: a.base64,
  }));

  let res: Response;
  try {
    res = await fetch('/api/studio/stream', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        model: opts.model,
        systemInstruction: opts.systemInstruction,
        thinkingLevel: opts.thinkingLevel,
        responseMode: opts.responseMode,
        useGoogleSearch: opts.useGoogleSearch,
        useUrlContext: opts.useUrlContext,
        messages: historyPayload,
        attachments: attachmentsPayload,
      }),
      signal: opts.signal,
    });
  } catch (err) {
    if (opts.signal.aborted) return;
    opts.onError({
      code: 'UNKNOWN',
      message:
        err instanceof Error
          ? err.message
          : 'Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.',
    });
    return;
  }

  if (!res.ok || !res.body) {
    opts.onError({
      code: res.status === 429 ? 'RATE_LIMIT' : 'UNKNOWN',
      retryAfterSeconds: res.status === 429 ? 60 : undefined,
      message:
        res.status === 429
          ? 'Ücretsiz kullanım kotasına ulaşıldı. Limitin yenilenmesini bekleyin.'
          : `Sunucu hatası (${res.status}).`,
    });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, {stream: true});

      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const block of events) {
        const line = block
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!line) continue;
        const rawJson = line.slice(5).trim();
        if (!rawJson) continue;
        let evt: Record<string, unknown>;
        try {
          evt = JSON.parse(rawJson) as Record<string, unknown>;
        } catch {
          continue;
        }
        if (evt.type === 'text' && typeof evt.text === 'string') {
          opts.onTextDelta(evt.text);
        } else if (evt.type === 'thought' && typeof evt.text === 'string') {
          opts.onThoughtDelta(evt.text);
        } else if (evt.type === 'done') {
          finished = true;
          const sources = Array.isArray(evt.sources)
            ? (evt.sources as SourceCitation[])
            : [];
          opts.onDone({
            model: typeof evt.model === 'string' ? evt.model : opts.model,
            sources,
          });
        } else if (evt.type === 'error') {
          finished = true;
          opts.onError({
            code: (evt.code as RunErrorState['code']) || 'UNKNOWN',
            message:
              typeof evt.message === 'string'
                ? evt.message
                : 'Gemini yanıtı alınamadı.',
            retryAfterSeconds:
              typeof evt.retryAfterSeconds === 'number'
                ? evt.retryAfterSeconds
                : undefined,
          });
        }
      }
    }
  } catch (err) {
    if (opts.signal.aborted) return;
    opts.onError({
      code: 'UNKNOWN',
      message:
        err instanceof Error ? err.message : 'Akış sırasında bağlantı kesildi.',
    });
    return;
  } finally {
    reader.releaseLock();
  }

  if (!finished && !opts.signal.aborted) {
    opts.onDone({model: opts.model, sources: []});
  }
}

export function fileToLocalAttachment(file: File): Promise<LocalAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      const base64 = comma >= 0 ? result.slice(comma + 1) : result;
      resolve({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        base64,
        previewUrl: file.type.startsWith('image/') ? result : undefined,
      });
    };
    reader.readAsDataURL(file);
  });
}
