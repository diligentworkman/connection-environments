import { mkdir } from "node:fs/promises";
import { basename, resolve } from "node:path";
import {
  attempt,
  type AttemptResult,
  isErrorWithCode,
} from "@connection-environments/shared/error";
import {
  commands,
  defaultProjectName,
  defaultProjectVersion,
  manifestFileName,
  name as cliName,
} from "./constants.js";
import {
  ensureExtensionsList,
  isPlainObject,
  readManifest,
  writeManifest,
} from "./manifest.js";
import type { InitProjectResult } from "./types.js";

function sanitizePackageName(directoryPath: string): string {
  const sanitized = basename(directoryPath)
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9._-]+/g, "-")
    .replaceAll(/^[._-]+|-+$/g, "");
  return sanitized.length > 0 ? sanitized : defaultProjectName;
}

function createInitialManifest(
  projectDirectoryPath: string,
): Record<string, unknown> {
  return {
    name: sanitizePackageName(projectDirectoryPath),
    version: defaultProjectVersion,
    private: true,
    type: "module",
    scripts: {
      start: `${cliName} ${commands.start}`,
    },
    "connection-environments": {
      environment: {
        extensions: [],
      },
    },
  };
}

/** Initializes or updates a `package.json` for a Connection Environments project. */
export async function initProject(
  projectDirectoryPath: string,
): Promise<AttemptResult<InitProjectResult>> {
  const directoryAttemptResult = await attempt(() =>
    mkdir(projectDirectoryPath, { recursive: true }),
  );
  if (!directoryAttemptResult.success) {
    return directoryAttemptResult;
  }

  const manifestPath = resolve(projectDirectoryPath, manifestFileName);
  const manifestAttemptResult = await readManifest(manifestPath);

  let manifest: Record<string, unknown>;
  let created = false;
  if (!manifestAttemptResult.success) {
    if (
      !isErrorWithCode({
        error: manifestAttemptResult.error.cause,
        code: "ENOENT",
      })
    ) {
      return manifestAttemptResult;
    }
    manifest = createInitialManifest(projectDirectoryPath);
    created = true;
  } else {
    manifest = manifestAttemptResult.value;
    const scripts = isPlainObject(manifest["scripts"]) ? manifest["scripts"] : {};
    if (typeof scripts["start"] !== "string" || scripts["start"].length === 0) {
      scripts["start"] = `${cliName} ${commands.start}`;
    }
    manifest["scripts"] = scripts;
    ensureExtensionsList(manifest);
  }

  const writeAttemptResult = await writeManifest({ manifestPath, manifest });
  if (!writeAttemptResult.success) {
    return writeAttemptResult;
  }

  return attempt.value({ manifestPath, created });
}
