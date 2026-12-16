import type { GraphSession } from "@connection-environments/core/graph-session";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { Application, Container, Graphics, Text } from "pixi.js";
import {
  marqueeFillAlpha,
  marqueeFillColor,
  marqueeStrokeColor,
  marqueeStrokeWidth,
  maxTextResolution,
  selectionGroupDashLength,
  selectionGroupGapLength,
  selectionGroupOutlinePadding,
  selectionGroupOutlineWidth,
  selectionOutlineColor,
  selectionOutlinePadding,
  selectionOutlineWidth,
  textResolutionStep,
} from "./constants.js";
import { errorMessages } from "./messages.js";
import { renderNode } from "./render-node.js";
import type {
  CanvasPoint,
  CanvasRect,
  CanvasScene,
  CanvasViewport,
  NodeBoundsEntry,
  SyncCanvasGraphParameters,
} from "./types.js";

export function createCanvasScene(): CanvasScene {
  const application = new Application();
  const worldContainer = new Container();
  const nodesLayer = new Container();
  const selectionLayer = new Graphics();
  const overlayLayer = new Graphics();
  const nodeContainers = new Map<string, Container>();
  const nodeLocalBounds = new Map<string, CanvasRect>();
  let currentViewport: CanvasViewport = { x: 0, y: 0, zoom: 1 };
  let currentSelectedIds: readonly string[] = [];
  let currentTextResolution = 1;
  let initialized = false;
  let disposed = false;

  function computeTextResolution(zoom: number): number {
    const devicePixelRatio = window.devicePixelRatio || 1;
    const target = devicePixelRatio * Math.max(1, zoom);
    const quantized = Math.ceil(target / textResolutionStep) * textResolutionStep;

    return Math.min(maxTextResolution, quantized);
  }

  function applyTextResolution(container: Container): void {
    for (const child of container.children) {
      if (child instanceof Text) {
        if (child.resolution !== currentTextResolution) {
          child.resolution = currentTextResolution;
        }
      } else if (child instanceof Container) {
        applyTextResolution(child);
      }
    }
  }

  function raiseSelectedNodes(): void {
    for (const nodeId of currentSelectedIds) {
      const container = nodeContainers.get(nodeId);
      if (!container || container.parent !== nodesLayer) {
        continue;
      }
      nodesLayer.setChildIndex(container, nodesLayer.children.length - 1);
      nodeContainers.delete(nodeId);
      nodeContainers.set(nodeId, container);
    }
  }

  function drawDottedRect(rect: CanvasRect): void {
    const dash = selectionGroupDashLength / currentViewport.zoom;
    const gap = selectionGroupGapLength / currentViewport.zoom;
    const step = dash + gap;
    const right = rect.x + rect.width;
    const bottom = rect.y + rect.height;
    for (let x = rect.x; x < right; x += step) {
      const nextX = Math.min(x + dash, right);
      selectionLayer.moveTo(x, rect.y).lineTo(nextX, rect.y);
      selectionLayer.moveTo(x, bottom).lineTo(nextX, bottom);
    }
    for (let y = rect.y; y < bottom; y += step) {
      const nextY = Math.min(y + dash, bottom);
      selectionLayer.moveTo(rect.x, y).lineTo(rect.x, nextY);
      selectionLayer.moveTo(right, y).lineTo(right, nextY);
    }
  }

  function redrawSelection(): void {
    selectionLayer.clear();
    const selectedBounds: CanvasRect[] = [];
    for (const nodeId of currentSelectedIds) {
      const container = nodeContainers.get(nodeId);
      const localBounds = nodeLocalBounds.get(nodeId);
      if (!container || !localBounds) {
        continue;
      }
      selectedBounds.push({
        x: container.x + localBounds.x,
        y: container.y + localBounds.y,
        width: localBounds.width,
        height: localBounds.height,
      });
    }
    if (selectedBounds.length === 0) {
      return;
    }
    const padding = selectionOutlinePadding / currentViewport.zoom;
    const strokeWidth = selectionOutlineWidth / currentViewport.zoom;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const bounds of selectedBounds) {
      const left = bounds.x - padding;
      const top = bounds.y - padding;
      const right = bounds.x + bounds.width + padding;
      const bottom = bounds.y + bounds.height + padding;
      selectionLayer.rect(left, top, right - left, bottom - top);
      minX = Math.min(minX, left);
      minY = Math.min(minY, top);
      maxX = Math.max(maxX, right);
      maxY = Math.max(maxY, bottom);
    }
    selectionLayer.stroke({
      color: selectionOutlineColor,
      width: strokeWidth,
      alpha: 1,
    });
    if (selectedBounds.length > 1) {
      const groupPadding = selectionGroupOutlinePadding / currentViewport.zoom;
      drawDottedRect({
        x: minX - groupPadding,
        y: minY - groupPadding,
        width: maxX - minX + groupPadding * 2,
        height: maxY - minY + groupPadding * 2,
      });
      selectionLayer.stroke({
        color: selectionOutlineColor,
        width: selectionGroupOutlineWidth / currentViewport.zoom,
        alpha: 1,
      });
    }
  }

  function clearNodes(): void {
    for (const container of nodeContainers.values()) {
      container.destroy({ children: true });
    }
    nodeContainers.clear();
    nodeLocalBounds.clear();
    nodesLayer.removeChildren();
  }

  function applyViewport(viewport: CanvasViewport): void {
    currentViewport = viewport;
    worldContainer.position.set(viewport.x, viewport.y);
    worldContainer.scale.set(viewport.zoom);
    const nextTextResolution = computeTextResolution(viewport.zoom);
    if (nextTextResolution !== currentTextResolution) {
      currentTextResolution = nextTextResolution;
      for (const container of nodeContainers.values()) {
        applyTextResolution(container);
      }
    }
    redrawSelection();
  }

  function syncGraph({
    graphSession,
    rebuildAll = false,
  }: SyncCanvasGraphParameters): AttemptResult<void> {
    if (rebuildAll) {
      clearNodes();
    }
    const nodes = graphSession.listNodes();
    const activeIds = new Set(nodes.map((node) => node.id));
    for (const [nodeId, container] of nodeContainers) {
      if (!activeIds.has(nodeId)) {
        nodesLayer.removeChild(container);
        container.destroy({ children: true });
        nodeContainers.delete(nodeId);
        nodeLocalBounds.delete(nodeId);
      }
    }
    for (const instance of nodes) {
      const existingContainer = nodeContainers.get(instance.id);
      if (existingContainer) {
        existingContainer.position.set(instance.position.x, instance.position.y);
        continue;
      }
      const definition = graphSession.getDefinition(instance.definitionId);
      if (!definition) {
        continue;
      }
      const renderAttemptResult = renderNode({ definition, instance });
      if (!renderAttemptResult.success) {
        return renderAttemptResult;
      }
      const container = renderAttemptResult.value;
      applyTextResolution(container);
      const bounds = container.getLocalBounds();
      nodeContainers.set(instance.id, container);
      nodeLocalBounds.set(instance.id, {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
      });
      nodesLayer.addChild(container);
    }
    currentSelectedIds = graphSession.getSelectedNodeIds();
    raiseSelectedNodes();
    redrawSelection();

    return attempt.value(undefined);
  }

  return {
    async init({ host, graphSession, initialViewport }) {
      const initAttemptResult = await attempt(async () => {
        await application.init({
          resizeTo: host,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: window.devicePixelRatio || 1,
        });
      });
      if (!initAttemptResult.success) {
        return attempt.error({
          message: errorMessages.initializationFailure,
          cause: initAttemptResult.error,
        });
      }
      initialized = true;
      if (disposed) {
        application.destroy({ removeView: true }, { children: true });

        return attempt.value(undefined);
      }
      worldContainer.addChild(nodesLayer);
      worldContainer.addChild(selectionLayer);
      application.stage.addChild(worldContainer);
      application.stage.addChild(overlayLayer);
      applyViewport(initialViewport);
      const syncAttemptResult = syncGraph({ graphSession, rebuildAll: true });
      if (!syncAttemptResult.success) {
        return syncAttemptResult;
      }
      host.appendChild(application.canvas);

      return attempt.value(undefined);
    },

    syncGraph,

    syncSelection(graphSession) {
      currentSelectedIds = graphSession.getSelectedNodeIds();
      raiseSelectedNodes();
      redrawSelection();
    },

    applyViewport,

    setNodePreviewPositions(positions) {
      for (const [nodeId, position] of positions) {
        const container = nodeContainers.get(nodeId);
        if (container) {
          container.position.set(position.x, position.y);
        }
      }
      redrawSelection();
    },

    getNodeBoundsEntries() {
      const entries: NodeBoundsEntry[] = [];
      for (const [nodeId, container] of nodeContainers) {
        const localBounds = nodeLocalBounds.get(nodeId);
        if (!localBounds) {
          continue;
        }
        entries.push({
          nodeId,
          bounds: {
            x: container.x + localBounds.x,
            y: container.y + localBounds.y,
            width: localBounds.width,
            height: localBounds.height,
          },
        });
      }

      return entries;
    },

    drawMarquee(rect) {
      overlayLayer.clear();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        return;
      }
      overlayLayer
        .rect(rect.x, rect.y, rect.width, rect.height)
        .fill({ color: marqueeFillColor, alpha: marqueeFillAlpha })
        .stroke({
          color: marqueeStrokeColor,
          width: marqueeStrokeWidth,
          alpha: 1,
        });
    },

    destroy() {
      disposed = true;
      if (initialized) {
        clearNodes();
        application.destroy({ removeView: true }, { children: true });
      }
    },
  };
}
