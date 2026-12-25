import { useEffect, useState } from 'react';
import { barStyle } from './native';
import UR from './urdu';
import { MR, RULES } from './marathi';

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

// Keeps the ₹ on the left of its number inside right-to-left text.
const rupees = (s) => s.replace(/₹[\d.,]*\d/g, '\u2066$&\u2069');

// L('English', 'हिंदी') returns the text in the chosen language. Urdu comes from urdu.js,
// or from a third text when the sentence has a number or name in it.
// own: words the shop changed itself, { 'The usual English words': ['English', 'हिंदी', 'اردو'] }. A language it did not
// write keeps the usual words, unless the line is the same in all of them (an offer's name, a paper's name).
export const withOwn = (L, lang, own) => (en, hi, ur, mr) => {
  const w = own?.[en];
  return (w && (w[{ en: 0, hi: 1, ur: 2, mr: 3 }[lang]] || (hi === en && w[0]))) || L(en, hi, ur, mr);
};
const inMarathi = (en) => {
  if (MR[en]) return MR[en];
  const r = typeof en === 'string' && RULES.find(([a]) => a.test(en));
  return r ? en.replace(r[0], r[1]) : '';
};
export const wordsIn = (lang) => (en, hi, ur, mr) => (lang === 'mr' ? mr || inMarathi(en) || hi || en : lang === 'hi' ? hi : lang === 'ur' ? rupees(ur || UR[en] || en) : en);
export function useLang() {
  const [lang, setLang] = useState(() => read('najam_lang', 'en'));
  useEffect(() => {
    const page = document.documentElement;
    page.lang = lang;
    page.dir = lang === 'ur' ? 'rtl' : 'ltr';
    write('najam_lang', lang);
    return () => { page.lang = 'en'; page.dir = 'ltr'; }; // the counter app is always English
  }, [lang]);
  return [lang, setLang, wordsIn(lang)];
}
