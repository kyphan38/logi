import { BG_DARK, BG_LIGHT, createThemeStore, themeScript, type Theme } from '@/shared/theme/theme';

export { BG_DARK, BG_LIGHT, type Theme };
export const themeStore = createThemeStore('logi.theme');
export const THEME_SCRIPT = themeScript('logi.theme');
