const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const files = [
  "src/analytics/pages/ExecutiveDashboardPage.tsx",
  "src/analytics/pages/ProductsPage.tsx",
  "src/analytics/pages/CustomersPage.tsx",
  "src/analytics/pages/ExecutiveSalesIntelligencePage.tsx",
  "src/analytics/components/AnalyticsFilterDrawer.tsx",
  "src/analytics/pages/CustomerDetailPage.tsx",
  "src/analytics/pages/CustomerComparisonPage.tsx",
  "src/analytics/components/AnalyticsWorkspaceLayout.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonRevenueChart.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonOpportunities.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonBehaviourSection.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonCollectionTable.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonProductTable.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonCards.tsx",
  "src/analytics/components/customerComparison/CustomerComparisonSelector.tsx",
  "src/analytics/components/customer/CustomerPurchaseTrendSection.tsx",
  "src/analytics/components/customer/CustomerActivitySection.tsx",
  "src/analytics/components/customer/CustomerLostProductsSection.tsx",
  "src/analytics/components/customer/CustomerCollectionSection.tsx",
  "src/analytics/components/customer/CustomerProductSection.tsx",
  "src/analytics/components/customer/CustomerOverviewSection.tsx",
  "src/analytics/pages/ImportCentrePage.tsx",
  "src/analytics/pages/InsightsPage.tsx",
  "src/analytics/pages/ReportBuilderPage.tsx",
  "src/analytics/pages/ComparisonStudioPage.tsx",
  "src/analytics/pages/DataQualityPage.tsx",
  "src/analytics/components/executive/ExecutiveFilterPanel.tsx",
];

for (const file of files) {
  const fullPath = path.join(root, file);
  let content = fs.readFileSync(fullPath, "utf8");
  if (content.includes("useAnalyticsLabels()")) {
    console.log("Skip (already migrated)", file);
    continue;
  }

  content = content.replace(
    /import \{ analyticsLabels \} from (["'])([^"']+)analyticsLabels\1;/,
    "import { useAnalyticsLabels } from $1$2useAnalyticsLabels$1;"
  );

  const fnMatch = content.match(/export default function (\w+)/);
  if (fnMatch) {
    const fnName = fnMatch[1];
    const re = new RegExp(
      `export default function ${fnName}\\([^)]*\\)\\s*\\{`
    );
    content = content.replace(
      re,
      (m) => `${m}\n  const analyticsLabels = useAnalyticsLabels();`
    );
  }

  fs.writeFileSync(fullPath, content);
  console.log("Updated", file);
}
