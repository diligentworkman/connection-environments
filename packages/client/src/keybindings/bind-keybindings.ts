import {
  getHotkeyManager,
  type HotkeyRegistrationHandle,
  type RegisterableHotkey,
} from "@tanstack/hotkeys";
import type { BindKeybindingsParameters } from "./types.js";

export function bindKeybindings({
  registry,
  bindings,
  target,
}: BindKeybindingsParameters): () => void {
  const manager = getHotkeyManager();
  const handles: HotkeyRegistrationHandle[] = [];
  for (const entry of bindings) {
    for (const shortcut of entry.shortcuts) {
      const handle = manager.register(
        shortcut as RegisterableHotkey,
        (event) => {
          if (event.defaultPrevented) {
            return;
          }
          const command = registry.get(entry.commandId);
          if (!command || !command.isEnabled()) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          command.run();
        },
        {
          target,
          ignoreInputs: true,
          ignoreDefaultPrevented: true,
          preventDefault: false,
          stopPropagation: false,
          enabled: () => Boolean(registry.get(entry.commandId)?.isEnabled()),
        },
      );
      handles.push(handle);
    }
  }

  return () => {
    for (const handle of handles) {
      handle.unregister();
    }
  };
}
