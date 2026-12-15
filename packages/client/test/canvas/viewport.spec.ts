import { describe, expect, it } from "vitest";
import {
  createDefaultViewport,
  fitViewportToRect,
  panViewport,
  screenToWorld,
  worldToScreen,
  zoomViewportAt,
} from "#src/canvas/viewport";

describe("canvasViewport", () => {
  it("creates a default viewport and converts between screen and world coordinates", () => {
    expect(createDefaultViewport()).toEqual({ x: 0, y: 0, zoom: 1 });
    const viewport = { x: 100, y: 50, zoom: 2 };
    const worldPoint = screenToWorld({
      viewport,
      point: { x: 300, y: 250 },
    });
    expect(worldPoint).toEqual({ x: 100, y: 100 });
    expect(worldToScreen({ viewport, point: worldPoint })).toEqual({
      x: 300,
      y: 250,
    });
  });
  it("pans without mutating the source viewport or changing zoom", () => {
    const start = { x: 20, y: -10, zoom: 1.5 };
    const panned = panViewport({ viewport: start, dx: 35, dy: -15 });
    expect(panned).toEqual({ x: 55, y: -25, zoom: 1.5 });
    expect(start).toEqual({ x: 20, y: -10, zoom: 1.5 });
  });
  it("zooms around the anchor point and clamps zoom bounds", () => {
    const start = { x: 100, y: 50, zoom: 1 };
    const anchor = { x: 300, y: 200 };
    const worldBefore = screenToWorld({ viewport: start, point: anchor });
    const zoomedIn = zoomViewportAt({
      viewport: start,
      nextZoom: 2,
      anchor,
    });
    expect(zoomedIn.zoom).toBe(2);
    expect(screenToWorld({ viewport: zoomedIn, point: anchor })).toEqual(
      worldBefore,
    );
    expect(
      zoomViewportAt({
        viewport: start,
        nextZoom: 10,
        anchor,
        minZoom: 0.25,
        maxZoom: 3,
      }).zoom,
    ).toBe(3);
    expect(
      zoomViewportAt({
        viewport: start,
        nextZoom: 0.01,
        anchor,
        minZoom: 0.25,
        maxZoom: 3,
      }).zoom,
    ).toBe(0.25);
    expect(
      zoomViewportAt({ viewport: start, nextZoom: Number.NaN, anchor }).zoom,
    ).toBe(1);
  });
  it("fits and centers a target rect inside padded surface bounds", () => {
    const fitted = fitViewportToRect({
      target: { x: 100, y: 100, width: 200, height: 100 },
      surfaceWidth: 864,
      surfaceHeight: 664,
      padding: 32,
      maxZoom: 4,
    });
    expect(fitted.zoom).toBe(4);
    expect(
      worldToScreen({ viewport: fitted, point: { x: 200, y: 150 } }),
    ).toEqual({ x: 432, y: 332 });
    expect(
      fitViewportToRect({
        target: { x: 0, y: 0, width: 0, height: 100 },
        surfaceWidth: 800,
        surfaceHeight: 600,
      }),
    ).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(
      fitViewportToRect({
        target: { x: 0, y: 0, width: 100, height: 100 },
        surfaceWidth: 40,
        surfaceHeight: 40,
        padding: 32,
      }),
    ).toEqual({ x: 0, y: 0, zoom: 1 });
  });
});
