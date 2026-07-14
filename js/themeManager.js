/**
 * themeManager.js
 * Manages light/dark theme state: reads the user's saved preference (or
 * falls back to the OS-level prefers-color-scheme), applies it via a
 * data-theme attribute on <html>, and persists changes.
 */

const STORAGE_KEY = 'calc_theme_v1';

export class ThemeManager {
  constructor(root = document.documentElement) {
    this.root = root;
    this.theme = this._resolveInitialTheme();
    this.apply(this.theme);
  }

  _resolveInitialTheme() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  apply(theme) {
    this.theme = theme;
    this.root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage failures
    }
  }

  toggle() {
    this.apply(this.theme === 'dark' ? 'light' : 'dark');
    return this.theme;
  }
}
