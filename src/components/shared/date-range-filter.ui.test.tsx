import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DateRangeFilter } from "./date-range-filter";

describe("DateRangeFilter (UI revamp step 3)", () => {
  it("says 'any' when no dates are picked", () => {
    render(<DateRangeFilter label="Payment date" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Payment date: any date. Pick dates" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Clear/ })).not.toBeInTheDocument();
  });

  it("names the picked dates and clears them", () => {
    const onChange = vi.fn();
    render(<DateRangeFilter label="Payment date" from="2026-01-05" to="2026-01-20" onChange={onChange} />);
    expect(screen.getByRole("button", { name: /^Payment date: 5 Jan( 2026)? – 20 Jan( 2026)?\. Change dates$/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear payment date" }));
    expect(onChange).toHaveBeenCalledWith(undefined, undefined);
  });

  it("a quick choice gives a first day on or before the last day", async () => {
    const onChange = vi.fn();
    render(<DateRangeFilter label="Payment date" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Payment date: any date/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Last 7 days" }));
    const [from, to] = onChange.mock.calls[0] as [string, string];
    expect(from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(from <= to).toBe(true);
  });
});
