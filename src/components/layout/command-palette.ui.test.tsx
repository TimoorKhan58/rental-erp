import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { useCallback, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CommandPalette, useCommandPaletteShortcut } from "./command-palette";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("./use-visible-navigation", () => ({
  useVisibleNavigation: () => ({
    ready: true,
    permissions: [],
    groups: [
      { label: "Orders", items: [{ label: "Orders", href: "/rental-orders" }] },
      { label: "Money", items: [{ label: "Payments", href: "/payments" }] },
    ],
  }),
}));

vi.mock("./quick-actions", async () => {
  const { PlusIcon } = await import("lucide-react");
  return {
    useQuickActions: () => [{ label: "New order", href: "/rental-orders/new", icon: PlusIcon }],
  };
});

function Harness() {
  const [open, setOpen] = useState(false);
  const openPalette = useCallback(() => setOpen(true), []);
  useCommandPaletteShortcut(openPalette);
  return (
    <>
      <input aria-label="Some field" />
      <CommandPalette open={open} onOpenChange={setOpen} />
    </>
  );
}

function renderHarness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
}

describe("Ctrl+K search window (UI revamp step 4)", () => {
  beforeEach(() => push.mockReset());

  it("opens with Ctrl+K and offers New shortcuts and pages before typing", async () => {
    renderHarness();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "New order" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Payments/ })).toBeInTheDocument();
  });

  it("moves with the arrow keys and opens the highlighted row with Enter", async () => {
    renderHarness();
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    const input = await screen.findByRole("combobox");

    expect(screen.getByRole("option", { name: "New order" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getByRole("option", { name: /^Orders/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "Enter" });

    expect(push).toHaveBeenCalledWith("/rental-orders");
  });

  it("finds pages by name as you type", async () => {
    renderHarness();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = await screen.findByRole("combobox");

    fireEvent.change(input, { target: { value: "pay" } });

    expect(await screen.findByRole("option", { name: /Payments/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "New order" })).not.toBeInTheDocument();
  });

  it("leaves '/' alone while typing in a field", () => {
    renderHarness();
    const field = screen.getByRole("textbox", { name: "Some field" });
    field.focus();
    fireEvent.keyDown(field, { key: "/" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
