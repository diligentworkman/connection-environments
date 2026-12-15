import {
  defaultViewportFitPadding,
  defaultViewportMaxZoom,
  defaultViewportMinZoom,
} from "./constants.js";
import type {
  CanvasPoint,
  CanvasViewport,
  ConvertPointParameters,
  FitViewportParameters,
  PanViewportParameters,
  ZoomViewportAtParameters,
} from "./types.js";

function clampZoom({
  zoom,
  minZoom,
  maxZoom,
}: {
  zoom: number;
  minZoom: number;
  maxZoom: number;
}): number {
  if (!Number.isFinite(zoom)) {
    return 1;
  }

  return Math.min(Math.max(zoom, minZoom), maxZoom);
}

export function createDefaultViewport(): CanvasViewport {
  return { x: 0, y: 0, zoom: 1 };
}

export function screenToWorld({
  viewport,
  point,
}: ConvertPointParameters): CanvasPoint {
  return {
    x: (point.x - viewport.x) / viewport.zoom,
    y: (point.y - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen({
  viewport,
  point,
}: ConvertPointParameters): CanvasPoint {
  return {
    x: point.x * viewport.zoom + viewport.x,
    y: point.y * viewport.zoom + viewport.y,
  };
}

export function panViewport({
  viewport,
  dx,
  dy,
}: PanViewportParameters): CanvasViewport {
  return {
    x: viewport.x + dx,
    y: viewport.y + dy,
    zoom: viewport.zoom,
  };
}

export function zoomViewportAt({
  viewport,
  nextZoom,
  anchor,
  minZoom = defaultViewportMinZoom,
  maxZoom = defaultViewportMaxZoom,
}: ZoomViewportAtParameters): CanvasViewport {
  const clampedZoom = clampZoom({ zoom: nextZoom, minZoom, maxZoom });
  const worldAnchor = screenToWorld({ viewport, point: anchor });

  return {
    x: anchor.x - worldAnchor.x * clampedZoom,
    y: anchor.y - worldAnchor.y * clampedZoom,
    zoom: clampedZoom,
  };
}

export function fitViewportToRect({
  target,
  surfaceWidth,
  surfaceHeight,
  padding = defaultViewportFitPadding,
  minZoom = defaultViewportMinZoom,
  maxZoom = defaultViewportMaxZoom,
}: FitViewportParameters): CanvasViewport {
  const usableWidth = Math.max(0, surfaceWidth - padding * 2);
  const usableHeight = Math.max(0, surfaceHeight - padding * 2);
  if (
    usableWidth <= 0 ||
    usableHeight <= 0 ||
    target.width <= 0 ||
    target.height <= 0
  ) {
    return createDefaultViewport();
  }
  const fitZoom = Math.min(
    usableWidth / target.width,
    usableHeight / target.height,
  );
  const zoom = clampZoom({ zoom: fitZoom, minZoom, maxZoom });
  const targetCenterX = target.x + target.width / 2;
  const targetCenterY = target.y + target.height / 2;

  return {
    x: surfaceWidth / 2 - targetCenterX * zoom,
    y: surfaceHeight / 2 - targetCenterY * zoom,
    zoom,
  };
}
