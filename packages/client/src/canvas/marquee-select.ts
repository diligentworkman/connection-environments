import { findNodesInRect, normalizeRect } from "./hit-test.js";
import type {
  CanvasScene,
  FinishMarqueeParameters,
  MarqueeInteraction,
  StartMarqueeParameters,
  UpdateMarqueeParameters,
} from "./types.js";
import { exceededDragThreshold } from "./utils.js";
import { screenToWorld } from "./viewport.js";

export function startMarquee({
  pointerId,
  startScreen,
  shiftKey,
}: StartMarqueeParameters): MarqueeInteraction {
  return {
    kind: "marquee",
    pointerId,
    startScreen,
    currentScreen: startScreen,
    shiftKey,
    hasMovedPastThreshold: false,
  };
}

export function updateMarquee({
  interaction,
  screenPoint,
  scene,
}: UpdateMarqueeParameters): void {
  interaction.currentScreen = screenPoint;
  if (
    !interaction.hasMovedPastThreshold &&
    exceededDragThreshold({
      start: interaction.startScreen,
      current: screenPoint,
    })
  ) {
    interaction.hasMovedPastThreshold = true;
  }
  if (interaction.hasMovedPastThreshold) {
    scene.drawMarquee(
      normalizeRect({
        start: interaction.startScreen,
        end: interaction.currentScreen,
      }),
    );
  }
}

export function finishMarquee({
  interaction,
  viewport,
  scene,
  graphSession,
}: FinishMarqueeParameters): void {
  scene.drawMarquee(null);
  if (interaction.hasMovedPastThreshold) {
    const worldRect = normalizeRect({
      start: screenToWorld({ viewport, point: interaction.startScreen }),
      end: screenToWorld({ viewport, point: interaction.currentScreen }),
    });
    const hitNodeIds = findNodesInRect({
      nodes: scene.getNodeBoundsEntries(),
      rect: worldRect,
    });
    graphSession.selectNodes({
      nodeIds: hitNodeIds,
      mode: interaction.shiftKey ? "add" : "replace",
    });

    return;
  }
  if (!interaction.shiftKey) {
    graphSession.clearSelection();
  }
}

export function cancelMarquee(scene: CanvasScene): void {
  scene.drawMarquee(null);
}
