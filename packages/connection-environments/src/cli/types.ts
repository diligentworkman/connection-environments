export type PackageManagerName = "npm" | "pnpm" | "yarn" | "bun";

export type StartOptions = {
  dev: boolean;
  port?: string;
};

export type AddExtensionParameters = {
  packageSpecifier: string;
  projectDirectoryPath: string;
};

export type InstallPackagesParameters = {
  packageManager: PackageManagerName;
  packages: readonly string[];
  cwd: string;
};

export type AddExtensionResult = {
  packageName: string;
  alreadyEnabled: boolean;
};
