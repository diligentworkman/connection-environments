export const errorMessages = {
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

export const infoMessages = {
  defaultWindowTitle: "Extensions",
  errorsRegionLabel: "Extension errors",
  tabsListLabel: "Extension tabs",
  newTabLabel: "New Tab",
  closeTabLabel: (tabLabel: string) => `Close ${tabLabel} tab`,
  closeWindowLabel: "Close window",
  chooseExtensionHeading: "Choose an extension",
  noExtensionsAvailable: "No extensions available.",
};
