import React, {useEffect, useMemo, useRef, useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CopyPlus,
  ExternalLink,
  MoreVertical,
  Palette,
  Paperclip,
  Plus,
  Save,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AIStudioChunk,
  DriveFileItem,
  FREE_RUN_MODELS,
  LocalAttachment,
  PromptDraftState,
  RunErrorState,
} from '../types/studio';
import {
  NOTE_COLORS,
  NoteColorId,
  NoteColorTheme,
} from '../lib/noteColors';
import {
  extractTemplateVariables,
  formatFullDraftForClipboard,
  renderTemplate,
} from '../lib/templateUtils';
import {fileToLocalAttachment} from '../lib/geminiClient';
import {RunSettingsPanel} from './RunSettingsPanel';

interface PromptEditorPanelProps {
  file: DriveFileItem | null;
  draft: PromptDraftState | null;
  colorTheme: NoteColorTheme;
  isLoading: boolean;
  isDirty: boolean;
  isSaving: boolean;
  isStreaming: boolean;
  streamingText: string;
  streamingThought: string;
  runError: RunErrorState | null;
  cooldownSeconds: number;
  error: string | null;
  onDraftChange: (patch: Partial<PromptDraftState>) => void;
  onPickColor: (colorId: NoteColorId) => void;
  onBackToList: () => void;
  onRunPrompt: (userText: string, attachments: LocalAttachment[]) => void;
  onStopStream: () => void;
  onSave: (mode: 'structured' | 'raw') => void;
  onRename: (nextName: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCopyNotice: (msg: string) => void;
  onCreateNew: () => void;
  onStartQuickChat: () => void;
  onClearRunError: () => void;
  onOpenInAppUrl: (url: string, title: string) => void;
}

type EditorSubTab = 'chat' | 'json';

export const PromptEditorPanel: React.FC<PromptEditorPanelProps> = ({
  file,
  draft,
  colorTheme,
  isLoading,
  isDirty,
  isSaving,
  isStreaming,
  streamingText,
  streamingThought,
  runError,
  cooldownSeconds,
  error,
  onDraftChange,
  onPickColor,
  onBackToList,
  onRunPrompt,
  onStopStream,
  onSave,
  onRename,
  onDuplicate,
  onDelete,
  onCopyNotice,
  onCreateNew,
  onStartQuickChat,
  onClearRunError,
  onOpenInAppUrl,
}) => {
  const [subTab, setSubTab] = useState<EditorSubTab>('chat');
  const [systemOpen, setSystemOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);
  const [editingChunkId, setEditingChunkId] = useState<string | null>(null);
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [composerText, setComposerText] = useState('');
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Reset per-note transient UI state when switching between notes
  useEffect(() => {
    setSubTab('chat');
    setColorPickerOpen(false);
    setMenuOpen(false);
    setEditingChunkId(null);
    setVariableValues({});
    setAttachments([]);
  }, [file?.id]);

  const variables = useMemo(() => {
    if (!draft) return [];
    const combined = [
      draft.systemInstruction,
      ...draft.chunks.map((c) => c.text),
    ].join('\n');
    return extractTemplateVariables(combined);
  }, [draft]);

  const copyText = async (text: string, id: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onCopyNotice(label);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onCopyNotice('Kopyalanamadı — metni elle seçip kopyalayın.');
    }
  };

  const handlePickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []).slice(0, 4);
    e.target.value = '';
    if (picked.length === 0) return;
    try {
      const encoded = await Promise.all(picked.map(fileToLocalAttachment));
      setAttachments((prev) => [...prev, ...encoded].slice(0, 4));
    } catch {
      onCopyNotice('Dosya eklenemedi.');
    }
  };

  const handleSend = () => {
    if (isStreaming || cooldownSeconds > 0) return;
    const rawText = composerText.trim();
    const resolvedText = renderTemplate(rawText, variableValues);
    if (!resolvedText && attachments.length === 0) {
      if (draft && draft.chunks.some((c) => c.role === 'user' && c.text.trim())) {
        onRunPrompt('', []);
      }
      return;
    }
    const atts = [...attachments];
    setComposerText('');
    setAttachments([]);
    onRunPrompt(resolvedText, atts);
  };

  if (isLoading) {
    return (
      <div className="space-y-4 p-5">
        <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#1B1F27]" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#1B1F27]" />
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#1B1F27]" />
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Bir proje açın veya Gemini sohbeti başlatın
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Uygulamalarım ve Geçmiş ekranlarından Google hesabınıza bağlı projelere
          ve sohbetlere erişin ya da hemen yeni bir Gemini sohbeti açın.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onStartQuickChat}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <Plus className="h-4 w-4" />
            <span>Yeni Sohbet</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2C323E] dark:bg-[#171A21] dark:text-slate-200"
          >
            <span>Proje Ekle</span>
          </button>
        </div>
      </div>
    );
  }

  const aiStudioUrl = file
    ? `https://aistudio.google.com/prompts/${encodeURIComponent(file.id)}`
    : 'https://aistudio.google.com/prompts/new_chat';
  const titleChanged =
    Boolean(file) && draft.title.trim() !== file?.name && draft.title.trim().length > 0;
  const activeRunMeta =
    FREE_RUN_MODELS.find((m) => m.id === draft.runModel) ?? FREE_RUN_MODELS[0];

  const updateChunkText = (id: string, text: string) => {
    const next = draft.chunks.map((c) => (c.id === id ? {...c, text} : c));
    onDraftChange({chunks: next});
  };

  const removeChunk = (id: string) => {
    onDraftChange({chunks: draft.chunks.filter((c) => c.id !== id)});
  };

  const canRerunExisting =
    !composerText.trim() &&
    attachments.length === 0 &&
    draft.chunks.some((c) => c.role === 'user' && c.text.trim());

  return (
    <div className="relative flex h-full flex-col">
      {/* RenkNot-style soft tinted note header */}
      <div
        className={`shrink-0 border-b border-black/8 transition-colors dark:border-white/8 ${colorTheme.headerClass}`}
      >
        <div className={`h-1.5 w-full ${colorTheme.topBar}`} />
        <div className="flex items-center gap-1.5 px-2.5 py-2">
          <button
            type="button"
            onClick={onBackToList}
            aria-label="Geri dön"
            title="Geri dön"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <input
            type="text"
            value={draft.title}
            onChange={(e) => onDraftChange({title: e.target.value})}
            aria-label="Sohbet veya proje başlığı"
            className="min-h-[40px] min-w-0 flex-1 rounded-xl bg-transparent px-2 font-display text-base font-bold text-slate-900 focus:bg-black/5 focus:outline-none dark:text-white dark:focus:bg-white/10"
          />

          <button
            type="button"
            aria-label="Vurgu rengini seç"
            onClick={() => {
              setColorPickerOpen((v) => !v);
              setMenuOpen(false);
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Palette className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            disabled={isSaving || (!isDirty && Boolean(file))}
            onClick={() => onSave(subTab === 'json' ? 'raw' : 'structured')}
            aria-label="Kaydet"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-medium text-white whitespace-nowrap transition-opacity hover:bg-slate-800 disabled:opacity-35 dark:bg-white dark:text-slate-900"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isSaving ? 'Kaydediliyor' : 'Kaydet'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              aria-label="Diğer seçenekler"
              onClick={() => {
                setMenuOpen((v) => !v);
                setColorPickerOpen(false);
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <MoreVertical className="h-4.5 w-4.5" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 z-40 mt-1.5 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-[#2C323E] dark:bg-[#1A1E26]">
                  {titleChanged && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onRename(draft.title.trim());
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252B36]"
                    >
                      <Save className="h-4 w-4 text-slate-500" />
                      <span>Başlığı güncelle</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void copyText(
                        formatFullDraftForClipboard(draft, variableValues),
                        'all',
                        'İçerik kopyalandı.',
                      );
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252B36]"
                  >
                    <Copy className="h-4 w-4 text-slate-500" />
                    <span>Tümünü kopyala</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setSystemOpen((v) => !v);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252B36]"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-slate-500" />
                    <span>Sistem talimatı</span>
                  </button>
                  {file && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setSubTab((t) => (t === 'json' ? 'chat' : 'json'));
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252B36]"
                      >
                        <span className="w-4 font-mono text-xs text-slate-500">{'{}'}</span>
                        <span>{subTab === 'json' ? 'Sohbet görünümü' : 'Ham JSON'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onDuplicate();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252B36]"
                      >
                        <CopyPlus className="h-4 w-4 text-slate-500" />
                        <span>Kopyasını oluştur</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenInAppUrl(aiStudioUrl, draft.title || 'Google AI Studio');
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252B36]"
                  >
                    <ExternalLink className="h-4 w-4 text-slate-500" />
                    <span>AI Studio’yu içeride aç</span>
                  </button>
                  {file && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 px-4 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/35"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>
                        {file.mimeType === 'application/x-studio-cep-note'
                          ? 'Sil'
                          : 'Çöp kutusuna taşı'}
                      </span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Inline RenkNot color picker strip */}
        {colorPickerOpen && (
          <div className="flex items-center justify-between gap-2 border-t border-black/8 px-3.5 py-2.5 dark:border-white/8">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Kart rengi
            </span>
            <div className="flex items-center gap-2">
              {NOTE_COLORS.map((c) => {
                const selected = c.id === colorTheme.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => {
                      onPickColor(c.id);
                      setColorPickerOpen(false);
                    }}
                    style={{backgroundColor: c.swatch}}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                      selected
                        ? 'border-slate-900 ring-2 ring-slate-900/25 dark:border-white'
                        : 'border-black/15'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-slate-900" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quiet single-line meta bar */}
        <div className="flex items-center justify-between gap-2 px-4 pb-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="truncate">
            {activeRunMeta.label}
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">{draft.chunks.length} mesaj</span>
            {isDirty && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-medium text-amber-800 dark:text-amber-300">
                  Kaydedilmedi
                </span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => setSettingsSheetOpen(true)}
            className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-800 hover:bg-black/5 lg:hidden dark:text-slate-200 dark:hover:bg-white/10"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Ayarlar</span>
          </button>
        </div>
      </div>

      {/* Scrollable Note / Chat Body */}
      <div className="studio-scroll flex-1 overflow-y-auto px-4 py-4">
        {error && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-200">
            {error}
          </div>
        )}

        {subTab === 'json' ? (
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ham Google AI Studio JSON dosyası
              </p>
              <button
                type="button"
                onClick={() => setSubTab('chat')}
                className="text-xs font-medium text-slate-800 underline underline-offset-2 dark:text-slate-200"
              >
                Sohbete dön
              </button>
            </div>
            <textarea
              value={draft.rawJsonText}
              onChange={(e) => onDraftChange({rawJsonText: e.target.value})}
              spellCheck={false}
              className="min-h-[420px] w-full rounded-2xl border border-slate-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-slate-400 focus:outline-none dark:border-[#282D37] dark:bg-[#14171D] dark:text-slate-200"
            />
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-3.5 pb-3">
            {/* Collapsible System Instruction */}
            {(systemOpen || draft.systemInstruction.trim().length > 0) && (
              <section className="rounded-2xl border border-slate-200/90 bg-white dark:border-[#262B35] dark:bg-[#171A21]">
                <button
                  type="button"
                  onClick={() => setSystemOpen((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2 text-left"
                >
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Sistem Talimatı
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span className="tabular-nums">
                      {draft.systemInstruction.length} kr
                    </span>
                    {systemOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>
                {systemOpen && (
                  <div className="border-t border-slate-100 p-3 dark:border-[#232833]">
                    <textarea
                      value={draft.systemInstruction}
                      onChange={(e) =>
                        onDraftChange({systemInstruction: e.target.value})
                      }
                      rows={3}
                      placeholder="Modele verilecek kural veya rolü yazın…"
                      className="w-full resize-y rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-[#111419] dark:text-[#F3F4F6]"
                    />
                  </div>
                )}
              </section>
            )}

            {/* Quick Template Variables */}
            {variables.length > 0 && (
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-[#262B35] dark:bg-[#171A21]">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Değişkenleri doldur
                </h3>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  {variables.map((v) => (
                    <div key={v}>
                      <label className="block font-mono text-xs text-slate-500 dark:text-slate-400">
                        {`{{${v}}}`}
                      </label>
                      <input
                        type="text"
                        value={variableValues[v] ?? ''}
                        onChange={(e) =>
                          setVariableValues((prev) => ({
                            ...prev,
                            [v]: e.target.value,
                          }))
                        }
                        placeholder="Değer…"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none dark:border-[#2C323E] dark:bg-[#111419] dark:text-[#F3F4F6]"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Clean Conversation Cards */}
            <section className="space-y-3">
              {draft.chunks.length === 0 && !isStreaming ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-5 py-10 text-center text-sm text-slate-500 dark:border-[#2C323E] dark:bg-[#15181F] dark:text-slate-400">
                  Aşağıya bir şeyler yazıp gönderin. Ücretsiz kotanızla anında
                  yanıt verir; kota dolarsa durup yenilenmesini bekler.
                </div>
              ) : (
                draft.chunks.map((chunk: AIStudioChunk) => {
                  const isEditing = editingChunkId === chunk.id;
                  const thoughtOpen = Boolean(expandedThoughts[chunk.id]);
                  const rendered = renderTemplate(chunk.text, variableValues);

                  if (chunk.isThought) {
                    return (
                      <div
                        key={chunk.id}
                        className="rounded-2xl border border-slate-200/80 bg-slate-100/70 dark:border-[#242933] dark:bg-[#14171D]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedThoughts((prev) => ({
                              ...prev,
                              [chunk.id]: !prev[chunk.id],
                            }))
                          }
                          className="flex min-h-[42px] w-full items-center justify-between px-4 py-2 text-xs font-medium text-slate-500 dark:text-slate-400"
                        >
                          <span>Düşünme özeti</span>
                          {thoughtOpen ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                        {thoughtOpen && (
                          <div className="border-t border-slate-200/70 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-[#242933] dark:text-slate-300">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {rendered}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                    );
                  }

                  const isUser = chunk.role === 'user';
                  return (
                    <article
                      key={chunk.id}
                      className={`rounded-2xl border p-4 ${
                        isUser
                          ? `${colorTheme.cardClass} ml-4 sm:ml-10`
                          : 'mr-1 border-slate-200/90 bg-white sm:mr-6 dark:border-[#262B35] dark:bg-[#171A21]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {isUser ? 'Siz' : 'Gemini'}
                          {chunk.hasMedia && chunk.mediaLabel && (
                            <span className="ml-2 inline-flex items-center gap-1 font-normal text-slate-500">
                              <Paperclip className="h-3 w-3" />
                              {chunk.mediaLabel}
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              copyText(rendered, chunk.id, 'Kopyalandı.')
                            }
                            aria-label="Mesajı kopyala"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-black/5 dark:text-slate-400 dark:hover:bg-white/10"
                          >
                            {copiedId === chunk.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingChunkId(isEditing ? null : chunk.id)
                            }
                            className="min-h-[32px] rounded-lg px-2 text-xs font-medium text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
                          >
                            {isEditing ? 'Bitti' : 'Düzenle'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeChunk(chunk.id)}
                            aria-label="Mesajı sil"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/35 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <textarea
                          value={chunk.text}
                          onChange={(e) =>
                            updateChunkText(chunk.id, e.target.value)
                          }
                          rows={Math.max(4, chunk.text.split('\n').length + 1)}
                          className="mt-2.5 w-full resize-y rounded-xl border border-slate-300/70 bg-white/90 p-3 text-sm leading-relaxed text-slate-900 focus:outline-none dark:border-[#343C4A] dark:bg-[#101318] dark:text-[#F3F4F6]"
                        />
                      ) : (
                        <div className="prose prose-sm mt-2 max-w-none break-words text-[15px] leading-relaxed text-slate-900 dark:prose-invert dark:text-slate-100 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-900 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-slate-100">
                          {rendered.trim() ? (
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {rendered}
                            </ReactMarkdown>
                          ) : (
                            <p className="text-slate-400">Henüz mesaj yok</p>
                          )}
                        </div>
                      )}

                      {chunk.sources && chunk.sources.length > 0 && (
                        <div className="mt-3 border-t border-black/8 pt-2.5 dark:border-white/10">
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Kaynaklar
                          </p>
                          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                            {chunk.sources
                              .filter((src) => {
                                try {
                                  const u = new URL(src.url);
                                  return u.protocol === 'https:' || u.protocol === 'http:';
                                } catch {
                                  return false;
                                }
                              })
                              .map((src, i) => (
                                <li key={`${src.url}_${i}`}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenInAppUrl(src.url, src.title || 'Kaynak')
                                    }
                                    className="inline-flex items-center gap-1 text-left text-blue-700 underline-offset-2 hover:underline dark:text-sky-300"
                                  >
                                    <span className="max-w-[190px] truncate">
                                      {src.title || src.url}
                                    </span>
                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                  </button>
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  );
                })
              )}

              {/* Live Streaming Turn */}
              {isStreaming && (
                <article className="mr-1 rounded-2xl border border-slate-300 bg-white p-4 sm:mr-6 dark:border-[#323A49] dark:bg-[#171B23]">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Gemini yazıyor…
                  </span>
                  {streamingThought && (
                    <div className="mt-2 rounded-xl bg-slate-100 p-2.5 text-xs leading-relaxed text-slate-600 dark:bg-[#1D222C] dark:text-slate-300">
                      {streamingThought}
                    </div>
                  )}
                  <div className="prose prose-sm mt-2 max-w-none break-words text-[15px] leading-relaxed text-slate-900 dark:prose-invert dark:text-slate-100 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-900 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-slate-100">
                    {streamingText ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {streamingText}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-slate-400">Düşünüyor…</p>
                    )}
                  </div>
                </article>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Simple Thumb-Friendly Composer Footer */}
      {subTab === 'chat' && (
        <div className="shrink-0 border-t border-slate-200/80 bg-[#FAF9F5] px-3 py-2.5 dark:border-[#222732] dark:bg-[#111317]">
          <div className="mx-auto max-w-3xl space-y-2">
            {(cooldownSeconds > 0 || runError) && (
              <div
                className={`flex items-start justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  cooldownSeconds > 0 || runError?.code === 'RATE_LIMIT'
                    ? 'border-[#E5C953] bg-[#FFF6C2] text-amber-950 dark:border-amber-500/40 dark:bg-[#2B2614] dark:text-amber-200'
                    : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      {cooldownSeconds > 0
                        ? `Limit doldu — ${cooldownSeconds} sn bekleniyor`
                        : runError?.message}
                    </p>
                    {cooldownSeconds > 0 && (
                      <p className="mt-0.5 opacity-80">
                        Süre dolunca kaldığınız yerden devam edebilirsiniz.
                      </p>
                    )}
                  </div>
                </div>
                {cooldownSeconds === 0 && (
                  <button
                    type="button"
                    aria-label="Kapat"
                    onClick={onClearRunError}
                    className="shrink-0 p-1 opacity-70 hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#2C323E] dark:bg-[#1A1E26] dark:text-slate-200"
                  >
                    <Paperclip className="h-3 w-3 shrink-0" />
                    <span className="max-w-[140px] truncate">{att.name}</span>
                    <button
                      type="button"
                      aria-label="Eki kaldır"
                      onClick={() =>
                        setAttachments((prev) =>
                          prev.filter((a) => a.id !== att.id),
                        )
                      }
                      className="text-slate-400 hover:text-red-500"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf,text/*"
                onChange={handlePickFiles}
                className="hidden"
              />
              <button
                type="button"
                disabled={isStreaming || cooldownSeconds > 0}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Dosya ekle"
                className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-[#2A303C] dark:bg-[#171A21] dark:text-slate-300"
              >
                <Paperclip className="h-4.5 w-4.5" />
              </button>

              <textarea
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !isStreaming) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={1}
                disabled={cooldownSeconds > 0}
                placeholder={
                  cooldownSeconds > 0
                    ? `Bekleniyor (${cooldownSeconds} sn)…`
                    : canRerunExisting
                      ? 'Çalıştırmak için gönderin veya yazın…'
                      : 'Mesajınızı yazın…'
                }
                className="max-h-32 min-h-[46px] flex-1 resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none disabled:opacity-60 dark:border-[#2A303C] dark:bg-[#171A21] dark:text-[#F3F4F6] dark:focus:border-[#4B5568]"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStream}
                  aria-label="Durdur"
                  className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-red-600 text-white hover:bg-red-700"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={
                    cooldownSeconds > 0 ||
                    (!composerText.trim() &&
                      attachments.length === 0 &&
                      !canRerunExisting)
                  }
                  aria-label="Gönder"
                  className="flex h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#EAB308] px-3 text-slate-950 transition-colors hover:bg-[#D9A307] disabled:opacity-40 dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
                >
                  {cooldownSeconds > 0 ? (
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {cooldownSeconds}s
                    </span>
                  ) : (
                    <ArrowUp className="h-5 w-5 stroke-[2.5]" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet for Run Settings */}
      {settingsSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsSheetOpen(false);
          }}
        >
          <div className="max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white px-5 pt-3 pb-7 dark:border-[#2C323E] dark:bg-[#161920]">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Model ve Ayarlar
              </h3>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setSettingsSheetOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#232934]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <RunSettingsPanel
              file={file}
              draft={draft}
              onChange={onDraftChange}
              onOpenInAppUrl={onOpenInAppUrl}
            />
          </div>
        </div>
      )}
    </div>
  );
};
