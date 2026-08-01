type Props = {
  value: string;
  onChange: (value: string) => void;
};

export default function AuditSearchBar({ value, onChange }: Props) {
  return (
    <div className="ax-audit-card">
      <span className="ax-audit-label">Search</span>
      <input
        className="ax-audit-input"
        placeholder="Full text · entity · invoice · customer · driver · payment…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
