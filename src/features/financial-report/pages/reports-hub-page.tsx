"use client";

import Link from "next/link";
import {
  ArrowDownUpIcon,
  BarChart3Icon,
  BoxesIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  HammerIcon,
  LandmarkIcon,
  type LucideIcon,
  PackageIcon,
  ReceiptIcon,
  RotateCcwIcon,
  ScaleIcon,
  ShoppingCartIcon,
  TrendingUpIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
  WarehouseIcon,
  WrenchIcon,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout";
import { SectionCard } from "@/components/design-system/card";
import { ROUTES } from "@/config/routes";
import { REPORT_GROUPS, REPORT_HUB_CARDS } from "../mappers/report-hub.mapper";
import { useFinancialReportPermissions } from "../hooks";

/** One picture per report, so the cards can be told apart at a glance. */
const REPORT_ICONS: Record<string, LucideIcon> = {
  "Profit & Loss": TrendingUpIcon,
  "Cash Flow": ArrowDownUpIcon,
  "Balance Sheet": ScaleIcon,
  Revenue: WalletIcon,
  Expenses: ReceiptIcon,
  Analytics: BarChart3Icon,
  "Rental Performance": ClipboardListIcon,
  Customers: UsersIcon,
  Products: PackageIcon,
  Inventory: BoxesIcon,
  Warehouses: WarehouseIcon,
  Procurement: ShoppingCartIcon,
  Suppliers: LandmarkIcon,
  Dispatches: TruckIcon,
  Returns: RotateCcwIcon,
  Repairs: HammerIcon,
  Maintenance: WrenchIcon,
};

/**
 * Reports, grouped by the question being asked. One set of links (the
 * cards): the chip row that repeated all 18 reports above them is gone here,
 * and each report keeps its own row for switching between reports.
 */
export function ReportsHubPage() {
  const { canReadFinancial, canReadOperational } = useFinancialReportPermissions();

  const visible = REPORT_HUB_CARDS.filter((card) =>
    card.category === "financial" ? canReadFinancial : canReadOperational,
  );

  return (
    <PageContainer>
      <PageHeader
        title="Reports"
        description="Pick the question you want answered. Every report can be downloaded as a CSV file."
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Reports" },
        ]}
        actions={null}
      />

      <div className="space-y-6">
        {REPORT_GROUPS.map((group) => {
          const cards = visible.filter((card) => card.group === group.id);
          if (cards.length === 0) {
            return null;
          }
          return (
            <SectionCard key={group.id} title={group.title} description={group.hint}>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map((card) => {
                  const Icon = REPORT_ICONS[card.title] ?? BarChart3Icon;
                  return (
                    <li key={card.href}>
                      <Link
                        href={card.href}
                        className="group flex h-full items-start gap-3 rounded-lg border border-border p-3.5 transition-colors hover:border-primary/40 hover:bg-muted/40"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground group-hover:bg-primary/10 group-hover:text-primary">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{card.title}</span>
                          <span className="mt-0.5 block text-[length:var(--text-small)] text-muted-foreground">
                            {card.description}
                          </span>
                        </span>
                        <ChevronRightIcon
                          className="mt-2 size-4 shrink-0 text-muted-foreground group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          );
        })}

        {visible.length === 0 ? (
          <SectionCard title="No access">
            <p className="text-sm text-muted-foreground">
              You do not have permission to view reports. Ask the owner if you need access.
            </p>
          </SectionCard>
        ) : null}
      </div>
    </PageContainer>
  );
}
