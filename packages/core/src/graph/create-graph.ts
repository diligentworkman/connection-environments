import { attempt } from "@connection-environments/shared/error";
import { errorMessages } from "./messages.js";
import { applyGraphOperation } from "./apply-operation.js";
import type { Graph, NodeDefinition, NodeInstance } from "./types.js";
import {
  cloneNodeDefinition,
  cloneNodeInstance,
  validateIdentifier,
} from "./utils.js";

export function createGraph(): Graph {
  const definitions = new Map<string, NodeDefinition>();
  const nodes = new Map<string, NodeInstance>();

  return {
    registerDefinition(definition) {
      const idValidationAttemptResult = validateIdentifier({
        value: definition.id,
        emptyMessage: errorMessages.emptyDefinitionId,
        untrimmedMessage: errorMessages.untrimmedDefinitionId,
      });
      if (!idValidationAttemptResult.success) {
        return idValidationAttemptResult;
      }
      const extensionIdValidationAttemptResult = validateIdentifier({
        value: definition.extensionId,
        emptyMessage: errorMessages.emptyExtensionId,
        untrimmedMessage: errorMessages.untrimmedExtensionId,
      });
      if (!extensionIdValidationAttemptResult.success) {
        return extensionIdValidationAttemptResult;
      }
      if (definitions.has(definition.id)) {
        return attempt.error({
          message: errorMessages.duplicateDefinitionId(definition.id),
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
          message: errorMessages.unknownDefinitionId(definitionId),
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
