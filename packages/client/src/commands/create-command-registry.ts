import type { CommandDefinition, CommandRegistry } from "./types.js";

export function createCommandRegistry(
  commands: readonly CommandDefinition[],
): CommandRegistry {
  const commandMap = new Map<string, CommandDefinition>();
  for (const command of commands) {
    commandMap.set(command.id, command);
  }

  return {
    get(commandId) {
      return commandMap.get(commandId);
    },
    list() {
      return [...commandMap.values()];
    },
    run(commandId) {
      const command = commandMap.get(commandId);
      if (!command || !command.isEnabled()) {
        return false;
      }

      return command.run();
    },
  };
}
