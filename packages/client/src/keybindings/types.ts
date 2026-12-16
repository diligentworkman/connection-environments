import type { CommandRegistry } from "#src/commands/index";

export type KeybindingEntry = {
  commandId: string;
  shortcuts: readonly string[];
};

export type BindKeybindingsParameters = {
  registry: CommandRegistry;
  bindings: readonly KeybindingEntry[];
  target?: Document | HTMLElement;
};

export type FormatPrimaryShortcutParameters = {
  commandId: string;
  bindings: readonly KeybindingEntry[];
};
