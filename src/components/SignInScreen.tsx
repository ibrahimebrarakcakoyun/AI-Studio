import React from 'react';
import {AlertCircle} from 'lucide-react';
import {PWAInstallButton} from './PWAInstallButton';

interface SignInScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const SignInScreen: React.FC<SignInScreenProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF9F5] text-slate-900 dark:bg-[#111317] dark:text-[#F3F4F6]">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-5 py-10 lg:flex-row lg:items-center lg:gap-14 lg:px-10">
        {/* Left: Calm brand & RenkNot color-card feel */}
        <div className="flex-1">
          <div className="mb-5 flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="Studio Cep"
              className="h-11 w-11 rounded-2xl border border-slate-200 dark:border-[#262B35]"
            />
            <span className="font-display text-xl font-bold tracking-tight">
              Studio Cep
            </span>
          </div>

          <h1 className="max-w-md text-balance font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Tüm AI notlarınız ve promptlarınız tek yerde, sade ve hızlı
          </h1>

          <p className="mt-3.5 max-w-md text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Google Drive’ınızdaki <strong>Google AI Studio</strong> promptlarını
            RenkNot sadeliğinde düzenleyin ve ücretsiz Gemini kotanızla cepten
            doğrudan çalıştırın.
          </p>

          {/* Subtle tactile color swatch strip */}
          <div
            aria-hidden="true"
            className="mt-7 grid max-w-sm grid-cols-3 gap-2.5"
          >
            <div className="overflow-hidden rounded-xl border border-[#F2E08A] bg-[#FFF6C2] dark:border-[#4A411E] dark:bg-[#2B2614]">
              <div className="h-1.5 bg-[#EAB308]" />
              <div className="p-2.5 text-xs font-medium text-slate-800 dark:text-amber-100">
                Drive Senkron
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#BCDDF8] bg-[#E3F2FD] dark:border-[#253C54] dark:bg-[#162433]">
              <div className="h-1.5 bg-[#38BDF8]" />
              <div className="p-2.5 text-xs font-medium text-slate-800 dark:text-sky-100">
                Ücretsiz Çalıştır
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#BDE6C8] bg-[#E5F7EA] dark:border-[#244632] dark:bg-[#162A1E]">
              <div className="h-1.5 bg-[#22C55E]" />
              <div className="p-2.5 text-xs font-medium text-slate-800 dark:text-emerald-100">
                Telefona Kur
              </div>
            </div>
          </div>
        </div>

        {/* Right: Simple clean Google sign-in card */}
        <div className="mt-9 w-full max-w-sm shrink-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#262B35] dark:bg-[#171A21] lg:mt-0">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Google ile başlayın
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            İzninizle Drive’daki prompt klasörünüz açılır; kota dolduğunda
            uygulama otomatik durup sürenin dolmasını bekler.
          </p>

          {notice && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAB308] disabled:opacity-60 dark:border-[#323947] dark:bg-[#1F242E] dark:text-[#F3F4F6] dark:hover:bg-[#272D3A]"
          >
            <svg
              className="h-5 w-5 shrink-0"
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
            <span>{isSigningIn ? 'Bağlanıyor…' : 'Google ile Giriş Yap'}</span>
          </button>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-[#242933]">
            <PWAInstallButton variant="inline" />
            <a
              href="https://aistudio.google.com/prompts/new_chat"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
            >
              AI Studio’yu aç
            </a>
          </div>
        </div>
      </main>
    </div>
  );
};
