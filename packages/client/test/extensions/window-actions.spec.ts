import { describe, expect, it } from "vitest";
import type { ExtensionDescriptor } from "#src/extensions/types";
import {
  closeExtensionWindow,
  createInitialExtensionWindows,
  createNewExtensionWindow,
} from "#src/extensions/window-actions";

function createExtension(runtimeId: string, name: string): ExtensionDescriptor {
  return {
    runtimeId,
    packageName: name,
    packageVersion: "1.0.0",
    entryUrl: `http://ext-${runtimeId}.localhost:3000/`,
  };
}

describe("windowActions", () => {
  it("returns no initial windows when extensions list is empty", () => {
    const windows = createInitialExtensionWindows({
      extensions: [],
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    expect(windows).toEqual([]);
  });
  it("creates one initial window containing one tab per extension with the first active", () => {
    const firstExtension = createExtension("ext-1", "@demo/one");
    const secondExtension = createExtension("ext-2", "@demo/two");
    const windows = createInitialExtensionWindows({
      extensions: [firstExtension, secondExtension],
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    expect(windows).toHaveLength(1);
    const [initialWindow] = windows;
    expect(initialWindow.tabs).toHaveLength(2);
    expect(initialWindow.activeTabId).toBe(initialWindow.tabs[0].id);
    expect(initialWindow.tabs[0]).toMatchObject({
      kind: "extension",
      runtimeId: "ext-1",
      packageName: "@demo/one",
    });
    expect(initialWindow.tabs[1]).toMatchObject({
      kind: "extension",
      runtimeId: "ext-2",
      packageName: "@demo/two",
    });
  });
  it("appends a new picker window with cascaded position without mutating existing windows", () => {
    const initial = createInitialExtensionWindows({
      extensions: [createExtension("ext-1", "@demo/one")],
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    const snapshot = [...initial];
    const created = createNewExtensionWindow({
      windows: initial,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    expect(initial).toEqual(snapshot);
    expect(created.windows).toHaveLength(2);
    const addedWindow = created.windows[1];
    expect(addedWindow.id).toBe(created.windowId);
    expect(addedWindow.tabs).toEqual([
      { id: addedWindow.activeTabId, kind: "picker" },
    ]);
    expect(addedWindow.box.x).toBeLessThan(initial[0].box.x);
    expect(addedWindow.box.y).toBeGreaterThan(initial[0].box.y);
  });
  it("closes only the targeted window", () => {
    const first = createNewExtensionWindow({
      windows: [],
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    const second = createNewExtensionWindow({
      windows: first.windows,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    const remaining = closeExtensionWindow({
      windows: second.windows,
      windowId: first.windowId,
    });
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(second.windowId);
  });
});
