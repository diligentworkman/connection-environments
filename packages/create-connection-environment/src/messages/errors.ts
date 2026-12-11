export const cli = {
  invalidPackageManifest: (manifestPath: string) =>
    `Could not parse package.json at ${manifestPath}.`,
  directoryCheckFailed: (directoryPath: string) =>
    `Could not inspect target directory at ${directoryPath}.`,
  directoryEmptyFailed: (directoryPath: string) =>
    `Could not clean target directory at ${directoryPath}.`,
};
