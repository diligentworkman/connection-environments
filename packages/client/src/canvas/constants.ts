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

export const canvasThemeDefaults = {
  light: {
    accentColor: "#2563eb",
  },
  dark: {
    accentColor: "#91b9ff",
  },
} as const;

export const marqueeStyle = {
  fillAlpha: 0.12,
  strokeWidth: 1,
} as const;
