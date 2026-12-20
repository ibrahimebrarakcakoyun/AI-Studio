import React, {useEffect, useState} from 'react';
import {ExternalLink, Sparkles, X} from 'lucide-react';
import {
  AI_STUDIO_APPS_URL,
  ProjectKind,
  StudioProjectRecord,
} from '../lib/projectsStore';
import {NOTE_COLORS, NoteColorId} from '../lib/noteColors';

export interface ProjectFormValues {
  name: string;
  description: string;
  kind: ProjectKind;
  aiStudioUrl: string;
  githubUrl: string;
  githubFullName?: string;
  liveUrl: string;
  apkUrl: string;
  colorId: NoteColorId;
}

interface ProjectModalProps {
  open: boolean;
  editing: StudioProjectRecord | null;
  initialValues?: Partial<ProjectFormValues> | null;
  busy?: boolean;
  onClose: () => void;
  onSave: (values: ProjectFormValues, existingId?: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  editing,
  initialValues,
  busy = false,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<ProjectKind>('app');
  const [aiStudioUrl, setAiStudioUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [apkUrl, setApkUrl] = useState('');
  const [colorId, setColorId] = useState<NoteColorId>('sky');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setKind(editing.kind);
      setAiStudioUrl(editing.aiStudioUrl || '');
      setGithubUrl(editing.githubUrl || '');
      setLiveUrl(editing.liveUrl || '');
      setApkUrl(editing.apkUrl || '');
      setColorId(editing.colorId);
    } else if (initialValues) {
      setName(initialValues.name || '');
      setDescription(initialValues.description || '');
      setKind(initialValues.kind || 'app');
      setAiStudioUrl(initialValues.aiStudioUrl || '');
      setGithubUrl(initialValues.githubUrl || '');
      setLiveUrl(initialValues.liveUrl || '');
      setApkUrl(initialValues.apkUrl || '');
      setColorId(initialValues.colorId || 'sky');
    } else {
      setName('');
      setDescription('');
      setKind('app');
      setAiStudioUrl('');
      setGithubUrl('');
      setLiveUrl('');
      setApkUrl('');
      setColorId('sky');
    }
  }, [open, editing, initialValues]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedGithub = githubUrl.trim();
    const matchRepo = cleanedGithub.match(/github\.com\/([a-zA-Z0-9-]+\/[a-zA-Z0-9._-]+)/i);
    onSave(
      {
        name: name.trim() || 'Yeni Uygulama',
        description: description.trim(),
        kind,
        aiStudioUrl: aiStudioUrl.trim(),
        githubUrl: cleanedGithub,
        githubFullName: matchRepo
          ? matchRepo[1].replace(/\.git$/i, '')
          : initialValues?.githubFullName || editing?.githubFullName,
        liveUrl: liveUrl.trim(),
        apkUrl: apkUrl.trim(),
        colorId,
      },
      editing?.id,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="studio-scroll max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl dark:border-[#2A303C] dark:bg-[#15181E]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="project-modal-title"
            className="font-display text-base font-bold text-slate-900 dark:text-white"
          >
            {editing ? 'Projeyi Düzenle' : 'Proje Ekle'}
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

        {!editing && (
          <a
            href={AI_STUDIO_APPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-[48px] items-center justify-between gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-900 transition-colors hover:bg-indigo-100 dark:border-indigo-400/25 dark:bg-indigo-950/45 dark:text-indigo-100 dark:hover:bg-indigo-950/70"
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="h-4.5 w-4.5 shrink-0 text-indigo-600 dark:text-sky-300" />
              <span>AI Studio’da yeni uygulama başlat</span>
            </span>
            <ExternalLink className="h-4 w-4 shrink-0 opacity-75" />
          </a>
        )}

        <div className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="proj-name"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Proje adı
            </label>
            <input
              id="proj-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: RenkNot, Studio Cep"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A303C] dark:bg-[#0F1217] dark:text-white"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tür
            </span>
            <div className="mt-1 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0F1217]">
              {(
                [
                  {id: 'app', label: 'Uygulama'},
                  {id: 'repo', label: 'GitHub'},
                  {id: 'prompt', label: 'Prompt'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setKind(opt.id)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    kind === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#232A36] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-desc"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Kısa açıklama (isteğe bağlı)
            </label>
            <textarea
              id="proj-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Uygulamanın ne yaptığını kısaca yazın…"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A303C] dark:bg-[#0F1217] dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="proj-aistudio"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Google AI Studio bağlantısı
            </label>
            <input
              id="proj-aistudio"
              type="url"
              value={aiStudioUrl}
              onChange={(e) => setAiStudioUrl(e.target.value)}
              placeholder="https://aistudio.google.com/apps/..."
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A303C] dark:bg-[#0F1217] dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="proj-github"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              GitHub depo bağlantısı
            </label>
            <input
              id="proj-github"
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/kullanici/depo"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A303C] dark:bg-[#0F1217] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proj-live"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Canlı URL
              </label>
              <input
                id="proj-live"
                type="url"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A303C] dark:bg-[#0F1217] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="proj-apk"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                APK / Sürüm URL
              </label>
              <input
                id="proj-apk"
                type="url"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder="https://github.com/.../releases"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2A303C] dark:bg-[#0F1217] dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Vurgu rengi
            </span>
            <div className="flex items-center gap-2">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.label}
                  onClick={() => setColorId(c.id)}
                  style={{backgroundColor: c.swatch}}
                  className={`h-7 w-7 rounded-full border transition-transform ${
                    colorId === c.id
                      ? 'scale-110 border-slate-900 ring-2 ring-slate-900/20 dark:border-white dark:ring-white/30'
                      : 'border-black/15 hover:scale-105'
                  }`}
                />
              ))}
            </div>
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
            className="min-h-[44px] rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            {busy ? 'Kaydediliyor…' : editing ? 'Güncelle' : 'Kaydet'}
          </button>
        </div>
      </form>
    </div>
  );
};
