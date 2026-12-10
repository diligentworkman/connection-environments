import { attempt } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import type { NodeDefinition, NodeInstance } from "#src/types";
import { applyGraphOperation } from "./apply-operation.js";
import type { Graph } from "./types.js";
import { cloneNodeDefinition, cloneNodeInstance } from "./utils.js";

/** Creates an isolated, headless graph instance with ID-keyed definitions and nodes. */
export function createGraph(): Graph {
  const definitions = new Map<string, NodeDefinition>();
  const nodes = new Map<string, NodeInstance>();

  return {
    registerDefinition(definition) {
      if (definition.id.trim().length === 0) {
        return attempt.error({
          message: errorMessages.graph.emptyDefinitionId,
          cause: undefined,
        });
      }
      if (definitions.has(definition.id)) {
        return attempt.error({
          message: errorMessages.graph.duplicateDefinitionId(definition.id),
          cause: undefined,
        });
      }

      const storedDefinition = cloneNodeDefinition(definition);
      definitions.set(storedDefinition.id, storedDefinition);
      return attempt.value(cloneNodeDefinition(storedDefinition));
    },

    unregisterDefinition(definitionId) {
      const existingDefinition = definitions.get(definitionId);
      if (!existingDefinition) {
        return attempt.error({
          message: errorMessages.graph.unknownDefinitionId(definitionId),
          cause: undefined,
        });
      }

      definitions.delete(definitionId);
      return attempt.value(cloneNodeDefinition(existingDefinition));
    },

    getDefinition(definitionId) {
      const definition = definitions.get(definitionId);
      return definition ? cloneNodeDefinition(definition) : undefined;
    },

    listDefinitions() {
      return [...definitions.values()].map(cloneNodeDefinition);
    },

    apply(operation) {
      return applyGraphOperation({ definitions, nodes, operation });
    },

    getNode(nodeId) {
      const node = nodes.get(nodeId);
      return node ? cloneNodeInstance(node) : undefined;
    },

    listNodes() {
      return [...nodes.values()].map(cloneNodeInstance);
    },

    hasNode(nodeId) {
      return nodes.has(nodeId);
    },
  };
}
