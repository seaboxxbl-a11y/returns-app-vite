import type { AppLanguage } from "./types";
import en from "./en.json";
import fr from "./fr.json";

export type TranslationDictionary = typeof en;

const dictionaries: Record<AppLanguage, TranslationDictionary> = { en, fr };

function resolvePath(dict: Record<string, unknown>, key: string): unknown {
  return key.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in acc) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, dict);
}

export type TranslateParams = Record<string, string | number>;

export function createTranslator(language: AppLanguage) {
  const dict = dictionaries[language] as unknown as Record<string, unknown>;

  return function t(key: string, params?: TranslateParams): string {
    const value = resolvePath(dict, key);
    if (typeof value !== "string") return key;
    if (!params) return value;
    return value.replace(/\{\{(\w+)\}\}/g, (_, token: string) =>
      String(params[token] ?? "")
    );
  };
}

export type TranslateFn = ReturnType<typeof createTranslator>;

export function getDictionary(language: AppLanguage): TranslationDictionary {
  return dictionaries[language];
}
