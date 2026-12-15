import type { AttemptResult } from "@connection-environments/shared/error";
import type {
  AppliedGraphOperation,
  GraphOperation,
  NodeDefinition,
  NodeInstance,
} from "#src/graph/index";

export type GraphOperationOrigin = "local" | "undo" | "redo";

export type SelectionMode = "replace" | "add" | "toggle";

export type SelectNodesParameters = {
  nodeIds: readonly string[];
  mode: SelectionMode;
};

export type GraphSessionOptions = {
  historyLimit?: number;
};

export type GraphSessionEvent =
  | {
      kind: "operationApplied";
      origin: GraphOperationOrigin;
      applied: AppliedGraphOperation;
    }
  | {
      kind: "definitionsChanged";
    }
  | {
      kind: "selectionChanged";
      selectedNodeIds: readonly string[];
    };

export type GraphSessionListener = (event: GraphSessionEvent) => void;

export type GraphSession = {
  registerDefinition: (
    definition: NodeDefinition,
  ) => AttemptResult<NodeDefinition>;
  unregisterDefinition: (
    definitionId: string,
  ) => AttemptResult<NodeDefinition>;
  getDefinition: (definitionId: string) => NodeDefinition | undefined;
  listDefinitions: () => readonly NodeDefinition[];
  getNode: (nodeId: string) => NodeInstance | undefined;
  listNodes: () => readonly NodeInstance[];
  hasNode: (nodeId: string) => boolean;
  apply: (operation: GraphOperation) => AttemptResult<AppliedGraphOperation>;
  undo: () => AttemptResult<AppliedGraphOperation>;
  redo: () => AttemptResult<AppliedGraphOperation>;
  canUndo: () => boolean;
  canRedo: () => boolean;
  getSelectedNodeIds: () => readonly string[];
  selectNodes: (parameters: SelectNodesParameters) => void;
  selectAll: () => void;
  clearSelection: () => void;
  subscribe: (listener: GraphSessionListener) => () => void;
};
