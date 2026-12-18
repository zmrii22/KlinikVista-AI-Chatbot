"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";

type Props = { compact?: boolean };

export function LanguageToggle({ compact = false }: Props) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={compact ? "lang-seg lang-seg-compact" : "lang-seg"}
      role="group"
      aria-label="Language / Bahasa"
    >
      <button
        type="button"
        className="lang-seg-btn"
        aria-pressed={lang === "bm"}
        onClick={() => setLang("bm")}
      >
        BM
      </button>
      <button
        type="button"
        className="lang-seg-btn"
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
      >
        EN
      </button>
    </div>
  );
}
