import { describe, expect, it } from "vitest";
import {
  addPickerTabToWindow,
  assignExtensionToTab,
  closeWindowTab,
  createPickerTab,
  detachTabAtPosition,
  moveTabBetweenWindows,
  selectWindowTab,
} from "#src/extensions/tab-actions";
import type {
  ExtensionDescriptor,
  ExtensionWindow,
} from "#src/extensions/types";

function createExtension(runtimeId: string, name: string): ExtensionDescriptor {
  return {
    runtimeId,
    packageName: name,
    packageVersion: "1.0.0",
    entryUrl: `http://ext-${runtimeId}.localhost:3000/`,
  };
}

function createWindow(
  id: string,
  tabIds: readonly string[],
  activeTabId = tabIds[0],
): ExtensionWindow {
  return {
    id,
    box: { x: 100, y: 100, width: 320, height: 240 },
    tabs: tabIds.map((tabId) => ({
      id: tabId,
      kind: "extension",
      runtimeId: `rt-${tabId}`,
      packageName: `pkg-${tabId}`,
      packageVersion: "1.0.0",
      entryUrl: `http://ext-${tabId}.localhost:3000/`,
    })),
    activeTabId,
  };
}

describe("tabActions", () => {
  it("adds picker tabs, assigns extensions, and selects tabs", () => {
    const initialWindow: ExtensionWindow = {
      id: "win-1",
      box: { x: 50, y: 50, width: 320, height: 240 },
      tabs: [createPickerTab()],
      activeTabId: "",
    };
    initialWindow.activeTabId = initialWindow.tabs[0].id;
    const withSecondTab = addPickerTabToWindow({
      windows: [initialWindow],
      windowId: "win-1",
    });
    expect(withSecondTab[0].tabs).toHaveLength(2);
    const secondTabId = withSecondTab[0].tabs[1].id;
    expect(withSecondTab[0].activeTabId).toBe(secondTabId);
    expect(withSecondTab[0].tabs[1].kind).toBe("picker");
    const descriptor = createExtension("ext-1", "@demo/circuits");
    const assigned = assignExtensionToTab({
      windows: withSecondTab,
      windowId: "win-1",
      tabId: secondTabId,
      extension: descriptor,
    });
    expect(assigned[0].tabs[1]).toEqual({
      id: secondTabId,
      kind: "extension",
      runtimeId: "ext-1",
      packageName: "@demo/circuits",
      packageVersion: "1.0.0",
      entryUrl: descriptor.entryUrl,
    });
    expect(assigned[0].activeTabId).toBe(secondTabId);
    const selected = selectWindowTab({
      windows: assigned,
      windowId: "win-1",
      tabId: initialWindow.tabs[0].id,
    });
    expect(selected[0].activeTabId).toBe(initialWindow.tabs[0].id);
  });
  it("closes tabs while preserving or advancing active selection and removes empty windows", () => {
    const windowItem = createWindow("win-1", ["t1", "t2", "t3"], "t2");
    const closedInactive = closeWindowTab({
      windows: [windowItem],
      windowId: "win-1",
      tabId: "t1",
    });
    expect(closedInactive[0].tabs.map((tab) => tab.id)).toEqual(["t2", "t3"]);
    expect(closedInactive[0].activeTabId).toBe("t2");
    const closedActiveLast = closeWindowTab({
      windows: [createWindow("win-1", ["t1", "t2", "t3"], "t3")],
      windowId: "win-1",
      tabId: "t3",
    });
    expect(closedActiveLast[0].tabs.map((tab) => tab.id)).toEqual(["t1", "t2"]);
    expect(closedActiveLast[0].activeTabId).toBe("t2");
    const closedActiveMiddle = closeWindowTab({
      windows: [windowItem],
      windowId: "win-1",
      tabId: "t2",
    });
    expect(closedActiveMiddle[0].tabs.map((tab) => tab.id)).toEqual([
      "t1",
      "t3",
    ]);
    expect(closedActiveMiddle[0].activeTabId).toBe("t3");
    const closedFinalTab = closeWindowTab({
      windows: [createWindow("win-1", ["t1"])],
      windowId: "win-1",
      tabId: "t1",
    });
    expect(closedFinalTab).toEqual([]);
    const unknownTab = closeWindowTab({
      windows: [windowItem],
      windowId: "win-1",
      tabId: "missing",
    });
    expect(unknownTab).toEqual([windowItem]);
  });
  it("moves tabs between windows and closes source window when emptied", () => {
    const source = createWindow("win-1", ["t1"]);
    const target = createWindow("win-2", ["t2"]);
    const sameWindow = moveTabBetweenWindows({
      windows: [source, target],
      sourceWindowId: "win-1",
      targetWindowId: "win-1",
      tabId: "t1",
    });
    expect(sameWindow).toEqual([source, target]);
    const missingTarget = moveTabBetweenWindows({
      windows: [source, target],
      sourceWindowId: "win-1",
      targetWindowId: "missing",
      tabId: "t1",
    });
    expect(missingTarget).toEqual([source, target]);
    const moved = moveTabBetweenWindows({
      windows: [source, target],
      sourceWindowId: "win-1",
      targetWindowId: "win-2",
      tabId: "t1",
    });
    expect(moved).toHaveLength(1);
    expect(moved[0].id).toBe("win-2");
    expect(moved[0].tabs.map((tab) => tab.id)).toEqual(["t2", "t1"]);
    expect(moved[0].activeTabId).toBe("t1");
  });
  it("detaches a tab from multi-tab windows into a clamped new window and refuses single-tab windows", () => {
    const singleTabWindow = createWindow("win-1", ["t1"]);
    const refused = detachTabAtPosition({
      windows: [singleTabWindow],
      sourceWindowId: "win-1",
      tabId: "t1",
      x: 400,
      y: 300,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    expect(refused).toEqual({ windows: [singleTabWindow], windowId: null });
    const multiTabWindow = createWindow("win-1", ["t1", "t2"], "t2");
    const detached = detachTabAtPosition({
      windows: [multiTabWindow],
      sourceWindowId: "win-1",
      tabId: "t2",
      x: 10,
      y: 5,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    expect(detached.windowId).not.toBeNull();
    expect(detached.windows).toHaveLength(2);
    expect(detached.windows[0].tabs.map((tab) => tab.id)).toEqual(["t1"]);
    expect(detached.windows[0].activeTabId).toBe("t1");
    const newWindow = detached.windows[1];
    expect(newWindow.id).toBe(detached.windowId);
    expect(newWindow.tabs.map((tab) => tab.id)).toEqual(["t2"]);
    expect(newWindow.activeTabId).toBe("t2");
    expect(newWindow.box.x).toBeGreaterThanOrEqual(12);
    expect(newWindow.box.y).toBeGreaterThanOrEqual(12);
  });
});
