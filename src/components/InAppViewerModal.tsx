import React, {useState} from 'react';
import {
  ArrowLeft,
  Copy,
  HardDrive,
  RotateCw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  InAppViewerTarget,
  isNonEmbeddableGoogleUrl,
} from '../lib/inAppBrowser';

interface InAppViewerModalProps {
  target: InAppViewerTarget | null;
  onClose: () => void;
  onGoToDrive: () => void;
  onStartGemini: () => void;
  onCopyUrl: (url: string) => void;
}

function getHostnameLabel(raw: string): string {
  try {
    return new URL(raw).hostname;
  } catch {
    return raw;
  }
}

export const InAppViewerModal: React.FC<InAppViewerModalProps> = ({
  target,
  onClose,
  onGoToDrive,
  onStartGemini,
  onCopyUrl,
}) => {
  const [reloadNonce, setReloadNonce] = useState(0);

  if (!target) return null;

  const blockedByGoogle = isNonEmbeddableGoogleUrl(target.url);
  const hostLabel = getHostnameLabel(target.url);

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-[#FAF9F5] dark:bg-[#111317]"
      role="dialog"
      aria-modal="true"
      aria-label={target.title}
    >
      {/* Top In-App Viewer Bar (safe-area aware) */}
      <header className="pt-safe pl-safe pr-safe shrink-0 border-b border-slate-200/80 bg-[#FAF9F5] dark:border-[#222732] dark:bg-[#111317]">
        <div className="flex h-12 items-center gap-2 px-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Uygulamaya geri dön"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
              {target.title}
            </h2>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {hostLabel}
            </p>
          </div>

          {!blockedByGoogle && (
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              aria-label="Sayfayı yenile"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="pl-safe pr-safe pb-safe relative flex min-h-0 flex-1 flex-col bg-white dark:bg-[#0D1117]">
        {blockedByGoogle ? (
          <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-sky-300">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              Bu ekran web çerçevesinde gömülemez
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Google güvenlik politikası gereği <strong>{hostLabel}</strong> sayfasını
              web tarayıcı içindeki iframe’lerde engeller. Android APK sürümünde bu
              bağlantı doğrudan uygulama içi pencerede açılır; burada ise tüm
              işlemleri uygulama içinde sürdürebilirsiniz.
            </p>

            <div className="mt-6 w-full space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartGemini();
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <Sparkles className="h-4 w-4" />
                <span>Uygulama İçi Gemini’ye Geç</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToDrive();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-[#2A303C] dark:bg-[#171B24] dark:text-slate-100"
              >
                <HardDrive className="h-4 w-4" />
                <span>Google Drive Sekmesine Git</span>
              </button>

              <button
                type="button"
                onClick={() => onCopyUrl(target.url)}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#262C38] dark:bg-[#12161F] dark:text-slate-300"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Adresi Kopyala</span>
              </button>
            </div>
          </div>
        ) : (
          <iframe
            key={`${target.url}_${reloadNonce}`}
            src={target.url}
            title={target.title}
            sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"
            referrerPolicy="no-referrer"
            className="h-full w-full flex-1 border-0 bg-white dark:bg-[#0D1117]"
          />
        )}
      </div>
    </div>
  );
};
