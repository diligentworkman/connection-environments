export const errorMessages = {
  invalidRequest: "Invalid extension RPC request payload",
  definitionOwnedByAnotherExtension: (definitionId: string) =>
    `Definition "${definitionId}" belongs to another extension`,
  unknownDefinition: (definitionId: string) =>
    `Unknown node definition "${definitionId}"`,
};
