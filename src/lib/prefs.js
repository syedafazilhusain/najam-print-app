import { useEffect, useState } from 'react';
import { barStyle } from './native';

const read = (k, d) => {
  try { return localStorage.getItem(k) || d; } catch { return d; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, v); } catch { /* private mode */ }
};

export function useTheme() {
  const [theme, setTheme] = useState(() => read('najam_app_theme', 'light'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    barStyle(theme === 'dark');
    write('najam_app_theme', theme);
  }, [theme]);
  return [theme, setTheme];
}

// L('English', 'हिंदी') returns the text in the chosen language.
export function useLang() {
  const [lang, setLang] = useState(() => read('najam_lang', 'en'));
  useEffect(() => {
    document.documentElement.lang = lang;
    write('najam_lang', lang);
  }, [lang]);
  return [lang, setLang, (en, hi) => (lang === 'hi' ? hi : en)];
}
