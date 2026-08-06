/**
 * Saved dashboard layouts — localStorage only (Analytics module).
 */

export type SavedViewId =
  | "default"
  | "finance"
  | "sales"
  | "management"
  | "personal";

export type SavedViewPreset = {
  id: SavedViewId;
  label: string;
  description: string;
};

export const SAVED_VIEW_PRESETS: SavedViewPreset[] = [
  { id: "default", label: "Default", description: "Full dashboard" },
  { id: "finance", label: "Finance", description: "Revenue & margin focus" },
  { id: "sales", label: "Sales", description: "Customers & products" },
  { id: "management", label: "Management", description: "Executive summary" },
  { id: "personal", label: "Personal", description: "Your saved layout" },
];

const STORAGE_KEY = "seaboxx-analytics-saved-view";
const PERSONAL_LAYOUT_KEY = "seaboxx-analytics-personal-layout";

export function getActiveSavedView(): SavedViewId {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (
      v === "finance" ||
      v === "sales" ||
      v === "management" ||
      v === "personal" ||
      v === "default"
    ) {
      return v;
    }
  } catch {
    /* ignore */
  }
  return "default";
}

export function setActiveSavedView(id: SavedViewId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

export type PersonalLayout = {
  hiddenSections: string[];
  savedAt: string;
};

export function getPersonalLayout(): PersonalLayout | null {
  try {
    const raw = localStorage.getItem(PERSONAL_LAYOUT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersonalLayout;
  } catch {
    return null;
  }
}

export function savePersonalLayout(hiddenSections: string[]): void {
  try {
    const payload: PersonalLayout = {
      hiddenSections,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(PERSONAL_LAYOUT_KEY, JSON.stringify(payload));
    setActiveSavedView("personal");
  } catch {
    /* ignore */
  }
}
