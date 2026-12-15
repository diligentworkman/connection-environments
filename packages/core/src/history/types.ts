export type UndoHistoryOptions = {
  limit?: number;
};

export type UndoHistory<Entry> = {
  push: (entry: Entry) => void;
  peekUndo: () => Entry | undefined;
  undo: () => Entry | undefined;
  peekRedo: () => Entry | undefined;
  redo: () => Entry | undefined;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clear: () => void;
};
