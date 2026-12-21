import React from 'react';
import {Copy, ExternalLink, Globe} from 'lucide-react';
import {
  FIREBASE_AUTH_SETTINGS_URL,
  SHARED_WEB_APP_URL,
  getCurrentAuthDomain,
  isNativeCapacitor,
} from '../lib/firebase';

interface AuthErrorNoticeProps {
  authError: string;
  authErrorCode: string | null;
  onCopyDomain: (domain: string) => void;
  onClearAuthError: () => void;
  onOpenInAppUrl: (url: string, title: string) => void;
}

export const AuthErrorNotice: React.FC<AuthErrorNoticeProps> = ({
  authError,
  authErrorCode,
  onCopyDomain,
  onClearAuthError,
  onOpenInAppUrl,
}) => {
  const currentDomain = getCurrentAuthDomain();
  const isUnauthorizedDomain = authErrorCode === 'auth/unauthorized-domain';
  const isNative = isNativeCapacitor();

  return (
    <div className="mt-3 rounded-xl border border-amber-300/75 bg-amber-50 p-3 text-left text-xs leading-relaxed text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/45 dark:text-amber-100">
      <p className="font-semibold">
        {isUnauthorizedDomain
          ? `“${currentDomain}” alan adı Firebase Auth listesinde henüz ekli değil.`
          : 'Google girişi tamamlanamadı'}
      </p>
      <p className="mt-1 opacity-90">
        {isUnauthorizedDomain
          ? 'Firebase Auth Ayarları → Authorized domains → Add domain adımından aşağıdaki alan adını bir kez ekleyin, sonra tekrar giriş yapın.'
          : authError}
      </p>

      {isUnauthorizedDomain && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCopyDomain(currentDomain)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>“{currentDomain}” Kopyala</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenInAppUrl(FIREBASE_AUTH_SETTINGS_URL, 'Firebase Auth Ayarları')
            }
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/65 bg-white px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-400/35 dark:bg-black/30 dark:text-amber-100 dark:hover:bg-black/45"
          >
            <span>Firebase Auth Ayarları</span>
            <ExternalLink className="h-3 w-3" />
          </button>
          {isNative && (
            <button
              type="button"
              onClick={() =>
                onOpenInAppUrl(SHARED_WEB_APP_URL, 'Studio Cep (Yetkili Web)')
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-50 px-3 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100 dark:border-sky-400/35 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-950/70"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Yetkili Web Sürümünü Aç</span>
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onClearAuthError}
        className="mt-2.5 text-[11px] font-medium underline opacity-80 hover:opacity-100"
      >
        Gizle
      </button>
    </div>
  );
};
