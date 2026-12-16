import { canvasInteraction } from "./constants.js";
import { findTopmostNodeAtPoint } from "./hit-test.js";
import {
  cancelMarquee,
  finishMarquee,
  startMarquee,
  updateMarquee,
} from "./marquee-select.js";
import {
  cancelNodeDrag,
  finishNodeDrag,
  startNodeDrag,
  updateNodeDrag,
} from "./node-drag.js";
import type {
  BindCanvasInteractionsParameters,
  CanvasInteractionState,
} from "./types.js";
import { getElementLocalPoint, isInteractiveTarget } from "./utils.js";
import { panViewport, screenToWorld, zoomViewportAt } from "./viewport.js";

export function bindCanvasInteractions({
  host,
  graphSession,
  scene,
  initialViewport,
  isReady,
  onCursorChange,
}: BindCanvasInteractionsParameters): () => void {
  let viewport = initialViewport;
  let interaction: CanvasInteractionState | null = null;
  let isSpacePressed = false;
  let isPanning = false;

  function emitCursorState(): void {
    onCursorChange({ isSpacePressed, isPanning });
  }

  function releaseCapture(pointerId: number): void {
    if (host.hasPointerCapture(pointerId)) {
      host.releasePointerCapture(pointerId);
    }
  }

  function cancelActiveInteraction(): void {
    if (!interaction) {
      return;
    }
    switch (interaction.kind) {
      case "dragNodes":
        cancelNodeDrag({ interaction, scene });
        break;
      case "marquee":
        cancelMarquee(scene);
        break;
      case "pan":
        break;
    }
    releaseCapture(interaction.pointerId);
    interaction = null;
    if (isPanning) {
      isPanning = false;
      emitCursorState();
    }
  }

  function handleWheel(event: WheelEvent): void {
    if (!isReady()) {
      return;
    }
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const zoomFactor = Math.exp(
        -event.deltaY * canvasInteraction.wheelZoomSensitivity,
      );
      viewport = zoomViewportAt({
        viewport,
        nextZoom: viewport.zoom * zoomFactor,
        anchor: getElementLocalPoint({ element: host, event }),
      });
    } else {
      const useHorizontalFallback = event.shiftKey && event.deltaX === 0;
      const dx = useHorizontalFallback ? -event.deltaY : -event.deltaX;
      const dy = useHorizontalFallback ? 0 : -event.deltaY;
      viewport = panViewport({ viewport, dx, dy });
    }
    scene.applyViewport(viewport);
  }

  function handlePointerDown(event: PointerEvent): void {
    if (!isReady()) {
      return;
    }
    const screenPoint = getElementLocalPoint({ element: host, event });
    if (event.button === 1 || (event.button === 0 && isSpacePressed)) {
      event.preventDefault();
      host.setPointerCapture(event.pointerId);
      interaction = {
        kind: "pan",
        pointerId: event.pointerId,
        lastPoint: screenPoint,
      };
      isPanning = true;
      emitCursorState();

      return;
    }
    if (event.button !== 0) {
      return;
    }
    const worldPoint = screenToWorld({ viewport, point: screenPoint });
    const hitNodeId = findTopmostNodeAtPoint({
      nodes: scene.getNodeBoundsEntries(),
      point: worldPoint,
    });
    if (!hitNodeId) {
      host.setPointerCapture(event.pointerId);
      interaction = startMarquee({
        pointerId: event.pointerId,
        startScreen: screenPoint,
        shiftKey: event.shiftKey,
      });

      return;
    }
    const nextDrag = startNodeDrag({
      nodeId: hitNodeId,
      pointerId: event.pointerId,
      startScreen: screenPoint,
      startWorld: worldPoint,
      shiftKey: event.shiftKey,
      graphSession,
    });
    if (nextDrag) {
      host.setPointerCapture(event.pointerId);
      interaction = nextDrag;
    }
  }

  function handlePointerMove(event: PointerEvent): void {
    if (!interaction || interaction.pointerId !== event.pointerId) {
      return;
    }
    const screenPoint = getElementLocalPoint({ element: host, event });
    switch (interaction.kind) {
      case "pan":
        viewport = panViewport({
          viewport,
          dx: screenPoint.x - interaction.lastPoint.x,
          dy: screenPoint.y - interaction.lastPoint.y,
        });
        interaction.lastPoint = screenPoint;
        scene.applyViewport(viewport);
        break;
      case "marquee":
        updateMarquee({ interaction, screenPoint, scene });
        break;
      case "dragNodes":
        updateNodeDrag({ interaction, screenPoint, viewport, scene });
        break;
    }
  }

  function handlePointerUp(event: PointerEvent): void {
    if (!interaction || interaction.pointerId !== event.pointerId) {
      return;
    }
    const active = interaction;
    interaction = null;
    if (isPanning) {
      isPanning = false;
      emitCursorState();
    }
    releaseCapture(event.pointerId);
    const screenPoint = getElementLocalPoint({ element: host, event });
    switch (active.kind) {
      case "pan":
        break;
      case "marquee":
        finishMarquee({ interaction: active, viewport, scene, graphSession });
        break;
      case "dragNodes":
        finishNodeDrag({
          interaction: active,
          screenPoint,
          viewport,
          scene,
          graphSession,
        });
        break;
    }
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.code === "Escape" && interaction) {
      event.preventDefault();
      cancelActiveInteraction();

      return;
    }
    if (
      event.code === "Space" &&
      !event.repeat &&
      !isInteractiveTarget(event.target)
    ) {
      event.preventDefault();
      if (!isSpacePressed) {
        isSpacePressed = true;
        emitCursorState();
      }
    }
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.code === "Space" && isSpacePressed) {
      isSpacePressed = false;
      emitCursorState();
    }
  }

  function handleWindowBlur(): void {
    if (isSpacePressed) {
      isSpacePressed = false;
      emitCursorState();
    }
    cancelActiveInteraction();
  }

  host.addEventListener("wheel", handleWheel, { passive: false });
  host.addEventListener("pointerdown", handlePointerDown);
  host.addEventListener("pointermove", handlePointerMove);
  host.addEventListener("pointerup", handlePointerUp);
  host.addEventListener("pointercancel", cancelActiveInteraction);
  window.addEventListener("keydown", handleKeyDown, { capture: true });
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleWindowBlur);

  return () => {
    cancelActiveInteraction();
    host.removeEventListener("wheel", handleWheel);
    host.removeEventListener("pointerdown", handlePointerDown);
    host.removeEventListener("pointermove", handlePointerMove);
    host.removeEventListener("pointerup", handlePointerUp);
    host.removeEventListener("pointercancel", cancelActiveInteraction);
    window.removeEventListener("keydown", handleKeyDown, { capture: true });
    window.removeEventListener("keyup", handleKeyUp);
    window.removeEventListener("blur", handleWindowBlur);
  };
}
