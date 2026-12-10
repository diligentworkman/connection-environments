export type StartOptions = {
  dev: boolean;
  port?: string;
};

export type PackageManagerCommand = {
  command: string;
  args: string[];
};

export type AddExtensionParameters = {
  packageSpecifier: string;
  projectDirectoryPath: string;
};

export type RunInstallParameters = {
  command: string;
  args: string[];
  cwd: string;
};

export type InitProjectResult = {
  manifestPath: string;
  created: boolean;
};

export type AddExtensionResult = {
  packageName: string;
  alreadyEnabled: boolean;
};
