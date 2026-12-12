import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { VI } from './vi';

/**
 * NFR-14: Vietnamese is the default UI language, with an English toggle.
 * The English text is the lookup key, so an untranslated string falls back to English.
 * `t()` is a plain function so services can build translated messages too.
 */
export type Lang = 'vi' | 'en';
const KEY = 'ffm.lang';

function load(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

let current: Lang = load();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export const getLang = () => current;
/** Locale for Intl / toLocaleString calls. */
export const locale = () => (current === 'vi' ? 'vi-VN' : 'en-GB');

const missing = new Set<string>();

export function t(en: string, params?: Record<string, string | number>): string {
  let s = en;
  if (current === 'vi') {
    const vi = VI[en];
    if (vi !== undefined) s = vi;
    else if (import.meta.env.DEV && !missing.has(en)) {
      missing.add(en);
      console.warn('[i18n] missing Vietnamese text:', en);
    }
  }
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
}

/** Pick the singular or plural English form, then translate (Vietnamese has no plural form). */
export const tn = (n: number, one: string, many: string, params: Record<string, string | number> = {}) => t(n === 1 ? one : many, { n, ...params });

interface LangValue {
  lang: Lang;
  setLang: (l: Lang) => void;
}
const LangContext = createContext<LangValue>({ lang: current, setLang: () => undefined });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);
  const setLang = useCallback((l: Lang) => {
    current = l;
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* storage unavailable: the choice lasts for this page only */
    }
    setLangState(l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** VI / EN switcher shown in every header. */
export function LanguageToggle({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label={t('Language')} className={`flex items-center ${className}`}>
      {(['vi', 'en'] as const).map((l, i) => (
        <span key={l} className="flex items-center">
          {i > 0 && <span className="text-outline-variant" aria-hidden>/</span>}
          <button
            type="button"
            lang={l}
            aria-pressed={lang === l}
            aria-label={l === 'vi' ? 'Tiếng Việt' : 'English'}
            onClick={() => setLang(l)}
            className={`label-caps min-h-11 min-w-9 px-1.5 transition-colors ${lang === l ? 'text-on-surface' : 'text-secondary hover:text-on-surface'}`}
          >
            {l.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
