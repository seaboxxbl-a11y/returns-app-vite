import type { AuditFilters } from "../models/AuditTypes";
import { useAuditTimeline } from "../hooks/useAuditTimeline";
import AuditTimelineView from "./AuditTimelineView";

type Props = {
  customerId: string;
  customerLabel?: string;
  filters?: AuditFilters;
};

export default function CustomerTimeline({
  customerId,
  customerLabel,
  filters,
}: Props) {
  const { timeline } = useAuditTimeline({
    kind: "customer",
    subjectId: customerId,
    subjectLabel: customerLabel ?? customerId,
    filters,
  });
  return <AuditTimelineView timeline={timeline} emptyLabel="No customer activity." />;
}
