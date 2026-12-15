import type { AttemptResult } from "@connection-environments/shared/error";

export type Point = {
  x: number;
  y: number;
};

export type NodeDefinition = {
  id: string;
  extensionId: string;
  label: string;
  visual: NodeVisual;
};

export type NodeInstance = {
  id: string;
  definitionId: string;
  position: Point;
};

export type NodeVisual = {
  elements: VisualElement[];
};

export type VisualElement =
  | {
      kind: "graphics";
      commands: GraphicsCommand[];
    }
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      style: TextStyle;
    }
  | {
      kind: "svg";
      assetId: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      kind: "group";
      x: number;
      y: number;
      rotation: number;
      children: VisualElement[];
    };

export type TextStyle = {
  fontFamily: string;
  fontSize: number;
  fill: number;
};

/** Drawing colors are RGB integers; alpha ranges from 0 to 1. */
export type GraphicsCommand =
  | { kind: "moveTo"; x: number; y: number }
  | { kind: "lineTo"; x: number; y: number }
  | { kind: "closePath" }
  | { kind: "rect"; x: number; y: number; width: number; height: number }
  | { kind: "circle"; x: number; y: number; radius: number }
  | { kind: "fill"; color: number; alpha: number }
  | { kind: "stroke"; color: number; alpha: number; width: number };

export type NodePositionUpdate = {
  nodeId: string;
  position: Point;
};

export type AddNodesOperation = {
  kind: "addNodes";
  nodes: readonly NodeInstance[];
};

export type MoveNodesOperation = {
  kind: "moveNodes";
  updates: readonly NodePositionUpdate[];
};

export type RemoveNodesOperation = {
  kind: "removeNodes";
  nodeIds: readonly string[];
};

export type GraphOperation =
  | AddNodesOperation
  | MoveNodesOperation
  | RemoveNodesOperation;

export type AppliedGraphOperation = {
  operation: GraphOperation;
  inverse: GraphOperation;
};

export type ApplyAddNodesParameters = {
  definitions: ReadonlyMap<string, NodeDefinition>;
  nodes: Map<string, NodeInstance>;
  operation: AddNodesOperation;
};

export type ApplyMoveNodesParameters = {
  nodes: Map<string, NodeInstance>;
  operation: MoveNodesOperation;
};

export type ApplyRemoveNodesParameters = {
  nodes: Map<string, NodeInstance>;
  operation: RemoveNodesOperation;
};

export type ApplyOperationStateParameters = {
  definitions: ReadonlyMap<string, NodeDefinition>;
  nodes: Map<string, NodeInstance>;
  operation: GraphOperation;
};

export type Graph = {
  registerDefinition: (
    definition: NodeDefinition,
  ) => AttemptResult<NodeDefinition>;
  unregisterDefinition: (
    definitionId: string,
  ) => AttemptResult<NodeDefinition>;
  getDefinition: (definitionId: string) => NodeDefinition | undefined;
  listDefinitions: () => readonly NodeDefinition[];
  apply: (operation: GraphOperation) => AttemptResult<AppliedGraphOperation>;
  getNode: (nodeId: string) => NodeInstance | undefined;
  listNodes: () => readonly NodeInstance[];
  hasNode: (nodeId: string) => boolean;
};
