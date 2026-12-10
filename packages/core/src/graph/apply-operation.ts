import type { AttemptResult } from "@connection-environments/shared/error";
import { applyAddNodes } from "./apply-add-nodes.js";
import { applyMoveNodes } from "./apply-move-nodes.js";
import { applyRemoveNodes } from "./apply-remove-nodes.js";
import type {
  AppliedGraphOperation,
  ApplyOperationStateParameters,
} from "./types.js";

export function applyGraphOperation({
  definitions,
  nodes,
  operation,
}: ApplyOperationStateParameters): AttemptResult<AppliedGraphOperation> {
  switch (operation.kind) {
    case "addNodes":
      return applyAddNodes({ definitions, nodes, operation });
    case "moveNodes":
      return applyMoveNodes({ nodes, operation });
    case "removeNodes":
      return applyRemoveNodes({ nodes, operation });
  }
}
