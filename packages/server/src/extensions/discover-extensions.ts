import { attempt } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import { defineOperation } from "@connection-environments/shared/operation";
import { readEnabledExtensions } from "./read-enabled-extensions.js";
import { resolveExtension } from "./resolve-extension.js";
import type {
  DiscoverExtensionsParameters,
  ExtensionDiscoveryReport,
  ResolvedExtension,
} from "./types.js";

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
        failures.push({
          packageName,
          error: extensionResolutionAttemptResult.error,
        });
        continue;
      }
      extensions.push(extensionResolutionAttemptResult.value);
    }

    return attempt.value({ extensions, failures });
  },
);
