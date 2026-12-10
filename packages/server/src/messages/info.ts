export const extensions = {
  extensionDiscovered: ({
    packageName,
    packageVersion,
  }: {
    packageName: string;
    packageVersion: string;
  }) => `Discovered extension ${packageName}@${packageVersion}.`,
};

export const server = {
  started: (serverUrl: string) => `Server is running on ${serverUrl}`,
};
