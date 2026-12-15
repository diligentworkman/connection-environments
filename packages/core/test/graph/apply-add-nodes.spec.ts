import { describe, expect, it } from "vitest";
import { applyAddNodes } from "#src/graph/apply-add-nodes";
import { errorMessages } from "#src/graph/messages";
import type { NodeDefinition, NodeInstance } from "#src/graph/types";

function boxDefinition(): NodeDefinition {
  return {
    id: "demo:box",
    extensionId: "demo-extension",
    label: "Demo Box",
    visual: {
      elements: [
        {
          kind: "graphics",
          commands: [{ kind: "rect", x: 0, y: 0, width: 100, height: 60 }],
        },
      ],
    },
  };
}

function boxNode(id: string, x = 0, y = 0): NodeInstance {
  return { id, definitionId: "demo:box", position: { x, y } };
}

function createState(initialNodes: readonly NodeInstance[] = []) {
  const definition = boxDefinition();
  const definitions = new Map<string, NodeDefinition>([
    [definition.id, definition],
  ]);
  const nodes = new Map<string, NodeInstance>(
    initialNodes.map((node) => [node.id, node]),
  );

  return { definitions, nodes };
}

describe("applyAddNodes", () => {
  it("adds a batch of nodes and returns a matching removeNodes inverse", () => {
    const { definitions, nodes } = createState();
    const firstNode = boxNode("node-1", 10, 20);
    const secondNode = boxNode("node-2", 30, 40);
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: { kind: "addNodes", nodes: [firstNode, secondNode] },
    });
    expect(result.success).toBe(true);
    expect(nodes.size).toBe(2);
    expect(nodes.get("node-1")).toEqual(firstNode);
    expect(nodes.get("node-2")).toEqual(secondNode);
    expect(result.value).toEqual({
      operation: { kind: "addNodes", nodes: [firstNode, secondNode] },
      inverse: { kind: "removeNodes", nodeIds: ["node-1", "node-2"] },
    });
  });
  it("treats an empty node batch as a no-op", () => {
    const { definitions, nodes } = createState();
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: { kind: "addNodes", nodes: [] },
    });
    expect(result.success).toBe(true);
    expect(nodes.size).toBe(0);
    expect(result.value).toEqual({
      operation: { kind: "addNodes", nodes: [] },
      inverse: { kind: "removeNodes", nodeIds: [] },
    });
  });
  it("rejects empty or whitespace node ids without mutating the graph", () => {
    const { definitions, nodes } = createState();
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: { kind: "addNodes", nodes: [boxNode("   ")] },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(errorMessages.emptyNodeId);
    expect(nodes.size).toBe(0);
  });
  it("rejects untrimmed node ids atomically", () => {
    const { definitions, nodes } = createState();
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: {
        kind: "addNodes",
        nodes: [boxNode("node-1", 0, 0), boxNode(" node-2 ", 10, 10)],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(errorMessages.untrimmedNodeId);
    expect(nodes.size).toBe(0);
  });
  it("rejects duplicate node ids within the same batch atomically", () => {
    const { definitions, nodes } = createState();
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: {
        kind: "addNodes",
        nodes: [boxNode("node-1", 0, 0), boxNode("node-1", 10, 10)],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.duplicateNodeIdInBatch("node-1"),
    );
    expect(nodes.size).toBe(0);
  });
  it("rejects existing node ids atomically", () => {
    const existingNode = boxNode("node-1", 5, 5);
    const { definitions, nodes } = createState([existingNode]);
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: {
        kind: "addNodes",
        nodes: [boxNode("node-2", 1, 1), boxNode("node-1", 99, 99)],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(errorMessages.duplicateNodeId("node-1"));
    expect(nodes.size).toBe(1);
    expect(nodes.get("node-1")).toEqual(existingNode);
  });
  it("rejects unknown definition ids atomically", () => {
    const { definitions, nodes } = createState();
    const unknownNode: NodeInstance = {
      id: "node-2",
      definitionId: "demo:missing",
      position: { x: 10, y: 10 },
    };
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: {
        kind: "addNodes",
        nodes: [boxNode("node-1", 0, 0), unknownNode],
      },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(
      errorMessages.unknownDefinitionId("demo:missing"),
    );
    expect(nodes.size).toBe(0);
  });
  it("rejects non-finite coordinates atomically", () => {
    const { definitions, nodes } = createState();
    const nanResult = applyAddNodes({
      definitions,
      nodes,
      operation: {
        kind: "addNodes",
        nodes: [boxNode("node-1", 0, 0), boxNode("node-2", Number.NaN, 10)],
      },
    });
    expect(nanResult.success).toBe(false);
    expect(nanResult.error?.message).toBe(
      errorMessages.invalidNodePosition("node-2"),
    );
    expect(nodes.size).toBe(0);
    const infResult = applyAddNodes({
      definitions,
      nodes,
      operation: {
        kind: "addNodes",
        nodes: [boxNode("node-3", 0, Number.POSITIVE_INFINITY)],
      },
    });
    expect(infResult.success).toBe(false);
    expect(infResult.error?.message).toBe(
      errorMessages.invalidNodePosition("node-3"),
    );
    expect(nodes.size).toBe(0);
  });
  it("clones input nodes and returned operations to prevent aliasing", () => {
    const { definitions, nodes } = createState();
    const inputNode = boxNode("node-1", 10, 20);
    const result = applyAddNodes({
      definitions,
      nodes,
      operation: { kind: "addNodes", nodes: [inputNode] },
    });
    expect(result.success).toBe(true);
    inputNode.position.x = 999;
    if (result.success && result.value.operation.kind === "addNodes") {
      result.value.operation.nodes[0]!.position.y = 888;
    }
    expect(nodes.get("node-1")?.position).toEqual({ x: 10, y: 20 });
  });
});
