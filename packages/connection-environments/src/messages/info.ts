export const cli = {
  description: "Manage Connection Environments",
  startDescription: "Start the Hono server",
  devOptionDescription: "Enable development browser reload",
  portOptionDescription: "Port number for the Hono server",
  addDescription: "Install and enable a Connection Environments extension",
  addPackageArgumentDescription: "Extension package name or npm specifier",
  extensionAdded: (packageName: string) =>
    `Installed and enabled extension "${packageName}".`,
  extensionAlreadyEnabled: (packageName: string) =>
    `Extension "${packageName}" is already enabled.`,
};
