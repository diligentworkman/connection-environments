import { describe, expect, it } from "vitest";
import {
  findNodesInRect,
  findTopmostNodeAtPoint,
  normalizeRect,
  pointInRect,
  rectsIntersect,
} from "#src/canvas/hit-test";

describe("canvasHitTest", () => {
  it("normalizes rectangles regardless of drag direction", () => {
    expect(
      normalizeRect({ start: { x: 10, y: 20 }, end: { x: 50, y: 80 } }),
    ).toEqual({ x: 10, y: 20, width: 40, height: 60 });
    expect(
      normalizeRect({ start: { x: 50, y: 80 }, end: { x: 10, y: 20 } }),
    ).toEqual({ x: 10, y: 20, width: 40, height: 60 });
    expect(
      normalizeRect({ start: { x: 50, y: 20 }, end: { x: 10, y: 80 } }),
    ).toEqual({ x: 10, y: 20, width: 40, height: 60 });
  });
  it("tests point-in-rect and rect-rect intersection inclusively", () => {
    const rect = { x: 10, y: 20, width: 100, height: 50 };
    expect(pointInRect({ point: { x: 10, y: 20 }, rect })).toBe(true);
    expect(pointInRect({ point: { x: 110, y: 70 }, rect })).toBe(true);
    expect(pointInRect({ point: { x: 9, y: 20 }, rect })).toBe(false);
    expect(
      rectsIntersect({
        left: rect,
        right: { x: 110, y: 70, width: 20, height: 20 },
      }),
    ).toBe(true);
    expect(
      rectsIntersect({
        left: rect,
        right: { x: 111, y: 20, width: 20, height: 20 },
      }),
    ).toBe(false);
  });
  it("finds all nodes intersecting a marquee rect", () => {
    const nodes = [
      { nodeId: "n1", bounds: { x: 0, y: 0, width: 100, height: 60 } },
      { nodeId: "n2", bounds: { x: 200, y: 200, width: 100, height: 60 } },
      { nodeId: "n3", bounds: { x: 80, y: 40, width: 100, height: 60 } },
    ];
    expect(
      findNodesInRect({
        nodes,
        rect: { x: 90, y: 50, width: 30, height: 30 },
      }),
    ).toEqual(["n1", "n3"]);
  });
  it("returns the topmost overlapping node at a point or undefined", () => {
    const nodes = [
      { nodeId: "bottom", bounds: { x: 0, y: 0, width: 120, height: 80 } },
      { nodeId: "top", bounds: { x: 50, y: 20, width: 120, height: 80 } },
    ];
    expect(
      findTopmostNodeAtPoint({ nodes, point: { x: 75, y: 40 } }),
    ).toBe("top");
    expect(
      findTopmostNodeAtPoint({ nodes, point: { x: 10, y: 10 } }),
    ).toBe("bottom");
    expect(
      findTopmostNodeAtPoint({ nodes, point: { x: 300, y: 300 } }),
    ).toBeUndefined();
  });
});
