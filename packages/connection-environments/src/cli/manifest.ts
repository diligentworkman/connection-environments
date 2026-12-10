import { readFile, writeFile } from "node:fs/promises";
import {
  attempt,
  type AttemptResult,
  isErrorWithCode,
} from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import { manifestEncoding } from "./constants.js";

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads and parses a `package.json` manifest object. */
export async function readManifest(
  manifestPath: string,
): Promise<AttemptResult<Record<string, unknown>>> {
  const readAttemptResult = await attempt(() =>
    readFile(manifestPath, manifestEncoding),
  );
  if (!readAttemptResult.success) {
    if (isErrorWithCode({ error: readAttemptResult.error, code: "ENOENT" })) {
      return attempt.error({
        message: errorMessages.cli.missingPackageManifest(manifestPath),
        cause: readAttemptResult.error,
      });
    }
    return attempt.error({
      message: errorMessages.cli.invalidPackageManifest(manifestPath),
      cause: readAttemptResult.error,
    });
  }

  const parseAttemptResult = attempt.sync(
    (): unknown => JSON.parse(readAttemptResult.value),
  );
  if (!parseAttemptResult.success || !isPlainObject(parseAttemptResult.value)) {
    return attempt.error({
      message: errorMessages.cli.invalidPackageManifest(manifestPath),
      cause: parseAttemptResult.success ? undefined : parseAttemptResult.error,
    });
  }

  return attempt.value(parseAttemptResult.value);
}

/** Writes a `package.json` manifest object with standard 2-space formatting. */
export async function writeManifest({
  manifestPath,
  manifest,
}: {
  manifestPath: string;
  manifest: Record<string, unknown>;
}): Promise<AttemptResult<void>> {
  return attempt(() =>
    writeFile(
      manifestPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
      manifestEncoding,
    ),
  );
}

/** Ensures `connection-environments.environment.extensions` is an array and returns it. */
export function ensureExtensionsList(
  manifest: Record<string, unknown>,
): unknown[] {
  const rootConfig = isPlainObject(manifest["connection-environments"])
    ? manifest["connection-environments"]
    : {};
  manifest["connection-environments"] = rootConfig;

  const environmentConfig = isPlainObject(rootConfig["environment"])
    ? rootConfig["environment"]
    : {};
  rootConfig["environment"] = environmentConfig;

  const extensions = Array.isArray(environmentConfig["extensions"])
    ? environmentConfig["extensions"]
    : [];
  environmentConfig["extensions"] = extensions;
  return extensions;
}
