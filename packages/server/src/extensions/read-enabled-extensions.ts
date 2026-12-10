import { resolve } from "node:path";
import { attempt } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import { defineOperation } from "@connection-environments/shared/operation";
import { errorMessages } from "#src/messages/index";
import { packageManifestFileName } from "./constants.js";
import { environmentPackageSchema } from "./schemas.js";
import type { ReadEnabledExtensionsParameters } from "./types.js";

export const readEnabledExtensions = defineOperation(
  async ({
    input,
    dependencies,
  }: ReadEnabledExtensionsParameters): Promise<AttemptResult<string[]>> => {
    const manifestPath = resolve(
      input.projectDirectoryPath,
      packageManifestFileName,
    );
    const manifestReadAttemptResult = await attempt(() =>
      dependencies.readTextFile(manifestPath),
    );
    if (!manifestReadAttemptResult.success) {
      return attempt.error({
        message: errorMessages.extensions.couldNotReadManifest(manifestPath),
        cause: manifestReadAttemptResult.error,
      });
    }
    const manifestParseAttemptResult = attempt.sync((): unknown =>
      JSON.parse(manifestReadAttemptResult.value),
    );
    if (!manifestParseAttemptResult.success) {
      return attempt.error({
        message: errorMessages.extensions.invalidManifestJson(manifestPath),
        cause: manifestParseAttemptResult.error,
      });
    }
    const manifestValidationAttemptResult = environmentPackageSchema.safeParse(
      manifestParseAttemptResult.value,
    );
    if (!manifestValidationAttemptResult.success) {
      return attempt.error({
        message:
          errorMessages.extensions.invalidEnvironmentConfiguration(
            manifestPath,
          ),
        cause: manifestValidationAttemptResult.error,
      });
    }

    return attempt.value(
      manifestValidationAttemptResult.data["connection-environments"].environment
        .extensions,
    );
  },
);
