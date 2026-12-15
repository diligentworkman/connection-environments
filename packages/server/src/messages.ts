export const infoMessages = {
  extensionDiscovered: ({
    packageName,
    packageVersion,
  }: {
    packageName: string;
    packageVersion: string;
  }) => `Discovered extension ${packageName}@${packageVersion}.`,
  started: (serverUrl: string) => `Server is running on ${serverUrl}`,
};
