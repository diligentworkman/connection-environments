import type { GraphSession } from "@connection-environments/core/graph-session";
import { graphCommandIds } from "./constants.js";
import { infoMessages } from "./messages.js";
import type { CommandDefinition } from "./types.js";

export function createGraphCommands(
  graphSession: GraphSession,
): readonly CommandDefinition[] {
  return [
    {
      id: graphCommandIds.undo,
      label: infoMessages.undoLabel,
      isEnabled: () => graphSession.canUndo(),
      run: () => graphSession.undo().success,
    },
    {
      id: graphCommandIds.redo,
      label: infoMessages.redoLabel,
      isEnabled: () => graphSession.canRedo(),
      run: () => graphSession.redo().success,
    },
    {
      id: graphCommandIds.deleteSelected,
      label: infoMessages.deleteSelectedLabel,
      isEnabled: () => graphSession.getSelectedNodeIds().length > 0,
      run: () => {
        const nodeIds = graphSession.getSelectedNodeIds();
        if (nodeIds.length === 0) {
          return false;
        }

        return graphSession.apply({ kind: "removeNodes", nodeIds }).success;
      },
    },
    {
      id: graphCommandIds.selectAll,
      label: infoMessages.selectAllLabel,
      isEnabled: () => graphSession.listNodes().length > 0,
      run: () => {
        graphSession.selectAll();

        return true;
      },
    },
    {
      id: graphCommandIds.clearSelection,
      label: infoMessages.clearSelectionLabel,
      isEnabled: () => graphSession.getSelectedNodeIds().length > 0,
      run: () => {
        graphSession.clearSelection();

        return true;
      },
    },
  ];
}
