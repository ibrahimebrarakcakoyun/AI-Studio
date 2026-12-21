import {initializeApp} from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const CUSTOM_OAUTH_SCHEME = 'com.ibrahime.studiocep://auth';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Persist auth session locally so offline launches keep the user signed in.
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore persistence errors in restricted private browsing modes.
});

// Initialize Firestore with explicit database ID and offline IndexedDB cache.
function createDb() {
  const dbId = firebaseConfig.firestoreDatabaseId;
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      dbId,
    );
  } catch {
    return getFirestore(app, dbId);
  }
}

export const db = createDb();

// Startup connectivity validation (fails silently when offline).
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.info('Firestore şu an çevrimdışı modda çalışıyor.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const SCOPES = ['https://www.googleapis.com/auth/drive'];

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({prompt: 'select_account'});

// Drive OAuth access token is strictly cached in memory only (never localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

interface CapacitorWindowBridge {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      FirebaseAuthentication?: {
        signInWithGoogle?: (opts?: {scopes?: string[]}) => Promise<{
          credential?: {idToken?: string; accessToken?: string};
        }>;
      };
      GoogleAuth?: {
        signIn?: () => Promise<{
          authentication?: {idToken?: string; accessToken?: string};
        }>;
      };
    };
  };
}

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as CapacitorWindowBridge;
  return Boolean(w.Capacitor?.isNativePlatform?.());
}

export function getRuntimePlatformLabel(): 'android' | 'ios' | 'web' {
  if (typeof window === 'undefined') return 'web';
  const w = window as unknown as CapacitorWindowBridge;
  const p = w.Capacitor?.getPlatform?.();
  if (p === 'android') return 'android';
  if (p === 'ios') return 'ios';
  return 'web';
}

export const FIREBASE_AUTH_SETTINGS_URL =
  'https://console.firebase.google.com/project/eco-proposal-s3x0l/authentication/settings';

export const SHARED_WEB_APP_URL =
  'https://ais-pre-iws5d4x37f26hgaqrb7rhz-785858124286.europe-west2.run.app';

export function getCurrentAuthDomain(): string {
  if (typeof window === 'undefined') return 'localhost';
  return window.location.hostname || 'localhost';
}

export function getAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as {code?: unknown}).code || '');
  }
  return '';
}

export const initAuth = (
  onAuthSuccess?: (user: User, driveToken: string | null) => void,
  onAuthSignedOut?: () => void,
  onAuthError?: (err: unknown) => void,
) => {
  // Handle redirect completion if returning from an in-app/Capacitor redirect sign-in.
  void getRedirectResult(auth)
    .then((result) => {
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
        }
        onAuthSuccess?.(result.user, cachedAccessToken);
      }
    })
    .catch((err) => {
      const code = getAuthErrorCode(err);
      if (code && code !== 'auth/no-current-user') {
        onAuthError?.(err);
      } else {
        console.info('Redirect giriş sonucu alınamadı:', err?.message || err);
      }
    });

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      // Keep user signed in across refreshes and offline launches; Drive token stays optional/in-memory.
      onAuthSuccess?.(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      onAuthSignedOut?.();
    }
  });
};

export interface GoogleSignInOutcome {
  user: User;
  accessToken: string | null;
  method: 'native' | 'popup' | 'redirect';
}

export const googleSignIn = async (): Promise<GoogleSignInOutcome | null> => {
  const w = window as unknown as CapacitorWindowBridge;

  // 1) Native Capacitor Google Auth / Firebase Authentication plugin (in-app account sheet)
  if (isNativeCapacitor()) {
    const nativeFbAuth = w.Capacitor?.Plugins?.FirebaseAuthentication;
    if (nativeFbAuth?.signInWithGoogle) {
      const nativeRes = await nativeFbAuth.signInWithGoogle({scopes: SCOPES});
      const idToken = nativeRes?.credential?.idToken;
      const accessToken = nativeRes?.credential?.accessToken ?? null;
      if (idToken || accessToken) {
        const cred = GoogleAuthProvider.credential(idToken ?? null, accessToken ?? undefined);
        const result = await signInWithCredential(auth, cred);
        cachedAccessToken = accessToken;
        return {user: result.user, accessToken: cachedAccessToken, method: 'native'};
      }
    }

    const nativeGoogle = w.Capacitor?.Plugins?.GoogleAuth;
    if (nativeGoogle?.signIn) {
      const nativeRes = await nativeGoogle.signIn();
      const idToken = nativeRes?.authentication?.idToken;
      const accessToken = nativeRes?.authentication?.accessToken ?? null;
      if (idToken || accessToken) {
        const cred = GoogleAuthProvider.credential(idToken ?? null, accessToken ?? undefined);
        const result = await signInWithCredential(auth, cred);
        cachedAccessToken = accessToken;
        return {user: result.user, accessToken: cachedAccessToken, method: 'native'};
      }
    }

    // Fallback inside Capacitor WebView: redirect flow avoids blocked popups.
    await signInWithRedirect(auth, provider);
    return null;
  }

  // 2) Standard Web / PWA: popup keeps iframe & desktop/mobile browser OAuth reliable.
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedAccessToken = credential?.accessToken ?? null;
  return {user: result.user, accessToken: cachedAccessToken, method: 'popup'};
};

export function describeAuthError(err: unknown): string {
  const code = getAuthErrorCode(err);
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Giriş penceresi kapatıldı. İsterseniz çevrimdışı devam edebilirsiniz.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Açılır pencere engellendi. Tarayıcı izinlerini kontrol edip tekrar deneyin.';
  }
  if (code === 'auth/network-request-failed') {
    return 'İnternet bağlantısı yok. Çevrimdışı modda projelerinize erişmeye devam edebilirsiniz.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = getCurrentAuthDomain();
    return `“${host}” alan adı Firebase Auth yetkili alan adları listesinde değil. Firebase Console → Authentication → Settings → Authorized domains bölümüne “${host}” ekleyin.`;
  }
  if (message.toLowerCase().includes('disallowed_useragent')) {
    return 'Google, gömülü WebView üzerinden girişi kısıtladı. Uygulamayı Chrome/PWA üzerinden açabilir veya Android SHA-1 imzasını Firebase projesine ekleyebilirsiniz.';
  }
  return 'Giriş şu anda tamamlanamadı. Çevrimdışı modda devam edip bağlantı geldiğinde tekrar deneyebilirsiniz.';
}

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
