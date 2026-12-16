import { graphCommandIds } from "#src/commands/index";
import type { KeybindingEntry } from "./types.js";

export const defaultGraphKeybindings: readonly KeybindingEntry[] = [
  {
    commandId: graphCommandIds.undo,
    shortcuts: ["Mod+Z"],
  },
  {
    commandId: graphCommandIds.redo,
    shortcuts: ["Mod+Shift+Z", "Mod+Y"],
  },
  {
    commandId: graphCommandIds.deleteSelected,
    shortcuts: ["Delete", "Backspace"],
  },
  {
    commandId: graphCommandIds.selectAll,
    shortcuts: ["Mod+A"],
  },
  {
    commandId: graphCommandIds.clearSelection,
    shortcuts: ["Escape"],
  },
];
