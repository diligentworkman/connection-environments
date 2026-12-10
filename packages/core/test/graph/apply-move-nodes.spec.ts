import { describe, expect, it } from "vitest";
import { applyMoveNodes } from "#src/graph/apply-move-nodes";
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

describe("applyMoveNodes", () => {
  it("moves multiple nodes and returns previous positions as inverse", () => {
    const nodes = createNodesMap([
      { id: "node-1", definitionId: "demo:box", position: { x: 0, y: 0 } },
      { id: "node-2", definitionId: "demo:box", position: { x: 10, y: 20 } },
    ]);
    const result = applyMoveNodes({
      nodes,
      operation: {
        kind: "moveNodes",
        updates: [
          { nodeId: "node-1", position: { x: 100, y: 120 } },
          { nodeId: "node-2", position: { x: -5, y: 40 } },
        ],
      },
    });
    expect(result.success).toBe(true);
    expect(nodes.get("node-1")?.position).toEqual({ x: 100, y: 120 });
    expect(nodes.get("node-2")?.position).toEqual({ x: -5, y: 40 });
    expect(result.value).toEqual({
      operation: {
        kind: "moveNodes",
        updates: [
          { nodeId: "node-1", position: { x: 100, y: 120 } },
          { nodeId: "node-2", position: { x: -5, y: 40 } },
        ],
      },
      inverse: {
        kind: "moveNodes",
        updates: [
          { nodeId: "node-1", position: { x: 0, y: 0 } },
          { nodeId: "node-2", position: { x: 10, y: 20 } },
        ],
      },
    });
  });
  it("treats an empty update batch as a no-op", () => {
    const nodes = createNodesMap();
    const result = applyMoveNodes({
      nodes,
      operation: { kind: "moveNodes", updates: [] },
    });
    expect(result.success).toBe(true);
    expect(result.value).toEqual({
      operation: { kind: "moveNodes", updates: [] },
      inverse: { kind: "moveNodes", updates: [] },
    });
  });
  it("rejects duplicate node ids in the same batch atomically", () => {
    const nodes = createNodesMap([
      { id: "node-1", definitionId: "demo:box", position: { x: 5, y: 5 } },
    ]);
    const result = applyMoveNodes({
      nodes,
      operation: {
        kind: "moveNodes",
        updates: [
          { nodeId: "node-1", position: { x: 20, y: 20 } },
          { nodeId: "node-1", position: { x: 30, y: 30 } },
        ],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.graph.duplicateNodeIdInBatch("node-1"),
    );
    expect(nodes.get("node-1")?.position).toEqual({ x: 5, y: 5 });
  });
  it("rejects unknown node ids atomically", () => {
    const nodes = createNodesMap([
      { id: "node-1", definitionId: "demo:box", position: { x: 5, y: 5 } },
    ]);
    const result = applyMoveNodes({
      nodes,
      operation: {
        kind: "moveNodes",
        updates: [
          { nodeId: "node-1", position: { x: 50, y: 50 } },
          { nodeId: "missing", position: { x: 10, y: 10 } },
        ],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.graph.unknownNodeId("missing"),
    );
    expect(nodes.get("node-1")?.position).toEqual({ x: 5, y: 5 });
  });
  it("rejects non-finite target coordinates atomically", () => {
    const nodes = createNodesMap([
      { id: "node-1", definitionId: "demo:box", position: { x: 5, y: 5 } },
    ]);
    const result = applyMoveNodes({
      nodes,
      operation: {
        kind: "moveNodes",
        updates: [
          {
            nodeId: "node-1",
            position: { x: 5, y: Number.NEGATIVE_INFINITY },
          },
        ],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.graph.invalidNodePosition("node-1"),
    );
    expect(nodes.get("node-1")?.position).toEqual({ x: 5, y: 5 });
  });
  it("clones input and returned positions to prevent aliasing", () => {
    const nodes = createNodesMap([
      { id: "node-1", definitionId: "demo:box", position: { x: 1, y: 2 } },
    ]);
    const nextPosition = { x: 50, y: 60 };
    const result = applyMoveNodes({
      nodes,
      operation: {
        kind: "moveNodes",
        updates: [{ nodeId: "node-1", position: nextPosition }],
      },
    });
    expect(result.success).toBe(true);
    nextPosition.x = 777;
    if (result.success && result.value.operation.kind === "moveNodes") {
      result.value.operation.updates[0]!.position.y = 888;
    }
    expect(nodes.get("node-1")?.position).toEqual({ x: 50, y: 60 });
  });
});
