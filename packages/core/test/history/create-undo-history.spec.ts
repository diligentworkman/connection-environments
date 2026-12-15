import { describe, expect, it } from "vitest";
import { createUndoHistory } from "#src/history/create-undo-history";

describe("createUndoHistory", () => {
  it("pushes, peeks, undoes, and redoes entries in LIFO order", () => {
    const history = createUndoHistory<string>();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
    expect(history.peekUndo()).toBeUndefined();
    expect(history.peekRedo()).toBeUndefined();
    expect(history.undo()).toBeUndefined();
    expect(history.redo()).toBeUndefined();
    history.push("first");
    history.push("second");
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
    expect(history.peekUndo()).toBe("second");
    expect(history.undo()).toBe("second");
    expect(history.peekUndo()).toBe("first");
    expect(history.peekRedo()).toBe("second");
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(true);
    expect(history.undo()).toBe("first");
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(true);
    expect(history.redo()).toBe("first");
    expect(history.redo()).toBe("second");
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
  });
  it("clears the redo stack when pushing after an undo", () => {
    const history = createUndoHistory<string>();
    history.push("first");
    history.push("second");
    history.undo();
    expect(history.canRedo()).toBe(true);
    history.push("third");
    expect(history.canRedo()).toBe(false);
    expect(history.peekRedo()).toBeUndefined();
    expect(history.undo()).toBe("third");
    expect(history.undo()).toBe("first");
    expect(history.undo()).toBeUndefined();
  });
  it("evicts oldest entries beyond limit and normalizes invalid limits", () => {
    const bounded = createUndoHistory<number>({ limit: 2.9 });
    bounded.push(1);
    bounded.push(2);
    bounded.push(3);
    expect(bounded.undo()).toBe(3);
    expect(bounded.undo()).toBe(2);
    expect(bounded.undo()).toBeUndefined();
    const clamped = createUndoHistory<number>({ limit: 0 });
    clamped.push(10);
    clamped.push(20);
    expect(clamped.undo()).toBe(20);
    expect(clamped.undo()).toBeUndefined();
    const negative = createUndoHistory<number>({ limit: -5 });
    negative.push(1);
    negative.push(2);
    expect(negative.undo()).toBe(2);
    expect(negative.undo()).toBeUndefined();
    const nonFinite = createUndoHistory<number>({ limit: Number.NaN });
    for (let index = 0; index < 105; index += 1) {
      nonFinite.push(index);
    }
    let undoneCount = 0;
    while (nonFinite.undo() !== undefined) {
      undoneCount += 1;
    }
    expect(undoneCount).toBe(100);
  });
  it("preserves undefined entries across undo and redo", () => {
    const history = createUndoHistory<string | undefined>();
    history.push(undefined);
    expect(history.canUndo()).toBe(true);
    expect(history.undo()).toBeUndefined();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(true);
    expect(history.redo()).toBeUndefined();
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
  });
  it("empties both past and future stacks on clear", () => {
    const history = createUndoHistory<string>();
    history.push("first");
    history.push("second");
    history.undo();
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(true);
    history.clear();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
    expect(history.peekUndo()).toBeUndefined();
    expect(history.peekRedo()).toBeUndefined();
  });
});
