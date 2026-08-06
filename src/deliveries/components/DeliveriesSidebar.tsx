import { useMemo } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import type { SidebarViewId } from "../types/deliveryV3";

export type SidebarItem = {
  id: SidebarViewId;
  label: string;
  count?: number;
};

type Props = {
  active: SidebarViewId;
  onChange: (id: SidebarViewId) => void;
  counts?: Partial<Record<SidebarViewId, number>>;
};

export default function DeliveriesSidebar({ active, onChange, counts }: Props) {
  const { t } = useTranslation();

  const items = useMemo(
    (): { id: SidebarViewId; label: string }[] => [
      { id: "today", label: t("deliveries.sidebar.today") },
      { id: "pending", label: t("deliveries.sidebar.pending") },
      { id: "in_progress", label: t("deliveries.sidebar.inProgress") },
      { id: "delivered", label: t("deliveries.sidebar.delivered") },
      { id: "failed", label: t("deliveries.sidebar.failed") },
      { id: "scheduled", label: t("deliveries.sidebar.scheduled") },
      { id: "drivers", label: t("deliveries.sidebar.drivers") },
      { id: "routes", label: t("deliveries.sidebar.routes") },
      { id: "pod", label: t("deliveries.sidebar.pod") },
      { id: "analytics", label: t("deliveries.sidebar.analytics") },
    ],
    [t]
  );

  return (
    <nav className="dlv-sidebar" aria-label="Deliveries views">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`dlv-sidebar-btn${
            active === item.id ? " dlv-sidebar-btn--active" : ""
          }`}
          aria-current={active === item.id ? "page" : undefined}
          onClick={() => onChange(item.id)}
        >
          {item.label}
          {counts?.[item.id] != null ? (
            <span className="dlv-sidebar-count">{counts[item.id]}</span>
          ) : null}
        </button>
      ))}
    </nav>
  );
}
