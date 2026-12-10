export const client = {
  workspaceLabel: "Graph workspace",
  workspaceControlsLabel: "Workspace controls",
  themeButtonText: (value: string) => `Theme: ${value}`,
  switchColorThemeLabel: "Switch color theme",
  newWindowButtonText: "New Window",
  newWindowLabel: "New floating window",
};

export const extensions = {
  defaultWindowTitle: "Extensions",
  errorsRegionLabel: "Extension errors",
  tabsListLabel: "Extension tabs",
  newTabLabel: "New Tab",
  closeTabLabel: (tabLabel: string) => `Close ${tabLabel} tab`,
  closeWindowLabel: "Close window",
  chooseExtensionHeading: "Choose an extension",
  noExtensionsAvailable: "No extensions available.",
};
