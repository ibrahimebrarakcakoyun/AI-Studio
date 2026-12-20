export type NoteColorId =
  | 'paper'
  | 'yellow'
  | 'sky'
  | 'mint'
  | 'peach'
  | 'lavender'
  | 'rose';

export interface NoteColorTheme {
  id: NoteColorId;
  label: string;
  swatch: string;
  topBar: string;
  cardClass: string;
  headerClass: string;
}

export const NOTE_COLORS: NoteColorTheme[] = [
  {
    id: 'paper',
    label: 'Beyaz',
    swatch: '#E5E7EB',
    topBar: 'bg-slate-300 dark:bg-slate-600',
    cardClass:
      'bg-white border-slate-200/90 hover:border-slate-300 dark:bg-[#181B21] dark:border-[#282D37] dark:hover:border-[#394150]',
    headerClass: 'bg-white dark:bg-[#181B21]',
  },
  {
    id: 'yellow',
    label: 'Sarı',
    swatch: '#FDE68A',
    topBar: 'bg-[#EAB308] dark:bg-[#CA8A04]',
    cardClass:
      'bg-[#FFF6C2] border-[#F2E08A] hover:border-[#E5C953] dark:bg-[#2B2614] dark:border-[#4A411E] dark:hover:border-[#6B5D28]',
    headerClass: 'bg-[#FFF6C2] dark:bg-[#242012]',
  },
  {
    id: 'sky',
    label: 'Mavi',
    swatch: '#BAE6FD',
    topBar: 'bg-[#38BDF8] dark:bg-[#0284C7]',
    cardClass:
      'bg-[#E3F2FD] border-[#BCDDF8] hover:border-[#90C7F2] dark:bg-[#162433] dark:border-[#253C54] dark:hover:border-[#355475]',
    headerClass: 'bg-[#E3F2FD] dark:bg-[#14202C]',
  },
  {
    id: 'mint',
    label: 'Yeşil',
    swatch: '#BBF7D0',
    topBar: 'bg-[#22C55E] dark:bg-[#16A34A]',
    cardClass:
      'bg-[#E5F7EA] border-[#BDE6C8] hover:border-[#90D4A2] dark:bg-[#162A1E] dark:border-[#244632] dark:hover:border-[#336446]',
    headerClass: 'bg-[#E5F7EA] dark:bg-[#14241B]',
  },
  {
    id: 'peach',
    label: 'Turuncu',
    swatch: '#FED7AA',
    topBar: 'bg-[#FB923C] dark:bg-[#EA580C]',
    cardClass:
      'bg-[#FFEDE0] border-[#F5CEB3] hover:border-[#EAB089] dark:bg-[#2D2016] dark:border-[#4E3524] dark:hover:border-[#6E4B32]',
    headerClass: 'bg-[#FFEDE0] dark:bg-[#261B13]',
  },
  {
    id: 'lavender',
    label: 'Mor',
    swatch: '#DDD6FE',
    topBar: 'bg-[#A78BFA] dark:bg-[#7C3AED]',
    cardClass:
      'bg-[#F0E9FF] border-[#D8C9FA] hover:border-[#BCA5F5] dark:bg-[#221C33] dark:border-[#3A3057] dark:hover:border-[#53457A]',
    headerClass: 'bg-[#F0E9FF] dark:bg-[#1D182B]',
  },
  {
    id: 'rose',
    label: 'Pembe',
    swatch: '#FECDD3',
    topBar: 'bg-[#FB7185] dark:bg-[#E11D48]',
    cardClass:
      'bg-[#FFE7EC] border-[#F5C1CC] hover:border-[#EC99AA] dark:bg-[#2F1B21] dark:border-[#522D37] dark:hover:border-[#74404E]',
    headerClass: 'bg-[#FFE7EC] dark:bg-[#28171C]',
  },
];

const STORAGE_KEY = 'studio_cep_note_colors_v1';

export function getNoteColorTheme(id?: NoteColorId | string): NoteColorTheme {
  return NOTE_COLORS.find((c) => c.id === id) ?? NOTE_COLORS[0];
}

export function normalizeColorId(raw?: string): NoteColorId {
  return NOTE_COLORS.some((c) => c.id === raw)
    ? (raw as NoteColorId)
    : 'sky';
}

// Gentle deterministic default color so cards look organized out of the box like RenkNot
const AUTO_ROTATION: NoteColorId[] = [
  'yellow',
  'sky',
  'mint',
  'peach',
  'lavender',
  'rose',
];

export function loadNoteColorMap(): Record<string, NoteColorId> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, NoteColorId> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && NOTE_COLORS.some((c) => c.id === v)) {
        out[k] = v as NoteColorId;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveNoteColorMap(map: Record<string, NoteColorId>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function resolveFileColor(
  fileId: string,
  colorMap: Record<string, NoteColorId>,
): NoteColorTheme {
  if (colorMap[fileId]) {
    return getNoteColorTheme(colorMap[fileId]);
  }
  let hash = 0;
  for (let i = 0; i < fileId.length; i++) {
    hash = (hash * 31 + fileId.charCodeAt(i)) >>> 0;
  }
  return getNoteColorTheme(AUTO_ROTATION[hash % AUTO_ROTATION.length]);
}
