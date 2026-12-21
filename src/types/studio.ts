export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  createdTime?: string;
  size?: string;
  starred?: boolean;
  trashed?: boolean;
  webViewLink?: string;
  parents?: string[];
  description?: string;
}

export interface SourceCitation {
  url: string;
  title: string;
}

export interface LocalAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64: string;
  previewUrl?: string;
}

export interface AIStudioChunk {
  id: string;
  role: 'user' | 'model';
  text: string;
  isThought?: boolean;
  tokenCount?: number;
  hasMedia?: boolean;
  mediaLabel?: string;
  sources?: SourceCitation[];
}

export interface AIStudioRunSettings {
  model: string;
  temperature?: number;
  topP?: number;
  topK?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  enableSearchAsATool?: boolean;
  enableBrowseAsATool?: boolean;
  enableCodeExecution?: boolean;
  thinkingBudget?: number;
  thinkingLevel?: string;
  [key: string]: unknown;
}

export interface ParsedAIStudioPrompt {
  isNativeFormat: boolean;
  model: string;
  systemInstruction: string;
  runSettings: AIStudioRunSettings;
  chunks: AIStudioChunk[];
  rawJson: Record<string, unknown> | null;
  rawText: string;
}

export interface PromptDraftState {
  title: string;
  systemInstruction: string;
  model: string;
  runModel: FreeRunModelId;
  thinkingLevel: ThinkingLevel;
  temperature: string;
  topP: string;
  maxOutputTokens: string;
  responseMimeType: string;
  enableSearchAsATool: boolean;
  enableBrowseAsATool: boolean;
  enableCodeExecution: boolean;
  chunks: AIStudioChunk[];
  rawJsonText: string;
}

export type FreeRunModelId =
  | 'gemini-helium'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-hydrogen';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export type AppTab = 'prompts' | 'history' | 'editor' | 'account';
export type ThemeMode = 'dark' | 'light';

export const DRIVE_AI_STUDIO_FOLDER_NAME = 'Google AI Studio';
export const AI_STUDIO_PROMPT_MIME = 'application/vnd.google-makersuite.prompt';

export interface FreeRunModelMeta {
  id: FreeRunModelId;
  label: string;
  description: string;
  allowedThinking: ThinkingLevel[];
  defaultThinking: ThinkingLevel;
}

export const FREE_RUN_MODELS: FreeRunModelMeta[] = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Günlük kullanım, analiz ve sohbet için hızlı ve dengeli model.',
    allowedThinking: ['minimal', 'low', 'medium', 'high'],
    defaultThinking: 'medium',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    description: 'En hızlı yanıt ve en düşük kota tüketimi için hafif model.',
    allowedThinking: ['minimal', 'low', 'medium', 'high'],
    defaultThinking: 'minimal',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Kodlama ve daha detaylı görevler için dengeli model.',
    allowedThinking: ['low', 'medium', 'high'],
    defaultThinking: 'high',
  },
];

export const THINKING_LABELS: Record<ThinkingLevel, string> = {
  minimal: 'Minimum',
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
};

export const COMMON_MODELS: Array<{id: string; label: string}> = [
  {id: 'gemini-helium', label: 'Gemini Helium'},
  {id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite'},
  {id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen'},
  {id: 'models/gemini-2.5-flash', label: 'Gemini 2.5 Flash (Drive)'},
  {id: 'models/gemini-2.5-pro', label: 'Gemini 2.5 Pro (Drive)'},
];

export function resolveFreeRunModel(raw?: string): FreeRunModelId {
  if (!raw) return 'gemini-helium';
  const cleaned = raw.replace(/^models\//, '').trim();
  if (
    cleaned === 'gemini-helium' ||
    cleaned === 'gemini-3.5-flash-lite' ||
    cleaned === 'gemini-4-hydrogen'
  ) {
    return cleaned;
  }
  if (cleaned.includes('lite')) return 'gemini-3.5-flash-lite';
  if (cleaned.includes('pro')) return 'gemini-4-hydrogen';
  return 'gemini-helium';
}

export function coerceThinkingLevel(
  model: FreeRunModelId,
  raw?: string,
): ThinkingLevel {
  const meta =
    FREE_RUN_MODELS.find((m) => m.id === model) ?? FREE_RUN_MODELS[0];
  if (
    raw === 'minimal' ||
    raw === 'low' ||
    raw === 'medium' ||
    raw === 'high'
  ) {
    if (meta.allowedThinking.includes(raw)) return raw;
  }
  return meta.defaultThinking;
}

export interface RunErrorState {
  code: 'RATE_LIMIT' | 'AUTH' | 'NOT_FOUND' | 'BAD_REQUEST' | 'MISSING_KEY' | 'UNKNOWN';
  message: string;
  retryAfterSeconds?: number;
}

export type PendingConfirmation = {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  action: () => Promise<void>;
};
