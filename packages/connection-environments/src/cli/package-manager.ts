import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import {
  defaultPackageManager,
  lockfilePackageManagers,
  userAgentPackageManagers,
} from "./constants.js";
import type { InstallPackagesParameters, PackageManagerName } from "./types.js";

function installSubcommand(packageManager: PackageManagerName): string {
  return packageManager === "npm" ? "install" : "add";
}

/**
 * Detects the active package manager from lockfiles in `projectDirectoryPath`,
 * falling back to `npm_config_user_agent` and finally `"npm"`.
 */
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

/** Runs the detected package manager's install command cross-platform. */
export async function installPackages({
  packageManager,
  packages,
  cwd,
}: InstallPackagesParameters): Promise<AttemptResult<void>> {
  const args = [installSubcommand(packageManager), ...packages];
  return new Promise((resolvePromise) => {
    const child = spawn(packageManager, args, {
      cwd,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("error", (error) => {
      resolvePromise(
        attempt.error({
          message: errorMessages.cli.packageInstallFailed(packages),
          cause: error,
        }),
      );
    });
    child.on("exit", (code) => {
      if (code === 0) {
        resolvePromise(attempt.value(undefined));
        return;
      }
      resolvePromise(
        attempt.error({
          message: errorMessages.cli.packageInstallFailed(packages),
          cause: code,
        }),
      );
    });
  });
}
