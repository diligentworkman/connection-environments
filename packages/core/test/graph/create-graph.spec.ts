import { describe, expect, it } from "vitest";
import { createGraph } from "#src/graph/create-graph";
import { errorMessages } from "#src/graph/messages";
import type { NodeDefinition, NodeInstance } from "#src/graph/types";

function createTestDefinition(id = "demo:box"): NodeDefinition {
  return {
    id,
    extensionId: "demo-extension",
    label: "Demo Box",
    visual: {
      elements: [
        {
          kind: "text",
          text: "Box",
          x: 12,
          y: 16,
          style: { fontFamily: "sans-serif", fontSize: 14, fill: 0xffffff },
        },
      ],
    },
  };
}

describe("createGraph", () => {
  it("registers, gets, lists, and unregisters definitions", () => {
    const graph = createGraph();
    const boxDefinition = createTestDefinition("demo:box");
    const badgeDefinition = createTestDefinition("demo:badge");
    const firstRegister = graph.registerDefinition(boxDefinition);
    const secondRegister = graph.registerDefinition(badgeDefinition);
    expect(firstRegister.success).toBe(true);
    expect(secondRegister.success).toBe(true);
    expect(graph.getDefinition("demo:box")).toEqual(boxDefinition);
    expect(graph.listDefinitions()).toEqual([boxDefinition, badgeDefinition]);
    const unregisterResult = graph.unregisterDefinition("demo:box");
    expect(unregisterResult.success).toBe(true);
    expect(unregisterResult.value).toEqual(boxDefinition);
    expect(graph.getDefinition("demo:box")).toBeUndefined();
    expect(graph.listDefinitions()).toEqual([badgeDefinition]);
  });
  it("rejects empty, duplicate, and unknown definition operations", () => {
    const graph = createGraph();
    const emptyDefinition = createTestDefinition("   ");
    const emptyResult = graph.registerDefinition(emptyDefinition);
    expect(emptyResult.success).toBe(false);
    expect(emptyResult.error?.message).toBe(errorMessages.emptyDefinitionId);
    const untrimmedIdResult = graph.registerDefinition(
      createTestDefinition(" demo:box "),
    );
    expect(untrimmedIdResult.success).toBe(false);
    expect(untrimmedIdResult.error?.message).toBe(
      errorMessages.untrimmedDefinitionId,
    );
    const emptyExtensionResult = graph.registerDefinition({
      ...createTestDefinition("demo:blank-ext"),
      extensionId: "   ",
    });
    expect(emptyExtensionResult.success).toBe(false);
    expect(emptyExtensionResult.error?.message).toBe(
      errorMessages.emptyExtensionId,
    );
    const untrimmedExtensionResult = graph.registerDefinition({
      ...createTestDefinition("demo:untrimmed-ext"),
      extensionId: " demo-extension ",
    });
    expect(untrimmedExtensionResult.success).toBe(false);
    expect(untrimmedExtensionResult.error?.message).toBe(
      errorMessages.untrimmedExtensionId,
    );
    const validDefinition = createTestDefinition("demo:box");
    expect(graph.registerDefinition(validDefinition).success).toBe(true);
    const duplicateResult = graph.registerDefinition(validDefinition);
    expect(duplicateResult.success).toBe(false);
    expect(duplicateResult.error?.message).toBe(
      errorMessages.duplicateDefinitionId("demo:box"),
    );
    const unknownUnregister = graph.unregisterDefinition("demo:missing");
    expect(unknownUnregister.success).toBe(false);
    expect(unknownUnregister.error?.message).toBe(
      errorMessages.unknownDefinitionId("demo:missing"),
    );
  });
  it("keeps existing node instances intact when unregistering their definition", () => {
    const graph = createGraph();
    graph.registerDefinition(createTestDefinition("demo:box"));
    const node: NodeInstance = {
      id: "node-1",
      definitionId: "demo:box",
      position: { x: 40, y: 80 },
    };
    expect(graph.apply({ kind: "addNodes", nodes: [node] }).success).toBe(true);
    const unregisterResult = graph.unregisterDefinition("demo:box");
    expect(unregisterResult.success).toBe(true);
    expect(graph.hasNode("node-1")).toBe(true);
    expect(graph.getNode("node-1")).toEqual(node);
  });
  it("deep-clones definitions on registration and retrieval", () => {
    const graph = createGraph();
    const definition = createTestDefinition("demo:box");
    const registerResult = graph.registerDefinition(definition);
    expect(registerResult.success).toBe(true);
    definition.visual.elements.push({
      kind: "svg",
      assetId: "mutated",
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });
    const fetchedDefinition = graph.getDefinition("demo:box");
    fetchedDefinition?.visual.elements.pop();
    expect(graph.getDefinition("demo:box")?.visual.elements).toHaveLength(1);
    expect(graph.listDefinitions()[0]?.visual.elements).toHaveLength(1);
  });
  it("applies node operations and clones nodes on getNode and listNodes", () => {
    const graph = createGraph();
    graph.registerDefinition(createTestDefinition("demo:box"));
    const addResult = graph.apply({
      kind: "addNodes",
      nodes: [
        { id: "node-1", definitionId: "demo:box", position: { x: 10, y: 20 } },
      ],
    });
    expect(addResult.success).toBe(true);
    expect(graph.hasNode("node-1")).toBe(true);
    expect(graph.hasNode("node-missing")).toBe(false);
    const nodeCopy = graph.getNode("node-1");
    expect(nodeCopy).toEqual({
      id: "node-1",
      definitionId: "demo:box",
      position: { x: 10, y: 20 },
    });
    if (nodeCopy) {
      nodeCopy.position.x = 500;
    }
    const listedNodes = graph.listNodes();
    expect(listedNodes).toEqual([
      {
        id: "node-1",
        definitionId: "demo:box",
        position: { x: 10, y: 20 },
      },
    ]);
    listedNodes[0]!.position.y = 600;
    expect(graph.getNode("node-1")?.position).toEqual({ x: 10, y: 20 });
  });
});
