// Generated from _shared/modules/theme/theme.ts. Edit there, then run: ws kit sync
// Theme (system, light, dark), stored per device in localStorage.
//
// Applied before the first paint via an inline <head> script (themeScript) so
// dark mode never flashes white. This store drives Settings and runtime updates.
// Shared look: ws/app/DESIGN.md.

export type Theme = 'system' | 'light' | 'dark';
export const THEMES: readonly Theme[] = ['system', 'light', 'dark'];

/** Status bar color (theme-color), matching DESIGN.md page backgrounds. */
export const BG_LIGHT = '#fafafa';
export const BG_DARK = '#111111';

export function parseTheme(raw: string | null | undefined): Theme {
  return raw === 'light' || raw === 'dark' ? raw : 'system';
}

export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  const dark =
    theme === 'dark' ||
    (theme === 'system' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute('content', dark ? BG_DARK : BG_LIGHT));
}

export interface ThemeStore {
  subscribe(fn: () => void): () => void;
  get(): Theme;
  getServer(): Theme;
  set(next: Theme): void;
}

export function createThemeStore(key: string): ThemeStore {
  type Listener = () => void;
  const listeners = new Set<Listener>();
  let cache: Theme | null = null;

  function read(): Theme {
    if (cache !== null) return cache;
    try {
      cache = parseTheme(localStorage.getItem(key));
    } catch {
      // Safari private mode blocks localStorage.
      cache = 'system';
    }
    return cache;
  }

  return {
    subscribe(fn: Listener) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    get: read,
    getServer: (): Theme => 'system',
    set(next: Theme) {
      cache = next;
      try {
        if (next === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, next);
      } catch {
        // ignore
      }
      applyTheme(next);
      listeners.forEach((fn) => fn());
    },
  };
}

/**
 * Runs synchronously in <head> before the first paint, so dark mode never
 * flashes white. Hand-written ES5 because it does not go through the bundler.
 */
export function themeScript(key: string): string {
  if (!/^[a-z0-9._-]+$/i.test(key)) {
    throw new Error(`Invalid theme storage key: ${key}`);
  }
  return `(function(){try{
var t=localStorage.getItem('${key}');
if(t!=='light'&&t!=='dark')return;
document.documentElement.setAttribute('data-theme',t);
document.addEventListener('DOMContentLoaded',function(){
var m=document.querySelectorAll('meta[name="theme-color"]');
for(var i=0;i<m.length;i++)m[i].setAttribute('content',t==='dark'?'${BG_DARK}':'${BG_LIGHT}');
});
}catch(e){}})();`;
}
