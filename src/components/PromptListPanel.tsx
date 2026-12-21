import React from 'react';
import {
  Cloud,
  ExternalLink,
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
import {formatRelativeDate} from '../lib/templateUtils';
import {AI_STUDIO_APPS_URL, StudioProjectRecord} from '../lib/projectsStore';
import {ParsedAIStudioApplet, isAppletAccessHistoryFile} from '../lib/appletHistory';
import {UnifiedProjectView} from './ProjectDetailModal';
import {AuthErrorNotice} from './AuthErrorNotice';

interface PromptListPanelProps {
  isSignedIn: boolean;
  isSigningIn: boolean;
  userEmail: string | null;
  hasDriveToken: boolean;
  customProjects: StudioProjectRecord[];
  driveApplets: ParsedAIStudioApplet[];
  driveFiles: DriveFileItem[];
  starredAppletIds: string[];
  starredOnly: boolean;
  searchQuery: string;
  viewMode: 'grid' | 'list';
  colorMap: Record<string, NoteColorId>;
  isLoading: boolean;
  error: string | null;
  authError: string | null;
  authErrorCode: string | null;
  onSearchChange: (q: string) => void;
  onToggleViewMode: () => void;
  onToggleStarredOnly: () => void;
  onOpenProject: (project: UnifiedProjectView) => void;
  onOpenDriveFile: (file: DriveFileItem) => void;
  onToggleProjectStar: (record: StudioProjectRecord) => void;
  onToggleAppletStar: (appletId: string) => void;
  onToggleFileStar: (file: DriveFileItem) => void;
  onRefresh: () => void;
  onConnectGoogle: () => void;
  onCopyDomain: (domain: string) => void;
  onClearAuthError: () => void;
  onCreateNewProject: () => void;
  onOpenInAppUrl: (url: string, title: string) => void;
}

function isDriveApplet(file: DriveFileItem): boolean {
  if (isAppletAccessHistoryFile(file)) return false;
  const mt = (file.mimeType || '').toLowerCase();
  const nm = (file.name || '').toLowerCase();
  return mt.includes('applet') || nm.endsWith('.applet');
}

export const PromptListPanel: React.FC<PromptListPanelProps> = ({
  isSignedIn,
  isSigningIn,
  userEmail,
  hasDriveToken,
  customProjects,
  driveApplets,
  driveFiles,
  starredAppletIds,
  starredOnly,
  searchQuery,
  viewMode,
  colorMap,
  isLoading,
  error,
  authError,
  authErrorCode,
  onSearchChange,
  onToggleViewMode,
  onToggleStarredOnly,
  onOpenProject,
  onOpenDriveFile,
  onToggleProjectStar,
  onToggleAppletStar,
  onToggleFileStar,
  onRefresh,
  onConnectGoogle,
  onCopyDomain,
  onClearAuthError,
  onCreateNewProject,
  onOpenInAppUrl,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const starredSet = new Set(starredAppletIds);

  // Merge user-saved Firestore projects AND real Google AI Studio apps from Drive's applet_access_history.json
  const visibleApps: UnifiedProjectView[] = isSignedIn
    ? (() => {
        const items: UnifiedProjectView[] = [];
        const seenNames = new Set<string>();
        const seenIds = new Set<string>();

        // 1) Real Google AI Studio My apps parsed from Drive's applet_access_history.json
        for (const a of driveApplets) {
          const idKey = a.id.toLowerCase();
          const nameKey = a.name.trim().toLowerCase();
          if (seenIds.has(idKey)) continue;
          seenIds.add(idKey);
          seenNames.add(nameKey);
          items.push({
            key: `applet_${a.id}`,
            name: a.name,
            description: a.description,
            kindLabel: 'Google AI Studio',
            updatedAt: a.lastAccessTime,
            aiStudioUrl: a.aiStudioUrl,
            liveUrl: a.liveUrl,
            starred: starredSet.has(a.id),
            driveAppletId: a.id,
          });
        }

        // 2) User-created/saved apps synced across Studio Cep Mobile & PC Web via Firestore
        for (const p of customProjects) {
          const nameKey = p.name.trim().toLowerCase();
          if (seenNames.has(nameKey)) continue;
          seenNames.add(nameKey);
          items.push({
            key: `app_${p.id}`,
            name: p.name,
            description: p.description,
            kindLabel: p.kind === 'prompt' ? 'AI Studio Prompt' : 'Studio Cep (Bulut)',
            updatedAt: new Date(p.updatedAtMs).toISOString(),
            aiStudioUrl: p.aiStudioUrl,
            liveUrl: p.liveUrl,
            starred: p.starred,
            customRecord: p,
          });
        }

        return items
          .filter((item) => {
            if (starredOnly && !item.starred) return false;
            if (normalizedQuery) {
              const hay = `${item.name} ${item.description} ${item.kindLabel}`.toLowerCase();
              if (!hay.includes(normalizedQuery)) return false;
            }
            return true;
          })
          .sort(
            (a, b) =>
              new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
          );
      })()
    : [];

  // Real Google Drive .applet project files (excluding applet_access_history.json)
  const visibleDriveApplets = isSignedIn
    ? driveFiles
        .filter((f) => isDriveApplet(f))
        .filter((f) => {
          if (starredOnly && !f.starred) return false;
          if (normalizedQuery) {
            const inName = f.name.toLowerCase().includes(normalizedQuery);
            const inDesc = Boolean(
              f.description && f.description.toLowerCase().includes(normalizedQuery),
            );
            if (!inName && !inDesc) return false;
          }
          return true;
        })
    : [];

  const totalCount = visibleApps.length + visibleDriveApplets.length;

  return (
    <div className="studio-scroll relative h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 pt-4 pb-24">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
              Uygulamalarım
            </h1>
            <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {isSignedIn ? (
                <>
                  <span>{userEmail || 'Google Hesabı'}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{totalCount} uygulama</span>
                </>
              ) : (
                <span>Projelerinizi görmek için Google hesabınızı bağlayın</span>
              )}
            </p>
          </div>

          {isSignedIn && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleViewMode}
                title={viewMode === 'grid' ? 'Liste görünümü' : 'Izgara görünümü'}
                aria-label={viewMode === 'grid' ? 'Liste görünümüne geç' : 'Izgara görünümüne geç'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-200"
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
                disabled={isLoading}
                aria-label="Listeyi yenile"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-200"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onCreateNewProject}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <Plus className="h-4 w-4" />
                <span>Ekle</span>
              </button>
            </div>
          )}
        </div>

        {/* Not signed in: clean Google Account Gate (zero hardcoded fake apps!) */}
        {!isSignedIn ? (
          <div className="mx-auto mt-10 max-w-md rounded-3xl border border-indigo-200/80 bg-white p-6 text-center shadow-xs dark:border-indigo-500/25 dark:bg-[#151923]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-sky-300">
              <Cloud className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              Google Hesabınızı Bağlayın
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Uygulamalarım ekranında yalnızca kendi Google hesabınıza bağlı
              Google AI Studio ve Google Drive projeleriniz listelenir.
            </p>
            <button
              type="button"
              onClick={onConnectGoogle}
              disabled={isSigningIn}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-black/15 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-white/15 dark:bg-[#1B202C] dark:text-white dark:hover:bg-[#232938]"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{isSigningIn ? 'Bağlanıyor…' : 'Google ile Giriş Yap'}</span>
            </button>
            {authError && (
              <AuthErrorNotice
                authError={authError}
                authErrorCode={authErrorCode}
                onCopyDomain={onCopyDomain}
                onClearAuthError={onClearAuthError}
                onOpenInAppUrl={onOpenInAppUrl}
              />
            )}
          </div>
        ) : (
          <>
            {/* Search & Star filter */}
            <div className="mt-4 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Projelerimde ara…"
                  aria-label="Projelerimde ara"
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
                onClick={onToggleStarredOnly}
                aria-pressed={starredOnly}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  starredOnly
                    ? 'border-indigo-400/70 bg-indigo-50 text-indigo-900 dark:border-indigo-400/40 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-300'
                }`}
              >
                <Star className="h-3.5 w-3.5" fill={starredOnly ? 'currentColor' : 'none'} />
                <span>Yıldızlı</span>
              </button>
            </div>

            {!hasDriveToken && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2.5 text-xs text-slate-700 dark:border-indigo-500/25 dark:bg-indigo-950/35 dark:text-slate-200">
                <span className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 shrink-0 text-indigo-600 dark:text-sky-400" />
                  <span>Drive’daki .applet projelerini çekmek için Drive erişimini yenileyin.</span>
                </span>
                <button
                  type="button"
                  onClick={onConnectGoogle}
                  className="min-h-[34px] rounded-lg bg-indigo-600 px-3 font-semibold text-white hover:bg-indigo-700"
                >
                  Drive’ı Bağla
                </button>
              </div>
            )}

            {error && (
              <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-200">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="mt-2 min-h-[34px] rounded-lg bg-red-600 px-3 font-semibold text-white"
                >
                  Tekrar Dene
                </button>
              </div>
            )}

            <div className="mt-4">
              {isLoading && totalCount === 0 ? (
                <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-3 sm:grid-cols-3' : 'space-y-2'}>
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#191E29]"
                    />
                  ))}
                </div>
              ) : totalCount === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300/90 bg-white/60 px-6 py-12 text-center dark:border-[#2A303B] dark:bg-[#141821]">
                  <Sparkles className="h-8 w-8 text-indigo-500" />
                  <h2 className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {searchQuery || starredOnly
                      ? 'Aramaya uyan proje bulunamadı.'
                      : 'Google hesabınızda henüz kayıtlı proje yok'}
                  </h2>
                  {!searchQuery && !starredOnly && (
                    <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Google AI Studio’nun Drive’a kaydettiği <span className="font-medium">My apps</span> listeniz
                      burada otomatik görünür. Mobilden eklediğiniz uygulamalar bulut üzerinden
                      Studio Cep web sürümüne de (PC) eşitlenir.
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenInAppUrl(AI_STUDIO_APPS_URL, 'Google AI Studio — Yeni Uygulama')
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>AI Studio’da Oluştur</span>
                    </button>
                    <button
                      type="button"
                      onClick={onCreateNewProject}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2C323E] dark:bg-[#1C2029] dark:text-slate-200"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Buraya Ekle</span>
                    </button>
                  </div>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {visibleApps.map((item) => {
                    const color = item.customRecord
                      ? resolveFileColor(
                          item.customRecord.id,
                          {[item.customRecord.id]: item.customRecord.colorId},
                        )
                      : resolveFileColor(item.key, colorMap);
                    const dateStr = formatRelativeDate(item.updatedAt);
                    return (
                      <article
                        key={item.key}
                        className={`group relative flex min-h-[136px] flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923] dark:hover:border-indigo-400/50 ${color.cardClass}`}
                      >
                        <div className={`h-1.5 w-full shrink-0 ${color.topBar}`} />
                        <button
                          type="button"
                          onClick={() => onOpenProject(item)}
                          className="flex flex-1 flex-col justify-between p-3.5 text-left"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-600 dark:text-sky-400">
                              <Sparkles className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                {item.customRecord
                                  ? item.customRecord.kind === 'prompt'
                                    ? 'Prompt'
                                    : 'Studio Cep'
                                  : 'AI Studio'}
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
                          <div className="mt-2.5 flex items-center justify-between gap-1 pr-7 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            <span className="truncate">{dateStr || ''}</span>
                            {item.liveUrl && (
                              <Globe className="h-3 w-3 text-sky-500" aria-label="Canlı URL var" />
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={item.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                          onClick={() => {
                            if (item.customRecord) {
                              onToggleProjectStar(item.customRecord);
                            } else if (item.driveAppletId) {
                              onToggleAppletStar(item.driveAppletId);
                            }
                          }}
                          className={`absolute right-1.5 bottom-1.5 flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 ${
                            item.starred ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" fill={item.starred ? 'currentColor' : 'none'} />
                        </button>
                      </article>
                    );
                  })}

                  {visibleDriveApplets.map((file) => {
                    const color = resolveFileColor(file.id, colorMap);
                    const dateStr = formatRelativeDate(file.modifiedTime);
                    return (
                      <article
                        key={`drive_${file.id}`}
                        className={`group relative flex min-h-[136px] flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923] dark:hover:border-indigo-400/50 ${color.cardClass}`}
                      >
                        <div className={`h-1.5 w-full shrink-0 ${color.topBar}`} />
                        <button
                          type="button"
                          onClick={() => onOpenDriveFile(file)}
                          className="flex flex-1 flex-col justify-between p-3.5 text-left"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <HardDrive className="h-3 w-3 shrink-0" />
                              <span className="truncate">Google Drive</span>
                            </div>
                            <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-slate-900 dark:text-white">
                              {file.name}
                            </h3>
                          </div>
                          <span className="mt-2.5 truncate pr-7 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {dateStr || ''}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={file.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                          onClick={() => onToggleFileStar(file)}
                          className={`absolute right-1.5 bottom-1.5 flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 ${
                            file.starred ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" fill={file.starred ? 'currentColor' : 'none'} />
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <ul className="space-y-2">
                  {visibleApps.map((item) => {
                    const dateStr = formatRelativeDate(item.updatedAt);
                    return (
                      <li
                        key={item.key}
                        className="flex items-stretch overflow-hidden rounded-2xl border border-slate-200/90 bg-white hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923]"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProject(item)}
                          className="flex min-h-[68px] min-w-0 flex-1 flex-col justify-center px-4 py-2.5 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {item.name}
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-indigo-600 dark:text-sky-400">
                              {item.customRecord
                                ? item.customRecord.kind === 'prompt'
                                  ? 'Prompt'
                                  : 'Studio Cep'
                                : 'AI Studio'}
                            </span>
                          </div>
                          {item.description && (
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {item.description}
                            </p>
                          )}
                          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{dateStr}</p>
                        </button>
                        <button
                          type="button"
                          aria-label={item.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                          onClick={() => {
                            if (item.customRecord) {
                              onToggleProjectStar(item.customRecord);
                            } else if (item.driveAppletId) {
                              onToggleAppletStar(item.driveAppletId);
                            }
                          }}
                          className={`flex min-w-[44px] shrink-0 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ${
                            item.starred ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star className="h-4 w-4" fill={item.starred ? 'currentColor' : 'none'} />
                        </button>
                      </li>
                    );
                  })}

                  {visibleDriveApplets.map((file) => {
                    const dateStr = formatRelativeDate(file.modifiedTime);
                    return (
                      <li
                        key={`drive_${file.id}`}
                        className="flex items-stretch overflow-hidden rounded-2xl border border-slate-200/90 bg-white hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923]"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDriveFile(file)}
                          className="flex min-h-[68px] min-w-0 flex-1 flex-col justify-center px-4 py-2.5 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {file.name}
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              Google Drive
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{dateStr}</p>
                        </button>
                        <button
                          type="button"
                          aria-label={file.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                          onClick={() => onToggleFileStar(file)}
                          className={`flex min-w-[44px] shrink-0 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ${
                            file.starred ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star className="h-4 w-4" fill={file.starred ? 'currentColor' : 'none'} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
