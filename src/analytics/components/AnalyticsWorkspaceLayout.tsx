/**
 * Full-screen Analytics workspace — hides AppShell chrome via fixed overlay.
 * Analytics module only; no AppShell changes required.
 */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AnalyticsDrilldownProvider } from "../context/AnalyticsDrilldownContext";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import AnalyticsSavedViewsBar from "./interactive/AnalyticsSavedViewsBar";
import AnalyticsNav from "./AnalyticsNav";
import "../components/executive/executive.css";
import "./interactive/analytics-interactive.css";

type Props = {
  title: string;
  subtitle?: string;
  meta?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
  /** Light content area (Import Centre). Default dark BI theme. */
  variant?: "dark" | "light";
  showNav?: boolean;
  showSavedViews?: boolean;
  className?: string;
};

export default function AnalyticsWorkspaceLayout({
  title,
  subtitle,
  meta,
  toolbar,
  children,
  variant = "dark",
  showNav = true,
  showSavedViews = true,
  className = "",
}: Props) {
  const analyticsLabels = useAnalyticsLabels();
  return (
    <AnalyticsDrilldownProvider>
    <div
      className={`ax-workspace ax-exec${
        variant === "light" ? " ax-workspace--light" : ""
      } ${className}`.trim()}
      data-analytics-workspace
      data-saved-view="default"
    >
      <div className="ax-workspace-inner ax-exec-inner">
        <header className="ax-workspace-header">
          <div className="ax-workspace-header-top">
            <Link to="/returns" className="ax-workspace-back">
              ← {analyticsLabels.backToDashboard}
            </Link>
            {toolbar ? (
              <div className="ax-workspace-toolbar">{toolbar}</div>
            ) : null}
          </div>
          <div className="ax-workspace-title-block">
            <p className="ax-workspace-eyebrow">{analyticsLabels.moduleName}</p>
            <h1 className="ax-workspace-title">{title}</h1>
            {subtitle ? (
              <p className="ax-workspace-subtitle">{subtitle}</p>
            ) : null}
            {meta ? <div className="ax-workspace-meta">{meta}</div> : null}
          </div>
          {showNav ? (
            <nav className="ax-workspace-nav" aria-label="Analytics sections">
              <AnalyticsNav compact />
            </nav>
          ) : null}
          {showSavedViews ? <AnalyticsSavedViewsBar /> : null}
        </header>

        <main className="ax-workspace-main">{children}</main>
      </div>
    </div>
    </AnalyticsDrilldownProvider>
  );
}

/** Semantic section wrapper for KPI / chart / table blocks. */
export function AnalyticsSection({
  title,
  children,
  className = "",
  viewTag,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  /** Saved-view visibility tag (finance, sales, detail, etc.) */
  viewTag?: string;
}) {
  return (
    <section
      className={`ax-workspace-section ${className}`.trim()}
      data-view-tag={viewTag}
    >
      {title ? (
        <h2 className="ax-workspace-section-title">{title}</h2>
      ) : null}
      {children}
    </section>
  );
}
