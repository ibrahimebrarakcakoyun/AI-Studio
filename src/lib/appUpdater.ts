export const GITHUB_REPO = 'ibrahimebrarakcakoyun/AI-Studio';
export const RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;

const rawVersion = String(import.meta.env.VITE_APP_VERSION || '1.0.0').trim();
const rawCode = Number(import.meta.env.VITE_APP_VERSION_CODE || 0);

export const CURRENT_APP_VERSION = rawVersion.replace(/^v/i, '') || '1.0.0';
export const CURRENT_VERSION_CODE =
  Number.isFinite(rawCode) && rawCode > 0 ? Math.floor(rawCode) : 0;

export type UpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'up_to_date'
  | 'no_release'
  | 'error';

export interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

export interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export interface UpdateCheckResult {
  state: UpdateState;
  latestVersion?: string;
  releaseName?: string;
  releaseNotes?: string;
  publishedAt?: string;
  downloadUrl?: string;
  releaseUrl?: string;
  apkName?: string;
  apkSizeBytes?: number;
  errorMessage?: string;
  checkedAt: number;
}

export function isSafeGitHubUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host === 'api.github.com' ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

function parseVersionParts(version: string): number[] {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0];
  return cleaned
    .split('.')
    .map((part) => Number(part.replace(/[^\d]/g, '')))
    .map((n) => (Number.isFinite(n) ? n : 0));
}

export function isReleaseNewer(
  latestTag: string,
  currentVersion = CURRENT_APP_VERSION,
  currentCode = CURRENT_VERSION_CODE,
): boolean {
  const latestParts = parseVersionParts(latestTag);
  const currentParts = parseVersionParts(currentVersion);

  // Single-number tag such as "v12" compared directly against build number
  if (latestParts.length === 1 && currentCode > 0) {
    return latestParts[0] > currentCode;
  }

  const maxLen = Math.max(latestParts.length, currentParts.length);
  for (let i = 0; i < maxLen; i++) {
    const a = latestParts[i] ?? 0;
    const b = currentParts[i] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }

  return false;
}

export function formatReleaseDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatApkSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export async function checkForAppUpdate(
  signal?: AbortSignal,
): Promise<UpdateCheckResult> {
  try {
    const response = await fetch(RELEASES_API_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
      signal,
    });

    if (response.status === 404) {
      return {
        state: 'no_release',
        releaseUrl: RELEASES_PAGE_URL,
        checkedAt: Date.now(),
      };
    }

    if (response.status === 403 || response.status === 429) {
      return {
        state: 'error',
        errorMessage: 'GitHub istek limitine ulaşıldı. Biraz sonra tekrar deneyin.',
        releaseUrl: RELEASES_PAGE_URL,
        checkedAt: Date.now(),
      };
    }

    if (!response.ok) {
      return {
        state: 'error',
        errorMessage: `Güncelleme sunucusu yanıt vermedi (${response.status}).`,
        releaseUrl: RELEASES_PAGE_URL,
        checkedAt: Date.now(),
      };
    }

    const data = (await response.json()) as GitHubReleasePayload;
    const latestTag = String(data.tag_name || data.name || '').trim();
    if (!latestTag) {
      return {
        state: 'no_release',
        releaseUrl: RELEASES_PAGE_URL,
        checkedAt: Date.now(),
      };
    }

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const apkAsset = assets.find(
      (asset) =>
        typeof asset.name === 'string' &&
        asset.name.toLowerCase().endsWith('.apk') &&
        isSafeGitHubUrl(asset.browser_download_url),
    );

    const safeReleaseUrl = isSafeGitHubUrl(data.html_url)
      ? data.html_url
      : RELEASES_PAGE_URL;
    const safeDownloadUrl =
      apkAsset && isSafeGitHubUrl(apkAsset.browser_download_url)
        ? apkAsset.browser_download_url
        : safeReleaseUrl;

    const hasNewVersion = isReleaseNewer(latestTag);

    return {
      state: hasNewVersion ? 'available' : 'up_to_date',
      latestVersion: latestTag.replace(/^v/i, ''),
      releaseName: data.name || latestTag,
      releaseNotes: typeof data.body === 'string' ? data.body.trim() : '',
      publishedAt: data.published_at,
      downloadUrl: safeDownloadUrl,
      releaseUrl: safeReleaseUrl,
      apkName: apkAsset?.name,
      apkSizeBytes: apkAsset?.size,
      checkedAt: Date.now(),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return {
      state: 'error',
      errorMessage: 'Güncelleme kontrol edilemedi. İnternet bağlantınızı kontrol edin.',
      releaseUrl: RELEASES_PAGE_URL,
      checkedAt: Date.now(),
    };
  }
}

export type ApkDownloadPhase =
  | 'idle'
  | 'downloading'
  | 'permission_required'
  | 'installing'
  | 'ready_to_install'
  | 'error';

export interface ApkDownloadState {
  phase: ApkDownloadPhase;
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  message?: string;
}

export const INITIAL_APK_DOWNLOAD_STATE: ApkDownloadState = {
  phase: 'idle',
  progress: 0,
  downloadedBytes: 0,
  totalBytes: 0,
};

interface NativeApkUpdateBridge {
  downloadAndInstallApk?: (url: string, fileName: string) => boolean;
  cancelApkDownload?: () => void;
  canInstallApk?: () => boolean;
  openInstallPermissionSettings?: () => boolean;
  installDownloadedApk?: () => boolean;
}

function getNativeApkBridge(): NativeApkUpdateBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as {StudioCepSystemUI?: NativeApkUpdateBridge})
    .StudioCepSystemUI;
}

export function hasNativeApkInstaller(): boolean {
  const bridge = getNativeApkBridge();
  return typeof bridge?.downloadAndInstallApk === 'function';
}

export function isDirectApkUrl(raw?: string): boolean {
  if (!raw || !isSafeGitHubUrl(raw)) return false;
  try {
    const pathname = new URL(raw).pathname.toLowerCase();
    return pathname.endsWith('.apk');
  } catch {
    return false;
  }
}

export function startInAppApkUpdate(
  url: string,
  apkName?: string,
): 'native' | 'web_download' | 'invalid' {
  if (!isSafeGitHubUrl(url)) return 'invalid';
  const safeName = (apkName || 'StudioCep.apk').replace(/[^a-zA-Z0-9._-]/g, '_');
  const finalName = safeName.toLowerCase().endsWith('.apk')
    ? safeName
    : `${safeName}.apk`;

  const bridge = getNativeApkBridge();
  if (typeof bridge?.downloadAndInstallApk === 'function') {
    try {
      const ok = bridge.downloadAndInstallApk(url, finalName);
      if (ok) return 'native';
    } catch {
      // fall through to direct anchor download
    }
  }

  // Web/PWA fallback: trigger direct download without opening a separate page/tab
  if (typeof document !== 'undefined') {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = finalName;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(() => anchor.remove(), 1000);
    return 'web_download';
  }
  return 'invalid';
}

export function cancelInAppApkDownload(): void {
  try {
    getNativeApkBridge()?.cancelApkDownload?.();
  } catch {
    // ignore outside native Android shell
  }
}

export function installReadyApk(): boolean {
  try {
    return Boolean(getNativeApkBridge()?.installDownloadedApk?.());
  } catch {
    return false;
  }
}

export function openInstallPermissionSettings(): boolean {
  try {
    return Boolean(getNativeApkBridge()?.openInstallPermissionSettings?.());
  } catch {
    return false;
  }
}

export function subscribeApkUpdateEvents(
  listener: (state: ApkDownloadState) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<Partial<ApkDownloadState>>).detail;
    if (!detail || typeof detail.phase !== 'string') return;
    const progressRaw = Number(detail.progress ?? 0);
    const downloadedRaw = Number(detail.downloadedBytes ?? 0);
    const totalRaw = Number(detail.totalBytes ?? 0);
    listener({
      phase: detail.phase as ApkDownloadPhase,
      progress: Number.isFinite(progressRaw)
        ? Math.max(0, Math.min(100, Math.round(progressRaw)))
        : 0,
      downloadedBytes: Number.isFinite(downloadedRaw) ? Math.max(0, downloadedRaw) : 0,
      totalBytes: Number.isFinite(totalRaw) ? Math.max(0, totalRaw) : 0,
      message: typeof detail.message === 'string' ? detail.message : undefined,
    });
  };
  window.addEventListener('studiocep:apk-update', handler);
  return () => window.removeEventListener('studiocep:apk-update', handler);
}

