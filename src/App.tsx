import {useCallback, useEffect, useRef, useState} from 'react';
import {User} from 'firebase/auth';
import {
  FileText,
  FolderOpen,
  Moon,
  Sun,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebase';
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
  listPromptFilesInFolder,
  parseAIStudioPrompt,
  updateFileContent,
  updateFileMetadata,
} from './lib/driveApi';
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
import {SignInScreen} from './components/SignInScreen';
import {PromptListPanel} from './components/PromptListPanel';
import {PromptEditorPanel} from './components/PromptEditorPanel';
import {RunSettingsPanel} from './components/RunSettingsPanel';
import {AccountPanel} from './components/AccountPanel';
import {NewPromptModal} from './components/NewPromptModal';
import {ConfirmDialog} from './components/ConfirmDialog';
import {UpdateBanner} from './components/UpdateBanner';
import {UpdateCheckResult, checkForAppUpdate} from './lib/appUpdater';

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

  // Auth gate states (always default true per Google Workspace guidelines)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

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
  const [confirmState, setConfirmState] = useState<PendingConfirmation | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult>({
    state: 'idle',
    checkedAt: 0,
  });
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const updateAbortRef = useRef<AbortController | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Countdown timer when free-tier rate limit hits
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  // Apply Tailwind v4 dark class & meta theme-color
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
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#111317' : '#FAF9F5');
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const handlePickColor = useCallback(
    (colorId: NoteColorId) => {
      const key = selectedFile?.id ?? '__quick_chat__';
      setColorMap((prev) => {
        const next = {...prev, [key]: colorId};
        saveNoteColorMap(next);
        return next;
      });
    },
    [selectedFile],
  );

  const activeColorTheme = selectedFile
    ? resolveFileColor(selectedFile.id, colorMap)
    : colorMap.__quick_chat__
      ? getNoteColorTheme(colorMap.__quick_chat__)
      : getNoteColorTheme('yellow');

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setUser(null);
    setNeedsAuth(true);
    setAuthNotice(
      'Google Drive oturum süreniz doldu. Devam etmek için tekrar giriş yapın.',
    );
  }, []);

  const loadDriveLibrary = useCallback(
    async (activeToken: string, useAllDrive = allDriveMode) => {
      setIsLoadingFiles(true);
      setFilesError(null);
      try {
        const aiFolder = await findAIStudioFolder(activeToken);
        setFolder(aiFolder);
        const list = await listPromptFilesInFolder(
          activeToken,
          aiFolder?.id ?? null,
          {allDrivePrompts: useAllDrive},
        );
        setFiles(list);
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

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  // Load Drive files once authenticated
  useEffect(() => {
    if (!needsAuth && token) {
      void loadDriveLibrary(token, allDriveMode);
    }
  }, [needsAuth, token, allDriveMode, loadDriveLibrary]);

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

  // Cancel any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch {
      setAuthNotice(
        'Giriş iptal edildi veya açılır pencere engellendi. Lütfen tekrar deneyin.',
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
    setSelectedFile(null);
    setDraft(makeEmptyQuickDraft());
    setOriginalJson(null);
    setNeedsAuth(true);
  };

  const openPromptFile = useCallback(
    async (file: DriveFileItem) => {
      if (!token) return;
      abortRef.current?.abort();
      setIsStreaming(false);
      setStreamingText('');
      setStreamingThought('');
      setRunError(null);
      setSelectedFile(file);
      setMobileTab('editor');
      setIsLoadingPrompt(true);
      setPromptError(null);
      setIsDirty(false);
      try {
        const text = await downloadFileContent(token, file.id, file.mimeType);
        const parsed = parseAIStudioPrompt(text);
        setOriginalJson(parsed.rawJson);
        setDraft(buildDraftFromParsed(file.name, parsed));
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
          return;
        }
        setPromptError(
          err instanceof Error
            ? err.message
            : 'Prompt içeriği okunamadı.',
        );
        setDraft(null);
      } finally {
        setIsLoadingPrompt(false);
      }
    },
    [token, handleAuthExpired],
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
    setMobileTab('editor');
  };

  const handleDraftChange = useCallback((patch: Partial<PromptDraftState>) => {
    setDraft((prev) => (prev ? {...prev, ...patch} : prev));
    setIsDirty(true);
  }, []);

  const handleStopStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (streamingText.trim() || streamingThought.trim()) {
      setDraft((prev) => {
        if (!prev) return prev;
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
        return {...prev, chunks: [...prev.chunks, ...added]};
      });
      setIsDirty(true);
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
          setDraft((prev) => {
            if (!prev) return prev;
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
            if (added.length === 0) return prev;
            return {...prev, chunks: [...prev.chunks, ...added]};
          });
          setIsDirty(true);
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
    [draft, isStreaming, cooldownSeconds],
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
    if (!token || !draft) return;

    // If this is a quick unsaved chat, save it as a brand-new Drive file
    if (!selectedFile) {
      const contentObj = buildAIStudioJsonPayload(draft, null);
      const saveTitle = draft.title.trim() || 'Yeni Sohbet';
      setConfirmState({
        title: 'Sohbet Google Drive’a kaydedilsin mi?',
        description: `Google AI Studio klasörünüzde “${saveTitle}” adlı yeni bir prompt dosyası oluşturulacak.`,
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
            setDraft((prev) =>
              prev
                ? {
                    ...prev,
                    title: created.name,
                    rawJsonText: JSON.stringify(contentObj, null, 2),
                  }
                : prev,
            );
            setIsDirty(false);
            showToast('Google Drive’a kaydedildi.');
          } catch (err) {
            if (err instanceof DriveAuthError) {
              handleAuthExpired();
              return;
            }
            setPromptError(
              err instanceof Error ? err.message : 'Kaydetme başarısız oldu.',
            );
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
      description: `“${selectedFile.name}” dosyasının Google Drive’daki içeriği güncellenecek.`,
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
          const parsed = parseAIStudioPrompt(payloadStr);
          setOriginalJson(parsed.rawJson);
          setDraft(buildDraftFromParsed(updated.name, parsed));
          setSelectedFile((prev) => (prev ? {...prev, ...updated} : updated));
          setFiles((prev) =>
            prev.map((f) => (f.id === updated.id ? {...f, ...updated} : f)),
          );
          setIsDirty(false);
          showToast('Google Drive’a kaydedildi.');
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          setPromptError(
            err instanceof Error ? err.message : 'Kaydetme başarısız oldu.',
          );
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const requestRenamePrompt = (nextName: string) => {
    if (!token || !selectedFile || !nextName) return;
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
    if (!token || !selectedFile) return;
    const copyName = `${selectedFile.name} (Kopya)`;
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
    if (!token || !selectedFile) return;
    setConfirmState({
      title: 'Prompt çöp kutusuna taşınsın mı?',
      description: `“${selectedFile.name}” dosyası Google Drive çöp kutusuna taşınacak (istediğinizde geri alabilirsiniz).`,
      confirmLabel: 'Çöp Kutusuna Taşı',
      tone: 'danger',
      action: async () => {
        try {
          await updateFileMetadata(token, selectedFile.id, {trashed: true});
          setFiles((prev) => prev.filter((f) => f.id !== selectedFile.id));
          setSelectedFile(null);
          setDraft(makeEmptyQuickDraft());
          setOriginalJson(null);
          setIsDirty(false);
          setMobileTab('prompts');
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
    if (!token) return;
    const nextStar = !file.starred;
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
    if (!token) return;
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
    if (!token) return;
    setNewModalOpen(false);
    setConfirmState({
      title: 'Yeni prompt Drive’a kaydedilsin mi?',
      description: `Google Drive’daki Google AI Studio klasöründe “${payload.title}” dosyası oluşturulacak.`,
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
          showToast('Yeni prompt Drive’da oluşturuldu.');
          await openPromptFile(created);
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleAuthExpired();
            return;
          }
          showToast('Prompt oluşturulamadı.');
        } finally {
          setIsCreating(false);
        }
      },
    });
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7F8FA] text-slate-500 dark:bg-[#0D0F12] dark:text-slate-400">
        <p className="text-sm font-medium">Yükleniyor…</p>
      </div>
    );
  }

  if (needsAuth || !user) {
    return (
      <div className="flex min-h-dvh flex-col bg-[#FAF9F5] dark:bg-[#111317]">
        {!updateBannerDismissed && updateInfo.state === 'available' && (
          <UpdateBanner
            update={updateInfo}
            onDismiss={() => setUpdateBannerDismissed(true)}
          />
        )}
        <div className="flex-1">
          <SignInScreen
            onSignIn={handleSignIn}
            isSigningIn={isSigningIn}
            notice={authNotice}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAF9F5] text-slate-900 dark:bg-[#111317] dark:text-[#F3F4F6]">
      {/* Compact Top App Bar (48px — aggregate mobile sticky height 108px <= 15%) */}
      <header className="pt-safe z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-[#FAF9F5]/95 px-4 backdrop-blur-md dark:border-[#222732] dark:bg-[#14171D]/95">
        <span className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
          Studio Cep
        </span>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-500 lg:flex dark:text-slate-400">
          <button
            type="button"
            onClick={handleStartQuickChat}
            className="whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
          >
            Yeni Sohbet
          </button>
          <a
            href="https://aistudio.google.com/prompts/new_chat"
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
          >
            AI Studio
          </a>
          <a
            href={folder?.webViewLink || 'https://drive.google.com/drive/my-drive'}
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
          >
            Google Drive
          </a>
          <button
            type="button"
            onClick={() => setMobileTab(mobileTab === 'account' ? 'prompts' : 'account')}
            className="whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
          >
            {mobileTab === 'account' ? 'Notlar' : 'Hesap'}
          </button>
        </nav>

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
      </header>

      {/* Dismissible launch update banner */}
      {!updateBannerDismissed && updateInfo.state === 'available' && (
        <UpdateBanner
          update={updateInfo}
          onDismiss={() => setUpdateBannerDismissed(true)}
        />
      )}

      {/* Main Content Area */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden pb-[60px] lg:pb-0">
        {mobileTab === 'account' ? (
          <div className="studio-scroll flex-1 overflow-y-auto">
            <AccountPanel
              user={user}
              folder={folder}
              promptCount={files.length}
              theme={theme}
              updateInfo={updateInfo}
              onCheckUpdate={() => void runUpdateCheck(true)}
              onToggleTheme={() =>
                setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
              }
              onSignOut={handleSignOut}
            />
          </div>
        ) : (
          <div className="flex h-full w-full">
            {/* Left Sidebar: RenkNot Prompt Cards */}
            <aside
              className={`${
                mobileTab === 'prompts' ? 'flex' : 'hidden'
              } h-full w-full flex-col border-slate-200/80 bg-[#FAF9F5] lg:flex lg:w-[320px] lg:shrink-0 lg:border-r dark:border-[#222732] dark:bg-[#111317]`}
            >
              <PromptListPanel
                files={files}
                selectedFileId={selectedFile?.id ?? null}
                folderName={folder?.name ?? null}
                hasFolder={Boolean(folder)}
                allDriveMode={allDriveMode}
                starredOnly={starredOnly}
                searchQuery={searchQuery}
                viewMode={viewMode}
                colorMap={colorMap}
                isLoading={isLoadingFiles}
                error={filesError}
                onSearchChange={setSearchQuery}
                onToggleViewMode={() =>
                  setViewMode((m) => (m === 'grid' ? 'list' : 'grid'))
                }
                onToggleStarredOnly={() => setStarredOnly((v) => !v)}
                onToggleAllDriveMode={() => setAllDriveMode((v) => !v)}
                onSelectFile={openPromptFile}
                onRefresh={() => {
                  if (token) void loadDriveLibrary(token, allDriveMode);
                }}
                onCreateNewPrompt={() => setNewModalOpen(true)}
                onStartQuickChat={handleStartQuickChat}
                onCreateFolder={handleCreateFolder}
                onToggleFileStar={requestToggleStar}
              />
            </aside>

            {/* Center Panel: Soft-tinted Note & Live Gemini Runner */}
            <section
              className={`${
                mobileTab === 'editor' ? 'flex' : 'hidden'
              } h-full min-w-0 flex-1 flex-col bg-[#FAF9F5] lg:flex dark:bg-[#111317]`}
            >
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
                onBackToList={() => setMobileTab('prompts')}
                onRunPrompt={handleRunPrompt}
                onStopStream={handleStopStream}
                onSave={requestSavePrompt}
                onRename={requestRenamePrompt}
                onDuplicate={requestDuplicatePrompt}
                onDelete={requestDeletePrompt}
                onCopyNotice={showToast}
                onCreateNew={() => setNewModalOpen(true)}
                onStartQuickChat={handleStartQuickChat}
                onClearRunError={() => setRunError(null)}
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
                />
              </aside>
            )}
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (60px) */}
      <nav
        aria-label="Ana sekmeler"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 grid h-[60px] grid-cols-3 items-center border-t border-slate-200/80 bg-[#FAF9F5]/95 backdrop-blur-md lg:hidden dark:border-[#222732] dark:bg-[#14171D]/95"
      >
        {[
          {id: 'prompts' as const, label: 'Notlar', Icon: FolderOpen},
          {id: 'editor' as const, label: 'Sohbet', Icon: FileText},
          {id: 'account' as const, label: 'Hesap', Icon: UserIcon},
        ].map(({id, label, Icon}) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab(id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-slate-950 dark:text-[#FACC15]'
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
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-[72px] left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg lg:bottom-4">
          <WifiOff className="h-4 w-4" />
          <span>Çevrimdışı — İnternet bağlantısı bekleniyor.</span>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[72px] left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium whitespace-nowrap text-white shadow-lg lg:bottom-6 dark:bg-slate-100 dark:text-slate-900"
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
