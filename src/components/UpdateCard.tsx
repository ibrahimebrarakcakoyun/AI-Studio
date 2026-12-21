import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  ApkDownloadState,
  CURRENT_APP_VERSION,
  CURRENT_VERSION_CODE,
  INITIAL_APK_DOWNLOAD_STATE,
  RELEASES_PAGE_URL,
  UpdateCheckResult,
  formatApkSize,
  formatReleaseDate,
} from '../lib/appUpdater';

interface UpdateCardProps {
  update: UpdateCheckResult;
  apkDownload?: ApkDownloadState;
  embedded?: boolean;
  onCheckNow: () => void;
  onStartUpdate: () => void;
  onCancelUpdate: () => void;
  onInstallReady: () => void;
  onOpenPermissionSettings: () => void;
  onOpenInAppUrl?: (url: string, title: string) => void;
}

export const UpdateCard: React.FC<UpdateCardProps> = ({
  update,
  apkDownload = INITIAL_APK_DOWNLOAD_STATE,
  embedded = false,
  onCheckNow,
  onStartUpdate,
  onCancelUpdate,
  onInstallReady,
  onOpenPermissionSettings,
  onOpenInAppUrl,
}) => {
  const isChecking = update.state === 'checking';
  const hasUpdate = update.state === 'available';
  const apkSize = formatApkSize(update.apkSizeBytes);
  const publishedDate = formatReleaseDate(update.publishedAt);

  const isDownloading = apkDownload.phase === 'downloading';
  const needsPermission = apkDownload.phase === 'permission_required';
  const readyToInstall =
    apkDownload.phase === 'ready_to_install' || apkDownload.phase === 'installing';
  const hasDownloadError = apkDownload.phase === 'error';
  const dlSizeText =
    apkDownload.totalBytes > 0
      ? `${formatApkSize(apkDownload.downloadedBytes)} / ${formatApkSize(apkDownload.totalBytes)}`
      : formatApkSize(apkDownload.downloadedBytes);

  const wrapperClass = embedded
    ? 'bg-transparent'
    : 'overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#262B35] dark:bg-[#171A21]';

  return (
    <section className={wrapperClass}>
      {!embedded && hasUpdate && <div className="h-1 bg-[#EAB308]" />}
      <div className={embedded ? 'px-4 py-3.5' : 'p-4'}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {embedded ? 'Android APK Sürümü' : 'Uygulama Güncellemeleri'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              v{CURRENT_APP_VERSION}
              {CURRENT_VERSION_CODE > 0 ? ` · Yapı #${CURRENT_VERSION_CODE}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onCheckNow}
            disabled={isChecking || isDownloading}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-[#2C323E] dark:bg-[#1F242E] dark:text-white dark:hover:bg-[#272D3A]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Kontrol…' : 'Kontrol Et'}</span>
          </button>
        </div>

        {/* Status area */}
        <div className="mt-3">
          {update.state === 'checking' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              GitHub sürümleri kontrol ediliyor…
            </p>
          )}

          {update.state === 'up_to_date' && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Uygulama güncel
                {update.latestVersion ? ` (v${update.latestVersion})` : ''}.
              </span>
            </div>
          )}

          {update.state === 'no_release' && (
            <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600 dark:bg-[#1F242E] dark:text-slate-300">
              Henüz GitHub Releases üzerinde yayınlanmış bir APK sürümü bulunmuyor.
            </p>
          )}

          {update.state === 'error' && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:bg-red-950/35 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{update.errorMessage || 'Güncelleme kontrol edilemedi.'}</span>
            </div>
          )}

          {hasUpdate && (
            <div className="space-y-3 rounded-xl border border-[#F2E08A] bg-[#FFF8CC] p-3 dark:border-[#4A411E] dark:bg-[#2B2614]">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900 dark:text-amber-50">
                  Yeni sürüm mevcut: v{update.latestVersion}
                </p>
                <p className="mt-0.5 text-xs text-slate-700 tabular-nums dark:text-amber-100/80">
                  {[publishedDate, apkSize].filter(Boolean).join(' · ') ||
                    'Doğrudan uygulama içinden kurulabilir'}
                </p>
              </div>

              {update.releaseNotes && (
                <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-amber-100/85">
                  {update.releaseNotes}
                </p>
              )}

              {isDownloading && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 tabular-nums dark:text-amber-100">
                    <span>İndiriliyor… %{apkDownload.progress}</span>
                    {dlSizeText && <span>{dlSizeText}</span>}
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#CA8A04] transition-all duration-150 dark:bg-[#FACC15]"
                      style={{width: `${apkDownload.progress}%`}}
                    />
                  </div>
                </div>
              )}

              {needsPermission && (
                <div className="flex items-start gap-2 rounded-lg bg-black/5 px-2.5 py-2 text-xs text-slate-800 dark:bg-white/10 dark:text-amber-100">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Güncellemeyi kurmak için bu uygulamaya “Bilinmeyen uygulamaları yükle” izni verin.
                  </span>
                </div>
              )}

              {hasDownloadError && (
                <div className="flex items-start gap-2 rounded-lg bg-red-100/90 px-2.5 py-2 text-xs text-red-800 dark:bg-red-950/45 dark:text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{apkDownload.message || 'APK indirilemedi. Tekrar deneyin.'}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {isDownloading ? (
                  <button
                    type="button"
                    onClick={onCancelUpdate}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-black/15 bg-white/80 px-3.5 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-black/25 dark:text-amber-50"
                  >
                    <span>İndirmeyi İptal Et</span>
                  </button>
                ) : needsPermission ? (
                  <button
                    type="button"
                    onClick={onOpenPermissionSettings}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-3.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15]"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>Kurulum İzni Ver</span>
                  </button>
                ) : readyToInstall ? (
                  <button
                    type="button"
                    onClick={onInstallReady}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>Şimdi Kur</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartUpdate}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-3.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>{hasDownloadError ? 'Tekrar Dene' : 'İndir ve Kur'}</span>
                  </button>
                )}

                {onOpenInAppUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenInAppUrl(
                        update.releaseUrl || RELEASES_PAGE_URL,
                        'Sürüm Notları',
                      )
                    }
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-black/10 bg-white/70 px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-white dark:border-white/10 dark:bg-black/20 dark:text-amber-50"
                  >
                    <span>Notlar</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {!hasUpdate && onOpenInAppUrl && (
            <button
              type="button"
              onClick={() =>
                onOpenInAppUrl(RELEASES_PAGE_URL, 'Sürüm Geçmişi')
              }
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 underline-offset-4 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
            >
              <span>Sürüm geçmişini içeride gör</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
