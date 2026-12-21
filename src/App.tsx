import {useCallback, useEffect, useRef, useState} from 'react';
import {User} from 'firebase/auth';
import {
  History,
  LayoutGrid,
  Moon,
  Settings,
  Sparkles,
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
  deleteCloudNote,
  fetchCloudNotes,
  fetchCloudPreferences,
  saveCloudPreferences,
  upsertCloudNote,
} from './lib/cloudSyncRepo';
import {
  CachedStudioNote,
  cachedNoteToDriveItem,
  cachedNoteToDraft,
  draftToCachedNote,
  generateNoteId,
  getPendingSyncCount,
  loadDriveContentCache,
  loadOfflineNotes,
  mergeCloudAndLocalNotes,
  removeOfflineNote,
  saveDriveContentCache,
  saveOfflineNotes,
  upsertOfflineNote,
} from './lib/offlineStore';
import {
  DriveAuthError,
  buildAIStudioJsonPayload,
  buildDraftFromParsed,
  buildNewAIStudioPromptObject,
  createAIStudioFolder,
  createPromptFileInDrive,
  downloadFileContent,
  duplicateFileInDrive,
  findAIStudioFolder,
  findAppletAccessHistoryFile,
  listAppletFilesInDrive,
  listPromptFilesInFolder,
  parseAIStudioPrompt,
  updateFileContent,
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
import {streamGeminiPrompt} from './lib/geminiClient';
import {
  AIStudioChunk,
  AppTab,
  DriveFileItem,
  LocalAttachment,
  PendingConfirmation,
  PromptDraftState,
  RunErrorState,
  ThemeMode,
} from './types/studio';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PromptListPanel} from './components/PromptListPanel';
import {HistoryScreen} from './components/HistoryScreen';
import {PromptEditorPanel} from './components/PromptEditorPanel';
import {RunSettingsPanel} from './components/RunSettingsPanel';
import {AccountPanel} from './components/AccountPanel';
import {NewPromptModal} from './components/NewPromptModal';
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

import {
  NoteColorId,
  getNoteColorTheme,
  loadNoteColorMap,
  resolveFileColor,
  saveNoteColorMap,
} from './lib/noteColors';

const THEME_KEY = 'studio_cep_theme';
const VIEW_MODE_KEY = 'studio_cep_view_mode';

function makeEmptyQuickDraft(): PromptDraftState {
  return {
    title: 'Yeni Sohbet',
    systemInstruction: '',
    model: 'gemini-helium',
    runModel: 'gemini-helium',
    thinkingLevel: 'medium',
    temperature: '',
    topP: '',
    maxOutputTokens: '',
    responseMimeType: 'text/plain',
    enableSearchAsATool: false,
    enableBrowseAsATool: false,
    enableCodeExecution: false,
    chunks: [],
    rawJsonText: '',
  };
}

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

  // Auth session state (non-blocking: app opens directly into workspace)
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Offline-first notes & cloud sync status
  const [offlineNotes, setOfflineNotes] = useState<CachedStudioNote[]>(() =>
    loadOfflineNotes(),
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncInFlightRef = useRef(false);
  const offlineNotesRef = useRef<CachedStudioNote[]>(offlineNotes);
  const themeRef = useRef<ThemeMode>(theme);
  useEffect(() => {
    offlineNotesRef.current = offlineNotes;
  }, [offlineNotes]);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  // Navigation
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
  const [colorMap, setColorMap] = useState<Record<string, NoteColorId>>(() =>
    loadNoteColorMap(),
  );
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);

  // Selected prompt / quick chat state
  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [originalJson, setOriginalJson] = useState<Record<string, unknown> | null>(null);
  const [draft, setDraft] = useState<PromptDraftState | null>(() => makeEmptyQuickDraft());
  const [isLoadingPrompt, setIsLoadingPrompt] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Live Gemini streaming & free-tier quota cooldown state
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingThought, setStreamingThought] = useState('');
  const [runError, setRunError] = useState<RunErrorState | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  // UI feedback / dialogs
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [editorReturnTab, setEditorReturnTab] = useState<'prompts' | 'history'>('prompts');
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
        showToast('Geçersiz bağlantı.');
        return;
      }
      if (tryOpenNativeInAppUrl(url, title, themeRef.current === 'dark')) {
        return;
      }
      setInAppTarget({url, title});
    },
    [showToast],
  );

  const handleCopyText = useCallback(
    (text: string, label?: string) => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(text)
          .then(() => showToast(label || `“${text}” panoya kopyalandı.`))
          .catch(() => showToast(text));
      } else {
        showToast(text);
      }
    },
    [showToast],
  );

  const handleOpenGeminiForProject = useCallback((projectName: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamingText('');
    setStreamingThought('');
    setRunError(null);
    setSelectedFile(null);
    setOriginalJson(null);
    setDraft({
      ...makeEmptyQuickDraft(),
      title: `${projectName} — Sohbet`,
      systemInstruction: `Kullanıcı "${projectName}" adlı Google AI Studio uygulaması üzerinde çalışıyor. Kısa, net ve uygulamaya yönelik yardımcı ol.`,
    });
    setIsDirty(false);
    setSelectedProject(null);
    setEditorReturnTab('prompts');
    setMobileTab('editor');
  }, []);

  // Countdown timer when free-tier rate limit hits
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  // Apply Tailwind v4 dark class & sync Android status/navigation bars (RenkNot style)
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
          // Keep locally queued if cloud write fails (e.g. offline/rules)
        }
      }

      setProjectModalOpen(false);
      setEditingProject(null);
      setProjectInitialValues(null);
      setSelectedProject(null);
      showToast(prev ? 'Proje güncellendi.' : 'Proje eklendi.');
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
        showToast('Proje kaldırıldı.');
      },
    });
  };

  const handlePickColor = useCallback(
    (colorId: NoteColorId) => {
      const key = selectedFile?.id ?? '__quick_chat__';
      setColorMap((prev) => {
        const next = {...prev, [key]: colorId};
        saveNoteColorMap(next);
        return next;
      });
      if (selectedFile) {
        const existingLocal = offlineNotesRef.current.find(
          (n) => n.id === selectedFile.id || n.driveFileId === selectedFile.id,
        );
        if (existingLocal) {
          const updated: CachedStudioNote = {
            ...existingLocal,
            colorId,
            updatedAtMs: Date.now(),
            syncStatus: 'pending_upsert',
          };
          setOfflineNotes((prev) => upsertOfflineNote(prev, updated));
          if (user && isOnline) {
            void upsertCloudNote(user.uid, updated)
              .then(() => {
                setOfflineNotes((prev) =>
                  upsertOfflineNote(prev, {...updated, syncStatus: 'synced'}),
                );
              })
              .catch(() => {
                // Remains pending_upsert locally and retries on next sync.
              });
          }
        }
      }
    },
    [selectedFile, user, isOnline],
  );

  const activeColorTheme = selectedFile
    ? resolveFileColor(selectedFile.id, colorMap)
    : colorMap.__quick_chat__
      ? getNoteColorTheme(colorMap.__quick_chat__)
      : getNoteColorTheme('yellow');

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    showToast('Drive oturum süresi doldu. Projeleriniz bulutta ve cihazda güvende.');
  }, [showToast]);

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

        // Merge any .applet files located outside the main folder cleanly
        const byId = new Map<string, DriveFileItem>();
        for (const item of list) byId.set(item.id, item);
        for (const ap of globalApplets) {
          if (!byId.has(ap.id)) byId.set(ap.id, ap);
        }
        setFiles(Array.from(byId.values()));

        // Parse Google AI Studio's official My apps list (applet_access_history.json)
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
            // Keep previously cached applets if reading history fails transiently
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
        // 1) Push pending local mutations to Firestore
        let working = [...offlineNotesRef.current];
        const pending = working.filter(
          (n) =>
            n.syncStatus === 'pending_upsert' ||
            n.syncStatus === 'local_only' ||
            n.syncStatus === 'pending_delete',
        );

        for (const item of pending) {
          if (item.syncStatus === 'pending_delete') {
            await deleteCloudNote(uid, item.id);
            working = removeOfflineNote(working, item.id);
          } else {
            const toPush: CachedStudioNote = {...item, syncStatus: 'synced'};
            await upsertCloudNote(uid, toPush);
            working = upsertOfflineNote(working, toPush);
          }
        }

        // 2) Pull latest cloud snapshot and merge cleanly
        const cloudNotes = await fetchCloudNotes(uid);
        const merged = mergeCloudAndLocalNotes(working, cloudNotes);
        saveOfflineNotes(merged);
        setOfflineNotes(merged);

        // Apply synced note colors locally
        setColorMap((prev) => {
          const next = {...prev};
          let changed = false;
          for (const n of merged) {
            if (n.colorId && next[n.id] !== n.colorId) {
              next[n.id] = n.colorId;
              changed = true;
            }
          }
          if (changed) saveNoteColorMap(next);
          return changed ? next : prev;
        });

        // 3) Sync saved AI Studio project shortcuts (best-effort)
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
          // Keep local projects working if Firestore rules are still deploying
        }

        // 4) Sync lightweight theme/view preferences (one-time read)
        const remotePrefs = await fetchCloudPreferences(uid).catch(() => null);
        if (remotePrefs) {
          setTheme(remotePrefs.theme);
          setViewMode(remotePrefs.viewMode);
        } else {
          void saveCloudPreferences(uid, themeRef.current, viewModeRef.current).catch(() => {});
        }

        setLastSyncedAt(Date.now());
        if (!opts?.silent) {
          showToast('Bulut ile eşitlendi.');
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? 'Bulut eşitlemesi tamamlanamadı. Projeleriniz cihazda güvende.'
            : 'Bulut eşitlemesi başarısız oldu.';
        setSyncError(msg);
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [isOnline, showToast],
  );

  // Initialize Firebase Auth listener quietly in background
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

  // Load Drive files once Drive OAuth access token is available & online
  useEffect(() => {
    if (user && token && isOnline) {
      void loadDriveLibrary(token, allDriveMode);
    }
  }, [user, token, isOnline, allDriveMode, loadDriveLibrary]);

  // Auto-sync Firestore notes when signed in and coming back online
  useEffect(() => {
    if (user && isOnline) {
      void syncWithCloud(user.uid, {silent: true});
    }
  }, [user, isOnline, syncWithCloud]);

  // Check GitHub Releases once on app launch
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

  // Cancel any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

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
    abortRef.current?.abort();
    await logout();
    setUser(null);
    setToken(null);
    setFiles([]);
    setFolder(null);
    setDriveApplets([]);
    setStarredAppletIds([]);
    setSelectedFile(null);
    setDraft(makeEmptyQuickDraft());
    setOriginalJson(null);
    setLastSyncedAt(null);
    setSyncError(null);
    setEditorReturnTab('prompts');
    setMobileTab('prompts');
    showToast('Çıkış yapıldı. Yerel sohbetleriniz cihazda korundu.');
  };

  const openPromptFile = useCallback(
    async (file: DriveFileItem, returnTo: 'prompts' | 'history' = 'history') => {
      abortRef.current?.abort();
      setIsStreaming(false);
      setStreamingText('');
      setStreamingThought('');
      setRunError(null);
      setSelectedFile(file);
      setEditorReturnTab(returnTo);
      setMobileTab('editor');
      setIsLoadingPrompt(true);
      setPromptError(null);
      setIsDirty(false);

      // 1) Check offline/cloud-synced local note first
      const localMatch = offlineNotesRef.current.find(
        (n) => n.id === file.id || n.driveFileId === file.id,
      );
      if (localMatch && (file.mimeType === 'application/x-studio-cep-note' || !token || !isOnline)) {
        setOriginalJson(null);
        setDraft(cachedNoteToDraft(localMatch));
        setIsLoadingPrompt(false);
        return;
      }

      // 2) Try Drive fetch when online with a Drive token, with offline cache fallback
      if (token && isOnline) {
        try {
          const text = await downloadFileContent(token, file.id, file.mimeType);
          saveDriveContentCache(file.id, text);
          const parsed = parseAIStudioPrompt(text);
          setOriginalJson(parsed.rawJson);
          setDraft(buildDraftFromParsed(file.name, parsed));
          setIsLoadingPrompt(false);
          return;
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
          } else {
            const cached = loadDriveContentCache(file.id);
            if (cached) {
              const parsed = parseAIStudioPrompt(cached);
              setOriginalJson(parsed.rawJson);
              setDraft(buildDraftFromParsed(file.name, parsed));
              showToast('Çevrimdışı önbellekten açıldı.');
              setIsLoadingPrompt(false);
              return;
            }
            setPromptError(
              err instanceof Error ? err.message : 'Prompt içeriği okunamadı.',
            );
            setDraft(null);
            setIsLoadingPrompt(false);
            return;
          }
        }
      }

      // 3) Offline fallback to cached Drive file or local note
      const cachedRaw = loadDriveContentCache(file.id);
      if (cachedRaw) {
        const parsed = parseAIStudioPrompt(cachedRaw);
        setOriginalJson(parsed.rawJson);
        setDraft(buildDraftFromParsed(file.name, parsed));
        showToast('Çevrimdışı önbellekten açıldı.');
      } else if (localMatch) {
        setOriginalJson(null);
        setDraft(cachedNoteToDraft(localMatch));
      } else {
        setPromptError(
          'Bu dosya henüz cihazınıza indirilmemiş. İnternet bağlantısıyla tekrar açın.',
        );
        setDraft(null);
      }
      setIsLoadingPrompt(false);
    },
    [token, isOnline, handleAuthExpired, showToast],
  );

  const handleStartQuickChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamingText('');
    setStreamingThought('');
    setRunError(null);
    setSelectedFile(null);
    setOriginalJson(null);
    setDraft(makeEmptyQuickDraft());
    setIsDirty(false);
    setEditorReturnTab(mobileTab === 'history' ? 'history' : 'prompts');
    setMobileTab('editor');
  };

  const handleDraftChange = useCallback((patch: Partial<PromptDraftState>) => {
    setDraft((prev) => (prev ? {...prev, ...patch} : prev));
    setIsDirty(true);
  }, []);

  const persistLocalAndCloud = useCallback(
    async (note: CachedStudioNote, opts?: {silent?: boolean}) => {
      const status: CachedStudioNote['syncStatus'] = user ? 'pending_upsert' : 'local_only';
      const localRecord: CachedStudioNote = {...note, syncStatus: status};
      setOfflineNotes((prev) => upsertOfflineNote(prev, localRecord));
      setSelectedFile(cachedNoteToDriveItem(localRecord));
      setIsDirty(false);

      if (user && isOnline) {
        try {
          await upsertCloudNote(user.uid, {...localRecord, syncStatus: 'synced'});
          setOfflineNotes((prev) =>
            upsertOfflineNote(prev, {...localRecord, syncStatus: 'synced'}),
          );
          setLastSyncedAt(Date.now());
          if (!opts?.silent) showToast('Kaydedildi ve bulutla eşitlendi.');
        } catch {
          if (!opts?.silent) {
            showToast('Cihazda kaydedildi. Bağlantı geldiğinde eşitlenecek.');
          }
        }
      } else if (!opts?.silent) {
        showToast(
          user
            ? 'Çevrimdışı kaydedildi. İnternet gelince eşitlenecek.'
            : 'Cihaza kaydedildi.',
        );
      }
    },
    [user, isOnline, showToast],
  );

  const autoSaveDraftAfterTurn = useCallback(
    (nextDraft: PromptDraftState, firstPromptHint?: string) => {
      const currentFile = selectedFile;
      const existingLocal = currentFile
        ? offlineNotesRef.current.find(
            (n) => n.id === currentFile.id || n.driveFileId === currentFile.id,
          )
        : undefined;

      const rawTitle = nextDraft.title.trim();
      const shouldAutoTitle =
        !rawTitle || rawTitle === 'Yeni Sohbet' || rawTitle === 'Yeni Prompt';
      const derivedTitle = shouldAutoTitle
        ? (firstPromptHint || nextDraft.chunks.find((c) => c.role === 'user')?.text || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 64) || 'Gemini Sohbeti'
        : rawTitle;

      const finalDraft: PromptDraftState =
        derivedTitle !== nextDraft.title
          ? {...nextDraft, title: derivedTitle}
          : nextDraft;

      if (derivedTitle !== nextDraft.title) {
        setDraft(finalDraft);
      }

      const id = existingLocal?.id || currentFile?.id || generateNoteId();
      const record = draftToCachedNote({
        id,
        draft: finalDraft,
        colorId: existingLocal?.colorId ?? colorMap[id] ?? 'sky',
        starred: existingLocal?.starred ?? Boolean(currentFile?.starred),
        createdAtMs: existingLocal?.createdAtMs,
        driveFileId:
          existingLocal?.driveFileId ??
          (currentFile && currentFile.mimeType !== 'application/x-studio-cep-note'
            ? currentFile.id
            : undefined),
        driveMimeType:
          existingLocal?.driveMimeType ??
          (currentFile && currentFile.mimeType !== 'application/x-studio-cep-note'
            ? currentFile.mimeType
            : undefined),
        syncStatus: user ? 'pending_upsert' : 'local_only',
      });

      void persistLocalAndCloud(record, {silent: true});
    },
    [selectedFile, colorMap, user, persistLocalAndCloud],
  );

  const handleStopStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (draft && (streamingText.trim() || streamingThought.trim())) {
      const added: AIStudioChunk[] = [];
      if (streamingThought.trim()) {
        added.push({
          id: `thought_${Date.now()}`,
          role: 'model',
          text: streamingThought,
          isThought: true,
        });
      }
      if (streamingText.trim()) {
        added.push({
          id: `model_${Date.now()}`,
          role: 'model',
          text: streamingText,
        });
      }
      const nextDraft: PromptDraftState = {
        ...draft,
        chunks: [...draft.chunks, ...added],
      };
      setDraft(nextDraft);
      autoSaveDraftAfterTurn(nextDraft);
    }
    setIsStreaming(false);
    setStreamingText('');
    setStreamingThought('');
  };

  const handleRunPrompt = useCallback(
    async (userText: string, attachments: LocalAttachment[]) => {
      if (!draft || isStreaming || cooldownSeconds > 0) return;
      setRunError(null);
      setStreamingText('');
      setStreamingThought('');

      const nextMessages: AIStudioChunk[] = [...draft.chunks];
      if (userText.trim() || attachments.length > 0) {
        const userChunk: AIStudioChunk = {
          id: `user_${Date.now()}`,
          role: 'user',
          text: userText,
          hasMedia: attachments.length > 0,
          mediaLabel:
            attachments.length > 0
              ? `${attachments.length} ek (${attachments[0].name})`
              : undefined,
        };
        nextMessages.push(userChunk);
        setDraft((prev) => (prev ? {...prev, chunks: nextMessages} : prev));
        setIsDirty(true);
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      let accText = '';
      let accThought = '';

      await streamGeminiPrompt({
        model: draft.runModel,
        systemInstruction: draft.systemInstruction,
        thinkingLevel: draft.thinkingLevel,
        responseMode:
          draft.responseMimeType === 'application/json' ? 'json' : 'text',
        useGoogleSearch: draft.enableSearchAsATool,
        useUrlContext: draft.enableBrowseAsATool,
        messages: nextMessages,
        attachments,
        signal: controller.signal,
        onTextDelta: (chunk) => {
          accText += chunk;
          setStreamingText(accText);
        },
        onThoughtDelta: (chunk) => {
          accThought += chunk;
          setStreamingThought(accThought);
        },
        onDone: ({sources}) => {
          setIsStreaming(false);
          setStreamingText('');
          setStreamingThought('');
          abortRef.current = null;
          const added: AIStudioChunk[] = [];
          if (accThought.trim()) {
            added.push({
              id: `thought_${Date.now()}`,
              role: 'model',
              text: accThought,
              isThought: true,
            });
          }
          if (accText.trim()) {
            added.push({
              id: `model_${Date.now() + 1}`,
              role: 'model',
              text: accText,
              sources: sources.length > 0 ? sources : undefined,
            });
          }
          const finalDraft: PromptDraftState = {
            ...draft,
            chunks: [...nextMessages, ...added],
          };
          setDraft(finalDraft);
          autoSaveDraftAfterTurn(finalDraft, userText);
        },
        onError: (err) => {
          setIsStreaming(false);
          setStreamingText('');
          setStreamingThought('');
          abortRef.current = null;
          setRunError(err);
          if (err.code === 'RATE_LIMIT') {
            setCooldownSeconds(err.retryAfterSeconds ?? 60);
          }
        },
      });
    },
    [draft, isStreaming, cooldownSeconds, autoSaveDraftAfterTurn],
  );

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

  const requestSavePrompt = (mode: 'structured' | 'raw') => {
    if (!draft) return;

    // Offline or no Drive OAuth token: save immediately to local store + Firestore cloud sync!
    if (!token || !isOnline || selectedFile?.mimeType === 'application/x-studio-cep-note') {
      const noteId = selectedFile?.id ?? generateNoteId();
      const existingLocal = offlineNotesRef.current.find((n) => n.id === noteId);
      const record = draftToCachedNote({
        id: noteId,
        draft,
        colorId: colorMap[noteId] ?? colorMap.__quick_chat__ ?? 'yellow',
        starred: existingLocal?.starred ?? selectedFile?.starred ?? false,
        trashed: false,
        driveFileId: existingLocal?.driveFileId,
        driveMimeType: existingLocal?.driveMimeType,
        createdAtMs: existingLocal?.createdAtMs,
        syncStatus: user ? 'pending_upsert' : 'local_only',
      });
      void persistLocalAndCloud(record);
      return;
    }

    // If this is a quick unsaved chat with active Drive token, save to Drive + Firestore
    if (!selectedFile) {
      const contentObj = buildAIStudioJsonPayload(draft, null);
      const saveTitle = draft.title.trim() || 'Yeni Sohbet';
      setConfirmState({
        title: 'Sohbet Google Drive’a kaydedilsin mi?',
        description: `Google AI Studio klasörünüzde “${saveTitle}” adlı yeni bir prompt dosyası oluşturulacak ve bulutla eşitlenecek.`,
        confirmLabel: 'Drive’a Kaydet',
        tone: 'primary',
        action: async () => {
          setIsSaving(true);
          setPromptError(null);
          try {
            let targetFolder = folder;
            if (!targetFolder) {
              targetFolder = await createAIStudioFolder(token);
              setFolder(targetFolder);
            }
            const created = await createPromptFileInDrive(
              token,
              targetFolder.id,
              saveTitle,
              contentObj,
            );
            setFiles((prev) => [created, ...prev]);
            setSelectedFile(created);
            setOriginalJson(contentObj);
            saveDriveContentCache(created.id, JSON.stringify(contentObj, null, 2));
            const record = draftToCachedNote({
              id: created.id,
              draft: {...draft, title: created.name},
              colorId: colorMap.__quick_chat__ ?? 'yellow',
              starred: false,
              trashed: false,
              driveFileId: created.id,
              driveMimeType: created.mimeType,
              syncStatus: user ? 'pending_upsert' : 'local_only',
            });
            await persistLocalAndCloud(record);
            setDraft((prev) =>
              prev
                ? {
                    ...prev,
                    title: created.name,
                    rawJsonText: JSON.stringify(contentObj, null, 2),
                  }
                : prev,
            );
          } catch (err) {
            if (err instanceof DriveAuthError) {
              handleAuthExpired();
            }
            const fallbackRecord = draftToCachedNote({
              id: generateNoteId(),
              draft,
              colorId: colorMap.__quick_chat__ ?? 'yellow',
              syncStatus: user ? 'pending_upsert' : 'local_only',
            });
            await persistLocalAndCloud(fallbackRecord);
          } finally {
            setIsSaving(false);
          }
        },
      });
      return;
    }

    let payloadStr = '';
    if (mode === 'raw') {
      try {
        const parsedCheck = JSON.parse(draft.rawJsonText);
        payloadStr = JSON.stringify(parsedCheck, null, 2);
      } catch {
        setPromptError('Geçersiz JSON formatı. Lütfen sözdizimini kontrol edin.');
        return;
      }
    } else {
      const obj = buildAIStudioJsonPayload(draft, originalJson);
      payloadStr = JSON.stringify(obj, null, 2);
    }

    setConfirmState({
      title: 'Prompt Drive’a kaydedilsin mi?',
      description: `“${selectedFile.name}” dosyasının Google Drive’daki içeriği güncellenecek ve bulutla eşitlenecek.`,
      confirmLabel: 'Üzerine Yaz ve Kaydet',
      tone: 'primary',
      action: async () => {
        setIsSaving(true);
        setPromptError(null);
        try {
          const updated = await updateFileContent(
            token,
            selectedFile.id,
            payloadStr,
            selectedFile.mimeType,
          );
          saveDriveContentCache(selectedFile.id, payloadStr);
          const parsed = parseAIStudioPrompt(payloadStr);
          setOriginalJson(parsed.rawJson);
          const nextDraft = buildDraftFromParsed(updated.name, parsed);
          setDraft(nextDraft);
          setSelectedFile((prev) => (prev ? {...prev, ...updated} : updated));
          setFiles((prev) =>
            prev.map((f) => (f.id === updated.id ? {...f, ...updated} : f)),
          );
          const record = draftToCachedNote({
            id: updated.id,
            draft: nextDraft,
            colorId: colorMap[updated.id] ?? 'yellow',
            starred: updated.starred ?? selectedFile.starred ?? false,
            driveFileId: updated.id,
            driveMimeType: updated.mimeType,
            syncStatus: user ? 'pending_upsert' : 'local_only',
          });
          await persistLocalAndCloud(record);
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
          }
          const fallback = draftToCachedNote({
            id: selectedFile.id,
            draft,
            colorId: colorMap[selectedFile.id] ?? 'yellow',
            starred: selectedFile.starred ?? false,
            driveFileId: selectedFile.id,
            driveMimeType: selectedFile.mimeType,
            syncStatus: user ? 'pending_upsert' : 'local_only',
          });
          await persistLocalAndCloud(fallback);
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const requestRenamePrompt = (nextName: string) => {
    if (!selectedFile || !nextName) return;
    if (!token || !isOnline || selectedFile.mimeType === 'application/x-studio-cep-note') {
      const existingLocal = offlineNotesRef.current.find((n) => n.id === selectedFile.id);
      if (existingLocal) {
        const updated: CachedStudioNote = {
          ...existingLocal,
          title: nextName.slice(0, 160),
          updatedAtMs: Date.now(),
          syncStatus: user ? 'pending_upsert' : 'local_only',
        };
        setOfflineNotes((prev) => upsertOfflineNote(prev, updated));
        setSelectedFile((prev) => (prev ? {...prev, name: updated.title} : prev));
        setDraft((prev) => (prev ? {...prev, title: updated.title} : prev));
        if (user && isOnline) {
          void upsertCloudNote(user.uid, {...updated, syncStatus: 'synced'})
            .then(() => {
              setOfflineNotes((prev) =>
                upsertOfflineNote(prev, {...updated, syncStatus: 'synced'}),
              );
            })
            .catch(() => {});
        }
        showToast('Başlık güncellendi.');
      }
      return;
    }

    setConfirmState({
      title: 'Dosya yeniden adlandırılsın mı?',
      description: `“${selectedFile.name}” dosyasının adı “${nextName}” olarak güncellenecek.`,
      confirmLabel: 'Yeniden Adlandır',
      tone: 'primary',
      action: async () => {
        setIsSaving(true);
        try {
          const updated = await updateFileMetadata(token, selectedFile.id, {
            name: nextName,
          });
          setSelectedFile((prev) => (prev ? {...prev, ...updated} : updated));
          setFiles((prev) =>
            prev.map((f) => (f.id === updated.id ? {...f, ...updated} : f)),
          );
          setDraft((prev) => (prev ? {...prev, title: updated.name} : prev));
          showToast('Başlık güncellendi.');
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          showToast('Ad güncellenemedi.');
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const requestDuplicatePrompt = () => {
    if (!selectedFile) return;
    const copyName = `${selectedFile.name} (Kopya)`;
    if (!token || !isOnline || selectedFile.mimeType === 'application/x-studio-cep-note') {
      if (!draft) return;
      const copyRecord = draftToCachedNote({
        id: generateNoteId(),
        draft: {...draft, title: copyName},
        colorId: colorMap[selectedFile.id] ?? 'yellow',
        syncStatus: user ? 'pending_upsert' : 'local_only',
      });
      void persistLocalAndCloud(copyRecord);
      return;
    }

    setConfirmState({
      title: 'Prompt kopyası oluşturulsun mu?',
      description: `Google Drive’da “${copyName}” adında yeni bir kopya oluşturulacak.`,
      confirmLabel: 'Kopya Oluştur',
      tone: 'primary',
      action: async () => {
        try {
          const created = await duplicateFileInDrive(
            token,
            selectedFile.id,
            copyName,
          );
          setFiles((prev) => [created, ...prev]);
          showToast('Kopya Drive’da oluşturuldu.');
          void openPromptFile(created);
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          showToast('Kopyalama başarısız oldu.');
        }
      },
    });
  };

  const requestDeletePrompt = () => {
    if (!selectedFile) return;
    if (!token || !isOnline || selectedFile.mimeType === 'application/x-studio-cep-note') {
      setConfirmState({
        title: 'Öğe silinsin mi?',
        description: `“${selectedFile.name}” kaldırılacak. Çevrimdışıysa bağlantı geldiğinde buluttan da silinir.`,
        confirmLabel: 'Sil',
        tone: 'danger',
        action: async () => {
          const id = selectedFile.id;
          const existingLocal = offlineNotesRef.current.find((n) => n.id === id);
          if (user && isOnline) {
            await deleteCloudNote(user.uid, id).catch(() => {});
            setOfflineNotes((prev) => removeOfflineNote(prev, id));
          } else if (user && existingLocal) {
            setOfflineNotes((prev) =>
              upsertOfflineNote(prev, {
                ...existingLocal,
                trashed: true,
                updatedAtMs: Date.now(),
                syncStatus: 'pending_delete',
              }),
            );
          } else {
            setOfflineNotes((prev) => removeOfflineNote(prev, id));
          }
          setSelectedFile(null);
          setDraft(makeEmptyQuickDraft());
          setOriginalJson(null);
          setIsDirty(false);
          setMobileTab(editorReturnTab);
          showToast('Silindi.');
        },
      });
      return;
    }

    setConfirmState({
      title: 'Prompt çöp kutusuna taşınsın mı?',
      description: `“${selectedFile.name}” dosyası Google Drive çöp kutusuna taşınacak (istediğinizde geri alabilirsiniz).`,
      confirmLabel: 'Çöp Kutusuna Taşı',
      tone: 'danger',
      action: async () => {
        try {
          await updateFileMetadata(token, selectedFile.id, {trashed: true});
          setFiles((prev) => prev.filter((f) => f.id !== selectedFile.id));
          setOfflineNotes((prev) => removeOfflineNote(prev, selectedFile.id));
          setSelectedFile(null);
          setDraft(makeEmptyQuickDraft());
          setOriginalJson(null);
          setIsDirty(false);
          setMobileTab(editorReturnTab);
          showToast('Çöp kutusuna taşındı.');
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          showToast('Dosya taşınamadı.');
        }
      },
    });
  };

  const requestToggleStar = (file: DriveFileItem) => {
    const nextStar = !file.starred;
    if (!token || !isOnline || file.mimeType === 'application/x-studio-cep-note') {
      const existingLocal = offlineNotesRef.current.find((n) => n.id === file.id);
      if (existingLocal) {
        const updated: CachedStudioNote = {
          ...existingLocal,
          starred: nextStar,
          updatedAtMs: Date.now(),
          syncStatus: user ? 'pending_upsert' : 'local_only',
        };
        setOfflineNotes((prev) => upsertOfflineNote(prev, updated));
        if (selectedFile?.id === file.id) {
          setSelectedFile((prev) => (prev ? {...prev, starred: nextStar} : prev));
        }
        if (user && isOnline) {
          void upsertCloudNote(user.uid, {...updated, syncStatus: 'synced'})
            .then(() => {
              setOfflineNotes((prev) =>
                upsertOfflineNote(prev, {...updated, syncStatus: 'synced'}),
              );
            })
            .catch(() => {});
        }
      }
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
          if (selectedFile?.id === updated.id) {
            setSelectedFile((prev) =>
              prev ? {...prev, starred: updated.starred} : prev,
            );
          }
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

  const handleCreateNewPrompt = (payload: {
    title: string;
    model: string;
    systemInstruction: string;
    initialPrompt: string;
  }) => {
    setNewModalOpen(false);
    const localDraft: PromptDraftState = {
      ...makeEmptyQuickDraft(),
      title: payload.title,
      model: payload.model,
      systemInstruction: payload.systemInstruction,
      chunks: payload.initialPrompt.trim()
        ? [{id: `user_${Date.now()}`, role: 'user', text: payload.initialPrompt.trim()}]
        : [],
    };

    // Offline or no Drive OAuth token: create immediately in local + Firestore cloud sync!
    if (!token || !isOnline) {
      const record = draftToCachedNote({
        id: generateNoteId(),
        draft: localDraft,
        colorId: 'yellow',
        syncStatus: user ? 'pending_upsert' : 'local_only',
      });
      setDraft(localDraft);
      setOriginalJson(null);
      setMobileTab('editor');
      void persistLocalAndCloud(record);
      return;
    }

    setConfirmState({
      title: 'Yeni prompt Drive’a kaydedilsin mi?',
      description: `Google Drive’daki Google AI Studio klasöründe “${payload.title}” dosyası oluşturulacak ve bulutla eşitlenecek.`,
      confirmLabel: 'Oluştur',
      tone: 'primary',
      action: async () => {
        setIsCreating(true);
        try {
          let targetFolder = folder;
          if (!targetFolder) {
            targetFolder = await createAIStudioFolder(token);
            setFolder(targetFolder);
          }
          const contentObj = buildNewAIStudioPromptObject(
            payload.initialPrompt,
            payload.systemInstruction,
            payload.model,
          );
          const created = await createPromptFileInDrive(
            token,
            targetFolder.id,
            payload.title,
            contentObj,
          );
          setFiles((prev) => [created, ...prev]);
          saveDriveContentCache(created.id, JSON.stringify(contentObj, null, 2));
          const record = draftToCachedNote({
            id: created.id,
            draft: {...localDraft, title: created.name},
            colorId: 'yellow',
            driveFileId: created.id,
            driveMimeType: created.mimeType,
            syncStatus: user ? 'pending_upsert' : 'local_only',
          });
          await persistLocalAndCloud(record);
          await openPromptFile(created);
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
          }
          const fallbackRecord = draftToCachedNote({
            id: generateNoteId(),
            draft: localDraft,
            colorId: 'yellow',
            syncStatus: user ? 'pending_upsert' : 'local_only',
          });
          setDraft(localDraft);
          setMobileTab('editor');
          await persistLocalAndCloud(fallbackRecord);
        } finally {
          setIsCreating(false);
        }
      },
    });
  };

  const pendingSyncCount = getPendingSyncCount(offlineNotes);
  const combinedFiles: DriveFileItem[] = (() => {
    const byId = new Map<string, DriveFileItem>();
    for (const f of files) {
      byId.set(f.id, f);
    }
    for (const n of offlineNotes) {
      if (n.trashed || n.syncStatus === 'pending_delete') continue;
      if (!byId.has(n.id) && !(n.driveFileId && byId.has(n.driveFileId))) {
        byId.set(n.id, cachedNoteToDriveItem(n));
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime(),
    );
  })();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAF9F5] text-slate-900 dark:bg-[#111317] dark:text-[#F3F4F6]">
      {/* Non-overlapping Top App Bar with full portrait & landscape safe-area insets */}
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
            Geçmiş
          </button>
          <button
            type="button"
            onClick={handleStartQuickChat}
            className={`whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white ${
              mobileTab === 'editor' ? 'font-semibold text-indigo-600 dark:text-sky-400' : ''
            }`}
          >
            Yeni Sohbet
          </button>
          <button
            type="button"
            onClick={() => setMobileTab(mobileTab === 'account' ? 'prompts' : 'account')}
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
            aria-label={user ? 'Hesap ve ayarlar' : 'Giriş yap ve ayarlar'}
            title={user ? user.email || 'Hesap' : 'Giriş yap'}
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

      {/* Main Content Area (safe-area aware for Android 3-button nav bar in landscape/portrait) */}
      <main className="pl-safe pr-safe relative flex min-h-0 flex-1 overflow-hidden pb-[calc(60px+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {mobileTab === 'account' ? (
          <div className="studio-scroll flex-1 overflow-y-auto">
            <AccountPanel
              user={user}
              folder={folder}
              hasDriveToken={Boolean(token)}
              promptCount={
                combinedFiles.filter((f) => !isAppletAccessHistoryFile(f)).length +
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
              onCopyDomain={(domain) => handleCopyText(domain)}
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
        ) : mobileTab === 'prompts' ? (
          <div className="flex h-full w-full flex-col bg-[#FAF9F5] dark:bg-[#111317]">
            <PromptListPanel
              isSignedIn={Boolean(user)}
              isSigningIn={isSigningIn}
              userEmail={user?.email ?? null}
              hasDriveToken={Boolean(token)}
              customProjects={customProjects}
              driveApplets={driveApplets}
              driveFiles={combinedFiles}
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
              onOpenDriveFile={(file) => void openPromptFile(file, 'prompts')}
              onToggleProjectStar={handleToggleProjectStar}
              onToggleAppletStar={handleToggleAppletStar}
              onToggleFileStar={requestToggleStar}
              onRefresh={() => {
                if (token && isOnline) void loadDriveLibrary(token, allDriveMode);
                if (user && isOnline) void syncWithCloud(user.uid, {silent: false});
              }}
              onConnectGoogle={handleSignIn}
              onCopyDomain={(domain) => handleCopyText(domain)}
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
        ) : mobileTab === 'history' ? (
          <div className="flex h-full w-full flex-col bg-[#FAF9F5] dark:bg-[#111317]">
            <HistoryScreen
              files={combinedFiles}
              localChats={offlineNotes
                .filter((n) => !n.trashed && n.syncStatus !== 'pending_delete')
                .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
                .map(cachedNoteToDriveItem)}
              projectNames={
                user
                  ? Array.from(
                      new Set([
                        ...driveApplets.map((a) => a.name),
                        ...customProjects.map((p) => p.name),
                      ]),
                    )
                  : []
              }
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
              onCopyDomain={(domain) => handleCopyText(domain)}
              onClearAuthError={() => {
                setAuthError(null);
                setAuthErrorCode(null);
              }}
              onOpenInAppUrl={handleOpenInAppUrl}
              onCreateFolder={handleCreateFolder}
              onSelectChat={(file) => void openPromptFile(file, 'history')}
              onToggleFileStar={requestToggleStar}
              onStartNewChat={handleStartQuickChat}
              onStartProjectChat={(projectName) => {
                handleOpenGeminiForProject(projectName);
                setEditorReturnTab('history');
              }}
            />
          </div>
        ) : (
          <div className="flex h-full w-full">
            {/* Dedicated full-screen chat / prompt detail page */}
            <section className="flex h-full min-w-0 flex-1 flex-col bg-[#FAF9F5] dark:bg-[#111317]">
              <PromptEditorPanel
                file={selectedFile}
                draft={draft}
                colorTheme={activeColorTheme}
                isLoading={isLoadingPrompt}
                isDirty={isDirty}
                isSaving={isSaving}
                isStreaming={isStreaming}
                streamingText={streamingText}
                streamingThought={streamingThought}
                runError={runError}
                cooldownSeconds={cooldownSeconds}
                error={promptError}
                onDraftChange={handleDraftChange}
                onPickColor={handlePickColor}
                onBackToList={() => setMobileTab(editorReturnTab)}
                onRunPrompt={handleRunPrompt}
                onStopStream={handleStopStream}
                onSave={requestSavePrompt}
                onRename={requestRenamePrompt}
                onDuplicate={requestDuplicatePrompt}
                onDelete={requestDeletePrompt}
                onCopyNotice={showToast}
                onCreateNew={() => {
                  setEditingProject(null);
                  setProjectInitialValues(null);
                  setProjectModalOpen(true);
                }}
                onStartQuickChat={handleStartQuickChat}
                onClearRunError={() => setRunError(null)}
                onOpenInAppUrl={handleOpenInAppUrl}
              />
            </section>

            {/* Right Panel (Desktop): Run Settings Inspector */}
            {draft && (
              <aside className="studio-scroll hidden h-full w-[300px] shrink-0 overflow-y-auto border-l border-slate-200/80 bg-[#F5F4EE] p-4 lg:block dark:border-[#222732] dark:bg-[#14171D]">
                <h2 className="mb-4 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Model ve Ayarlar
                </h2>
                <RunSettingsPanel
                  file={selectedFile}
                  draft={draft}
                  onChange={handleDraftChange}
                  onOpenInAppUrl={handleOpenInAppUrl}
                />
              </aside>
            )}
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar with full safe-area insets */}
      <nav
        aria-label="Ana sekmeler"
        className="pb-safe pl-safe pr-safe fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200/80 bg-[#FAF9F5] lg:hidden dark:border-[#222732] dark:bg-[#111317]"
      >
        <div className="grid h-[60px] grid-cols-4 items-center">
          {[
            {id: 'prompts' as const, label: 'Uygulamalarım', Icon: LayoutGrid},
            {id: 'history' as const, label: 'Geçmiş', Icon: History},
            {id: 'editor' as const, label: 'Gemini', Icon: Sparkles},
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

      <NewPromptModal
        open={newModalOpen}
        busy={isCreating}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateNewPrompt}
      />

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
        projectChats={
          selectedProject
            ? offlineNotes
                .filter((n) => !n.trashed && n.syncStatus !== 'pending_delete')
                .filter((n) => {
                  const needle = selectedProject.name.trim().toLowerCase();
                  return (
                    n.title.toLowerCase().includes(needle) ||
                    n.systemInstruction.toLowerCase().includes(needle)
                  );
                })
                .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
                .map(cachedNoteToDriveItem)
            : []
        }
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
        onOpenGeminiForProject={handleOpenGeminiForProject}
        onOpenProjectChat={(file) => void openPromptFile(file, 'prompts')}
      />

      <InAppViewerModal
        target={inAppTarget}
        onClose={() => setInAppTarget(null)}
        onGoToDrive={() => {
          setMobileTab('history');
        }}
        onStartGemini={handleStartQuickChat}
        onCopyUrl={(url) => handleCopyText(url, 'Bağlantı panoya kopyalandı.')}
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
