export const name = "create-connection-environment";

export const runtimeCli = {
  name: "connection-environments",
  versionRange: "^0.1.0",
} as const;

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

export const projectDefaults = {
  targetDir: "connection-environment",
  version: "0.0.1",
  exampleExtensionPackage: "@connection-environments/circuit-analysis",
} as const;

export const packageManifest = {
  fileName: "package.json",
  encoding: "utf8",
} as const;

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
