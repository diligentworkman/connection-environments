export type PackageManagerName = "npm" | "pnpm" | "yarn" | "bun";

export type OverwriteMode = "cancel" | "overwrite" | "ignore";

export type CreateCliOptions = {
  overwrite?: boolean;
  interactive?: boolean;
};

export type CreateProjectParameters = {
  projectDirectoryPath: string;
  packageName: string;
  overwriteMode: Exclude<OverwriteMode, "cancel">;
};

export type CreateProjectResult = {
  manifestPath: string;
  projectDirectoryPath: string;
  created: boolean;
  packageManager: PackageManagerName;
};

export type FormatAddExtensionCommandParameters = {
  packageManager: PackageManagerName;
  examplePackage: string;
};

export type WriteManifestParameters = {
  manifestPath: string;
  manifest: Record<string, unknown>;
};
