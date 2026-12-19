import type { NodeDefinition, NodeInstance } from "@connection-environments/core/graph";
import type { GraphSession } from "@connection-environments/core/graph-session";
import type { AttemptResult } from "@connection-environments/shared/error";
import type { ColorSource } from "pixi.js";

export type RenderNodeParameters = {
  definition: NodeDefinition;
  instance: NodeInstance;
};

export type CanvasPoint = {
  x: number;
  y: number;
};

export type CanvasRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CanvasViewport = {
  x: number;
  y: number;
  zoom: number;
};

export type ConvertPointParameters = {
  viewport: CanvasViewport;
  point: CanvasPoint;
};

export type PanViewportParameters = {
  viewport: CanvasViewport;
  dx: number;
  dy: number;
};

export type ZoomViewportAtParameters = {
  viewport: CanvasViewport;
  nextZoom: number;
  anchor: CanvasPoint;
  minZoom?: number;
  maxZoom?: number;
};

export type FitViewportParameters = {
  target: CanvasRect;
  surfaceWidth: number;
  surfaceHeight: number;
  padding?: number;
  minZoom?: number;
  maxZoom?: number;
};

export type NodeBoundsEntry = {
  nodeId: string;
  bounds: CanvasRect;
};

export type CanvasCursorState = {
  isSpacePressed: boolean;
  isPanning: boolean;
};

export type CanvasThemePalette = {
  accentColor: ColorSource;
};

export type InitCanvasSceneParameters = {
  host: HTMLElement;
  graphSession: GraphSession;
  initialViewport: CanvasViewport;
  initialTheme?: CanvasThemePalette;
};

export type SyncCanvasGraphParameters = {
  graphSession: GraphSession;
  rebuildAll?: boolean;
};

export type CanvasScene = {
  init: (parameters: InitCanvasSceneParameters) => Promise<AttemptResult<void>>;
  syncGraph: (parameters: SyncCanvasGraphParameters) => AttemptResult<void>;
  syncSelection: (graphSession: GraphSession) => void;
  applyViewport: (viewport: CanvasViewport) => void;
  setNodePreviewPositions: (positions: ReadonlyMap<string, CanvasPoint>) => void;
  getNodeBoundsEntries: () => NodeBoundsEntry[];
  drawMarquee: (rect: CanvasRect | null) => void;
  setTheme: (palette: CanvasThemePalette) => void;
  destroy: () => void;
};

export type PanInteraction = {
  kind: "pan";
  pointerId: number;
  lastPoint: CanvasPoint;
};

export type MarqueeInteraction = {
  kind: "marquee";
  pointerId: number;
  startScreen: CanvasPoint;
  currentScreen: CanvasPoint;
  shiftKey: boolean;
  hasMovedPastThreshold: boolean;
};

export type NodeDragInteraction = {
  kind: "dragNodes";
  pointerId: number;
  startScreen: CanvasPoint;
  startWorld: CanvasPoint;
  initialPositions: Map<string, CanvasPoint>;
  hasMovedPastThreshold: boolean;
  replaceOnClickNodeId?: string;
};

export type CanvasInteractionState =
  | PanInteraction
  | NodeDragInteraction
  | MarqueeInteraction;

export type GetElementLocalPointParameters = {
  element: HTMLElement;
  event: { clientX: number; clientY: number };
};

export type ExceededDragThresholdParameters = {
  start: CanvasPoint;
  current: CanvasPoint;
};

export type NormalizeRectParameters = {
  start: CanvasPoint;
  end: CanvasPoint;
};

export type PointInRectParameters = {
  point: CanvasPoint;
  rect: CanvasRect;
};

export type RectsIntersectParameters = {
  left: CanvasRect;
  right: CanvasRect;
};

export type FindNodesInRectParameters = {
  nodes: readonly NodeBoundsEntry[];
  rect: CanvasRect;
};

export type FindTopmostNodeAtPointParameters = {
  nodes: readonly NodeBoundsEntry[];
  point: CanvasPoint;
};

export type StartMarqueeParameters = {
  pointerId: number;
  startScreen: CanvasPoint;
  shiftKey: boolean;
};

export type UpdateMarqueeParameters = {
  interaction: MarqueeInteraction;
  screenPoint: CanvasPoint;
  scene: CanvasScene;
};

export type FinishMarqueeParameters = {
  interaction: MarqueeInteraction;
  viewport: CanvasViewport;
  scene: CanvasScene;
  graphSession: GraphSession;
};

export type StartNodeDragParameters = {
  nodeId: string;
  pointerId: number;
  startScreen: CanvasPoint;
  startWorld: CanvasPoint;
  shiftKey: boolean;
  graphSession: GraphSession;
};

export type UpdateNodeDragParameters = {
  interaction: NodeDragInteraction;
  screenPoint: CanvasPoint;
  viewport: CanvasViewport;
  scene: CanvasScene;
};

export type FinishNodeDragParameters = {
  interaction: NodeDragInteraction;
  screenPoint: CanvasPoint;
  viewport: CanvasViewport;
  scene: CanvasScene;
  graphSession: GraphSession;
};

export type CancelNodeDragParameters = {
  interaction: NodeDragInteraction;
  scene: CanvasScene;
};

export type BindCanvasInteractionsParameters = {
  host: HTMLElement;
  graphSession: GraphSession;
  scene: CanvasScene;
  initialViewport: CanvasViewport;
  isReady: () => boolean;
  onCursorChange: (state: CanvasCursorState) => void;
};
