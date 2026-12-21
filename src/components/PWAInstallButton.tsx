import React, {useState} from 'react';
import {Download, Share2, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'card' | 'row';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'inline',
}) => {
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'row') {
      return (
        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <Smartphone className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Cihazda Kurulu
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Uygulama modunda çalışıyor
              </p>
            </div>
          </div>
        </div>
      );
    }
    if (variant === 'card') {
      return (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-[#252A34] dark:bg-[#12151B] dark:text-slate-300">
          Studio Cep telefonunuzda uygulama olarak çalışıyor.
        </div>
      );
    }
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'row' ? (
        <button
          type="button"
          onClick={handleAction}
          className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1D222C]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1F2533] dark:text-sky-400">
              <Smartphone className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Telefona Uygulama Olarak Kur
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Ana ekrandan tam ekran açılır
              </p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-semibold text-indigo-600 dark:text-sky-400">
            {isInstallable ? 'Yükle' : 'Rehber'}
          </span>
        </button>
      ) : variant === 'card' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#252A34] dark:bg-[#15181E]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF6C2] text-amber-800 dark:bg-[#2B2614] dark:text-[#FACC15]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F1F3F5]">
                Telefona Uygulama Olarak Kur
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Tarayıcı çubuğu olmadan tam ekran açılır ve ana ekranınızda uygulama simgesiyle durur.
              </p>
              <button
                type="button"
                onClick={handleAction}
                className="mt-3 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#D9A307] dark:bg-[#FACC15] dark:hover:bg-[#EAB308]"
              >
                <Download className="h-4 w-4" />
                <span>{isInstallable ? 'Şimdi Yükle' : 'Kurulum Adımlarını Gör'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#2A303C] dark:bg-[#15181E] dark:text-slate-200 dark:hover:bg-[#1D222B]"
        >
          <Download className="h-4 w-4" />
          <span className="whitespace-nowrap">Telefona Kur</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2A303C] dark:bg-[#15181E]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F1F3F5]">
                {isIOS ? "iPhone / iPad'e Kurulum" : "Android'e Uygulama Kurulumu"}
              </h3>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#202631]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-[#2556E8] dark:text-[#7DA0FF]">1.</span>
                  <span>Safari alt çubuğundaki <Share2 className="mx-0.5 inline h-3.5 w-3.5" /> <strong>Paylaş</strong> simgesine dokunun.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-[#2556E8] dark:text-[#7DA0FF]">2.</span>
                  <span>Listeden <strong>Ana Ekrana Ekle</strong> seçeneğini seçin.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-[#2556E8] dark:text-[#7DA0FF]">3.</span>
                  <span>Sağ üstten <strong>Ekle</strong> deyin; uygulama ana ekranınıza yerleşir.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-[#2556E8] dark:text-[#7DA0FF]">1.</span>
                  <span>{isAndroid ? 'Chrome sağ üst köşedeki' : 'Tarayıcınızın menüsündeki'} <strong>üç nokta (⋮)</strong> simgesine dokunun.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-[#2556E8] dark:text-[#7DA0FF]">2.</span>
                  <span><strong>Ana ekrana ekle</strong> veya <strong>Uygulamayı yükle</strong> seçeneğini seçin.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-[#2556E8] dark:text-[#7DA0FF]">3.</span>
                  <span>Onayladığınızda Studio Cep tam ekran Android uygulaması gibi açılır.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </>
  );
};
