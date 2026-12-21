import React, {useState} from 'react';
import {CheckCircle2, RotateCw} from 'lucide-react';

interface WebPwaUpdateCardProps {
  embedded?: boolean;
  onNotify?: (msg: string) => void;
}

export const WebPwaUpdateCard: React.FC<WebPwaUpdateCardProps> = ({
  embedded = false,
  onNotify,
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleClearAndReload = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      // 1) Update & unregister stale Service Workers (keeps localStorage/IndexedDB untouched)
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (reg) => {
            try {
              await reg.update();
            } catch {
              // ignore update failure when offline
            }
            try {
              await reg.unregister();
            } catch {
              // ignore unregister errors
            }
          }),
        );
      }

      // 2) Delete app shell caches only (user projects, chats & offline data stay safe)
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }

      onNotify?.('Önbellek temizlendi, uygulama yenileniyor…');
      window.setTimeout(() => {
        window.location.reload();
      }, 250);
    } catch {
      onNotify?.('Önbellek yenileme tamamlanamadı, sayfa yeniden yükleniyor.');
      window.location.reload();
    }
  };

  if (embedded) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Web Önbelleği
          </h3>
          <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
            Veriler korunur, yalnızca uygulama dosyaları yenilenir.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleClearAndReload()}
          disabled={isRefreshing}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-[#2C323E] dark:bg-[#1F242E] dark:text-slate-100 dark:hover:bg-[#272D3A]"
        >
          <RotateCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Yenileniyor…' : 'Yenile'}</span>
        </button>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#262B35] dark:bg-[#171A21]">
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-slate-400" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Web / PWA Otomatik Güncelleme
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Yeni sürüm yayınlandığında otomatik algılanır. Önbellekte kalırsa
            buradan yenileyin.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleClearAndReload()}
        disabled={isRefreshing}
        className="mt-3.5 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-[#303744] dark:bg-[#1D222C] dark:text-slate-100 dark:hover:bg-[#252B37]"
      >
        <RotateCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        <span>
          {isRefreshing ? 'Temizleniyor…' : 'Önbelleği Temizle ve Yenile'}
        </span>
      </button>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Uygulamalarınız, sohbetleriniz ve yerel verileriniz korunur; yalnızca
        uygulama dosyaları yenilenir.
      </p>
    </section>
  );
};
