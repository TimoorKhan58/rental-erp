import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DateFilter } from "./date-filter";

describe("DateFilter (UI revamp step 7)", () => {
  it("names the chosen day, or the empty wording", () => {
    const { rerender } = render(<DateFilter label="As of" onChange={vi.fn()} emptyText="today" />);
    expect(screen.getByRole("button", { name: "As of: today. Change date" })).toBeInTheDocument();

    rerender(<DateFilter label="As of" value="2025-03-04" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "As of: 4 Mar 2025. Change date" })).toBeInTheDocument();
  });

  it("the Today shortcut gives today's date as YYYY-MM-DD", async () => {
    const onChange = vi.fn();
    render(<DateFilter label="Go to" value="2025-03-04" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /^Go to:/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Today" }));
    const [value] = onChange.mock.calls[0] as [string];
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
