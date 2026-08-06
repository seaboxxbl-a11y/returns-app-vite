import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";
import {
  loadLanguageFromProfile,
  readStoredLanguage,
  resolveInitialLanguage,
  saveLanguageToProfile,
  writeStoredLanguage,
} from "./languagePersistence";
import { createTranslator, type TranslateFn } from "./translate";
import type { AppLanguage } from "./types";
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from "./types";

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslateFn;
  ready: boolean;
  supportedLanguages: typeof SUPPORTED_LANGUAGES;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(
    () => readStoredLanguage() ?? DEFAULT_LANGUAGE
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        const stored = readStoredLanguage();
        if (stored && !cancelled) setLanguageState(stored);
        if (!cancelled) setReady(true);
        return;
      }
      const profileLang = await loadLanguageFromProfile(user.email);
      if (!cancelled) {
        setLanguageState(resolveInitialLanguage(profileLang));
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    writeStoredLanguage(lang);
    const email = auth.currentUser?.email;
    if (email) void saveLanguageToProfile(email, lang);
  }, []);

  const t = useMemo(() => createTranslator(language), [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      ready,
      supportedLanguages: SUPPORTED_LANGUAGES,
    }),
    [language, setLanguage, t, ready]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

/** Alias for components expecting useTranslation. */
export function useTranslation() {
  return useLanguage();
}
