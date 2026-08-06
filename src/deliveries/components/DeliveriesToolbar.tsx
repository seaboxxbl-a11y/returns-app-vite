import { useTranslation } from "../../i18n/LanguageProvider";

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
  const { t } = useTranslation();

  return (
    <div className="dlv-toolbar" role="toolbar" aria-label="Delivery filters">
      <input
        type="search"
        className="dlv-input"
        placeholder={t("deliveries.searchPlaceholder")}
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-label={t("common.search")}
      />
      <input
        type="date"
        className="dlv-input"
        style={{ flex: "0 1 auto", maxWidth: 160 }}
        value={dateFilter}
        onChange={(e) => onDateFilterChange(e.target.value)}
        aria-label={t("deliveries.filterByDate")}
      />
      <select
        className="dlv-select"
        value={driverFilter}
        onChange={(e) => onDriverFilterChange(e.target.value)}
        aria-label={t("deliveries.driverFilter")}
      >
        <option value="all">{t("deliveries.allDrivers")}</option>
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
          aria-label={t("deliveries.regionFilter")}
        >
          <option value="all">{t("deliveries.allRegions")}</option>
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
        aria-label={t("deliveries.statusFilter")}
      >
        <option value="all">{t("deliveries.allStatuses")}</option>
        <option value="new">{t("status.new")}</option>
        <option value="ready">{t("status.ready")}</option>
        <option value="signed">{t("status.signed")}</option>
        <option value="completed">{t("status.completed")}</option>
      </select>
      <button
        type="button"
        className="dlv-btn dlv-btn-ghost"
        disabled={exportDisabled}
        onClick={onExport}
      >
        {t("common.export")}
      </button>
      <button type="button" className="dlv-btn" onClick={onRefresh}>
        {t("common.refresh")}
      </button>
    </div>
  );
}
