export const errorMessages = {
  emptyDefinitionId: "Node definition id must be a non-empty string",
  untrimmedDefinitionId:
    "Node definition id must not have leading or trailing whitespace",
  emptyExtensionId: "Node definition extensionId must be a non-empty string",
  untrimmedExtensionId:
    "Node definition extensionId must not have leading or trailing whitespace",
  duplicateDefinitionId: (definitionId: string) =>
    `Node definition "${definitionId}" is already registered`,
  unknownDefinitionId: (definitionId: string) =>
    `Node definition "${definitionId}" is not registered`,
  emptyNodeId: "Node id must be a non-empty string",
  untrimmedNodeId: "Node id must not have leading or trailing whitespace",
  duplicateNodeId: (nodeId: string) => `Node "${nodeId}" already exists`,
  duplicateNodeIdInBatch: (nodeId: string) =>
    `Duplicate node id "${nodeId}" in operation batch`,
  unknownNodeId: (nodeId: string) => `Node "${nodeId}" does not exist`,
  invalidNodePosition: (nodeId: string) =>
    `Node "${nodeId}" has a non-finite position`,
};
