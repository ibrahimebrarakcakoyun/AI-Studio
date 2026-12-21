import React from 'react';
import {
  ChevronRight,
  FileJson,
  FileText,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Music,
  RefreshCw,
  Search,
  Star,
  Video,
  X,
} from 'lucide-react';
import {DriveFileItem} from '../types/studio';
import {formatByteSize, formatRelativeDate} from '../lib/templateUtils';
import {isAppletAccessHistoryFile} from '../lib/appletHistory';
import {AuthErrorNotice} from './AuthErrorNotice';

interface HistoryScreenProps {
  files: DriveFileItem[];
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
  onSelectFile: (file: DriveFileItem) => void;
  onToggleFileStar: (file: DriveFileItem) => void;
}

type FileKind = 'prompt' | 'applet' | 'image' | 'video' | 'audio' | 'backup' | 'other';

function classifyFile(file: DriveFileItem): FileKind {
  const mt = (file.mimeType || '').toLowerCase();
  const nm = (file.name || '').toLowerCase();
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
    case 'prompt':
      return {
        label: 'Prompt',
        badgeClass: 'text-emerald-600 dark:text-emerald-400',
        Icon: FileText,
      };
    case 'applet':
      return {
        label: 'Uygulama',
        badgeClass: 'text-indigo-600 dark:text-indigo-300',
        Icon: Layers,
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
  onSelectFile,
  onToggleFileStar,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFiles = files
    .filter((f) => {
      if (isAppletAccessHistoryFile(f)) return false;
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
    .sort(
      (a, b) =>
        new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime(),
    );

  const subtitleLabel = allDriveMode
    ? 'Tüm Google Drive'
    : folderName || 'Google AI Studio Drive';

  return (
    <div className="studio-scroll relative h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-24">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-sky-300">
              <HardDrive className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                Drive Dosyaları
              </h1>
              <p className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {subtitleLabel}
                <span aria-hidden="true"> · </span>
                {visibleFiles.length} dosya
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Drive dosyalarını yenile"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-[#262C38] dark:bg-[#151821] dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Search & Star filter */}
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Drive dosyalarında ara…"
              aria-label="Drive dosyalarında ara"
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

        {/* Clean 2-tab scope switcher */}
        <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/55 p-0.5 dark:bg-[#191E28]">
          <button
            type="button"
            onClick={() => onSetAllDriveMode(false)}
            className={`min-h-[34px] rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors ${
              !allDriveMode
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            AI Studio Klasörü
          </button>
          <button
            type="button"
            onClick={() => onSetAllDriveMode(true)}
            className={`min-h-[34px] rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors ${
              allDriveMode
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A3244] dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Tüm Drive
          </button>
        </div>

        {/* Google Drive connect prompt when missing Drive token */}
        {!hasDriveToken && (
          <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 dark:border-indigo-500/25 dark:bg-indigo-950/35">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-sky-400" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isSignedIn
                      ? 'Drive dosyalarını görmek için bağlayın'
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

        {/* Drive files list */}
        <div className="mt-4">
          {isLoading && visibleFiles.length === 0 ? (
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[72px] animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#191E29]"
                />
              ))}
            </div>
          ) : !allDriveMode && hasDriveToken && !hasFolder && visibleFiles.length === 0 ? (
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
                  onClick={() => onSetAllDriveMode(true)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 dark:border-[#2E3543] dark:bg-[#1C2029] dark:text-slate-200"
                >
                  Tüm Drive’ı Tara
                </button>
              </div>
            </div>
          ) : visibleFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/60 px-5 py-12 text-center dark:border-[#2A303B] dark:bg-[#141821]">
              <HardDrive className="h-8 w-8 text-indigo-500/80" />
              <h2 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                {searchQuery || starredOnly
                  ? 'Bu filtrede dosya bulunamadı.'
                  : 'Henüz Drive dosyası yok'}
              </h2>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Google Drive’daki AI Studio dosyalarınız burada listelenir ve uygulama içi tarayıcıda açılır.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {visibleFiles.map((file) => {
                const kind = classifyFile(file);
                const meta = getKindMeta(kind);
                const Icon = meta.Icon;
                const dateStr = formatRelativeDate(file.modifiedTime);
                const sizeStr = formatByteSize(file.size);
                return (
                  <li
                    key={file.id}
                    className="flex items-stretch overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-colors hover:border-indigo-400/60 dark:border-[#242A37] dark:bg-[#151923] dark:hover:border-indigo-400/50"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFile(file)}
                      className="flex min-h-[70px] min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left"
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
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          <span>{dateStr || 'Tarihsiz'}</span>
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
