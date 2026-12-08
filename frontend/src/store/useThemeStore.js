import { create } from 'zustand';

const applyTheme = (isDark) => {
  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  localStorage.setItem('ctm_theme', isDark ? 'dark' : 'light');
};

const initialDark = (() => {
  const saved = localStorage.getItem('ctm_theme');
  if (saved) return saved === 'dark';
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
})();

applyTheme(initialDark);

export const useThemeStore = create((set) => ({
  darkMode: initialDark,
  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode;
      applyTheme(next);
      return { darkMode: next };
    }),
}));
