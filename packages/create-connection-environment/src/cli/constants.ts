export const name = "create-connection-environment";
export const runtimeCliName = "connection-environments";
export const runtimeCliVersionRange = "^0.1.0";

export const runtimeCommands = {
  start: "start",
  add: "add",
} as const;

export const projectScripts = {
  start: "start",
  addExtension: "add-extension",
} as const;

export const commandArguments = {
  directory: "[directory]",
} as const;

export const options = {
  overwrite: "--overwrite",
  interactive: "--interactive",
  noInteractive: "--no-interactive",
} as const;

export const defaultTargetDir = "connection-environment";
export const defaultProjectVersion = "0.0.1";
export const exampleExtensionPackage =
  "@connection-environments/circuit-analysis";
export const manifestFileName = "package.json";
export const manifestEncoding = "utf8";
export const gitDirectoryName = ".git";

export const lockfilePackageManagers = [
  { lockfile: "pnpm-lock.yaml", packageManager: "pnpm" },
  { lockfile: "yarn.lock", packageManager: "yarn" },
  { lockfile: "bun.lock", packageManager: "bun" },
  { lockfile: "bun.lockb", packageManager: "bun" },
  { lockfile: "package-lock.json", packageManager: "npm" },
] as const;

export const userAgentPackageManagers = [
  { prefix: "pnpm/", packageManager: "pnpm" },
  { prefix: "yarn/", packageManager: "yarn" },
  { prefix: "bun/", packageManager: "bun" },
  { prefix: "npm/", packageManager: "npm" },
] as const;

export const defaultPackageManager = "npm" as const;
