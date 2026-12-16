import { type DisplayHotkey, formatForDisplay } from "@tanstack/hotkeys";
import type { FormatPrimaryShortcutParameters } from "./types.js";

export function formatPrimaryShortcut({
  commandId,
  bindings,
}: FormatPrimaryShortcutParameters): string | undefined {
  const entry = bindings.find((binding) => binding.commandId === commandId);
  const shortcut = entry?.shortcuts[0];
  if (!shortcut) {
    return undefined;
  }

  return formatForDisplay(shortcut as DisplayHotkey);
}
