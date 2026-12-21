import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  CURRENT_APP_VERSION,
  CURRENT_VERSION_CODE,
  RELEASES_PAGE_URL,
  UpdateCheckResult,
  formatApkSize,
  formatReleaseDate,
} from '../lib/appUpdater';

interface UpdateCardProps {
  update: UpdateCheckResult;
  onCheckNow: () => void;
  onOpenInAppUrl?: (url: string, title: string) => void;
}

export const UpdateCard: React.FC<UpdateCardProps> = ({
  update,
  onCheckNow,
  onOpenInAppUrl,
}) => {
  const isChecking = update.state === 'checking';
  const hasUpdate = update.state === 'available';
  const apkSize = formatApkSize(update.apkSizeBytes);
  const publishedDate = formatReleaseDate(update.publishedAt);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#262B35] dark:bg-[#171A21]">
      {hasUpdate && <div className="h-1 bg-[#EAB308]" />}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Uygulama Güncellemeleri
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Mevcut sürüm: v{CURRENT_APP_VERSION}
              {CURRENT_VERSION_CODE > 0 ? ` (Yapı #${CURRENT_VERSION_CODE})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onCheckNow}
            disabled={isChecking}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-[#2C323E] dark:bg-[#1F242E] dark:text-white dark:hover:bg-[#272D3A]"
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
                    'GitHub Releases üzerinde hazır'}
                </p>
              </div>

              {update.releaseNotes && (
                <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-amber-100/85">
                  {update.releaseNotes}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={update.downloadUrl || update.releaseUrl || RELEASES_PAGE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-3.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>APK İndir</span>
                </a>
                {onOpenInAppUrl ? (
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
                ) : (
                  <a
                    href={update.releaseUrl || RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-black/10 bg-white/70 px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-white dark:border-white/10 dark:bg-black/20 dark:text-amber-50"
                  >
                    <span>Notlar</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {!hasUpdate &&
            (onOpenInAppUrl ? (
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
            ) : (
              <a
                href={RELEASES_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 underline-offset-4 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
              >
                <span>GitHub Releases sayfasını aç</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
        </div>
      </div>
    </section>
  );
};
