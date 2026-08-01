import type { AuditFilters } from "../models/AuditTypes";
import { useAuditTimeline } from "../hooks/useAuditTimeline";
import AuditTimelineView from "./AuditTimelineView";

type Props = {
  driverId: string;
  driverLabel?: string;
  filters?: AuditFilters;
};

export default function DriverTimeline({
  driverId,
  driverLabel,
  filters,
}: Props) {
  const { timeline } = useAuditTimeline({
    kind: "driver",
    subjectId: driverId,
    subjectLabel: driverLabel ?? driverId,
    filters,
  });
  return <AuditTimelineView timeline={timeline} emptyLabel="No driver activity." />;
}
