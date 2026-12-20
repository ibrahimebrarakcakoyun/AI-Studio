import React from 'react';
import {Download, X} from 'lucide-react';
import {RELEASES_PAGE_URL, UpdateCheckResult} from '../lib/appUpdater';

interface UpdateBannerProps {
  update: UpdateCheckResult;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  update,
  onDismiss,
}) => {
  if (update.state !== 'available' || !update.latestVersion) return null;

  return (
    <div
      role="status"
      className="z-30 flex shrink-0 items-center justify-between gap-2 border-b border-[#F2E08A] bg-[#FFF6C2] px-3 py-2 text-slate-900 dark:border-[#4A411E] dark:bg-[#2B2614] dark:text-amber-50"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">
          Yeni sürüm hazır: v{update.latestVersion}
        </p>
        <p className="truncate text-[11px] text-slate-700/85 dark:text-amber-100/75">
          Güncel APK dosyasını GitHub üzerinden indirebilirsiniz.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <a
          href={update.downloadUrl || update.releaseUrl || RELEASES_PAGE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#EAB308] px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-[#CA8A04] dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>İndir</span>
        </a>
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
  );
};
