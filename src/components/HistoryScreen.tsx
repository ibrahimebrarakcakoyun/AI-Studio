import React, {useState} from 'react';
import {
  ChevronRight,
  Cloud,
  FileJson,
  FolderPlus,
  HardDrive,
  History,
  Image as ImageIcon,
  MessageSquare,
  Music,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Video,
  X,
} from 'lucide-react';
import {DriveFileItem} from '../types/studio';
import {formatByteSize, formatRelativeDate} from '../lib/templateUtils';
import {isAppletAccessHistoryFile} from '../lib/appletHistory';
import {AuthErrorNotice} from './AuthErrorNotice';

type HistoryScopeTab = 'chats' | 'studio_drive' | 'all_drive';

interface HistoryScreenProps {
  files: DriveFileItem[];
  localChats: DriveFileItem[];
  projectNames: string[];
  isSignedIn: boolean;
  hasDriveToken: boolean;
  hasFolder: boolean;
  folderName: string | null;
  allDriveMode: boolean;
  starredOnly: boolean;
  searchQuery: string;
  isLoading: boolean;
  error: string | null;
  authError: string | null;
  authErrorCode: string | null;
  onSearchChange: (q: string) => void;
  onToggleStarredOnly: () => void;
  onSetAllDriveMode: (next: boolean) => void;
  onRefresh: () => void;
  onConnectGoogle: () => void;
  onCopyDomain: (domain: string) => void;
  onClearAuthError: () => void;
  onOpenInAppUrl: (url: string, title: string) => void;
  onCreateFolder: () => void;
  onSelectChat: (file: DriveFileItem) => void;
  onToggleFileStar: (file: DriveFileItem) => void;
  onStartNewChat: () => void;
  onStartProjectChat: (projectName: string) => void;
}

type FileKind = 'chat' | 'prompt' | 'applet' | 'image' | 'video' | 'audio' | 'backup' | 'other';

function classifyFile(file: DriveFileItem): FileKind {
  const mt = (file.mimeType || '').toLowerCase();
  const nm = (file.name || '').toLowerCase();
  if (mt === 'application/x-studio-cep-note') return 'chat';
  if (mt.includes('applet') || nm.endsWith('.applet')) return 'applet';
  if (mt.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(nm)) return 'image';
  if (mt.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(nm)) return 'video';
  if (mt.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/i.test(nm)) return 'audio';
  if (
    mt === 'application/vnd.google-makersuite.prompt' ||
    nm.endsWith('.prompt')
  ) {
    return 'prompt';
  }
  if (
    nm.includes('yedek') ||
    nm.includes('backup') ||
    (nm.endsWith('.json') && !nm.includes('prompt'))
  ) {
    return 'backup';
  }
  return 'other';
}

function getKindMeta(kind: FileKind): {
  label: string;
  badgeClass: string;
  Icon: React.ComponentType<{className?: string}>;
} {
  switch (kind) {
    case 'chat':
      return {
        label: 'Sohbet',
        badgeClass: 'text-indigo-600 dark:text-sky-400',
        Icon: MessageSquare,
      };
    case 'prompt':
      return {
        label: 'Prompt',
        badgeClass: 'text-emerald-600 dark:text-emerald-400',
        Icon: Sparkles,
      };
    case 'applet':
      return {
        label: 'Uygulama',
        badgeClass: 'text-indigo-600 dark:text-indigo-300',
        Icon: Sparkles,
      };
    case 'image':
      return {
        label: 'Görsel',
        badgeClass: 'text-sky-600 dark:text-sky-300',
        Icon: ImageIcon,
      };
    case 'video':
      return {
        label: 'Video',
        badgeClass: 'text-violet-600 dark:text-violet-300',
        Icon: Video,
      };
    case 'audio':
      return {
        label: 'Ses',
        badgeClass: 'text-amber-600 dark:text-amber-300',
        Icon: Music,
      };
    case 'backup':
      return {
        label: 'JSON / Yedek',
        badgeClass: 'text-slate-500 dark:text-slate-400',
        Icon: FileJson,
      };
    default:
      return {
        label: 'Dosya',
        badgeClass: 'text-slate-500 dark:text-slate-400',
        Icon: FileJson,
      };
  }
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  files,
  localChats,
  projectNames,
  isSignedIn,
  hasDriveToken,
  hasFolder,
  folderName,
  allDriveMode,
  starredOnly,
  searchQuery,
  isLoading,
  error,
  authError,
  authErrorCode,
  onSearchChange,
  onToggleStarredOnly,
  onSetAllDriveMode,
  onRefresh,
  onConnectGoogle,
  onCopyDomain,
  onClearAuthError,
  onOpenInAppUrl,
  onCreateFolder,
  onSelectChat,
  onToggleFileStar,
  onStartNewChat,
  onStartProjectChat,
}) => {
  const [scopeTab, setScopeTab] = useState<HistoryScopeTab>('chats');
  const [activeProject, setActiveProject] = useState<string>('__all__');
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const handleSelectScope = (next: HistoryScopeTab) => {
    setScopeTab(next);
    if (next === 'all_drive' && !allDriveMode) {
      onSetAllDriveMode(true);
    } else if (next === 'studio_drive' && allDriveMode) {
      onSetAllDriveMode(false);
    }
  };

  // Deduplicate source pool according to active scope
  const sourceItems: DriveFileItem[] = (() => {
    const byId = new Map<string, DriveFileItem>();

    if (scopeTab === 'chats') {
      for (const c of localChats) {
        byId.set(c.id, c);
      }
      for (const f of files) {
        if (isAppletAccessHistoryFile(f)) continue;
        const kind = classifyFile(f);
        if (kind === 'chat' || kind === 'prompt' || kind === 'other') {
          if (!byId.has(f.id)) byId.set(f.id, f);
        }
      }
    } else if (scopeTab === 'studio_drive') {
      for (const f of files) {
        if (isAppletAccessHistoryFile(f)) continue;
        const kind = classifyFile(f);
        if (kind === 'chat') continue;
        byId.set(f.id, f);
      }
    } else {
      for (const f of files) {
        if (isAppletAccessHistoryFile(f)) continue;
        const kind = classifyFile(f);
        if (kind === 'chat') continue;
        byId.set(f.id, f);
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) =>
        new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime(),
    );
  })();

  const visibleChats = sourceItems.filter((f) => {
    if (starredOnly && !f.starred) return false;
    if (activeProject !== '__all__') {
      const pLower = activeProject.toLowerCase();
      const hay = `${f.name} ${f.description || ''}`.toLowerCase();
      if (!hay.includes(pLower)) return false;
    }
    if (normalizedQuery) {
      const inName = f.name.toLowerCase().includes(normalizedQuery);
      const inDesc = Boolean(
        f.description && f.description.toLowerCase().includes(normalizedQuery),
      );
      if (!inName && !inDesc) return false;
    }
    return true;
  });

  const subtitleLabel =
    scopeTab === 'chats'
      ? 'Sohbetler & Promptlar'
      : scopeTab === 'studio_drive'
        ? folderName || 'Google AI Studio Drive'
        : 'Tüm Google Drive';

  return (
    <div className="studio-scroll relative h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-24">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-sky-300">
              <History className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                Sohbet Geçmişi
              </h1>
              <p className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {subtitleLabel}
                <span aria-hidden="true"> · </span>
                {visibleChats.length} kayıt
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Geçmişi yenile"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-200"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() =>
                activeProject !== '__all__'
                  ? onStartProjectChat(activeProject)
                  : onStartNewChat()
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Yeni Sohbet</span>
              <span className="sm:hidden">Yeni</span>
            </button>
          </div>
        </div>

        {/* Search & Star filter */}
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Sohbet veya projede ara…"
              aria-label="Sohbet geçmişinde ara"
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

        {/* Clean 3-tab scope switcher */}
        <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-200/55 p-0.5 dark:bg-[#191E28]">
          {(
            [
              {id: 'chats', label: 'Sohbetler'},
              {id: 'studio_drive', label: 'AI Studio Drive'},
              {id: 'all_drive', label: 'Tüm Drive'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectScope(tab.id)}
              className={`min-h-[34px] rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                scopeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Project filter bar to run/continue any project directly from History */}
        {projectNames.length > 0 && (
          <div className="studio-scroll mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveProject('__all__')}
              className={`min-h-[32px] shrink-0 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                activeProject === '__all__'
                  ? 'border-indigo-500/60 bg-indigo-50 text-indigo-700 dark:border-sky-400/40 dark:bg-indigo-950/60 dark:text-sky-300'
                  : 'border-slate-200/90 bg-white text-slate-600 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-300'
              }`}
            >
              Tüm Projeler
            </button>
            {projectNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setActiveProject(name)}
                className={`min-h-[32px] shrink-0 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeProject === name
                    ? 'border-indigo-500/60 bg-indigo-50 text-indigo-700 dark:border-sky-400/40 dark:bg-indigo-950/60 dark:text-sky-300'
                    : 'border-slate-200/90 bg-white text-slate-600 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-300'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {/* Quick project chat launcher when a specific project is selected */}
        {activeProject !== '__all__' && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5 dark:border-indigo-500/25 dark:bg-indigo-950/35">
            <span className="truncate text-xs font-medium text-indigo-950 dark:text-indigo-100">
              <span className="font-bold">{activeProject}</span> için yeni sohbet başlat
            </span>
            <button
              type="button"
              onClick={() => onStartProjectChat(activeProject)}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Başlat</span>
            </button>
          </div>
        )}

        {/* Google Drive connect prompt when missing Drive token */}
        {!hasDriveToken && scopeTab !== 'chats' && (
          <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 dark:border-indigo-500/25 dark:bg-indigo-950/35">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-sky-400" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isSignedIn
                      ? 'Drive geçmişini eşitlemek için bağlayın'
                      : 'Google hesabınızı bağlayın'}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Google AI Studio Drive dosyalarınız burada listelenir.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onConnectGoogle}
                className="min-h-[40px] shrink-0 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                {isSignedIn ? 'Drive’ı Bağla' : 'Google ile Giriş Yap'}
              </button>
            </div>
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
        )}

        {error && (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-200">
            <p>{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-2 min-h-[34px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white"
            >
              Tekrar Dene
            </button>
          </div>
        )}

        {/* Chat history list */}
        <div className="mt-4">
          {isLoading && visibleChats.length === 0 ? (
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#191E29]"
                />
              ))}
            </div>
          ) : scopeTab === 'studio_drive' && hasDriveToken && !hasFolder && visibleChats.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-10 text-center dark:border-[#2C323E] dark:bg-[#151923]">
              <FolderPlus className="h-8 w-8 text-slate-400" />
              <h2 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                Google AI Studio klasörü bulunamadı
              </h2>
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
                  onClick={() => handleSelectScope('all_drive')}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 dark:border-[#2E3543] dark:bg-[#1C2029] dark:text-slate-200"
                >
                  Tüm Drive’ı Tara
                </button>
              </div>
            </div>
          ) : visibleChats.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/60 px-5 py-12 text-center dark:border-[#2A303B] dark:bg-[#141821]">
              <MessageSquare className="h-8 w-8 text-indigo-500/80" />
              <h2 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                {searchQuery || starredOnly || activeProject !== '__all__'
                  ? 'Bu filtrede sohbet bulunamadı.'
                  : 'Henüz kayıtlı sohbet yok'}
              </h2>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {activeProject !== '__all__'
                  ? `${activeProject} için ilk sohbeti başlattığınızda tüm mesajlar otomatik kaydedilir ve PC’de de görünür.`
                  : 'Her Gemini sohbeti yanıt tamamlandığında otomatik olarak buraya ve bulut hesabınıza kaydedilir.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    activeProject !== '__all__'
                      ? onStartProjectChat(activeProject)
                      : onStartNewChat()
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {activeProject !== '__all__'
                      ? `${activeProject} Sohbeti Başlat`
                      : 'Yeni Gemini Sohbeti Başlat'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <ul className="space-y-2">
              {visibleChats.map((file) => {
                const kind = classifyFile(file);
                const meta = getKindMeta(kind);
                const Icon = meta.Icon;
                const dateStr = formatRelativeDate(file.modifiedTime);
                const sizeStr = formatByteSize(file.size);
                const preview = (file.description || '').trim();
                return (
                  <li
                    key={file.id}
                    className="flex items-stretch overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-colors hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923] dark:hover:border-indigo-400/50"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectChat(file)}
                      className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1F2533] dark:text-sky-400">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {file.name}
                          </span>
                          <span className={`shrink-0 text-[11px] font-semibold ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </div>
                        {preview && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
                            {preview}
                          </p>
                        )}
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          <span>{dateStr || 'Tarihsiz'}</span>
                          {kind === 'chat' && isSignedIn && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <Cloud className="h-3 w-3" />
                                <span>Bulut</span>
                              </span>
                            </>
                          )}
                          {sizeStr && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{sizeStr}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      aria-label={file.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                      onClick={() => onToggleFileStar(file)}
                      className={`flex min-w-[44px] shrink-0 items-center justify-center border-l border-slate-100 hover:bg-black/5 dark:border-[#202634] dark:hover:bg-white/10 ${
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
      </div>
    </div>
  );
};
