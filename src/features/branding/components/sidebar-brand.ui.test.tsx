import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BrandLogo } from "@/components/shared/brand-logo";

import { sidebarLogoTone } from "./sidebar-brand";

vi.mock("../use-branding", () => ({ useBranding: vi.fn() }));

describe("RentCore logo", () => {
  it("is announced once, as RentCore", () => {
    render(<BrandLogo />);
    expect(screen.getAllByRole("img", { name: "RentCore" })).toHaveLength(1);
  });

  it("is announced as RentCore when only the mark shows", () => {
    render(<BrandLogo size="icon" />);
    expect(screen.getByRole("img", { name: "RentCore" })).toBeTruthy();
  });

  it("uses one colour in mono", () => {
    const { container } = render(<BrandLogo tone="mono" />);
    const fills = [...container.querySelectorAll("path[fill]")].map((p) => p.getAttribute("fill"));
    expect(new Set(fills)).toEqual(new Set(["currentColor"]));
  });
});

describe("sidebar logo colours", () => {
  it.each([
    [null, "auto"],
    ["#ffffff", "onLight"],
    ["#ecfdf5", "onLight"],
    ["#1e1b4b", "mono"],
    ["#0f766e", "mono"],
    ["#2dbabd", "mono"],
  ])("on %s is %s", (color, tone) => {
    expect(sidebarLogoTone(color)).toBe(tone);
  });
});
