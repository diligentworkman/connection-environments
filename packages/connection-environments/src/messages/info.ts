export const cli = {
  description: "Manage Connection Environments",
  startDescription: "Start the Hono server",
  devOptionDescription: "Enable development browser reload",
  portOptionDescription: "Port number for the Hono server",
  initDescription: "Initialize a Connection Environments project",
  initDirectoryArgumentDescription: "Directory to initialize",
  addDescription: "Install and enable a Connection Environments extension",
  addPackageArgumentDescription: "Extension package name or npm specifier",
  projectInitialized: ({
    manifestPath,
    created,
  }: {
    manifestPath: string;
    created: boolean;
  }) =>
    created
      ? `Initialized Connection Environments project at ${manifestPath}.`
      : `Updated Connection Environments configuration in ${manifestPath}.`,
  extensionAdded: (packageName: string) =>
    `Installed and enabled extension "${packageName}".`,
  extensionAlreadyEnabled: (packageName: string) =>
    `Extension "${packageName}" is already enabled.`,
};
