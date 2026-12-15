export const errorMessages = {
  invalidPort: (value: string) =>
    `Invalid port "${value}". Expected an integer between 0 and 65535.`,
  missingPackageManifest: (manifestPath: string) =>
    `No package.json found at ${manifestPath}. Run "npm create connection-environment" first.`,
  invalidPackageManifest: (manifestPath: string) =>
    `Could not parse package.json at ${manifestPath}.`,
  packageInstallFailed: (packages: readonly string[]) =>
    `Failed to install package(s): ${packages.join(", ")}.`,
  invalidExtensionSpecifier: (packageSpecifier: string) =>
    `Invalid extension package specifier "${packageSpecifier}".`,
};

export const infoMessages = {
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
