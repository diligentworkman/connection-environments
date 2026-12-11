import { mkdir } from "node:fs/promises";
import { relative, resolve } from "node:path";
import {
  attempt,
  type AttemptResult,
  isErrorWithCode,
} from "@connection-environments/shared/error";
import { infoMessages } from "#src/messages/index";
import {
  defaultProjectVersion,
  exampleExtensionPackage,
  manifestFileName,
  runtimeCliName,
  runtimeCliVersionRange,
} from "./constants.js";
import {
  ensureExtensionsList,
  ensureProjectScripts,
  ensureRuntimeDependency,
  readManifest,
  writeManifest,
} from "./manifest.js";
import {
  detectPackageManager,
  formatAddExtensionCommand,
  formatInstallCommand,
  formatStartCommand,
} from "./package-manager.js";
import type { CreateProjectParameters, CreateProjectResult } from "./types.js";
import { emptyDirectory } from "./utils.js";

function createInitialManifest(packageName: string): Record<string, unknown> {
  const manifest: Record<string, unknown> = {
    name: packageName,
    version: defaultProjectVersion,
    private: true,
    type: "module",
    scripts: {},
    dependencies: {
      [runtimeCliName]: runtimeCliVersionRange,
    },
    [runtimeCliName]: {
      environment: {
        extensions: [],
      },
    },
  };
  ensureProjectScripts(manifest);
  return manifest;
}

/** Formats the post-scaffolding next-step commands for terminal output. */
export function formatNextSteps(result: CreateProjectResult): string {
  const relativeDirectory = relative(process.cwd(), result.projectDirectoryPath);
  return infoMessages.cli.nextSteps({
    relativeDirectory:
      relativeDirectory.length > 0 ? relativeDirectory : undefined,
    installCommand: formatInstallCommand(result.packageManager),
    addExtensionCommand: formatAddExtensionCommand({
      packageManager: result.packageManager,
      examplePackage: exampleExtensionPackage,
    }),
    startCommand: formatStartCommand(result.packageManager),
  });
}

/**
 * Scaffolds or updates a `package.json` for a Connection Environments project
 * without installing dependencies automatically.
 */
export async function createProject({
  projectDirectoryPath,
  packageName,
  overwriteMode,
}: CreateProjectParameters): Promise<AttemptResult<CreateProjectResult>> {
  if (overwriteMode === "overwrite") {
    const emptyAttemptResult = await emptyDirectory(projectDirectoryPath);
    if (!emptyAttemptResult.success) {
      return emptyAttemptResult;
    }
  }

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
    manifest = createInitialManifest(packageName);
    created = true;
  } else {
    manifest = manifestAttemptResult.value;
    ensureProjectScripts(manifest);
    ensureRuntimeDependency(manifest);
    ensureExtensionsList(manifest);
  }

  const writeAttemptResult = await writeManifest({ manifestPath, manifest });
  if (!writeAttemptResult.success) {
    return writeAttemptResult;
  }

  const packageManager = await detectPackageManager(projectDirectoryPath);

  return attempt.value({
    manifestPath,
    projectDirectoryPath,
    created,
    packageManager,
  });
}
