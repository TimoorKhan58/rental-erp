"use client";

import { isValidElement, useState, type ReactNode } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/feedback";
import { SkeletonTable } from "@/components/loading";

export type DataTableColumn<T> = {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
};

export type TableDensity = "comfortable" | "compact";

type DataTableShellProps<T> = {
  columns: Array<DataTableColumn<T>>;
  data: T[];
  getRowId: (row: T) => string;
  isLoading?: boolean;
  density?: TableDensity;
  toolbar?: ReactNode;
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  emptyState?: ReactNode;
  loadingState?: ReactNode;
  pagination?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
  stickyHeader?: boolean;
  /**
   * Phones show each row as a card (UI revamp step 3): the first column is
   * the title, the rest are label/value pairs. "table" keeps a sideways-
   * scrolling table instead.
   */
  mobileLayout?: "cards" | "table";
};

/** Column ids that are row controls rather than data. */
const SELECT_COLUMN_IDS = new Set(["select"]);
const ACTION_COLUMN_IDS = new Set(["actions", "action", "menu"]);

/** A plain-text name for a column, for its label on phone cards. */
function columnLabel(header: ReactNode): string | null {
  if (typeof header === "string") return header;
  if (isValidElement(header)) {
    const props = header.props as { label?: unknown; children?: unknown };
    if (typeof props.label === "string") return props.label;
    if (typeof props.children === "string") return props.children;
  }
  return null;
}

const densityClasses: Record<TableDensity, { head: string; cell: string }> = {
  comfortable: { head: "h-10 px-3", cell: "px-3 py-3" },
  compact: { head: "h-8 px-2.5 text-xs", cell: "px-2.5 py-2 text-xs" },
};

/**
 * DataTableShell — enterprise table layout with toolbar, slots, and density.
 *
 * @example
 * <DataTableShell
 *   columns={columns}
 *   data={rows}
 *   getRowId={(row) => row.id}
 *   toolbar={<PageToolbar>...</PageToolbar>}
 *   search={<SearchInput />}
 *   pagination={<DataPagination meta={meta} onPageChange={setPage} />}
 * />
 */
export function DataTableShell<T>({
  columns,
  data,
  getRowId,
  isLoading = false,
  density = "comfortable",
  toolbar,
  search,
  filters,
  actions,
  emptyState,
  loadingState,
  pagination,
  emptyTitle = "No records found",
  emptyDescription,
  className,
  stickyHeader = true,
  mobileLayout = "cards",
}: DataTableShellProps<T>) {
  const densityStyle = densityClasses[density];
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Only one layout is drawn: cards on phones, the table from tablet up.
  const isPhone = useMediaQuery("(max-width: 767px)");
  const cards = mobileLayout === "cards" && isPhone;

  const selectColumn = columns.find((column) => SELECT_COLUMN_IDS.has(column.id));
  const actionColumn = columns.find((column) => ACTION_COLUMN_IDS.has(column.id));
  const dataColumns = columns.filter(
    (column) => column !== selectColumn && column !== actionColumn,
  );
  const [titleColumn, ...detailColumns] = dataColumns;

  const renderCards = () => (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {data.map((row) => (
        <li key={getRowId(row)} className="space-y-2.5 p-3">
          <div className="flex items-start gap-3">
            {selectColumn ? <div className="pt-0.5">{selectColumn.cell(row)}</div> : null}
            <div className="min-w-0 flex-1 text-sm">{titleColumn?.cell(row)}</div>
            {actionColumn ? <div className="-mt-1 -mr-1 shrink-0">{actionColumn.cell(row)}</div> : null}
          </div>
          {detailColumns.length > 0 ? (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              {detailColumns.map((column) => {
                const label = columnLabel(column.header);
                return (
                  <div key={column.id} className={cn("min-w-0", !label && "col-span-2")}>
                    {label ? <dt className="text-xs text-muted-foreground">{label}</dt> : null}
                    <dd className="min-w-0 text-sm break-words">{column.cell(row)}</dd>
                  </div>
                );
              })}
            </dl>
          ) : null}
        </li>
      ))}
    </ul>
  );

  const renderTableBody = () => {
    if (isLoading) {
      return loadingState ?? <SkeletonTable columns={columns.length} />;
    }

    if (data.length === 0) {
      return (
        emptyState ?? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            className="border-0 bg-transparent"
          />
        )
      );
    }

    return (
      <>
      {cards ? renderCards() : null}
      {cards ? null : (
      <div className="overflow-safe rounded-lg border border-border bg-card">
        <Table>
          <TableHeader
            className={cn(stickyHeader && "sticky top-0 z-[var(--z-sticky)] bg-muted/40")}
          >
            <TableRow>
              {columns.map((column) => (
                <TableHead
                  key={column.id}
                  className={cn(densityStyle.head, column.headerClassName)}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row) => (
              <TableRow key={getRowId(row)}>
                {columns.map((column) => (
                  <TableCell
                    key={column.id}
                    className={cn(densityStyle.cell, column.className)}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      )}
      </>
    );
  };

  return (
    <div className={cn("w-full min-w-0 space-y-3", className)}>
      {toolbar}
      {(search || filters || actions) && (
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center">
            {/* Phones: search, a Filters button and the actions share one row. */}
            <div className="flex items-center gap-2 md:contents">
              {search ? <div className="min-w-0 flex-1 md:w-80 md:flex-none">{search}</div> : null}
              {filters ? (
                <button
                  type="button"
                  onClick={() => setFiltersOpen((open) => !open)}
                  aria-expanded={filtersOpen}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-sm font-medium md:hidden",
                    filtersOpen && "border-primary text-primary",
                  )}
                >
                  <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
                  Filters
                </button>
              ) : null}
              {actions && isPhone ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
            </div>
            {filters ? (
              <div
                className={cn(
                  "flex-col gap-2.5 md:flex md:flex-row md:flex-wrap md:items-center",
                  filtersOpen ? "flex" : "hidden",
                )}
              >
                {filters}
              </div>
            ) : null}
          </div>
          {actions && !isPhone ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </div>
      )}
      {renderTableBody()}
      {pagination ? <div className="pt-1">{pagination}</div> : null}
    </div>
  );
}

/** Backward-compatible alias of Phase 7-001 DataTable. */
export function DataTable<T>(props: Omit<DataTableShellProps<T>, "toolbar" | "search" | "filters" | "actions" | "pagination">) {
  return <DataTableShell {...props} />;
}
