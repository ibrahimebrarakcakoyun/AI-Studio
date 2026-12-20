import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const ALLOWED_MODELS = new Set([
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
]);

const ALLOWED_THINKING = new Set(['minimal', 'low', 'medium', 'high']);

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

interface IncomingAttachment {
  name?: string;
  mimeType: string;
  data: string; // raw base64 without data: prefix
}

interface StreamRequestBody {
  model?: string;
  systemInstruction?: string;
  thinkingLevel?: string;
  responseMode?: 'text' | 'json';
  useGoogleSearch?: boolean;
  useUrlContext?: boolean;
  seed?: string;
  messages?: IncomingMessage[];
  attachments?: IncomingAttachment[];
}

function normalizeModel(raw?: string): string {
  if (!raw) return 'gemini-helium';
  const cleaned = raw.replace(/^models\//, '').trim();
  if (ALLOWED_MODELS.has(cleaned)) return cleaned;
  // Map legacy Drive file model strings to the closest free-tier model
  if (cleaned.includes('lite')) return 'gemini-3.5-flash-lite';
  if (cleaned.includes('pro')) return 'gemini-4-hydrogen';
  return 'gemini-helium';
}

function normalizeThinking(model: string, raw?: string): string | undefined {
  if (!raw || !ALLOWED_THINKING.has(raw)) return undefined;
  // gemini-4-hydrogen does not support 'minimal'
  if (model === 'gemini-4-hydrogen' && raw === 'minimal') return 'low';
  return raw;
}

function parseRetrySeconds(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const retryMatch = msg.match(/retry(?:\s+in|\s+after)?\s+(\d+(?:\.\d+)?)\s*s/i);
  if (retryMatch) {
    const secs = Math.ceil(Number(retryMatch[1]));
    if (Number.isFinite(secs) && secs > 0 && secs <= 3600) return secs;
  }
  const quotaObjMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (quotaObjMatch) {
    const secs = Number(quotaObjMatch[1]);
    if (Number.isFinite(secs) && secs > 0 && secs <= 3600) return secs;
  }
  return 60;
}

function classifyGeminiError(err: unknown): {
  status: number;
  code: 'RATE_LIMIT' | 'AUTH' | 'NOT_FOUND' | 'BAD_REQUEST' | 'MISSING_KEY' | 'UNKNOWN';
  message: string;
  retryAfterSeconds?: number;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      code: 'MISSING_KEY',
      message:
        'Sunucuda Gemini API anahtarı bulunamadı. Ayarlar > Secrets panelinden kontrol edin.',
    };
  }

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    const retryAfterSeconds = parseRetrySeconds(err);
    return {
      status: 429,
      code: 'RATE_LIMIT',
      retryAfterSeconds,
      message: `Ücretsiz kullanım kotasına ulaşıldı. Limitin yenilenmesi için ${retryAfterSeconds} sn bekleyip tekrar deneyin.`,
    };
  }

  if (
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      status: 403,
      code: 'AUTH',
      message:
        'API anahtarı doğrulanamadı. Lütfen Settings > Secrets panelinden anahtarınızı kontrol edin.',
    };
  }

  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: 'Seçilen model bulunamadı. Lütfen listeden başka bir model seçin.',
    };
  }

  if (lower.includes('400') || lower.includes('invalid_argument')) {
    return {
      status: 400,
      code: 'BAD_REQUEST',
      message: 'İstek parametreleri geçersiz. Model veya araç ayarlarını kontrol edin.',
    };
  }

  return {
    status: 500,
    code: 'UNKNOWN',
    message: raw || 'Gemini yanıtı alınırken beklenmeyen bir hata oluştu.',
  };
}

function getAttachmentBlockType(mimeType: string): 'image' | 'document' | 'audio' | 'video' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('video/')) return 'video';
  return 'document';
}

function extractSourcesFromSteps(steps: unknown): Array<{url: string; title: string}> {
  if (!Array.isArray(steps)) return [];
  const seen = new Set<string>();
  const out: Array<{url: string; title: string}> = [];
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as {type?: string; content?: unknown[]};
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as {type?: string; annotations?: unknown[]};
      if (b.type !== 'text' || !Array.isArray(b.annotations)) continue;
      for (const ann of b.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as {type?: string; url?: string; title?: string};
        if (a.type === 'url_citation' && a.url && !seen.has(a.url)) {
          seen.add(a.url);
          out.push({url: a.url, title: a.title || ''});
        }
      }
    }
  }
  return out.slice(0, 20);
}

function writeSse(res: express.Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '15mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/studio/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const body = (req.body ?? {}) as StreamRequestBody;
    const model = normalizeModel(body.model);
    const thinkingLevel = normalizeThinking(model, body.thinkingLevel);
    const messages = Array.isArray(body.messages)
      ? body.messages.filter(
          (m): m is IncomingMessage =>
            m &&
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string',
        )
      : [];
    const attachments = Array.isArray(body.attachments)
      ? body.attachments.filter(
          (a): a is IncomingAttachment =>
            a &&
            typeof a.mimeType === 'string' &&
            typeof a.data === 'string' &&
            a.data.length > 0,
        ).slice(0, 4)
      : [];

    if (messages.length === 0 && attachments.length === 0) {
      writeSse(res, {
        type: 'error',
        code: 'BAD_REQUEST',
        message: 'Gönderilecek mesaj veya dosya bulunmuyor.',
      });
      res.end();
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      const info = classifyGeminiError(new Error('missing key'));
      writeSse(res, {type: 'error', ...info});
      res.end();
      return;
    }

    // Build stateless multi-turn input array (no server-side storage TTL expiry)
    const input: Array<Record<string, unknown>> = [];
    if (messages.length === 1 && messages[0].role === 'user' && attachments.length === 0) {
      input.push({type: 'text', text: messages[0].text});
    } else {
      const lastIndex = messages.length - 1;
      messages.forEach((m, idx) => {
        const content: Array<Record<string, unknown>> = [];
        if (idx === lastIndex && m.role === 'user' && attachments.length > 0) {
          attachments.forEach((att) => {
            content.push({
              type: getAttachmentBlockType(att.mimeType),
              mime_type: att.mimeType,
              data: att.data,
            });
          });
        }
        if (m.text.trim() || content.length === 0) {
          content.push({type: 'text', text: m.text});
        }
        input.push({
          type: m.role === 'user' ? 'user_input' : 'model_output',
          content,
        });
      });

      if (messages.length === 0 && attachments.length > 0) {
        input.push({
          type: 'user_input',
          content: attachments.map((att) => ({
            type: getAttachmentBlockType(att.mimeType),
            mime_type: att.mimeType,
            data: att.data,
          })),
        });
      }
    }

    const tools: Array<Record<string, unknown>> = [];
    if (body.useGoogleSearch) tools.push({type: 'google_search'});
    if (body.useUrlContext) tools.push({type: 'url_context'});

    const generationConfig: Record<string, unknown> = {};
    if (thinkingLevel) generationConfig.thinking_level = thinkingLevel;
    if (body.seed && body.seed.trim() !== '') {
      const parsedSeed = Number(body.seed.trim());
      if (Number.isInteger(parsedSeed)) generationConfig.seed = parsedSeed;
    }

    const requestParams: Record<string, unknown> = {
      model,
      input:
        input.length === 1 && input[0].type === 'text'
          ? String(input[0].text ?? '')
          : input,
      store: false,
      stream: true,
    };

    if (body.systemInstruction && body.systemInstruction.trim()) {
      requestParams.system_instruction = body.systemInstruction.trim();
    }
    if (Object.keys(generationConfig).length > 0) {
      requestParams.generation_config = generationConfig;
    }
    if (tools.length > 0) {
      requestParams.tools = tools;
    }
    if (body.responseMode === 'json' && tools.length === 0) {
      requestParams.response_format = {
        type: 'text',
        mime_type: 'application/json',
      };
    }

    let aborted = false;
    req.on('close', () => {
      aborted = true;
    });

    try {
      const stream = (await ai.interactions.create(
        requestParams as Parameters<typeof ai.interactions.create>[0],
      )) as unknown as AsyncIterable<Record<string, unknown>>;

      let sources: Array<{url: string; title: string}> = [];

      for await (const event of stream) {
        if (aborted) break;
        const eventType = event.event_type;
        if (eventType === 'step.delta') {
          const delta = event.delta as
            | {type?: string; text?: string; summary?: unknown}
            | undefined;
          if (!delta) continue;
          if (delta.type === 'text' && typeof delta.text === 'string' && delta.text) {
            writeSse(res, {type: 'text', text: delta.text});
          } else if (delta.type === 'thought_summary') {
            let summaryText = '';
            if (Array.isArray(delta.summary)) {
              summaryText = delta.summary
                .filter(
                  (c): c is {type: string; text: string} =>
                    Boolean(c) &&
                    typeof c === 'object' &&
                    (c as {type?: string}).type === 'text' &&
                    typeof (c as {text?: unknown}).text === 'string',
                )
                .map((c) => c.text)
                .join('');
            } else if (typeof delta.summary === 'string') {
              summaryText = delta.summary;
            }
            if (summaryText) {
              writeSse(res, {type: 'thought', text: summaryText});
            }
          } else if (
            delta.type === 'thought' &&
            typeof delta.text === 'string' &&
            delta.text
          ) {
            writeSse(res, {type: 'thought', text: delta.text});
          }
        } else if (eventType === 'interaction.completed') {
          const interaction = event.interaction as {steps?: unknown} | undefined;
          if (interaction?.steps) {
            sources = extractSourcesFromSteps(interaction.steps);
          }
        }
      }

      if (!aborted) {
        writeSse(res, {type: 'done', model, sources});
      }
    } catch (err) {
      if (!aborted) {
        const info = classifyGeminiError(err);
        writeSse(res, {type: 'error', ...info});
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: disableHmr
        ? [
            {
              name: 'disable-hmr-client-ws',
              enforce: 'post',
              transform(code, id) {
                const cleanId = id.split('?')[0].replace(/\\/g, '/');
                if (cleanId.endsWith('vite/dist/client/client.mjs')) {
                  let patched = code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled: skip WebSocket connection */',
                  );
                  patched = patched.replace(
                    'else throw new SendBeforeConnectError("send was called before connect");',
                    'else return; /* HMR disabled: ignore send */',
                  );
                  patched = patched.replace(
                    'else throw new SendBeforeConnectError("invoke was called before connect");',
                    'else return undefined; /* HMR disabled: ignore invoke */',
                  );
                  if (patched !== code) {
                    return {code: patched, map: null};
                  }
                }
                return null;
              },
            },
          ]
        : [],
      server: disableHmr
        ? {middlewareMode: true, hmr: false, ws: false}
        : {
            middlewareMode: {server: httpServer},
            ws: {server: httpServer},
          },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Studio Cep sunucusu http://localhost:${PORT} üzerinde çalışıyor`);
  });
}

void startServer();
