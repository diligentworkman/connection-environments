export type ResolvedExtension = {
  packageName: string;
  packageVersion: string;
  packageDirectoryPath: string;
  entryFilePath: string;
  assetDirectoryPath: string;
};

export type ExtensionOperationDependencies = {
  resolvePackageManifestPath(parameters: {
    packageName: string;
    projectDirectoryPath: string;
  }): Promise<string>;
  readTextFile(path: string): Promise<string>;
  realPath(path: string): Promise<string>;
  isFile(path: string): Promise<boolean>;
};

export type ResolveExtensionParameters = {
  input: {
    packageName: string;
    projectDirectoryPath: string;
  };
  dependencies: ExtensionOperationDependencies;
};

export type ExtensionDiscoveryReport = {
  extensions: ResolvedExtension[];
  failures: Array<{
    packageName: string;
    error: Error;
  }>;
};

export type DiscoverExtensionsParameters = {
  input: {
    projectDirectoryPath: string;
  };
  dependencies: ExtensionOperationDependencies;
};

export type ReadEnabledExtensionsParameters = {
  input: {
    projectDirectoryPath: string;
  };
  dependencies: Pick<ExtensionOperationDependencies, "readTextFile">;
};
