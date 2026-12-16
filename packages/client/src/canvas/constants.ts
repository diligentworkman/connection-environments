export const viewportDefaults = {
  minZoom: 0.1,
  maxZoom: 4,
  fitPadding: 32,
} as const;

export const canvasInteraction = {
  wheelZoomSensitivity: 0.0025,
  dragThreshold: 4,
} as const;

export const selectionOutline = {
  color: 0x60a5fa,
  width: 2,
  padding: 2,
  group: {
    width: 1,
    padding: 3,
    dashLength: 2,
    gapLength: 3,
  },
} as const;

export const textResolution = {
  step: 0.5,
  max: 8,
} as const;

export const marqueeStyle = {
  fillColor: 0x60a5fa,
  fillAlpha: 0.12,
  strokeColor: 0x60a5fa,
  strokeWidth: 1,
} as const;
