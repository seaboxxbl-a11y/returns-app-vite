import type { AuditFilters } from "../models/AuditTypes";
import { useAuditTimeline } from "../hooks/useAuditTimeline";
import AuditTimelineView from "./AuditTimelineView";

type Props = {
  invoiceId: string;
  filters?: AuditFilters;
};

export default function InvoiceTimeline({ invoiceId, filters }: Props) {
  const { timeline } = useAuditTimeline({
    kind: "invoice",
    subjectId: invoiceId,
    subjectLabel: invoiceId,
    filters,
  });
  return <AuditTimelineView timeline={timeline} emptyLabel="No invoice activity." />;
}
