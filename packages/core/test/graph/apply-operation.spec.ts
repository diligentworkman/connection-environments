import { describe, expect, it } from "vitest";
import { applyGraphOperation } from "#src/graph/apply-operation";
import type { NodeDefinition, NodeInstance } from "#src/graph/types";

function createGraphState() {
  const definition: NodeDefinition = {
    id: "demo:box",
    extensionId: "demo-extension",
    label: "Demo Box",
    visual: { elements: [] },
  };
  return {
    definitions: new Map<string, NodeDefinition>([[definition.id, definition]]),
    nodes: new Map<string, NodeInstance>(),
  };
}

describe("applyGraphOperation", () => {
  it("dispatches add, move, and remove operations with clean undo/redo round-trips", () => {
    const { definitions, nodes } = createGraphState();
    const initialNode: NodeInstance = {
      id: "node-1",
      definitionId: "demo:box",
      position: { x: 15, y: 25 },
    };

    const addResult = applyGraphOperation({
      definitions,
      nodes,
      operation: { kind: "addNodes", nodes: [initialNode] },
    });
    expect(addResult.success).toBe(true);
    if (!addResult.success) {
      return;
    }
    expect(nodes.get("node-1")).toEqual(initialNode);

    const undoAddResult = applyGraphOperation({
      definitions,
      nodes,
      operation: addResult.value.inverse,
    });
    expect(undoAddResult.success).toBe(true);
    expect(nodes.size).toBe(0);

    const redoAddResult = applyGraphOperation({
      definitions,
      nodes,
      operation: addResult.value.operation,
    });
    expect(redoAddResult.success).toBe(true);
    expect(nodes.get("node-1")).toEqual(initialNode);

    const moveResult = applyGraphOperation({
      definitions,
      nodes,
      operation: {
        kind: "moveNodes",
        updates: [{ nodeId: "node-1", position: { x: 200, y: 300 } }],
      },
    });
    expect(moveResult.success).toBe(true);
    if (!moveResult.success) {
      return;
    }
    expect(nodes.get("node-1")?.position).toEqual({ x: 200, y: 300 });

    const undoMoveResult = applyGraphOperation({
      definitions,
      nodes,
      operation: moveResult.value.inverse,
    });
    expect(undoMoveResult.success).toBe(true);
    expect(nodes.get("node-1")?.position).toEqual({ x: 15, y: 25 });

    const removeResult = applyGraphOperation({
      definitions,
      nodes,
      operation: { kind: "removeNodes", nodeIds: ["node-1"] },
    });
    expect(removeResult.success).toBe(true);
    if (!removeResult.success) {
      return;
    }
    expect(nodes.size).toBe(0);

    const undoRemoveResult = applyGraphOperation({
      definitions,
      nodes,
      operation: removeResult.value.inverse,
    });
    expect(undoRemoveResult.success).toBe(true);
    expect(nodes.get("node-1")).toEqual(initialNode);
  });
});
