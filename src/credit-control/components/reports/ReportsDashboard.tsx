/**
 * Reports dashboard composition (Sprint 12).
 */

import type { ReportsDataset } from "../../services/reportsService";
import AgeingReport from "./AgeingReport";
import CollectionActivityReport from "./CollectionActivityReport";
import CriticalCustomersReport from "./CriticalCustomersReport";
import OutstandingSummaryCard from "./OutstandingSummary";
import PromiseReport from "./PromiseReport";
import ReminderReport from "./ReminderReport";
import ReportsCharts from "./ReportsCharts";

export default function ReportsDashboard({ data }: { data: ReportsDataset }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <OutstandingSummaryCard data={data.outstandingSummary} />
        <PromiseReport data={data.promiseSummary} />
      </div>
      <AgeingReport data={data.ageing} />
      <CriticalCustomersReport data={data.criticalCustomers} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ReminderReport data={data.reminderSummary} />
        <CollectionActivityReport data={data.activitySummary} />
      </div>
      <ReportsCharts data={data} />
    </div>
  );
}
