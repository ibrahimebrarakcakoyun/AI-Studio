import {PromptDraftState} from '../types/studio';

const VARIABLE_REGEX = /\{\{\s*([a-zA-Z0-9_çğıöşüÇĞİÖŞÜ-]+)\s*\}\}/g;

export function extractTemplateVariables(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  if (!text) return out;
  let match: RegExpExecArray | null;
  VARIABLE_REGEX.lastIndex = 0;
  while ((match = VARIABLE_REGEX.exec(text)) !== null) {
    if (!seen.has(match[1])) {
      seen.add(match[1]);
      out.push(match[1]);
    }
  }
  return out;
}

export function renderTemplate(
  text: string,
  values: Record<string, string>,
): string {
  if (!text) return '';
  return text.replace(VARIABLE_REGEX, (full, key: string) => {
    const val = values[key];
    return val !== undefined && val.length > 0 ? val : full;
  });
}

export function formatRelativeDate(iso: string): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'Az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} sa önce`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Dün';
  if (diffDay < 7) return `${diffDay} gün önce`;
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(ms));
}

export function formatByteSize(size?: string): string {
  if (!size) return '';
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatShortModel(model: string): string {
  if (!model) return 'Gemini';
  return model.replace(/^models\//, '').replace(/-preview.*$/, '');
}

export function formatFullDraftForClipboard(
  draft: PromptDraftState,
  variables: Record<string, string>,
): string {
  const parts: string[] = [`# ${draft.title}`];
  parts.push(`Model: ${draft.model}`);
  if (draft.systemInstruction.trim()) {
    parts.push(`\n## Sistem Talimatı\n${draft.systemInstruction.trim()}`);
  }
  draft.chunks.forEach((c) => {
    if (c.isThought) return;
    const label = c.role === 'model' ? 'Yanıt' : 'Prompt';
    const text = renderTemplate(c.text, variables).trim();
    if (text) {
      parts.push(`\n## ${label}\n${text}`);
    }
  });
  return parts.join('\n');
}
