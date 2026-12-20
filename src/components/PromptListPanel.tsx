import React from 'react';
import {
  FolderPlus,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {DriveFileItem} from '../types/studio';
import {NoteColorId, resolveFileColor} from '../lib/noteColors';
import {formatByteSize, formatRelativeDate} from '../lib/templateUtils';

interface PromptListPanelProps {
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
  onSearchChange: (q: string) => void;
  onToggleViewMode: () => void;
  onToggleStarredOnly: () => void;
  onToggleAllDriveMode: () => void;
  onSelectFile: (file: DriveFileItem) => void;
  onRefresh: () => void;
  onCreateNewPrompt: () => void;
  onStartQuickChat: () => void;
  onCreateFolder: () => void;
  onToggleFileStar: (file: DriveFileItem) => void;
}

export const PromptListPanel: React.FC<PromptListPanelProps> = ({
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
  onSearchChange,
  onToggleViewMode,
  onToggleStarredOnly,
  onToggleAllDriveMode,
  onSelectFile,
  onRefresh,
  onCreateNewPrompt,
  onStartQuickChat,
  onCreateFolder,
  onToggleFileStar,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();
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

  return (
    <div className="relative flex h-full flex-col">
      {/* Simple, airy search + filter bar */}
      <div className="shrink-0 px-3.5 pt-3 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Not veya prompt ara…"
              aria-label="Prompt ara"
              className="min-h-[44px] w-full rounded-2xl border border-slate-200/90 bg-white pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-[#282D37] dark:bg-[#171A21] dark:text-[#F3F4F6] dark:focus:border-[#4B5568]"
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
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#282D37] dark:bg-[#171A21] dark:text-slate-200 dark:hover:bg-[#1F242E]"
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
            title="Yenile"
            aria-label="Listeyi yenile"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-[#282D37] dark:bg-[#171A21] dark:text-slate-200 dark:hover:bg-[#1F242E]"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Clean single-row filters */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/60 p-0.5 dark:bg-[#1A1E26]">
            <button
              type="button"
              onClick={() => {
                if (allDriveMode) onToggleAllDriveMode();
              }}
              className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                !allDriveMode
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A303C] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              AI Studio
            </button>
            <button
              type="button"
              onClick={() => {
                if (!allDriveMode) onToggleAllDriveMode();
              }}
              className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                allDriveMode
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2A303C] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Tüm Drive
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleStarredOnly}
            aria-pressed={starredOnly}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              starredOnly
                ? 'border-amber-400/70 bg-[#FFF6C2] text-amber-900 dark:border-amber-500/40 dark:bg-[#2B2614] dark:text-amber-200'
                : 'border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#282D37] dark:bg-[#171A21] dark:text-slate-300'
            }`}
          >
            <Star
              className="h-3.5 w-3.5"
              fill={starredOnly ? 'currentColor' : 'none'}
            />
            <span>Yıldızlı</span>
          </button>
        </div>

        <p className="mt-2 px-0.5 text-xs text-slate-500 dark:text-slate-400">
          <span>{allDriveMode ? 'Google Drive' : folderName || 'Google AI Studio'}</span>
          <span aria-hidden="true"> · </span>
          <span className="tabular-nums">{visibleFiles.length}</span>
          <span> not</span>
        </p>
      </div>

      {/* Note Cards Body */}
      <div className="studio-scroll flex-1 overflow-y-auto px-3.5 pt-1 pb-24">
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
          <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-2.5' : 'space-y-2.5'}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-[#1B1F27]"
              />
            ))}
          </div>
        ) : hasDriveToken && !hasFolder && !allDriveMode && files.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-10 text-center dark:border-[#2C323E] dark:bg-[#161920]">
            <FolderPlus className="h-8 w-8 text-slate-400" />
            <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
              Klasör henüz yok
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Drive’ınızda <strong>Google AI Studio</strong> klasörünü oluşturun
              veya hemen hızlı sohbet başlatın.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onCreateFolder}
                className="min-h-[42px] rounded-xl bg-slate-900 px-4 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
              >
                Klasör Oluştur
              </button>
              <button
                type="button"
                onClick={onStartQuickChat}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 dark:border-[#2E3543] dark:bg-[#1C2029] dark:text-slate-200"
              >
                Hızlı Sohbet
              </button>
            </div>
          </div>
        ) : visibleFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/60 px-5 py-10 text-center dark:border-[#2A303B] dark:bg-[#161920]">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {searchQuery || starredOnly
                ? 'Aramaya uyan not bulunamadı.'
                : 'Henüz not yok'}
            </p>
            {!searchQuery && !starredOnly && (
              <>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  İlk notunuzu oluşturun veya hemen sohbete başlayın.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onCreateNewPrompt}
                    className="min-h-[42px] rounded-xl bg-[#EAB308] px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15]"
                  >
                    Yeni Not
                  </button>
                  <button
                    type="button"
                    onClick={onStartQuickChat}
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2E3543] dark:bg-[#1C2029] dark:text-slate-200"
                  >
                    Hızlı Sohbet
                  </button>
                </div>
              </>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 xl:grid-cols-2">
            {visibleFiles.map((file) => {
              const color = resolveFileColor(file.id, colorMap);
              const isSelected = file.id === selectedFileId;
              const dateStr = formatRelativeDate(file.modifiedTime);
              return (
                <article
                  key={file.id}
                  className={`group relative flex min-h-[112px] flex-col overflow-hidden rounded-2xl border transition-all duration-150 ${
                    color.cardClass
                  } ${
                    isSelected
                      ? 'ring-2 ring-slate-900/70 dark:ring-white/70'
                      : ''
                  }`}
                >
                  <div className={`h-1.5 w-full shrink-0 ${color.topBar}`} />
                  <button
                    type="button"
                    onClick={() => onSelectFile(file)}
                    className="flex flex-1 flex-col justify-between p-3 text-left"
                  >
                    <div className="min-w-0">
                      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 dark:text-[#F3F4F6]">
                        {file.name}
                      </h3>
                      {file.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-700/80 dark:text-slate-300/75">
                          {file.description}
                        </p>
                      )}
                    </div>
                    <p className="mt-3 text-[11px] text-slate-600/85 tabular-nums dark:text-slate-300/80">
                      {dateStr || 'Tarihsiz'}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={file.starred ? 'Yıldızı kaldır' : 'Yıldız ekle'}
                    onClick={() => onToggleFileStar(file)}
                    className={`absolute right-1.5 bottom-1.5 flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${
                      file.starred
                        ? 'text-amber-500'
                        : 'text-slate-400/70 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300'
                    }`}
                  >
                    <Star
                      className="h-4 w-4"
                      fill={file.starred ? 'currentColor' : 'none'}
                    />
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <ul className="space-y-2">
            {visibleFiles.map((file) => {
              const color = resolveFileColor(file.id, colorMap);
              const isSelected = file.id === selectedFileId;
              const dateStr = formatRelativeDate(file.modifiedTime);
              const sizeStr = formatByteSize(file.size);
              return (
                <li
                  key={file.id}
                  className={`flex items-stretch overflow-hidden rounded-2xl border transition-all duration-150 ${
                    color.cardClass
                  } ${
                    isSelected
                      ? 'ring-2 ring-slate-900/70 dark:ring-white/70'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFile(file)}
                    className="flex min-h-[64px] min-w-0 flex-1 flex-col justify-center px-3.5 py-2.5 text-left"
                  >
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-[#F3F4F6]">
                      {file.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600/85 tabular-nums dark:text-slate-300/80">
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
                    className={`flex min-h-[64px] min-w-[44px] shrink-0 items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${
                      file.starred
                        ? 'text-amber-500'
                        : 'text-slate-400/75 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300'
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
      </div>

      {/* Classic RenkNot Floating + Button */}
      <button
        type="button"
        onClick={onCreateNewPrompt}
        aria-label="Yeni prompt oluştur"
        title="Yeni prompt oluştur"
        className="absolute right-4 bottom-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAB308] text-slate-950 shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.97] dark:bg-[#FACC15] dark:text-slate-950"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>
    </div>
  );
};
