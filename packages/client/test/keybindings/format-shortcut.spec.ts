import { describe, expect, it } from "vitest";
import { graphCommandIds } from "#src/commands/constants";
import { defaultGraphKeybindings } from "#src/keybindings/constants";
import { formatPrimaryShortcut } from "#src/keybindings/format-shortcut";

describe("formatPrimaryShortcut", () => {
  it("formats the primary shortcut for a bound command", () => {
    expect(
      formatPrimaryShortcut({
        commandId: graphCommandIds.undo,
        bindings: defaultGraphKeybindings,
      }),
    ).toBe("Ctrl+Z");
  });
  it("uses the first shortcut when a command has multiple bindings", () => {
    expect(
      formatPrimaryShortcut({
        commandId: graphCommandIds.redo,
        bindings: defaultGraphKeybindings,
      }),
    ).toBe("Ctrl+Shift+Z");
  });
  it("returns undefined for commands without a keybinding", () => {
    expect(
      formatPrimaryShortcut({
        commandId: "graph.unknown",
        bindings: defaultGraphKeybindings,
      }),
    ).toBeUndefined();
  });
  it("returns undefined when a binding has no shortcuts", () => {
    expect(
      formatPrimaryShortcut({
        commandId: "graph.empty",
        bindings: [{ commandId: "graph.empty", shortcuts: [] }],
      }),
    ).toBeUndefined();
  });
});
