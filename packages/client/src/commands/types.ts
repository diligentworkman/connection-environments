import type { graphCommandIds } from "./constants.js";

export type GraphCommandId =
  (typeof graphCommandIds)[keyof typeof graphCommandIds];

export type CommandDefinition = {
  id: string;
  label: string;
  isEnabled: () => boolean;
  run: () => boolean;
};

export type CommandRegistry = {
  get: (commandId: string) => CommandDefinition | undefined;
  list: () => readonly CommandDefinition[];
  run: (commandId: string) => boolean;
};
