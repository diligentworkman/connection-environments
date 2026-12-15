import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import type { NodeDefinition, NodeInstance, Point } from "./types.js";

export function clonePoint(point: Point): Point {
  return { x: point.x, y: point.y };
}

export function cloneNodeInstance(node: NodeInstance): NodeInstance {
  return {
    id: node.id,
    definitionId: node.definitionId,
    position: clonePoint(node.position),
  };
}

export function cloneNodeDefinition(
  definition: NodeDefinition,
): NodeDefinition {
  return structuredClone(definition);
}

export function isFinitePoint(point: Point): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

export function validateIdentifier({
  value,
  emptyMessage,
  untrimmedMessage,
}: {
  value: string;
  emptyMessage: string;
  untrimmedMessage: string;
}): AttemptResult<void> {
  if (value.trim().length === 0) {
    return attempt.error({
      message: emptyMessage,
      cause: undefined,
    });
  }
  if (value !== value.trim()) {
    return attempt.error({
      message: untrimmedMessage,
      cause: undefined,
    });
  }

  return attempt.value(undefined);
}
