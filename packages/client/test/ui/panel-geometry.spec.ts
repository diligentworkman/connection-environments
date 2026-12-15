import { describe, expect, it } from "vitest";
import { defaultPanelDimensions } from "#src/ui/constants";
import {
  clampPanelBox,
  computePanelBox,
  createDefaultPanelBox,
} from "#src/ui/panel-geometry";

describe("panelGeometry", () => {
  it("moves a panel within viewport padding bounds", () => {
    const startBox = { x: 100, y: 100, width: 320, height: 240 };
    const bounds = { width: 1000, height: 800, padding: 12 };
    const movedInside = computePanelBox({
      startBox,
      handle: "move",
      dx: 40,
      dy: -20,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(movedInside).toEqual({ x: 140, y: 80, width: 320, height: 240 });
    const clampedTopLeft = computePanelBox({
      startBox,
      handle: "move",
      dx: -500,
      dy: -500,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(clampedTopLeft).toEqual({ x: 12, y: 12, width: 320, height: 240 });
    const clampedBottomRight = computePanelBox({
      startBox,
      handle: "move",
      dx: 2000,
      dy: 2000,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(clampedBottomRight).toEqual({
      x: 668,
      y: 548,
      width: 320,
      height: 240,
    });
  });
  it("resizes from edge and corner handles while enforcing minimums and viewport bounds", () => {
    const startBox = { x: 200, y: 150, width: 400, height: 300 };
    const bounds = { width: 1000, height: 800, padding: 12 };
    const eastShrink = computePanelBox({
      startBox,
      handle: "e",
      dx: -300,
      dy: 0,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(eastShrink).toEqual({ x: 200, y: 150, width: 240, height: 300 });
    const southStretch = computePanelBox({
      startBox,
      handle: "s",
      dx: 0,
      dy: 600,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(southStretch).toEqual({ x: 200, y: 150, width: 400, height: 638 });
    const northWestClampedMin = computePanelBox({
      startBox,
      handle: "nw",
      dx: 300,
      dy: 300,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(northWestClampedMin).toEqual({
      x: 360,
      y: 290,
      width: 240,
      height: 160,
    });
    const northWestClampedViewport = computePanelBox({
      startBox,
      handle: "nw",
      dx: -500,
      dy: -500,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(northWestClampedViewport).toEqual({
      x: 12,
      y: 12,
      width: 588,
      height: 438,
    });
    const southEastGrow = computePanelBox({
      startBox,
      handle: "se",
      dx: 50,
      dy: 40,
      bounds,
      minWidth: 240,
      minHeight: 160,
    });
    expect(southEastGrow).toEqual({ x: 200, y: 150, width: 450, height: 340 });
  });
  it("clamps oversized and out-of-bounds boxes when viewport shrinks", () => {
    const clamped = clampPanelBox({
      box: { x: 400, y: 350, width: 700, height: 600 },
      bounds: { width: 500, height: 400, padding: 12 },
      minWidth: 240,
      minHeight: 160,
    });
    expect(clamped).toEqual({ x: 12, y: 12, width: 476, height: 376 });
    const clampedTooSmall = clampPanelBox({
      box: { x: -20, y: -10, width: 100, height: 80 },
      bounds: { width: 600, height: 500, padding: 12 },
      minWidth: 240,
      minHeight: 160,
    });
    expect(clampedTooSmall).toEqual({ x: 12, y: 12, width: 240, height: 160 });
  });
  it("creates cascaded default boxes and clamps on small viewports", () => {
    const firstBox = createDefaultPanelBox({
      index: 0,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    const secondBox = createDefaultPanelBox({
      index: 1,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    expect(firstBox).toEqual({
      x: 1200 - defaultPanelDimensions.padding - defaultPanelDimensions.width,
      y: defaultPanelDimensions.padding,
      width: defaultPanelDimensions.width,
      height: defaultPanelDimensions.height,
    });
    expect(secondBox.x).toBe(firstBox.x - defaultPanelDimensions.cascadeOffset);
    expect(secondBox.y).toBe(firstBox.y + defaultPanelDimensions.cascadeOffset);
    const smallViewportBox = createDefaultPanelBox({
      index: 4,
      viewportWidth: 340,
      viewportHeight: 240,
      padding: 12,
    });
    expect(smallViewportBox).toEqual({
      x: 12,
      y: 12,
      width: 316,
      height: 216,
    });
    const tinyViewportBox = createDefaultPanelBox({
      index: 4,
      viewportWidth: 200,
      viewportHeight: 160,
      padding: 12,
    });
    expect(tinyViewportBox).toEqual({
      x: 12,
      y: 12,
      width: defaultPanelDimensions.minWidth,
      height: defaultPanelDimensions.minHeight,
    });
  });
});
