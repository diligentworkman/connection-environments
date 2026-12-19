import type { ThemeMode } from "@connection-environments/core/extension-protocol";
import { canvasInteraction, canvasThemeDefaults } from "./constants.js";
import type {
  CanvasPoint,
  CanvasThemePalette,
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

export function resolveCanvasThemePalette(
  themeMode: ThemeMode,
): CanvasThemePalette {
  const fallback = canvasThemeDefaults[themeMode].accentColor;
  if (
    typeof document === "undefined" ||
    typeof getComputedStyle !== "function" ||
    !document.body
  ) {
    return { accentColor: fallback };
  }
  const probe = document.createElement("span");
  probe.style.display = "none";
  probe.style.color = "var(--accent)";
  document.body.appendChild(probe);
  const resolvedColor = getComputedStyle(probe).color.trim();
  probe.remove();

  return {
    accentColor:
      resolvedColor && !resolvedColor.startsWith("light-dark(")
        ? resolvedColor
        : fallback,
  };
}
