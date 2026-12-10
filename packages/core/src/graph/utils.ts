import type { NodeDefinition, NodeInstance, Point } from "#src/types";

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
