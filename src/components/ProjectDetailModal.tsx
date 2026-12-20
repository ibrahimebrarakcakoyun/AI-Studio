import React, {useEffect, useState} from 'react';
import {
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  Pencil,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  AI_STUDIO_APPS_URL,
  StudioProjectRecord,
} from '../lib/projectsStore';
import {
  GitHubRepoItem,
  RepoLatestRelease,
  fetchRepoLatestRelease,
  isSafeHttpUrl,
} from '../lib/githubProjects';
import {formatApkSize, formatReleaseDate} from '../lib/appUpdater';
import {formatRelativeDate} from '../lib/templateUtils';

export interface UnifiedProjectView {
  key: string;
  name: string;
  description: string;
  source: 'custom' | 'github';
  kindLabel: string;
  updatedAt: string;
  language?: string;
  aiStudioUrl?: string;
  githubUrl?: string;
  githubFullName?: string;
  liveUrl?: string;
  apkUrl?: string;
  starred?: boolean;
  customRecord?: StudioProjectRecord;
  repoRecord?: GitHubRepoItem;
}

interface ProjectDetailModalProps {
  project: UnifiedProjectView | null;
  onClose: () => void;
  onEditCustom: (record: StudioProjectRecord) => void;
  onDeleteCustom: (record: StudioProjectRecord) => void;
  onToggleStarCustom: (record: StudioProjectRecord) => void;
  onAttachLinksToRepo: (repo: GitHubRepoItem) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onClose,
  onEditCustom,
  onDeleteCustom,
  onToggleStarCustom,
  onAttachLinksToRepo,
}) => {
  const [release, setRelease] = useState<RepoLatestRelease | null>(null);
  const [loadingRelease, setLoadingRelease] = useState(false);

  const githubFullName = project?.githubFullName;

  useEffect(() => {
    setRelease(null);
    if (!project || !githubFullName) return;
    const ctrl = new AbortController();
    setLoadingRelease(true);
    void fetchRepoLatestRelease(githubFullName, ctrl.signal)
      .then((res) => {
        if (!ctrl.signal.aborted) setRelease(res);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setRelease(null);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoadingRelease(false);
      });
    return () => ctrl.abort();
  }, [project, githubFullName]);

  if (!project) return null;

  const safeAiUrl = isSafeHttpUrl(project.aiStudioUrl)
    ? project.aiStudioUrl
    : AI_STUDIO_APPS_URL;
  const safeGithubUrl = isSafeHttpUrl(project.githubUrl) ? project.githubUrl : undefined;
  const safeLiveUrl = isSafeHttpUrl(project.liveUrl) ? project.liveUrl : undefined;
  const safeApkUrl = isSafeHttpUrl(release?.apkDownloadUrl)
    ? release?.apkDownloadUrl
    : isSafeHttpUrl(project.apkUrl)
      ? project.apkUrl
      : isSafeHttpUrl(release?.releaseUrl)
        ? release?.releaseUrl
        : undefined;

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
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-sky-400">
              <span>{project.kindLabel}</span>
              {project.language && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {project.language}
                  </span>
                </>
              )}
            </div>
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

        {/* Primary direct launchers */}
        <div className="mt-5 space-y-2.5">
          <a
            href={safeAiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="h-4.5 w-4.5 shrink-0" />
              <span>
                {project.aiStudioUrl
                  ? 'Google AI Studio’da Aç'
                  : 'AI Studio Apps’i Aç'}
              </span>
            </span>
            <ExternalLink className="h-4 w-4 shrink-0 opacity-85" />
          </a>

          {safeApkUrl && (
            <a
              href={safeApkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950/65"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Download className="h-4.5 w-4.5 shrink-0" />
                <span className="truncate">
                  {release?.apkDownloadUrl
                    ? `APK İndir (${release.tagName}${release.apkSizeBytes ? ` · ${formatApkSize(release.apkSizeBytes)}` : ''})`
                    : 'Sürüm / APK Sayfası'}
                </span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 opacity-75" />
            </a>
          )}

          {loadingRelease && !safeApkUrl && (
            <p className="px-1 text-xs text-slate-400">
              Son APK sürümü kontrol ediliyor…
            </p>
          )}

          {!loadingRelease && release && !release.apkDownloadUrl && release.publishedAt && (
            <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
              Son sürüm: {release.tagName} ({formatReleaseDate(release.publishedAt)})
            </p>
          )}

          {safeLiveUrl && (
            <a
              href={safeLiveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-100 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-white dark:hover:bg-[#232935]"
            >
              <span className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 shrink-0 text-sky-500" />
                <span>Canlı Uygulamayı Aç</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
            </a>
          )}

          {safeGithubUrl && (
            <a
              href={safeGithubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-100 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-white dark:hover:bg-[#232935]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <GitBranch className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="truncate">
                  {project.githubFullName || 'GitHub Deposunu Aç'}
                </span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
            </a>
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
                  className={`h-4 w-4 ${project.customRecord.starred ? 'text-amber-500' : ''}`}
                  fill={project.customRecord.starred ? 'currentColor' : 'none'}
                />
                <span>{project.customRecord.starred ? 'Yıldızlı' : 'Yıldızla'}</span>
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
                aria-label="Projeyi sil"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-[#1B2029] dark:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : project.repoRecord ? (
            <button
              type="button"
              onClick={() => onAttachLinksToRepo(project.repoRecord!)}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-[#2C323E] dark:bg-[#1B2029] dark:text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>AI Studio / Canlı Link Ekle &amp; Sabitle</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
