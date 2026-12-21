import React from 'react';
import {ExternalLink} from 'lucide-react';
import {
  DriveFileItem,
  FREE_RUN_MODELS,
  FreeRunModelId,
  PromptDraftState,
  THINKING_LABELS,
  ThinkingLevel,
  coerceThinkingLevel,
} from '../types/studio';

interface RunSettingsPanelProps {
  file: DriveFileItem | null;
  draft: PromptDraftState;
  onChange: (patch: Partial<PromptDraftState>) => void;
  onOpenInAppUrl: (url: string, title: string) => void;
}

export const RunSettingsPanel: React.FC<RunSettingsPanelProps> = ({
  file,
  draft,
  onChange,
  onOpenInAppUrl,
}) => {
  const activeRunMeta =
    FREE_RUN_MODELS.find((m) => m.id === draft.runModel) ?? FREE_RUN_MODELS[0];

  const handleModelChange = (nextModel: FreeRunModelId) => {
    const nextThinking = coerceThinkingLevel(nextModel, draft.thinkingLevel);
    onChange({
      runModel: nextModel,
      model: nextModel,
      thinkingLevel: nextThinking,
    });
  };

  const aiStudioUrl = file
    ? `https://aistudio.google.com/prompts/${encodeURIComponent(file.id)}`
    : 'https://aistudio.google.com/prompts/new_chat';

  return (
    <div className="space-y-5">
      {/* Free-tier runnable model */}
      <div>
        <label
          htmlFor="run-model"
          className="block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          Çalıştırma Modeli (Ücretsiz Kota)
        </label>
        <select
          id="run-model"
          value={draft.runModel}
          onChange={(e) => handleModelChange(e.target.value as FreeRunModelId)}
          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2556E8] focus:outline-none dark:border-[#2A303C] dark:bg-[#15181E] dark:text-[#F1F3F5] dark:focus:border-[#4F7CFF]"
        >
          {FREE_RUN_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {activeRunMeta.description}
        </p>
      </div>

      {/* Thinking Level */}
      <div>
        <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          Düşünme Seviyesi
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 p-1 sm:grid-cols-4 lg:grid-cols-2 dark:bg-[#181C23]">
          {activeRunMeta.allowedThinking.map((level: ThinkingLevel) => {
            const active = draft.thinkingLevel === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => onChange({thinkingLevel: level})}
                className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#272D38] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {THINKING_LABELS[level]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Output format */}
      <div>
        <label
          htmlFor="run-mime"
          className="block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          Çıktı Biçimi
        </label>
        <select
          id="run-mime"
          value={draft.responseMimeType}
          onChange={(e) => onChange({responseMimeType: e.target.value})}
          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2556E8] focus:outline-none dark:border-[#2A303C] dark:bg-[#15181E] dark:text-[#F1F3F5] dark:focus:border-[#4F7CFF]"
        >
          <option value="text/plain">Düz Metin / Markdown</option>
          <option value="application/json">JSON</option>
        </select>
        {draft.responseMimeType === 'application/json' &&
          (draft.enableSearchAsATool || draft.enableBrowseAsATool) && (
            <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
              Arama veya URL aracı açıkken yanıt düz metin olarak döner.
            </p>
          )}
      </div>

      {/* Tools */}
      <div className="border-t border-slate-200 pt-4 dark:border-[#222732]">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
          Araçlar
        </p>
        <div className="mt-2.5 divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white dark:divide-[#222732] dark:border-[#252A34] dark:bg-[#15181E]">
          {[
            {
              key: 'enableSearchAsATool' as const,
              label: 'Google Arama (Güncel Web)',
              checked: draft.enableSearchAsATool,
            },
            {
              key: 'enableBrowseAsATool' as const,
              label: 'URL Bağlamı',
              checked: draft.enableBrowseAsATool,
            },
          ].map((tool) => (
            <label
              key={tool.key}
              className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-200"
            >
              <span>{tool.label}</span>
              <input
                type="checkbox"
                checked={tool.checked}
                onChange={(e) => onChange({[tool.key]: e.target.checked})}
                className="h-5 w-5 accent-[#EAB308] dark:accent-[#FACC15]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Quota info note */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs leading-relaxed text-slate-600 dark:border-[#222732] dark:bg-[#12151B] dark:text-slate-400">
        Ücretsiz kota limiti dolduğunda uygulama otomatik olarak durur ve geri
        sayımla limitin yenilenmesini bekler.
      </div>

      {/* In-app external viewer actions */}
      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-[#222732]">
        <button
          type="button"
          onClick={() =>
            onOpenInAppUrl(aiStudioUrl, file?.name || 'Google AI Studio')
          }
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          <span>AI Studio’yu İçeride Aç</span>
          <ExternalLink className="h-4 w-4" />
        </button>
        {file?.webViewLink && (
          <button
            type="button"
            onClick={() =>
              onOpenInAppUrl(file.webViewLink!, file.name || 'Google Drive')
            }
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#2A303C] dark:text-slate-200 dark:hover:bg-[#1B202A]"
          >
            <span>Google Drive’da Görüntüle</span>
            <ExternalLink className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};
