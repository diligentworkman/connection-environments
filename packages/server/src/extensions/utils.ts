import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { attempt } from "@connection-environments/shared/error";
import { defineOperation } from "@connection-environments/shared/operation";
import type { AttemptResult } from "@connection-environments/shared/error";
import { extensions } from "#src/messages/errors";
import { environmentPackageSchema, extensionPackageSchema } from "./schemas.js";
import type {
  DiscoverExtensionsParameters,
  ExtensionDiscoveryReport,
  ReadEnabledExtensionsParameters,
  ResolvedExtension,
  ResolveExtensionParameters,
} from "./types.js";

function isPathWithinDirectory({ directoryPath, path }: {
  directoryPath: string;
  path: string;
}): boolean {
  const relativePath = relative(directoryPath, path);
  return (
    !isAbsolute(relativePath) &&
    relativePath !== ".." &&
    !relativePath.startsWith(`..${sep}`)
  );
}

export const discoverExtensions = defineOperation(
  async ({
    input,
    dependencies,
  }: DiscoverExtensionsParameters): Promise<
    AttemptResult<ExtensionDiscoveryReport>
  > => {
    const enabledExtensionNamesReadAttemptResult = await readEnabledExtensions({
      input,
      dependencies,
    });
    if (!enabledExtensionNamesReadAttemptResult.success) {
      return enabledExtensionNamesReadAttemptResult;
    }
    const extensions: ResolvedExtension[] = [];
    const failures: ExtensionDiscoveryReport["failures"] = [];
    for (const packageName of enabledExtensionNamesReadAttemptResult.value) {
      const extensionResolutionAttemptResult = await resolveExtension({
        input: {
          packageName,
          projectDirectoryPath: input.projectDirectoryPath,
        },
        dependencies,
      });
      if (!extensionResolutionAttemptResult.success) {
        failures.push({ packageName, error: extensionResolutionAttemptResult.error });
        continue;
      }
      extensions.push(extensionResolutionAttemptResult.value);
    }

    return attempt.value({ extensions, failures });
  },
);

export const resolveExtension = defineOperation(
  async ({
    input,
    dependencies,
  }: ResolveExtensionParameters): Promise<AttemptResult<ResolvedExtension>> => {
    const fail = (cause: unknown) =>
      attempt.error({
        message: extensions.couldNotResolveExtension({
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
    const packageDirectoryPath = packageDirectoryPathResolutionAttemptResult.value;
    const manifestPathResolutionAttemptResult = await attempt(() =>
      dependencies.realPath(manifestPathLookupAttemptResult.value),
    );
    if (!manifestPathResolutionAttemptResult.success) {
      return fail(manifestPathResolutionAttemptResult.error);
    }
    const manifestPath = manifestPathResolutionAttemptResult.value;
    if (!isPathWithinDirectory({ directoryPath: packageDirectoryPath, path: manifestPath })) {
      return fail(new Error(extensions.extensionManifestOutsidePackage));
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
      manifestValidationAttemptResult.data["connection-environments"].extension.entry;
    const entryFilePath = resolve(packageDirectoryPath, entry);
    if (!isPathWithinDirectory({ directoryPath: packageDirectoryPath, path: entryFilePath })) {
      return fail(new Error(extensions.extensionEntryOutsidePackage));
    }
    const entrySymlinkResolutionAttemptResult = await attempt(() =>
      dependencies.realPath(entryFilePath),
    );
    if (!entrySymlinkResolutionAttemptResult.success) {
      return fail(entrySymlinkResolutionAttemptResult.error);
    }
    const canonicalEntryFilePath = entrySymlinkResolutionAttemptResult.value;
    if (!isPathWithinDirectory({ directoryPath: packageDirectoryPath, path: canonicalEntryFilePath })) {
      return fail(new Error(extensions.extensionEntryOutsidePackage));
    }
    const entryFileCheckAttemptResult = await attempt(() =>
      dependencies.isFile(canonicalEntryFilePath),
    );
    if (!entryFileCheckAttemptResult.success) {
      return fail(entryFileCheckAttemptResult.error);
    }
    if (!entryFileCheckAttemptResult.value) {
      return fail(new Error(extensions.extensionEntryNotFile));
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

export const readEnabledExtensions = defineOperation(
  async ({
    input,
    dependencies,
  }: ReadEnabledExtensionsParameters): Promise<AttemptResult<string[]>> => {
    const manifestPath = resolve(input.projectDirectoryPath, "package.json");
    const manifestReadAttemptResult = await attempt(() =>
      dependencies.readTextFile(manifestPath),
    );
    if (!manifestReadAttemptResult.success) {
      return attempt.error({
        message: extensions.couldNotReadManifest(manifestPath),
        cause: manifestReadAttemptResult.error,
      });
    }
    const manifestParseAttemptResult = attempt.sync((): unknown =>
      JSON.parse(manifestReadAttemptResult.value),
    );
    if (!manifestParseAttemptResult.success) {
      return attempt.error({
        message: extensions.invalidManifestJson(manifestPath),
        cause: manifestParseAttemptResult.error,
      });
    }
    const manifestValidationAttemptResult = environmentPackageSchema.safeParse(
      manifestParseAttemptResult.value,
    );
    if (!manifestValidationAttemptResult.success) {
      return attempt.error({
        message: extensions.invalidEnvironmentConfiguration(manifestPath),
        cause: manifestValidationAttemptResult.error,
      });
    }

    return attempt.value(
      manifestValidationAttemptResult.data["connection-environments"].environment
        .extensions,
    );
  },
);
