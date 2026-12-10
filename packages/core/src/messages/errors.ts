export const graph = {
  emptyDefinitionId: "Node definition id must be a non-empty string",
  duplicateDefinitionId: (definitionId: string) =>
    `Node definition "${definitionId}" is already registered`,
  unknownDefinitionId: (definitionId: string) =>
    `Node definition "${definitionId}" is not registered`,
  emptyNodeId: "Node id must be a non-empty string",
  duplicateNodeId: (nodeId: string) => `Node "${nodeId}" already exists`,
  duplicateNodeIdInBatch: (nodeId: string) =>
    `Duplicate node id "${nodeId}" in operation batch`,
  unknownNodeId: (nodeId: string) => `Node "${nodeId}" does not exist`,
  invalidNodePosition: (nodeId: string) =>
    `Node "${nodeId}" has a non-finite position`,
};
