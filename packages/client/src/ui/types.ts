export type PanelBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PanelHandle =
  | "move"
  | "n"
  | "e"
  | "s"
  | "w"
  | "ne"
  | "nw"
  | "se"
  | "sw";

export type PanelBounds = {
  width: number;
  height: number;
  padding: number;
};

export type ComputePanelBoxParameters = {
  startBox: PanelBox;
  handle: PanelHandle;
  dx: number;
  dy: number;
  bounds: PanelBounds;
  minWidth: number;
  minHeight: number;
};

export type ClampPanelBoxParameters = {
  box: PanelBox;
  bounds: PanelBounds;
  minWidth: number;
  minHeight: number;
};

export type CreateDefaultPanelBoxParameters = {
  index: number;
  viewportWidth: number;
  viewportHeight: number;
  padding?: number;
};
