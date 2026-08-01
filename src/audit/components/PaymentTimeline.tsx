import type { AuditFilters } from "../models/AuditTypes";
import { useAuditTimeline } from "../hooks/useAuditTimeline";
import AuditTimelineView from "./AuditTimelineView";

type Props = {
  paymentId: string;
  filters?: AuditFilters;
};

export default function PaymentTimeline({ paymentId, filters }: Props) {
  const { timeline } = useAuditTimeline({
    kind: "payment",
    subjectId: paymentId,
    subjectLabel: paymentId,
    filters,
  });
  return <AuditTimelineView timeline={timeline} emptyLabel="No payment activity." />;
}
