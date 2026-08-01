import type { AuditFilters } from "../models/AuditTypes";
import { useAuditTimeline } from "../hooks/useAuditTimeline";
import AuditTimelineView from "./AuditTimelineView";

type Props = {
  userId: string;
  filters?: AuditFilters;
};

export default function UserTimeline({ userId, filters }: Props) {
  const { timeline } = useAuditTimeline({
    kind: "user",
    subjectId: userId,
    subjectLabel: userId,
    filters,
  });
  return <AuditTimelineView timeline={timeline} emptyLabel="No user activity." />;
}
