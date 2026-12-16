import { canvasInteraction } from "./constants.js";
import type {
  CanvasPoint,
  ExceededDragThresholdParameters,
  GetElementLocalPointParameters,
} from "./types.js";

export function getElementLocalPoint({
  element,
  event,
}: GetElementLocalPointParameters): CanvasPoint {
  const rect = element.getBoundingClientRect();

  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

export function exceededDragThreshold({
  start,
  current,
}: ExceededDragThresholdParameters): boolean {
  return (
    Math.hypot(current.x - start.x, current.y - start.y) >=
    canvasInteraction.dragThreshold
  );
}

export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }

  return Boolean(
    target.closest("input, textarea, select, button, a, [contenteditable]"),
  );
}
