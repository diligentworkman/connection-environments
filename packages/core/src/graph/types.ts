import type { AttemptResult } from "@connection-environments/shared/error";
import type { NodeDefinition, NodeInstance, Point } from "#src/types";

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
