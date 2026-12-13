"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Wallet,
  TrendingUp,
  Receipt,
  CalendarDays,
  Ticket,
  Boxes,
  LayoutDashboard,
  Truck,
  ChartColumn,
  ArrowUpRight,
} from "lucide-react";
import { ROUTES } from "@/config/routes";
import {
  formatCurrency as money,
  formatNumber as number,
  cn,
} from "@/lib/utils";
import {
  useCashFlow,
  useProfitLoss,
} from "@/features/financial-report/hooks/use-financial-report";
import type {
  InsightRange,
  BusinessInsights,
} from "@/modules/reporting/domain/business-insights.types";
import { useBusinessInsights } from "../insights/use-business-insights";
import {
  CustomersTab,
  MoneyTab,
  OverviewTab,
  SeasonsTab,
  StockTab,
} from "../insights/business-insights-section";
import { deriveInsights } from "../insights/derive-insights";
import type { LiveDashboardSummary } from "../types";
import { TodayWorklist } from "./today/today-worklist";

const Trend = dynamic(
  () =>
    import("../insights/business-insights-charts").then(
      (m) => m.MoneyTrendChart,
    ),
  { ssr: false },
);
const panel =
  "min-w-0 rounded-xl border border-border bg-card p-4 shadow-soft sm:p-5";
const field = "rounded-lg border border-border bg-card px-3 py-2 text-sm";
const heading = "mb-3 text-base font-semibold tracking-tight";
const day = 86400000;
const sections = [
  "Growth",
  "Inventory",
  "Customers",
  "Cash flow",
  "Costs",
  "Forecast",
  "Seasons",
];
const iso = (s: string) => s.slice(0, 10);

function Period({
  today,
  range,
  setRange,
}: {
  today: string;
  range: InsightRange;
  setRange: (r: InsightRange) => void;
}) {
  const [custom, setCustom] = useState(false);
  const [days, setDays] = useState(30);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className={field}
        aria-label="Period"
        value={custom ? 0 : days}
        onChange={(e) => {
          const n = Number(e.target.value);
          setCustom(!n);
          if (n) {
            setDays(n);
            setRange({
              ...range,
              from: new Date(Date.parse(today) - (n - 1) * day)
                .toISOString()
                .slice(0, 10),
              to: today,
            });
          }
        }}
      >
        {[1, 7, 30, 90, 180, 365, 0].map((n) => (
          <option key={n} value={n}>
            {n === 0
              ? "Custom dates"
              : n === 1
                ? "Today"
                : "Last " + n + " days"}
          </option>
        ))}
      </select>
      <select
        className={field}
        aria-label="Compare with"
        value={range.comparison}
        onChange={(e) =>
          setRange({
            ...range,
            comparison: e.target.value === "year" ? "year" : "prior",
          })
        }
      >
        <option value="prior">vs Prior period</option>
        <option value="year">vs Last year</option>
      </select>
      {custom && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const from = String(f.get("from")),
              to = String(f.get("to"));
            const diff = Date.parse(to) - Date.parse(from);
            if (diff < 0 || diff >= 365 * day) {
              const end = e.currentTarget.elements.namedItem(
                "to",
              ) as HTMLInputElement;
              end.setCustomValidity(
                "Choose an ordered range of up to 365 days.",
              );
              end.reportValidity();
              return;
            }
            setRange({ ...range, from, to });
          }}
          onInput={(e) =>
            (
              e.currentTarget.elements.namedItem("to") as HTMLInputElement
            ).setCustomValidity("")
          }
        >
          {(["from", "to"] as const).map((k) => (
            <input
              key={k}
              className={field}
              type="date"
              name={k}
              aria-label={k}
              min="2000-01-01"
              max={today}
              required
              defaultValue={range[k]}
            />
          ))}
          <button className={field}>Apply</button>
        </form>
      )}
    </div>
  );
}

function Forecast({ data }: { data: BusinessInsights }) {
  return (
    <section className={panel}>
      <h2 className={heading}>Upcoming bookings</h2>
      <p className="text-xs text-muted-foreground">
        Confirmed and reserved events starting after today · cumulative booked
        value
      </p>
      {data.upcoming?.map((x) => (
        <div
          key={x.days}
          className="flex flex-wrap justify-between gap-2 border-b py-3 text-sm"
        >
          <span>Next {x.days} days</span>
          <span>{number(x.orders)} orders</span>
          <strong>{money(x.bookedValue)}</strong>
        </div>
      ))}
      <h3 className="mt-4 font-semibold">Capacity check · next 30 days</h3>
      {data.capacityRisks?.length ? (
        data.capacityRisks.map((x, i) => (
          <p key={i} className="mt-2 text-sm">
            {x.date} · {x.name} · {number(x.gap)} above owned stock
          </p>
        ))
      ) : (
        <p className="text-sm">No demand above owned stock identified.</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Peak demand by event date. Check repairs, warehouse location and
        supplier cover before confirming availability.
      </p>
      <Link
        className="mt-3 inline-block text-sm text-primary"
        href={ROUTES.rentalOrdersCalendar}
      >
        Open calendar →
      </Link>
    </section>
  );
}

function Payback({ data }: { data: BusinessInsights }) {
  const [cost, setCost] = useState(""),
    [saving, setSaving] = useState("");
  return (
    <section className={panel}>
      <h2 className={heading}>Buy or hire?</h2>
      <p className="mb-3 text-sm">
        Spent {money(data.money.hireInCost)} on supplier rentals in the selected
        period. Estimate how much of that cost a purchase could avoid.
      </p>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label>
          Purchase cost
          <input
            className={cn(field, "block w-full")}
            type="number"
            min="0"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <label>
          Monthly savings after upkeep
          <input
            className={cn(field, "block w-full")}
            type="number"
            min="0"
            value={saving}
            onChange={(e) => setSaving(e.target.value)}
          />
        </label>
        <output>
          {+cost > 0 && +saving > 0
            ? "Simple payback · " + (+cost / +saving).toFixed(1) + " months"
            : "Enter positive amounts to estimate payback."}
        </output>
      </div>
    </section>
  );
}

function Cash({ range }: { range: InsightRange }) {
  const cash = useCashFlow({ dateFrom: range.from, dateTo: range.to });
  return (
    <section className={panel}>
      <h2 className={heading}>Operating cash flow</h2>
      {cash.data ? (
        <p>
          {money(cash.data.cashFromOperations)} · Receipts{" "}
          {money(cash.data.cashReceipts)} · Payments{" "}
          {money(cash.data.cashPayments)}
        </p>
      ) : cash.isError ? (
        "Cash flow unavailable"
      ) : (
        "Loading cash flow…"
      )}
      <Link href={ROUTES.reportsCashFlow} className="text-sm text-primary">
        Cash flow report →
      </Link>
    </section>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const low = Math.min(...values),
    span = Math.max(...values) - low;
  return (
    <svg
      className="h-9 w-24 shrink-0 text-teal-600"
      aria-hidden
      viewBox="0 0 100 36"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        points={values
          .map((n, i) =>
            [
              (i * 100) / (values.length - 1),
              span ? 33 - ((n - low) * 30) / span : 18,
            ].join(","),
          )
          .join(" ")}
      />
    </svg>
  );
}

function Overview({
  data,
  financial,
  summary,
  open,
}: {
  data: BusinessInsights;
  financial: boolean;
  summary: LiveDashboardSummary;
  open: (s: string) => void;
}) {
  const { headline: h, period: p, monthly, products, money: cash } = data;
  const [chart, setChart] = useState("Financials");
  const current = useProfitLoss(
    {
      dateFrom: iso(p.from),
      dateTo: iso(p.to),
      trend: monthly[0]?.month.length === 10 ? "daily" : "monthly",
    },
    { enabled: financial },
  );
  const previous = useProfitLoss(
    { dateFrom: iso(p.previousFrom), dateTo: iso(p.previousTo) },
    { enabled: financial },
  );
  const units = products.reduce(
    (s, x) => s + (x.utilizationPercent === null ? 0 : x.unitsOwned),
    0,
  );
  const utilization = units
    ? products.reduce(
        (s, x) => s + (x.utilizationPercent ?? 0) * x.unitsOwned,
        0,
      ) / units
    : null;
  const ledger = financial ? current.data : undefined;
  const points = new Map(ledger?.trend?.map((x) => [x.period, x]));
  const financialRows = monthly.map((x) => {
    const point = points.get(x.month);
    const revenue = point?.revenue ?? 0,
      expenses = point?.expenses ?? 0;
    return {
      label: x.month.length === 10 ? x.month.slice(5) : x.month,
      booked: revenue,
      expenses,
      collected: revenue - expenses,
    };
  });
  const showLedger = chart === "Financials" && !!ledger?.trend;
  const change = (a?: number, b?: number) =>
    a !== undefined && b !== undefined && b > 0 ? ((a - b) * 100) / b : null;
  const margin =
    ledger && ledger.totalRevenue > 0
      ? ((ledger.netProfit / ledger.totalRevenue) * 100).toFixed(1) + "% margin"
      : null;
  const finance = (v?: number) =>
    v === undefined ? (current.isError ? "Unavailable" : "…") : money(v);
  const metrics = [
    ...(financial
      ? [
          {
            title: "Revenue",
            value: finance(ledger?.totalRevenue),
            delta: change(ledger?.totalRevenue, previous.data?.totalRevenue),
            icon: Wallet,
            href: ROUTES.reportsRevenue,
            series: ledger?.trend
              ? financialRows.map((x) => x.booked)
              : undefined,
          },
          {
            title: "Net profit",
            value: finance(ledger?.netProfit),
            delta: change(ledger?.netProfit, previous.data?.netProfit),
            icon: TrendingUp,
            href: ROUTES.reportsProfitLoss,
            series: ledger?.trend
              ? financialRows.map((x) => x.collected)
              : undefined,
            note: margin,
          },
          {
            title: "Expenses",
            value: finance(ledger?.totalExpenses),
            delta: change(ledger?.totalExpenses, previous.data?.totalExpenses),
            icon: Receipt,
            href: ROUTES.reportsExpenses,
            series: ledger?.trend
              ? financialRows.map((x) => x.expenses)
              : undefined,
          },
        ]
      : [
          {
            title: "Booked value",
            value: money(h.bookedValue.current),
            delta: h.bookedValue.changePercent,
            icon: Wallet,
            section: "Growth",
            series: monthly.map((x) => x.bookedValue),
          },
          {
            title: "Cash collected",
            value: money(cash.collected),
            delta: h.collected.changePercent,
            icon: TrendingUp,
            section: "Cash flow",
            series: monthly.map((x) => x.collected),
          },
          {
            title: "Expenses",
            value: money(cash.expenses),
            delta: h.expenses.changePercent,
            icon: Receipt,
            section: "Costs",
            series: monthly.map((x) => x.expenses),
          },
        ]),
    {
      title: "Bookings",
      value: number(h.orders.current),
      delta: h.orders.changePercent,
      icon: CalendarDays,
      section: "Growth",
      series: monthly.map((x) => x.orders),
    },
    {
      title: "Avg. booking value",
      value: money(h.averageOrderValue.current),
      delta: h.averageOrderValue.changePercent,
      icon: Ticket,
      section: "Growth",
      series: monthly.map((x) => (x.orders ? x.bookedValue / x.orders : 0)),
    },
    {
      title: "Inventory utilization",
      value: utilization === null ? "—" : utilization.toFixed(1) + "%",
      delta: null,
      icon: Boxes,
      section: "Inventory",
      note: "Weighted by owned units",
    },
  ];
  const cards = deriveInsights(data);
  const rows = monthly.map((x) => ({
    label: x.month.length === 10 ? x.month.slice(5) : x.month,
    booked: x.bookedValue,
    collected: x.collected,
    expenses: x.expenses,
  }));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {metrics.map((m, i) => {
          const Icon = m.icon;
          const body = (
            <>
              <div className="flex items-center gap-2 text-xs font-medium sm:text-sm">
                <Icon
                  className={cn(
                    "size-7 shrink-0 rounded-lg p-1",
                    [
                      "bg-teal-500/10 text-teal-600",
                      "bg-blue-500/10 text-blue-500",
                      "bg-amber-500/10 text-amber-600",
                      "bg-violet-500/10 text-violet-500",
                      "bg-cyan-500/10 text-cyan-600",
                      "bg-rose-500/10 text-rose-500",
                    ][i],
                  )}
                />
                {m.title}
              </div>
              <div className="my-2 flex flex-wrap items-center justify-between gap-1">
                <strong className="text-lg tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-2xl">
                  {m.value}
                </strong>
                {"series" in m && m.series && <Spark values={m.series} />}
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {m.delta !== null ? (
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5",
                      m.delta === 0
                        ? "bg-muted"
                        : m.delta > 0 === (i === 2)
                          ? "bg-destructive/10 text-destructive"
                          : "bg-teal-500/10 text-teal-700 dark:text-teal-300",
                    )}
                  >
                    {m.delta > 0 ? "+" : ""}
                    {m.delta.toFixed(1)}%
                  </span>
                ) : i !== 5 ? (
                  "No comparison"
                ) : null}
                {"note" in m && m.note}
              </div>
            </>
          );
          const style = cn(
            panel,
            "text-left transition-colors hover:border-teal-500",
          );
          return "href" in m && m.href ? (
            <Link className={style} key={m.title} href={m.href}>
              {body}
            </Link>
          ) : (
            <button
              className={style}
              key={m.title}
              onClick={() => open(("section" in m && m.section) || "Growth")}
            >
              {body}
            </button>
          );
        })}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <section className={panel}>
          <div className="flex flex-wrap justify-between gap-2 mb-3">
            <h2 className="font-semibold">Business performance</h2>
            {ledger?.trend && (
              <select
                aria-label="Chart"
                className={field}
                value={chart}
                onChange={(e) => setChart(e.target.value)}
              >
                <option>Financials</option>
                <option>Bookings and cash</option>
              </select>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {showLedger
              ? "Posted revenue, net profit and expenses"
              : "Booking value, cash received and recorded expenses"}{" "}
            · {monthly[0]?.month.length === 10 ? "daily" : "monthly"}
          </p>
          <div className="mt-4 h-64">
            <Trend
              data={showLedger ? financialRows : rows}
              ledger={showLedger}
            />
          </div>
        </section>
        <section className={panel}>
          <h2 className={heading}>Owner insights</h2>
          {data.capacityRisks?.length ? (
            <button
              className="mb-2 text-left text-sm text-primary"
              onClick={() => open("Forecast")}
            >
              Check peak demand for {data.capacityRisks[0].name} →
            </button>
          ) : null}
          {cards.slice(0, 3).map((c) => (
            <div key={c.id} className="border-t py-2">
              <strong className="text-sm">{c.title}</strong>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {c.detail}
              </p>
            </div>
          ))}
          {!cards.length && (
            <p className="text-sm">Insights appear as orders accumulate.</p>
          )}
          <button
            className="flex items-center gap-1 text-sm text-primary"
            onClick={() => open("Growth")}
          >
            All insights <ArrowUpRight className="size-4" />
          </button>
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Forecast data={data} />
        <div className="space-y-4">
          <section className={panel}>
            <h2 className={heading}>Payment recovery · today</h2>
            <strong className="text-xl">
              {money(cash.outstanding)} outstanding
            </strong>
            <div className="my-3 h-2 overflow-hidden rounded-full bg-teal-500/50">
              <div
                className="h-full bg-rose-500"
                style={{
                  width:
                    (cash.outstanding
                      ? Math.min(100, (100 * cash.overdue) / cash.outstanding)
                      : 0) + "%",
                }}
              />
            </div>
            <button
              onClick={() => open("Cash flow")}
              className="text-sm text-primary"
            >
              {money(cash.overdue)} overdue · See aging →
            </button>
          </section>
          <TodayWorklist summary={summary} onlyOpen title="Needs attention" />
        </div>
      </div>
      <section className={panel}>
        <h2 className={heading}>Top products by booked sales</h2>
        {[...products]
          .filter((x) => x.revenue > 0)
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 5)
          .map((x) => (
            <button
              className="flex w-full flex-wrap justify-between gap-2 border-t py-3 text-left text-sm"
              key={x.productId}
              onClick={() => open("Inventory")}
            >
              <span>{x.name}</span>
              <strong>{money(x.revenue)}</strong>
            </button>
          ))}
        <button
          className="text-sm text-primary"
          onClick={() => open("Inventory")}
        >
          Inventory performance →
        </button>
      </section>
    </div>
  );
}

function Reports({
  summary,
  financial,
  children,
}: {
  summary: LiveDashboardSummary;
  financial: boolean;
  children: ReactNode;
}) {
  const today = summary.worklist.today;
  const [page, setPage] = useState("Overview");
  const [section, setSection] = useState("Growth");
  const [range, setRange] = useState<InsightRange>(() => ({
    from: iso(new Date(Date.parse(today) - 29 * day).toISOString()),
    to: today,
    comparison: "prior",
  }));
  const query = useBusinessInsights(12, page !== "Operations", range);
  const data = query.data;
  const open = (name: string) => {
    setSection(name);
    setPage("Business analytics");
    document.getElementById("main-content")?.scrollTo?.({ top: 0 });
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3 border-b">
          {["Overview", "Operations", "Business analytics"].map((name, i) => {
            const Icon = [LayoutDashboard, Truck, ChartColumn][i];
            return (
              <button
                key={name}
                aria-pressed={page === name}
                onClick={() => setPage(name)}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 border-transparent py-3 text-sm font-medium text-muted-foreground",
                  page === name &&
                    "border-teal-600 text-teal-700 dark:text-teal-300",
                )}
              >
                <Icon className="size-4" />
                {name}
              </button>
            );
          })}
        </div>
        <div hidden={page === "Operations"}>
          <Period today={today} range={range} setRange={setRange} />
        </div>
      </div>
      {page === "Operations" ? (
        children
      ) : (
        <>
          {query.isError && (
            <div role="alert">
              Could not refresh business reports.{" "}
              <button className="underline" onClick={() => query.refetch()}>
                Retry
              </button>
            </div>
          )}
          {!data ? (
            query.isLoading && <p role="status">Loading business reports…</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {range.from} – {range.to} · Compared with{" "}
                {iso(data.period.previousFrom)} – {iso(data.period.previousTo)}
              </p>
              {page === "Overview" ? (
                <Overview
                  financial={financial}
                  summary={summary}
                  open={open}
                  data={data}
                />
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {sections.map((s) => (
                      <button
                        key={s}
                        className={cn(
                          field,
                          section === s && "bg-teal-700 text-white",
                        )}
                        aria-pressed={section === s}
                        onClick={() => setSection(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  {section === "Growth" && (
                    <OverviewTab data={data} cards={deriveInsights(data)} />
                  )}
                  {section === "Inventory" && (
                    <>
                      <StockTab data={data} />
                      <Payback data={data} />
                    </>
                  )}
                  {section === "Customers" && (
                    <>
                      <p className={panel}>
                        {number(data.inactiveCustomers ?? 0)} previously active
                        customers without bookings in the last 90 days
                      </p>
                      <CustomersTab data={data} />
                    </>
                  )}
                  {section === "Cash flow" && (
                    <>
                      {financial && <Cash range={range} />}
                      <MoneyTab data={data} />
                    </>
                  )}
                  {section === "Costs" && (
                    <>
                      <section className={panel}>
                        <h2 className={heading}>Cost review</h2>
                        <p>Recorded expenses · {money(data.money.expenses)}</p>
                        <p>Supplier rentals · {money(data.money.hireInCost)}</p>
                        <p>
                          Damage charges · {money(data.money.damageCharges)}
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          Amounts can overlap. Damage charges are recoveries
                          billed, not repair costs.
                        </p>
                        {financial && (
                          <Link
                            className="text-primary"
                            href={ROUTES.reportsExpenses}
                          >
                            Expense breakdown →
                          </Link>
                        )}
                      </section>
                      <Payback data={data} />
                    </>
                  )}
                  {section === "Forecast" && <Forecast data={data} />}
                  {section === "Seasons" && <SeasonsTab data={data} />}
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export function DashboardWorkspace({
  summary,
  operational,
  financial,
  children,
}: {
  summary: LiveDashboardSummary;
  operational: boolean;
  financial: boolean;
  children: ReactNode;
}) {
  if (!operational || summary.moneyHidden) return <>{children}</>;
  return (
    <Reports
      key={summary.worklist.today}
      financial={financial}
      summary={summary}
    >
      {children}
    </Reports>
  );
}
