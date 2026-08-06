type Props = {
  searchTerm: string;
  onSearchChange: (v: string) => void;
  dateFilter: string;
  onDateFilterChange: (v: string) => void;
  driverFilter: string;
  onDriverFilterChange: (v: string) => void;
  regionFilter: string;
  onRegionFilterChange: (v: string) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  driverOptions: string[];
  regionOptions: readonly string[];
  onExport: () => void;
  onRefresh: () => void;
  exportDisabled?: boolean;
  hideRegion?: boolean;
};

export default function DeliveriesToolbar({
  searchTerm,
  onSearchChange,
  dateFilter,
  onDateFilterChange,
  driverFilter,
  onDriverFilterChange,
  regionFilter,
  onRegionFilterChange,
  statusFilter,
  onStatusFilterChange,
  driverOptions,
  regionOptions,
  onExport,
  onRefresh,
  exportDisabled,
  hideRegion,
}: Props) {
  return (
    <div className="dlv-toolbar" role="toolbar" aria-label="Delivery filters">
      <input
        type="search"
        className="dlv-input"
        placeholder="Search invoice or customer…"
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-label="Search deliveries"
      />
      <input
        type="date"
        className="dlv-input"
        style={{ flex: "0 1 auto", maxWidth: 160 }}
        value={dateFilter}
        onChange={(e) => onDateFilterChange(e.target.value)}
        aria-label="Filter by date"
      />
      <select
        className="dlv-select"
        value={driverFilter}
        onChange={(e) => onDriverFilterChange(e.target.value)}
        aria-label="Driver filter"
      >
        <option value="all">All drivers</option>
        {driverOptions.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      {!hideRegion && (
        <select
          className="dlv-select"
          value={regionFilter}
          onChange={(e) => onRegionFilterChange(e.target.value)}
          aria-label="Region filter"
        >
          <option value="all">All regions</option>
          {regionOptions.map((r) => (
            <option key={r} value={r}>
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </option>
          ))}
        </select>
      )}
      <select
        className="dlv-select"
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value)}
        aria-label="Status filter"
      >
        <option value="all">All statuses</option>
        <option value="new">New</option>
        <option value="ready">Ready</option>
        <option value="signed">Signed</option>
        <option value="completed">Completed</option>
      </select>
      <button
        type="button"
        className="dlv-btn dlv-btn-ghost"
        disabled={exportDisabled}
        onClick={onExport}
      >
        Export
      </button>
      <button type="button" className="dlv-btn" onClick={onRefresh}>
        Refresh
      </button>
    </div>
  );
}
