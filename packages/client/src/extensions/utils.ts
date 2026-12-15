import { infoMessages } from "./messages.js";
import type { ExtensionTab } from "./types.js";

export function formatExtensionHostname(runtimeId: string): string {
  return `ext-${runtimeId}.localhost`;
}

export function getTabLabel(tab: ExtensionTab): string {
  return tab.kind === "extension"
    ? tab.packageName
    : infoMessages.newTabLabel;
}
