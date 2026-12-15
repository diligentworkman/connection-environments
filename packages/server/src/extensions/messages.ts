export const errorMessages = {
  couldNotReadManifest: (path: string) => `Could not read ${path}.`,
  invalidManifestJson: (path: string) => `Invalid JSON in ${path}.`,
  invalidEnvironmentConfiguration: (path: string) =>
    `Invalid environment configuration in ${path}.`,
  emptyExtensionName: "Extension names must not be empty.",
  noEnabledExtensions: "Environment must enable at least one extension.",
  duplicateExtensions: "Extensions must not be enabled more than once.",
  couldNotResolveExtension: ({
    packageName,
    projectDirectoryPath,
  }: {
    packageName: string;
    projectDirectoryPath: string;
  }) =>
    `Could not resolve extension "${packageName}" from ${projectDirectoryPath}.`,
  extensionManifestOutsidePackage:
    "Extension manifest must stay inside its package.",
  extensionEntryOutsidePackage: "Extension entry must stay inside its package.",
  extensionEntryNotFile: "Extension entry must be a regular file.",
  extensionEntryNotRelative:
    "Extension entry must start with ./ and be relative to its package.",
};
