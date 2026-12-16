import { createGraphSession } from "@connection-environments/core/graph-session";
import { describe, expect, it } from "vitest";
import { graphCommandIds } from "#src/commands/constants";
import { createCommandRegistry } from "#src/commands/create-command-registry";
import { createGraphCommands } from "#src/commands/create-graph-commands";

function createSeededSession() {
  const session = createGraphSession();
  session.registerDefinition({
    id: "test:node",
    extensionId: "test",
    label: "Test node",
    visual: { elements: [] },
  });
  session.apply({
    kind: "addNodes",
    nodes: [
      { id: "n1", definitionId: "test:node", position: { x: 10, y: 20 } },
      { id: "n2", definitionId: "test:node", position: { x: 50, y: 60 } },
    ],
  });

  return session;
}

describe("createGraphCommands", () => {
  it("disables undo and redo when history is empty and toggles them after an operation", () => {
    const session = createGraphSession();
    session.registerDefinition({
      id: "test:node",
      extensionId: "test",
      label: "Test node",
      visual: { elements: [] },
    });
    const registry = createCommandRegistry(createGraphCommands(session));
    expect(registry.get(graphCommandIds.undo)?.isEnabled()).toBe(false);
    expect(registry.get(graphCommandIds.redo)?.isEnabled()).toBe(false);
    session.apply({
      kind: "addNodes",
      nodes: [
        { id: "n1", definitionId: "test:node", position: { x: 0, y: 0 } },
      ],
    });
    expect(registry.get(graphCommandIds.undo)?.isEnabled()).toBe(true);
    expect(registry.get(graphCommandIds.redo)?.isEnabled()).toBe(false);
  });
  it("undoes and redoes node movement through the command registry", () => {
    const session = createSeededSession();
    const registry = createCommandRegistry(createGraphCommands(session));
    session.apply({
      kind: "moveNodes",
      updates: [{ nodeId: "n1", position: { x: 100, y: 200 } }],
    });
    expect(session.getNode("n1")?.position).toEqual({ x: 100, y: 200 });
    expect(registry.run(graphCommandIds.undo)).toBe(true);
    expect(session.getNode("n1")?.position).toEqual({ x: 10, y: 20 });
    expect(registry.get(graphCommandIds.redo)?.isEnabled()).toBe(true);
    expect(registry.run(graphCommandIds.redo)).toBe(true);
    expect(session.getNode("n1")?.position).toEqual({ x: 100, y: 200 });
  });
  it("deletes selected nodes and restores them on undo", () => {
    const session = createSeededSession();
    const registry = createCommandRegistry(createGraphCommands(session));
    session.selectNodes({ nodeIds: ["n1"], mode: "replace" });
    expect(registry.run(graphCommandIds.deleteSelected)).toBe(true);
    expect(session.hasNode("n1")).toBe(false);
    expect(session.hasNode("n2")).toBe(true);
    expect(registry.run(graphCommandIds.undo)).toBe(true);
    expect(session.hasNode("n1")).toBe(true);
  });
  it("disables deleteSelected when no nodes are selected", () => {
    const session = createSeededSession();
    const registry = createCommandRegistry(createGraphCommands(session));
    expect(registry.get(graphCommandIds.deleteSelected)?.isEnabled()).toBe(
      false,
    );
    expect(registry.run(graphCommandIds.deleteSelected)).toBe(false);
  });
  it("selects all nodes when the graph has nodes", () => {
    const session = createSeededSession();
    const registry = createCommandRegistry(createGraphCommands(session));
    expect(registry.run(graphCommandIds.selectAll)).toBe(true);
    expect(session.getSelectedNodeIds()).toEqual(["n1", "n2"]);
  });
  it("clears selection when nodes are selected and disables when empty", () => {
    const session = createSeededSession();
    const registry = createCommandRegistry(createGraphCommands(session));
    expect(registry.get(graphCommandIds.clearSelection)?.isEnabled()).toBe(
      false,
    );
    session.selectNodes({ nodeIds: ["n1"], mode: "replace" });
    expect(registry.get(graphCommandIds.clearSelection)?.isEnabled()).toBe(
      true,
    );
    expect(registry.run(graphCommandIds.clearSelection)).toBe(true);
    expect(session.getSelectedNodeIds()).toEqual([]);
  });
});
