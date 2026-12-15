import React, { createContext, useContext, useState } from "react";
import { SupportedLanguage } from "../types";
import { LANGUAGE_LABELS, UI_TEXT } from "../i18n/translations";

interface LanguageCtx {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string) => string;
}

const VALID_CODES = new Set(Object.keys(LANGUAGE_LABELS));
const LanguageContext = createContext<LanguageCtx | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const saved = localStorage.getItem("govassist_lang") as SupportedLanguage | null;
    const init: SupportedLanguage = saved && VALID_CODES.has(saved) ? saved : "en";
    if (typeof document !== "undefined") document.documentElement.lang = init;
    return init;
  });

  const setLanguage = (lang: SupportedLanguage) => {
    const safe: SupportedLanguage = VALID_CODES.has(lang) ? lang : "en";
    localStorage.setItem("govassist_lang", safe);
    if (typeof document !== "undefined") document.documentElement.lang = safe;
    setLanguageState(safe);
  };

  const t = (key: string) => UI_TEXT[language]?.[key] || UI_TEXT.en[key] || key;

  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>;
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
