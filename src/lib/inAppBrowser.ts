import {isSafeHttpUrl} from './projectsStore';

interface NativeSystemUIBridge {
  openInAppUrl?: (url: string, title: string, isDark: boolean) => boolean | void;
}

const GOOGLE_NON_EMBEDDABLE_HOSTS = [
  'aistudio.google.com',
  'accounts.google.com',
  'drive.google.com',
  'docs.google.com',
  'console.firebase.google.com',
  'console.cloud.google.com',
  'mail.google.com',
];

export function isNonEmbeddableGoogleUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return GOOGLE_NON_EMBEDDABLE_HOSTS.some(
      (blocked) => host === blocked || host.endsWith(`.${blocked}`),
    );
  } catch {
    return false;
  }
}

export function hasNativeInAppBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (window as unknown as {StudioCepSystemUI?: NativeSystemUIBridge})
    .StudioCepSystemUI;
  return typeof bridge?.openInAppUrl === 'function';
}

/**
 * Attempts to open a URL inside the native Android APK shell
 * (themed Chrome Custom Tab for Google services so sign-in works cleanly,
 * or fullscreen in-app WebView dialog for other websites).
 * Returns true if handled natively inside the Android app.
 */
export function tryOpenNativeInAppUrl(
  url: string,
  title: string,
  isDark: boolean,
): boolean {
  if (!isSafeHttpUrl(url) || typeof window === 'undefined') return false;
  const bridge = (window as unknown as {StudioCepSystemUI?: NativeSystemUIBridge})
    .StudioCepSystemUI;
  if (typeof bridge?.openInAppUrl !== 'function') return false;
  try {
    const handled = bridge.openInAppUrl(url, title, isDark);
    return handled !== false;
  } catch {
    return false;
  }
}

export interface InAppViewerTarget {
  url: string;
  title: string;
}
