import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { attempt } from "@connection-environments/shared/error";
import {
  defaultPackageManager,
  lockfilePackageManagers,
  projectScripts,
  userAgentPackageManagers,
} from "./constants.js";
import type {
  FormatAddExtensionCommandParameters,
  PackageManagerName,
} from "./types.js";

export async function detectPackageManager(
  projectDirectoryPath: string,
): Promise<PackageManagerName> {
  for (const candidate of lockfilePackageManagers) {
    const lockfileAttemptResult = await attempt(() =>
      access(resolve(projectDirectoryPath, candidate.lockfile)),
    );
    if (lockfileAttemptResult.success) {
      return candidate.packageManager;
    }
  }

  const userAgent = process.env.npm_config_user_agent ?? "";
  for (const candidate of userAgentPackageManagers) {
    if (userAgent.startsWith(candidate.prefix)) {
      return candidate.packageManager;
    }
  }

  return defaultPackageManager;
}

export function formatInstallCommand(packageManager: PackageManagerName): string {
  if (packageManager === "yarn") {
    return "yarn";
  }
  return `${packageManager} install`;
}

export function formatAddExtensionCommand({
  packageManager,
  examplePackage,
}: FormatAddExtensionCommandParameters): string {
  switch (packageManager) {
    case "npm":
      return `npm run ${projectScripts.addExtension} -- ${examplePackage}`;
    case "pnpm":
      return `pnpm ${projectScripts.addExtension} ${examplePackage}`;
    case "yarn":
      return `yarn ${projectScripts.addExtension} ${examplePackage}`;
    case "bun":
      return `bun run ${projectScripts.addExtension} ${examplePackage}`;
  }
}

export function formatStartCommand(packageManager: PackageManagerName): string {
  return `${packageManager} ${projectScripts.start}`;
}
