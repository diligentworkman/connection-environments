export const name = "connection-environments";

export const commands = {
  start: "start",
  add: "add",
} as const;

export const commandArguments = {
  addPackage: "<package>",
} as const;

export const options = {
  dev: "--dev",
  port: "-p, --port <port>",
} as const;

export const packageManifest = {
  fileName: "package.json",
  encoding: "utf8",
} as const;

export const portRange = {
  min: 0,
  max: 65535,
} as const;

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

export const shutdownSignals = ["SIGINT", "SIGTERM"] as const;
