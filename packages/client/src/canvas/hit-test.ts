import type {
  CanvasRect,
  FindNodesInRectParameters,
  FindTopmostNodeAtPointParameters,
  NormalizeRectParameters,
  PointInRectParameters,
  RectsIntersectParameters,
} from "./types.js";

export function normalizeRect({
  start,
  end,
}: NormalizeRectParameters): CanvasRect {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);

  return {
    x,
    y,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function pointInRect({
  point,
  rect,
}: PointInRectParameters): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function rectsIntersect({
  left,
  right,
}: RectsIntersectParameters): boolean {
  return (
    left.x <= right.x + right.width &&
    left.x + left.width >= right.x &&
    left.y <= right.y + right.height &&
    left.y + left.height >= right.y
  );
}

export function findNodesInRect({
  nodes,
  rect,
}: FindNodesInRectParameters): string[] {
  const matchedIds: string[] = [];
  for (const entry of nodes) {
    if (rectsIntersect({ left: entry.bounds, right: rect })) {
      matchedIds.push(entry.nodeId);
    }
  }

  return matchedIds;
}

export function findTopmostNodeAtPoint({
  nodes,
  point,
}: FindTopmostNodeAtPointParameters): string | undefined {
  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const entry = nodes[index];
    if (pointInRect({ point, rect: entry.bounds })) {
      return entry.nodeId;
    }
  }

  return undefined;
}
