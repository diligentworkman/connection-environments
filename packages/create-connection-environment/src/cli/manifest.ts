import { readFile, writeFile } from "node:fs/promises";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import {
  manifestEncoding,
  projectScripts,
  runtimeCliName,
  runtimeCliVersionRange,
  runtimeCommands,
} from "./constants.js";
import type { WriteManifestParameters } from "./types.js";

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
}: WriteManifestParameters): Promise<AttemptResult<void>> {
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
  const rootConfig = isPlainObject(manifest[runtimeCliName])
    ? manifest[runtimeCliName]
    : {};
  manifest[runtimeCliName] = rootConfig;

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

/** Ensures default Connection Environments scripts exist on `manifest.scripts`. */
export function ensureProjectScripts(manifest: Record<string, unknown>): void {
  const scripts = isPlainObject(manifest["scripts"]) ? manifest["scripts"] : {};
  const defaults = [
    [projectScripts.start, `${runtimeCliName} ${runtimeCommands.start}`],
    [projectScripts.addExtension, `${runtimeCliName} ${runtimeCommands.add}`],
  ] as const;

  for (const [scriptName, scriptCommand] of defaults) {
    if (
      typeof scripts[scriptName] !== "string" ||
      scripts[scriptName].length === 0
    ) {
      scripts[scriptName] = scriptCommand;
    }
  }
  manifest["scripts"] = scripts;
}

/** Ensures `dependencies["connection-environments"]` is set if missing. */
export function ensureRuntimeDependency(
  manifest: Record<string, unknown>,
): void {
  const dependencies = isPlainObject(manifest["dependencies"])
    ? manifest["dependencies"]
    : {};
  if (
    typeof dependencies[runtimeCliName] !== "string" ||
    dependencies[runtimeCliName].length === 0
  ) {
    dependencies[runtimeCliName] = runtimeCliVersionRange;
  }
  manifest["dependencies"] = dependencies;
}
