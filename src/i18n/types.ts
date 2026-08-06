export type AppLanguage = "en" | "fr";

export const SUPPORTED_LANGUAGES: {
  code: AppLanguage;
  label: string;
  flag: string;
}[] = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
];

export const DEFAULT_LANGUAGE: AppLanguage = "en";

export const LANGUAGE_STORAGE_KEY = "seaboxx-preferred-language";
