import type { AppliedGraphOperation, GraphOperation } from "#src/graph/index";

export function isEmptyGraphOperation(operation: GraphOperation): boolean {
  switch (operation.kind) {
    case "addNodes":
      return operation.nodes.length === 0;
    case "moveNodes":
      return operation.updates.length === 0;
    case "removeNodes":
      return operation.nodeIds.length === 0;
  }
}

export function setsEqual({
  left,
  right,
}: {
  left: ReadonlySet<string>;
  right: ReadonlySet<string>;
}): boolean {
  if (left.size !== right.size) {
    return false;
  }
  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }

  return true;
}

export function cloneAppliedGraphOperation(
  applied: AppliedGraphOperation,
): AppliedGraphOperation {
  return structuredClone(applied);
}
