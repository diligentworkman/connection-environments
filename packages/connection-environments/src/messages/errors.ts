export const cli = {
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
