import React, {useState} from 'react';
import {X} from 'lucide-react';
import {COMMON_MODELS} from '../types/studio';

interface NewPromptModalProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    model: string;
    systemInstruction: string;
    initialPrompt: string;
  }) => void;
}

export const NewPromptModal: React.FC<NewPromptModalProps> = ({
  open,
  busy,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('');
  const [model, setModel] = useState(COMMON_MODELS[0].id);
  const [systemInstruction, setSystemInstruction] = useState('');
  const [initialPrompt, setInitialPrompt] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      title: title.trim() || 'Yeni Prompt',
      model,
      systemInstruction,
      initialPrompt,
    });
    setTitle('');
    setSystemInstruction('');
    setInitialPrompt('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-prompt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2A303C] dark:bg-[#15181E]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="new-prompt-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-[#F1F3F5]"
          >
            Yeni Prompt Oluştur
          </h2>
          <button
            type="button"
            aria-label="Kapat"
            disabled={busy}
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1F2530]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="new-p-title"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Başlık
            </label>
            <input
              id="new-p-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Müşteri yanıt taslağı"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#2556E8] focus:outline-none dark:border-[#2A303C] dark:bg-[#101318] dark:text-[#F1F3F5]"
            />
          </div>

          <div>
            <label
              htmlFor="new-p-model"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Model
            </label>
            <select
              id="new-p-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#2556E8] focus:outline-none dark:border-[#2A303C] dark:bg-[#101318] dark:text-[#F1F3F5]"
            >
              {COMMON_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="new-p-sys"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Sistem Talimatı (isteğe bağlı)
            </label>
            <textarea
              id="new-p-sys"
              value={systemInstruction}
              onChange={(e) => setSystemInstruction(e.target.value)}
              rows={2}
              placeholder="Modelin rolü ve kuralları…"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-[#2556E8] focus:outline-none dark:border-[#2A303C] dark:bg-[#101318] dark:text-[#F1F3F5]"
            />
          </div>

          <div>
            <label
              htmlFor="new-p-text"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              İlk Prompt
            </label>
            <textarea
              id="new-p-text"
              value={initialPrompt}
              onChange={(e) => setInitialPrompt(e.target.value)}
              rows={3}
              placeholder="{{degisken}} şeklinde değişken kullanabilirsiniz…"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-[#2556E8] focus:outline-none dark:border-[#2A303C] dark:bg-[#101318] dark:text-[#F1F3F5]"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A303C] dark:text-slate-200 dark:hover:bg-[#1E232D]"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] rounded-xl bg-[#EAB308] px-4 text-sm font-semibold text-slate-950 hover:bg-[#D9A307] disabled:opacity-60 dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
          >
            {busy ? 'Oluşturuluyor…' : 'Drive’da Oluştur'}
          </button>
        </div>
      </form>
    </div>
  );
};
