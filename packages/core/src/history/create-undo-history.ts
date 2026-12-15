import { defaultUndoHistoryLimit } from "./constants.js";
import type { UndoHistory, UndoHistoryOptions } from "./types.js";

function resolveHistoryLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) {
    return defaultUndoHistoryLimit;
  }

  return Math.max(1, Math.floor(limit));
}

export function createUndoHistory<Entry>(
  options?: UndoHistoryOptions,
): UndoHistory<Entry> {
  const maxEntries = resolveHistoryLimit(options?.limit);
  const past: Entry[] = [];
  const future: Entry[] = [];

  return {
    push(entry) {
      past.push(entry);
      future.length = 0;
      if (past.length > maxEntries) {
        past.shift();
      }
    },
    peekUndo() {
      return past.at(-1);
    },
    undo() {
      if (past.length === 0) {
        return undefined;
      }
      const entry = past.pop() as Entry;
      future.push(entry);

      return entry;
    },
    peekRedo() {
      return future.at(-1);
    },
    redo() {
      if (future.length === 0) {
        return undefined;
      }
      const entry = future.pop() as Entry;
      past.push(entry);

      return entry;
    },
    canUndo() {
      return past.length > 0;
    },
    canRedo() {
      return future.length > 0;
    },
    clear() {
      past.length = 0;
      future.length = 0;
    },
  };
}
