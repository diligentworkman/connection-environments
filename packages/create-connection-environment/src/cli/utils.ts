import { access, readdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import { defaultTargetDir, gitDirectoryName } from "./constants.js";

/** Normalizes a user-supplied target directory path. */
export function formatTargetDir(targetDir: string): string {
  return targetDir
    .trim()
    .replaceAll(/[<>:"\\|?*]/g, "")
    .replaceAll(/\/+$/g, "");
}

/** Checks whether a string is a valid npm `package.json` name. */
export function isValidPackageName(packageName: string): boolean {
  return /^(?:@[a-z\d\-*~][a-z\d\-*._~]*\/)?[a-z\d\-~][a-z\d\-._~]*$/.test(
    packageName,
  );
}

/** Converts an arbitrary directory name into a valid npm `package.json` name. */
export function toValidPackageName(packageName: string): string {
  const sanitized = packageName
    .trim()
    .toLowerCase()
    .replaceAll(/\s+/g, "-")
    .replace(/^[._]/, "")
    .replaceAll(/[^a-z\d\-~]+/g, "-");
  return sanitized.length > 0 ? sanitized : defaultTargetDir;
}

/** Checks whether a path exists on disk. */
export async function directoryExists(directoryPath: string): Promise<boolean> {
  const accessAttemptResult = await attempt(() => access(directoryPath));
  return accessAttemptResult.success;
}

/** Returns true if `directoryPath` is empty or contains only `.git`. */
export async function isDirectoryEmpty(
  directoryPath: string,
): Promise<AttemptResult<boolean>> {
  const readAttemptResult = await attempt(() => readdir(directoryPath));
  if (!readAttemptResult.success) {
    return attempt.error({
      message: errorMessages.cli.directoryCheckFailed(directoryPath),
      cause: readAttemptResult.error,
    });
  }
  const entries = readAttemptResult.value;
  return attempt.value(
    entries.length === 0 ||
      (entries.length === 1 && entries[0] === gitDirectoryName),
  );
}

/** Removes all entries inside `directoryPath` except `.git`. */
export async function emptyDirectory(
  directoryPath: string,
): Promise<AttemptResult<void>> {
  const readAttemptResult = await attempt(() => readdir(directoryPath));
  if (!readAttemptResult.success) {
    return attempt.error({
      message: errorMessages.cli.directoryEmptyFailed(directoryPath),
      cause: readAttemptResult.error,
    });
  }

  for (const entry of readAttemptResult.value) {
    if (entry === gitDirectoryName) {
      continue;
    }
    const removeAttemptResult = await attempt(() =>
      rm(resolve(directoryPath, entry), { recursive: true, force: true }),
    );
    if (!removeAttemptResult.success) {
      return attempt.error({
        message: errorMessages.cli.directoryEmptyFailed(directoryPath),
        cause: removeAttemptResult.error,
      });
    }
  }

  return attempt.value(undefined);
}
