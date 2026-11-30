import { afterEach, describe, expect, it, vi } from "vitest";

import { createSaveOnce, isSaveShortcut } from "./save-guard";

describe("New order save guard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("saves once however often it is asked while saving, and not again after success", async () => {
    let finish = () => {};
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const saveOnce = createSaveOnce(save);

    const first = saveOnce("order");
    await saveOnce("order");
    await saveOnce("order");
    finish();
    await first;
    await saveOnce("order");

    expect(save).toHaveBeenCalledTimes(1);
  });

  it("can be tried again after a failed save", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(undefined);
    const saveOnce = createSaveOnce(save);

    await expect(saveOnce("order")).rejects.toThrow("offline");
    await saveOnce("order");

    expect(save).toHaveBeenCalledTimes(2);
  });

  it("only a fresh Ctrl+Enter or Cmd+Enter saves", () => {
    const press = (init: KeyboardEventInit) => isSaveShortcut(new KeyboardEvent("keydown", init));
    expect(press({ key: "Enter", ctrlKey: true })).toBe(true);
    expect(press({ key: "Enter", metaKey: true })).toBe(true);
    expect(press({ key: "Enter" })).toBe(false);
    expect(press({ key: "Enter", ctrlKey: true, repeat: true })).toBe(false);
  });

  it("does nothing while a window is open over the form", () => {
    document.body.innerHTML = '<div role="dialog"></div>';
    expect(isSaveShortcut(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true }))).toBe(false);
  });
});
