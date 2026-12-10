import { describe, expect, it } from "vitest";
import { applyRemoveNodes } from "#src/graph/apply-remove-nodes";
import { errorMessages } from "#src/messages/index";
import type { NodeInstance } from "#src/types";

function createNodesMap(initialNodes: readonly NodeInstance[] = []) {
  return new Map<string, NodeInstance>(
    initialNodes.map((node) => [
      node.id,
      { ...node, position: { ...node.position } },
    ]),
  );
}

describe("applyRemoveNodes", () => {
  it("removes nodes and returns an addNodes inverse with removed instances", () => {
    const node1: NodeInstance = {
      id: "node-1",
      definitionId: "demo:box",
      position: { x: 10, y: 20 },
    };
    const node2: NodeInstance = {
      id: "node-2",
      definitionId: "demo:box",
      position: { x: 30, y: 40 },
    };
    const nodes = createNodesMap([node1, node2]);
    const result = applyRemoveNodes({
      nodes,
      operation: { kind: "removeNodes", nodeIds: ["node-1", "node-2"] },
    });
    expect(result.success).toBe(true);
    expect(nodes.size).toBe(0);
    expect(result.value).toEqual({
      operation: { kind: "removeNodes", nodeIds: ["node-1", "node-2"] },
      inverse: { kind: "addNodes", nodes: [node1, node2] },
    });
  });
  it("treats an empty id batch as a no-op", () => {
    const nodes = createNodesMap();
    const result = applyRemoveNodes({
      nodes,
      operation: { kind: "removeNodes", nodeIds: [] },
    });
    expect(result.success).toBe(true);
    expect(result.value).toEqual({
      operation: { kind: "removeNodes", nodeIds: [] },
      inverse: { kind: "addNodes", nodes: [] },
    });
  });
  it("rejects duplicate node ids in the same batch atomically", () => {
    const node1: NodeInstance = {
      id: "node-1",
      definitionId: "demo:box",
      position: { x: 10, y: 20 },
    };
    const nodes = createNodesMap([node1]);
    const result = applyRemoveNodes({
      nodes,
      operation: { kind: "removeNodes", nodeIds: ["node-1", "node-1"] },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.graph.duplicateNodeIdInBatch("node-1"),
    );
    expect(nodes.size).toBe(1);
  });

  it("rejects unknown node ids atomically", () => {
    const node1: NodeInstance = {
      id: "node-1",
      definitionId: "demo:box",
      position: { x: 10, y: 20 },
    };
    const nodes = createNodesMap([node1]);

    const result = applyRemoveNodes({
      nodes,
      operation: { kind: "removeNodes", nodeIds: ["node-1", "missing"] },
    });

    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.graph.unknownNodeId("missing"),
    );
    expect(nodes.size).toBe(1);
    expect(nodes.get("node-1")).toEqual(node1);
  });
});
