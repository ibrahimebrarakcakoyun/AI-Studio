import React from 'react';
import {User} from 'firebase/auth';
import {
  ChevronRight,
  Cloud,
  CloudOff,
  ExternalLink,
  HardDrive,
  History,
  LayoutGrid,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import {DriveFileItem, ThemeMode} from '../types/studio';
import {
  ApkDownloadState,
  CURRENT_APP_VERSION,
  CURRENT_VERSION_CODE,
  UpdateCheckResult,
} from '../lib/appUpdater';
import {PWAInstallButton} from './PWAInstallButton';
import {UpdateCard} from './UpdateCard';
import {WebPwaUpdateCard} from './WebPwaUpdateCard';
import {AuthErrorNotice} from './AuthErrorNotice';

interface AccountPanelProps {
  user: User | null;
  folder: DriveFileItem | null;
  hasDriveToken: boolean;
  promptCount: number;
  pendingSyncCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  syncError: string | null;
  authError: string | null;
  authErrorCode: string | null;
  isSigningIn: boolean;
  theme: ThemeMode;
  updateInfo: UpdateCheckResult;
  apkDownload: ApkDownloadState;
  onSignIn: () => void;
  onReconnectDrive: () => void;
  onSyncNow: () => void;
  onCheckUpdate: () => void;
  onStartUpdate: () => void;
  onCancelUpdate: () => void;
  onInstallReady: () => void;
  onOpenPermissionSettings: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onCopyDomain: (domain: string) => void;
  onClearAuthError: () => void;
  onOpenSection: (section: 'apps' | 'drive') => void;
  onOpenInAppUrl: (url: string, title: string) => void;
  onNotify?: (msg: string) => void;
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SectionHeading({children}: {children: React.ReactNode}) {
  return (
    <h2 className="mb-2 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
      {children}
    </h2>
  );
}

export const AccountPanel: React.FC<AccountPanelProps> = ({
  user,
  folder,
  hasDriveToken,
  promptCount,
  pendingSyncCount,
  isOnline,
  isSyncing,
  lastSyncedAt,
  syncError,
  authError,
  authErrorCode,
  isSigningIn,
  theme,
  updateInfo,
  apkDownload,
  onSignIn,
  onReconnectDrive,
  onSyncNow,
  onCheckUpdate,
  onStartUpdate,
  onCancelUpdate,
  onInstallReady,
  onOpenPermissionSettings,
  onToggleTheme,
  onSignOut,
  onCopyDomain,
  onClearAuthError,
  onOpenSection,
  onOpenInAppUrl,
  onNotify,
}) => {
  const isDark = theme === 'dark';

  const syncLabel = !isOnline
    ? pendingSyncCount > 0
      ? `Çevrimdışı · ${pendingSyncCount} değişiklik bekliyor`
      : 'Çevrimdışı modda çalışıyor'
    : isSyncing
      ? 'Bulut ile eşitleniyor…'
      : pendingSyncCount > 0
        ? `${pendingSyncCount} değişiklik eşitlenmeyi bekliyor`
        : user
          ? lastSyncedAt
            ? `Son eşitleme: ${formatSyncTime(lastSyncedAt)}`
            : 'Bulut eşitlemesi hazır'
          : 'Yalnızca bu cihazda saklanıyor';

  return (
    <div className="mx-auto w-full max-w-lg px-4 pt-5 pb-24 lg:max-w-4xl lg:px-6 lg:py-8">
      {/* Calm RenkNot-style page header */}
      <header className="mb-5 px-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Ayarlar
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Hesap, bulut eşitlemesi, görünüm ve güncellemeler
        </p>
      </header>

      <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        {/* Left column: Hesap & Bulut + Kısayollar */}
        <div className="space-y-6">
          <section>
            <SectionHeading>Hesap ve Bulut</SectionHeading>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white divide-y divide-slate-100 dark:border-[#262B35] dark:bg-[#171A21] dark:divide-[#232833]">
              {user ? (
                <>
                  {/* User profile row */}
                  <div className="flex items-center gap-3.5 px-4 py-4">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Google profili'}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover dark:border-[#2E3442]"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-display text-lg font-bold text-white">
                        {(user.displayName || user.email || 'G')
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                        {user.displayName || 'Google Hesabı'}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {user.email}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                        {promptCount} kayıt
                        <span aria-hidden="true"> · </span>
                        {hasDriveToken && folder ? 'Drive bağlı' : 'Bulut bağlı'}
                      </p>
                    </div>
                  </div>

                  {/* Cloud sync row */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-[#1F2533] dark:text-slate-200">
                        {isOnline ? (
                          <Cloud className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <CloudOff className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          Bulut Eşitlemesi
                        </p>
                        <p className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {syncLabel}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSyncNow}
                      disabled={!isOnline || isSyncing}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                      />
                      <span>Eşitle</span>
                    </button>
                  </div>

                  {syncError && (
                    <div className="bg-red-50/70 px-4 py-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
                      {syncError}
                    </div>
                  )}

                  {/* Drive reconnect row (only if needed) */}
                  {!hasDriveToken && (
                    <button
                      type="button"
                      onClick={onReconnectDrive}
                      disabled={isSigningIn || !isOnline}
                      className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 disabled:opacity-60 dark:hover:bg-[#1D222C]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1F2533] dark:text-sky-400">
                          <HardDrive className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            Google Drive Bağlantısı
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            AI Studio dosyalarını listelemek için bağlayın
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-indigo-600 dark:text-sky-400">
                        {isSigningIn ? 'Bağlanıyor…' : 'Bağla'}
                      </span>
                    </button>
                  )}

                  {/* Sign out row integrated cleanly inside account group */}
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50/70 dark:text-red-400 dark:hover:bg-red-950/25"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Hesaptan Çıkış Yap</span>
                  </button>
                </>
              ) : (
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-[#1F2533] dark:text-slate-300">
                      <CloudOff className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Yerel / Çevrimdışı Mod
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        Google hesabınızla giriş yaptığınızda uygulamalarınız,
                        sohbetleriniz ve AI Studio Drive dosyalarınız eşitlenir.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={isSigningIn}
                    className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-[#2C323E] dark:bg-[#1F242E] dark:text-white dark:hover:bg-[#272D3A]"
                  >
                    <svg
                      className="h-4 w-4 shrink-0"
                      viewBox="0 0 48 48"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                    <span>
                      {isSigningIn ? 'Bağlanıyor…' : 'Google ile Giriş Yap'}
                    </span>
                  </button>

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
            </div>
          </section>

          <section>
            <SectionHeading>Kısayollar</SectionHeading>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white divide-y divide-slate-100 dark:border-[#262B35] dark:bg-[#171A21] dark:divide-[#232833]">
              <button
                type="button"
                onClick={() => onOpenSection('apps')}
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1D222C]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1F2533] dark:text-sky-400">
                    <LayoutGrid className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Uygulamalarım
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      Google AI Studio projeleriniz
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onOpenSection('drive')}
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1D222C]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1F2533] dark:text-sky-400">
                    <History className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Sohbet Geçmişi ve Drive
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      Kayıtlı sohbetler ve Drive dosyaları
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenInAppUrl(
                    'https://aistudio.google.com/apps',
                    'Google AI Studio — My apps',
                  )
                }
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1D222C]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1F2533] dark:text-sky-400">
                    <ExternalLink className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Google AI Studio Web
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      Yeni uygulama oluşturmak için içeride aç
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            </div>
          </section>
        </div>

        {/* Right column: Görünüm + Güncellemeler ve Kurulum */}
        <div className="space-y-6">
          <section>
            <SectionHeading>Görünüm</SectionHeading>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white divide-y divide-slate-100 dark:border-[#262B35] dark:bg-[#171A21] dark:divide-[#232833]">
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                onClick={onToggleTheme}
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1D222C]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-[#1F2533] dark:text-sky-300">
                    {isDark ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Sun className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Koyu Tema
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {isDark ? 'Açık — koyu arayüz etkin' : 'Kapalı — açık arayüz etkin'}
                    </p>
                  </div>
                </div>

                {/* Clean native-style toggle switch */}
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                    isDark ? 'bg-indigo-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`h-6 w-6 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      isDark ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src="/pwa-192x192.png?v=2"
                    alt="Studio Cep"
                    width={36}
                    height={36}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-sky-400/25"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Studio Cep
                    </p>
                    <p className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Sürüm v{CURRENT_APP_VERSION}
                      {CURRENT_VERSION_CODE > 0
                        ? ` · Yapı #${CURRENT_VERSION_CODE}`
                        : ''}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section>
            <SectionHeading>Güncellemeler ve Kurulum</SectionHeading>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white divide-y divide-slate-100 dark:border-[#262B35] dark:bg-[#171A21] dark:divide-[#232833]">
              <UpdateCard
                embedded
                update={updateInfo}
                apkDownload={apkDownload}
                onCheckNow={onCheckUpdate}
                onStartUpdate={onStartUpdate}
                onCancelUpdate={onCancelUpdate}
                onInstallReady={onInstallReady}
                onOpenPermissionSettings={onOpenPermissionSettings}
                onOpenInAppUrl={onOpenInAppUrl}
              />

              <WebPwaUpdateCard embedded onNotify={onNotify} />

              <PWAInstallButton variant="row" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
