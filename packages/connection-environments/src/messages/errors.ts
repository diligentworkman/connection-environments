export const cli = {
  invalidPort: (value: string) =>
    `Invalid port "${value}". Expected an integer between 0 and 65535.`,
  missingPackageManifest: (manifestPath: string) =>
    `No package.json found at ${manifestPath}. Run "connection-environments init" first.`,
  invalidPackageManifest: (manifestPath: string) =>
    `Could not parse package.json at ${manifestPath}.`,
  packageInstallFailed: (packageSpecifier: string) =>
    `Failed to install extension "${packageSpecifier}".`,
  invalidExtensionSpecifier: (packageSpecifier: string) =>
    `Invalid extension package specifier "${packageSpecifier}".`,
};
