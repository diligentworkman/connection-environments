import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import {
  defaultPackageManager,
  lockfilePackageManagers,
  manifestFileName,
} from "./constants.js";
import {
  ensureExtensionsList,
  readManifest,
  writeManifest,
} from "./manifest.js";
import type {
  AddExtensionParameters,
  AddExtensionResult,
  PackageManagerCommand,
  RunInstallParameters,
} from "./types.js";

/** Extracts the npm package name from an npm package specifier. */
export function extractPackageName(
  packageSpecifier: string,
): AttemptResult<string> {
  const trimmed = packageSpecifier.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed)) {
    return attempt.error({
      message: errorMessages.cli.invalidExtensionSpecifier(packageSpecifier),
      cause: undefined,
    });
  }

  if (trimmed.startsWith("@")) {
    const slashIndex = trimmed.indexOf("/");
    if (slashIndex <= 1 || slashIndex === trimmed.length - 1) {
      return attempt.error({
        message: errorMessages.cli.invalidExtensionSpecifier(packageSpecifier),
        cause: undefined,
      });
    }
    const versionAtIndex = trimmed.indexOf("@", slashIndex + 1);
    const packageName =
      versionAtIndex === -1 ? trimmed : trimmed.slice(0, versionAtIndex);
    if (packageName.length <= slashIndex + 1) {
      return attempt.error({
        message: errorMessages.cli.invalidExtensionSpecifier(packageSpecifier),
        cause: undefined,
      });
    }
    return attempt.value(packageName);
  }

  const versionAtIndex = trimmed.indexOf("@");
  const packageName =
    versionAtIndex === -1 ? trimmed : trimmed.slice(0, versionAtIndex);
  if (
    packageName.length === 0 ||
    packageName.startsWith(".") ||
    packageName.includes("/")
  ) {
    return attempt.error({
      message: errorMessages.cli.invalidExtensionSpecifier(packageSpecifier),
      cause: undefined,
    });
  }

  return attempt.value(packageName);
}

async function detectPackageManager(
  projectDirectoryPath: string,
): Promise<PackageManagerCommand> {
  for (const candidate of lockfilePackageManagers) {
    const lockfileAttemptResult = await attempt(() =>
      access(resolve(projectDirectoryPath, candidate.lockfile)),
    );
    if (lockfileAttemptResult.success) {
      return {
        command: candidate.command,
        args: [...candidate.args],
      };
    }
  }
  return {
    command: defaultPackageManager.command,
    args: [...defaultPackageManager.args],
  };
}

async function runInstall({
  command,
  args,
  cwd,
}: RunInstallParameters): Promise<AttemptResult<void>> {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });
    child.on("error", (error) => {
      resolvePromise(
        attempt.error({
          message: errorMessages.cli.packageInstallFailed(
            args.at(-1) ?? command,
          ),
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
          message: errorMessages.cli.packageInstallFailed(
            args.at(-1) ?? command,
          ),
          cause: code,
        }),
      );
    });
  });
}

/** Installs an extension package and enables it in `package.json`. */
export async function addExtension({
  packageSpecifier,
  projectDirectoryPath,
}: AddExtensionParameters): Promise<AttemptResult<AddExtensionResult>> {
  const packageNameAttemptResult = extractPackageName(packageSpecifier);
  if (!packageNameAttemptResult.success) {
    return packageNameAttemptResult;
  }
  const packageName = packageNameAttemptResult.value;

  const manifestPath = resolve(projectDirectoryPath, manifestFileName);
  const initialManifestAttemptResult = await readManifest(manifestPath);
  if (!initialManifestAttemptResult.success) {
    return initialManifestAttemptResult;
  }

  const packageManager = await detectPackageManager(projectDirectoryPath);
  const installAttemptResult = await runInstall({
    command: packageManager.command,
    args: [...packageManager.args, packageSpecifier],
    cwd: projectDirectoryPath,
  });
  if (!installAttemptResult.success) {
    return installAttemptResult;
  }

  const updatedManifestAttemptResult = await readManifest(manifestPath);
  if (!updatedManifestAttemptResult.success) {
    return updatedManifestAttemptResult;
  }

  const manifest = updatedManifestAttemptResult.value;
  const extensions = ensureExtensionsList(manifest);
  const alreadyEnabled = extensions.includes(packageName);
  if (!alreadyEnabled) {
    extensions.push(packageName);
    const writeAttemptResult = await writeManifest({ manifestPath, manifest });
    if (!writeAttemptResult.success) {
      return writeAttemptResult;
    }
  }

  return attempt.value({ packageName, alreadyEnabled });
}
