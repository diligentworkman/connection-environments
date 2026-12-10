export const name = "connection-environments";

export const commands = {
  start: "start",
  init: "init",
  add: "add",
} as const;

export const commandArguments = {
  initDirectory: "[directory]",
  addPackage: "<package>",
} as const;

export const options = {
  dev: "--dev",
  port: "-p, --port <port>",
} as const;

export const manifestFileName = "package.json";
export const manifestEncoding = "utf8";
export const defaultProjectName = "connection-environment";
export const defaultProjectVersion = "0.0.1";
export const minPort = 0;
export const maxPort = 65535;

export const lockfilePackageManagers = [
  { lockfile: "pnpm-lock.yaml", command: "pnpm", args: ["add"] },
  { lockfile: "yarn.lock", command: "yarn", args: ["add"] },
  { lockfile: "bun.lock", command: "bun", args: ["add"] },
  { lockfile: "bun.lockb", command: "bun", args: ["add"] },
] as const;

export const defaultPackageManager = {
  command: "npm",
  args: ["install"],
} as const;

export const shutdownSignals = ["SIGINT", "SIGTERM"] as const;
