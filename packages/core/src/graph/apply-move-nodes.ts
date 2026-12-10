import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import type { NodeInstance, Point } from "#src/types";
import type {
  AppliedGraphOperation,
  ApplyMoveNodesParameters,
  NodePositionUpdate,
} from "./types.js";
import { clonePoint, isFinitePoint } from "./utils.js";

export function applyMoveNodes({
  nodes,
  operation,
}: ApplyMoveNodesParameters): AttemptResult<AppliedGraphOperation> {
  if (operation.updates.length === 0) {
    return attempt.value({
      operation: { kind: "moveNodes", updates: [] },
      inverse: { kind: "moveNodes", updates: [] },
    });
  }

  const seenIds = new Set<string>();
  const resolvedMoves: { existingNode: NodeInstance; nextPosition: Point }[] =
    [];
  for (const update of operation.updates) {
    if (seenIds.has(update.nodeId)) {
      return attempt.error({
        message: errorMessages.graph.duplicateNodeIdInBatch(update.nodeId),
        cause: undefined,
      });
    }
    seenIds.add(update.nodeId);
    const existingNode = nodes.get(update.nodeId);
    if (!existingNode) {
      return attempt.error({
        message: errorMessages.graph.unknownNodeId(update.nodeId),
        cause: undefined,
      });
    }
    if (!isFinitePoint(update.position)) {
      return attempt.error({
        message: errorMessages.graph.invalidNodePosition(update.nodeId),
        cause: undefined,
      });
    }
    resolvedMoves.push({
      existingNode,
      nextPosition: clonePoint(update.position),
    });
  }

  const appliedUpdates: NodePositionUpdate[] = [];
  const previousUpdates: NodePositionUpdate[] = [];
  for (const { existingNode, nextPosition } of resolvedMoves) {
    previousUpdates.push({
      nodeId: existingNode.id,
      position: clonePoint(existingNode.position),
    });
    appliedUpdates.push({
      nodeId: existingNode.id,
      position: clonePoint(nextPosition),
    });
    nodes.set(existingNode.id, {
      ...existingNode,
      position: nextPosition,
    });
  }

  return attempt.value({
    operation: { kind: "moveNodes", updates: appliedUpdates },
    inverse: { kind: "moveNodes", updates: previousUpdates },
  });
}
