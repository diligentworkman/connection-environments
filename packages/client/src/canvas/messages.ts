export const errorMessages = {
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
