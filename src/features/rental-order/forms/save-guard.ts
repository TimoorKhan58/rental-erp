/**
 * Runs a save at most once at a time. A second call while one is running is
 * ignored, and so is any call after it succeeded (the page is moving on to the
 * new record). After a failure the next call runs again.
 */
export function createSaveOnce<T>(save: (values: T) => void | Promise<void>) {
  let locked = false;
  return async (values: T): Promise<void> => {
    if (locked) return;
    locked = true;
    try {
      await save(values);
    } catch (error) {
      locked = false;
      throw error;
    }
  };
}

/**
 * Whether a key press should save the form: Ctrl+Enter or Cmd+Enter, not held
 * down, and not while a window (New customer, search, ...) is open over it.
 */
export function isSaveShortcut(event: KeyboardEvent): boolean {
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return false;
  if (event.repeat || event.defaultPrevented) return false;
  return document.querySelector('[role="dialog"], [role="alertdialog"]') === null;
}
