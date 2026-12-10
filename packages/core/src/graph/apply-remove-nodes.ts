import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import type { NodeInstance } from "#src/types";
import type {
  AppliedGraphOperation,
  ApplyRemoveNodesParameters,
} from "./types.js";
import { cloneNodeInstance } from "./utils.js";

export function applyRemoveNodes({
  nodes,
  operation,
}: ApplyRemoveNodesParameters): AttemptResult<AppliedGraphOperation> {
  if (operation.nodeIds.length === 0) {
    return attempt.value({
      operation: { kind: "removeNodes", nodeIds: [] },
      inverse: { kind: "addNodes", nodes: [] },
    });
  }

  const seenIds = new Set<string>();
  const resolvedNodes: NodeInstance[] = [];
  for (const nodeId of operation.nodeIds) {
    if (seenIds.has(nodeId)) {
      return attempt.error({
        message: errorMessages.graph.duplicateNodeIdInBatch(nodeId),
        cause: undefined,
      });
    }
    seenIds.add(nodeId);
    const existingNode = nodes.get(nodeId);
    if (!existingNode) {
      return attempt.error({
        message: errorMessages.graph.unknownNodeId(nodeId),
        cause: undefined,
      });
    }
    resolvedNodes.push(existingNode);
  }

  const removedNodes: NodeInstance[] = [];
  for (const node of resolvedNodes) {
    removedNodes.push(cloneNodeInstance(node));
    nodes.delete(node.id);
  }

  return attempt.value({
    operation: { kind: "removeNodes", nodeIds: [...operation.nodeIds] },
    inverse: { kind: "addNodes", nodes: removedNodes },
  });
}
