import React from 'react';
import {User} from 'firebase/auth';
import {ExternalLink, LogOut, Moon, Sun} from 'lucide-react';
import {DriveFileItem, ThemeMode} from '../types/studio';
import {UpdateCheckResult} from '../lib/appUpdater';
import {PWAInstallButton} from './PWAInstallButton';
import {UpdateCard} from './UpdateCard';

interface AccountPanelProps {
  user: User;
  folder: DriveFileItem | null;
  promptCount: number;
  theme: ThemeMode;
  updateInfo: UpdateCheckResult;
  onCheckUpdate: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export const AccountPanel: React.FC<AccountPanelProps> = ({
  user,
  folder,
  promptCount,
  theme,
  updateInfo,
  onCheckUpdate,
  onToggleTheme,
  onSignOut,
}) => {
  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-5">
      {/* Warm simple profile card */}
      <section className="overflow-hidden rounded-2xl border border-[#F2E08A] bg-[#FFF6C2] dark:border-[#4A411E] dark:bg-[#2B2614]">
        <div className="h-1.5 bg-[#EAB308]" />
        <div className="flex items-center gap-3.5 p-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Google profili'}
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-full border border-black/10 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 font-display text-lg font-bold text-white">
              {(user.displayName || user.email || 'G').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-base font-bold text-slate-900 dark:text-amber-50">
              {user.displayName || 'Google Hesabı'}
            </h2>
            <p className="truncate text-xs text-slate-700/85 dark:text-amber-100/80">
              {user.email}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-800/85 tabular-nums dark:text-amber-100/90">
              {promptCount} not · {folder ? 'Drive bağlı' : 'Tüm Drive modu'}
            </p>
          </div>
        </div>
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
          href="https://aistudio.google.com/prompts/new_chat"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[52px] items-center justify-between px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#1D222C]"
        >
          <span>Google AI Studio’yu aç</span>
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

      <button
        type="button"
        onClick={onSignOut}
        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/50 dark:bg-[#171A21] dark:text-red-400 dark:hover:bg-red-950/30"
      >
        <LogOut className="h-4 w-4" />
        <span>Çıkış Yap</span>
      </button>
    </div>
  );
};
