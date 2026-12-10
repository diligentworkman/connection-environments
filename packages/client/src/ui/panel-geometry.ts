import { defaultPanelDimensions } from "./constants.js";
import type {
  ClampPanelBoxParameters,
  ComputePanelBoxParameters,
  CreateDefaultPanelBoxParameters,
  PanelBox,
} from "./types.js";

function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}

export function computePanelBox({
  startBox,
  handle,
  dx,
  dy,
  bounds,
  minWidth,
  minHeight,
}: ComputePanelBoxParameters): PanelBox {
  const minLeft = bounds.padding;
  const minTop = bounds.padding;
  const maxRight = Math.max(minLeft + minWidth, bounds.width - bounds.padding);
  const maxBottom = Math.max(
    minTop + minHeight,
    bounds.height - bounds.padding,
  );
  if (handle === "move") {
    const x = clamp(startBox.x + dx, minLeft, maxRight - startBox.width);
    const y = clamp(startBox.y + dy, minTop, maxBottom - startBox.height);

    return {
      x,
      y,
      width: startBox.width,
      height: startBox.height,
    };
  }
  let left = startBox.x;
  let top = startBox.y;
  let right = startBox.x + startBox.width;
  let bottom = startBox.y + startBox.height;
  if (handle.includes("w")) {
    left = clamp(startBox.x + dx, minLeft, right - minWidth);
  }
  if (handle.includes("e")) {
    right = clamp(startBox.x + startBox.width + dx, left + minWidth, maxRight);
  }
  if (handle.includes("n")) {
    top = clamp(startBox.y + dy, minTop, bottom - minHeight);
  }
  if (handle.includes("s")) {
    bottom = clamp(
      startBox.y + startBox.height + dy,
      top + minHeight,
      maxBottom,
    );
  }

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
}

export function clampPanelBox({
  box,
  bounds,
  minWidth,
  minHeight,
}: ClampPanelBoxParameters): PanelBox {
  const availableWidth = Math.max(minWidth, bounds.width - bounds.padding * 2);
  const availableHeight = Math.max(
    minHeight,
    bounds.height - bounds.padding * 2,
  );
  const width = clamp(box.width, minWidth, availableWidth);
  const height = clamp(box.height, minHeight, availableHeight);
  const x = clamp(box.x, bounds.padding, bounds.width - bounds.padding - width);
  const y = clamp(
    box.y,
    bounds.padding,
    bounds.height - bounds.padding - height,
  );

  return { x, y, width, height };
}

export function createDefaultPanelBox({
  index,
  viewportWidth,
  viewportHeight,
  padding = defaultPanelDimensions.padding,
}: CreateDefaultPanelBoxParameters): PanelBox {
  const availableWidth = Math.max(
    defaultPanelDimensions.minWidth,
    viewportWidth - padding * 2,
  );
  const availableHeight = Math.max(
    defaultPanelDimensions.minHeight,
    viewportHeight - padding * 2,
  );
  const width = Math.min(defaultPanelDimensions.width, availableWidth);
  const height = Math.min(defaultPanelDimensions.height, availableHeight);
  const offset = index * defaultPanelDimensions.cascadeOffset;
  const x = clamp(
    viewportWidth - padding - width - offset,
    padding,
    viewportWidth - padding - width,
  );
  const y = clamp(padding + offset, padding, viewportHeight - padding - height);

  return { x, y, width, height };
}
