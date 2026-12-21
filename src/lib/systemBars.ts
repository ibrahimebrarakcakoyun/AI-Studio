export const LIGHT_SYSTEM_BAR_HEX = '#FAF9F5';
export const DARK_SYSTEM_BAR_HEX = '#111317';

interface SystemUIBridgeWindow {
  StudioCepSystemUI?: {
    setSystemBars?: (isDark: boolean, bgColor: string) => void;
  };
  Capacitor?: {
    Plugins?: {
      StatusBar?: {
        setOverlaysWebView?: (opts: {overlay: boolean}) => Promise<void>;
        setBackgroundColor?: (opts: {color: string}) => Promise<void>;
        setStyle?: (opts: {style: 'DARK' | 'LIGHT'}) => Promise<void>;
      };
    };
  };
}

/**
 * Synchronizes Android status bar & navigation bar colors and icon contrast
 * with the active Studio Cep theme (RenkNot-style non-overlapping bars).
 */
export function syncAndroidSystemBars(isDark: boolean): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const color = isDark ? DARK_SYSTEM_BAR_HEX : LIGHT_SYSTEM_BAR_HEX;

  // 1) Web / PWA browser chrome theme-color
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', color);
  }

  // 2) Native Android MainActivity bridge (sets both statusBar & navigationBar)
  const w = window as unknown as SystemUIBridgeWindow;
  try {
    w.StudioCepSystemUI?.setSystemBars?.(isDark, color);
  } catch {
    // ignore when running outside native Android bridge
  }

  // 3) Capacitor StatusBar plugin fallback if installed
  const statusBar = w.Capacitor?.Plugins?.StatusBar;
  if (statusBar) {
    void statusBar.setOverlaysWebView?.({overlay: false}).catch(() => {});
    void statusBar.setBackgroundColor?.({color}).catch(() => {});
    void statusBar.setStyle?.({style: isDark ? 'DARK' : 'LIGHT'}).catch(() => {});
  }
}
