import {useCallback, useEffect, useRef, useState} from 'react';
import {User} from 'firebase/auth';
import {
  HardDrive,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import {
  clearAccessToken,
  describeAuthError,
  getAuthErrorCode,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebase';
import {syncAndroidSystemBars} from './lib/systemBars';
import {
  InAppViewerTarget,
  tryOpenNativeInAppUrl,
} from './lib/inAppBrowser';
import {InAppViewerModal} from './components/InAppViewerModal';
import {
  fetchCloudPreferences,
  saveCloudPreferences,
} from './lib/cloudSyncRepo';
import {
  DriveAuthError,
  createAIStudioFolder,
  downloadFileContent,
  findAIStudioFolder,
  findAppletAccessHistoryFile,
  listAppletFilesInDrive,
  listPromptFilesInFolder,
  updateFileMetadata,
} from './lib/driveApi';
import {
  ParsedAIStudioApplet,
  isAppletAccessHistoryFile,
  loadCachedDriveApplets,
  loadStarredAppletIds,
  parseAppletAccessHistory,
  saveCachedDriveApplets,
  saveStarredAppletIds,
} from './lib/appletHistory';
import {
  AppTab,
  DriveFileItem,
  PendingConfirmation,
  ThemeMode,
} from './types/studio';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PromptListPanel} from './components/PromptListPanel';
import {HistoryScreen} from './components/HistoryScreen';
import {AccountPanel} from './components/AccountPanel';
import {ProjectFormValues, ProjectModal} from './components/ProjectModal';
import {
  ProjectDetailModal,
  UnifiedProjectView,
} from './components/ProjectDetailModal';
import {ConfirmDialog} from './components/ConfirmDialog';
import {UpdateBanner} from './components/UpdateBanner';
import {
  ApkDownloadState,
  INITIAL_APK_DOWNLOAD_STATE,
  RELEASES_PAGE_URL,
  UpdateCheckResult,
  cancelInAppApkDownload,
  checkForAppUpdate,
  installReadyApk,
  openInstallPermissionSettings,
  startInAppApkUpdate,
  subscribeApkUpdateEvents,
} from './lib/appUpdater';
import {
  AI_STUDIO_APPS_URL,
  StudioProjectRecord,
  createProjectId,
  deleteCloudProject,
  fetchCloudProjects,
  isSafeHttpUrl,
  loadLocalProjects,
  removeLocalProject,
  saveLocalProjects,
  upsertCloudProject,
  upsertLocalProject,
} from './lib/projectsStore';
import {NoteColorId, loadNoteColorMap} from './lib/noteColors';

const THEME_KEY = 'studio_cep_theme';
const VIEW_MODE_KEY = 'studio_cep_view_mode';

function StudioApp() {
  const isOnline = useOnlineStatus();

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Auth session state
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);

  // Cloud sync status
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncInFlightRef = useRef(false);
  const themeRef = useRef<ThemeMode>(theme);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  // Navigation (3 clean tabs: Uygulamalarım, Drive, Ayarlar)
  const [mobileTab, setMobileTab] = useState<AppTab>('prompts');

  // Drive library state
  const [folder, setFolder] = useState<DriveFileItem | null>(null);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [allDriveMode, setAllDriveMode] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const viewModeRef = useRef<'grid' | 'list'>(viewMode);
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);
  const [colorMap] = useState<Record<string, NoteColorId>>(() =>
    loadNoteColorMap(),
  );
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);

  // Google AI Studio My apps (applet_access_history.json) & synced shortcuts
  const [driveApplets, setDriveApplets] = useState<ParsedAIStudioApplet[]>([]);
  const [starredAppletIds, setStarredAppletIds] = useState<string[]>([]);
  const userUidRef = useRef<string | null>(null);
  useEffect(() => {
    const uid = user?.uid ?? null;
    userUidRef.current = uid;
    if (uid) {
      setDriveApplets(loadCachedDriveApplets(uid));
      setStarredAppletIds(loadStarredAppletIds(uid));
    } else {
      setDriveApplets([]);
      setStarredAppletIds([]);
    }
  }, [user?.uid]);

  const [customProjects, setCustomProjects] = useState<StudioProjectRecord[]>(() =>
    loadLocalProjects(),
  );
  const customProjectsRef = useRef<StudioProjectRecord[]>(customProjects);
  useEffect(() => {
    customProjectsRef.current = customProjects;
  }, [customProjects]);

  // Modals & UI feedback
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<StudioProjectRecord | null>(null);
  const [projectInitialValues, setProjectInitialValues] =
    useState<Partial<ProjectFormValues> | null>(null);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [selectedProject, setSelectedProject] = useState<UnifiedProjectView | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirmation | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);
  const [inAppTarget, setInAppTarget] = useState<InAppViewerTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // In-app Android APK updater
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult>({
    state: 'idle',
    checkedAt: 0,
  });
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [apkDownload, setApkDownload] = useState<ApkDownloadState>(
    INITIAL_APK_DOWNLOAD_STATE,
  );
  const updateAbortRef = useRef<AbortController | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const handleOpenInAppUrl = useCallback(
    (url: string, title: string) => {
      if (!isSafeHttpUrl(url)) {
        showToast('Geçersiz veya güvensiz bağlantı.');
        return;
      }
      if (tryOpenNativeInAppUrl(url, title, theme === 'dark')) {
        return;
      }
      setInAppTarget({url, title});
    },
    [theme, showToast],
  );

  const handleOpenDriveFile = useCallback(
    (file: DriveFileItem) => {
      const targetUrl =
        file.webViewLink && isSafeHttpUrl(file.webViewLink)
          ? file.webViewLink
          : `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view`;
      handleOpenInAppUrl(targetUrl, file.name);
    },
    [handleOpenInAppUrl],
  );

  const handleCopyText = useCallback(
    async (text: string, customMessage?: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(customMessage || `“${text}” panoya kopyalandı.`);
      } catch {
        showToast(customMessage || text);
      }
    },
    [showToast],
  );

  // Apply Tailwind v4 dark class & sync Android status/navigation bars
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
    syncAndroidSystemBars(theme === 'dark');
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    showToast('Drive oturum süresi doldu. Projeleriniz bulutta ve cihazda güvende.');
  }, [showToast]);

  const handleSaveCustomProject = async (
    values: ProjectFormValues,
    existingId?: string,
  ) => {
    setIsSavingProject(true);
    try {
      const now = Date.now();
      const prev = existingId
        ? customProjectsRef.current.find((p) => p.id === existingId)
        : undefined;
      const record: StudioProjectRecord = {
        id: existingId || createProjectId('app'),
        name: values.name,
        description: values.description,
        kind: values.kind,
        aiStudioUrl: values.aiStudioUrl || AI_STUDIO_APPS_URL,
        githubUrl: prev?.githubUrl,
        githubFullName: prev?.githubFullName,
        liveUrl: values.liveUrl || undefined,
        apkUrl: prev?.apkUrl,
        colorId: values.colorId,
        starred: prev?.starred ?? false,
        createdAtMs: prev?.createdAtMs ?? now,
        updatedAtMs: now,
        syncStatus: user && isOnline ? 'pending_upsert' : 'local_only',
      };

      setCustomProjects((list) => upsertLocalProject(list, record));
      if (user && isOnline) {
        try {
          await upsertCloudProject(user.uid, record, Boolean(prev));
          setCustomProjects((list) =>
            upsertLocalProject(list, {...record, syncStatus: 'synced'}),
          );
        } catch {
          // Keep queued locally if cloud write fails temporarily
        }
      }

      setProjectModalOpen(false);
      setEditingProject(null);
      setProjectInitialValues(null);
      setSelectedProject(null);
      showToast(prev ? 'Uygulama güncellendi.' : 'Uygulama eklendi.');
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleToggleProjectStar = useCallback(
    (record: StudioProjectRecord) => {
      const updated: StudioProjectRecord = {
        ...record,
        starred: !record.starred,
        updatedAtMs: Date.now(),
        syncStatus: user && isOnline ? 'pending_upsert' : 'local_only',
      };
      setCustomProjects((list) => upsertLocalProject(list, updated));
      setSelectedProject((curr) =>
        curr && curr.customRecord?.id === record.id
          ? {...curr, starred: updated.starred, customRecord: updated}
          : curr,
      );
      if (user && isOnline) {
        void upsertCloudProject(user.uid, updated, true)
          .then(() => {
            setCustomProjects((list) =>
              upsertLocalProject(list, {...updated, syncStatus: 'synced'}),
            );
          })
          .catch(() => {});
      }
    },
    [isOnline, user],
  );

  const requestDeleteCustomProject = (record: StudioProjectRecord) => {
    setConfirmState({
      title: 'Uygulama kaldırılsın mı?',
      description: `“${record.name}” kısayolu kaldırılacak (Google AI Studio’daki asıl uygulama silinmez).`,
      confirmLabel: 'Kaldır',
      tone: 'danger',
      action: async () => {
        if (user && isOnline) {
          await deleteCloudProject(user.uid, record.id).catch(() => {});
        }
        setCustomProjects((list) => removeLocalProject(list, record.id));
        setSelectedProject(null);
        showToast('Uygulama kaldırıldı.');
      },
    });
  };

  const handleToggleAppletStar = useCallback((appletId: string) => {
    setStarredAppletIds((prev) => {
      const next = prev.includes(appletId)
        ? prev.filter((id) => id !== appletId)
        : [...prev, appletId];
      saveStarredAppletIds(userUidRef.current, next);
      return next;
    });
    setSelectedProject((prev) =>
      prev && prev.driveAppletId === appletId
        ? {...prev, starred: !prev.starred}
        : prev,
    );
  }, []);

  const loadDriveLibrary = useCallback(
    async (activeToken: string, useAllDrive = allDriveMode) => {
      setIsLoadingFiles(true);
      setFilesError(null);
      try {
        const aiFolder = await findAIStudioFolder(activeToken);
        setFolder(aiFolder);
        const [list, globalApplets, historyFallback] = await Promise.all([
          listPromptFilesInFolder(activeToken, aiFolder?.id ?? null, {
            allDrivePrompts: useAllDrive,
          }),
          listAppletFilesInDrive(activeToken).catch(() => [] as DriveFileItem[]),
          findAppletAccessHistoryFile(activeToken, aiFolder?.id ?? null).catch(() => null),
        ]);

        const byId = new Map<string, DriveFileItem>();
        for (const item of list) byId.set(item.id, item);
        for (const ap of globalApplets) {
          if (!byId.has(ap.id)) byId.set(ap.id, ap);
        }
        setFiles(Array.from(byId.values()));

        const historyFile =
          list.find((f) => isAppletAccessHistoryFile(f)) ?? historyFallback;
        if (historyFile) {
          try {
            const rawHistory = await downloadFileContent(
              activeToken,
              historyFile.id,
              historyFile.mimeType,
            );
            const parsedApplets = parseAppletAccessHistory(rawHistory);
            setDriveApplets(parsedApplets);
            saveCachedDriveApplets(userUidRef.current, parsedApplets);
          } catch {
            // Keep cached applets if reading history fails transiently
          }
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
          return;
        }
        setFilesError(
          err instanceof Error
            ? err.message
            : 'Google Drive dosyaları yüklenemedi.',
        );
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [allDriveMode, handleAuthExpired],
  );

  const syncWithCloud = useCallback(
    async (uid: string, opts?: {silent?: boolean}) => {
      if (!isOnline || syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setIsSyncing(true);
      setSyncError(null);
      try {
        // 1) Sync saved AI Studio app shortcuts
        try {
          const remoteProjects = await fetchCloudProjects(uid);
          const remoteIds = new Set(remoteProjects.map((rp) => rp.id));
          let workingProjects = [...customProjectsRef.current];
          for (const p of workingProjects) {
            if (p.syncStatus === 'pending_upsert' || p.syncStatus === 'local_only') {
              await upsertCloudProject(
                uid,
                {...p, syncStatus: 'synced'},
                remoteIds.has(p.id),
              );
              workingProjects = upsertLocalProject(workingProjects, {
                ...p,
                syncStatus: 'synced',
              });
            }
          }
          const mergedMap = new Map<string, StudioProjectRecord>();
          for (const rp of remoteProjects) mergedMap.set(rp.id, rp);
          for (const lp of workingProjects) {
            const existing = mergedMap.get(lp.id);
            if (!existing || lp.updatedAtMs > existing.updatedAtMs) {
              mergedMap.set(lp.id, lp);
            }
          }
          const mergedProjects = Array.from(mergedMap.values()).sort(
            (a, b) => b.updatedAtMs - a.updatedAtMs,
          );
          saveLocalProjects(mergedProjects);
          setCustomProjects(mergedProjects);
        } catch {
          // Keep local projects working if Firestore is temporarily unreachable
        }

        // 2) Sync theme & view mode preferences
        const remotePrefs = await fetchCloudPreferences(uid).catch(() => null);
        if (remotePrefs) {
          setTheme(remotePrefs.theme);
          setViewMode(remotePrefs.viewMode);
        } else {
          void saveCloudPreferences(uid, themeRef.current, viewModeRef.current).catch(
            () => {},
          );
        }

        setLastSyncedAt(Date.now());
        if (!opts?.silent) {
          showToast('Bulut ile eşitlendi.');
        }
      } catch {
        setSyncError('Bulut eşitlemesi tamamlanamadı. Uygulamalarınız cihazda güvende.');
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [isOnline, showToast],
  );

  // Initialize Firebase Auth
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setAuthError(null);
        setAuthErrorCode(null);
      },
      () => {
        setUser(null);
        setToken(null);
      },
      (err) => {
        const msg = describeAuthError(err);
        const code = getAuthErrorCode(err);
        setAuthError(msg);
        setAuthErrorCode(code || null);
      },
    );
    return unsubscribe;
  }, []);

  // Load Drive files once token is ready
  useEffect(() => {
    if (user && token && isOnline) {
      void loadDriveLibrary(token, allDriveMode);
    }
  }, [user, token, isOnline, allDriveMode, loadDriveLibrary]);

  // Auto-sync Firestore projects & prefs when signed in and online
  useEffect(() => {
    if (user && isOnline) {
      void syncWithCloud(user.uid, {silent: true});
    }
  }, [user, isOnline, syncWithCloud]);

  // Check GitHub Releases once on launch
  const runUpdateCheck = useCallback(async (showCheckingState: boolean) => {
    updateAbortRef.current?.abort();
    const controller = new AbortController();
    updateAbortRef.current = controller;

    if (showCheckingState) {
      setUpdateInfo((prev) => ({...prev, state: 'checking'}));
    }

    try {
      const result = await checkForAppUpdate(controller.signal);
      if (controller.signal.aborted) return;
      setUpdateInfo(result);
      if (result.state === 'available') {
        setUpdateBannerDismissed(false);
      }
    } catch {
      // Ignore abort errors
    } finally {
      if (updateAbortRef.current === controller) {
        updateAbortRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void runUpdateCheck(false);
    return () => {
      updateAbortRef.current?.abort();
    };
  }, [runUpdateCheck]);

  useEffect(() => {
    return subscribeApkUpdateEvents((nextState) => {
      setApkDownload(nextState);
      if (nextState.phase === 'error' && nextState.message) {
        showToast(nextState.message);
      } else if (nextState.phase === 'permission_required') {
        showToast('Kurulum için “Bilinmeyen uygulamaları yükle” izni verin.');
      }
    });
  }, [showToast]);

  const handleStartApkUpdate = useCallback(() => {
    const targetUrl = updateInfo.downloadUrl;
    if (!targetUrl || !targetUrl.toLowerCase().endsWith('.apk')) {
      handleOpenInAppUrl(updateInfo.releaseUrl || RELEASES_PAGE_URL, 'Sürüm İndir');
      return;
    }
    const mode = startInAppApkUpdate(targetUrl, updateInfo.apkName);
    if (mode === 'native') {
      setApkDownload({
        phase: 'downloading',
        progress: 0,
        downloadedBytes: 0,
        totalBytes: updateInfo.apkSizeBytes ?? 0,
      });
    } else if (mode === 'web_download') {
      showToast('APK doğrudan indiriliyor…');
    } else {
      showToast('Geçerli bir indirme bağlantısı bulunamadı.');
    }
  }, [updateInfo, handleOpenInAppUrl, showToast]);

  const handleCancelApkUpdate = useCallback(() => {
    cancelInAppApkDownload();
    setApkDownload(INITIAL_APK_DOWNLOAD_STATE);
    showToast('İndirme iptal edildi.');
  }, [showToast]);

  const handleInstallReadyApk = useCallback(() => {
    const ok = installReadyApk();
    if (!ok) {
      showToast('Kurulum ekranı açılamadı. Tekrar indirmeyi deneyin.');
    }
  }, [showToast]);

  const handleOpenInstallPermission = useCallback(() => {
    const ok = openInstallPermissionSettings();
    if (!ok) {
      showToast('Ayarlar ekranı açılamadı. Uygulama ayarlarından izin verin.');
    }
  }, [showToast]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        showToast('Google hesabıyla giriş yapıldı.');
        if (isOnline) {
          void syncWithCloud(result.user.uid, {silent: false});
        }
      }
    } catch (err) {
      const msg = describeAuthError(err);
      const code = getAuthErrorCode(err);
      setAuthError(msg);
      setAuthErrorCode(code || null);
      showToast(
        code === 'auth/unauthorized-domain'
          ? '“localhost” Firebase Auth yetkili alan adlarına eklenmeli — çözüm adımları aşağıda.'
          : msg,
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setFiles([]);
    setFolder(null);
    setDriveApplets([]);
    setStarredAppletIds([]);
    setSelectedProject(null);
    showToast('Çıkış yapıldı.');
  };

  const requestToggleStar = (file: DriveFileItem) => {
    const nextStar = !file.starred;
    if (!token || !isOnline) {
      showToast('Yıldız güncellemek için Google Drive bağlantısı gerekli.');
      return;
    }

    setConfirmState({
      title: nextStar ? 'Yıldız eklensin mi?' : 'Yıldız kaldırılsın mı?',
      description: `“${file.name}” dosyası Google Drive’da ${
        nextStar ? 'yıldızlı olarak işaretlenecek' : 'yıldızlılardan çıkarılacak'
      }.`,
      confirmLabel: nextStar ? 'Yıldız Ekle' : 'Yıldızı Kaldır',
      tone: 'primary',
      action: async () => {
        try {
          const updated = await updateFileMetadata(token, file.id, {
            starred: nextStar,
          });
          setFiles((prev) =>
            prev.map((f) =>
              f.id === updated.id ? {...f, starred: updated.starred} : f,
            ),
          );
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          showToast('Yıldız güncellenemedi.');
        }
      },
    });
  };

  const handleCreateFolder = () => {
    if (!token || !isOnline) {
      showToast('Klasör oluşturmak için çevrimiçi Google Drive bağlantısı gerekli.');
      return;
    }
    setConfirmState({
      title: 'Google AI Studio klasörü oluşturulsun mu?',
      description:
        'Google Drive ana dizininizde “Google AI Studio” adlı yeni bir klasör oluşturulacak.',
      confirmLabel: 'Klasörü Oluştur',
      tone: 'primary',
      action: async () => {
        try {
          const created = await createAIStudioFolder(token);
          setFolder(created);
          setAllDriveMode(false);
          showToast('Google AI Studio klasörü oluşturuldu.');
          await loadDriveLibrary(token, false);
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          showToast('Klasör oluşturulamadı.');
        }
      },
    });
  };

  const runConfirmed = async () => {
    if (!confirmState) return;
    setIsConfirmBusy(true);
    try {
      await confirmState.action();
    } finally {
      setIsConfirmBusy(false);
      setConfirmState(null);
    }
  };

  const pendingSyncCount = customProjects.filter(
    (p) => p.syncStatus === 'pending_upsert' || p.syncStatus === 'local_only',
  ).length;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAF9F5] text-slate-900 dark:bg-[#111317] dark:text-[#F3F4F6]">
      {/* Non-overlapping Top App Bar */}
      <header className="pt-safe pl-safe pr-safe z-30 shrink-0 border-b border-slate-200/80 bg-[#FAF9F5] dark:border-[#222732] dark:bg-[#111317]">
        <div className="flex h-12 items-center justify-between gap-4 px-4">
          <div className="flex shrink-0 items-center gap-2">
            <img
              src="/pwa-192x192.png?v=2"
              alt=""
              width={26}
              height={26}
              referrerPolicy="no-referrer"
              className="h-[26px] w-[26px] rounded-lg object-cover ring-1 ring-sky-400/25"
            />
            <span className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
              Studio Cep
            </span>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-500 lg:flex dark:text-slate-400">
            <button
              type="button"
              onClick={() => setMobileTab('prompts')}
              className={`whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white ${
                mobileTab === 'prompts' ? 'font-semibold text-indigo-600 dark:text-sky-400' : ''
              }`}
            >
              Uygulamalarım
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('history')}
              className={`whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white ${
                mobileTab === 'history' ? 'font-semibold text-indigo-600 dark:text-sky-400' : ''
              }`}
            >
              Drive
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('account')}
              className={`whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white ${
                mobileTab === 'account' ? 'font-semibold text-indigo-600 dark:text-sky-400' : ''
              }`}
            >
              Ayarlar
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileTab(mobileTab === 'account' ? 'prompts' : 'account')}
              aria-label={user ? 'Ayarlar ve hesap' : 'Giriş yap ve ayarlar'}
              title={user ? user.email || 'Ayarlar' : 'Giriş yap'}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Hesap'}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full border border-black/10 object-cover"
                />
              ) : (
                <UserIcon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Dismissible launch update banner */}
      {!updateBannerDismissed && updateInfo.state === 'available' && (
        <UpdateBanner
          update={updateInfo}
          apkDownload={apkDownload}
          onStartUpdate={handleStartApkUpdate}
          onCancelUpdate={handleCancelApkUpdate}
          onInstallReady={handleInstallReadyApk}
          onOpenPermissionSettings={handleOpenInstallPermission}
          onDismiss={() => setUpdateBannerDismissed(true)}
        />
      )}

      {/* Main Content Area */}
      <main className="pl-safe pr-safe relative flex min-h-0 flex-1 overflow-hidden pb-[calc(60px+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {mobileTab === 'account' ? (
          <div className="studio-scroll flex-1 overflow-y-auto">
            <AccountPanel
              user={user}
              folder={folder}
              hasDriveToken={Boolean(token)}
              promptCount={
                files.filter((f) => !isAppletAccessHistoryFile(f)).length +
                (user ? Math.max(customProjects.length, driveApplets.length) : 0)
              }
              pendingSyncCount={pendingSyncCount}
              isOnline={isOnline}
              isSyncing={isSyncing}
              lastSyncedAt={lastSyncedAt}
              syncError={syncError}
              authError={authError}
              authErrorCode={authErrorCode}
              isSigningIn={isSigningIn}
              theme={theme}
              updateInfo={updateInfo}
              apkDownload={apkDownload}
              onSignIn={handleSignIn}
              onReconnectDrive={handleSignIn}
              onSyncNow={() => {
                if (user) void syncWithCloud(user.uid, {silent: false});
              }}
              onCheckUpdate={() => void runUpdateCheck(true)}
              onStartUpdate={handleStartApkUpdate}
              onCancelUpdate={handleCancelApkUpdate}
              onInstallReady={handleInstallReadyApk}
              onOpenPermissionSettings={handleOpenInstallPermission}
              onToggleTheme={() =>
                setTheme((t) => {
                  const next = t === 'dark' ? 'light' : 'dark';
                  if (user && isOnline) {
                    void saveCloudPreferences(user.uid, next, viewMode).catch(() => {});
                  }
                  return next;
                })
              }
              onSignOut={handleSignOut}
              onCopyDomain={(domain) => void handleCopyText(domain)}
              onClearAuthError={() => {
                setAuthError(null);
                setAuthErrorCode(null);
              }}
              onOpenSection={(section) => {
                setMobileTab(section === 'drive' ? 'history' : 'prompts');
              }}
              onOpenInAppUrl={handleOpenInAppUrl}
              onNotify={showToast}
            />
          </div>
        ) : mobileTab === 'history' ? (
          <div className="flex h-full w-full flex-col bg-[#FAF9F5] dark:bg-[#111317]">
            <HistoryScreen
              files={files}
              isSignedIn={Boolean(user)}
              hasDriveToken={Boolean(token)}
              hasFolder={Boolean(folder)}
              folderName={folder?.name ?? null}
              allDriveMode={allDriveMode}
              starredOnly={starredOnly}
              searchQuery={searchQuery}
              isLoading={isLoadingFiles}
              error={filesError}
              authError={authError}
              authErrorCode={authErrorCode}
              onSearchChange={setSearchQuery}
              onToggleStarredOnly={() => setStarredOnly((v) => !v)}
              onSetAllDriveMode={setAllDriveMode}
              onRefresh={() => {
                if (token && isOnline) void loadDriveLibrary(token, allDriveMode);
                if (user && isOnline) void syncWithCloud(user.uid, {silent: false});
              }}
              onConnectGoogle={handleSignIn}
              onCopyDomain={(domain) => void handleCopyText(domain)}
              onClearAuthError={() => {
                setAuthError(null);
                setAuthErrorCode(null);
              }}
              onOpenInAppUrl={handleOpenInAppUrl}
              onCreateFolder={handleCreateFolder}
              onSelectFile={handleOpenDriveFile}
              onToggleFileStar={requestToggleStar}
            />
          </div>
        ) : (
          <div className="flex h-full w-full flex-col bg-[#FAF9F5] dark:bg-[#111317]">
            <PromptListPanel
              isSignedIn={Boolean(user)}
              isSigningIn={isSigningIn}
              userEmail={user?.email ?? null}
              hasDriveToken={Boolean(token)}
              customProjects={customProjects}
              driveApplets={driveApplets}
              driveFiles={files}
              starredAppletIds={starredAppletIds}
              starredOnly={starredOnly}
              searchQuery={searchQuery}
              viewMode={viewMode}
              colorMap={colorMap}
              isLoading={isLoadingFiles}
              error={filesError}
              authError={authError}
              authErrorCode={authErrorCode}
              onSearchChange={setSearchQuery}
              onToggleViewMode={() =>
                setViewMode((m) => {
                  const next = m === 'grid' ? 'list' : 'grid';
                  if (user && isOnline) {
                    void saveCloudPreferences(user.uid, theme, next).catch(() => {});
                  }
                  return next;
                })
              }
              onToggleStarredOnly={() => setStarredOnly((v) => !v)}
              onOpenProject={setSelectedProject}
              onOpenDriveFile={handleOpenDriveFile}
              onToggleProjectStar={handleToggleProjectStar}
              onToggleAppletStar={handleToggleAppletStar}
              onToggleFileStar={requestToggleStar}
              onRefresh={() => {
                if (token && isOnline) void loadDriveLibrary(token, allDriveMode);
                if (user && isOnline) void syncWithCloud(user.uid, {silent: false});
              }}
              onConnectGoogle={handleSignIn}
              onCopyDomain={(domain) => void handleCopyText(domain)}
              onClearAuthError={() => {
                setAuthError(null);
                setAuthErrorCode(null);
              }}
              onCreateNewProject={() => {
                setEditingProject(null);
                setProjectInitialValues(null);
                setProjectModalOpen(true);
              }}
              onOpenInAppUrl={handleOpenInAppUrl}
            />
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (3 clean tabs) */}
      <nav
        aria-label="Ana sekmeler"
        className="pb-safe pl-safe pr-safe fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200/80 bg-[#FAF9F5] lg:hidden dark:border-[#222732] dark:bg-[#111317]"
      >
        <div className="grid h-[60px] grid-cols-3 items-center">
          {[
            {id: 'prompts' as const, label: 'Uygulamalarım', Icon: LayoutGrid},
            {id: 'history' as const, label: 'Drive', Icon: HardDrive},
            {id: 'account' as const, label: 'Ayarlar', Icon: Settings},
          ].map(({id, label, Icon}) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-indigo-600 dark:text-sky-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-semibold tracking-tight">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg lg:bottom-4">
          <WifiOff className="h-4 w-4" />
          <span>Çevrimdışı — İnternet bağlantısı bekleniyor.</span>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] left-1/2 z-50 max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-medium text-white shadow-lg lg:bottom-6 dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}

      <ProjectModal
        open={projectModalOpen}
        editing={editingProject}
        initialValues={projectInitialValues}
        busy={isSavingProject}
        onClose={() => {
          if (!isSavingProject) {
            setProjectModalOpen(false);
            setEditingProject(null);
            setProjectInitialValues(null);
          }
        }}
        onSave={(values, existingId) => void handleSaveCustomProject(values, existingId)}
        onOpenInAppUrl={handleOpenInAppUrl}
      />

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onEditCustom={(record) => {
          setSelectedProject(null);
          setEditingProject(record);
          setProjectInitialValues(null);
          setProjectModalOpen(true);
        }}
        onDeleteCustom={requestDeleteCustomProject}
        onToggleStarCustom={handleToggleProjectStar}
        onToggleStarApplet={handleToggleAppletStar}
        onOpenInAppUrl={handleOpenInAppUrl}
      />

      <InAppViewerModal
        target={inAppTarget}
        onClose={() => setInAppTarget(null)}
        onGoToDrive={() => {
          setMobileTab('history');
        }}
        onCopyUrl={(url) => void handleCopyText(url, 'Bağlantı panoya kopyalandı.')}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Onayla'}
        tone={confirmState?.tone}
        busy={isConfirmBusy}
        onConfirm={runConfirmed}
        onCancel={() => {
          if (!isConfirmBusy) setConfirmState(null);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
