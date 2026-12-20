import {GITHUB_REPO} from './appUpdater';

export const DEFAULT_GITHUB_USERNAME = GITHUB_REPO.split('/')[0] || 'ibrahimebrarakcakoyun';
const GITHUB_USER_KEY = 'studio_cep_github_username_v1';
const GITHUB_REPOS_CACHE_KEY = 'studio_cep_github_repos_v1';

export interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepage: string;
  language: string;
  updatedAt: string;
  pushedAt: string;
  stargazersCount: number;
  isPrivate: boolean;
  isArchived: boolean;
  defaultBranch: string;
}

export interface RepoLatestRelease {
  tagName: string;
  name: string;
  releaseUrl: string;
  apkDownloadUrl?: string;
  apkName?: string;
  apkSizeBytes?: number;
  publishedAt?: string;
}

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeHttpsUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeGitHubUsername(raw?: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/^@/, '')
    .split('/')[0]
    .replace(/[^a-zA-Z0-9-]/g, '');
  return cleaned || DEFAULT_GITHUB_USERNAME;
}

export function loadGitHubUsername(): string {
  try {
    const saved = localStorage.getItem(GITHUB_USER_KEY);
    return normalizeGitHubUsername(saved || DEFAULT_GITHUB_USERNAME);
  } catch {
    return DEFAULT_GITHUB_USERNAME;
  }
}

export function saveGitHubUsername(username: string): string {
  const normalized = normalizeGitHubUsername(username);
  try {
    localStorage.setItem(GITHUB_USER_KEY, normalized);
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

export function loadCachedGitHubRepos(): {username: string; repos: GitHubRepoItem[]; fetchedAt: number} | null {
  try {
    const raw = localStorage.getItem(GITHUB_REPOS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      username?: string;
      repos?: unknown[];
      fetchedAt?: number;
    };
    if (!parsed || !Array.isArray(parsed.repos)) return null;
    const repos = parsed.repos.filter(
      (r): r is GitHubRepoItem =>
        Boolean(r) &&
        typeof r === 'object' &&
        typeof (r as GitHubRepoItem).fullName === 'string' &&
        isSafeHttpsUrl((r as GitHubRepoItem).htmlUrl),
    );
    return {
      username: normalizeGitHubUsername(parsed.username),
      repos,
      fetchedAt: typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0,
    };
  } catch {
    return null;
  }
}

function saveCachedGitHubRepos(username: string, repos: GitHubRepoItem[]): void {
  try {
    localStorage.setItem(
      GITHUB_REPOS_CACHE_KEY,
      JSON.stringify({username, repos, fetchedAt: Date.now()}),
    );
  } catch {
    // ignore storage quota errors
  }
}

interface RawGitHubRepo {
  id?: number;
  name?: string;
  full_name?: string;
  description?: string | null;
  html_url?: string;
  homepage?: string | null;
  language?: string | null;
  updated_at?: string;
  pushed_at?: string;
  stargazers_count?: number;
  private?: boolean;
  archived?: boolean;
  default_branch?: string;
}

export async function fetchGitHubRepos(
  username: string,
  signal?: AbortSignal,
): Promise<GitHubRepoItem[]> {
  const safeUser = normalizeGitHubUsername(username);
  const res = await fetch(
    `https://api.github.com/users/${encodeURIComponent(safeUser)}/repos?sort=pushed&direction=desc&per_page=30`,
    {
      headers: {Accept: 'application/vnd.github+json'},
      signal,
    },
  );

  if (res.status === 404) {
    throw new Error(`“${safeUser}” GitHub kullanıcısı bulunamadı.`);
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error('GitHub istek limitine ulaşıldı. Biraz sonra tekrar deneyin.');
  }
  if (!res.ok) {
    throw new Error(`GitHub depoları alınamadı (${res.status}).`);
  }

  const data = (await res.json()) as RawGitHubRepo[];
  const repos: GitHubRepoItem[] = (Array.isArray(data) ? data : [])
    .filter((r) => r && typeof r.full_name === 'string' && isSafeHttpsUrl(r.html_url))
    .map((r) => ({
      id: typeof r.id === 'number' ? r.id : Math.floor(Math.random() * 1e9),
      name: String(r.name || ''),
      fullName: String(r.full_name || ''),
      description: typeof r.description === 'string' ? r.description.trim() : '',
      htmlUrl: String(r.html_url || ''),
      homepage: typeof r.homepage === 'string' && isSafeHttpUrl(r.homepage) ? r.homepage.trim() : '',
      language: typeof r.language === 'string' ? r.language : '',
      updatedAt: String(r.updated_at || r.pushed_at || new Date().toISOString()),
      pushedAt: String(r.pushed_at || r.updated_at || new Date().toISOString()),
      stargazersCount: typeof r.stargazers_count === 'number' ? r.stargazers_count : 0,
      isPrivate: Boolean(r.private),
      isArchived: Boolean(r.archived),
      defaultBranch: typeof r.default_branch === 'string' ? r.default_branch : 'main',
    }));

  saveCachedGitHubRepos(safeUser, repos);
  return repos;
}

export async function fetchRepoLatestRelease(
  fullName: string,
  signal?: AbortSignal,
): Promise<RepoLatestRelease | null> {
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9._-]+$/.test(fullName)) return null;
  const res = await fetch(
    `https://api.github.com/repos/${fullName}/releases/latest`,
    {
      headers: {Accept: 'application/vnd.github+json'},
      cache: 'no-store',
      signal,
    },
  );
  if (res.status === 404 || !res.ok) return null;

  const data = (await res.json()) as {
    tag_name?: string;
    name?: string;
    html_url?: string;
    published_at?: string;
    assets?: Array<{name?: string; browser_download_url?: string; size?: number}>;
  };

  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apk = assets.find(
    (a) =>
      typeof a.name === 'string' &&
      a.name.toLowerCase().endsWith('.apk') &&
      isSafeHttpsUrl(a.browser_download_url),
  );

  const releaseUrl = isSafeHttpsUrl(data.html_url)
    ? String(data.html_url)
    : `https://github.com/${fullName}/releases`;

  return {
    tagName: String(data.tag_name || data.name || ''),
    name: String(data.name || data.tag_name || ''),
    releaseUrl,
    apkDownloadUrl: apk?.browser_download_url,
    apkName: apk?.name,
    apkSizeBytes: apk?.size,
    publishedAt: data.published_at,
  };
}
