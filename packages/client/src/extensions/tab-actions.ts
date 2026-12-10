import {
  clampPanelBox,
  createDefaultPanelBox,
  defaultPanelDimensions,
} from "#src/ui/index";
import type {
  ExtensionDescriptor,
  ExtensionPickerTab,
  ExtensionWindow,
} from "./types.js";

export function createPickerTab(): ExtensionPickerTab {
  return {
    id: crypto.randomUUID(),
    kind: "picker",
  };
}

export function addPickerTabToWindow({
  windows,
  windowId,
}: {
  windows: Array<ExtensionWindow>;
  windowId: string;
}): Array<ExtensionWindow> {
  const tab = createPickerTab();

  return windows.map((windowItem) => {
    if (windowItem.id !== windowId) {
      return windowItem;
    }

    return {
      ...windowItem,
      tabs: [...windowItem.tabs, tab],
      activeTabId: tab.id,
    };
  });
}

export function assignExtensionToTab({
  windows,
  windowId,
  tabId,
  extension,
}: {
  windows: Array<ExtensionWindow>;
  windowId: string;
  tabId: string;
  extension: ExtensionDescriptor;
}): Array<ExtensionWindow> {
  return windows.map((windowItem) => {
    if (windowItem.id !== windowId) {
      return windowItem;
    }

    return {
      ...windowItem,
      tabs: windowItem.tabs.map((tab) => {
        if (tab.id !== tabId) {
          return tab;
        }

        return {
          id: tab.id,
          kind: "extension",
          runtimeId: extension.runtimeId,
          packageName: extension.packageName,
          packageVersion: extension.packageVersion,
          entryUrl: extension.entryUrl,
        };
      }),
      activeTabId: tabId,
    };
  });
}

export function selectWindowTab({
  windows,
  windowId,
  tabId,
}: {
  windows: Array<ExtensionWindow>;
  windowId: string;
  tabId: string;
}): Array<ExtensionWindow> {
  return windows.map((windowItem) => {
    if (windowItem.id !== windowId) {
      return windowItem;
    }

    return {
      ...windowItem,
      activeTabId: tabId,
    };
  });
}

export function closeWindowTab({
  windows,
  windowId,
  tabId,
}: {
  windows: Array<ExtensionWindow>;
  windowId: string;
  tabId: string;
}): Array<ExtensionWindow> {
  const nextWindows: Array<ExtensionWindow> = [];
  for (const windowItem of windows) {
    if (windowItem.id !== windowId) {
      nextWindows.push(windowItem);
      continue;
    }
    const closingIndex = windowItem.tabs.findIndex((tab) => tab.id === tabId);
    if (closingIndex === -1) {
      nextWindows.push(windowItem);
      continue;
    }
    const remainingTabs = windowItem.tabs.filter((tab) => tab.id !== tabId);
    if (remainingTabs.length === 0) {
      continue;
    }
    const nextActiveTabId =
      windowItem.activeTabId === tabId
        ? remainingTabs[Math.min(closingIndex, remainingTabs.length - 1)].id
        : windowItem.activeTabId;
    nextWindows.push({
      ...windowItem,
      tabs: remainingTabs,
      activeTabId: nextActiveTabId,
    });
  }

  return nextWindows;
}

export function moveTabBetweenWindows({
  windows,
  sourceWindowId,
  targetWindowId,
  tabId,
}: {
  windows: Array<ExtensionWindow>;
  sourceWindowId: string;
  targetWindowId: string;
  tabId: string;
}): Array<ExtensionWindow> {
  if (sourceWindowId === targetWindowId) {
    return windows;
  }
  const sourceWindow = windows.find(
    (windowItem) => windowItem.id === sourceWindowId,
  );
  const targetWindow = windows.find(
    (windowItem) => windowItem.id === targetWindowId,
  );
  if (!sourceWindow || !targetWindow) {
    return windows;
  }
  const movingTab = sourceWindow.tabs.find((tab) => tab.id === tabId);
  if (!movingTab) {
    return windows;
  }
  const withoutSourceTab = closeWindowTab({
    windows,
    windowId: sourceWindowId,
    tabId,
  });

  return withoutSourceTab.map((windowItem) => {
    if (windowItem.id !== targetWindowId) {
      return windowItem;
    }

    return {
      ...windowItem,
      tabs: [...windowItem.tabs, movingTab],
      activeTabId: movingTab.id,
    };
  });
}

export function detachTabAtPosition({
  windows,
  sourceWindowId,
  tabId,
  x,
  y,
  viewportWidth,
  viewportHeight,
}: {
  windows: Array<ExtensionWindow>;
  sourceWindowId: string;
  tabId: string;
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
}): { windows: Array<ExtensionWindow>; windowId: string | null } {
  const sourceWindow = windows.find(
    (windowItem) => windowItem.id === sourceWindowId,
  );
  if (!sourceWindow || sourceWindow.tabs.length < 2) {
    return { windows, windowId: null };
  }
  const detachedTab = sourceWindow.tabs.find((tab) => tab.id === tabId);
  if (!detachedTab) {
    return { windows, windowId: null };
  }
  const remainingWindows = closeWindowTab({
    windows,
    windowId: sourceWindowId,
    tabId,
  });
  const windowId = crypto.randomUUID();
  const baseBox = createDefaultPanelBox({
    index: remainingWindows.length,
    viewportWidth,
    viewportHeight,
  });
  const detachedBox = clampPanelBox({
    box: {
      x: x - Math.round(baseBox.width / 2),
      y: y - defaultPanelDimensions.padding,
      width: baseBox.width,
      height: baseBox.height,
    },
    bounds: {
      width: viewportWidth,
      height: viewportHeight,
      padding: defaultPanelDimensions.padding,
    },
    minWidth: defaultPanelDimensions.minWidth,
    minHeight: defaultPanelDimensions.minHeight,
  });

  return {
    windows: [
      ...remainingWindows,
      {
        id: windowId,
        box: detachedBox,
        tabs: [detachedTab],
        activeTabId: detachedTab.id,
      },
    ],
    windowId,
  };
}
