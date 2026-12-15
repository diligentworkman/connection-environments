import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import {
  type AppliedGraphOperation,
  createGraph,
  type GraphOperation,
} from "#src/graph/index";
import { createUndoHistory } from "#src/history/index";
import { errorMessages } from "./messages.js";
import type {
  GraphOperationOrigin,
  GraphSession,
  GraphSessionEvent,
  GraphSessionListener,
  GraphSessionOptions,
} from "./types.js";
import {
  cloneAppliedGraphOperation,
  isEmptyGraphOperation,
  setsEqual,
} from "./utils.js";

export function createGraphSession(
  options?: GraphSessionOptions,
): GraphSession {
  const graph = createGraph();
  const history = createUndoHistory<AppliedGraphOperation>({
    limit: options?.historyLimit,
  });
  const selection = new Set<string>();
  const listeners = new Set<GraphSessionListener>();

  function emit(event: GraphSessionEvent): void {
    for (const listener of [...listeners]) {
      if (listeners.has(listener)) {
        listener(event);
      }
    }
  }

  function pruneRemovedFromSelection(operation: GraphOperation): boolean {
    if (operation.kind !== "removeNodes") {
      return false;
    }
    let changed = false;
    for (const nodeId of operation.nodeIds) {
      if (selection.delete(nodeId)) {
        changed = true;
      }
    }

    return changed;
  }

  function finalizeAppliedOperation({
    origin,
    applied,
  }: {
    origin: GraphOperationOrigin;
    applied: AppliedGraphOperation;
  }): void {
    const selectionChanged = pruneRemovedFromSelection(applied.operation);
    emit({
      kind: "operationApplied",
      origin,
      applied: cloneAppliedGraphOperation(applied),
    });
    if (selectionChanged) {
      emit({ kind: "selectionChanged", selectedNodeIds: [...selection] });
    }
  }

  function stepHistory(
    direction: "undo" | "redo",
  ): AttemptResult<AppliedGraphOperation> {
    const entry =
      direction === "undo" ? history.peekUndo() : history.peekRedo();
    if (!entry) {
      return attempt.error({
        message:
          direction === "undo"
            ? errorMessages.nothingToUndo
            : errorMessages.nothingToRedo,
        cause: undefined,
      });
    }

    const targetOperation =
      direction === "undo" ? entry.inverse : entry.operation;
    const applyAttemptResult = graph.apply(targetOperation);
    if (!applyAttemptResult.success) {
      return applyAttemptResult;
    }
    if (direction === "undo") {
      history.undo();
    } else {
      history.redo();
    }
    finalizeAppliedOperation({
      origin: direction,
      applied: applyAttemptResult.value,
    });

    return applyAttemptResult;
  }

  function applySelection(nextSelection: ReadonlySet<string>): void {
    if (setsEqual({ left: selection, right: nextSelection })) {
      return;
    }
    selection.clear();
    for (const nodeId of nextSelection) {
      selection.add(nodeId);
    }
    emit({ kind: "selectionChanged", selectedNodeIds: [...selection] });
  }

  return {
    registerDefinition(definition) {
      const registerAttemptResult = graph.registerDefinition(definition);
      if (registerAttemptResult.success) {
        emit({ kind: "definitionsChanged" });
      }

      return registerAttemptResult;
    },

    unregisterDefinition(definitionId) {
      const unregisterAttemptResult = graph.unregisterDefinition(definitionId);
      if (unregisterAttemptResult.success) {
        emit({ kind: "definitionsChanged" });
      }

      return unregisterAttemptResult;
    },

    getDefinition(definitionId) {
      return graph.getDefinition(definitionId);
    },

    listDefinitions() {
      return graph.listDefinitions();
    },

    getNode(nodeId) {
      return graph.getNode(nodeId);
    },

    listNodes() {
      return graph.listNodes();
    },

    hasNode(nodeId) {
      return graph.hasNode(nodeId);
    },

    apply(operation) {
      const applyAttemptResult = graph.apply(operation);
      if (!applyAttemptResult.success) {
        return applyAttemptResult;
      }
      if (isEmptyGraphOperation(applyAttemptResult.value.operation)) {
        return applyAttemptResult;
      }
      history.push(cloneAppliedGraphOperation(applyAttemptResult.value));
      finalizeAppliedOperation({
        origin: "local",
        applied: applyAttemptResult.value,
      });

      return applyAttemptResult;
    },

    undo() {
      return stepHistory("undo");
    },

    redo() {
      return stepHistory("redo");
    },

    canUndo() {
      return history.canUndo();
    },

    canRedo() {
      return history.canRedo();
    },

    getSelectedNodeIds() {
      return [...selection];
    },

    selectNodes({ nodeIds, mode }) {
      const nextSelection =
        mode === "replace" ? new Set<string>() : new Set(selection);
      const uniqueNodeIds = new Set(nodeIds);
      for (const nodeId of uniqueNodeIds) {
        if (!graph.hasNode(nodeId)) {
          continue;
        }
        if (mode === "toggle") {
          if (nextSelection.has(nodeId)) {
            nextSelection.delete(nodeId);
          } else {
            nextSelection.add(nodeId);
          }
        } else {
          nextSelection.add(nodeId);
        }
      }
      applySelection(nextSelection);
    },

    selectAll() {
      const nextSelection = new Set(graph.listNodes().map((node) => node.id));
      applySelection(nextSelection);
    },

    clearSelection() {
      if (selection.size === 0) {
        return;
      }
      selection.clear();
      emit({ kind: "selectionChanged", selectedNodeIds: [] });
    },

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}
