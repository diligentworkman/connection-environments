export const extensions = {
  registryHttpFailure: (status: number) =>
    `Extension registry returned HTTP ${status}.`,
  registryLoadFailure: "Could not load the extension registry.",
  invalidRegistryResponse: "Invalid extension registry response.",
  invalidExtensionDescriptor: (entryIndex: number) =>
    `Invalid extension descriptor at index ${entryIndex}.`,
  duplicateRuntimeId: (runtimeId: string) =>
    `Duplicate extension runtime ID: ${runtimeId}.`,
  invalidEntryUrl: (packageName: string) =>
    `Invalid entry URL for extension ${packageName}.`,
};

export const canvas = {
  initializationFailure: "Could not initialize graph canvas.",
  unsupportedGraphicsCommand: (command: unknown) =>
    `Unsupported graphics command: ${String(command)}`,
  unsupportedVisualElement: (element: unknown) =>
    `Unsupported visual element: ${String(element)}`,
  svgAssetResolutionRequired:
    "SVG rendering requires extension-scoped asset resolution.",
  mismatchedNodeDefinition: (nodeId: string) =>
    `Node "${nodeId}" references a different definition.`,
};
