import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useSaveOnce } from "./use-save-once";

const setup = () => {
  const open = vi.fn();
  const { result } = renderHook(() => useSaveOnce(open));
  return { open, saveOnce: result.current };
};

describe("useSaveOnce", () => {
  it("ignores a second click while the first is saving, and afterwards", async () => {
    const { open, saveOnce } = setup();
    const save = vi.fn().mockResolvedValue({ id: "rec-1" });
    await Promise.all([saveOnce(save), saveOnce(save)]);
    await saveOnce(save);
    expect(save).toHaveBeenCalledTimes(1);
    expect(open.mock.calls).toEqual([["rec-1"]]);
  });

  it("sends the same id again after a lost reply", async () => {
    const { open, saveOnce } = setup();
    const save = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ id: "rec-1" });
    await expect(saveOnce(save)).rejects.toThrow("offline");
    await saveOnce(save);
    expect(save.mock.calls[0]![0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(save.mock.calls[1]![0]).toBe(save.mock.calls[0]![0]);
    expect(open.mock.calls).toEqual([["rec-1"]]);
  });

  it("opens the record an earlier try saved when the form changed since", async () => {
    const { open, saveOnce } = setup();
    await saveOnce(() =>
      Promise.reject(Object.assign(new Error("x"), { details: { savedId: "rec-9" } })),
    );
    expect(open.mock.calls).toEqual([["rec-9"]]);
  });
});
