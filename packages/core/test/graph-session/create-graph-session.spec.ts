import { describe, expect, it } from "vitest";
import { createGraphSession } from "#src/graph-session/create-graph-session";
import { errorMessages } from "#src/graph-session/messages";
import type { GraphSessionEvent } from "#src/graph-session/types";
import type { NodeDefinition, NodeInstance } from "#src/graph/types";

function createTestDefinition(id = "demo:box"): NodeDefinition {
  return {
    id,
    extensionId: "demo-extension",
    label: "Demo Box",
    visual: { elements: [] },
  };
}

function createTestNode(id: string, x = 0, y = 0): NodeInstance {
  return { id, definitionId: "demo:box", position: { x, y } };
}

describe("createGraphSession", () => {
  it("passes through definitions and emits definitionsChanged only on success", () => {
    const session = createGraphSession();
    const events: GraphSessionEvent[] = [];
    session.subscribe((event) => {
      events.push(event);
    });
    const box = createTestDefinition("demo:box");
    expect(session.registerDefinition(box).success).toBe(true);
    expect(session.registerDefinition(box).success).toBe(false);
    expect(session.getDefinition("demo:box")).toEqual(box);
    expect(session.listDefinitions()).toEqual([box]);
    expect(session.unregisterDefinition("demo:missing").success).toBe(false);
    expect(session.unregisterDefinition("demo:box").success).toBe(true);
    expect(session.listDefinitions()).toEqual([]);
    expect(events).toEqual([
      { kind: "definitionsChanged" },
      { kind: "definitionsChanged" },
    ]);
  });
  it("applies operations, supports undo/redo with origin metadata, and clears redo on new edit", () => {
    const session = createGraphSession();
    session.registerDefinition(createTestDefinition());
    const events: GraphSessionEvent[] = [];
    session.subscribe((event) => {
      events.push(event);
    });
    const node1 = createTestNode("node-1", 10, 20);
    expect(session.apply({ kind: "addNodes", nodes: [node1] }).success).toBe(
      true,
    );
    expect(
      session.apply({
        kind: "moveNodes",
        updates: [{ nodeId: "node-1", position: { x: 100, y: 200 } }],
      }).success,
    ).toBe(true);
    expect(session.getNode("node-1")?.position).toEqual({ x: 100, y: 200 });
    expect(session.canUndo()).toBe(true);
    expect(session.canRedo()).toBe(false);
    const undoMove = session.undo();
    expect(undoMove.success).toBe(true);
    expect(session.getNode("node-1")?.position).toEqual({ x: 10, y: 20 });
    expect(session.canRedo()).toBe(true);
    const redoMove = session.redo();
    expect(redoMove.success).toBe(true);
    expect(session.getNode("node-1")?.position).toEqual({ x: 100, y: 200 });
    expect(session.canRedo()).toBe(false);
    expect(session.undo().success).toBe(true);
    expect(
      session.apply({
        kind: "moveNodes",
        updates: [{ nodeId: "node-1", position: { x: 50, y: 60 } }],
      }).success,
    ).toBe(true);
    expect(session.canRedo()).toBe(false);
    expect(
      events.map((event) =>
        event.kind === "operationApplied" ? event.origin : event.kind,
      ),
    ).toEqual(["local", "local", "undo", "redo", "undo", "local"]);
  });
  it("treats empty batches as no-ops without pushing history or emitting events", () => {
    const session = createGraphSession();
    const events: GraphSessionEvent[] = [];
    session.subscribe((event) => {
      events.push(event);
    });
    const addEmpty = session.apply({ kind: "addNodes", nodes: [] });
    const moveEmpty = session.apply({ kind: "moveNodes", updates: [] });
    const removeEmpty = session.apply({ kind: "removeNodes", nodeIds: [] });
    expect(addEmpty.success).toBe(true);
    expect(moveEmpty.success).toBe(true);
    expect(removeEmpty.success).toBe(true);
    expect(session.canUndo()).toBe(false);
    expect(events).toEqual([]);
  });
  it("returns errors when history is empty and keeps cursor intact if undo fails", () => {
    const session = createGraphSession();
    const emptyUndo = session.undo();
    expect(emptyUndo.success).toBe(false);
    expect(emptyUndo.error?.message).toBe(errorMessages.nothingToUndo);
    const emptyRedo = session.redo();
    expect(emptyRedo.success).toBe(false);
    expect(emptyRedo.error?.message).toBe(errorMessages.nothingToRedo);
    session.registerDefinition(createTestDefinition("demo:box"));
    session.apply({
      kind: "addNodes",
      nodes: [createTestNode("node-1", 5, 5)],
    });
    session.apply({ kind: "removeNodes", nodeIds: ["node-1"] });
    session.unregisterDefinition("demo:box");
    const failedUndo = session.undo();
    expect(failedUndo.success).toBe(false);
    expect(session.canUndo()).toBe(true);
    expect(session.canRedo()).toBe(false);
    expect(session.listNodes()).toEqual([]);
    session.registerDefinition(createTestDefinition("demo:box"));
    const recoveredUndo = session.undo();
    expect(recoveredUndo.success).toBe(true);
    expect(session.hasNode("node-1")).toBe(true);
  });
  it("manages selection modes and emits selectionChanged only when selection changes", () => {
    const session = createGraphSession();
    session.registerDefinition(createTestDefinition());
    session.apply({
      kind: "addNodes",
      nodes: [createTestNode("node-1"), createTestNode("node-2")],
    });
    const selectionEvents: (readonly string[])[] = [];
    session.subscribe((event) => {
      if (event.kind === "selectionChanged") {
        selectionEvents.push(event.selectedNodeIds);
      }
    });
    session.selectNodes({ nodeIds: ["node-1", "missing"], mode: "replace" });
    session.selectNodes({ nodeIds: ["node-1"], mode: "replace" });
    session.selectNodes({ nodeIds: ["node-2"], mode: "add" });
    session.selectNodes({ nodeIds: ["node-1", "node-1"], mode: "toggle" });
    session.selectAll();
    session.selectAll();
    session.clearSelection();
    session.clearSelection();
    expect(selectionEvents).toEqual([
      ["node-1"],
      ["node-1", "node-2"],
      ["node-2"],
      ["node-1", "node-2"],
      [],
    ]);
  });
  it("prunes deleted nodes from selection before emitting operationApplied across local, undo, and redo", () => {
    const session = createGraphSession();
    session.registerDefinition(createTestDefinition());
    session.apply({
      kind: "addNodes",
      nodes: [createTestNode("node-1"), createTestNode("node-2")],
    });
    session.selectAll();
    const observed: { kind: string; selectedDuringOp?: readonly string[] }[] =
      [];
    session.subscribe((event) => {
      if (event.kind === "operationApplied") {
        observed.push({
          kind: `op:${event.origin}`,
          selectedDuringOp: session.getSelectedNodeIds(),
        });
      } else if (event.kind === "selectionChanged") {
        observed.push({ kind: `sel:${event.selectedNodeIds.join(",")}` });
      }
    });
    session.apply({ kind: "removeNodes", nodeIds: ["node-1"] });
    expect(session.getSelectedNodeIds()).toEqual(["node-2"]);
    session.undo();
    session.selectNodes({ nodeIds: ["node-1"], mode: "add" });
    session.redo();
    expect(session.getSelectedNodeIds()).toEqual(["node-2"]);
    session.undo();
    session.undo();
    expect(session.getSelectedNodeIds()).toEqual([]);
    expect(observed).toEqual([
      { kind: "op:local", selectedDuringOp: ["node-2"] },
      { kind: "sel:node-2" },
      { kind: "op:undo", selectedDuringOp: ["node-2"] },
      { kind: "sel:node-2,node-1" },
      { kind: "op:redo", selectedDuringOp: ["node-2"] },
      { kind: "sel:node-2" },
      { kind: "op:undo", selectedDuringOp: ["node-2"] },
      { kind: "op:undo", selectedDuringOp: [] },
      { kind: "sel:" },
    ]);
  });
  it("clones applied operations so external mutations do not corrupt history", () => {
    const session = createGraphSession();
    session.registerDefinition(createTestDefinition());
    let eventRef: GraphSessionEvent | undefined;
    session.subscribe((event) => {
      if (event.kind === "operationApplied") {
        eventRef = event;
      }
    });
    const result = session.apply({
      kind: "addNodes",
      nodes: [createTestNode("node-1", 10, 20)],
    });
    expect(result.success).toBe(true);
    if (result.success && result.value.inverse.kind === "removeNodes") {
      (result.value.inverse.nodeIds as string[]).push("tampered");
    }
    if (
      eventRef?.kind === "operationApplied" &&
      eventRef.applied.inverse.kind === "removeNodes"
    ) {
      (eventRef.applied.inverse.nodeIds as string[]).push("also-tampered");
    }
    const undoResult = session.undo();
    expect(undoResult.success).toBe(true);
    expect(session.listNodes()).toEqual([]);
  });
  it("stops notifying unsubscribed listeners immediately, including mid-emit", () => {
    const session = createGraphSession();
    const calls: string[] = [];
    let unsubscribeSecond: () => void = () => {};
    const unsubscribeFirst = session.subscribe(() => {
      calls.push("first");
      unsubscribeSecond();
    });
    unsubscribeSecond = session.subscribe(() => {
      calls.push("second");
    });
    session.registerDefinition(createTestDefinition("demo:one"));
    expect(calls).toEqual(["first"]);
    unsubscribeFirst();
    session.registerDefinition(createTestDefinition("demo:two"));
    expect(calls).toEqual(["first"]);
  });
});
