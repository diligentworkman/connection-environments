export const extensions = {
  extensionDiscovered: ({
    packageName,
    packageVersion,
  }: {
    packageName: string;
    packageVersion: string;
  }) => `Discovered extension ${packageName}@${packageVersion}.`,
};
