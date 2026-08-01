/**
 * Collection status badge (Sprint 7) — read-only display.
 */

import {
  COLLECTION_STATUS_BADGE,
  type CollectionStatus,
} from "../../services/customerStatusService";

type CollectionStatusBadgeProps = {
  status: CollectionStatus;
  className?: string;
};

export default function CollectionStatusBadge({
  status,
  className = "",
}: CollectionStatusBadgeProps) {
  const meta = COLLECTION_STATUS_BADGE[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.className} ${className}`}
      title={status}
    >
      <span aria-hidden>{meta.emoji}</span>
      {status}
    </span>
  );
}
