import React from 'react';
import {User} from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  ExternalLink,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import {DriveFileItem, ThemeMode} from '../types/studio';
import {UpdateCheckResult} from '../lib/appUpdater';
import {PWAInstallButton} from './PWAInstallButton';
import {UpdateCard} from './UpdateCard';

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
  isSigningIn: boolean;
  theme: ThemeMode;
  updateInfo: UpdateCheckResult;
  githubUsername: string;
  onSaveGithubUsername: (username: string) => void;
  onSignIn: () => void;
  onReconnectDrive: () => void;
  onSyncNow: () => void;
  onCheckUpdate: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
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
  isSigningIn,
  theme,
  updateInfo,
  githubUsername,
  onSaveGithubUsername,
  onSignIn,
  onReconnectDrive,
  onSyncNow,
  onCheckUpdate,
  onToggleTheme,
  onSignOut,
}) => {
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
            ? `Bulut ile eşitlendi (${formatSyncTime(lastSyncedAt)})`
            : 'Bulut senkronizasyonu hazır'
          : 'Yalnızca bu cihazda saklanıyor';

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-5">
      {/* Profile & cloud sync card */}
      <section className="overflow-hidden rounded-2xl border border-indigo-200/80 bg-indigo-50/75 dark:border-indigo-500/25 dark:bg-[#171C2A]">
        <div className="h-1.5 bg-indigo-500" />
        <div className="p-4">
          {user ? (
            <>
              <div className="flex items-center gap-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google profili'}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-full border border-black/10 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 font-display text-lg font-bold text-white">
                    {(user.displayName || user.email || 'G').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                    {user.displayName || 'Google Hesabı'}
                  </h2>
                  <p className="truncate text-xs text-slate-600 dark:text-indigo-100/75">
                    {user.email}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-800/85 tabular-nums dark:text-indigo-100/90">
                    {promptCount} proje · {hasDriveToken && folder ? 'Drive bağlı' : 'Bulut bağlı'}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-black/10 bg-white/60 px-3 py-2.5 dark:border-white/10 dark:bg-black/20">
                <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-800 dark:text-indigo-50">
                  {isOnline ? (
                    <Cloud className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <CloudOff className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  )}
                  <span className="truncate tabular-nums">{syncLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={!isOnline || isSyncing}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>Eşitle</span>
                </button>
              </div>

              {syncError && (
                <p className="mt-2 rounded-lg bg-red-100/90 px-2.5 py-2 text-xs text-red-800 dark:bg-red-950/50 dark:text-red-200">
                  {syncError}
                </p>
              )}

              {!hasDriveToken && (
                <button
                  type="button"
                  onClick={onReconnectDrive}
                  disabled={isSigningIn || !isOnline}
                  className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-black/15 bg-white/75 px-3 text-xs font-semibold text-slate-900 transition-colors hover:bg-white disabled:opacity-60 dark:border-white/15 dark:bg-black/25 dark:text-indigo-50 dark:hover:bg-black/35"
                >
                  <span>
                    {isSigningIn
                      ? 'Drive bağlanıyor…'
                      : 'Google Drive’ı Bağla (AI Studio Dosyaları)'}
                  </span>
                </button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-indigo-50">
                    Yerel / Çevrimdışı Mod
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700/90 dark:text-indigo-100/80">
                    {promptCount} proje cihazınızda saklanıyor. Google
                    hesabınızla giriş yaptığınızda projeleriniz ve AI Studio
                    Drive dosyalarınız eşitlenir.
                  </p>
                </div>
                <CloudOff className="h-5 w-5 shrink-0 text-indigo-700 dark:text-sky-300" />
              </div>

              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-black/15 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-white/15 dark:bg-[#171A21] dark:text-white dark:hover:bg-[#1F242E]"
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
            </>
          )}
        </div>
      </section>

      {/* GitHub username source for automatic project feed */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#262B35] dark:bg-[#171A21]">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          GitHub Proje Kaynağı
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          AI Studio’dan GitHub’a aktardığınız depolar burada otomatik listelenir.
        </p>
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const val = String(fd.get('ghUser') || '').trim();
            if (val) onSaveGithubUsername(val);
          }}
        >
          <input
            name="ghUser"
            type="text"
            key={githubUsername}
            defaultValue={githubUsername}
            placeholder="ibrahimebrarakcakoyun"
            aria-label="GitHub kullanıcı adı"
            className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2C323E] dark:bg-[#0F1217] dark:text-white"
          />
          <button
            type="submit"
            className="min-h-[42px] shrink-0 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            Kaydet
          </button>
        </form>
      </section>

      <PWAInstallButton variant="card" />

      <UpdateCard update={updateInfo} onCheckNow={onCheckUpdate} />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#262B35] dark:bg-[#171A21]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Görünüm
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {theme === 'dark' ? 'Koyu tema' : 'Açık tema'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-[#2C323E] dark:bg-[#1F242E] dark:text-white"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4" />
                <span>Açık</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" />
                <span>Koyu</span>
              </>
            )}
          </button>
        </div>
      </section>

      <section className="divide-y divide-slate-200/80 rounded-2xl border border-slate-200 bg-white dark:divide-[#242933] dark:border-[#262B35] dark:bg-[#171A21]">
        <a
          href="https://aistudio.google.com/apps"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[52px] items-center justify-between px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#1D222C]"
        >
          <span>Google AI Studio Apps (Projeler)</span>
          <ExternalLink className="h-4 w-4 text-slate-400" />
        </a>
        <a
          href={`https://github.com/${encodeURIComponent(githubUsername)}?tab=repositories`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[52px] items-center justify-between px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#1D222C]"
        >
          <span>GitHub Depolarım (@{githubUsername})</span>
          <ExternalLink className="h-4 w-4 text-slate-400" />
        </a>
        <a
          href={folder?.webViewLink || 'https://drive.google.com/drive/my-drive'}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[52px] items-center justify-between px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#1D222C]"
        >
          <span>Google Drive klasörünü aç</span>
          <ExternalLink className="h-4 w-4 text-slate-400" />
        </a>
      </section>

      {user && (
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/50 dark:bg-[#171A21] dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <LogOut className="h-4 w-4" />
          <span>Çıkış Yap</span>
        </button>
      )}
    </div>
  );
};
