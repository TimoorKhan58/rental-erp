"use client";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { cn, getPageRange, getPaginationLabel } from "@/lib/utils";
import type { PaginationMeta } from "@/types/api";

type DataPaginationProps = {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  className?: string;
};

export function DataPagination({
  meta,
  onPageChange,
  className,
}: DataPaginationProps) {
  const pages = getPageRange(meta.page, meta.totalPages);

  if (meta.totalPages <= 1) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>{getPaginationLabel(meta)}</p>
    );
  }

  return (
    // Count on the left, page buttons on the right (stacked on phones).
    <div
      className={cn(
        "flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <p className="text-sm text-muted-foreground">{getPaginationLabel(meta)}</p>
      <Pagination className="mx-0 w-auto justify-start sm:justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              onClick={(event) => {
                event.preventDefault();
                if (meta.page > 1) {
                  onPageChange(meta.page - 1);
                }
              }}
              aria-disabled={meta.page <= 1}
              className={meta.page <= 1 ? "pointer-events-none opacity-50" : undefined}
            />
          </PaginationItem>

          {pages.map((page: number | "ellipsis", index: number) =>
            page === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={page}>
                <PaginationLink
                  href="#"
                  isActive={page === meta.page}
                  onClick={(event) => {
                    event.preventDefault();
                    onPageChange(page);
                  }}
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            ),
          )}

          <PaginationItem>
            <PaginationNext
              href="#"
              onClick={(event) => {
                event.preventDefault();
                if (meta.page < meta.totalPages) {
                  onPageChange(meta.page + 1);
                }
              }}
              aria-disabled={meta.page >= meta.totalPages}
              className={
                meta.page >= meta.totalPages ? "pointer-events-none opacity-50" : undefined
              }
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
