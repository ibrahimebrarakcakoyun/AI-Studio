import React from 'react';
import {
  ExternalLink,
  FolderPlus,
  GitBranch,
  Globe,
  HardDrive,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {DriveFileItem} from '../types/studio';
import {NoteColorId, resolveFileColor} from '../lib/noteColors';
import {formatByteSize, formatRelativeDate} from '../lib/templateUtils';
import {AI_STUDIO_APPS_URL, StudioProjectRecord} from '../lib/projectsStore';
import {GitHubRepoItem} from '../lib/githubProjects';
import {UnifiedProjectView} from './ProjectDetailModal';

export type ProjectsSourceTab = 'projects' | 'drive';

interface PromptListPanelProps {
  sourceTab: ProjectsSourceTab;
  customProjects: StudioProjectRecord[];
  githubRepos: GitHubRepoItem[];
  githubUsername: string;
  isLoadingRepos: boolean;
  reposError: string | null;
  files: DriveFileItem[];
  selectedFileId: string | null;
  folderName: string | null;
  hasFolder: boolean;
  hasDriveToken: boolean;
  allDriveMode: boolean;
  starredOnly: boolean;
  searchQuery: string;
  viewMode: 'grid' | 'list';
  colorMap: Record<string, NoteColorId>;
  isLoading: boolean;
  error: string | null;
  onChangeSourceTab: (tab: ProjectsSourceTab) => void;
  onSearchChange: (q: string) => void;
  onToggleViewMode: () => void;
  onToggleStarredOnly: () => void;
  onToggleAllDriveMode: () => void;
  onSelectFile: (file: DriveFileItem) => void;
  onOpenProject: (project: UnifiedProjectView) => void;
  onToggleProjectStar: (record: StudioProjectRecord) => void;
  onRefresh: () => void;
  onConnectDrive: () => void;
  onCreateNewProject: () => void;
  onStartQuickChat: () => void;
  onCreateFolder: () => void;
  onToggleFileStar: (file: DriveFileItem) => void;
}

function isDriveApplet(file: DriveFileItem): boolean {
  const mt = (file.mimeType || '').toLowerCase();
  const nm = (file.name || '').toLowerCase();
  return mt.includes('applet') || nm.endsWith('.applet');
}

export const PromptListPanel: React.FC<PromptListPanelProps> = ({
  sourceTab,
  customProjects,
  githubRepos,
  githubUsername,
  isLoadingRepos,
  reposError,
  files,
  selectedFileId,
  folderName,
  hasFolder,
  hasDriveToken,
  allDriveMode,
  starredOnly,
  searchQuery,
  viewMode,
  colorMap,
  isLoading,
  error,
  onChangeSourceTab,
  onSearchChange,
  onToggleViewMode,
  onToggleStarredOnly,
  onToggleAllDriveMode,
  onSelectFile,
  onOpenProject,
  onToggleProjectStar,
  onRefresh,
  onConnectDrive,
  onCreateNewProject,
  onStartQuickChat,
  onCreateFolder,
  onToggleFileStar,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Merge user-saved projects with live GitHub repos (deduplicate by fullName)
  const pinnedRepoNames = new Set(
    customProjects
      .map((p) => (p.githubFullName || '').toLowerCase())
      .filter(Boolean),
  );

  const customViews: UnifiedProjectView[] = customProjects.map((p) => ({
    key: `custom_${p.id}`,
    name: p.name,
    description: p.description,
    source: 'custom',
    kindLabel:
      p.kind === 'app'
        ? 'AI Studio Uygulaması'
        : p.kind === 'repo'
          ? 'GitHub Projesi'
          : 'Prompt Projesi',
    updatedAt: new Date(p.updatedAtMs).toISOString(),
    aiStudioUrl: p.aiStudioUrl,
    githubUrl: p.githubUrl,
    githubFullName: p.githubFullName,
    liveUrl: p.liveUrl,
    apkUrl: p.apkUrl,
    starred: p.starred,
    customRecord: p,
  }));

  const repoViews: UnifiedProjectView[] = githubRepos
    .filter((r) => !pinnedRepoNames.has(r.fullName.toLowerCase()))
    .map((r) => ({
      key: `gh_${r.id}`,
      name: r.name,
      description: r.description,
      source: 'github',
      kindLabel: 'GitHub Deposu',
      updatedAt: r.pushedAt || r.updatedAt,
      language: r.language || undefined,
      githubUrl: r.htmlUrl,
      githubFullName: r.fullName,
      liveUrl: r.homepage || undefined,
      starred: false,
      repoRecord: r,
    }));

  const unifiedProjects: UnifiedProjectView[] = [...customViews, ...repoViews].filter((item) => {
    if (starredOnly && !item.starred) return false;
    if (normalizedQuery) {
      const hay = `${item.name} ${item.description} ${item.githubFullName || ''} ${item.language || ''}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const visibleFiles = files.filter((f) => {
    if (starredOnly && !f.starred) return false;
    if (normalizedQuery) {
      const inName = f.name.toLowerCase().includes(normalizedQuery);
      const inDesc = Boolean(
        f.description && f.description.toLowerCase().includes(normalizedQuery),
      );
      if (!inName && !inDesc) return false;
    }
    return true;
  });

  const activeBusy = sourceTab === 'projects' ? isLoadingRepos : isLoading;

  return (
    <div className="relative flex h-full flex-col">
      {/* Search & Controls */}
      <div className="shrink-0 px-3.5 pt-3 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                sourceTab === 'projects' ? 'Proje veya repo ara…' : 'Drive dosyası ara…'
              }
              aria-label="Proje ara"
              className="min-h-[44px] w-full rounded-2xl border border-slate-200/90 bg-white pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-[#262C38] dark:bg-[#151821] dark:text-[#F3F4F6] dark:focus:border-indigo-400"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleViewMode}
            title={viewMode === 'grid' ? 'Liste görünümü' : 'Izgara görünümü'}
            aria-label={viewMode === 'grid' ? 'Liste görünümüne geç' : 'Izgara görünümüne geç'}
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-200 dark:hover:bg-[#1D2230]"
          >
            {viewMode === 'grid' ? (
              <List className="h-4 w-4" />
            ) : (
              <LayoutGrid className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={activeBusy}
            title="Yenile"
            aria-label="Listeyi yenile"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-200 dark:hover:bg-[#1D2230]"
          >
            <RefreshCw className={`h-4 w-4 ${activeBusy ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Source tabs + Star filter */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/65 p-0.5 dark:bg-[#1A1F2B]">
            <button
              type="button"
              onClick={() => onChangeSourceTab('projects')}
              className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                sourceTab === 'projects'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Projeler
            </button>
            <button
              type="button"
              onClick={() => onChangeSourceTab('drive')}
              className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                sourceTab === 'drive'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Drive
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleStarredOnly}
            aria-pressed={starredOnly}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              starredOnly
                ? 'border-indigo-400/70 bg-indigo-50 text-indigo-900 dark:border-indigo-400/40 dark:bg-indigo-950/60 dark:text-indigo-200'
                : 'border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-300'
            }`}
          >
            <Star
              className="h-3.5 w-3.5"
              fill={starredOnly ? 'currentColor' : 'none'}
            />
            <span>Yıldızlı</span>
          </button>
        </div>

        {/* Direct AI Studio Build Launcher Bar */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <a
            href={AI_STUDIO_APPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>AI Studio Apps</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
          </a>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 text-xs font-semibold text-slate-800 whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-[#2A3240] dark:bg-[#181C26] dark:text-slate-100 dark:hover:bg-[#212736]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Proje Ekle</span>
          </button>
        </div>

        <p className="mt-2 px-0.5 text-xs text-slate-500 dark:text-slate-400">
          {sourceTab === 'projects' ? (
            <>
              <span>@{githubUsername}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{unifiedProjects.length}</span>
              <span> proje</span>
            </>
          ) : (
            <>
              <span>{allDriveMode ? 'Tüm Drive' : folderName || 'Google AI Studio'}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{visibleFiles.length}</span>
              <span> dosya</span>
            </>
          )}
        </p>
      </div>

      {/* Main List Body */}
      <div className="studio-scroll flex-1 overflow-y-auto px-3.5 pt-1 pb-24">
        {sourceTab === 'projects' ? (
          <>
            {reposError && (
              <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                <p>{reposError}</p>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="mt-2 min-h-[34px] rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Tekrar Dene
                </button>
              </div>
            )}

            {isLoadingRepos && unifiedProjects.length === 0 ? (
              <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-2.5' : 'space-y-2.5'}>
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#191E29]"
                  />
                ))}
              </div>
            ) : unifiedProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/60 px-5 py-10 text-center dark:border-[#2A303B] dark:bg-[#141821]">
                <Sparkles className="h-7 w-7 text-indigo-500" />
                <p className="mt-2.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {searchQuery || starredOnly
                    ? 'Aramaya uyan proje bulunamadı.'
                    : 'Henüz proje listelenmedi'}
                </p>
                {!searchQuery && !starredOnly && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Google AI Studio’daki uygulamalarınızı açın veya GitHub deponuzu
                    yenileyin.
                  </p>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 xl:grid-cols-2">
                {unifiedProjects.map((item) => {
                  const color = resolveFileColor(
                    item.customRecord?.id || item.key,
                    item.customRecord
                      ? {[item.customRecord.id]: item.customRecord.colorId}
                      : colorMap,
                  );
                  const dateStr = formatRelativeDate(item.updatedAt);
                  return (
                    <article
                      key={item.key}
                      className={`group relative flex min-h-[128px] flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923] dark:hover:border-indigo-400/50 ${
                        item.source === 'custom' ? color.cardClass : 'border-slate-200/90'
                      }`}
                    >
                      <div
                        className={`h-1.5 w-full shrink-0 ${
                          item.source === 'custom' ? color.topBar : 'bg-indigo-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenProject(item)}
                        className="flex flex-1 flex-col justify-between p-3 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-600 dark:text-sky-400">
                            {item.source === 'github' ? (
                              <GitBranch className="h-3 w-3 shrink-0" />
                            ) : (
                              <Sparkles className="h-3 w-3 shrink-0" />
                            )}
                            <span className="truncate">
                              {item.language || (item.source === 'github' ? 'GitHub' : 'Uygulama')}
                            </span>
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-slate-900 dark:text-white">
                            {item.name}
                          </h3>
                          {item.description && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          <span className="truncate">{dateStr || ''}</span>
                          <div className="flex items-center gap-1">
                            {item.liveUrl && (
                              <Globe className="h-3 w-3 text-sky-500" aria-label="Canlı URL var" />
                            )}
                          </div>
                        </div>
                      </button>

                      {item.customRecord && (
                        <button
                          type="button"
                          aria-label={item.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                          onClick={() => onToggleProjectStar(item.customRecord!)}
                          className={`absolute right-1.5 bottom-1.5 flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 ${
                            item.starred ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            fill={item.starred ? 'currentColor' : 'none'}
                          />
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <ul className="space-y-2">
                {unifiedProjects.map((item) => {
                  const dateStr = formatRelativeDate(item.updatedAt);
                  return (
                    <li
                      key={item.key}
                      className="flex items-stretch overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-colors hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923] dark:hover:border-indigo-400/50"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProject(item)}
                        className="flex min-h-[68px] min-w-0 flex-1 flex-col justify-center px-3.5 py-2.5 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {item.name}
                          </span>
                          <span className="shrink-0 text-[11px] font-medium text-indigo-600 dark:text-sky-400">
                            {item.language || (item.source === 'github' ? 'GitHub' : 'App')}
                          </span>
                        </div>
                        {item.description && (
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.description}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                          {dateStr}
                        </p>
                      </button>
                      {item.customRecord && (
                        <button
                          type="button"
                          aria-label={item.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                          onClick={() => onToggleProjectStar(item.customRecord!)}
                          className={`flex min-w-[44px] shrink-0 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ${
                            item.starred ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star
                            className="h-4 w-4"
                            fill={item.starred ? 'currentColor' : 'none'}
                          />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          /* Drive Tab: Real Google AI Studio Drive files (.applet & .prompt) */
          <>
            <div className="mb-2.5 flex items-center gap-1 rounded-xl bg-slate-200/55 p-0.5 dark:bg-[#191E28]">
              <button
                type="button"
                onClick={() => {
                  if (allDriveMode) onToggleAllDriveMode();
                }}
                className={`min-h-[30px] flex-1 rounded-lg text-xs font-medium transition-colors ${
                  !allDriveMode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Google AI Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!allDriveMode) onToggleAllDriveMode();
                }}
                className={`min-h-[30px] flex-1 rounded-lg text-xs font-medium transition-colors ${
                  allDriveMode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Tüm Drive
              </button>
            </div>

            {!hasDriveToken && (
              <div className="mb-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-center dark:border-indigo-500/25 dark:bg-indigo-950/35">
                <HardDrive className="mx-auto h-6 w-6 text-indigo-600 dark:text-sky-400" />
                <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  Drive’daki AI Studio dosyalarını çek
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Google Drive hesabınızı bağlayıp AI Studio klasöründeki tüm
                  uygulama ve prompt dosyalarına doğrudan ulaşın.
                </p>
                <button
                  type="button"
                  onClick={onConnectDrive}
                  className="mt-3 min-h-[42px] w-full rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  Google Drive’a Bağlan
                </button>
              </div>
            )}

            {error && (
              <div className="mb-3 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-200">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="mt-2.5 min-h-[36px] rounded-xl bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                >
                  Tekrar Dene
                </button>
              </div>
            )}

            {isLoading && files.length === 0 ? (
              <div className="space-y-2.5">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#191E29]"
                  />
                ))}
              </div>
            ) : hasDriveToken && !hasFolder && !allDriveMode && files.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-10 text-center dark:border-[#2C323E] dark:bg-[#151923]">
                <FolderPlus className="h-8 w-8 text-slate-400" />
                <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Google AI Studio klasörü bulunamadı
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Klasörü oluşturabilir veya Tüm Drive’ı tarayabilirsiniz.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onCreateFolder}
                    className="min-h-[40px] rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white"
                  >
                    Klasör Oluştur
                  </button>
                  <button
                    type="button"
                    onClick={onToggleAllDriveMode}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 dark:border-[#2E3543] dark:bg-[#1C2029] dark:text-slate-200"
                  >
                    Tüm Drive’ı Tara
                  </button>
                </div>
              </div>
            ) : visibleFiles.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/60 px-5 py-8 text-center dark:border-[#2A303B] dark:bg-[#141821]">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {searchQuery || starredOnly
                    ? 'Aramaya uyan Drive dosyası yok.'
                    : 'Henüz kayıtlı AI Studio dosyası yok.'}
                </p>
                <button
                  type="button"
                  onClick={onStartQuickChat}
                  className="mt-3 min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2E3543] dark:bg-[#1C2029] dark:text-slate-200"
                >
                  Hızlı Gemini Sohbeti
                </button>
              </div>
            ) : (
              <ul className="space-y-2">
                {visibleFiles.map((file) => {
                  const isSelected = file.id === selectedFileId;
                  const applet = isDriveApplet(file);
                  const dateStr = formatRelativeDate(file.modifiedTime);
                  const sizeStr = formatByteSize(file.size);
                  return (
                    <li
                      key={file.id}
                      className={`flex items-stretch overflow-hidden rounded-2xl border bg-white transition-all dark:bg-[#151923] ${
                        isSelected
                          ? 'border-indigo-500 ring-1 ring-indigo-500/40'
                          : 'border-slate-200/90 dark:border-[#242A37]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectFile(file)}
                        className="flex min-h-[64px] min-w-0 flex-1 flex-col justify-center px-3.5 py-2.5 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {file.name}
                          </span>
                          <span className="shrink-0 text-[11px] font-medium text-indigo-600 dark:text-sky-400">
                            {applet ? 'Uygulama' : 'Prompt'}
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          <span>{dateStr || 'Tarihsiz'}</span>
                          {sizeStr && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{sizeStr}</span>
                            </>
                          )}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={file.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                        onClick={() => onToggleFileStar(file)}
                        className={`flex min-w-[44px] shrink-0 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ${
                          file.starred ? 'text-amber-500' : 'text-slate-400'
                        }`}
                      >
                        <Star
                          className="h-4 w-4"
                          fill={file.starred ? 'currentColor' : 'none'}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      {/* Floating + Action Button */}
      <button
        type="button"
        onClick={onCreateNewProject}
        aria-label="Yeni proje ekle"
        title="Yeni proje ekle"
        className="absolute right-4 bottom-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg transition-transform hover:scale-[1.03] hover:bg-indigo-700 active:scale-[0.97] dark:bg-indigo-500 dark:hover:bg-indigo-400"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>
    </div>
  );
};
