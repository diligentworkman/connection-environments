import type { MoveNodesOperation } from "@connection-environments/core/graph";
import type {
  CancelNodeDragParameters,
  CanvasPoint,
  FinishNodeDragParameters,
  NodeDragInteraction,
  StartNodeDragParameters,
  UpdateNodeDragParameters,
} from "./types.js";
import { exceededDragThreshold } from "./utils.js";
import { screenToWorld } from "./viewport.js";

export function startNodeDrag({
  nodeId,
  pointerId,
  startScreen,
  startWorld,
  shiftKey,
  graphSession,
}: StartNodeDragParameters): NodeDragInteraction | null {
  const wasSelected = graphSession.getSelectedNodeIds().includes(nodeId);
  if (shiftKey) {
    graphSession.selectNodes({ nodeIds: [nodeId], mode: "toggle" });
  } else if (!wasSelected) {
    graphSession.selectNodes({ nodeIds: [nodeId], mode: "replace" });
  }
  const selectedIds = graphSession.getSelectedNodeIds();
  if (!selectedIds.includes(nodeId)) {
    return null;
  }
  const initialPositions = new Map<string, CanvasPoint>();
  for (const selectedId of selectedIds) {
    const node = graphSession.getNode(selectedId);
    if (node) {
      initialPositions.set(selectedId, { ...node.position });
    }
  }

  return {
    kind: "dragNodes",
    pointerId,
    startScreen,
    startWorld,
    initialPositions,
    hasMovedPastThreshold: false,
    replaceOnClickNodeId: !shiftKey && wasSelected ? nodeId : undefined,
  };
}

export function updateNodeDrag({
  interaction,
  screenPoint,
  viewport,
  scene,
}: UpdateNodeDragParameters): void {
  if (!interaction.hasMovedPastThreshold) {
    if (
      !exceededDragThreshold({
        start: interaction.startScreen,
        current: screenPoint,
      })
    ) {
      return;
    }
    interaction.hasMovedPastThreshold = true;
  }
  const worldPoint = screenToWorld({ viewport, point: screenPoint });
  const dx = worldPoint.x - interaction.startWorld.x;
  const dy = worldPoint.y - interaction.startWorld.y;
  const nextPositions = new Map<string, CanvasPoint>();
  for (const [nodeId, initialPosition] of interaction.initialPositions) {
    nextPositions.set(nodeId, {
      x: initialPosition.x + dx,
      y: initialPosition.y + dy,
    });
  }
  scene.setNodePreviewPositions(nextPositions);
}

export function finishNodeDrag({
  interaction,
  screenPoint,
  viewport,
  scene,
  graphSession,
}: FinishNodeDragParameters): void {
  if (!interaction.hasMovedPastThreshold) {
    if (interaction.replaceOnClickNodeId) {
      graphSession.selectNodes({
        nodeIds: [interaction.replaceOnClickNodeId],
        mode: "replace",
      });
    }

    return;
  }
  const worldPoint = screenToWorld({ viewport, point: screenPoint });
  const dx = worldPoint.x - interaction.startWorld.x;
  const dy = worldPoint.y - interaction.startWorld.y;
  if (dx === 0 && dy === 0) {
    return;
  }
  const updates: MoveNodesOperation["updates"] = [
    ...interaction.initialPositions.entries(),
  ].map(([nodeId, initialPosition]) => ({
    nodeId,
    position: {
      x: initialPosition.x + dx,
      y: initialPosition.y + dy,
    },
  }));
  const moveAttemptResult = graphSession.apply({
    kind: "moveNodes",
    updates,
  });
  if (!moveAttemptResult.success) {
    scene.setNodePreviewPositions(interaction.initialPositions);
  }
}

export function cancelNodeDrag({
  interaction,
  scene,
}: CancelNodeDragParameters): void {
  scene.setNodePreviewPositions(interaction.initialPositions);
}
