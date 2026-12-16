import { readFile, writeFile } from "node:fs/promises";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "./messages.js";
import {
  packageManifest,
  projectScripts,
  runtimeCli,
  runtimeCommands,
} from "./constants.js";
import type { WriteManifestParameters } from "./types.js";

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readManifest(
  manifestPath: string,
): Promise<AttemptResult<Record<string, unknown>>> {
  const readAttemptResult = await attempt(() =>
    readFile(manifestPath, packageManifest.encoding),
  );
  if (!readAttemptResult.success) {
    return attempt.error({
      message: errorMessages.invalidPackageManifest(manifestPath),
      cause: readAttemptResult.error,
    });
  }

  const parseAttemptResult = attempt.sync(
    (): unknown => JSON.parse(readAttemptResult.value),
  );
  if (!parseAttemptResult.success || !isPlainObject(parseAttemptResult.value)) {
    return attempt.error({
      message: errorMessages.invalidPackageManifest(manifestPath),
      cause: parseAttemptResult.success ? undefined : parseAttemptResult.error,
    });
  }

  return attempt.value(parseAttemptResult.value);
}

export async function writeManifest({
  manifestPath,
  manifest,
}: WriteManifestParameters): Promise<AttemptResult<void>> {
  return attempt(() =>
    writeFile(
      manifestPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
      packageManifest.encoding,
    ),
  );
}

export function ensureExtensionsList(
  manifest: Record<string, unknown>,
): unknown[] {
  const rawRootConfig = manifest[runtimeCli.name];
  const rootConfig = isPlainObject(rawRootConfig) ? rawRootConfig : {};
  manifest[runtimeCli.name] = rootConfig;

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

export function ensureProjectScripts(manifest: Record<string, unknown>): void {
  const scripts = isPlainObject(manifest["scripts"]) ? manifest["scripts"] : {};
  const defaults = [
    [projectScripts.start, `${runtimeCli.name} ${runtimeCommands.start}`],
    [projectScripts.addExtension, `${runtimeCli.name} ${runtimeCommands.add}`],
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

export function ensureRuntimeDependency(
  manifest: Record<string, unknown>,
): void {
  const dependencies = isPlainObject(manifest["dependencies"])
    ? manifest["dependencies"]
    : {};
  const existingVersion = dependencies[runtimeCli.name];
  if (typeof existingVersion !== "string" || existingVersion.length === 0) {
    dependencies[runtimeCli.name] = runtimeCli.versionRange;
  }
  manifest["dependencies"] = dependencies;
}
