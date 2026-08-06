import type { SidebarViewId } from "../types/deliveryV3";

export type SidebarItem = {
  id: SidebarViewId;
  label: string;
  count?: number;
};

const ITEMS: { id: SidebarViewId; label: string }[] = [
  { id: "today", label: "Today's deliveries" },
  { id: "pending", label: "Pending" },
  { id: "in_progress", label: "In Progress" },
  { id: "delivered", label: "Delivered" },
  { id: "failed", label: "Failed" },
  { id: "scheduled", label: "Scheduled" },
  { id: "drivers", label: "Drivers" },
  { id: "routes", label: "Routes" },
  { id: "pod", label: "Proof of Delivery" },
  { id: "analytics", label: "Delivery Analytics" },
];

type Props = {
  active: SidebarViewId;
  onChange: (id: SidebarViewId) => void;
  counts?: Partial<Record<SidebarViewId, number>>;
};

export default function DeliveriesSidebar({ active, onChange, counts }: Props) {
  return (
    <nav className="dlv-sidebar" aria-label="Deliveries views">
      {ITEMS.map((item) => (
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

export { ITEMS as SIDEBAR_ITEMS };
