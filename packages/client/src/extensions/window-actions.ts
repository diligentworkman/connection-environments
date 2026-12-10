import { createDefaultPanelBox } from "#src/ui/index";
import { createPickerTab } from "./tab-actions.js";
import type {
  ExtensionDescriptor,
  ExtensionFrameTab,
  ExtensionTab,
  ExtensionWindow,
} from "./types.js";

function createExtensionFrameTab(
  extension: ExtensionDescriptor,
): ExtensionFrameTab {
  return {
    id: crypto.randomUUID(),
    kind: "extension",
    runtimeId: extension.runtimeId,
    packageName: extension.packageName,
    packageVersion: extension.packageVersion,
    entryUrl: extension.entryUrl,
  };
}

export function createInitialExtensionWindows({
  extensions,
  viewportWidth,
  viewportHeight,
}: {
  extensions: Array<ExtensionDescriptor>;
  viewportWidth: number;
  viewportHeight: number;
}): Array<ExtensionWindow> {
  if (extensions.length === 0) {
    return [];
  }
  const tabs: Array<ExtensionTab> = extensions.map(createExtensionFrameTab);

  return [
    {
      id: crypto.randomUUID(),
      box: createDefaultPanelBox({
        index: 0,
        viewportWidth,
        viewportHeight,
      }),
      tabs,
      activeTabId: tabs[0].id,
    },
  ];
}

export function createNewExtensionWindow({
  windows,
  viewportWidth,
  viewportHeight,
}: {
  windows: Array<ExtensionWindow>;
  viewportWidth: number;
  viewportHeight: number;
}): { windows: Array<ExtensionWindow>; windowId: string } {
  const tab = createPickerTab();
  const windowId = crypto.randomUUID();
  const nextWindow: ExtensionWindow = {
    id: windowId,
    box: createDefaultPanelBox({
      index: windows.length,
      viewportWidth,
      viewportHeight,
    }),
    tabs: [tab],
    activeTabId: tab.id,
  };

  return {
    windows: [...windows, nextWindow],
    windowId,
  };
}

export function closeExtensionWindow({
  windows,
  windowId,
}: {
  windows: Array<ExtensionWindow>;
  windowId: string;
}): Array<ExtensionWindow> {
  return windows.filter((windowItem) => windowItem.id !== windowId);
}
