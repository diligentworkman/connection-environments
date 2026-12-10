import { dirname, resolve } from "node:path";
import { attempt } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import { defineOperation } from "@connection-environments/shared/operation";
import { errorMessages } from "#src/messages/index";
import { extensionPackageSchema } from "./schemas.js";
import type {
  ResolvedExtension,
  ResolveExtensionParameters,
} from "./types.js";
import { isPathWithinDirectory } from "#src/path/index";

export const resolveExtension = defineOperation(
  async ({
    input,
    dependencies,
  }: ResolveExtensionParameters): Promise<AttemptResult<ResolvedExtension>> => {
    const fail = (cause: unknown) =>
      attempt.error({
        message: errorMessages.extensions.couldNotResolveExtension({
          packageName: input.packageName,
          projectDirectoryPath: input.projectDirectoryPath,
        }),
        cause,
      });
    const manifestPathLookupAttemptResult = await attempt(() =>
      dependencies.resolvePackageManifestPath({
        packageName: input.packageName,
        projectDirectoryPath: input.projectDirectoryPath,
      }),
    );
    if (!manifestPathLookupAttemptResult.success) {
      return fail(manifestPathLookupAttemptResult.error);
    }
    const packageDirectoryPathResolutionAttemptResult = await attempt(() =>
      dependencies.realPath(dirname(manifestPathLookupAttemptResult.value)),
    );
    if (!packageDirectoryPathResolutionAttemptResult.success) {
      return fail(packageDirectoryPathResolutionAttemptResult.error);
    }
    const packageDirectoryPath =
      packageDirectoryPathResolutionAttemptResult.value;
    const manifestPathResolutionAttemptResult = await attempt(() =>
      dependencies.realPath(manifestPathLookupAttemptResult.value),
    );
    if (!manifestPathResolutionAttemptResult.success) {
      return fail(manifestPathResolutionAttemptResult.error);
    }
    const manifestPath = manifestPathResolutionAttemptResult.value;
    if (
      !isPathWithinDirectory({
        directoryPath: packageDirectoryPath,
        path: manifestPath,
      })
    ) {
      return fail(
        new Error(errorMessages.extensions.extensionManifestOutsidePackage),
      );
    }
    const manifestReadAttemptResult = await attempt(() =>
      dependencies.readTextFile(manifestPath),
    );
    if (!manifestReadAttemptResult.success) {
      return fail(manifestReadAttemptResult.error);
    }
    const manifestParseAttemptResult = attempt.sync((): unknown =>
      JSON.parse(manifestReadAttemptResult.value),
    );
    if (!manifestParseAttemptResult.success) {
      return fail(manifestParseAttemptResult.error);
    }
    const manifestValidationAttemptResult = extensionPackageSchema.safeParse(
      manifestParseAttemptResult.value,
    );
    if (!manifestValidationAttemptResult.success) {
      return fail(manifestValidationAttemptResult.error);
    }
    const entry =
      manifestValidationAttemptResult.data["connection-environments"].extension
        .entry;
    const entryFilePath = resolve(packageDirectoryPath, entry);
    if (
      !isPathWithinDirectory({
        directoryPath: packageDirectoryPath,
        path: entryFilePath,
      })
    ) {
      return fail(
        new Error(errorMessages.extensions.extensionEntryOutsidePackage),
      );
    }
    const entrySymlinkResolutionAttemptResult = await attempt(() =>
      dependencies.realPath(entryFilePath),
    );
    if (!entrySymlinkResolutionAttemptResult.success) {
      return fail(entrySymlinkResolutionAttemptResult.error);
    }
    const canonicalEntryFilePath = entrySymlinkResolutionAttemptResult.value;
    if (
      !isPathWithinDirectory({
        directoryPath: packageDirectoryPath,
        path: canonicalEntryFilePath,
      })
    ) {
      return fail(
        new Error(errorMessages.extensions.extensionEntryOutsidePackage),
      );
    }
    const entryFileCheckAttemptResult = await attempt(() =>
      dependencies.isFile(canonicalEntryFilePath),
    );
    if (!entryFileCheckAttemptResult.success) {
      return fail(entryFileCheckAttemptResult.error);
    }
    if (!entryFileCheckAttemptResult.value) {
      return fail(new Error(errorMessages.extensions.extensionEntryNotFile));
    }

    return attempt.value({
      packageName: manifestValidationAttemptResult.data.name,
      packageVersion: manifestValidationAttemptResult.data.version,
      packageDirectoryPath,
      entryFilePath: canonicalEntryFilePath,
      assetDirectoryPath: dirname(canonicalEntryFilePath),
    });
  },
);
