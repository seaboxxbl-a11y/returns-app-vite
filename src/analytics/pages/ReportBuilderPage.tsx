/**
 * Seaboxx Analytics — Professional Report Builder (Sprint A8).
 * Builds report definitions only; all data via runAnalyticsQuery().
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AnalyticsWorkspaceLayout from "../components/AnalyticsWorkspaceLayout";
import ReportBuilder from "../components/reports/ReportBuilder";
import ReportCanvas from "../components/reports/ReportCanvas";
import ReportTemplateSelector from "../components/reports/ReportTemplateSelector";
import ReportToolbar from "../components/reports/ReportToolbar";
import SavedReportsDialog from "../components/reports/SavedReportsDialog";
import "../components/reports/reportBuilder.css";
import { useReportBuilder } from "../hooks/useReportBuilder";
import { useSavedReports } from "../hooks/useSavedReports";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import type { ReportDefinition } from "../models/reports/ReportDefinition";

export default function ReportBuilderPage() {
  const analyticsLabels = useAnalyticsLabels();
  const nav = useNavigate();
  const builder = useReportBuilder();
  const saved = useSavedReports();
  const [saveOpen, setSaveOpen] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);

  const loadDefinition = (definition: ReportDefinition) => {
    builder.replaceDraft(definition);
    void builder.run(definition);
    saved.refresh();
  };

  return (
    <AnalyticsWorkspaceLayout
      title={analyticsLabels.pages.reports.title}
      subtitle={analyticsLabels.pages.reports.subtitle}
      toolbar={
        <>
          <button
            type="button"
            className="ax-exec-btn-ghost"
            onClick={() => nav("/analytics/executive")}
          >
            Executive
          </button>
          <button
            type="button"
            className="ax-exec-btn-ghost"
            onClick={() => nav("/analytics/comparison-studio")}
          >
            Comparison Studio
          </button>
          <button
            type="button"
            className="ax-exec-btn-ghost"
            onClick={() => nav("/analytics/import-centre")}
          >
            Import Centre
          </button>
          <ReportToolbar
            loading={builder.loading}
            usingDemoData={builder.result?.meta.usingDemoData}
            exportReady={Boolean(builder.exportModel)}
            onRun={() => void builder.run()}
            onSave={() => setSaveOpen(true)}
            onReset={builder.resetDraft}
          />
        </>
      }
    >
      {builder.error ? (
        <div className="ax-exec-card border border-rose-500/30 bg-rose-950/30 text-sm text-rose-200">
          {builder.error}
        </div>
      ) : null}

      <div className="ax-rpt-layout">
          <aside className="space-y-4">
            <ReportTemplateSelector
              templates={saved.templates}
              onSelect={loadDefinition}
            />

            <div className="ax-exec-card space-y-2">
              <h3 className="text-sm font-semibold text-slate-100">Saved reports</h3>
              {saved.saved.length === 0 ? (
                <p className="text-xs text-slate-500">No saved reports yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {saved.saved.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-lg border border-slate-700/60 bg-slate-950/40 px-2 py-1.5"
                    >
                      <button
                        type="button"
                        className="w-full truncate text-left text-sm text-slate-200 hover:text-cyan-300"
                        onClick={() => loadDefinition(r.definition)}
                      >
                        {r.favourite ? "★ " : ""}
                        {r.name}
                      </button>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <button
                          type="button"
                          className="text-[10px] text-slate-500 hover:text-amber-300"
                          onClick={() => saved.toggleFavourite(r.id)}
                        >
                          Favourite
                        </button>
                        <button
                          type="button"
                          className="text-[10px] text-slate-500 hover:text-cyan-300"
                          onClick={() => setRenameId(r.id)}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          className="text-[10px] text-slate-500 hover:text-cyan-300"
                          onClick={() => saved.duplicate(r.id)}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          className="text-[10px] text-slate-500 hover:text-rose-400"
                          onClick={() => saved.remove(r.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="ax-exec-card space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100">Recent</h3>
                {saved.recent.length ? (
                  <button
                    type="button"
                    className="text-[10px] text-slate-500 hover:text-rose-300"
                    onClick={saved.clearRecent}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              {saved.recent.length === 0 ? (
                <p className="text-xs text-slate-500">No recent runs.</p>
              ) : (
                <ul className="max-h-48 space-y-1 overflow-y-auto">
                  {saved.recent.slice(0, 12).map((h) => (
                    <li key={h.id}>
                      <button
                        type="button"
                        className="w-full truncate rounded-md px-1 py-1 text-left text-xs text-slate-400 hover:bg-slate-900 hover:text-cyan-300"
                        onClick={() => loadDefinition(h.definition)}
                      >
                        {h.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          <div className="space-y-4">
            <ReportBuilder
              definition={builder.draft}
              onChange={builder.setDraft}
            />
            <ReportCanvas
              loading={builder.loading}
              data={builder.result}
              page={builder.page}
              onPageChange={builder.setPage}
              exportReady={Boolean(builder.exportModel)}
              onLoadTemplate={() => {
                const first = saved.templates[0];
                if (first) loadDefinition(first.definition);
              }}
            />
          </div>
        </div>

      <SavedReportsDialog
        open={saveOpen}
        defaultName={builder.draft.name || "Untitled Report"}
        onClose={() => setSaveOpen(false)}
        onConfirm={(name) => {
          saved.save(name, { ...builder.draft, name });
          builder.updateDraft({ name });
        }}
      />

      <SavedReportsDialog
        open={Boolean(renameId)}
        mode="rename"
        defaultName={
          saved.saved.find((r) => r.id === renameId)?.name ?? "Report"
        }
        onClose={() => setRenameId(null)}
        onConfirm={(name) => {
          if (renameId) saved.rename(renameId, name);
          setRenameId(null);
        }}
      />
    </AnalyticsWorkspaceLayout>
  );
}
