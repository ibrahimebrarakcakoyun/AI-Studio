import React from 'react';
import {Download, ShieldAlert, X} from 'lucide-react';
import {
  ApkDownloadState,
  INITIAL_APK_DOWNLOAD_STATE,
  UpdateCheckResult,
} from '../lib/appUpdater';

interface UpdateBannerProps {
  update: UpdateCheckResult;
  apkDownload?: ApkDownloadState;
  onStartUpdate: () => void;
  onCancelUpdate: () => void;
  onInstallReady: () => void;
  onOpenPermissionSettings: () => void;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  update,
  apkDownload = INITIAL_APK_DOWNLOAD_STATE,
  onStartUpdate,
  onCancelUpdate,
  onInstallReady,
  onOpenPermissionSettings,
  onDismiss,
}) => {
  if (update.state !== 'available' || !update.latestVersion) return null;

  const isDownloading = apkDownload.phase === 'downloading';
  const needsPermission = apkDownload.phase === 'permission_required';
  const readyToInstall =
    apkDownload.phase === 'ready_to_install' || apkDownload.phase === 'installing';
  const hasError = apkDownload.phase === 'error';

  const subtitle = isDownloading
    ? `İndiriliyor… %${apkDownload.progress}`
    : needsPermission
      ? 'Kurulum için “Bilinmeyen uygulamaları yükle” izni verin.'
      : readyToInstall
        ? 'Paket hazır. Kurulum ekranı açılıyor…'
        : hasError
          ? apkDownload.message || 'İndirme başarısız oldu.'
          : 'Yeni sürümü uygulamadan çıkmadan doğrudan indirip kurun.';

  return (
    <div
      role="status"
      className="relative z-30 shrink-0 border-b border-[#F2E08A] bg-[#FFF6C2] text-slate-900 dark:border-[#4A411E] dark:bg-[#2B2614] dark:text-amber-50"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">
            Yeni sürüm hazır: v{update.latestVersion}
          </p>
          <p className="truncate text-[11px] text-slate-700/85 tabular-nums dark:text-amber-100/75">
            {subtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isDownloading ? (
            <button
              type="button"
              onClick={onCancelUpdate}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-black/15 bg-white/70 px-3 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-black/25 dark:text-amber-50"
            >
              <span>İptal</span>
            </button>
          ) : needsPermission ? (
            <button
              type="button"
              onClick={onOpenPermissionSettings}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#EAB308] px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15]"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>İzin Ver</span>
            </button>
          ) : readyToInstall ? (
            <button
              type="button"
              onClick={onInstallReady}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Kur</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartUpdate}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#EAB308] px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{hasError ? 'Tekrar' : 'Güncelle'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Güncelleme uyarısını kapat"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-black/10 dark:text-amber-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isDownloading && (
        <div className="h-1 w-full overflow-hidden bg-black/10 dark:bg-white/10">
          <div
            className="h-full bg-[#CA8A04] transition-all duration-150 dark:bg-[#FACC15]"
            style={{width: `${apkDownload.progress}%`}}
          />
        </div>
      )}
    </div>
  );
};
