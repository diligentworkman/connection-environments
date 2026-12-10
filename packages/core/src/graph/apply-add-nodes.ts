import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import type { NodeInstance } from "#src/types";
import type {
  AppliedGraphOperation,
  ApplyAddNodesParameters,
} from "./types.js";
import { cloneNodeInstance, isFinitePoint } from "./utils.js";

export function applyAddNodes({
  definitions,
  nodes,
  operation,
}: ApplyAddNodesParameters): AttemptResult<AppliedGraphOperation> {
  if (operation.nodes.length === 0) {
    return attempt.value({
      operation: { kind: "addNodes", nodes: [] },
      inverse: { kind: "removeNodes", nodeIds: [] },
    });
  }

  const seenIds = new Set<string>();
  const validatedNodes: NodeInstance[] = [];
  for (const node of operation.nodes) {
    if (node.id.trim().length === 0) {
      return attempt.error({
        message: errorMessages.graph.emptyNodeId,
        cause: undefined,
      });
    }
    if (seenIds.has(node.id)) {
      return attempt.error({
        message: errorMessages.graph.duplicateNodeIdInBatch(node.id),
        cause: undefined,
      });
    }
    seenIds.add(node.id);
    if (nodes.has(node.id)) {
      return attempt.error({
        message: errorMessages.graph.duplicateNodeId(node.id),
        cause: undefined,
      });
    }
    if (!definitions.has(node.definitionId)) {
      return attempt.error({
        message: errorMessages.graph.unknownDefinitionId(node.definitionId),
        cause: undefined,
      });
    }
    if (!isFinitePoint(node.position)) {
      return attempt.error({
        message: errorMessages.graph.invalidNodePosition(node.id),
        cause: undefined,
      });
    }
    validatedNodes.push(cloneNodeInstance(node));
  }

  const appliedNodes: NodeInstance[] = [];
  const addedIds: string[] = [];
  for (const node of validatedNodes) {
    nodes.set(node.id, node);
    appliedNodes.push(cloneNodeInstance(node));
    addedIds.push(node.id);
  }

  return attempt.value({
    operation: { kind: "addNodes", nodes: appliedNodes },
    inverse: { kind: "removeNodes", nodeIds: addedIds },
  });
}
