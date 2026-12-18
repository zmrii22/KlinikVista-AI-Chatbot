"use client";

import * as React from "react";
import { TRANSLATIONS, type Lang, type Translation } from "./translations";

const STORAGE_KEY = "klinikvista_lang";

type LanguageContextValue = {
  lang: Lang;
  setLang: (next: Lang) => void;
  t: Translation;
};

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: "bm",
  setLang: () => {},
  t: TRANSLATIONS.bm,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("bm");

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "bm" || saved === "en") setLangState(saved);
    } catch {
      // Ignore storage access errors in private browsing
    }
  }, []);

  const setLang = React.useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next === "en" ? "en" : "ms";
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = React.useMemo<LanguageContextValue>(
    () => ({ lang, setLang, t: TRANSLATIONS[lang] }),
    [lang, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
