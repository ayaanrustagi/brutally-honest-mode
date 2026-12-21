import { type Level, settings, save } from "./core";
export const prefs = async () =>
  settings(
    await chrome.storage.local.get(["level", "last", "analytics", "uses"]),
  );
export function tell(data: object) {
  try {
    void chrome.runtime.sendMessage(data).catch(() => {});
  } catch {
    /* Invalidated extension contexts are inert. */
  }
}
export const event = (name: string, level?: Level, size?: string) =>
  tell({ name, level, size });
export async function choose(level: Level) {
  try {
    const old = await prefs();
    if (old.level === level) return true;
    if (await save(chrome.storage.local, level, old.last)) {
      event("level_changed", level);
      return true;
    }
  } catch {
    /* Report failure to the control. */
  }
  return false;
}
export async function consent(toggle: HTMLInputElement) {
  toggle.disabled = true;
  try {
    await chrome.storage.local.set({ analytics: toggle.checked });
  } catch {
    toggle.checked = !toggle.checked;
    toggle.setCustomValidity("Could not save. Please retry.");
    toggle.reportValidity();
  } finally {
    toggle.disabled = false;
  }
}
