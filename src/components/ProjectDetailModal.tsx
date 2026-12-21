import React from 'react';
import {
  ExternalLink,
  GitBranch,
  Globe,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  AI_STUDIO_APPS_URL,
  StudioProjectRecord,
  isSafeHttpUrl,
} from '../lib/projectsStore';
import {formatRelativeDate} from '../lib/templateUtils';

export interface UnifiedProjectView {
  key: string;
  name: string;
  description: string;
  kindLabel: string;
  updatedAt: string;
  aiStudioUrl?: string;
  liveUrl?: string;
  githubUrl?: string;
  starred?: boolean;
  customRecord?: StudioProjectRecord;
  driveAppletId?: string;
}

interface ProjectDetailModalProps {
  project: UnifiedProjectView | null;
  onClose: () => void;
  onEditCustom: (record: StudioProjectRecord) => void;
  onDeleteCustom: (record: StudioProjectRecord) => void;
  onToggleStarCustom: (record: StudioProjectRecord) => void;
  onToggleStarApplet?: (appletId: string) => void;
  onOpenInAppUrl: (url: string, title: string) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onClose,
  onEditCustom,
  onDeleteCustom,
  onToggleStarCustom,
  onToggleStarApplet,
  onOpenInAppUrl,
}) => {
  if (!project) return null;

  const safeAiUrl = isSafeHttpUrl(project.aiStudioUrl)
    ? project.aiStudioUrl!
    : AI_STUDIO_APPS_URL;
  const safeLiveUrl = isSafeHttpUrl(project.liveUrl) ? project.liveUrl! : undefined;
  const safeGithubUrl = isSafeHttpUrl(project.githubUrl || project.customRecord?.githubUrl)
    ? (project.githubUrl || project.customRecord?.githubUrl)!
    : undefined;
  const isStarred = project.customRecord
    ? project.customRecord.starred
    : Boolean(project.starred);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="studio-scroll max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl dark:border-[#2A303C] dark:bg-[#15181E]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-indigo-600 dark:text-sky-400">
              {project.kindLabel}
            </p>
            <h2
              id="project-detail-title"
              className="mt-1 break-words font-display text-xl font-bold text-slate-900 dark:text-white"
            >
              {project.name}
            </h2>
            {project.updatedAt && (
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                Güncelleme: {formatRelativeDate(project.updatedAt)}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1F2530]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {project.description && (
          <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {project.description}
          </p>
        )}

        {/* Primary in-app actions */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInAppUrl(safeAiUrl, project.name);
            }}
            className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <span className="flex items-center gap-2.5">
              <ExternalLink className="h-4.5 w-4.5 shrink-0" />
              <span>AI Studio’da Aç / GitHub’a Gönder</span>
            </span>
          </button>

          {safeLiveUrl && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInAppUrl(safeLiveUrl, project.name);
              }}
              className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-100 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-white dark:hover:bg-[#232935]"
            >
              <span className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 shrink-0 text-sky-500" />
                <span>Canlı Uygulamayı İçeride Aç</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          )}

          {safeGithubUrl && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInAppUrl(safeGithubUrl, `${project.name} — GitHub`);
              }}
              className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-100 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-white dark:hover:bg-[#232935]"
            >
              <span className="flex items-center gap-2.5">
                <GitBranch className="h-4 w-4 shrink-0 text-emerald-500" />
                <span>GitHub Deposunu Aç</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          )}
        </div>

        {/* Management actions */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-4 dark:border-[#242A35]">
          {project.customRecord ? (
            <>
              <button
                type="button"
                onClick={() => onToggleStarCustom(project.customRecord!)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-slate-200"
              >
                <Star
                  className={`h-4 w-4 ${isStarred ? 'text-amber-500' : ''}`}
                  fill={isStarred ? 'currentColor' : 'none'}
                />
                <span>{isStarred ? 'Yıldızlı' : 'Yıldızla'}</span>
              </button>
              <button
                type="button"
                onClick={() => onEditCustom(project.customRecord!)}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Düzenle</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteCustom(project.customRecord!)}
                aria-label="Uygulamayı kaldır"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-[#1B2029] dark:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : (
            project.driveAppletId &&
            onToggleStarApplet && (
              <button
                type="button"
                onClick={() => onToggleStarApplet(project.driveAppletId!)}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-slate-200"
              >
                <Star
                  className={`h-4 w-4 ${isStarred ? 'text-amber-500' : ''}`}
                  fill={isStarred ? 'currentColor' : 'none'}
                />
                <span>{isStarred ? 'Yıldızlı' : 'Yıldızla'}</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
